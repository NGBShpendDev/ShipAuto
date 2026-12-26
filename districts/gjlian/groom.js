// Secondary guides follow the fitted scalp instead of a spherical cap.
// Hair cards supply the dense core and grouped ribbons break up its contour.
import * as T from './vendor/three.module.min.js'
const {sin,cos,abs,exp,PI}=Math
const {smoothstep:S}=T.MathUtils
const V=T.Vector3

// Angular landmarks around the forehead, temple and sideburn in metres
// relative to each actor's eyes. Both sides have a different recession.
function hairline(angle,braid){
  const a=abs(angle)
  const top=braid?.062+.005*S(a,.07,.34):.051+.008*S(a,.09,.52)
  const arch=braid?.022*S(a,.38,.89)+.039*S(a,.83,1.31):
    .018*S(a,.47,.75)+.046*S(a,.74,.97)
  return top-arch-.009*S(a,1.06,1.32)+.0021*sin(11*angle)+.0012*sin(24*angle+.3)
}

// Store a signed distance on the skinned scalp and cards. Feather the
// roots with the same field on both surfaces, even as the head turns.
function edgeField(geometry,eye,braid){
  const p=geometry.attributes.position,edge=new Float32Array(p.count)
  for(let j=0;j<p.count;j++){
    const a=Math.atan2(p.getX(j),p.getZ(j)-eye.z+.08)
    edge[j]=p.getY(j)-eye.y-hairline(a,braid)
  }
  geometry.setAttribute('rootDistance',new T.BufferAttribute(edge,1))
}
export function rootShader(shader){
  shader.vertexShader='attribute float rootDistance; varying float vRoot;\n'+shader.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\n vRoot=rootDistance;')
  shader.fragmentShader='varying float vRoot;\n'+shader.fragmentShader
}

// Trace each root to the actual forehead triangles. A thin, curved lock
// starts flush, lifts off the skin, then blends into the swept-back mass.
function babyHairs(skin,eye,head,braid,tint,rand,{pos,norm,rgb,idx}){
  const p=skin.attributes.position,tri=skin.index.array,rows=new Map()
  const bin=y=>Math.floor((y-eye.y)*250)
  for(let j=0;j<tri.length;j+=3){
    const y0=p.getY(tri[j]),y1=p.getY(tri[j+1]),y2=p.getY(tri[j+2])
    const lo=bin(Math.min(y0,y1,y2)),hi=bin(Math.max(y0,y1,y2))
    if(hi< -7||lo>22)continue
    for(let row=lo;row<=hi;row++){
      if(!rows.has(row))rows.set(row,[])
      rows.get(row).push(j)
    }
  }
  const a=new V(),b=new V(),c=new V(),ray=new T.Ray(),hit=new V(),root=new V()
  const up=new V(),tangent=new V(),side=new V(),pt=new V()
  for(let k=0;k<1560;k++){
    const angle=2.56*(rand()-.5),temple=S(abs(angle),.44,1.12)
    const stray=rand()<.094
    const y=hairline(angle,braid)+.012*rand()-(stray?.004:.0005)
    ray.origin.set(0,eye.y+y,eye.z-.08)
    ray.direction.set(sin(angle),0,cos(angle))
    let radius=0
    for(const j of rows.get(bin(ray.origin.y))??[]){
      a.fromBufferAttribute(p,tri[j]);b.fromBufferAttribute(p,tri[j+1]);c.fromBufferAttribute(p,tri[j+2])
      if(!ray.intersectTriangle(a,b,c,false,hit))continue
      const r=hit.distanceTo(ray.origin)
      if(r<=radius)continue
      root.copy(hit);radius=r
      T.Triangle.getNormal(a,b,c,up)
      if(up.dot(ray.direction)<0)up.negate()
    }
    if(!radius)continue
    up.lerp(ray.direction,.32).normalize()
    const sweep=(braid?-.35:.6)+.33*sin(9*angle)+.57*(rand()-.5)
    tangent.set(sweep*cos(angle),1-.56*temple,-.45-.82*temple)
    tangent.addScaledVector(up,-tangent.dot(up)).normalize()
    side.crossVectors(up,tangent).normalize()
    const length=(stray?.005:.014)+.014*rand(),width=.00011+.00019*rand()
    const lift=(stray?.0028:.0007)+rand()*.0024,bend=(rand()-.5)*(stray?.009:.003)
    const gain=(.68+2.45*rand())*(!braid&&rand()<.075*temple?3.2:1)
    const first=pos.length/3
    for(let j=0;j<=5;j++){
      const t=j/5,d=t*length
      pt.copy(root).sub(head).addScaledVector(tangent,d).addScaledVector(side,bend*t*t)
        .addScaledVector(up,.00017+sin(t*2.12)*lift-3.6*d*d)
      const w=width*(.34+.66*S(t,0,.4))*(1-.98*t*t)
      for(const sign of [-1,1]){
        pos.push(pt.x+sign*w*side.x,pt.y+sign*w*side.y,pt.z+sign*w*side.z)
        norm.push(up.x,up.y,up.z)
        rgb.push(tint.r*gain,tint.g*gain,tint.b*gain)
      }
      const v=first+2*j
      if(j)idx.push(v-2,v,v-1,v,v+1,v-1)
    }
  }
}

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
    const salt=random()<.04+.101*S(abs(x),.035,.068)
    const length=(.26+.74*rim)*(.42+.75*random())
    tip.multiplyScalar(length)
    tip.x+=.0016*(random()-.5)
    tip.add(root)
    p.setXYZ(k+2,tip.x,tip.y,tip.z)
    const gain=(.58+.42*rim)*(salt?2.9+6*random():.36+1.04*random())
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
      const dy=p.getY(j)-eye.y-.013,x=abs(p.getX(j))
      const tail=S(x,.038,.058)
      let offset=dy*(i===0?.12:.24)
      if(i===7){
        // The inner ends of this ribbon turn down toward the nose.
        // Lift those hairs out of the orbital fold and taper the outer tail.
        const lift=1-S(x,.014,.033)
        offset+=lift*(.0037-.52*dy)-.00074*tail
      }else if(i===0){
        offset+=.00165*S(x,.021,.044)-.0032*tail-.49*tail*dy
      }
      p.setY(j,p.getY(j)+offset+.00035*sin(j*.43))
      p.setZ(j,p.getZ(j)+(i===7?.0011:.00072))
    }
    brow.geometry.computeVertexNormals()
    brow.material.color.multiplyScalar(i===0?1.48:i===7?1.78:.85)
  }
  if(!hair)return
  const hero=i===0||i===7||i===8,braid=look.cut===15
  const {geometry:g,material:m}=hair,p=g.attributes.position
  const scale=height/(look.frame?1.71:1.81)
  if(i===0||i===7){
    m.map=maps.get(i===0?'quiff.png':'braid.png')??m.map
    if(hair.customDepthMaterial)hair.customDepthMaterial.map=m.map
  }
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
  const featured=i===0||i===7
  const skin=model.getObjectByName('skin').geometry
  if(featured){
    edgeField(g,eye,braid)
    edgeField(skin,eye,braid)
  }
  const base=m.onBeforeCompile
  m.customProgramCacheKey=()=> featured?'gjlian-hair-roots':'gjlian-hair-fiber'
  m.onBeforeCompile=shader=>{
    base(shader)
    if(featured){
      rootShader(shader)
      shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
        float frontal=smoothstep(-.076,-.045,q.z)*smoothstep(-.047,-.014,q.y);
        float rootFade=smoothstep(.002,.021,vRoot+.006*(grain-.5)+.0014*sin(637.*q.x));
        diffuseColor.a*=mix(1.,rootFade*(.49+1.04*grain),frontal*(1.-smoothstep(.016,.031,vRoot)));
        diffuseColor.rgb*=.98+.22*smoothstep(.003,.035,vRoot);
        #include <alphatest_fragment>
      `)
    }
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
    const silver=i===0&&rand()<.014+.113*temple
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
  if(featured)babyHairs(skin,eye,rest.head,braid,tint,rand,{pos,norm,rgb,idx})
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
