import http from 'node:http'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {extname,resolve} from 'node:path'
import {homedir} from 'node:os'
import {cloud} from './services/players/cloud.mjs'
import {accounts} from './services/players/accounts.mjs'
import {WebSocketServer} from './vendor/ws/wrapper.mjs'
import {initial,validLook} from './src/characters/catalog.js'
import {roomTraffic,recordImpact} from './services/traffic.mjs'
import {fleet,parked} from './src/fleet.js'
import {neighborhood} from './src/home/room.js'
import {jobs} from './src/layout.js'
const root=fileURLToPath(new URL('./',import.meta.url))
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.glb':'model/gltf-binary','.jpg':'image/jpeg','.png':'image/png'}
const publicOrigin=process.env.PUBLIC_ORIGIN||process.env.RENDER_EXTERNAL_URL||''
if(publicOrigin&&(new URL(publicOrigin).origin!==publicOrigin||!publicOrigin.startsWith('https://')))throw Error('Expected a public HTTPS origin')
if(process.env.RENDER&&!publicOrigin)throw Error('Missing Render public URL')
const port=Number(process.env.PORT||4178)
const host=publicOrigin?'0.0.0.0':process.env.HOST||'127.0.0.1'
const local=host==='127.0.0.1'
const origins=publicOrigin?[publicOrigin]:local?['http://localhost:'+port,'http://127.0.0.1:'+port]:[]
const rooms=new Map()
// Render's filesystem is disposable. The two SQLite connections share one
// local working database, hydrated from the private cloud snapshot before listen.
if(publicOrigin){
 process.env.PLAYER_DB=process.env.CAMPAIGN_DB='/tmp/shipauto-'+process.pid+'-'+Date.now()+'.sqlite'
}
const users=origins.length?accounts({
 file:process.env.PLAYER_DB||(process.env.CAMPAIGN_DB===':memory:'?':memory:':resolve(homedir(),'.shipauto','players.sqlite')),
 publicOrigin,port,
 inRoom:(id,key)=>[...(rooms.get('village/'+key)?.players.keys()||[])].some(s=>s.account?.id===id),
 signOut:digest=>{for(const socket of ws.clients)if(socket.account?.digest===digest)socket.close(1008,'Signed out')}
}):null
const backup=publicOrigin?await cloud(users.db):null
if(backup){
 setInterval(()=>backup.flush().catch(()=>console.error('Cloud checkpoint pending')),30000).unref()
 process.once('SIGTERM',async()=>{
  server.close()
  try{await backup.flush()}finally{process.exit()}
 })
}
function sameHost(req){
 return origins.includes((publicOrigin?'https://':'http://')+req.headers.host)&&
  (!req.headers.origin||origins.includes(req.headers.origin))
}
const server=http.createServer(async(req,res)=>{
 try{
  const u=new URL(req.url,'http://localhost')
  let path=u.pathname==='/'?'/index.html':u.pathname
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('X-Frame-Options','DENY')
  if(path==='/life-version'){res.setHeader('Cache-Control','no-store');res.end('1');return}
  if(path==='/traffic-version'){res.setHeader('Cache-Control','no-store');res.end('2');return}
  if(path==='/healthz'){if(backup&&!backup.ready)res.statusCode=503;res.end('ok');return}
  if(path==='/player'||path.startsWith('/player/')){
   if(!users||!sameHost(req)||req.method!=='GET'&&!req.headers.origin){
    res.writeHead(403);res.end();return
   }
   return await users.route(req,res,path,backup)
  }
  if(path.startsWith('/radio/')&&process.env.CAMPAIGN_EXTERNAL!=='1'&&users){
   if(publicOrigin&&req.method==='POST'&&!users.identity(req)){
    res.writeHead(401,{'Content-Type':'application/json'});res.end('{"error":"ACCESS_DENIED"}');return
   }
   const {localCampaign}=await import('./services/campaign/local.mjs')
   return await localCampaign(req,res,server,origins,backup)
  }
  if(path==='/homes-version'){res.setHeader('Cache-Control','no-store');res.end('3');return}
  const district=/^\/districts\/(prishtina|gjlian)\/(\w+\.js|vendor\/[\w./-]+\.js|assets\/[\w./-]+\.(glb|jpg|png))$/.test(path)
  const market=/^\/districts\/gjlian\/(vendor\/meshopt_decoder\.mjs|market\/(market\.glb|bounds\.json|reflections\.jpg|index\.js|crowd\.js|performance\.js|exchange\.js))$/.test(path)
  const type=market&&path.endsWith('.mjs')?'text/javascript':market&&path.endsWith('.json')?'application/json':types[extname(path)]
  if((!district&&!market&&!/^\/(index\.html|style\.css|(assets|vendor|src)\/[\w./-]+)$/.test(path))||path.includes('..')||!type)throw Error()
  if(publicOrigin&&path!=='/assets/gumnshita-pass.png'&&/\.(glb|jpg|webp|png)$/.test(path)&&!users.identity(req)){
   res.writeHead(401);res.end();return
  }
  const data=await readFile(root+path.slice(1))
  res.writeHead(200,{'Content-Type':type,'Cache-Control':publicOrigin&&/\.(glb|jpg|webp|png)$/.test(path)?'private,max-age=86400':'no-cache'});res.end(data)
 }catch{res.writeHead(404);res.end()}
})
const ws=new WebSocketServer({server,path:'/village',perMessageDeflate:!!publicOrigin,maxPayload:2048})
server.once('close',()=>{if(!backup)users?.close()})
let serial=1
ws.on('connection',(socket,req)=>{
 if(users&&!sameHost(req))return socket.close(1008,'Wrong server address')
 socket.account=users?.identity(req)
 if(publicOrigin&&(!socket.account||req.headers.origin!==publicOrigin))return socket.close(1008,'Sign in to play online.')
 const query=new URL(req.url,'http://localhost').searchParams
 const key=query.get('room'),campaign=query.has('campaign')
 if(!/^[a-f0-9]{24}$/.test(key))return socket.close(1008,'Invalid invite')
 const channel=(campaign?'campaign/':'village/')+key
 if(!rooms.has(channel)){
  const r={players:new Map(),cars:parked(),step:0,campaign}
  r.homes=neighborhood(r)
  r.traffic=roomTraffic(r)
  rooms.set(channel,r)
 }
 const r=rooms.get(channel)
 if(r.players.size>=4)return socket.close(1008,'Room full')
 if(socket.account)for(const other of r.players.keys()){
  if(other.account?.id===socket.account.id)return socket.close(1008,'Already in this room on another device.')
 }
 const p={id:serial++,space:0,visit:0,look:initial(),revision:0,vehicle:-1,seat:-1,x:0,z:5,yaw:Math.PI,air:0,speed:0}
 r.players.set(socket,p)
 socket.send(JSON.stringify({id:p.id,homes:1}))
 socket.on('close',()=>{
  r.homes.disconnect(p)
  r.players.delete(socket)
  if(!r.players.size)rooms.delete(channel)
 })
 socket.on('message',raw=>{
  let o;try{o=JSON.parse(raw)}catch{return}
  if(!o)return
  if(o.visit!==undefined&&o.visit!==p.visit&&!(o.action==='home'&&o.op==='sync'))return
  if(o.action==='home'){
   if(socket.account&&o.op==='join')o.name=socket.account.name
   return r.homes.handle(p,socket,o)
  }
  if(o.action==='trafficHit'||o.action==='roadPose'||campaign&&!p.space&&['impact','repair'].includes(o.action))
   return r.traffic.handle(p,o)
  const cars=r.homes.cars(p)
  const guest=p.space&&p.space!==p.id
  const locked=v=>guest||v?.owner&&v.owner!==p.id
  if(o.action==='wear'){
   if(!validLook(o.look))return
   p.look=o.look
   p.revision++
  }else if(o.action==='shot'&&!p.space&&p.seat<0&&[1,2].includes(o.weapon)){
   p.weapon=o.weapon;p.combat=null;p.fire=(p.fire||0)+1
  }else if(o.action==='impact'||o.action==='repair'){
   const v=Number.isInteger(o.vehicle)&&cars[o.vehicle]
   if(!v||Math.hypot(p.x-v.x,p.z-v.z)>6.5)return
   if(locked(v)&&(o.action!=='impact'||p.seat!==0||Math.hypot(p.x-v.x,p.z-v.z)>5.7||o.force>Math.abs(p.speed)+6))return
   if(o.action==='repair'){
    if(p.seat!==0&&(p.seat>=0||Math.hypot(p.x-v.x,p.z-v.z)>4.2))return
    if(p.seat===0&&p.vehicle!==o.vehicle)return
    v.impacts=[]
   }else{
    if(p.seat!==0||![o.x,o.z,o.force].every(Number.isFinite)||Math.abs(o.x)>1.1||Math.abs(o.z)>2.8||o.force<2.8||o.force>43)return
    if(recordImpact(v,o.x,o.z,o.force))r.traffic.react(p,v,o.force)
    return
   }
   v.revision=(v.revision||0)+1
  }else if(o.action==='controls'){
   const v=Number.isInteger(o.vehicle)&&cars[o.vehicle]
   if(!v||locked(v)||(p.seat<0?Math.hypot(p.x-v.x,p.z-v.z)>4.2:p.seat!==0||p.vehicle!==o.vehicle))return
   if([-1,0,1,2].includes(o.signal))v.signal=o.signal
   v.lights=!!o.lights;v.open=!!o.open&&Math.abs(v.speed)<1.5
  }else if(o.action==='enter'&&(r.homes.hasKeys(p)||guest||cars[o.vehicle]?.owner)&&p.seat<0){
   const id=o.vehicle??0, car=Number.isInteger(id)&&cars[id]
   if(!car||Math.hypot(p.x-car.x,p.z-car.z)>=4.2)return
   p.seat=(locked(car)?[1,2,3]:[0,1,2,3]).find(i=>![...r.players.values()].some(v=>v.space===p.space&&v.vehicle===id&&v.seat===i))??-1
   if(p.seat>=0){p.vehicle=id;p.weapon=0;p.combat=null;p.x=car.x;p.z=car.z}
  }else if(o.action==='exit')r.homes.leaveSeat(p)
  else if(o.action==='step'&&!p.space&&!campaign&&o.step===r.step+1&&r.step<jobs.length){
   const j=jobs[r.step]
   if(Math.hypot(p.x-j[2],p.z-j[3])<5.2&&(r.step<3?p.seat<0:p.seat>=0)){
    if(++r.step===1)r.homes.unlock()
   }
  }else if(o.action==='move'){
   if(![o.x,o.z,o.yaw,o.speed,o.air].every(v=>Number.isFinite(v)&&Math.abs(v)<10000))return
   if(p.seat<0){
    const weapon=!p.space&&[1,2].includes(o.weapon)?o.weapon:0
    const c=o.combat
    p.combat=!weapon&&!p.space&&o.air===0&&['guard','jab','cross','block','kick','hit','dodge','down'].includes(c?.name)
     &&[c.u,c.weight].every(v=>Number.isFinite(v)&&v>=0&&v<=1)
     ?{name:c.name,u:c.u,weight:c.weight,mirror:!!c.mirror,range:Number.isFinite(c.range)?Math.max(.5,Math.min(c.range,2)):undefined}:null
    const unit=v=>weapon&&Number.isFinite(v)?Math.max(0,Math.min(1,v)):0
    Object.assign(p,{weapon,x:o.x,z:o.z,yaw:o.yaw,speed:o.speed,air:o.air,
     zoom:unit(o.zoom),loading:unit(o.loading),pitch:weapon&&Number.isFinite(o.pitch)?Math.max(-1.38,Math.min(1.38,o.pitch)):0})
   }
   else if(p.seat===0){
    const car=cars[p.vehicle]
    if(!r.traffic.move(p,car,fleet[car.model??p.vehicle],o))Object.assign(car,{x:o.x,z:o.z,yaw:o.yaw,speed:o.speed,steer:Math.abs(o.steer)<=1?Number(o.steer):0,braking:!!o.braking})
    if(Math.abs(o.speed)>1.5)car.open=false
   }
   if(p.seat>=0){
    const {x,z,yaw,speed}=cars[p.vehicle]
    Object.assign(p,{x,z,yaw,speed})
   }
  }
 })
})
setInterval(()=>{
 for(const r of rooms.values()){
  r.traffic.tick()
  for(const [socket,p] of r.players){
  if(socket.account?.expires<=Date.now()){socket.close(1008,'Sign in again');continue}
  if(socket.readyState===1&&socket.bufferedAmount<20000)socket.send(JSON.stringify({...r.homes.snapshot(p),traffic:r.traffic.snapshot(p)}))
  }
 }
},50).unref()
server.listen(port,host,()=>{
 if(!port&&local&&!publicOrigin){
  const actual=server.address().port
  origins.splice(0,origins.length,'http://localhost:'+actual,'http://127.0.0.1:'+actual)
 }
 console.log('ShipAuto',server.address())
})
