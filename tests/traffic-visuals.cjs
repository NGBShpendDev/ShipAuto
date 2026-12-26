// Controlled street-level cameras, real traffic simulation and production shaders.
// Only expose objects in this disposable page. No save file or player account.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {chromium}=require('playwright')
const url='http://127.0.0.1:'+(process.env.PORT||4269)+'/'
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--ignore-gpu-blocklist']})
 try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,650));errors.push(m.text())}})
 for(const f of ['game','traffic','trafficFrames','trafficWeather','trafficLights','commuterMotion','commuterStyle','lanes','collection','occupant']){
  const file='src/'+f+'.js'
  assert.equal((await (await p.request.get(url+file)).text())===fs.readFileSync(file,'utf8'),true,file)
 }
 await p.route('**/src/game.js',async route=>{
  const response=await route.fetch()
  await route.fulfill({response,body:(await response.text()).replace('window.ship={','window.ship={commuters,w,map,damage,renderView,')})
 })
 await p.goto(url+'?play')
 await p.waitForFunction(()=>window.ship?.stats.frames>4,null,{timeout:120000})
 await p.evaluate(()=>window.requestAnimationFrame=()=>0)
 await p.waitForTimeout(500)
 const result=await p.evaluate(async video=>{
 const {w,commuters,traffic:f,map,damage,scene,renderer,camera,renderView,cars}=ship
 const {moveTraffic,populate}=await import('/src/lanes.js')
 const canvas=renderer.domElement,stills=[],metrics={spray:0,wipers:new Set(),passing:false,lights:0,passenger:false}
 const group=scene.getObjectByName('Road traffic')
 const dt=1/30
 let q,time,focus=ship.p.clone(),obstacles
 function stage(shot){
  const wet=shot>0
  Object.assign(f,populate('Gumnshita'))
  q=f.cars[[4,5,9][shot]]
  f.cars=[q]
  const z=[21,17,-19][shot],s=shot===2?-1:1
  q.at=shot===0?100:q.lane.cross-s*z
  Object.assign(q,q.lane.pose(q.at),{cooldown:0,speed:9})
  const stop=cars[0]
  const parked=q.lane.pose(q.at+23)
  stop.position.set(parked.x,map.ground(parked.x,parked.z)+.004,parked.z);stop.rotation.set(0,parked.yaw,0)
  stop.visible=shot===0
  obstacles=shot===0?[{...parked,speed:0,spec:stop.spec}]:[]
  time=shot===2?16:2
  f.time=time
  for(let j=0;j<75;j++)w.update(time,dt,focus,wet,map.ground,shot===2,shot===2?1336:1100)
 }
 function render(i,draw){
  const shot=Math.floor(i/90),t=(i%90)/30
  if(i%90===0)stage(shot)
  const wet=shot!==0,dark=shot===2
  for(let j=0;j<2;j++)moveTraffic(f,dt/2,time+=dt/2,obstacles,wet)
  focus.set(q.x,0,q.z)
  if(shot===0){
   const view=q.lane.pose(q.at-8,-4.4+.84*t)
   camera.position.set(view.x,map.ground(view.x,view.z)+3.2-.47*t,view.z)
  }
  if(shot===1)camera.position.set(8.6+t*.44,1.33+.14*t,q.z-6.7+.6*t)
  if(shot===2)camera.position.set(11.1+.48*t,1.29+.2*t,q.z+7.4)
  camera.fov=[34,33,33][shot];camera.lookAt(q.x,map.ground(q.x,q.z)+.91,q.z);camera.updateProjectionMatrix()
  w.update(time,dt,focus,wet,map.ground,dark,dark?1336:1100)
  commuters.draw(focus,Number(dark),0,false,damage,Number(wet),canvas.height)
  const car=group.children.find(o=>o.visible)
  metrics.passenger||=!!car.getObjectByName('Front passenger')?.visible
  metrics.spray=Math.max(metrics.spray,scene.getObjectByName('Traffic spray').geometry.drawRange.count)
  metrics.lights=Math.max(metrics.lights,scene.getObjectByName('Traffic light spill').geometry.drawRange.count)
  if(wet)metrics.wipers.add(car.getObjectByName('Rain wipers').userData.angle.toFixed(2))
  if(!shot&&q.signal===-1&&q.offset<-.5)metrics.passing=true
  if(!draw)return
  w.puddles(camera);w.culling.prepare(camera,true)
  try{renderView(scene,camera)}finally{w.culling.restore()}
 }
 const samples=[10,45,81,99,135,174,187,219,255]
 if(!video){
  for(let i=0;i<270;i++){
   const shot=samples.includes(i)
   render(i,shot)
   if(shot)stills.push(canvas.toDataURL('image/jpeg',.93).split(',')[1])
  }
  return {stills,metrics:{...metrics,wipers:metrics.wipers.size}}
 }
 },false)
 console.log(result.metrics)
 result.stills.forEach((s,i)=>fs.writeFileSync('/tmp/sa-motion-'+i+'.jpg',Buffer.from(s,'base64')))
 assert(result.metrics.spray>10&&result.metrics.lights>12&&result.metrics.wipers>10&&result.metrics.passing&&result.metrics.passenger)
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
