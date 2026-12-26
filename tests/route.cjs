const assert=require('node:assert/strict')
module.exports=async page=>{
 const blocked=await page.evaluate(async()=>{
  const {road,blocked,boxes}=await import('/src/layout.js')
  let hits=[]
  for(let z=0;z>=-155;z-=.2)if(blocked(road(z),z,1.42))hits.push([road(z),z])
  for(let x=-13.28;x<10;x+=.2)if(blocked(x,0,1.05))hits.push([x,0,boxes.filter(([a,b,c,d])=>x>a-1.05&&x<c+1.05&&b<1.05&&d> -1.05)])
  return hits
 })
 console.log('road clearance',blocked.length,JSON.stringify(blocked.slice(0,4)))
 assert.equal(blocked.length,0)
 await page.keyboard.down('w')
 await page.waitForFunction(()=>ship.p.z< -7.28,null,{timeout:8000})
 await page.keyboard.up('w')
 await page.waitForTimeout(400)
 await page.keyboard.press('e')
 assert.equal(await page.evaluate(()=>ship.stats.step),1)
 console.log('Spawn through door to keys passed')
 // Follow the winding center line using only vehicle controls once seated.
 await page.evaluate(()=>ship.p.set(2,0,2))
 await page.waitForTimeout(350);await page.keyboard.press('f')
 const result=await page.evaluate(async()=>{
  const {road,angle}=await import('/src/layout.js')
  const keys=new Set()
  const press=(key,on)=>{
   if(on===keys.has(key))return
   if(on)keys.add(key);else keys.delete(key)
   window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code:'Key'+key}))
  }
  return new Promise(resolve=>{
   let t=ship.stats.simTime
   function loop(){
    const a=ship.car.rotation.y,p=ship.p,stats=ship.stats
    if(p.z< -116||stats.simTime-t>24){
     for(let k of keys)press(k,false)
     return resolve({x:p.x,z:p.z,elapsed:stats.simTime-t})
    }
    const lead=Math.max(5,stats.speed*.55)
    const yaw=p.x<4.85&&p.z> -1?-Math.PI/2:Math.atan2(p.x-road(p.z-lead),lead)
    const turn=angle(a,yaw)
    press('W',stats.speed<(p.z>-7?5.6:9.6));press('A',turn>.057);press('D',turn<-.057)
    requestAnimationFrame(loop)
   }
   loop()
  })
 })
 console.log('Driven position',result)
 assert(result.z< -116)
}
