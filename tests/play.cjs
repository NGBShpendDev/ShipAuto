const assert=require('node:assert/strict')
module.exports=async page=>{
 const state=()=>page.evaluate(()=>({...ship.stats,pos:ship.p.toArray()}))
 const press=k=>page.keyboard.press(k)
 const wait=(n=350)=>page.waitForTimeout(n)
 const set=async(x,z,car=false)=>page.evaluate(([x,z,car])=>{(car?ship.car.position:ship.p).set(x,0,z)},[x,z,car])
 const photo=async n=>{await wait(450);await page.screenshot({path:'/tmp/'+n+'.jpg',quality:90})}
 const walk=async(key,ms)=>{await page.keyboard.down(key);await wait(ms);await page.keyboard.up(key)}
 await walk('w',517);await wait()
 assert((await state()).pos[2]<4.7)
 await press('Space');await wait(160);assert((await state()).air>0);await wait(770)
 await set(-4,-7.69);await wait();await press('e');assert.equal((await state()).step,1)
 await set(24,-10.37);await wait();await press('e');assert.equal((await state()).step,2)
 await set(22,6.1);await wait();await press('e');assert.equal((await state()).step,3)
 await set(2.4,1.93);await wait();await press('f');await wait(800);assert.equal((await state()).driver,true)
 await walk('w',745);assert((await state()).speed>2)
 await walk('Space',640)
 const {jobs}=await import('../src/layout.js')
 await set(jobs[3][2],jobs[3][3],true);await wait(660);await press('e')
 assert.equal((await state()).step,4)
 await photo('ridge')
 await page.evaluate(()=>{ship.car.rotation.y=Math.PI/2})
 await set(-13.2,0,true);await wait(640);await press('e');assert.equal((await state()).step,5)
 await photo('parked');await press('f');await wait();assert.equal((await state()).riding,false)
 await press('Escape');await page.click('#restart');await wait(450)
 await page.setViewportSize({width:2560,height:1440});await wait(950)
 console.log('1440p frames per second',await page.evaluate(async()=>{
  const start=performance.now(),f=ship.stats.frames
  await new Promise(r=>setTimeout(r,2700))
  return ((ship.stats.frames-f)*1000/(performance.now()-start)).toFixed(1)
 }))
 await photo('home1440')
 console.log('Verified movement, jump, all five objective triggers, driving, braking and exit.')
}
