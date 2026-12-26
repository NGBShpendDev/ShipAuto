import {fitted} from './collections.js'
import {strandWind} from '../wind.js'
import * as T from 'three'
export let localPacks=false
import encoded from '../../assets/people/geometry.js?fitted'
localPacks=!!encoded.data

// The fitted meshes use the same control points as the game skeleton. Work in
// MakeHuman's decimetres until the body and all of its attachments agree.
function decode(s){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s)
  const raw=atob(s),out=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i)
  return out
}
const stream=encoded.data?null:new Blob([decode(encoded)]).stream().pipeThrough(new DecompressionStream('gzip'))
const {base,joints,weights,targets,parts,eye}=encoded.data??await new Response(stream).json()
const V=T.Vector3

// Smooth the angular bends in longer locks while keeping the tips and UV
// boundaries in place. Each pair of faces shares an edge inside the ribbon.
function smoothLocks(points,indices){
  const sum=new Float32Array(points.length),degree=new Uint16Array(points.length/3)
  for(let i=0;i<indices.length;i+=3){
    for(let k=0;k<3;k++){
      const a=indices[i+k],b=indices[i+(k+1)%3]
      degree[a]++
      for(let j=0;j<3;j++)sum[3*a+j]+=points[3*b+j]
    }
  }
  for(let i=0;i<degree.length;i++){
    if(degree[i]<4)continue
    for(let k=3*i;k<3*i+3;k++)points[k]+=.34*(sum[k]/degree[i]-points[k])
  }
}

// The topology is immutable across body shapes. Share CPU arrays, but keep
// each geometry's attribute wrappers (and GPU disposal lifetime) independent.
const bindings=new WeakMap()
function binding(part){
  if(bindings.has(part))return bindings.get(part)
  const count=part.uv.length/2,indices=new Uint16Array(count*4)
  const values=new Float32Array(count*4),uv=new Float32Array(count*2)
  for(let i=0;i<count;i++){
    const w=part===base?weights[base.refs[i]]:part.skin[i]
    let total=0
    for(let j=1;j<w.length;j+=2)total+=w[j]
    if(!total)values[4*i]=1
    else for(let j=0;j<w.length;j+=2){
      indices[4*i+j/2]=w[j]
      values[4*i+j/2]=w[j+1]/total
    }
    uv[2*i]=part.uv[2*i]/65535
    uv[2*i+1]=part.uv[2*i+1]/65535
  }
  const data={indices,values,uv,index:part===base?null:new Uint16Array(part.tri)}
  bindings.set(part,data)
  return data
}

// Accumulate face areas directly into the original vertex ids, so a UV
// split cannot leave a lighting seam or bias the result towards thin faces.
function normals(pos,index,refs){
  const out=new Float32Array(pos.length),sum=refs?new Float32Array(base.xyz.length):out
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2],p=a*3,q=b*3,r=c*3
    const x=pos[q]-pos[p],y=pos[q+1]-pos[p+1],z=pos[q+2]-pos[p+2]
    const u=pos[r]-pos[p],v=pos[r+1]-pos[p+1],w=pos[r+2]-pos[p+2]
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
    for(let j=i;j<i+3;j++){
      const k=(refs?refs[index[j]]:index[j])*3
      sum[k]+=nx;sum[k+1]+=ny;sum[k+2]+=nz
    }
  }
  for(let i=0;i<out.length;i+=3){
    const j=refs?refs[i/3]*3:i,x=sum[j],y=sum[j+1],z=sum[j+2]
    const d=1/(Math.sqrt(x*x+y*y+z*z)||1)
    out[i]=x*d;out[i+1]=y*d;out[i+2]=z*d
  }
  return new T.BufferAttribute(out,3)
}

function sculpt(a,sex){
  const p=new Float32Array(base.xyz)
  function add(key,f){
    if(!f)return
    const arr=targets[key]
    for(let i=0;i<arr.length;i+=4){
      const j=arr[i]*3
      for(let k=0;k<3;k++)p[j+k]+=arr[i+1+k]*f
    }
  }
  function shape(key,value,strength=1){
    const amount=(value-50)*.02*strength
    add(key+(amount<0?-1:1),Math.abs(amount))
  }
  const blend=a.origin??0
  const ratios=[[.82,.09,.09],[.15,.78,.07],[.12,.08,.8],[.34,.33,.33]][blend]
  ;['caucasian','african','asian'].forEach((name,i)=>add(sex+name,ratios[i]))
  add(sex+(a.build<50?'min':'max'),Math.abs(a.build-50)*.016)
  shape('shoulders',a.shoulders,.52)
  shape('hips',a.hips,.52)
  shape('waist',a.waist,.49)
  shape('jaw',a.jaw,.78)
  shape('mandible',a.jaw,.43)
  shape('nose',a.nose,.65)
  shape('bridge',a.bridge,.67)
  shape('lipTop',a.lips,.66)
  shape('lipBase',a.lips,.66)
  shape('mouth',a.lips,.3)
  for(const key of ['chin','chinHeight','browHeight','browAngle','noseTip','nostrils','lipCurve']){
    shape(key,a[key]??50,key==='lipCurve'?.46:.61)
  }
  shape('age',a.age??50,.8)
  for(const side of ['l','r']){
    shape('cheeks'+side,a.cheeks,.9)
    shape('eyeSize'+side,a.eyeSize,.47)
    shape('eyeTilt'+side,a.eyeTilt??50,.56)
    shape('spacing'+side,a.spacing,.43)
  }
  return p
}

export function body(a){
  const sex=a.frame?'female':'male',p=sculpt(a,sex)
  const center=ids=>{
    const sum=new V()
    for(const i of ids)sum.add(new V().fromArray(p,i*3))
    return sum.multiplyScalar(1/ids.length)
  }
  const eyePosition=center(eye)
  const bones={},rest={},model=new T.Group()
  for(const [key,,ids] of joints){
    const b=bones[key]=new T.Bone()
    b.name=key
    rest[key]=center(ids)
  }
  const shoe=['shoes5','shoes3','shoes2','ankle','flats','shoes1'][fitted(a,'shoes')]
  function fit(name){
    const part=parts[name]
    const scale=part.scale.map(([i,j,d],axis)=>{
      const k=[0,2,1][axis]
      return i===j?1:Math.abs(p[3*i+k]-p[3*j+k])/d
    })
    const pos=new Float32Array(part.links.length*3)
    part.links.forEach((row,i)=>{
      for(let k=0;k<3;k++){
        let f=row[k+6]*scale[k]
        for(let t=0;t<3;t++)f+=p[3*row[t]+k]*row[3+t]
        pos[3*i+k]=f
      }
    })
    return pos
  }
  const shoes=fit(shoe)
  let ground=Infinity
  for(let i=1;i<shoes.length;i+=3)ground=Math.min(ground,shoes[i])
  const height=(a.frame?1.71:1.81)+(a.height-50)*.003
  const scale=height/(p[881*3+1]-ground)
  function normalize(v){v.y-=ground;v.multiplyScalar(scale);return v}
  normalize(eyePosition)
  for(const v of Object.values(rest))normalize(v)
  for(const [name,parent] of joints){
    const b=bones[name]
    b.position.copy(rest[name])
    if(parent)b.position.sub(rest[parent])
    ;(bones[parent]||model).add(b)
  }
  model.updateMatrixWorld(true)
  const skeleton=new T.Skeleton(Object.values(bones))
  const lids=[]
  function blink(amount){
    for(const m of lids)m.morphTargetInfluences[0]=amount
  }
  // Build a relative blink pose around each fitted eyeball. The upper lid
  // travels farther, while both lids and their lashes follow the same arc.
  function eyelids(g,pos){
    const delta=new Float32Array(pos.length)
    const unit=height/(a.frame?1.71:1.81)
    for(let i=0;i<pos.length;i+=3){
      const x=(Math.abs(pos[i])-eyePosition.x)/unit
      const y=(pos[i+1]-eyePosition.y)/unit
      const z=(pos[i+2]-eyePosition.z)/unit
      if(z<.002||Math.abs(x)>.019||Math.abs(y)>.016)continue
      const center=a.frame?-.001:-.0025
      const upper=y>center
      const weight=(1-T.MathUtils.smoothstep(Math.abs(x),.004,.017))*
        (1-T.MathUtils.smoothstep(Math.abs(y-center),.005,.013))*T.MathUtils.smoothstep(z,.002,.011)
      const travel=(a.frame?.0108:.0089)*(.85+.003*a.eyeSize)
      delta[i+1]=unit*weight*travel*(upper?-.77:.28)
      delta[i+2]=unit*weight*(upper?.0025:.0011)
    }
    g.morphTargetsRelative=true
    g.morphAttributes.position=[new T.BufferAttribute(delta,3)]
  }
  function mesh(name,pos,mat,tri){
    const skin=name==='skin',part=skin?base:parts[name]
    const count=pos.length/3,{uv,index,indices,values}=binding(part)
    for(let i=0;i<pos.length;i+=3){
      pos[i]*=scale;pos[i+1]=(pos[i+1]-ground)*scale;pos[i+2]*=scale
    }
    if(skin&&a.pieces?.top==='shirt'){
      // The imported sleeves are shorter than the base deletion mask.
      // Tuck only the covered upper arm, fading to full width at the hem.
      const v=new V(),axis=new V(),center=new V()
      const start=rest.upperarm_l,end=rest.lowerarm_l
      axis.subVectors(end,start)
      const lengthSq=axis.lengthSq()
      for(let i=0;i<pos.length;i+=3){
        const side=Math.sign(pos[i])
        v.fromArray(pos,i);v.x*=side
        const t=center.subVectors(v,start).dot(axis)/lengthSq
        if(t<0||t>.76)continue
        center.copy(start).addScaledVector(axis,t)
        if(v.distanceToSquared(center)>.012)continue
        const amount=T.MathUtils.smoothstep(t,0,.22)*(1-T.MathUtils.smoothstep(t,.43,.76))
        v.lerp(center,.58*amount)
        v.x*=side
        v.toArray(pos,i)
      }
    }
    const g=new T.BufferGeometry()
    g.setIndex(new T.BufferAttribute(tri||index,1))
    g.setAttribute('position',new T.BufferAttribute(pos,3))
    g.setAttribute('uv',new T.BufferAttribute(uv,2))
    g.setAttribute('skinIndex',new T.BufferAttribute(indices,4))
    g.setAttribute('skinWeight',new T.BufferAttribute(values,4))
    if(name==='hair2'){
      g.setAttribute('normal',new T.BufferAttribute(new Float32Array(pos.length),3))
      // Light the curls as one volume instead of shading each card edge.
      const normal=g.attributes.normal
      for(let i=0;i<count;i++){
        normal.setXYZ(i,pos[3*i],pos[3*i+1]-eyePosition.y,pos[3*i+2]-rest.head.z)
      }
      g.normalizeNormals()
    }else g.setAttribute('normal',normals(pos,g.index.array,skin?base.refs:null))
    // The actor disposes each unique fitted material on rebuild.
    mat.addEventListener('dispose',()=>g.dispose())
    if(skin||name==='fineLashes')eyelids(g,pos)
    const obj=new T.SkinnedMesh(g,mat)
    if(obj.morphTargetInfluences)lids.push(obj)
    obj.name=name
    obj.bind(skeleton,new T.Matrix4())
    // Cover extended arms, weapons and a full stride without skinning every
    // vertex for a bounding sphere. The model origin is between the feet.
    obj.boundingSphere=new T.Sphere(new V(0,height*.52,0),height*.91)
    obj.castShadow=obj.receiveShadow=true
    model.add(obj)
    return obj
  }
  const top=['tee','knit','jacket','blazer','shirt','tank','jersey','polo','hoodie','stripe','cable','dressShirt','tunic','lace','nordic','offShoulder'][fitted(a,'top')]
  const bottom=['jeans','cargo','slacks','shorts','straight','chains','worn','wool','slim'][fitted(a,'bottom')]
  function dress(material){
    // Only retain skin that is visible outside the chosen garments. A suit's
    // deletion mask covers both halves, so split it at the waistband.
    const hide=new Uint8Array(p.length/3)
    function cover(name,where){
      const mask=parts[name].hidden
      for(let i=0;i<mask.length;i+=2)for(let j=mask[i];j<=mask[i+1];j++)if(where(base.xyz[j*3+1],Math.abs(base.xyz[j*3])))hide[j]=1
    }
    cover(a.pieces?.top==='jacket'?'jacket':a.pieces?.top==='shirt'?'tee':top==='knit'?'shirt':top,y=>y>.5)
    if(!a.pieces?.top&&top==='tunic')cover('shirt',(y,x)=>y>.5&&(x>.68||y<3.7))
    cover(bottom==='cargo'?'jeans':bottom,y=>y<=.5)
    cover(shoe,()=>true)
    const skin=new Float32Array(base.refs.length*3),tri=new Uint16Array(base.tri.length)
    let used=0
    base.refs.forEach((id,i)=>{
      const y=base.xyz[id*3+1]
      if(y<1.9&&y>(bottom==='shorts'?-.25:-6.6)&&Math.abs(base.xyz[3*id])<3)hide[id]=1
      if(a.pieces?.shoes&&(p[3*id+1]-ground)*scale<rest.foot_l.y+.011)hide[id]=1
      skin[i*3]=p[id*3];skin[i*3+1]=p[id*3+1];skin[i*3+2]=p[id*3+2]
    })
    for(let i=0;i<base.tri.length;i+=3){
      const x=base.tri[i],y=base.tri[i+1],z=base.tri[i+2]
      if(!(hide[base.refs[x]]&&hide[base.refs[y]]&&hide[base.refs[z]])){tri[used++]=x;tri[used++]=y;tri[used++]=z}
    }
    mesh('skin',skin,material('skin',sex),tri.subarray(0,used))
    for(const [part,area] of [[top,'top'],[bottom,'bottom'],[shoe,'shoes'],['eye','eyes'],['brow'+a.brows,'brows'],['fineLashes','lashes']]){
      if(a.pieces?.[area])continue
      const points=area==='shoes'?shoes:fit(part)
      if(part==='stripe'){
        // Extend the cropped hem to overlap all waistbands without
        // stretching the sleeves on the sides.
        for(let i=0;i<points.length;i+=3){
          const waist=(rest.pelvis.y+.212)/scale+ground
          const f=(1-T.MathUtils.smoothstep(Math.abs(points[i])*scale,.16,.218))*
            (1-T.MathUtils.smoothstep(points[i+1],waist,waist+.14/scale))
          points[i]*=1+.23*f
          points[i+1]-=.185*f/scale
          points[i+2]*=1+.29*f
        }
      }
      mesh(part,points,material(area,parts[part].name,parts[part].normal))
    }
    const beards={6:['boxed'],7:['longBeard','walrus'],8:['walrus'],11:['pointed','walrus']}
    for(const name of beards[a.beard]||[])mesh(name,fit(name),material('beard',name,parts[name].normal))
    const cut=[17,15,16,14][a.cut-20]??a.cut
    if(cut!==7&&cut!==18){
      const covered=a.hat&&a.hat!==10
      const hair='hair'+(covered&&[0,1,2,8,9,10,16,17,19].includes(cut)?1:cut===17?0:cut===19?9:cut)
      const positions=fit(hair)
      if([10,11,16].includes(cut))smoothLocks(positions,parts[hair].tri)
      if(covered)for(let i=1;i<positions.length;i+=3)positions[i]=Math.min(positions[i],p[881*3+1]-.03)
      const strands=mesh(hair,positions,material('hair',hair))
      strandWind(strands,eyePosition.y)
      if([3,5,6,10,11,12,15,16].includes(cut)){
        // Let the lengths fall over the garment instead of following the
        // bare back. Ease the offset in below the nape to keep the roots fixed.
        const hairline=rest.neck_01.y+.062
        const jacket=a.pieces?.top==='jacket'
        const clearance=jacket?.063:['jacket','knit','blazer','cable','hoodie','nordic'].includes(top)?.037:.017
        for(let i=0;i<positions.length;i+=3){
          const fall=T.MathUtils.smoothstep(hairline-positions[i+1],0,.143)
          const back=1-T.MathUtils.smoothstep(positions[i+2],-.046,.009)
          const shoulders=jacket?.029*T.MathUtils.smoothstep(positions[i+1],hairline-.40,hairline-.23):0
          positions[i+2]-=fall*back*(clearance+shoulders)
        }
        strands.geometry.computeVertexNormals()
      }
    }
  }
  return {model,skeleton,bones,rest,eye:eyePosition,height,dress,blink}
}
