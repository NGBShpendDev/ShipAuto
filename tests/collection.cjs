const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base='http://127.0.0.1:'+(process.env.PORT||4178)
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-angle=metal']})
 try{
 const p=await b.newPage({viewport:{width:1350,height:840}})
 const errors=[]
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 p.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,300))})
 p.on('response',s=>{if(s.status()>=400)console.log(s.url(),s.status())})
 await p.goto(base+'/')
 await p.waitForFunction(()=>window.ship?.stats.frames>3,null,{timeout:90000})
 const result=await p.evaluate(async()=>{
  const {fleet}=await import('/src/fleet.js'),{blocked}=await import('/src/layout.js')
  return ship.cars.map((o,i)=>[o.name,o.wheels.length,blocked(o.position.x,o.position.z,fleet[i].width/2)])
 })
 console.log(result)
 assert.equal(result.length,9)
 for(const [,count,blocked] of result){assert.equal(count,4);assert(!blocked)}
 await p.screenshot({path:'/tmp/sa-game.jpg',quality:96})
 await p.evaluate(()=>{ship.p.set(-4,0,-8.06)})
 await p.keyboard.press('e')
 await p.waitForFunction(()=>ship.stats.step===1)
 for(let i=0;i<9;i++){
  await p.evaluate(i=>{
   const v=ship.cars[i],a=v.rotation.y
   ship.p.set(v.position.x+1.41*Math.cos(a),0,v.position.z-1.41*Math.sin(a))
  },i)
  await p.keyboard.press('f')
  await p.waitForFunction(i=>ship.car===ship.cars[i]&&ship.stats.driver,i,{timeout:3000})
  await p.keyboard.down('w');await p.waitForTimeout(400);await p.keyboard.up('w')
  assert(await p.evaluate(()=>ship.stats.speed>0&&ship.car.wheels.every(w=>Number.isFinite(w.rotation.x)&&w.rotation.x<0)))
  console.log('Driving',await p.evaluate(()=>[ship.car.name,ship.stats.speed,ship.car.wheels[0].rotation.x]))
  await p.keyboard.down('Space');await p.waitForTimeout(540);await p.keyboard.up('Space')
  await p.keyboard.press('f')
  await p.waitForFunction(()=>!ship.stats.riding,null,{timeout:3000})
 }
 await p.keyboard.press('c')
 await p.click('#studio [data-do="add"]')
 await p.click('#studio [data-do="view:Wardrobe"]')
 for(let i=0;i<5;i++){
  await p.click('#studio [data-do="next:top"]')
  if(i>=3){
   await p.waitForTimeout(260)
   await p.screenshot({path:'/tmp/sa-coat'+i+'.jpg',quality:92})
  }
 }
 await p.click('#studio [data-do="apply"]')
 assert.equal(await p.evaluate(()=>ship.me.look.top),7)
 await p.keyboard.press('Escape')
 await p.evaluate(()=>document.querySelector('#menu').style.display='none')
 await p.evaluate(async()=>{
  const {Vector3}=await import('/vendor/three.module.js')
  const {renderer,scene,camera}=ship
  window.shot=(name,eye,target,fov)=>{
   camera.fov=fov;camera.updateProjectionMatrix()
   camera.position.fromArray(eye);camera.lookAt(...target)
   renderer.render(scene,camera)
   return renderer.domElement.toDataURL('image/jpeg',.96).split(',')[1]
  }
 })
 const fs=require('fs')
 for(const [name,eye,target,fov] of [
 ['store',[23.39,1.61,-9.78],[24,1.46,-12.62],44],
 ['home',[-3.5,1.64,-8.40],[-6.16,1.23,-9.71],42],
 ['fleet',[1.6,1.51,-3.76],[2.87,.85,-10.1],37],
 ['coupe',[1,1.45,1.68],[-4.76,.76,4.63],38],
 ['diesel',[8.2,1.4,4.1],[3,.78,.2],36]
 ]){
 const data=await p.evaluate(args=>shot(...args),[name,eye,target,fov])
 fs.writeFileSync('/tmp/sa-'+name+'.jpg',Buffer.from(data,'base64'))
 }
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
