import * as T from 'three'
import {smooth} from './layout.js'

// The GT has round glass and the SUV has vertical tail housings. Replace
// the flat light bars on these two scans with curved, model-specific lenses.
const round=new T.SphereGeometry(.092,32,12,0,Math.PI*2,0,Math.PI/2)
 .rotateX(-Math.PI/2).scale(1,1,.22)
const bezel=new T.Shape()
bezel.moveTo(-.042,-.063);bezel.lineTo(-.042,.063)
bezel.quadraticCurveTo(-.042,.09,-.018,.09)
bezel.lineTo(.018,.09);bezel.quadraticCurveTo(.042,.09,.042,.063)
bezel.lineTo(.042,-.063);bezel.lineTo(.022,-.063)
bezel.lineTo(.022,.066);bezel.lineTo(-.022,.066);bezel.lineTo(-.022,-.063)
const upright=new T.ShapeGeometry(bezel)
export function fitLamps(root,id){
 for(const o of root.children){
  const lamp=o.userData.lamp
  if(!lamp&&o.name!=='Indicator')continue
  const side=o.material.userData.blinker||Math.sign(o.geometry.attributes.position.getX(0))
  if(id==='adriatic'&&lamp==='Headlamp'){
   o.geometry=round;o.position.set(.664*side,.667,-2.116)
  }
  if(id==='velour'){
   if(lamp==='StopLamp'){
    o.geometry=upright;o.position.set(.782*side,1.098,2.225);o.rotation.y=.39*side
   }else if(o.name==='Indicator'&&o.position.z>0){
    o.position.set(.782*side,1.012,2.227);o.rotation.y=.39*side;o.scale.set(.78,.62,1)
   }
  }
 }
}

// Collect the fitted lens positions once. A single dynamic mesh carries
// light on the road, brake reflections, and the glow around each lens.
export function lensCenters(root){
 const lights=[]
 for(const o of root.children){
  const type=o.userData.lamp
  if(type!=='Headlamp'&&type!=='StopLamp'&&o.name!=='Indicator')continue
  const p=new T.Box3().setFromBufferAttribute(o.geometry.attributes.position).getCenter(new T.Vector3()).add(o.position)
  lights.push({p,o,kind:type||'Indicator',side:Math.sign(p.z)})
 }
 return lights
}

export function trafficLights(scene){
 const g=new T.BufferGeometry(),max=20*16*4,index=[]
 const attr=(name,size)=>{
  const a=new T.BufferAttribute(new Float32Array(size*max),size).setUsage(T.DynamicDrawUsage)
  g.setAttribute(name,a);return a
 }
 const xyz=attr('position',3),color=attr('energy',3),uv=attr('shape',3),face=attr('facing',2)
 for(let i=0;i<max;i+=4)index.push(i,i+1,i+2,i+2,i+1,i+3)
 g.setIndex(index)
 const light=new T.Mesh(g,new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
  polygonOffset:true,polygonOffsetFactor:-1,forceSinglePass:true,
  vertexShader:`attribute vec3 energy,shape;
   attribute vec2 facing;
   varying vec3 tint,local;
   void main(){
    local=shape;tint=energy;
    if(shape.z<.5)tint*=smoothstep(-.05,.8,dot(facing,normalize(cameraPosition.xz-position.xz)));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`varying vec3 tint,local;
   void main(){
    vec2 p=local.xy;
    float d=length(p);
    float f=0.;
    if(local.z<.5){
     f=exp(-d*5.4)+.28*exp(-length(p*vec2(2.,13.)));
    }else if(local.z<1.5){
     float v=p.y*.5+.5;
     float edge=abs(p.x)/(.21+.79*v);
     f=(1.-smoothstep(.04,.98,edge))*smoothstep(0.,.24,v)*(1.-smoothstep(.23,1.,v));
    }else{
     float ripple=.78+.22*sin(p.y*103.+sin(49.*p.x)*1.7);
     f=pow(max(0.,1.-d),2.)*ripple;
    }
    gl_FragColor=vec4(tint,clamp(f,0.,1.));
    #include <colorspace_fragment>
   }`
 }))
 light.name='Traffic light spill';light.frustumCulled=false;light.renderOrder=1;scene.add(light)
 let n=0
 const white=new T.Color(0xe2efff),warm=new T.Color(0xffdb9a),red=new T.Color(0xff2009),amber=new T.Color(0xff950b)
 const temp=new T.Vector3()
 function add(v,lamps,root,brakes,dark,rain,dist,ground){
  const range=1-smooth((dist-24)/40)
  if(!range)return
  const S=Math.sin(v.yaw),C=Math.cos(v.yaw)
  const night=Math.max(dark,rain*.56)
  root.updateMatrix()
  for(const {p,o,side,kind} of lamps){
   if(!o.material.visible)continue
   const head=kind==='Headlamp',turn=kind==='Indicator'
   const tint=head?([0,4,5].includes(v.id)?warm:white):turn?amber:red
   const intensity=range*(head?night:turn?.65+.35*night:brakes*.66+dark*.22)
   if(intensity<.013)continue
   temp.copy(p).applyMatrix4(root.matrix)
   const width=head?.83:turn?.32:.57
   const quad=(x,y,z,u,l,type,power)=>{
    if(n>=max)return
    xyz.setXYZ(n,x,y,z);uv.setXYZ(n,u,l,type)
    face.setXY(n,side*S,side*C)
    color.setXYZ(n++,power*tint.r,power*tint.g,power*tint.b)
   }
   // Vertical halos lie just outside the actual glass and are depth tested.
   for(let j=0;j<4;j++){
    const u=(j%2)*2-1,l=j<2?-1:1,h=side*.055
    quad(temp.x+C*width*u+S*h,temp.y+l*width*.7,temp.z-S*width*u+C*h,u,l,0,intensity*.9)
   }
   const power=intensity*(head?.21+.08*rain:(.055+.24*rain)*(.18+.82*dark))
   if(power<.008)continue
   const len=head?8.7:turn?1.55:2.15+1.35*rain
   for(let j=0;j<4;j++){
    const u=(j%2)*2-1,l=j<2?-1:1
    const t=(l+1)*.5
    const sideOffset=u*(head?1.85:turn?.49:1.03)+Math.sign(p.x)*t*(head?.37:.05)
    const reach=side*(head?.19+len*t:len*t-.37)
    const x=temp.x+C*sideOffset+S*reach,z=temp.z-S*sideOffset+C*reach
    quad(x,ground(x,z)+.044,z,u,l,head?1:2,power)
   }
  }
 }
 return {begin(){n=0},add,end(){
  g.setDrawRange(0,n/4*6);light.visible=n>0
  xyz.needsUpdate=color.needsUpdate=uv.needsUpdate=face.needsUpdate=true
 }}
}
