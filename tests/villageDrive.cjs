// Use keyboard commands and the right-hand traffic lane for the current build.
// The older route benchmark follows the centre line through oncoming cars.
const assert=require('node:assert/strict')
module.exports=async page=>{
 await page.keyboard.down('w')
 await page.waitForFunction(()=>ship.p.z< -7.28,null,{timeout:12000})
 await page.keyboard.up('w')
 await page.waitForTimeout(380);await page.keyboard.press('e')
 assert.equal(await page.evaluate(()=>ship.stats.step),1)
 await page.evaluate(()=>ship.p.set(2,0,2))
 await page.waitForTimeout(450);await page.keyboard.press('f')
 await page.waitForFunction(()=>ship.stats.driver)
 if(process.env.RECORD)await page.evaluate(()=>{
  const stream=document.querySelector('#game').captureStream(30)
  const video=new MediaRecorder(stream,{mimeType:'video/mp4;codecs=avc1.42E01F',videoBitsPerSecond:9200000})
  const parts=[]
  video.ondataavailable=e=>parts.push(e.data)
  window.endRoadFilm=async()=>{
   const done=new Promise(r=>video.onstop=r)
   video.stop();await done
   stream.getTracks().forEach(t=>t.stop())
   const bytes=new Uint8Array(await new Blob(parts).arrayBuffer())
   let data=''
   for(let i=0;i<bytes.length;i+=32766)data+=btoa(String.fromCharCode(...bytes.subarray(i,i+32766)))
   return data
  }
  video.start()
 })
 const result=await page.evaluate(async()=>{
  const {angle,road}=await import('/src/layout.js')
  const pressed=new Set(),samples=[]
  const input=(code,on)=>{
   if(on===pressed.has(code))return
   if(on)pressed.add(code);else pressed.delete(code)
   dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}))
  }
  const start=ship.stats.simTime
  let last=-2
  while(ship.p.z> -116&&ship.stats.simTime-start<34){
   const {x,z}=ship.p,{speed,simTime}=ship.stats
   const t=simTime-start
   const lead=Math.max(4.2,speed*.44)
   const targetZ=z-lead
   const line=road(targetZ)+Math.min(1.88,1.5*Math.hypot(1,road(targetZ+.5)-road(targetZ-.5)))
   const heading=x<6.7&&z> -1?-Math.PI/2:Math.atan2(x-line,lead)
   const turn=angle(ship.car.rotation.y,heading)
   let limit=z> -7?5.3:8.3
   for(const v of ship.traffic.cars){
    if(v.lane!==ship.traffic.lanes[0]||v.z>=z||x<8.7)continue
    limit=Math.min(limit,Math.max(0,v.speed+(z-v.z-8)*.76))
   }
   if(t-last>2){
    samples.push([t,x,z,speed,ship.stats.damage].map(k=>+k.toFixed(2)))
    last=t
   }
   input('KeyW',speed<limit)
   input('Space',speed>limit+1.2)
   input('KeyA',turn>.052);input('KeyD',turn<-.052)
   await new Promise(requestAnimationFrame)
  }
  for(const code of pressed)input(code,false)
  return {samples,z:ship.p.z,damage:ship.stats.damage}
 })
 console.log(result)
 assert(result.z< -116)
 if(process.env.RECORD){
  const data=await page.evaluate(()=>endRoadFilm())
  require('node:fs').writeFileSync(process.env.RECORD,Buffer.from(data,'base64'))
 }
}
