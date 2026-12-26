import * as T from 'three'
import {abs,clamp,hypot,max} from './layout.js'

// Two bounded draw calls. Each tire leaves a connected ribbon and emits
// soft billboards which keep moving independently after the car has gone.
export function tires(scene){
 const capacity=144,segments=720,clouds=[],last=new Map()
 const smoke=new T.BufferGeometry(),rubber=new T.BufferGeometry()
 function attr(g,key,n,size){
  const a=new T.BufferAttribute(new Float32Array(n*size),size)
  a.setUsage(T.DynamicDrawUsage);g.setAttribute(key,a);return a
 }
 const pos=attr(smoke,'position',capacity,3),params=attr(smoke,'puff',capacity,3)
 const strip=attr(rubber,'position',segments*6,3),shade=attr(rubber,'color',segments*6,4)
 const marks=new T.Mesh(rubber,new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,
  depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3}))
 const fog=new T.Points(smoke,new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{screen:{value:1},light:{value:1}},
  vertexShader:`attribute vec3 puff;
   varying vec3 data;
   uniform float screen;
   void main(){
    data=puff;
    vec4 p=modelViewMatrix*vec4(position,1.);
    gl_PointSize=min(340.,screen*puff.x/max(.5,-p.z));
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`varying vec3 data;
   uniform float light;
   float hash(vec2 p){return fract(sin(dot(p,vec2(43.12,92.93)))*43758.545);}
   float noise(vec2 p){
    vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
    return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),u.x),u.y);
   }
   void main(){
    vec2 p=gl_PointCoord-.5;
    float n=noise(6.*p+data.x)+.42*noise(17.*p-data.x);
    float alpha=data.y*(1.-smoothstep(.01,.49,length(p)+.12*(n-.65)));
    gl_FragColor=vec4(light*mix(vec3(.82,.83,.85),vec3(.54,.37,.20),data.z)*(.7+.37*n),alpha);
    #include <colorspace_fragment>
   }`
 }))
 marks.frustumCulled=fog.frustumCulled=false
 marks.visible=fog.visible=false;marks.name='Tire marks';fog.name='Tire haze';scene.add(marks,fog)
 let cursor=0,next=0,city
 const ink=new Float32Array(segments)
 function trace(d,dt,wet,offset=0){
  const motion=clamp((abs(d.speed)-1)/5,0,1)
  for(const [slot,w] of d.springs.entries()){
   const i=offset+slot
   const front=w.front,spin=(front?d.drive:1-d.drive)*d.spin
   const power=motion*max(front?0:d.slide,max(0,spin-.21)*.73,d.rough?.24:0)
   if(power<.085){last.delete(i);continue}
   w.emit=(w.emit||0)+dt*(12+power*21)
   if(w.emit>=1){
    w.emit--
    clouds[next]={x:w.x,y:w.floor+.12,z:w.z,vx:(Math.random()-.3)*.82,vz:Math.random()-.5,
     age:0,life:.97+Math.random()*.86,dust:d.rough&&!wet,alpha:power*(wet?.14:.61)}
    next=(next+1)%capacity
   }
   const a=last.get(i),b={x:w.x,y:w.floor-.012,z:w.z}
   if(!a){last.set(i,b);continue}
   const dx=b.x-a.x,dz=b.z-a.z,len=hypot(dx,dz)
   if(len<.14)continue
   last.set(i,b)
   if(len>1.2||d.rough||wet)continue
   const u=dz*.089/len,v=-dx*.089/len
   b.u=u;b.v=v
   const start=cursor*6
   for(const [j,p] of [a,b,b,a,b,a].entries()){
    const side=j===0||j===1||j===3?1:-1
    strip.setXYZ(start+j,p.x+side*(p.u??u),p.y,p.z+side*(p.v??v))
    shade.setXYZW(start+j,.013,.011,.009,0)
   }
   ink[cursor]=power*.58;cursor=(cursor+1)%segments;strip.needsUpdate=true
  }
 }
 function draw(dt,district,night,height){
  if(city!==district){city=district;ink.fill(0);last.clear();clouds.length=next=0}
  let n=0
  for(const c of clouds){
   c.age+=dt
   if(c.age>=c.life)continue
   const t=c.age/c.life
   c.x+=c.vx*dt;c.y+=dt*(.76-.34*t);c.z+=c.vz*dt
   pos.setXYZ(n,c.x,c.y,c.z)
   params.setXYZ(n++,.56+2*t,c.alpha*(1-t)**1.65,Number(c.dust))
  }
  fog.material.uniforms.screen.value=height
  fog.material.uniforms.light.value=night?.21:1
  fog.visible=n>0;smoke.setDrawRange(0,n);pos.needsUpdate=params.needsUpdate=true
  marks.visible=false
  for(let i=0;i<segments;i++)if(ink[i]>0){
   ink[i]=max(0,ink[i]-dt*.022)
   for(let j=0;j<6;j++)shade.setW(i*6+j,ink[i])
   marks.visible=true
  }
  if(marks.visible)shade.needsUpdate=true
  return n
 }
 return {trace,draw,reset:()=>last.clear()}
}
