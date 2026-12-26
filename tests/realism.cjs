const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const folder=process.env.FRAMES||'previews/mahalla'
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--use-angle=metal']})
 try{
 const p=await b.newPage({viewport:{width:1440,height:900}})
 const failures=[]
 p.on('pageerror',e=>{console.log(e.stack);failures.push(e.message)})
 p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(-1300));if(/Shader|WebGL/.test(m.text()))failures.push(m.text())}})
 p.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())})
 await p.goto('http://127.0.0.1:'+(process.env.PORT||4267)+'/'+(process.env.QUERY||''))
 await p.waitForFunction(()=>window.ship?.stats.frames>12,null,{timeout:90000})
 const shot=async(name,delay=430)=>{
  await p.waitForTimeout(delay)
  await p.screenshot({path:folder+'/'+name+'.jpg',quality:95})
 }
 const warp=async(x,z,yaw)=>p.evaluate(([x,z,yaw])=>{
  ship.p.set(x,0,z);ship.me.root.rotation.y=Math.PI+yaw
  for(let i=0;i<9;i++){
   const rem=yaw-ship.stats.yaw
   if(Math.abs(rem)<.002)break
   dispatchEvent(new MouseEvent('mousemove',{buttons:1,movementX:Math.round(-rem/.003)}))
  }
 },[x,z,yaw])
 await shot('Courtyard')
 assert.equal(await p.evaluate(()=>ship.stats.joints),89)
 const measure=async()=>p.evaluate(async()=>{
  const frames=ship.stats.frames,t=performance.now()
  await new Promise(r=>setTimeout(r,2400))
  return Math.round(10000*(ship.stats.frames-frames)/(performance.now()-t))/10
 })
 console.log(await p.evaluate(()=>[ship.stats.joints,ship.renderer.info.render]))
 await p.setViewportSize({width:2560,height:1440})
 await p.waitForTimeout(720)
 console.log('Courtyard, 2560x1440 FPS',await measure())
 await p.setViewportSize({width:1440,height:900})
 await p.keyboard.down('w');await shot('Steps',510);await p.keyboard.up('w')
 await p.waitForTimeout(480)
 const hairs=await p.evaluate(()=>{
  const locks=[]
  ship.me.root.traverse(o=>{
   if(o.name.startsWith('Guard hairs '))locks.push(o.geometry.attributes.position.count/3)
  })
  return locks
 })
 console.log('Skinned fur triangles',hairs)
 assert(hairs.length===2&&hairs.every(n=>n>400))
 await warp(-3.1,-2.51,.18);await shot('Entry')
 await warp(8.9,.38,1.57);await shot('Gate')
 await warp(20.5,11.36,-2.88);await shot('Orchard')
 await warp(22,8.1,0);await shot('Flock')
 await warp(29.6,8.3,-1.15);await shot('Cattle')
 await warp(10,6.1,0);await shot('Lane')
 await warp(4.8,2.14,.77);await shot('Besa')
 await p.keyboard.press('t');await shot('Shower',1850)
 await p.keyboard.press('n');await p.keyboard.press('l');await shot('Evening',1650)
 assert(await p.evaluate(()=>ship.stats.wet&&ship.stats.night))
 console.log('Rain at night, 1440x900 FPS',await measure())
 console.log('Frames rendered',await p.evaluate(()=>ship.stats.frames))
 if(process.env.INSPECT){
  await p.keyboard.press('n');await p.keyboard.press('t')
  await warp(-1.21,5.45,.209);await p.waitForTimeout(2600)
  await require('./mahalla.cjs')(p)
 }
 assert.deepEqual(failures,[])
 }finally{await b.close()}
})()
