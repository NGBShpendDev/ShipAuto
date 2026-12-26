import * as T from 'three'
import {clamp,mix,smooth} from './layout.js'

const rubber=new T.MeshStandardMaterial({color:0x16191d,roughness:.48,metalness:.4,side:T.DoubleSide})
// The laminated pane tapers and curves towards the pillars. Project two
// linked blade and arm assemblies onto that surface in local coordinates.
export function wipers(car){
 const cabin=car.getObjectByName('Cabin')
 let pane
 cabin.traverse(o=>{if(o.material?.name==='Laminated')pane=o.geometry.attributes.position})
 if(!pane)return ()=>{}
 const box=new T.Box3().setFromBufferAttribute(pane)
 const {x:base,y:hi}=box.max,{y:lo,z:nose}=box.min
 let roof=0,top=Infinity
 for(let i=0;i<pane.count;i++)if(pane.getY(i)>hi-.01){
  roof=Math.max(roof,Math.abs(pane.getX(i)));top=Math.min(top,pane.getZ(i))
 }
 const height=Math.hypot(hi-lo,top-nose)
 const geom=new T.BufferGeometry(),index=[]
 const pos=new T.BufferAttribute(new Float32Array(4*18*3),3)
 for(let j=0;j<4;j++)for(let i=j*18;i<j*18+16;i+=2)index.push(i,i+1,i+2,i+1,i+3,i+2)
 geom.setAttribute('position',pos);geom.setIndex(index)
 const mesh=new T.Mesh(geom,rubber)
 mesh.name='Rain wipers';mesh.frustumCulled=false;car.add(mesh)
 function update(time,slot,rain,dist){
  mesh.visible=dist<28
  if(!mesh.visible)return
  const t=(time*(.86+.055*(slot%5))+slot*.39)%1
  const sweep=.5-.5*Math.cos(2*Math.PI*clamp(t/.85,0,1))
  const a=.058+1.62*sweep*smooth(rain*2)
  if(mesh.userData.angle===a)return
  mesh.userData.angle=a
  const c=Math.cos(a),s=Math.sin(a),length=Math.min(.85*height,.79*base)
  let i=0
  for(const pivot of [-.66*base,.135*base])for(const arm of [true,false]){
   for(let j=0;j<=8;j++)for(const side of [-1,1]){
    const d=length*(arm?.57*j/8:.18+.82*j/8),w=(arm?.006:.011)*side
    const u=clamp(.043+(d*s+c*w)/height,0,1)
    const x=pivot+c*d-s*w
    const z=mix(nose,top,u)+.092*(x/mix(base,roof,u))**2
    pos.setXYZ(i++,x,mix(lo,hi,u),z-(arm?.023:.014))
   }
  }
  pos.needsUpdate=true;geom.computeVertexNormals()
 }
 return update
}

// One bounded stream for the fleet. Droplets stay in world space when
// a car brakes or turns. A pool slot is reused once its old wake has faded.
export function roadMist(scene){
 const count=480,cloud=Array.from({length:count},()=>({life:0}))
 const g=new T.BufferGeometry()
 const pos=new T.BufferAttribute(new Float32Array(count*3),3)
 const puff=new T.BufferAttribute(new Float32Array(count*2),2)
 g.setAttribute('position',pos);g.setAttribute('puff',puff)
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{dark:{value:0},height:{value:1}},
  vertexShader:`attribute vec2 puff;
   uniform float height;
   varying float opacity;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*p;
    gl_PointSize=min(165.,height*puff.x*projectionMatrix[1][1]*.5/max(.5,-p.z));
    opacity=puff.y;
   }`,
  fragmentShader:`uniform float dark;
   varying float opacity;
   void main(){
    vec2 uv=gl_PointCoord-.5;
    float n=fract(sin(dot(floor(uv*31.),vec2(12.9898,78.233)))*43758.545);
    float a=opacity*(1.-smoothstep(.04,.5,length(uv)))*(.66+.64*n);
    gl_FragColor=vec4(mix(vec3(.73,.8,.86),vec3(.16,.19,.23),dark),a);
    #include <colorspace_fragment>
   }`
 })
 const mist=new T.Points(g,mat)
 mist.name='Traffic spray';mist.frustumCulled=false;scene.add(mist)
 let cursor=0,world,last,dt
 function begin(flow){
  dt=clamp(flow.time-last,0,.1)||0
  if(world!==flow){for(const c of cloud)c.life=0;world=flow;dt=0}
  last=flow.time
 }
 function emit(v,contacts,rain,distance){
  const power=rain*smooth((v.speed-1.8)/8)*(1-smooth((distance-21)/25))
  if(power<.04)return
  v.spray=(v.spray||0)+dt*(9+power*20)
  while(v.spray>=1){
   v.spray--
   for(const tire of contacts)if(!tire.front){
    const side=Math.sign((tire.x-v.x)*Math.cos(v.yaw)-(tire.z-v.z)*Math.sin(v.yaw))
    const lateral=side*(.24+Math.random()*.92),drift=Math.random()*1.8
    const c=cloud[cursor++%count]
    Object.assign(c,{x:tire.x,y:tire.floor+.07,z:tire.z,
     dx:lateral*Math.cos(v.yaw)+drift*Math.sin(v.yaw),dz:drift*Math.cos(v.yaw)-lateral*Math.sin(v.yaw),
     dy:.64+Math.random()*1.24,age:0,life:.36+Math.random()*.32,alpha:power*.23})
   }
  }
 }
 function end(dark,height){
  let n=0
  for(const c of cloud){
   if(!c.life)continue
   c.age+=dt
   if(c.age>=c.life){c.life=0;continue}
   const t=c.age/c.life
   pos.setXYZ(n,c.x+c.dx*c.age,c.y+c.age*(c.dy-.94*c.age),c.z+c.dz*c.age)
   puff.setXY(n++,.23+1.19*t,c.alpha*(1-t)**1.6)
  }
  mat.uniforms.dark.value=dark;mat.uniforms.height.value=height
  mist.visible=!!n;g.setDrawRange(0,n);pos.needsUpdate=puff.needsUpdate=true
 }
 return {begin,emit,end}
}
