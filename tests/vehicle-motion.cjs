// Run on a fresh page against the local game. Exercise the real meshes,
// hinges and skeletons with a deterministic clock and no saved-game edits.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-angle=metal']})
 try{
  const page=await browser.newPage({viewport:{width:800,height:500}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto('http://127.0.0.1:'+(process.env.PORT||4178)+'/?low')
  await page.waitForFunction(()=>window.ship?.stats.frames>3,null,{timeout:120000})
  const result=await page.evaluate(async()=>{
   const {passage,drivingHands}=await import('/src/driver.js')
   const {initial}=await import('/src/characters/catalog.js')
   const {me,cars,scene}=ship,vehicles=[...cars,scene.getObjectByName('Kombi')]
   const V=me.root.position.constructor,dt=1/30
   const motion=passage(me),hands=drivingHands()
   const metrics={rim:0,gloves:0,latch:0,pull:0,cycles:0}
   const check=(value,name)=>{if(!value)throw Error(name)}
   let t=0
   for(const look of [initial('ape'),initial('human'),{...initial('human'),frame:1,height:1,shoulders:90}]){
    me.wear(look)
    for(const car of vehicles){
     const c=car.cabin,d=c.doors[0],h=c.handles[0]
     const foot=car.localToWorld(new V(-1.48,0,.31))
     me.root.position.copy(foot)
     const local=name=>car.worldToLocal(me.figure.getObjectByName(name).getWorldPosition(new V()))
     function frame(riding){
      motion.update(dt,t+=dt,riding,false)
      c.update(dt,false)
      motion.pose(dt,t,riding?car:null,riding?0:-1)
     }
     motion.start(car,0,foot,true)
     let opened=false,latched=false,pulled=false
     for(let j=0;motion.active&&j<160;j++){
      frame(true)
      const a=Math.abs(d.rotation.y)
      if(a>1)opened=true
      if(!opened&&a>.001&&a<.1||opened&&a>.4&&a<.9){
       const point=(opened?h.inside:h.grip).clone().applyQuaternion(d.quaternion).add(d.position)
       const key=opened?'pull':'latch'
       const error=local('middle_01_l').distanceTo(point)
       check(error<.001,car.name+' '+look.model+' '+key+' angle '+a+' error '+error)
       metrics[key]=Math.max(metrics[key],error)
       if(opened)pulled=true
       else latched=true
      }
     }
     check(latched&&pulled&&!motion.active&&Math.abs(d.rotation.y)<.01,car.name+' door')
     check(me.figure.parent===car&&me.figure.visible,car.name+' driver')
     for(let j=0;j<=60;j++){
      c.steer=j/30-1
      c.wheel.rotation.z=c.steer*1.22
      motion.pose(dt,t+=dt,car,0)
      hands(car,t)
      for(const s of [-1,1]){
       const a=c.wheel.rotation.z+s*.44
       const point=new V(s*.166*Math.cos(a),s*.166*Math.sin(a),0).add(c.wheel.position)
       const glove=car.getObjectByName(s<0?'DriverLeft':'DriverRight')
       metrics.gloves=Math.max(metrics.gloves,glove.position.distanceTo(point))
       metrics.rim=Math.max(metrics.rim,local(s<0?'middle_01_l':'middle_01_r').distanceTo(point))
      }
     }
     hands(null,t)
     c.steer=0
     motion.start(car,0,foot,false)
     for(let j=0;motion.active&&j<160;j++)frame(false)
     check(!motion.active&&me.figure.parent===me.root&&me.figure.scale.x===1&&!c.pulls.size,car.name+' exit')
     motion.pose(dt,t,car,1)
     check(me.figure.position.x>0&&me.figure.visible,car.name+' passenger')
     motion.clear()
     // A separate door command may be interrupted by boarding. A camera
     // switch must release the latch and suppress the exterior mesh.
     motion.toggle(car,false)
     for(let j=0;j<38;j++)frame(false)
     check(c.open&&Math.abs(d.rotation.y)>1&&!motion.active,car.name+' manual door')
     motion.toggle(car,false)
     for(let j=0;j<11;j++)frame(false)
     motion.start(car,0,foot,true)
     motion.update(dt,t,true,true)
     motion.pose(dt,t,car,0,true)
     check(!motion.active&&!me.figure.visible&&!c.pulls.size,car.name+' cockpit switch')
     motion.clear()
     // Let the released hinge settle before the next independent run.
     c.update(3,false)
     metrics.cycles++
    }
   }
   return metrics
  })
  console.log(result)
  assert.equal(result.cycles,30)
  for(const key of ['rim','gloves','latch','pull'])assert(result[key]<.001,key+' error '+result[key])
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})()
