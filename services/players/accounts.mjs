import {DatabaseSync} from 'node:sqlite'
import {randomBytes,createHash,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {mkdirSync} from 'node:fs'
import {dirname} from 'node:path'

const derive=promisify(scrypt)
const hash=token=>createHash('sha256').update(token).digest('hex')
const life=30*86400
const playerName=/^[A-Za-z][A-Za-z0-9_]{2,23}$/
const roomCode=/^[0-9a-f]{24}$/
function check(ok,message='Invalid request',status=400){
 if(!ok)throw Object.assign(new Error(message),{status})
}
async function payload(req){
 check(req.headers['content-type']?.split(';')[0]==='application/json')
 const chunks=[]
 let size=0
 for await(const chunk of req){
  size+=chunk.length
  check(size<=256*1024,'Save too large',413)
  chunks.push(chunk)
 }
 let data
 try{data=JSON.parse(Buffer.concat(chunks).toString())}catch{}
 check(data&&typeof data==='object'&&!Array.isArray(data))
 return data
}
function saveJSON(save){
 check(save&&typeof save==='object'&&!Array.isArray(save))
 for(const [key,value] of Object.entries(save)){
  check(typeof value==='string')
  if(key==='gumnshitaStep'){check(/^[0-5]$/.test(value));continue}
  if(key==='shipauto.lastCousin'){check(value.length<=48);continue}
  let obj
  try{obj=JSON.parse(value)}catch{}
  check(obj&&typeof obj==='object'&&!Array.isArray(obj),'Unreadable save')
  if(key==='shipauto.home.v1')check(Number.isSafeInteger(obj.xp)&&obj.xp>=0&&obj.xp<=1e9)
  else if(key==='shipauto.characters.v1')check(Array.isArray(obj.profiles))
  else {
   const c=obj.credentials
   check(c&&key==='shipauto.campaign.v1.'+c.cousinId&&/^[0-9a-f-]{36}$/.test(c.cousinId)&&
    /^[0-9a-f-]{36}$/.test(c.roomId)&&/^[\w-]{43}$/.test(c.token),'Invalid campaign')
  }
 }
 return JSON.stringify(save)
}

export function accounts({file,publicOrigin,port,inRoom,signOut}){
 if(file!==':memory:')mkdirSync(dirname(file),{recursive:true,mode:0o700})
 const db=new DatabaseSync(file)
 db.exec(`
 PRAGMA journal_mode=WAL;
 PRAGMA busy_timeout=3000;
 CREATE TABLE IF NOT EXISTS players(
  id INTEGER PRIMARY KEY, name TEXT UNIQUE COLLATE NOCASE NOT NULL,
  salt BLOB NOT NULL, verifier BLOB NOT NULL,
  save TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1, updated INTEGER NOT NULL
 );
 CREATE TABLE IF NOT EXISTS sessions(
  digest TEXT PRIMARY KEY, owner INTEGER NOT NULL REFERENCES players(id), expires INTEGER NOT NULL
 );
 CREATE TABLE IF NOT EXISTS invitations(
  sender INTEGER NOT NULL REFERENCES players(id), recipient INTEGER NOT NULL REFERENCES players(id),
  room TEXT NOT NULL, expires INTEGER NOT NULL, PRIMARY KEY(sender,recipient)
 );
 CREATE INDEX IF NOT EXISTS mailbox ON invitations(recipient);
 `)
 const cookie=publicOrigin?'__Host-shipauto':'shipauto_'+port
 const setCookie=(res,value,age)=>res.setHeader('Set-Cookie',cookie+'='+value+'; HttpOnly; SameSite=Lax; Path=/; Max-Age='+age+(publicOrigin?'; Secure':''))
 const limits=new Map()
 let running=0
 function limit(key,max){
  const now=Date.now()
  let slot=limits.get(key)
  if(!slot||slot.end<=now){slot={end:now+60000,n:0};limits.set(key,slot)}
  check(++slot.n<=max,'Try again in a minute.',429)
 }
 function sweep(){
  for(const [k,v] of limits)if(v.end<Date.now())limits.delete(k)
  db.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now())
  db.prepare('DELETE FROM invitations WHERE expires<=?').run(Date.now())
 }
 const clock=setInterval(sweep,60000).unref()
 function identity(req){
  const token=req.headers.cookie?.split(/;\s*/).find(v=>v.startsWith(cookie+'='))?.slice(cookie.length+1)
  if(!token)return
  return db.prepare('SELECT id,name,digest,expires FROM sessions JOIN players ON owner=id WHERE digest=? AND expires>?').get(hash(token),Date.now())
 }
 function current(id){
  const row=db.prepare('SELECT id,name,version,updated,save FROM players WHERE id=?').get(id)
  return {...row,save:JSON.parse(row.save)}
 }
 async function login(req,res,o,signup){
  check(typeof o.name==='string'&&playerName.test(o.name),'Use 3–24 letters, digits or underscores. Start with a letter.')
  check(typeof o.password==='string'&&o.password.length>=12&&o.password.length<=160,'Use 12–160 characters for your password.')
  limit('name:'+o.name.toLowerCase(),10)
  limit('ip:'+req.socket.remoteAddress,publicOrigin?90:60)
  check(running<3,'Sign-in busy. Try again shortly.',429)
  const row=db.prepare('SELECT * FROM players WHERE name=?').get(o.name)
  const salt=signup||!row?randomBytes(16):row.salt
  let verifier
  running++
  try{verifier=await derive(o.password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024})}finally{running--}
  let id
  if(signup){
   if(publicOrigin){
    check(process.env.GROUP_CODE&&o.code===process.env.GROUP_CODE,'Use the registration link from your host.',403)
    check(db.prepare('SELECT count(*) n FROM players').get().n<4,'This group already has four players.',403)
   }
   const result=db.prepare('INSERT OR IGNORE INTO players(name,salt,verifier,save,updated) VALUES(?,?,?,?,?)')
    .run(o.name,salt,verifier,saveJSON(o.save??{}),Date.now())
   check(result.changes===1,'That player name is taken.',409)
   id=result.lastInsertRowid
  }else{
   check(row&&timingSafeEqual(row.verifier,verifier),'Check your player name and password.',401)
   id=row.id
  }
  const token=randomBytes(32).toString('base64url')
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(token),id,Date.now()+life*1000)
  setCookie(res,token,life)
  return current(id)
 }
 async function handle(req,res,path){
  const who=identity(req)
  if(path==='/player'&&req.method==='GET')return who?current(who.id):{id:null}
  check(req.method==='POST','Method not allowed',405)
  const o=await payload(req)
  if(path==='/player/create'||path==='/player/login'){
   check(!who,'Already signed in. Reload to continue.',409)
   return login(req,res,o,path==='/player/create')
  }
  check(who&&o.id===who.id,'Sign in again on this device.',401)
  const id=who.id
  if(path==='/player/logout'){
   db.prepare('DELETE FROM sessions WHERE digest=?').run(who.digest)
   setCookie(res,'',0)
   signOut(who.digest)
   return {}
  }
  if(path==='/player/save'){
   check(Number.isSafeInteger(o.version))
   const save=saveJSON(o.save),updated=Date.now()
   const change=db.prepare('UPDATE players SET save=?,version=version+1,updated=? WHERE id=? AND version=?')
    .run(save,updated,id,o.version)
   if(!change.changes){
    const remote=current(id)
    if(JSON.stringify(remote.save)===save)return {version:remote.version,updated:remote.updated}
    check(false,'Another device saved changes.',409)
   }
   return {version:o.version+1,updated}
  }
  if(path==='/player/invite'){
   limit('invite:'+id,12)
   check(typeof o.name==='string'&&playerName.test(o.name)&&typeof o.room==='string'&&roomCode.test(o.room))
   check(inRoom(id,o.room),'Join a village room first.',403)
   const to=db.prepare('SELECT id FROM players WHERE name=?').get(o.name)
   check(to&&to.id!==id,'Choose another registered player.',404)
   db.prepare('INSERT OR REPLACE INTO invitations VALUES(?,?,?,?)').run(id,to.id,o.room,Date.now()+900000)
   return {}
  }
  if(path==='/player/inbox'){
   if(o.dismiss!==undefined){
    check(Number.isSafeInteger(o.dismiss))
    db.prepare('DELETE FROM invitations WHERE sender=? AND recipient=?').run(o.dismiss,id)
   }
   const invites=db.prepare('SELECT sender,name,room FROM invitations JOIN players ON sender=id WHERE recipient=? AND expires>? ORDER BY expires DESC LIMIT 20').all(id,Date.now())
   return {invites:invites.filter(i=>inRoom(i.sender,i.room))}
  }
  check(false,'Unknown action',404)
 }
 async function route(req,res,path,backup){
  res.setHeader('Content-Type','application/json')
  res.setHeader('Cache-Control','no-store')
  try{
   const result=await handle(req,res,path)
   if(backup&&['/player/save','/player/login','/player/create','/player/logout'].includes(path))await backup.flush()
   res.end(JSON.stringify(result))
  }
  catch(e){res.statusCode=e.status||500;res.end(JSON.stringify({error:e.status?e.message:'Account service unavailable.'}))}
 }
 return {identity,route,db,close(){clearInterval(clock);db.close()}}
}
