// Local inspection reel. The camera follows the live models at their
// actual scale. This recording is separate from the 1440p benchmark.
const fs=require('node:fs')
module.exports=async page=>{
 await page.keyboard.press('w')
 await page.waitForFunction(()=>ship.stats.frames>50)
 const {data,ext}=await page.evaluate(async()=>{
  const {camera,scene,p,renderer}=ship
  const dove=scene.getObjectByName('Dove 0'),hare=scene.getObjectByName('Hare 0')
  const stream=renderer.domElement.captureStream(30)
  const mimeType=MediaRecorder.isTypeSupported('video/mp4;codecs=avc1.42E01F')?'video/mp4;codecs=avc1.42E01F':'video/webm;codecs=vp9'
  const recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:9000000})
  const chunks=[]
  recorder.ondataavailable=e=>chunks.push(e.data)
  const done=new Promise(resolve=>recorder.onstop=resolve)
  let subject=dove,flight,run
  const update=camera.updateMatrixWorld
  const start=ship.stats.simTime
  camera.updateMatrixWorld=function(force){
   if(subject){
    const at=subject.position,t=ship.stats.simTime-start
    if(subject===dove){
     if(dove.userData.action==='flight')flight??=t
     const m=Math.min(1,Math.max(0,(t-(flight??t)+.06)*1.7))
     const angle=-.65+.22*t
     camera.position.set(at.x-.74*Math.cos(angle)-m*.22,at.y+.25+m*.35,at.z-.6*Math.sin(angle)+.86*m)
     camera.lookAt(at.x,at.y+.12,at.z)
     camera.fov=31+15*m
    }else{
     if(hare.userData.action==='bound')run??=t
     const m=Math.min(1,Math.max(0,(t-(run??t))*1.8))
     camera.position.set(at.x+1.16-.48*m,at.y*(1-m)+.38+.27*m,at.z+.34+.075*(t-6)+1.36*m)
     camera.lookAt(at.x+.21*m,at.y*(1-m)+.242+.1*m,at.z)
     camera.fov=33+7*m
    }
    camera.updateProjectionMatrix()
   }
   return update.call(camera,force)
  }
  const until=async seconds=>{while(ship.stats.simTime-start<seconds)await new Promise(requestAnimationFrame)}
  const key=down=>dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code:'KeyW'}))
  await until(.15)
  recorder.start()
  await until(2.25)
  key(true);await until(3.44);key(false)
  await until(5.6)
  p.set(14.5,0,-.8);subject=hare
  await until(7.65)
  p.set(16.64,0,-.68)
  await until(11.34)
  recorder.stop();await done
  camera.updateMatrixWorld=update
  stream.getTracks().forEach(t=>t.stop())
  if(!flight||!run)throw Error('Missed animal response')
  const bytes=new Uint8Array(await new Blob(chunks).arrayBuffer())
  let data=''
  for(let i=0;i<bytes.length;i+=32766)data+=btoa(String.fromCharCode(...bytes.subarray(i,i+32766)))
  return {data,ext:mimeType.includes('mp4')?'mp4':'webm'}
 })
 fs.writeFileSync('previews/wildlife/Gumnshita.'+ext,Buffer.from(data,'base64'))
}
