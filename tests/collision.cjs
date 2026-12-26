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

 const wait=fn=>page.waitForFunction(fn,null,{timeout:25000})
 const photo=id=>page.screenshot({path:'/tmp/sa-'+id+'.jpg',quality:96})
 await page.evaluate(()=>{
  const v=ship.car
  ship.p.set(v.position.x,0,v.position.z+1.57)
 })
 await press('f')
 await wait(()=>ship.stats.transition>.34)
 await photo('reach')
 await wait(()=>ship.stats.transition>.56)
 await photo('duck')
 await wait(()=>ship.stats.transition===0)
 assert(await page.evaluate(()=>!ship.me.root.visible))
 await press('z');await wait(()=>ship.car.cabin.blink===-1)
 await press('x');await wait(()=>ship.car.cabin.blink===1)
 await press('j');await wait(()=>ship.car.cabin.blink===2)
 await press('j');await wait(()=>ship.car.cabin.signal===0)
 await press('f');await wait(()=>ship.stats.transition>.48)
 await photo('exit')
 await wait(()=>ship.stats.transition===0)
 assert(await page.evaluate(()=>ship.me.root.visible))
 await page.evaluate(()=>{
  const v=ship.car
  v.position.set(2.55,.025,-50)
  v.rotation.set(0,Math.PI,0,'YXZ')
  ship.p.set(4,0,-50)
 })
 await press('f');await press('v')
 await page.keyboard.down('w')
 await wait(()=>ship.stats.speed>6)
 await photo('speed')
 await wait(()=>ship.stats.damage>0)
 await page.keyboard.up('w')
 await page.keyboard.down('Space')
 await snap('fracture')
 await page.keyboard.up('Space')
 const after=await page.evaluate(()=>({
  damage:ship.stats.damage,
  other:ship.cars[8].cabin.damage,
  cracks:ship.car.cabin.cracks.length,
  panes:ship.car.cabin.glass.filter(o=>o.broken).length,
  changed:ship.car.cabin.panels.filter(p=>p.o.geometry.attributes.position.array.some((x,i)=>Math.abs(x-p.original[i])>.02)).length
 }))
 console.log(after)
 assert(after.damage>10&&after.changed>0&&after.cracks>0)
 await press('v')
 await page.evaluate(()=>ship.car.position.z-=4)
 await press('Escape')
 const shot=await page.evaluate(()=>{
  const {renderer,camera,car,scene}=ship
  camera.position.copy(car.position);camera.position.x+=3;camera.position.y+=1.78;camera.position.z+=4.17
  camera.lookAt(car.position.x,.75,car.position.z+.53);camera.fov=36;camera.updateProjectionMatrix()
  renderer.render(scene,camera);return renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1]
 })
 require('fs').writeFileSync('/tmp/sa-dents.jpg',Buffer.from(shot,'base64'))
 await press('Escape')
 await press('g')
 await wait(()=>ship.stats.damage===0)
 assert(await page.evaluate(()=>ship.car.cabin.cracks.length===0&&ship.car.cabin.glass.every(o=>!o.broken)&&ship.car.cabin.panels.every(p=>p.o.geometry.attributes.position.array.every((x,i)=>x===p.original[i]))))
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
