import {Mesh,BufferGeometry,Vector3,Bone,MathUtils,Skeleton,SkinnedMesh,BufferAttribute} from 'three'
const {smoothstep}=MathUtils

// Identify the two boots below the crotch seam, then the sleeves below the
// armpits. The scan has crossed legs and UV splits, so a left/right plane
// alone would bind parts of the same boot to opposite ankles.
function seamIds(geometry){
  const p=geometry.attributes.position,tri=geometry.index.array
  const weld=new Map(),id=new Int32Array(p.count)
  for(let i=0;i<p.count;i++){
    // The scan spans less than one metre on X and Z. Pack its 10 µm
    // grid into an exact integer (17 bits each for X and Z, 18 for Y).
    const key=(Math.round(p.getY(i)*1e5)*131072+Math.round(p.getX(i)*1e5))*131072+Math.round(p.getZ(i)*1e5)
    if(!weld.has(key))weld.set(key,i)
    id[i]=weld.get(key)
  }
  return id
}

function regions(geometry,cut,welded){
  const p=geometry.attributes.position,tri=geometry.index.array,id=welded.slice()
  function find(i){
    while(id[i]!==i){id[i]=id[id[i]];i=id[i]}
    return i
  }
  for(let i=0;i<tri.length;i+=3)for(let k=0;k<3;k++){
    const a=tri[i+k],b=tri[i+(k+1)%3]
    if(p.getY(a)<cut&&p.getY(b)<cut)id[find(a)]=find(b)
  }
  const metrics=new Map()
  for(let i=0;i<p.count;i++){
    const key=id[i]=find(i)
    let part=metrics.get(key)
    if(!part)metrics.set(key,part={min:Infinity,x:0,count:0})
    part.min=Math.min(part.min,p.getY(i))
    part.count++
    part.x+=p.getX(i)
  }
  return i=>metrics.get(id[i])
}

// Diffuse the shoulder weights across connected triangles, including
// duplicate vertices along UV seams. Keep nearby jacket surfaces separate.
function soften(g,ids,weights,welded){
  const p=g.attributes.position,tri=g.index.array,seams=new Map(),vertices=[]
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)
    if(y<1.06||y>1.39)continue
    const key=welded[i]
    if(!seams.has(key))seams.set(key,{ids:[i],adjacent:new Set()})
    else seams.get(key).ids.push(i)
    vertices[i]=seams.get(key)
  }
  for(let i=0;i<tri.length;i+=3)for(let k=0;k<3;k++){
    const a=vertices[tri[i+k]],b=vertices[tri[i+(k+1)%3]]
    if(a&&b){a.adjacent.add(b);b.adjacent.add(a)}
  }
  // Eight neighbouring triangles usually touch the same few bones. Reuse
  // the scratch space for all six diffusion passes, keeping tie order stable.
  const totals=new Float64Array(24),touched=new Uint8Array(24)
  let n=0
  function include(index,w){
    for(let j=4*index;j<4*index+4;j++){
      if(!weights[j])continue
      const id=ids[j]
      if(!totals[id])touched[n++]=id
      totals[id]+=w*weights[j]
    }
  }
  const nextIds=new Uint16Array(ids.length),nextWeights=new Float32Array(weights.length)
  for(let pass=0;pass<6;pass++){
    for(const node of seams.values()){
      const i=node.ids[0]
      include(i,node.adjacent.size||1)
      for(const other of node.adjacent)include(other.ids[0],1)
      for(let j=1;j<n;j++){
        const id=touched[j]
        let k=j
        while(k&&totals[touched[k-1]]<totals[id]){
          touched[k]=touched[k-1];k--
        }
        touched[k]=id
      }
      let total=0
      for(let k=0;k<Math.min(n,4);k++)total+=totals[touched[k]]
      for(let k=0;k<4;k++){
        nextIds[4*i+k]=k<n?touched[k]:0
        nextWeights[4*i+k]=k<n?totals[touched[k]]/total:0
      }
      while(n)totals[touched[--n]]=0
    }
    for(const {ids:list} of seams.values()){
      const start=4*list[0]
      for(const i of list)for(let k=0;k<4;k++){
        ids[4*i+k]=nextIds[start+k]
        weights[4*i+k]=nextWeights[start+k]
      }
    }
  }
}

export function rigHava(root){
  const mesh=root.getObjectByName('Hava2'),g=mesh.geometry,p=g.attributes.position
  const bones=[],indices=new Map()
  function joint(name,parent,x,y,z){
    const b=new Bone()
    b.name=name
    b.position.set(x,y,z)
    if(parent!==root)parent.worldToLocal(b.position)
    parent.add(b)
    indices.set(b,bones.length)
    bones.push(b)
    return b
  }
  const hips=joint('Hips',root,0,.9,.043)
  const spine=joint('Spine',hips,0,.96,.04),mid=joint('Spine1',spine,0,1.1,.04)
  const chest=joint('Spine2',mid,0,1.21,.04),neck=joint('Neck',chest,0,1.39,.05)
  const head=joint('Head',neck,0,1.46,.06)
  function limb(side,points){
    function chain(parent,names,start){
      return names.map((name,i)=>parent=joint(side+name,parent,...points[start+i]))
    }
    const [collar,arm,fore,palm]=chain(chest,['Shoulder','Arm','ForeArm','Hand'],0)
    const [thigh,shin,foot]=chain(hips,['UpLeg','Leg','Foot','ToeBase'],4)
    return {collar,arm,fore,palm,thigh,shin,foot}
  }
  const left=limb('Left',[
    [.07,1.34,.05],[.147,1.311,.072],[.168,1.068,.066],[.167,.835,.135],
    [.071,.868,.095],[.078,.504,.12],[.146,.179,-.136],[.169,.035,-.064]
  ])
  const right=limb('Right',[
    [-.07,1.34,.04],[-.153,1.305,-.012],[-.17,1.121,-.163],[-.172,1.004,.054],
    [-.102,.868,.016],[-.044,.473,.01],[-.01,.098,-.013],[-.058,.033,.112]
  ])
  joint('LeftKnuckle',left.palm,.16,.759,.15)
  joint('RightKnuckle',right.palm,-.172,.97,.124)
  const welded=seamIds(g),leg=regions(g,.80,welded),sleeve=regions(g,1.19,welded)
  const ids=new Uint16Array(p.count*4),weights=new Float32Array(ids.length)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=Math.abs(x)
    let j=i*4
    function add(b,w){
      if(w>0){ids[j]=indices.get(b);weights[j++]=w}
    }
    const part=sleeve(i)
    if(part.count>100&&part.min>.7&&y<1.19){
      const l=part.x>0,a=l?left:right
      // The right forearm folds forward into the pocket.
      const elbow=l?smoothstep(y,1.015,1.126):smoothstep(y,1.048,1.17)
      const wrist=l?1-smoothstep(y,.8,.87):smoothstep(z,.018,.079)
      add(a.arm,elbow);add(a.fore,(1-elbow)*(1-wrist));add(a.palm,(1-elbow)*wrist)
    }else if(y<.86){
      const part=leg(i),l=part.count>100?part.x>0:x>0,a=l?left:right
      const waist=smoothstep(y,.665,.86),knee=smoothstep(y,l?.433:.397,l?.577:.546)
      const boot=1-smoothstep(y,l?.133:.063,l?.235:.155)
      add(hips,waist);add(a.thigh,knee*(1-waist));add(a.shin,(1-knee)*(1-boot));add(a.foot,boot)
    }else if(y<1.38){
      const a=x>0?left:right
      const rear=x<0?smoothstep(-z,.07,.125):0
      const arm=Math.max(rear,smoothstep(r,.103,.149))*smoothstep(y,1.16,1.19)*(1-smoothstep(y,1.317,1.38))
      const collar=smoothstep(y,1.27,1.36)
      add(a.arm,arm*(1-collar));add(a.collar,arm*collar)
      const lower=smoothstep(y,.88,1.05),upper=smoothstep(y,1.05,1.23)
      add(hips,(1-arm)*(1-lower));add(spine,(1-arm)*(lower-upper));add(chest,(1-arm)*upper)
    }else{
      const throat=smoothstep(y,1.38,1.46),face=smoothstep(y,1.46,1.51)
      add(chest,1-throat);add(neck,throat-face);add(head,face)
    }
  }
  // The right hand is hidden inside the jacket in the scan. Mirror the
  // visible hand in its wrist frame as the arm leaves the pocket.
  const palmGeometry=new BufferGeometry(),triangles=[],tri=g.index.array
  const palm=i=>p.getY(i)<.861&&p.getX(i)>.105&&sleeve(i).min>.7
  for(let i=0;i<tri.length;i+=3){
    if(palm(tri[i])&&palm(tri[i+1])&&palm(tri[i+2]))triangles.push(tri[i],tri[i+1],tri[i+2])
  }
  for(const key of ['position','normal','uv']){
    const attr=g.getAttribute(key)
    const size=attr.itemSize,values=new Float32Array(triangles.length*size)
    for(let j=0;j<triangles.length;j++)for(let k=0;k<size;k++)values[j*size+k]=attr.getComponent(triangles[j],k)
    palmGeometry.setAttribute(key,new BufferAttribute(values,size))
  }
  palmGeometry.translate(-.167,-.835,-.135)
  const hand=new Mesh(palmGeometry,mesh.material)
  hand.name='Pocket hand'
  hand.scale.x=-1
  hand.quaternion.setFromUnitVectors(new Vector3(.007,-.076,.015).normalize(),new Vector3(0,-.034,.07).normalize())
  hand.visible=false
  right.palm.add(hand)
  soften(g,ids,weights,welded)
  g.setAttribute('skinIndex',new BufferAttribute(ids,4))
  g.setAttribute('skinWeight',new BufferAttribute(weights,4))
  const skin=new SkinnedMesh(g,mesh.material)
  skin.name=mesh.name
  skin.castShadow=skin.receiveShadow=true
  skin.frustumCulled=false
  mesh.removeFromParent()
  root.add(skin)
  root.updateMatrixWorld(true)
  skin.bind(new Skeleton(bones))
}
