import * as T from '../vendor/three.module.min.js'
const {sin,cos,PI}=Math
const S=T.MathUtils.smoothstep
const phrase=(t,a,b,fade=.38)=>S(t,a,a+fade)*(1-S(t,b-fade,b))
const dialogues=[[0,7],[2,9],[4,11],[5,12],[1,10],[13,14],[15,16],[17,18],[19,20]]
export function conversation(index,time,seed){
  const group=dialogues.findIndex(pair=>pair.includes(index))
  const first=group>=0&&dialogues[group][0]===index
  const period=group===0?14:11.3+1.6*sin(group*2.4)
  const t=((time+Math.max(0,group)*1.29)%period)/period*14
  const explain=phrase(t,1.6,4.5)+phrase(t,8.86,10.4)
  const ask=phrase(t,.06,1.56)+phrase(t,5.2,6.9)+phrase(t,10.8,12.77)
  const reply=first?ask:explain
  const paired=group!==-1,stall=group>=0&&group<=4
  const speak=paired?(first?explain:ask):0
  const answer=reply*(.5+.5*sin(6.1*t+seed))
  const down=group===0?
    phrase(t,1.1,2.75)+phrase(t,4.05,6.93,.63)+phrase(t,7.04,8.8,.47)+phrase(t,9.48,11.55,.6):stall?phrase(t,1.1,2.72)+phrase(t,3.4,8.6,.74)+phrase(t,9.95,11.29):0
  const side=paired?sin(t*1.1)*.17:sin(time*.82+seed)*.53
  const smile=paired?phrase(t,6.52,8.55)+phrase(t,11.8,13.98):.09
  const reach=index===0?phrase(t,.82,7.29,.82)+phrase(t,9.13,12.73,.67):
    index===7?phrase(t,4.28,11.44,.70):0
  return {speak,answer,down,side,smile,reach,paired,stall,first,t}
}
// Vendor lifts a red pepper, offers it, then receives it back after inspection.
// Both hands, eyes and the fruit sample the same continuous motion.
export function sample(t){
  const path=[
    [0,-19.39,1.43,-27.74,.98],
    [2,-19.39,1.43,-27.74,.98],
    [2.96,-19.28,1.67,-27.58,.1],
    [3.78,-19.28,1.69,-27.57,-.24],
    [5.42,-19.23,1.543,-27.219,.28],
    [6.14,-19.23,1.543,-27.219,.28],
    [7.45,-19.35,1.62,-26.92,-.08],
    [8.66,-19.34,1.60,-26.94,.6],
    [10.03,-19.23,1.543,-27.219,.28],
    [10.39,-19.23,1.543,-27.219,.28],
    [11.57,-19.39,1.43,-27.74,.98],
    [14,-19.39,1.43,-27.74,.98]]
  const k=path.findIndex(p=>p[0]>=t)
  const a=path[Math.max(0,k-1)],b=path[k]
  const s=k===0?0:S(t,a[0],b[0])
  return a.slice(1).map((v,i)=>v+(b[i+1]-v)*s)
}
// Smooth asymmetric lobes. Distance along a radial slice is also used
// when fitting the posed finger pads to this exact surface.
function radius(f,a){
  return .034*Math.sin(PI*f)**.29*(.58+.61*f)*(1+.059*sin(3*a+f)+.027*sin(5*a))
}
export function pepperGap(x,y,z){
  const f=T.MathUtils.clamp((y+.102)/.206,0,1)
  x-=.012*(1-f)**2
  return Math.hypot(x,z)-radius(f,Math.atan2(z,x))
}

export function pepper(){
  const root=new T.Group()
  root.name='Pepper for inspection'
  const points=[],triangles=[],rings=56,segments=48
  for(let k=0;k<=rings;k++){
    const f=k/rings
    for(let j=0;j<segments;j++){
      const a=j*2*PI/segments,d=radius(f,a)
      points.push(d*cos(a)+.012*(1-f)**2,.206*f-.102,d*sin(a))
      const i=k*segments+j,n=k*segments+(j+1)%segments
      if(k<rings)triangles.push(i,i+segments,n,n,i+segments,n+segments)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(triangles)
  g.computeVertexNormals()
  const fruit=new T.Mesh(g,new T.MeshStandardMaterial({color:0xa91c08,roughness:.29}))
  const stem=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0,.09,0),new T.Vector3(.004,.119,0),new T.Vector3(.021,.135,0)]),8,.006,7),new T.MeshStandardMaterial({color:0x586930}))
  for(const m of [fruit,stem]){m.castShadow=m.receiveShadow=true;root.add(m)}
  return root
}

// Track the distal bones in fruit space. Near-field occlusion follows both
// hands during the pass without a second shadow map or an extra draw call.
export function contact(fruit,hands){
  const pads=[],joints=[],local=new T.Matrix4(),prev=new T.Vector3()
  for(const actor of hands){
    for(const digit of ['thumb','index','middle','ring','pinky']){
      joints.push([2,3].map(n=>actor.getObjectByName(digit+'_0'+n+'_r')))
      pads.push(new T.Vector3())
    }
    const skin=actor.getObjectByName('skin').material,base=skin.onBeforeCompile
    const key=skin.customProgramCacheKey()
    skin.customProgramCacheKey=()=>key+'-contact'
    skin.onBeforeCompile=shader=>{
      base(shader)
      shader.uniforms.toSample={value:local}
      shader.vertexShader='uniform mat4 toSample; varying vec3 atFruit;\n'+shader.vertexShader
        .replace('#include <skinning_vertex>',`
          #include <skinning_vertex>
          atFruit=(toSample*modelMatrix*vec4(transformed,1.)).xyz;
        `)
      shader.fragmentShader='varying vec3 atFruit;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float f=clamp((atFruit.y+.102)/.206,0.,1.);
        vec2 radial=atFruit.xz-vec2(.012*(1.-f)*(1.-f),0.);
        float r=.034*pow(max(0.,sin(3.14159265*f)),.29)*(.58+.61*f);
        float gap=max(abs(atFruit.y-.001)-.103,length(radial)-r);
        float touch=1.-smoothstep(-.001,.012,gap);
        outgoingLight*=mix(vec3(1.),vec3(.78,.58,.52),touch);
        #include <opaque_fragment>
      `)
    }
  }
  const mat=fruit.children[0].material
  mat.customProgramCacheKey=()=> 'gjlian-pepper-pads'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.pads={value:pads}
    shader.vertexShader='varying vec3 peel;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n peel=position;')
    shader.fragmentShader='uniform vec3 pads[10]; varying vec3 peel;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float stipple=fract(52.982*fract(dot(floor((peel.xy+peel.z*.32)*1340.),vec2(.06711,.005837))));
        float ridges=sin(atan(peel.z,peel.x)*3.+peel.y*5.);
        diffuseColor.rgb*=.94+.15*ridges+.1*stipple;
        roughnessFactor+=.12*stipple;
      `)
      .replace('#include <opaque_fragment>',`
        float gap=.1;
        for(int k=0;k<10;k++)gap=min(gap,distance(pads[k],peel));
        outgoingLight*=.45+.55*smoothstep(.009,.030,gap);
        #include <opaque_fragment>
      `)
  }
  return ()=>{
    fruit.updateWorldMatrix(true,false)
    local.copy(fruit.matrixWorld).invert()
    for(let i=0;i<joints.length;i++){
      const [mid,end]=joints[i]
      end.updateWorldMatrix(true,false)
      pads[i].setFromMatrixPosition(end.matrixWorld)
        .lerp(prev.setFromMatrixPosition(mid.matrixWorld),-.32).applyMatrix4(local)
    }
  }
}
