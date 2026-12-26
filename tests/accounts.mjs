import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {once} from 'node:events'
import {WebSocket} from '../vendor/ws/wrapper.mjs'
const base='http://127.0.0.1:'+process.env.PORT
function device(){
 let cookie='',id
 return {
  async api(path='',data,status=200,origin=base){
   const r=await fetch(base+'/player'+path,{method:data?'POST':'GET',headers:{'Content-Type':'application/json',Origin:origin,Cookie:cookie},body:data&&JSON.stringify({id,...data})})
   const body=await r.json().catch(()=>({}))
   assert.equal(r.status,status,body.error||path)
   if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
   if(body.id)id=body.id
   return body
  },
  room(key){
   return new WebSocket(base.replace('http','ws')+'/village?room='+key,{headers:{cookie,origin:base}})
  }
 }
}
const a=device(),b=device(),other=device()
const name='A'+randomBytes(7).toString('hex'),password=randomBytes(18).toString('hex')
const save={'shipauto.home.v1':JSON.stringify({xp:700,bays:['diesel','adriatic'],color:2}),'gumnshitaStep':'3'}
const first=await a.api('/create',{name,password,save})
await other.api('/create',{name:name.toLowerCase(),password},409)
await b.api('/login',{name,password:'incorrect password'},401)
assert.deepEqual((await b.api('/login',{name,password})).save,save)
const friend=await other.api('/create',{name:'B'+name,password})
assert.deepEqual(friend.save,{})
const key=randomBytes(12).toString('hex')
await other.api('/save',{id:first.id,version:1,save},401)
await a.api('/save',{version:1,save},403,'https://example.com')
await b.api('/save',{version:1,save:{...save,gumnshitaStep:'4'}})
await a.api('/save',{version:1,save},409)
assert.equal((await a.api()).save.gumnshitaStep,'4')
await a.api('/invite',{name:friend.name,room:key},403)
const socket=a.room(key)
await once(socket,'open')
try{
 await a.api('/invite',{name:friend.name,room:key})
 const [invite]=(await other.api('/inbox',{})).invites
 assert.deepEqual(invite,{name,room:key,sender:first.id})
 assert.equal((await other.api('/inbox',{dismiss:first.id})).invites.length,0)
 assert.equal((await b.api('/inbox',{})).invites.length,0)
 await a.api('/logout',{})
 assert.equal((await a.api()).id,null)
 assert.equal((await b.api()).id,first.id)
 console.log('Accounts, cross-device saves, stale writes, isolation, room invites and sign-out passed')
}finally{socket.close()}
