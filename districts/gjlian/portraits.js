// Fitted geometry in metres, applied before the market expression targets.
// No changes to the shared wardrobe meshes or textures.
import * as T from './vendor/three.module.min.js'
import {apron} from './apron.js'
import {comb} from './groom.js'
const {abs,sin,cos,exp,hypot}=Math
const S=T.MathUtils.smoothstep
const bell=(x,w)=>exp(-x*x/(w*w))

export function portraitMaps(){
  const textures=new Map(),pending=[]
  return {
    get(name){
      if(typeof document==='undefined')return null
      if(!textures.has(name)){
        const ready=new Promise((resolve,reject)=>{
          const url=new URL('./assets/maps/people/'+name,import.meta.url)
          const t=new T.TextureLoader().load(url.href,resolve,undefined,reject)
          if(!/N\.jpg|AO\.jpg/.test(name))t.colorSpace=T.SRGBColorSpace
          t.anisotropy=8
          t.userData.market=true
          textures.set(name,t)
        })
        pending.push(ready)
      }
      return textures.get(name)
    },
    ready:()=>Promise.all(pending)
  }
}

// Split shared edges once, including on the border of a detailed area.
// Project each midpoint toward the two tangent planes to round silhouettes.
// Keep the original UV boundaries and interpolate the four strongest weights.
function refine(g,split){
  const a=g.attributes,b=g.morphAttributes.position?.[0]
  const p=Array.from(a.position.array),n=Array.from(a.normal.array),uv=Array.from(a.uv.array)
  const ids=Array.from(a.skinIndex.array),w=Array.from(a.skinWeight.array)
  const lid=b?Array.from(b.array):null,edges=new Map(),indices=[]
  const stride=a.position.count,tri=g.index.array
  function mid(i,j){
    const key=Math.min(i,j)*stride+Math.max(i,j)
    if(edges.has(key))return edges.get(key)
    const x=3*i,y=3*j,dx=p[y]-p[x],dy=p[y+1]-p[x+1],dz=p[y+2]-p[x+2]
    if(!split((p[x]+p[y])*.5,(p[x+1]+p[y+1])*.5,(p[x+2]+p[y+2])*.5,dx*dx+dy*dy+dz*dz)){
      edges.set(key,-1)
      return -1
    }
    const k=p.length/3
    edges.set(key,k)
    const dot=q=>dx*n[q]+dy*n[q+1]+dz*n[q+2]
    const f=dot(x),h=dot(y),ilen=1/(hypot(n[x]+n[y],n[x+1]+n[y+1],n[x+2]+n[y+2])||1)
    const smooth=ilen<.75?.135:0
    for(let l=0;l<3;l++){
      p.push(.5*(p[x+l]+p[y+l])+smooth*(h*n[y+l]-f*n[x+l]))
      n.push((n[x+l]+n[y+l])*ilen)
      if(lid)lid.push((lid[x+l]+lid[y+l])*.5)
    }
    uv.push((uv[i*2]+uv[j*2])*.5,(uv[i*2+1]+uv[j*2+1])*.5)
    const bones=[]
    for(const v of [i,j])for(let l=v*4;l<v*4+4;l++){
      if(!w[l])continue
      const found=bones.find(t=>t.id===ids[l])
      if(found)found.weight+=w[l]
      else bones.push({id:ids[l],weight:w[l]})
    }
    bones.sort((a,b)=>b.weight-a.weight)
    const sum=bones.slice(0,4).reduce((v,t)=>v+t.weight,0)
    for(let l=0;l<4;l++){
      ids.push(bones[l]?.id??0)
      w.push(bones[l]?bones[l].weight/sum:0)
    }
    return k
  }
  const one=(a,b,c,m)=>indices.push(a,m,c,m,b,c)
  const two=(a,b,c,m,l)=>indices.push(m,b,l,a,m,c,m,l,c)
  for(let i=0;i<tri.length;i+=3){
    const a=tri[i],b=tri[i+1],c=tri[i+2],u=mid(a,b),v=mid(b,c),z=mid(c,a)
    if(u>=0&&v>=0&&z>=0)indices.push(a,u,z,b,v,u,c,z,v,u,v,z)
    else if(u>=0&&v>=0)two(a,b,c,u,v)
    else if(v>=0&&z>=0)two(b,c,a,v,z)
    else if(z>=0&&u>=0)two(c,a,b,z,u)
    else if(u>=0)one(a,b,c,u)
    else if(v>=0)one(b,c,a,v)
    else if(z>=0)one(c,a,b,z)
    else indices.push(a,b,c)
  }
  for(const [name,array,size] of [['position',p,3],['normal',n,3],['uv',uv,2],['skinWeight',w,4]])
    g.setAttribute(name,new T.Float32BufferAttribute(array,size))
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4))
  if(lid)g.morphAttributes.position[0]=new T.Float32BufferAttribute(lid,3)
  g.setIndex(indices)
}

function sculpt(g,eye,unit,look,i){
  const featured=i===0||i===7||i===8
  const seam=look.frame?.064:.072,age=look.age*.01
  if(featured||i<=12)refine(g,(x,y,z,d)=>y>eye.y-.145&&d>(featured?.000007:.000065))
  if(featured)refine(g,(x,y,z,d)=>y>eye.y-.124&&z>eye.z-.017&&d>.000009)
  if(i===0||i===7)refine(g,(x,y,z,d)=>x<-.405*unit&&z>.157&&d>.000016)
  const {position:p,normal:n}=g.attributes
  for(let j=0;j<p.count;j++){
    const X=p.getX(j)/unit,y=(p.getY(j)-eye.y)/unit,z=(p.getZ(j)-eye.z)/unit
    if(y<-.14||y>.093||z<-.057)continue
    const x=abs(X),side=Math.sign(X),orbit=x-eye.x/unit,l=y+seam
    const cheek=bell(x-.041,.022)*bell(y+.032,.02)
    const bag=bell(orbit,.014)*bell(y+.012-9*orbit*orbit,.004)
    const ridge=bell(orbit,.021)*bell(y-.021-.002*sin(120*X),.009)
    const nasal=bell(x-.015+.47*(y+.042),.0025)*bell(y+.057,.016)
    const wing=bell(x-.014,.004)*bell(y+.039,.005)
    const trough=bell(x,.0025)*bell(l-.011,.007)
    const chin=bell(x,.023)*bell(l+.026,.014)
    const vermilion=bell(x,.02)*bell(l,.006)
    const forehead=bell(y-.042-.003*cos(80*x),.014)*bell(x,.039)
    // Shallow changes in surface depth. Preserve the eyeball contact ring.
    const w=S(z,-.046,-.005)*(1-bell(orbit,.017)*bell(y,.007))
    const displacement=w*(.0026*cheek+.00165*ridge+.0011*wing-.0009*trough+
      age*(.00155*bag-.00145*nasal+.00026*forehead*sin(y*710+1.4*cos(x*91)))+
      .0012*chin+.00072*vermilion+.00048*side*cheek)*unit
    p.setXYZ(j,p.getX(j)+displacement*n.getX(j),p.getY(j)+displacement*n.getY(j)+
      w*.00093*side*bell(x-.021,.011)*bell(l,.009),p.getZ(j)+displacement*n.getZ(j))
  }
  const previous=n.clone()
  g.computeVertexNormals()
  const v=new T.Vector3(),u=v.clone()
  for(let j=0;j<n.count;j++){
    v.fromBufferAttribute(n,j).lerp(u.fromBufferAttribute(previous,j),.36).normalize()
    n.setXYZ(j,v.x,v.y,v.z)
  }
}

// Bias folds toward the elbow and wrist in bind space. The animation adds
// a second independent layer when the shopper bends or reaches.
function tailor(mesh,rest,i,leg){
  const g=mesh.geometry,hero=i===0||i===7||i===8
  if(hero||(!leg&&i<13))refine(g,(x,y,z,d)=>d>(hero?.00011:.0013))
  if(hero&&!leg)refine(g,(x,y,z,d)=>d>.00016)
  const p=g.attributes.position,n=g.attributes.normal
  const elbow=rest.lowerarm_l,cuff=rest.hand_l,knee=rest.calf_l,hip=rest.pelvis
  for(let j=0;j<p.count;j++){
    const X=p.getX(j),x=abs(X),y=p.getY(j),z=p.getZ(j)
    let depth
    if(leg){
      const d=y-knee.y,along=d+.42*z+.18*X
      depth=bell(d,.113)*(.0034*sin(along*118)+.0018*sin(along*169+.6))+
        bell(y-.18,.084)*.0029*sin(139*y+34*z-22*X)
    }else{
      const sleeve=S(x,.143,.242)
      const s=(x-elbow.x)*.62-(y-elbow.y)*.63+(z-elbow.z)*.45
      const gather=bell(s,.105)+.63*bell(s-.216,.046)
      const ripple=.0034*sin(s*127+z*15)+.0019*sin(221*s-19*X)
      const fold=.0035*sin(91*X+12*y+sin(z*22))+.0026*sin(44*y+36*X+sin(22*X))
      const waist=bell(y-hip.y-.144,.142)
      const stretch=bell(y-elbow.y-.099,.097)*sin(98*y-51*x+z*29)
      depth=sleeve*(gather*ripple+.0022*stretch+.0012*bell(y-cuff.y,.05))+
        (1-sleeve)*(.0025*stretch+(.22+.78*waist)*fold)
    }
    p.setXYZ(j,X+n.getX(j)*depth,y+n.getY(j)*depth,z+n.getZ(j)*depth)
  }
  g.computeVertexNormals()
  const m=mesh.material,base=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>key+'-woven-v2-'+(i===0&&!leg?'cotton':'base')
  m.onBeforeCompile=shader=>{
    base(shader)
    if(i===0&&!leg)shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      float value=dot(diffuseColor.rgb,vec3(.22,.71,.07));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.215,.195)*(.64+value*1.95),.82);
      #include <roughnessmap_fragment>
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      vec2 fiber=vMapUv*vec2(1970.,1710.);
      float thread=sin(6.283*fiber.x)*cos(6.283*fiber.y)+.4*sin(3.14159*(fiber.x+fiber.y));
      float weight=1.-smoothstep(.19,1.12,length(fwidth(fiber)));
      float fleck=fract(52.982*fract(dot(floor(vMapUv*2480.),vec2(.06711056,.00583715))));
      diffuseColor.rgb*=1.+weight*(.19*thread+.185*(fleck-.5));
      roughnessFactor=clamp(roughnessFactor+.12*weight*thread,.54,.94);
    `).replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*.28*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
      #include <opaque_fragment>
    `)
  }
}

export function rebuild(rig,look,i,maps){
  const {eye,rest,model,height}=rig
  const [skin,coat,pants]=model.children.filter(o=>o.isSkinnedMesh)
  sculpt(skin.geometry,eye,height/(look.frame?1.71:1.81),look,i)
  tailor(coat,rest,i,false)
  tailor(pants,rest,i,true)
  if(i===0||i===7||i===8){
    const tex=maps.get(i===0?'vendor.jpg':i===7?'shopper.jpg':'silver.jpg')
    if(tex)skin.material.map=skin.material.bumpMap=tex
  }
  if(i===0||i===7){
    const m=coat.material,id=i===0?'shirt':'knit'
    m.map=maps.get(id+'.jpg')??m.map
    m.normalMap=maps.get(id+'N.jpg')??m.normalMap
    m.normalScale.setScalar(i===0?.87:.92)
    if(i===0){
      m.aoMap=maps.get('shirtAO.jpg')
      m.aoMapIntensity=.85
      apron(coat)
    }
  }
  comb(rig,look,i,maps)
}
