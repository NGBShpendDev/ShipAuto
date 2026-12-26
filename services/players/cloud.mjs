// One writer for a small private game. The version condition prevents overlapping
// deployments from overwriting one another. The Supabase role cannot delete data.
import {createHmac,randomBytes,createCipheriv,createDecipheriv} from 'node:crypto'
import {gzipSync,gunzipSync} from 'node:zlib'

export async function cloud(db,env=process.env,slot='live'){
 const {SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:api,SHIPAUTO_KEY:secret}=env
 if(!url?.startsWith('https://')||!api||!(/^[a-f0-9]{64}$/).test(secret))throw Error('Missing cloud configuration')
 const derive=label=>createHmac('sha256',Buffer.from(secret,'hex')).update(label).digest()
 const key=derive('snapshot encryption')
 const headers={apikey:api,'x-shipauto':derive('database access').toString('hex'),'Content-Type':'application/json',Prefer:'return=representation'}
 function seal(data){
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv)
  cipher.setAAD(Buffer.from(slot))
  const body=Buffer.concat([cipher.update(gzipSync(data)),cipher.final()])
  return Buffer.concat([iv,cipher.getAuthTag(),body]).toString('base64')
 }
 function open(payload){
  const buf=Buffer.from(payload,'base64'),dec=createDecipheriv('aes-256-gcm',key,buf.subarray(0,12))
  dec.setAAD(Buffer.from(slot))
  dec.setAuthTag(buf.subarray(12,28))
  return JSON.parse(gunzipSync(Buffer.concat([dec.update(buf.subarray(28)),dec.final()])))
 }
 async function request(method,query,body){
  const res=await fetch(url+'/rest/v1/shipauto_state?'+query,{method,headers,redirect:'error',body:JSON.stringify(body),signal:AbortSignal.timeout(12000)})
  if(!res.ok)throw Error('Cloud storage unavailable ('+res.status+')')
  return res.json()
 }
 db.exec('CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY,data TEXT NOT NULL,deadline INTEGER)')
 const filter='id=eq.'+slot
 let version=0,last='',queue=Promise.resolve(),conflict=false
 const [row]=await request('GET',filter)
 if(row){
  const {players,sessions,rooms}=open(row.payload)
  db.exec('BEGIN')
  for(const p of players)db.prepare('INSERT INTO players(id,name,salt,verifier,save,version,updated) VALUES(?,?,?,?,?,?,?)')
   .run(p.id,p.name,Buffer.from(p.salt,'hex'),Buffer.from(p.verifier,'hex'),p.save,p.version,p.updated)
  for(const s of sessions)db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(s.digest,s.owner,s.expires)
  for(const r of rooms)db.prepare('INSERT INTO rooms VALUES(?,?,?)').run(r.id,r.data,r.deadline)
  db.exec('COMMIT')
  version=row.revision
 }
 const snapshot=()=>JSON.stringify({
  players:db.prepare('SELECT id,name,hex(salt) AS salt,hex(verifier) AS verifier,save,version,updated FROM players ORDER BY id').all(),
  sessions:db.prepare('SELECT * FROM sessions ORDER BY digest').all(),
  rooms:db.prepare("SELECT * FROM rooms WHERE coalesce(json_extract(data,'$.temporary'),0)=0 ORDER BY id").all()
 })
 if(row)last=snapshot()
 let pending
 async function write(){
  if(conflict)throw Error('Cloud save changed in another process. Restart required.')
  const data=snapshot()
  if(data===last&&!pending)return
  // Resolve a lost acknowledgement before retrying a conditional write.
  if(pending){
   const [remote]=await request('GET',filter)
   if(remote?.payload===pending.payload){
    version=remote.revision
    last=pending.data
   }
   pending=null
   if(last===data)return
  }
  const payload=seal(data)
  pending={data,payload}
  const record={id:slot,payload,revision:version+1,updated:new Date().toISOString()}
  const [ok]=await request(version?'PATCH':'POST',version?filter+'&revision=eq.'+version+'&select=revision':'select=revision',record)
  if(!ok){conflict=true;throw Error('Stale cloud writer')}
  version=ok.revision;last=data;pending=null
 }
 function flush(){
  queue=queue.then(write,write)
  return queue
 }
 if(!row)await flush()
 return {flush,get ready(){return !conflict}}
}
