import * as T from 'three'

// The GLB optimizer reorders triangles. Recover each single-sided pane from
// connectivity, not face order or atlas UVs. Preserve the original mesh batches.
export function paneCoordinates(g,visit){
 const p=g.attributes.position,idx=g.index
 if(!idx||g.attributes.paneInfo)return
 const parent=Int32Array.from({length:p.count},(_,i)=>i)
 function root(i){
  while(i!==parent[i])i=parent[i]=parent[parent[i]]
  return i
 }
 for(let i=0;i<idx.count;i+=3){
  const a=root(idx.getX(i))
  parent[root(idx.getX(i+1))]=a
  parent[root(idx.getX(i+2))]=a
 }
 const groups=new Map(),info=new T.BufferAttribute(new Float32Array(p.count*4),4)
 for(let i=0;i<p.count;i++){
  const r=root(i)
  if(!groups.has(r))groups.set(r,[])
  groups.get(r).push(i)
 }
 let count=0
 for(const a of groups.values()){
  if(a.length!==4)continue
  const i=a[0],nx=g.attributes.normal.getX(i),nz=g.attributes.normal.getZ(i)
  const right=k=>p.getX(k)*nz-p.getZ(k)*nx
  const u=a.map(right),v=a.map(k=>p.getY(k))
  const x=Math.min(...u),y=Math.min(...v),w=Math.max(...u)-x,h=Math.max(...v)-y
  if(w<.74||w>4||h<1||h>3.2)continue
  const seed=Math.abs(Math.sin(12.59*x+81.87*y+23.16*(nx*p.getX(i)+nz*p.getZ(i)))*456.87)%1
  for(const k of a)info.setXYZW(k,(right(k)-x)/w,(p.getY(k)-y)/h,seed+(y<1.2&&h>2.22?1:0),w/h)
  if(visit){
   const base=new T.Vector3()
   for(const k of a)base.add(new T.Vector3().fromBufferAttribute(p,k))
   base.multiplyScalar(.25);base.y=y
   visit(base,w,h,new T.Vector3(nx,g.attributes.normal.getY(i),nz),seed)
  }
  count++
 }
 g.setAttribute('paneInfo',info)
 return count
}

// Eight original back walls, painted once into a shared mipmapped atlas.
// The shader below intersects a view ray with the floor, side walls and
// ceiling in front of these back walls. The curtain stays on the glass.
export function interiors(){
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=768
 const ctx=canvas.getContext('2d')
 let seed=271
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
 for(let i=0;i<8;i++){
  ctx.save();ctx.translate(256*(i%4),256*(i>>2))
  const light=74+rand()*115,wood='#483832'
  const gradient=ctx.createRadialGradient(light,51,6,light,90,200)
  gradient.addColorStop(0,'#fff9df');gradient.addColorStop(.48,'#cfb9a2');gradient.addColorStop(1,'#7c6759')
  rect(0,0,256,256,gradient)
  rect(0,0,256,7,'#9c8978');rect(0,242,256,14,wood)
  // Recessed door, brass hardware, framed prints.
  const door=i%2?15:180,shelf=i%2?185:8
  rect(door,86,59,170,wood);rect(door+4,90,51,166,i%3?'#897268':'#352931')
  rect(door+43,168,8,3,'#f0c083')
  rect(100,83,54,43,wood);rect(103,86,48,37,'#dccbb3');rect(107,90,40,29,'#758784')
  rect(107,105,40,14,'#354946')
  rect(shelf,76,66,180,wood)
  for(let j=0;j<5;j++){
   const base=107+32*j
   rect(shelf+3,base-27,60,28,'#30292a')
   for(let x=4;x<58;x+=6){
    const h=12+rand()*14
    rect(shelf+x,base-h,5,h,['#a88e6d','#4c4741','#7c4e36','#877869'][Math.floor(rand()*4)])
   }
  }
  if(i%3!==1){
   rect(60,185,127,70,i%2?'#4d544e':'#7a5548')
   for(const x of [64,124])rect(x,190,58,45,i%2?'#62645b':'#8e6851')
   rect(57,229,135,21,'#413335')
  }else{
   rect(76,176,103,8,wood);rect(85,181,7,70,wood);rect(165,181,7,70,wood)
   rect(103,145,52,28,'#3d3f47');rect(115,174,28,3,'#34313a')
  }
  rect(light-1,0,2,38,wood);rect(light-18,36,36,21,'#ffdda2')
  rect(light-17,54,34,5,'#fffbde')
  ctx.restore()
 }
 // Shelves, bottles, pendant lights and a timber shop counter. Larger
 // street-level panes see these instead of a residential curtain.
 for(let i=0;i<4;i++){
  ctx.save();ctx.translate(i*256,512)
  rect(0,0,256,256,['#54443c','#394144','#6f4435','#394944'][i])
  rect(0,0,256,9,'#211916')
  for(let bay=0;bay<3;bay++){
   const left=10+bay*81
   rect(left,61,74,136,'#261d1b')
   for(let row=0;row<4;row++){
    const base=95+row*32
    rect(left,base,74,4,'#ab7955')
    rect(left,base+4,74,1,'#fff6cc')
    for(let x=left+3;x<left+66;){
     const w=4+rand()*6,h=13+rand()*12
     const colour=['#718078','#90402a','#e6d1a8','#ba8457','#b1c9b8'][Math.floor(rand()*5)]
     rect(x,base-h,w,h,colour)
     rect(x,base-h*.72,w,2,'#ffd69f')
     if(i%2)rect(x+w*.3,base-h-4,w*.4,4,colour)
     x+=w+1+rand()*2
    }
   }
   const center=left+37
   const glow=ctx.createRadialGradient(center,57,2,center,78,95)
   glow.addColorStop(0,'#ffd88dba');glow.addColorStop(1,'#e8974400')
   rect(left-9,10,92,165,glow)
   rect(center-1,0,2,46,'#1c1510')
   rect(center-13,45,26,6,'#382822');rect(center-16,51,32,4,'#fff4c8')
  }
  rect(0,191,256,65,'#43312a')
  for(let j=0;j<31;j++)rect(j*9,195,5,62,j%2?'#936e4f':'#78533a')
  rect(0,187,256,7,'#c39f74');rect(0,194,256,3,'#ffe1a2')
  ctx.restore()
 }
 const t=new T.CanvasTexture(canvas)
 t.colorSpace=T.SRGBColorSpace
 return t
}

export function windows(m,u,atlas){
 m.roughness=.26;m.metalness=.38
 m.customProgramCacheKey=()=> 'street-room-v3'
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,u,{backWalls:{value:atlas}})
  s.vertexShader='attribute vec4 paneInfo; varying vec4 pane; varying vec3 sight;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   pane=paneInfo;
   vec3 delta=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
   vec3 outward=normalize(mat3(modelMatrix)*normal);
   sight=vec3(-dot(delta,cross(vec3(0.,1.,0.),outward)),-delta.y,dot(delta,outward));
  `)
  s.fragmentShader='varying vec4 pane; varying vec3 sight;uniform sampler2D backWalls; uniform float streetTime,streetDark,lampLevel;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   if(pane.w>.0){
    bool shop=pane.z>=1.;
    float seed=fract(pane.z);
    vec3 ray=normalize(vec3(sight.x/pane.w,sight.y,max(sight.z,.01)));
    vec2 slope=ray.xy/max(ray.z,.05);
    vec2 travel=(step(vec2(0.),slope)-pane.xy)/(slope+vec2(.00001));
    float depth=shop?.48:.82+seed*.37;
    float k=max(.0,min(depth,min(travel.x,travel.y)));
    vec2 hit=pane.xy+k*slope;
    float room=floor(seed*7.999);
    vec2 texel=(vec2(mod(room,4.),shop?0.:1.+floor(room*.25))+clamp(hit,.012,.988))*vec2(.25,1./3.);
    vec3 wall=texture2D(backWalls,texel).rgb;
    if(k<depth-.001){
     float side=travel.x<travel.y?.67:mix(.2,.88,hit.y);
     wall=vec3(.81,.7,.57)*side*(.32+.56*k/depth)*(.4+.6*sin(3.14159*k/depth));
    }
    float drift=sin(streetTime*.83+seed*27.)*.009*pane.y;
    float fold=pane.x+drift;
    float edge=abs(fold-.5);
    float curtain=smoothstep(.35-.26*fract(seed*48.),.38-.26*fract(seed*48.),edge);
    float blind=step(.79,fract(seed*32.))*smoothstep(.48,.5,pane.y);
    float cloth=.42+.21*cos(72.*fold)+.09*sin(133.*fold);
    if(!shop)wall=mix(wall,vec3(cloth),curtain*.87);
    wall=mix(wall,vec3(.36+.11*sin(pane.y*76.)),blind*(shop?.55:.92));
    float lamp=fract(seed*81.17)+.09*sin(seed*47.+streetTime*.14);
    float lit=shop?.68:smoothstep(.68,.71,lamp+.24*lampLevel);
    vec3 tint=mix(vec3(1.,.58,.29),vec3(.75,.85,1.),step(.71,fract(13.*seed)));
    float fade=smoothstep(.02,.32,ray.z);
    float border=smoothstep(.0,.055,min(.5-abs(pane.y-.5),.5-abs(pane.x-.5)));
    if(shop)tint=vec3(1.,.63,.34);
    vec3 interior=wall*(.14*(1.-streetDark)+lit*tint*(.20+2.42*lampLevel));
    vec3 reflected=(vec4(reflect(-normalize(vViewPosition),normal),0.)*viewMatrix).xyz;
    float upperSky=smoothstep(-.17,.38,reflected.y+.023*sin(14.*reflected.x));
    float fresnel=pow(1.-abs(ray.z),3.);
    vec3 skyline=mix(vec3(.034,.03,.021),vec3(.18,.27,.38),upperSky);
    outgoingLight=outgoingLight*(1.-.49*fade)+interior*fade*(.32+.68*border);
    outgoingLight+=skyline*(.24+.83*fresnel)*(1.-.91*streetDark)*(.73+.41*seed);
    outgoingLight*=.75+.25*border;
   }
   #include <opaque_fragment>
  `)
 }
}
