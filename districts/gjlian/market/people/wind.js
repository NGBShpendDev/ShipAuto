import {MathUtils,Matrix4,MeshDepthMaterial,RGBADepthPacking} from '../../vendor/three.module.min.js'

const {sin,cos}=Math
const clock={value:0},rain={value:0}
export function weatherWind(t,wet){clock.value=t;rain.value=wet}
// Use the same moving pressure front as the street trees. Rain raises
// the sustained wind. Shorter ripples pass through individual strands.
export function gust(x,z,t=clock.value,wet=rain.value){
 const phase=-.32*x+.18*z
 return (.7+.43*sin(t*1.24+phase)+wet*.76)*(.81+.19*sin(t*2.1+phase))
}

// Exact underdamped spring step for a moving rest angle. Each support
// owns its state, so a gust travels along a line rather than moving it as one.
export function pendulum(x,z,length,exposure){
 let angle=0,speed=0
 const frequency=Math.sqrt(9.81/length),decay=frequency*.23
 const omega=Math.sqrt(frequency*frequency-decay*decay)
 return (t,dt,wet)=>{
  const target=exposure*gust(x,z,t,wet)*(.69+.31*sin(t*3.35+x*.82))
  const d=angle-target,a=cos(dt*omega),b=sin(dt*omega)/omega,k=Math.exp(-dt*decay)
  angle=target+k*(d*a+(speed+decay*d)*b)
  speed=k*(speed*a-(frequency*frequency*d+decay*speed)*b)
  return angle
 }
}

export function hangingBatch(mesh,anchors){
 const base=new Matrix4(),swap=new Matrix4(),rot=new Matrix4()
 mesh.userData.swing=true
 mesh.computeBoundingSphere()
 mesh.boundingSphere.radius+=.29
 const parts=Array.from({length:mesh.count},(_,i)=>{
  mesh.getMatrixAt(i,base)
  const p=base.elements
  const anchor=anchors.reduce((a,b)=>Math.hypot(b.x-p[12],b.z-p[14])<Math.hypot(a.x-p[12],a.z-p[14])?b:a)
  const {x,y,z}=anchor
  return {anchor,offset:new Matrix4().makeTranslation(-x,-y,-z).multiply(base)}
 })
 return ()=>{
  for(let i=0;i<parts.length;i++){
   const {anchor:{x,y,z,angle},offset}=parts[i]
   swap.makeTranslation(x,y,z).multiply(rot.makeRotationZ(angle)).multiply(rot.makeRotationX(angle*.39)).multiply(offset)
   mesh.setMatrixAt(i,swap)
  }
  mesh.instanceMatrix.needsUpdate=true
 }
}

export function suspension(){
 const groups=[],updates=[]
 return {
  line(points){
   const anchors=points.map(([x,y,z,length,exposure])=>({x,y,z,angle:0,swing:pendulum(x,z,length,exposure)}))
   groups.push(anchors)
   return anchors
  },
  bind(mesh,anchors){updates.push(hangingBatch(mesh,anchors))},
  step(t,dt,wet){
   for(const group of groups)for(const a of group)a.angle=a.swing(t,dt,wet)
   for(const update of updates)update()
  }
 }
}

// Bend after skinning so direction stays in world space when the head
// turns. The depth pass uses the same pinned roots as the colour pass.
export function strandWind(mesh,eyeY,fur=false){
 const mat=mesh.material
 function bind(material){
  const prior=material.onBeforeCompile,key=material.customProgramCacheKey()
  material.customProgramCacheKey=()=>key+(fur?'-fur-wind':'-hair-wind')
  material.onBeforeCompile=function(shader,renderer){
   prior.call(this,shader,renderer)
   Object.assign(shader.uniforms,{windClock:clock,windRain:rain,windEye:{value:eyeY}})
   shader.vertexShader='uniform float windClock,windRain,windEye;\n'+shader.vertexShader.replace('#include <skinning_vertex>',`
    #include <skinning_vertex>
    float loose=${fur?'(gl_VertexID%3==2 ? .0035 : 0.)':'.004*smoothstep(.02,.14,windEye+.14-position.y)+.065*smoothstep(.0,.34,windEye-position.y)'};
    vec2 site=modelMatrix[3].xz;
    float front=dot(site,vec2(-.32,.18));
    float wtime=windClock-2.9*loose;
    float force=(.7+.43*sin(wtime*1.24+front)+windRain*.76)*(.81+.19*sin(wtime*2.1+front));
    float ripple=sin(wtime*5.4+front+position.x*23.+position.y*10.);
    vec3 gustOffset=vec3(-.92+.23*ripple,.16+.11*ripple,.34+.19*ripple);
    transformed+=(gustOffset*mat3(modelMatrix))*loose*force;
   `)
  }
 }
 bind(mat)
 if(mesh.castShadow){
  const depth=mesh.customDepthMaterial=new MeshDepthMaterial({depthPacking:RGBADepthPacking,map:mat.map,alphaTest:mat.alphaTest,side:mat.side})
  bind(depth)
  mat.addEventListener('dispose',()=>depth.dispose())
 }
}

// Sage has three independent hair chains. Preserve the mixer pose underneath.
export function hairChains(root){
 const links=[]
 for(const name of ['HairBack','LeftStrand','RightStrand']){
  for(let i=1;i<=6;i++){
   const bone=root.getObjectByName(name+i)
   if(bone)links.push({bone,index:i,base:bone.quaternion.clone(),lag:0,phase:links.length*.17})
  }
 }
 if(!links.length)return null
 return {
  restore(){for(const l of links)l.bone.quaternion.copy(l.base)},
  move(t,dt){
   const {x,z}=root.position
   for(const l of links){
    const {bone,index,phase}=l
    l.base.copy(bone.quaternion)
    const force=gust(x,z,t-index*.064)*(.6+.4*sin(t*3.7+phase))
    l.lag=MathUtils.damp(l.lag,force,11,dt)
    bone.rotateZ(.014*index*l.lag*cos(root.rotation.y))
    bone.rotateX(.011*index*l.lag*sin(root.rotation.y+.4))
   }
  }
 }
}
