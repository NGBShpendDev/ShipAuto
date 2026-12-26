import * as T from 'three'

// Contact impulses are driven by the actor's locomotion clip. An analytic
// damped spring keeps recoil stable at both 30 and 120 Hz.
export function headMotion(){
 let load=0,speedY=0,lean=0,speedX=0,side=1,airborne=false
 function foot(speed){
  side=-side
  speedY-=airborne?1.36:Math.min(.84,speed*.152)
  speedX+=side*Math.min(.48,speed*.115)
 }
 function step(dt,air){
  airborne=air
  const c=Math.cos(dt*15),s=Math.sin(dt*15),f=Math.exp(-8*dt)
  const before=load,v=speedY+8*load
  load=(load*c+v*s/15)*f
  speedY=(v*c-before*15*s)*f-8*load
  const old=lean,dx=speedX+6*lean
  const k=Math.exp(-6*dt),sa=Math.sin(10*dt),ca=Math.cos(10*dt)
  lean=(lean*ca+dx*sa/10)*k
  speedX=(dx*ca-old*10*sa)*k-6*lean
 }
 function apply(cam,yaw,amount){
  cam.position.x+=Math.cos(yaw)*lean*amount
  cam.position.z-=Math.sin(yaw)*lean*amount
  cam.position.y+=load*amount
  cam.rotateZ(-lean*.24*amount)
  cam.rotateX(load*.112*amount)
 }
 return {foot,step,apply}
}

export function footfalls(scene,uniforms){
 const head=headMotion(),count=18
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
 const samples=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
 const angles=new T.InstancedBufferAttribute(new Float32Array(count*2),2)
 geo.setAttribute('landing',samples);geo.setAttribute('stride',angles);geo.instanceCount=count
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  uniforms,vertexShader:`
   attribute vec4 landing;attribute vec2 stride;
   uniform float streetTime;
   varying vec2 q;varying float age;
   void main(){
    age=streetTime-landing.w;
    q=position.xy*vec2(stride.y,1.);
    float ca=cos(stride.x),sa=sin(stride.x);
    vec2 xz=mat2(ca,-sa,sa,ca)*position.xy;
    gl_Position=projectionMatrix*viewMatrix*vec4(landing.xyz+vec3(xz.x,0.,xz.y),1.);
   }`,
  fragmentShader:`
   varying vec2 q;varying float age;
   void main(){
    if(age<.0||age>7.5)discard;
    float d=length(q);
    float toe=length((q-vec2(.006,.057))*vec2(1.,.61));
    float heel=length((q-vec2(-.004,-.089))*vec2(1.,.85));
    float printMark=(1.-smoothstep(.037,.061,min(toe,heel)))*(.56+.44*smoothstep(-.81,-.34,sin(q.y*255.+abs(q.x)*81.)));
    float wave=abs(d-.057-sqrt(age)*.36);
    float ring=(1.-smoothstep(.001,.014,wave))*(1.-smoothstep(.02,.48,age));
    float a=printMark*.41*(1.-smoothstep(.4,7.5,age))+ring*.52;
    gl_FragColor=vec4(mix(vec3(.036,.043,.048),vec3(.76,.86,.9),ring),a);
    #include <colorspace_fragment>
   }`
 })
 const marks=new T.Mesh(geo,mat)
 marks.frustumCulled=false;marks.visible=false;marks.name='Wet shoe impressions'
 scene.add(marks)
 let next=0,side=1,city,last=-100
 function contact(p,yaw,speed,map,time){
  head.foot(speed)
  if(speed<.38||uniforms.streetWet.value<.22)return
  if(city!==map.name){
   city=map.name
   for(let i=0;i<count;i++)samples.setW(i,-100)
  }
  side=-side
  const x=p.x+side*.11*Math.cos(yaw)+.18*Math.sin(yaw)
  const z=p.z-side*.11*Math.sin(yaw)+.18*Math.cos(yaw)
  const floor=map.ground(x,z)
  if(Math.abs(p.y-floor)>.2)return
  samples.setXYZW(next,x,floor+(city==='Gumnshita'?.029:.018),z,time)
  angles.setXY(next,yaw+side*.065,side)
  samples.needsUpdate=angles.needsUpdate=true
  last=time;next=(next+1)%count
 }
 function update(map,t){marks.visible=map.name===city&&t-last<7.5}
 return {contact,head,update}
}
