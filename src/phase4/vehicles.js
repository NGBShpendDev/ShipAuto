import {fitCar} from '../cockpit.js'
import * as T from 'three'
import {contact} from '../detail.js'
import {angle} from '../layout.js'

// A two-tone family van. Both vehicles use the village kit's spinning wheels.
function vanModel(source,donor) {
  const van = new T.Group()
  van.name='Kombi'
  const paint=new T.MeshStandardMaterial({color:0x23665e,roughness:.35,metalness:.33})
  const cream=new T.MeshStandardMaterial({color:0xefe2c0,roughness:.48})
  const trim=new T.MeshStandardMaterial({color:0x191e21})
  const glass=new T.MeshStandardMaterial({color:0x24363e,roughness:.115,metalness:.54})
  const lamp=new T.MeshStandardMaterial({color:0xffecbc,emissive:0xffb042,emissiveIntensity:.45})
  const red=new T.MeshStandardMaterial({color:0xb6371d})
  lamp.name='VanLamp';red.name='VanTail'
  const reverse=cream.clone();reverse.name='VanReverse'
  const clear=glass.clone();clear.name='Laminated';clear.opacity=.19
  let leaf=null
  function block(mat,x,y,z,w,h,d,rx=0) {
    const geo=new T.BoxGeometry(w,h,d,6,6,6)
    const bevel=Math.min(.095,Math.min(w,h,d)*.28)
    const core=new T.Vector3(w/2-bevel,h/2-bevel,d/2-bevel)
    const min=core.clone().negate()
    const {position,normal}=geo.attributes
    for(let i=0;i<position.count;i++){
      const p=new T.Vector3().fromBufferAttribute(position,i)
      const inside=p.clone().clamp(min,core)
      const n=p.sub(inside).normalize()
      inside.addScaledVector(n,bevel)
      position.setXYZ(i,inside.x,inside.y,inside.z)
      normal.setXYZ(i,n.x,n.y,n.z)
    }
    const part=new T.Mesh(geo,mat)
    part.position.set(x,y,z);part.rotation.x=rx
    part.castShadow=part.receiveShadow=true
    if(leaf){part.position.sub(leaf.position);leaf.add(part)}else van.add(part)
  }
  block(paint,0,.75,.815,1.87,.81,2.85)
  block(cream,0,1.5,.815,1.82,.79,2.85)
  block(paint,0,.75,-2.043,1.87,.81,.394)
  block(trim,0,.47,-1.225,1.87,.24,1.47)
  const insert=donor.getObjectByName('Cabin').clone()
  const wheel=donor.getObjectByName('Steering').clone()
  insert.position.set(0,.23,-1.04)
  wheel.position.add(insert.position)
  insert.scale.x=1.16;wheel.position.x*=1.16
  for(const key of ['eye','instruments']){
    const a=insert.userData[key];a[0]*=1.16;a[1]+=.23;a[2]-=1.04
  }
  insert.children.filter(o=>o.material?.name==='Laminated').forEach(o=>insert.remove(o))
  van.add(insert,wheel)
  block(cream,0,1.93,.19,1.87,.09,4.12)
  block(trim,0,.4,0,1.94,.18,4.62)
  block(trim,0,1.08,.825,1.9,.065,2.86)
  block(clear,0,1.5,-1.985,1.74,.76,.085,.28)
  block(paint,0,1.07,-2.04,1.85,.16,.47)
  block(trim,0,.74,-2.255,1.1,.31,.04)
  for(let i=0;i<4;i++) block(cream,0,.65+i*.06,-2.28,1,.014,.012)
  for (const s of [-1,1]) {
    block(cream,s*.88,1.5,-1.99,.068,.86,.2,.28)
    leaf=new T.Group();leaf.name=s<0?'Door_FL':'Door_FR';leaf.position.set(s*.91,.53,-1.84);van.add(leaf)
    block(paint,s*.89,.86,-1.225,.095,.61,1.22)
    block(trim,s*.935,1.08,-1.225,.035,.065,1.22)
    block(clear,s*.92,1.53,-1.24,.034,.71,1.24)
    block(cream,s*.92,1.17,-1.24,.047,.058,1.24)
    block(cream,s*.92,1.52,-.64,.047,.75,.062)
    block(trim,s*.81,.95,-1.16,.107,.065,.51)
    block(trim,s*.951,.97,-.81,.035,.06,.2)
    block(trim,s,1.32,-1.82,.24,.16,.12)
    leaf=null
    block(glass,s*.92,1.53,.04,.034,.61,1.3)
    block(trim,s*.445,1.53,2.223,.84,.62,.045)
    block(glass,s*.445,1.53,2.245,.78,.56,.04)
    block(trim,s*.445,1.31,2.274,.49,.018,.024)
    block(trim,s*.21,1.29,2.274,.055,.04,.03)
    block(trim,s*.75,2,.26,.05,.08,3.45)
    block(lamp,s*.718,.785,-2.25,.325,.238,.06)
    block(red,s*.789,.8,2.25,.19,.42,.055)
    block(reverse,s*.788,.83,2.283,.17,.08,.02)
    block(trim,s*.94,.62,0,.03,.058,4.43)
    block(trim,s*.65,.43,2.31,.22,.09,.06)
    block(cream,s*.941,.91,0,.022,.042,4.23)
    for(let j=0;j<5;j++)block(paint,s*.916,1.4+j*.07,1.64,.024,.031,.49)
    for(const z of [-1.49,1.49]){
      const arch=new T.Mesh(new T.TorusGeometry(.365,.049,8,24,Math.PI),trim)
      arch.rotation.y=Math.PI/2
      arch.position.set(s*.947,.35,z)
      van.add(arch)
    }
  }
  block(trim,0,1.15,2.247,.016,1.45,.015)
  block(trim,.14,1.014,2.27,.19,.044,.045)
  block(trim,0,.75,2.26,.64,.175,.032)
  const c=document.createElement('canvas')
  c.width=512;c.height=112
  const ctx=c.getContext('2d')
  ctx.fillStyle='#f9f2da';ctx.fillRect(0,0,512,112)
  ctx.fillStyle='#254fa9';ctx.fillRect(0,0,67,112)
  ctx.font='bold 24px system-ui';ctx.fillStyle='white';ctx.fillText('RKS',8,78)
  ctx.font='bold 78px system-ui';ctx.fillStyle='#182232';ctx.fillText('06  217  GB',83,84)
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  const plate=new T.Mesh(new T.PlaneGeometry(.58,.13),new T.MeshStandardMaterial({map:tex}))
  plate.position.set(0,.75,2.28)
  van.add(plate)
  const wheels=source.map(w=>{
    const v=w.clone()
    v.position.x=Math.sign(w.position.x)*.91
    v.position.z=Math.sign(w.position.z)*1.49
    van.add(v)
    return v
  })
  contact(van,3.6,6.6)
  fitCar(van,'Kombi')
  return {model:van,wheels}
}

function speaker(parent,y) {
  const box=new T.Mesh(new T.BoxGeometry(1,.55,.53),new T.MeshStandardMaterial({color:0x22262a}))
  box.position.set(0,y,.3)
  for(const x of [-.24,.24]) {
    const cone=new T.Mesh(new T.CylinderGeometry(.19,.16,.03,24),new T.MeshStandardMaterial({color:0x596066}))
    cone.rotation.x=Math.PI/2; cone.position.set(x,0,.27); box.add(cone)
  }
  for(const x of [-.46,.46]) {
    const strap=new T.Mesh(new T.BoxGeometry(.045,.58,.55),new T.MeshStandardMaterial({color:0xe99732}))
    strap.position.x=x;box.add(strap)
  }
  parent.add(box)
  box.visible=false
  return box
}

export function fleet(scene,w,ground) {
  const hatchback={model:w.car,wheels:w.wheels}
  const van=vanModel(w.wheels,w.car)
  scene.add(van.model)
  van.model.visible=false
  const cars={hatchback,van}
  hatchback.cargo=speaker(w.car,1.81)
  van.cargo=speaker(van.model,2.26)
  for(const model of w.cars){
    if(!['flaka','deti','rrufe','bora','shqipe'].includes(model.spec.id))continue
    scene.add(model)
    cars[model.spec.id]={model,wheels:model.wheels,cargo:speaker(model,model.flight?1.97:1.58)}
  }
  const privateCars=w.cars.filter(model=>model!==w.car&&!cars[model.spec.id])
  function sync(frame,localDriver,reset) {
    for(const v of privateCars)v.visible=false
    for(const [id,car] of Object.entries(cars)) {
      const v=frame.vehicles.find(v=>v.id===id)
      const snap=reset||!car.model.visible
      car.model.visible=!!v
      if(!v) continue
      car.cargo.visible=!!v.cargo
      car.goal=id===localDriver ? null : v.pose
      if(car.goal){
        car.model.cabin.speed=v.pose.speed||0
        if(snap)car.model.cabin.steer=0
        car.model.cabin.braking=false
      }
      if(snap) {
        const {x,z,lift=0,nose=0,bank=0,yaw}=v.pose
        if(car.model.flight)Object.assign(car.model.flight,{height:lift,vertical:0,launch:false,blocked:false})
        car.model.position.set(x,ground(x,z)+.025+lift,z)
        car.model.rotation.set(nose,yaw,bank,'YXZ')
      }
    }
  }
  function tick(dt) {
    const k=1-Math.exp(-dt*17)
    for (const {model,wheels,goal} of Object.values(cars)) {
      if(!model.visible||!goal) continue
      const p=model.position
      p.x+=(goal.x-p.x)*k; p.z+=(goal.z-p.z)*k
      if(model.flight){
        const f=model.flight
        f.height+=((goal.lift||0)-f.height)*k
        if(!goal.lift&&f.height<.05)f.height=0
        model.rotation.x+=((goal.nose||0)-model.rotation.x)*k
        model.rotation.z+=((goal.bank||0)-model.rotation.z)*k
      }
      p.y=ground(p.x,p.z)+.025+(model.flight?.height||0)
      // Campaign packets carry heading and speed. Estimate steering from
      // the interpolated arc so remote hands also follow the wheel.
      const turn=angle(model.rotation.y,goal.yaw)*k
      model.rotation.y+=turn
      const speed=goal.speed||0
      const steering=Math.abs(speed)<.65||!dt?0:T.MathUtils.clamp(Math.atan(2.6*turn/(dt*speed))/.36,-1,1)
      model.cabin.steer=T.MathUtils.damp(model.cabin.steer,steering,7,dt)
      for(const wheel of wheels) wheel.rotation.x-=dt*(goal.speed||0)/(wheel.userData.radius||.367)
    }
  }
  function overlaps(x,z,r=.31,except=null) {
    return Object.values(cars).some(({model})=>{
      if(!model.visible||model===except||model.flight?.height>2.2) return false
      const a=model.rotation.y,dx=x-model.position.x,dz=z-model.position.z
      const isVan=model===van.model
      const side=Math.max(0,Math.abs(dx*Math.cos(a)-dz*Math.sin(a))-(isVan?.97:model.spec.width/2))
      const end=Math.max(0,Math.abs(dx*Math.sin(a)+dz*Math.cos(a))-(isVan?2.31:model.spec.length/2))
      return side*side+end*end<r*r
    })
  }
  return {cars,sync,tick,overlaps}
}
