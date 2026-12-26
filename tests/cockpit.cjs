const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-angle=metal']})
 try{
 const page=await b.newPage({viewport:{width:1280,height:800}})
 const errors=[]
 page.on('pageerror',e=>{console.log(e);errors.push(e.message)})
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,250))})
 await page.addInitScript(()=>localStorage.gumnshitaStep='1')
 await page.goto('http://127.0.0.1:'+(process.env.PORT||4178)+'/')
 await page.waitForFunction(()=>window.ship?.stats.frames>4,null,{timeout:90000})
 const press=k=>page.keyboard.press(k)
 const snap=async id=>{await page.waitForTimeout(440);await page.screenshot({path:'/tmp/sa-'+id+'.jpg',quality:96})}
 for(let i=0;i<9;i++){
  await page.evaluate(i=>{
   const v=ship.cars[i],a=v.rotation.y
   ship.p.set(v.position.x+1.41*Math.cos(a),0,v.position.z-1.41*Math.sin(a))
  },i)
  await press('f');await press('v')
  await page.waitForFunction(()=>ship.stats.cockpit)
  await press('l');await press('o')
  await page.waitForFunction(()=>ship.car.cabin.doors.every(d=>Math.abs(d.rotation.y)>.9),null,{timeout:3000})
  assert(await page.evaluate(()=>ship.car.cabin.lights))
  assert(await page.evaluate(()=>['DriverLeft','DriverRight'].every(k=>ship.car.getObjectByName(k))))
  await press('z')
  await page.waitForFunction(()=>ship.car.cabin.blink===-1)
  assert(await page.evaluate(()=>ship.car.children.filter(o=>o.name==='Indicator'&&o.material.visible).length===2))
  await press('z')
  await press('o')
  await snap('cab'+i)
  console.log(await page.evaluate(()=>[ship.car.name,ship.car.cabin.doors.length,ship.camera.position.toArray()]))
  if(i===0){
   await press('n');await page.waitForTimeout(900);await snap('night');await press('n')
   await press('z')
   await page.keyboard.down('w');await page.keyboard.down('a')
   await page.waitForFunction(()=>ship.stats.speed>1.25&&ship.car.cabin.steer>.68)
   await page.keyboard.up('w');await page.keyboard.up('a')
   await page.waitForFunction(()=>ship.car.cabin.signal===0)
   await page.keyboard.down('Space')
   await page.waitForFunction(()=>ship.car.cabin.braking&&ship.stats.speed<.5)
   await page.keyboard.up('Space')
   assert(await page.evaluate(()=>ship.car.cabin.mirrors.length===3))
  }
  await press('v');await press('o')
  if(i===2||i===3)await snap('out'+i)
  await press('f');await page.waitForFunction(()=>!ship.stats.riding)
 }
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
