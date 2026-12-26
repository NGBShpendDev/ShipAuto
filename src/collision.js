import * as T from 'three'
import {clamp,smooth} from './layout.js'
import {effect} from './foley.js'

const V=T.Vector3,{sin,cos,abs}=Math
// Sample the leading bumper and both flanks against the same footprint test
// as the driving physics. This distinguishes a glancing corner from a wall.
export function contactPatch(x,z,yaw,speed,width,length,test){
 const side=width/2,end=-Math.sign(speed)*length/2
 let best=null
 for(const margin of [.025,.14,.32,.55]){
  const hits=[]
  function probe(u,v){
   const other=test(x+u*cos(yaw)+v*sin(yaw),z-u*sin(yaw)+v*cos(yaw),margin)
   if(other)hits.push({u,v,other})
  }
  for(let j=-5;j<=5;j++)probe(side*j/5,end)
  for(const s of [-1,1])for(let j=1;j<=12;j++)probe(side*s,end*(1-j/6))
  if(hits.length){
   best=hits.reduce((v,p)=>v.add(new V(p.u,0,p.v)),new V()).divideScalar(hits.length)
   return {x:best.x,z:best.z,other:hits.find(h=>h.other!==true)?.other}
  }
 }
 return {x:0,z:end}
}

function panels(car){
 // Snapshot in rest space. Hinges remain independent after impacts.
 const meshes=[]
 const doors=car.cabin.doors,angles=doors.map(d=>d.rotation.y)
 doors.forEach(d=>d.rotation.y=0)
 car.updateWorldMatrix(true,true)
 const inv=car.matrixWorld.clone().invert()
 car.traverse(o=>{
  if(!o.isMesh||!o.geometry.attributes.position)return
  let root=o
  while(root.parent!==car)root=root.parent
  if(!/^(Coachwork|Front|Fascia|Door_|Indicator)/.test(root.name)&&
    !(o.parent===car&&(!o.name&&!o.material.transparent||o.name==='VanPanel')))return
  if(o.material.name==='Laminated'||o.material.name==='Twill'||o.material.name==='Nappa')return
  const matrix=inv.clone().multiply(o.matrixWorld)
  // GLB vertex buffers may interleave normals, UVs and positions. Give
  // each moving part its own dense vec3 arrays before writing positions.
  const g=o.geometry=o.geometry.clone()
  for(const key of ['position','normal']){
   const a=g.attributes[key]
   if(!a)continue
   const clean=new T.Float32BufferAttribute(new Float32Array(3*a.count),3)
   for(let i=0;i<a.count;i++)clean.setXYZ(i,a.getX(i),a.getY(i),a.getZ(i))
   g.setAttribute(key,clean)
  }
  meshes.push({o,matrix,inv:matrix.clone().invert(),original:g.attributes.position.array.slice(),normals:g.attributes.normal?.array.slice()})
 })
 doors.forEach((d,i)=>d.rotation.y=angles[i])
 car.updateMatrixWorld(true)
 return meshes
}
function dent(car,point,power){
 const state=car.cabin
 state.panels??=panels(car)
 const along=Math.abs(point.z)>1.42
 const depth=.035+.405*power,radius=.53+.94*power
 const axis=along?'z':'x',direction=-Math.sign(point[axis])
 const v=new V(),base=new V()
 for(const {o,matrix,inv,original} of state.panels){
  const g=o.geometry,pos=g.attributes.position
  let dirty=false
  for(let i=0;i<pos.count;i++){
   base.fromArray(original,i*3).applyMatrix4(matrix)
   const dx=base.x-point.x,dy=base.y-point.y,dz=base.z-point.z
   const d=Math.sqrt(dx*dx+dy*dy*1.15+dz*dz)/radius
   if(d>=1||base.y>state.eye.y+.09)continue
   const k=smooth(1-d),fold=Math.sin(23*dz+4*dx+sin(11*dx))*.084+Math.sin(32*dy-7*dx)*.068
   const amount=depth*k
   v.fromBufferAttribute(pos,i).applyMatrix4(matrix)
   v[axis]+=direction*amount*(.96+fold)
   v[axis]=base[axis]+clamp(v[axis]-base[axis],-.5,.5)
   v.y+=amount*(fold+.37*smooth((dy+.04)*4)*sin(d*4))
   v.y=base.y+clamp(v.y-base.y,-.14,.24)
   v.applyMatrix4(inv)
   pos.setXYZ(i,v.x,v.y,v.z);dirty=true
  }
  if(dirty){
   pos.needsUpdate=true
   if(g.attributes.normal)g.computeVertexNormals()
   g.computeBoundingBox();g.computeBoundingSphere()
  }
 }
}

function fracture(car,hit,power){
 // Build the crack network on the raked pane itself. The same geometry is
 // visible from the street and from behind the wheel.
 const c=car.cabin,glass=c.glass.find(o=>!c.doors.some(d=>d.getObjectById(o.id)))
 if(!glass)return
 const p=glass.geometry.attributes.position
 const box=new T.Box3().setFromBufferAttribute(p)
 const van=car.name==='Kombi'
 const right=van?.87:box.max.x,low=van?1.15:box.min.y,high=van?1.85:box.max.y
 const nose=van?-2.09:box.min.z
 let roof=0,back=-Infinity
 if(!van)for(let i=0;i<p.count;i++)if(p.getY(i)>high-.01){
  roof=Math.max(roof,abs(p.getX(i)));back=Math.max(back,p.getZ(i))
 }
 if(van){roof=.87;back=-1.89}
 const vertices=[]
 function project(x,y){
  const u=clamp((y-low)/(high-low),.027,.967)
  const half=right+(roof-right)*u
  const a=clamp(x/half,-.975,.975)
  return [a*half,low+(high-low)*u,nose+(back-nose)*u+.092*a*a+.004]
 }
 let seed=(Math.floor((hit.x+3)*17839)+c.damage*91)>>>0
 const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const x0=clamp(hit.x*.54+(rand()-.5)*.38,-.57,.57),y0=low+(.36+rand()*.32)*(high-low)
 const paths=[]
 for(let i=0;i<24;i++){
  const a=(i+rand()*.8)*Math.PI/12,max=(.16+rand()*.8)*power
  let x=x0,y=y0
  const points=[project(x,y)]
  for(let j=1;j<35;j++){
   const d=.009*1.09**j,r=a+(rand()-.5)*.53
   x+=cos(r)*d;y+=sin(r)*d
   if(Math.hypot(x-x0,y-y0)>max||y<low||y>high||abs(x)>right)break
   const next=project(x,y)
   vertices.push(...points.at(-1),...next);points.push(next)
   if(rand()<.3)vertices.push(...next,...project(x+d*cos(r+1.1),y+d*sin(r+1.1)))
  }
  paths.push(points)
 }
 paths.forEach((path,i)=>{
  const other=paths[(i+1)%paths.length]
  for(let j=1;j<Math.min(path.length,other.length);j+=2){
   if(rand()>.64&&j>3)continue
   vertices.push(...path[j],...other[j])
  }
 })
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 const cracks=new T.LineSegments(g,new T.LineBasicMaterial({color:0xdbedf5,transparent:true,opacity:.71,depthWrite:false}))
 cracks.name='Fractures';cracks.renderOrder=4;car.add(cracks)
 c.cracks.push(cracks)
 if(c.cracks.length>3)disposeCrack(c.cracks.shift())
}
function disposeCrack(o){o.removeFromParent();o.geometry.dispose();o.material.dispose()}

export function impacts(scene){
 const geo=new T.TetrahedronGeometry(1)
 const material=new T.MeshStandardMaterial({color:0xb3daea,roughness:.11,metalness:.54,transparent:true,opacity:.73})
 const pieces=new T.InstancedMesh(geo,material,100)
 pieces.frustumCulled=false;pieces.visible=false;scene.add(pieces)
 const chips=[],dummy=new T.Object3D()
 function spray(car,loc,force){
  const center=car.localToWorld(loc.clone())
  for(let i=0;i<35+force*40;i++){
   const v=new V(Math.random()*5-2.5,Math.random()*3,-Math.sign(loc.z)*(1+Math.random()*3)).applyQuaternion(car.quaternion)
   chips.push({v,p:center.clone(),floor:car.position.y+.011,r:.009+Math.random()*.032,age:0})
  }
  if(chips.length>100)chips.splice(0,chips.length-100)
 }
 function hit(car,x,z,speed,audible=true){
  const c=car.cabin
  if(speed<2.8)return
  const power=clamp((speed-2)/17,.05,1)
  c.damage=Math.min(100,Math.round((c.damage||0)+power*power*65+6*power))
  c.shake=power;c.cracks??=[]
  const point=new V(x,c.eye.y*.556,z)
  dent(car,point,power)
  let broken=false
  if(speed>=8.4&&z<-.85){
   fracture(car,point,power);broken=true
  }
  if(speed>13.5||abs(z)<1.42&&speed>7){
   const door=c.doors[(x>0?1:0)+(z>.3&&c.doors.length>2?2:0)]
   const pane=c.glass.find(o=>door.getObjectById(o.id))
   if(pane&&!pane.broken){
    pane.broken=true;pane.visible=false;broken=true
    if(audible)spray(car,new V(door.position.x,c.eye.y,-.17),power)
   }
  }
  if(audible){
   effect(broken?'shatter':'crash',.4+.62*power)
   if(broken)spray(car,point,power)
  }
 }
 function restore(car){
  const c=car.cabin
  for(const {o,original,normals} of c.panels||[]){
   const g=o.geometry,pos=g.attributes.position
   pos.array.set(original);pos.needsUpdate=true
   if(normals){g.attributes.normal.array.set(normals);g.attributes.normal.needsUpdate=true}
   g.computeBoundingBox();g.computeBoundingSphere()
  }
  for(const o of c.glass){o.broken=false;o.visible=true}
  for(const o of c.cracks||[])disposeCrack(o)
  c.damage=c.shake=c.repair=0;c.health=100;c.cracks=[]
 }
 function tick(dt){
  for(let i=chips.length-1;i>=0;i--){
   const a=chips[i];a.age+=dt
   if(a.age>3){chips.splice(i,1);continue}
   a.v.y-=9.81*dt;a.p.addScaledVector(a.v,dt)
   if(a.p.y<a.floor){a.p.y=a.floor;a.v.multiplyScalar(.49);a.v.y*=-.51}
  }
  pieces.count=chips.length;pieces.visible=chips.length>0
  chips.forEach((a,i)=>{
   dummy.position.copy(a.p);dummy.rotation.set(a.age*11,i*4,a.age*7)
   dummy.scale.set(1,.51,.14).multiplyScalar(a.r*Math.min(1,3-a.age))
   dummy.updateMatrix();pieces.setMatrixAt(i,dummy.matrix)
  })
  if(chips.length)pieces.instanceMatrix.needsUpdate=true
 }
 return {tick,hit,restore}
}
