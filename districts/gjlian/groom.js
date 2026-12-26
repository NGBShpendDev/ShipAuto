// Secondary guides follow the fitted scalp instead of a spherical cap.
// Hair cards supply the dense core and grouped ribbons break up its contour.
import * as T from './vendor/three.module.min.js'
const {sin,cos,abs,exp,PI}=Math
const {smoothstep:S}=T.MathUtils
const V=T.Vector3

function stubble(mesh,head,eye,random){
  const g=mesh.geometry,p=g.attributes.position,c=g.attributes.color
  const root=new V(),tip=new V()
  for(let k=0;k<p.count;k+=3){
    root.fromBufferAttribute(p,k)
    tip.fromBufferAttribute(p,k+2).sub(root)
    const x=root.x+head.x,y=root.y+head.y-eye.y
    // Density thins towards the cheekbone. Break up the beard's outline
    // with short guard hairs and a scattering of longer grey strands.
    const rim=S(-y-abs(x)*.64,.002,.034)
    const salt=random()<.07+.14*S(abs(x),.035,.068)
    const length=(.26+.74*rim)*(.42+.75*random())
    tip.multiplyScalar(length)
    tip.x+=.0016*(random()-.5)
    tip.add(root)
    p.setXYZ(k+2,tip.x,tip.y,tip.z)
    const gain=salt?4+8*random():.36+1.04*random()
    for(let a=k;a<k+3;a++){
      c.setXYZ(a,c.getX(a)*gain,c.getY(a)*gain*(salt?1.68:1),c.getZ(a)*gain*(salt?2.52:1))
    }
  }
  g.computeVertexNormals()
  mesh.material.dispose()
  mesh.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.62,side:T.DoubleSide})
  mesh.receiveShadow=true
}

export function comb({model,bones,eye,rest,height},look,i,maps){
  let seed=1321+713*i
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const beard=model.getObjectByName('Facial hair')
  if(beard&&i===0)stubble(beard,rest.head,eye,rand)
  const hair=model.children.find(m=>/^hair\d/.test(m.name))
  // The eye-area assets are ribbons. Give the brows some loft and a
  // denser base, retaining their original weights for the arch movement.
  const brow=model.getObjectByName('brow'+look.brows)
  if(brow&&look.brows>=5){
    const p=brow.geometry.attributes.position
    for(let j=0;j<p.count;j++){
      const dy=p.getY(j)-eye.y-.013
      p.setY(j,p.getY(j)+dy*(i===0?.12:.24)+.00035*sin(j*.43))
      p.setZ(j,p.getZ(j)+(i===7?.0018:.00072))
    }
    brow.geometry.computeVertexNormals()
    brow.material.color.multiplyScalar(i===0?1.36:.85)
  }
  if(!hair)return
  const hero=i===0||i===7||i===8,braid=look.cut===15
  const {geometry:g,material:m}=hair,p=g.attributes.position
  const scale=height/(look.frame?1.71:1.81)
  if(i===0||i===7)m.map=maps.get(i===0?'quiff.png':'braid.png')??m.map
  if(braid){
    // Tuck the fringe behind the temple to keep the brow and iris clear.
    for(let j=0;j<p.count;j++){
      const x=p.getX(j),y=p.getY(j)-eye.y,z=p.getZ(j)-eye.z
      const mask=(1-S(y,.012,.102))*S(z,-.086,.018)*S(y,-.092,-.031)
      const tuck=S(abs(x),.042,.071)*S(z,-.118,-.034)*(1-S(y,-.039,.011))
      p.setXYZ(j,x*(1-.073*mask-.077*tuck),p.getY(j)+.037*mask+.009*tuck,p.getZ(j)-.043*mask-.017*tuck)
    }
    g.computeVertexNormals()
  }
  // The colour atlas supplies the direction of the finer parallel fibers.
  const base=m.onBeforeCompile
  m.customProgramCacheKey=()=> 'gjlian-hair-fiber'
  m.onBeforeCompile=shader=>{
    base(shader)
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 N=normalize(normal);
      vec3 V=normalize(vViewPosition);
      float sheen=pow(1.-abs(dot(N,V)),2.5);
      float silver=smoothstep(.048,.082,abs(q.x))*(1.-smoothstep(.0,.059,q.y));
      float textureLight=clamp(lum*2.8,.09,.85);
      outgoingLight=outgoingLight*1.19+vec3(1.,.88,.74)*textureLight*(.012+.062*sheen+.05*silver);
      #include <opaque_fragment>
    `)
  }
  if(look.hat||i>12&&!hero)return
  const pos=[],rgb=[],norm=[],idx=[]
  const a=new V(),b=new V(),c=new V(),o=new V(),axis=new V(),up=new V(),across=new V(),f=new V()
  const center=new V(0,eye.y+.032,eye.z-.078)
  const colors=[0x261f1d,0x573829,0x73472f,0x8b562d,0xc59b62,0xc2bbb2]
  const tint=new T.Color(colors[look.hairColor]??0x3b2422)
  const tri=g.index.array
  const count=hero?2150:255
  for(let k=0;k<count;k++){
    const j=3*Math.floor(rand()*tri.length/3)
    a.fromBufferAttribute(p,tri[j]);b.fromBufferAttribute(p,tri[j+1]);c.fromBufferAttribute(p,tri[j+2])
    const u=Math.sqrt(rand()),v=rand()
    o.copy(a).multiplyScalar(1-u).addScaledVector(b,u*v).addScaledVector(c,u*(1-v))
    const y=o.y-eye.y,z=o.z-eye.z
    if(y<-.044||z<-.215||y<.024&&z>-.013)continue
    up.subVectors(o,center).multiply(new V(1.32,1,.86)).normalize()
    const crown=S(y,.037,.115),temple=S(abs(o.x),.037,.071)
    axis.set((braid?-.37:.78)*crown+.18*sin(o.z*102),-.75+1.21*S(z,-.084,.01),-1.07)
    axis.y-=.87*temple
    axis.addScaledVector(up,-axis.dot(up)).normalize()
    across.crossVectors(up,axis).normalize()
    const loose=rand()<.097
    const length=scale*(.009+rand()*.019+.009*crown)
    const loft=scale*(loose?.003+rand()*.005:.00065+rand()*.0023)
    const radius=scale*(.00018+rand()*.00036)
    const silver=i===0&&rand()<.026+.18*temple
    const col=silver?new T.Color(0x94867a):tint
    const gain=.42+1.21*rand()
    const steps=hero?5:3,first=pos.length/3
    for(let s=0;s<=steps;s++){
      const t=s/steps,d=t*length
      const lift=sin(PI*t)*loft-.0013*(1-t)-d*d*5.25
      f.copy(o).addScaledVector(axis,d).addScaledVector(up,lift)
        .addScaledVector(across,(.0011+.0007*temple)*sin(t*3.6)*t).sub(rest.head)
      const w=radius*(1-.97*t)
      const lum=gain*(.44+.74*sin(PI*t)+.5*t)
      for(const sign of [-1,1]){
        pos.push(f.x+sign*w*across.x,f.y+sign*w*across.y,f.z+sign*w*across.z)
        rgb.push(col.r*lum,col.g*lum,col.b*lum)
        norm.push(up.x,up.y,up.z)
      }
      const q=first+2*s
      if(s)idx.push(q-2,q,q-1,q,q+1,q-1)
    }
  }
  if(!idx.length)return
  const fibers=new T.BufferGeometry()
  for(const [key,values] of [['position',pos],['normal',norm],['color',rgb]])
    fibers.setAttribute(key,new T.Float32BufferAttribute(values,3))
  fibers.setIndex(idx)
  const strands=new T.Mesh(fibers,new T.MeshStandardMaterial({
    vertexColors:true,side:T.DoubleSide,roughness:.54
  }))
  strands.name='Combed strands'
  strands.receiveShadow=true
  bones.head.add(strands)
}
