const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-angle=metal']})
 try{
 const page=await b.newPage({viewport:{width:1440,height:900}})
 const errors=[]
 page.on('pageerror',e=>{console.log(e);errors.push(e.message)})
 page.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,700));errors.push(m.text())}})
 await page.addInitScript(()=>localStorage.gumnshitaStep='1')
 await page.goto('http://127.0.0.1:'+(process.env.PORT||4178)+'/?play')
 const wait=fn=>page.waitForFunction(fn,null,{timeout:110000})
 await wait(()=>window.ship?.stats.frames>3)
 const result=await page.evaluate(async()=>{
  const {engines,engineMixer}=await import('/src/engines.js')
  const signatures={}
  for(const id of Object.keys(engines)){
   const audio=new OfflineAudioContext(1,24000,24000)
   const synth=engineMixer(audio,audio.destination,audio.createBuffer(1,24000,24000))
   synth({spec:{id},speed:0,rpm:3000,load:.77},false,false,false)
   const wave=(await audio.startRendering()).getChannelData(0)
   let energy=0,diff=0
   for(let i=12000;i<wave.length;i++){
    energy+=wave[i]**2;diff+=(wave[i]-wave[i-1])**2
   }
   if(!(energy>1&&Number.isFinite(diff)))throw Error('Engine output '+id)
   signatures[id]=Number(Math.sqrt(diff/energy).toFixed(5))
  }
  return signatures
 })
 console.log('Rendered engine signatures',result)
 assert.equal(new Set(Object.values(result)).size,10)
 async function photo(id,mode){
  const jpg=await page.evaluate(mode=>{
   const {renderer,camera,scene,car}=ship,cam=camera.clone()
   if(mode==='slide'){
    cam.position.copy(car.position);cam.position.x-=4.5;cam.position.y+=2.3;cam.position.z-=6.7
    cam.lookAt(car.position.x,car.position.y+.7,car.position.z+1.46);cam.fov=36
   }else{
    cam.position.set(7.25,1.96,-15.3);cam.lookAt(10.7,1.18,5);cam.fov=31
   }
   cam.updateProjectionMatrix();renderer.render(scene,cam)
   return renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1]
  },mode)
  fs.writeFileSync('/tmp/sa-'+id+'.jpg',Buffer.from(jpg,'base64'))
 }
 console.log('Traffic',await page.evaluate(()=>[ship.traffic.city,ship.traffic.cars.length,ship.stats.simTime]))
 assert(await page.evaluate(()=>ship.scene.getObjectByName("Road traffic").getObjectByName("Driver portrait")?.children.length>0))
 await wait(()=>ship.stats.simTime>5.6&&!ship.traffic.cars.some(v=>Math.abs(v.z-19)<8&&v.x>10))
 await page.evaluate(()=>{
  // The car is positioned below after the first pair of commuters has passed.
  const car=ship.cars[7]
  car.position.set(11.55,.025,19);car.rotation.set(0,0,0,'YXZ')
  ship.p.set(10,0,19)
 })
 await page.keyboard.press('f')
 await wait(()=>ship.stats.driver)
 await page.keyboard.down('w')
 await wait(()=>ship.stats.speed>13||ship.stats.bumps>0)
 console.log('Before drift',await page.evaluate(()=>[ship.car.name,ship.p.toArray(),ship.stats.speed,ship.stats.bumps]))
 assert(await page.evaluate(()=>ship.stats.speed>13))
 await page.keyboard.down('a');await page.keyboard.down('Shift')
 await wait(()=>ship.stats.slide>.6&&ship.stats.smoke>29&&ship.car.cabin.drive.lat< -1.2)
 await photo('tire-haze','slide')
 const status=await page.evaluate(()=>[ship.p.toArray(),ship.stats.slide,ship.stats.smoke,ship.stats.rpm,ship.car.cabin.drive.lat])
 console.log('Sliding',status)
 assert(await page.evaluate(()=>ship.car.getObjectByName("Driver portrait")?.children.length>0))
 await page.keyboard.up('Shift');await page.keyboard.up('a');await page.keyboard.up('w')
 await page.keyboard.down('Space')
 await wait(()=>Math.abs(ship.stats.speed)<.1)
 await page.keyboard.up('Space')
 await page.keyboard.press('r')
 await page.evaluate(()=>{
  ship.car.position.set(2.48,.025,-25.16)
  ship.car.rotation.y=-Math.PI/2
 })
 await page.keyboard.press('f')
 await wait(()=>!ship.stats.riding&&ship.stats.smoke===0)
 await wait(()=>ship.traffic.cars.some(c=>c.lane.phase==='red'&&c.speed===0&&c.z<0&&Math.abs(c.at-c.lane.stop)<4))
 await photo('stop-line','light')
 console.log('Red',await page.evaluate(()=>[ship.stats.simTime,ship.traffic.cars.filter(c=>!c.speed).map(c=>[c.x,c.z])]))
 await wait(()=>ship.traffic.lanes[0].phase==='green'&&ship.traffic.cars.some(c=>c.speed>2&&Math.abs(c.z)<4))
 await photo('green-light','light')
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
