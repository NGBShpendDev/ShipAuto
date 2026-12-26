// Launch a loopback-only production simulation with an isolated Supabase test
// slot. Never use the live player group or the live save for this test.
import {mkdtemp,readFile,writeFile,symlink} from 'node:fs/promises'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {request} from 'node:http'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'

const dir=await mkdtemp(join(tmpdir(),'shipauto-durability-'))
for(const name of ['services','vendor','src'])await symlink(join(process.cwd(),name),join(dir,name))
const source=(await readFile('server.mjs','utf8')).replace("publicOrigin?'0.0.0.0'","publicOrigin?'127.0.0.1'").replace('await cloud(users.db)',"await cloud(users.db,process.env,'verification')")
assert.ok(source.includes("publicOrigin?'127.0.0.1'")&&source.includes("process.env,'verification'"))
await writeFile(join(dir,'server.mjs'),source)
const host='game.example.org',origin='https://'+host
const code=randomBytes(14).toString('hex')
let child,port,cookie=''
async function start(){
 child=spawn(process.execPath,['server.mjs'],{cwd:dir,env:{...process.env,GROUP_CODE:code,PUBLIC_ORIGIN:origin,PORT:'0'},stdio:['ignore','pipe','inherit']})
 const [out]=await once(child.stdout,'data')
 port=Number(/port: (\d+)/.exec(String(out))[1])
}
async function stop(){
 const done=once(child,'exit')
 child.kill('SIGTERM')
 await done
 child=null
}
function api(path,data,expected=200,token){
 return new Promise((resolve,reject)=>{
  const req=request({host:'127.0.0.1',port,path,method:data?'POST':'GET',headers:{Host:host,Origin:origin,'Content-Type':'application/json',Cookie:cookie,...(token?{Authorization:'Bearer '+token}:{})}},res=>{
   const parts=[]
   res.on('data',c=>parts.push(c))
   res.on('end',()=>{
    try{
     assert.equal(res.statusCode,expected,path+' status '+res.statusCode)
     const set=res.headers['set-cookie']?.[0]
     if(set){assert.match(set,/HttpOnly.*Secure/);cookie=set.split(';')[0]}
     resolve(JSON.parse(Buffer.concat(parts).toString()))
    }catch(e){reject(e)}
   })
  })
  req.on('error',reject);req.end(data&&JSON.stringify(data))
 })
}
try{
 await start()
 const account={name:'QA'+randomBytes(6).toString('hex'),password:randomBytes(18).toString('hex')}
 await api('/player/create',account,403)
 const a=await api('/player/create',{...account,code})
 const c=await api('/radio/v1/create',{mode:'private',name:'Driver'})
 const save={'shipauto.home.v1':JSON.stringify({xp:1300,bays:['diesel']}),['shipauto.campaign.v1.'+c.credentials.cousinId]:JSON.stringify({credentials:c.credentials,name:'Driver',mode:'private',host:true})}
 await api('/player/save',{id:a.id,version:a.version,save})
 await stop()
 cookie=''
 await start()
 const b=await api('/player/login',account)
 assert.deepEqual(b.save,save)
 const {token,...identity}=c.credentials
 const resumed=await api('/radio/v1/resume',identity,200,token)
 assert.equal(resumed.state.roomId,c.state.roomId)
 console.log('A fresh game server recovered account, garage, XP and private campaign from Supabase.')
}finally{if(child)await stop()}
