import * as T from 'three'

// Resample the planned route from the car onward. Corners are rounded so the
// painted line follows the way a car turns instead of the road graph's kinks.
export function trace(path,{from=5,reach=92,step=1.7}={}){
 const line=[path[0]]
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],c=path[i+1]
  const ab=Math.hypot(b[0]-a[0],b[1]-a[1])
  if(ab<.05)continue
  if(!c){line.push(b);continue}
  const bc=Math.hypot(c[0]-b[0],c[1]-b[1])
  if(bc<.05)continue
  const u=[(b[0]-a[0])/ab,(b[1]-a[1])/ab],v=[(c[0]-b[0])/bc,(c[1]-b[1])/bc]
  const r=Math.min(6,ab*.48,bc*.48)
  if(u[0]*v[0]+u[1]*v[1]>.97||r<.6){line.push(b);continue}
  const start=[b[0]-u[0]*r,b[1]-u[1]*r],end=[b[0]+v[0]*r,b[1]+v[1]*r]
  for(let k=0;k<=6;k++){
   const t=k/6,s=1-t
   line.push([0,1].map(j=>s*s*start[j]+2*s*t*b[j]+t*t*end[j]))
  }
 }
 const length=line.slice(1).reduce((n,b,i)=>n+Math.hypot(b[0]-line[i][0],b[1]-line[i][1]),0)
 const points=[],end=Math.min(length-1.5,reach)
 let next=from,travel=0
 for(let i=1;i<line.length&&next<=end;i++){
  const a=line[i-1],b=line[i],d=Math.hypot(b[0]-a[0],b[1]-a[1])
  while(d>0&&next<=travel+d&&next<=end){
   const t=(next-travel)/d
   // Distance left to the destination keeps the arrows fixed on the road.
   points.push({x:a[0]+(b[0]-a[0])*t,z:a[1]+(b[1]-a[1])*t,s:next,left:length-next,dx:(b[0]-a[0])/d,dz:(b[1]-a[1])/d})
   next+=step
  }
  travel+=d
 }
 return points
}

const capacity=56
export function roadLine(scene,floor){
 const g=new T.BufferGeometry()
 const make=(key,size)=>{
  const a=new T.BufferAttribute(new Float32Array(capacity*2*size),size)
  a.setUsage(T.DynamicDrawUsage);g.setAttribute(key,a);return a
 }
 const position=make('position',3),lane=make('lane',4),index=[]
 for(let i=0;i<capacity-1;i++)index.push(2*i,2*i+1,2*i+2,2*i+2,2*i+1,2*i+3)
 g.setIndex(index)
 const uniforms={tint:{value:new T.Color()},pulse:{value:0},reach:{value:92}}
 const mesh=new T.Mesh(g,new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
  polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8,
  vertexShader:`attribute vec4 lane;varying vec4 at;
   void main(){at=lane;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec4 at;uniform vec3 tint;uniform float pulse;
   void main(){
    float side=abs(at.x);
    // Arrowheads point along the route. A soft wave runs ahead of the car.
    float f=fract((at.z+side*.95)/3.4);
    float w=fwidth((at.z+side*.95)/3.4)+.015;
    float arrow=smoothstep(.3-w,.3+w,f)*(1.-smoothstep(.74-w,.74+w,f));
    float edge=1.-smoothstep(.8,1.,side);
    float ends=smoothstep(5.,13.,at.y)*(1.-smoothstep(62.,90.,at.y))*smoothstep(1.,6.,at.z);
    float wave=.72+.28*sin(at.y*.17-pulse*4.2);
    gl_FragColor=vec4(tint*(.75+.5*wave),(.1+.72*arrow)*edge*ends*wave);
    #include <colorspace_fragment>
   }`
 }))
 mesh.name='Route line';mesh.frustumCulled=false;mesh.visible=false
 scene.add(mesh)
 return {mesh,update(path,tint,time){
  mesh.visible=false
  if(!path||path.length<2)return
  const points=trace(path).slice(0,capacity)
  if(points.length<4)return
  for(const [i,q] of points.entries()){
   // Keep to the right-hand lane, easing in from the car and out to the stop.
   const keep=1.5*Math.min(1,(q.s-5)/12)*Math.min(1,q.left/14)
   for(const s of [-1,1]){
    const j=2*i+(s+1)/2,x=q.x-q.dz*(s*.62+keep),z=q.z+q.dx*(s*.62+keep)
    position.setXYZ(j,x,floor(x,z)+.075,z)
    lane.setXYZW(j,s,q.s,q.left,0)
   }
  }
  position.needsUpdate=lane.needsUpdate=true
  g.setDrawRange(0,(points.length-1)*6)
  uniforms.tint.value.set(tint);uniforms.pulse.value=time
  mesh.visible=true
 },hide(){mesh.visible=false}}
}
