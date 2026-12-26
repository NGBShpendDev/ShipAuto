// Drive the live controls from the normal spawn. No resets or position edits.
const assert=require('node:assert/strict')
const fs=require('node:fs')
module.exports=async page=>{
 const result=await page.evaluate(async()=>{
  const stream=document.querySelector('#game').captureStream(30)
  const mimeType=MediaRecorder.isTypeSupported('video/mp4;codecs=avc1.42E01F')?'video/mp4;codecs=avc1.42E01F':'video/webm;codecs=vp9'
  const video=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:8500000})
  const chunks=[]
  video.ondataavailable=e=>chunks.push(e.data)
  const done=new Promise(resolve=>video.onstop=resolve)
  const key=(code,down)=>dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}))
  const next=()=>new Promise(requestAnimationFrame)
  const start=ship.stats.simTime,log=[]
  let peak=0,nearest=Infinity
  const flock=[]
  ship.scene.traverse(o=>{if(o.name.startsWith('Sheep '))flock.push(o)})
  if(flock.length!==10)throw Error('Missing pasture flock')
  async function until(condition,heading){
   while(!condition()){
    if(ship.stats.simTime-start>17)throw Error('Route blocked '+ship.p.toArray())
    if(heading!=null){
     const diff=heading-ship.stats.yaw
     const dx=Math.round(Math.max(-13,Math.min(13,-diff/.003)))
     if(dx)dispatchEvent(new MouseEvent('mousemove',{buttons:1,movementX:dx}))
    }
    peak=Math.max(peak,ship.stats.air)
    for(const {position:p} of flock)nearest=Math.min(nearest,Math.hypot(p.x-ship.p.x,p.z-ship.p.z))
    await next()
   }
   log.push([ship.p.x,ship.p.z,ship.stats.yaw])
  }
  video.start()
  await until(()=>ship.stats.simTime>start+.65)
  key('KeyW',true)
  await until(()=>ship.p.z<-.23)
  await until(()=>ship.p.x>2,-1.57)
  key('ShiftLeft',true)
  await until(()=>ship.p.x>7,-1.57)
  key('Space',true);await next();key('Space',false)
  await until(()=>ship.p.x>14,-1.57)
  key('ShiftLeft',false)
  await until(()=>ship.p.x>18,-1.57)
  await until(()=>ship.p.z>4,-3.07)
  key('KeyW',false)
  const end=ship.stats.simTime
  await until(()=>ship.stats.simTime>end+1.7,-3.07)
  video.stop();await done
  stream.getTracks().forEach(t=>t.stop())
  const bytes=new Uint8Array(await new Blob(chunks).arrayBuffer())
  let data=''
  for(let i=0;i<bytes.length;i+=32766)data+=btoa(String.fromCharCode(...bytes.subarray(i,i+32766)))
  return {nearest,ext:mimeType.includes('mp4')?'mp4':'webm',data,log,peak}
 })
 console.log(result.log,result.peak,result.nearest)
 assert(result.nearest>.8&&Number.isFinite(result.nearest))
 assert(result.peak>.3)
 assert(result.log.at(-1)[0]>18)
 fs.writeFileSync('previews/realism/Courtyard-to-pasture.'+result.ext,Buffer.from(result.data,'base64'))
}
