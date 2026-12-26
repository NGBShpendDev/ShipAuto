const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {randomBytes}=require('node:crypto')
const url='http://127.0.0.1:'+(process.env.PORT||4178)+'/'
;(async()=>{
 const browsers=[]
 try{
  const errors=[],room=randomBytes(12).toString('hex')
  const wait=(page,fn)=>page.waitForFunction(fn,null,{timeout:100000})
  async function join(observer=false){
   const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-angle=metal','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']})
   browsers.push(browser)
   const page=await browser.newPage({viewport:observer?{width:1200,height:750}:{width:800,height:500}})
   page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
   page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,350))})
   await page.addInitScript(()=>localStorage.gumnshitaStep='1')
   assert.equal(await (await page.request.get(url+'src/game.js')).text(),fs.readFileSync('src/game.js','utf8'))
   await page.goto(url+(observer?'?play#':'?low#')+room)
   await wait(page,()=>window.ship?.stats.trafficShared&&ship.traffic?.tick)
   console.log('Connected at',await page.evaluate(()=>ship.traffic.tick))
   return page
  }
  const a=await join(),b=await join(true)
  await wait(a,()=>ship.stats.peers===1)
  await a.evaluate(()=>ship.p.set(2,0,1.75))
  await a.waitForTimeout(650)
  await a.keyboard.press('f')
  await wait(a,()=>ship.stats.driver)
  await b.keyboard.press('ArrowUp')
  // Approach a real oncoming commuter head-on in a clear section of road.
  const start=await a.waitForFunction(()=>{
   const q=ship.traffic.cars.find(v=>Math.abs(v.z)<16&&v.z*Math.cos(v.yaw)>7)
   if(!q)return false
   const dir=Math.sign(Math.cos(q.yaw))
   ship.car.position.set(10+dir*1.55,.025,-dir*12)
   ship.car.rotation.set(0,dir>0?Math.PI:0,0,'YXZ')
   return {slot:q.slot}
  },null,{timeout:60000})
  const {slot}=await start.jsonValue()
  console.log('Approaching commuter',slot)
  await a.keyboard.down('w')
  await wait(a,()=>ship.stats.trafficStop>0)
  await a.keyboard.up('w')
  await a.keyboard.down('Space')
  await wait(b,()=>ship.cars[0].cabin.damage>0&&ship.traffic.cars.some(v=>v.crashes&&v.signal===2))
  const read=page=>page.evaluate(()=>{
   const v=ship.traffic.cars.find(v=>v.crashes)
   return [v.slot,v.horn,v.crashes,ship.cars[0].cabin.damage,ship.cars[0].cabin.revision]
  })
  const result=await read(a)
  assert.deepEqual(await read(b),result)
  assert.equal(result[0],slot)
  console.log('Both clients agree on slot, horn, crash count, damage and revision',result)
  console.log("Visible commuter",await b.evaluate(()=>ship.scene.getObjectByName("Road traffic").children.filter(o=>o.visible&&o.userData.slot===ship.traffic.cars.find(v=>v.crashes).slot).map(o=>[o.name,o.cabin.damage,o.children.filter(q=>q.name==="Indicator").map(q=>q.material.userData.blinker)])))
  await wait(b,()=>ship.scene.getObjectByName('Road traffic').children.some(root=>root.visible&&root.cabin.damage&&root.children.some(o=>o.name==='Indicator'&&o.material.visible)))
  const shot=await b.evaluate(()=>{
   const {scene,renderer,camera,traffic}=ship
   const v=traffic.cars.find(v=>v.crashes),cam=camera.clone()
   const dir=Math.sign(Math.cos(v.yaw))
   cam.position.set(v.x+dir*3.9,2.5,v.z+dir*7.55)
   cam.lookAt(v.x,.93,v.z-dir*1.8);cam.fov=39;cam.updateProjectionMatrix()
   renderer.render(scene,cam)
   return renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1]
  })
  assert(shot.length>18000,'Missing spectator render')
  fs.writeFileSync('/tmp/sa-shared-crash.jpg',Buffer.from(shot,'base64'))
  await wait(b,()=>ship.traffic.cars.some(v=>v.crashes&&v.signal===0&&v.speed>0)||ship.traffic.cars.some(v=>v.crashes&&v.signal===0&&v.braking))
  await a.keyboard.press('g')
  await wait(b,()=>ship.cars[0].cabin.damage===0)
  assert.deepEqual(errors,[])
  console.log('Hazards, recovery and shared repair passed')
 }finally{await Promise.all(browsers.map(b=>b.close()))}
})()
