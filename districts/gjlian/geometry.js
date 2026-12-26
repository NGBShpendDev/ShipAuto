// Local coordinates are right-handed. Facades look down +Z. Distances are metres.
const finishes = {
  paint: [0.76], canvas:[.9], steel: [.38,.52], glass: [.2,.28], water:[.18,.22],
  road:[.91,0,6], stone:[.85,0,3.5], court:[.84,0,3.5], brick:[.82,0,3],
  stucco:[.9,0,4], tile:[.78,0,3.2], oak:[.77,0,2], grass:[.97,0,9],
  dust:[.95,0,7], bark:[.98,0,2], type:[.62,0,1]
}
// Terrain quads do not share corners. Average their normals where they meet,
// otherwise every four-metre face catches the low sun as a separate plate.
export function roll(geo){
  const {position:p,normal:n}=geo.attributes,joined=new Map(),keys=[]
  for(let i=0;i<p.count;i++){
    const key=keys[i]=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*100)).join()
    const sum=joined.get(key)??joined.set(key,[0,0,0]).get(key)
    sum[0]+=n.getX(i);sum[1]+=n.getY(i);sum[2]+=n.getZ(i)
  }
  for(let i=0;i<p.count;i++){
    const [x,y,z]=joined.get(keys[i]),l=Math.hypot(x,y,z)
    if(l>.01)n.setXYZ(i,x/l,y/l,z/l)
  }
}
export function workshop(T,root) {
  const mats={}, tasks=[], colors={}, copies=new Map()
  let batch, origin=[0,0,0], co=1, si=0, seed=27183
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const pick=a=>a[Math.floor(rand()*a.length)]
  function material(k) {
    if(mats[k]) return mats[k]
    const [roughness,metalness=0,scale]=finishes[k]
    const m=mats[k]=new T.MeshStandardMaterial({name:k,roughness,metalness,vertexColors:true})
    if(scale && typeof document!=='undefined'){
      function load(slot,file) {
        const url=new URL('./assets/maps/'+file,import.meta.url)
        tasks.push(new T.TextureLoader().loadAsync(url.href).then(tex=>{
          tex.name=file
          if(k!=='type') tex.wrapS=tex.wrapT=T.RepeatWrapping
          tex.anisotropy=4
          if(slot==='map')tex.colorSpace=T.SRGBColorSpace
          m[slot]=tex
          m.needsUpdate=true
        }))
      }
      load('map',k+(k==='type'?'.png':'.jpg'))
      if(!['bark','type'].includes(k)){
        load('normalMap',k+'N.jpg')
        m.normalScale.setScalar(k==='court'?.5:.72)
      }
    }
    return m
  }
  function point(x,y,z) {
    return [origin[0]+co*x+si*z,origin[1]+y,origin[2]+co*z-si*x]
  }
  function at(x,y,z,angle,fn){
    const prev=[origin,co,si]
    origin=point(x,y,z)
    const c=Math.cos(angle),s=Math.sin(angle)
    ;[co,si]=[co*c-si*s,si*c+co*s]
    fn()
    ;[origin,co,si]=prev
  }
  function begin(name){
    batch={name,parts:{}}
    return batch
  }
  const diff=(a,b)=>a.map((v,i)=>v-b[i])
  const dist=(a,b)=>Math.hypot(...diff(a,b))
  function face(k,color,pts,uv,shades){
    const p=batch.parts[k]??={pos:[],rgb:[],uv:[],ix:[]}
    const n=p.pos.length/3
    const rgb=colors[color]??=new T.Color(color).toArray().map(v=>v*255)
    const scale=finishes[k][2]
    if(scale&&!uv){
      const w=dist(pts[0],pts[1])/scale,h=dist(pts[0],pts.at(-1))/scale
      uv=[[0,0],[w,0],[w,h],[0,h]]
    }
    pts.forEach((v,i)=>{
      p.pos.push(...point(...v))
      for(const f of rgb)p.rgb.push(Math.min(255,Math.round(f*(shades?.[i]??1))))
      if(scale)p.uv.push(...uv[i])
    })
    p.ix.push(n,n+1,n+2)
    if(pts.length===4)p.ix.push(n,n+2,n+3)
  }
  function box(x,y,z,w,h,d,col,k='paint'){
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,f=z+d/2,a=z-d/2
    const P=[l,b,f],Q=[r,b,f],R=[r,t,f],S=[l,t,f],U=[r,b,a],V=[l,b,a],W=[l,t,a],X=[r,t,a]
    for(const quad of [[P,Q,R,S],[U,V,W,X],[Q,U,X,R],[V,P,S,W],[S,R,X,W],[V,U,Q,P]])face(k,col,quad)
  }
  function deck(x,y,z,w,d,col,k='paint'){
    face(k,col,[[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]])
  }
  function panel(x,y,z,w,h,col,k='paint',uv,shades){
    face(k,col,[[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]],uv,shades)
  }
  function label(x,y,z,w,h,id){
    const u=(id%4)/4+.001,v=1-Math.floor(id/4)/8-.002
    panel(x,y,z,w,h,0xffffff,'type',[[u,v-.121],[u+.248,v-.121],[u+.248,v],[u,v]])
  }
  function drum(x,y,z,r,t,h,col,k='paint',sides=10,phase=0){
    const ring=(i,r,H)=>[x+r*Math.sin(phase+i*Math.PI*2/sides),y+H,z+r*Math.cos(phase+i*Math.PI*2/sides)]
    for(let i=0;i<sides;i++){
      const a=ring(i,r,0),b=ring(i+1,r,0),c=ring(i+1,t,h),d=ring(i,t,h)
      face(k,col,t?[a,b,c,d]:[a,b,c])
      if(t)face(k,col,[d,c,[x,y+h,z]])
    }
  }
  function beam(a,b,r,col,k='paint',sides=5){
    const dir=new T.Vector3(...diff(b,a)).normalize()
    const u=new T.Vector3(Math.abs(dir.y)>.95?1:0,Math.abs(dir.y)>.95?0:1,0).cross(dir).normalize()
    const v=new T.Vector3().crossVectors(dir,u)
    function edge(p,i){
      const t=i*2*Math.PI/sides
      return new T.Vector3(...p).addScaledVector(u,r*Math.cos(t)).addScaledVector(v,r*Math.sin(t)).toArray()
    }
    for(let i=0;i<sides;i++)face(k,col,[edge(a,i),edge(a,i+1),edge(b,i+1),edge(b,i)])
  }
  function finish(target,placements){
    const g=new T.Group()
    g.name=batch.name
    for(const [k,p] of Object.entries(batch.parts)){
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(p.pos,3))
      geo.setAttribute('color',new T.Uint8BufferAttribute(p.rgb,3,true))
      if(p.uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(p.uv,2))
      geo.setIndex(p.ix)
      geo.computeVertexNormals()
      if(k==='grass'&&!placements)roll(geo)
      const mat=material(k)
      const mesh=placements?new T.InstancedMesh(geo,mat,placements.length):new T.Mesh(geo,mat)
      if(placements)placements.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix))
      mesh.name=batch.name+' · '+k
      mesh.castShadow=!['road','grass','court','dust'].includes(k)
      mesh.receiveShadow=true
      g.add(mesh)
    }
    target.add(g)
    batch=null
    return g
  }
  function instance(target,id,x,y,z,a,s,model){
    if(!copies.has(id))copies.set(id,{target,model,poses:[]})
    const matrix=new T.Matrix4().makeRotationY(a+Math.atan2(si,co))
    matrix.scale(new T.Vector3(...(Array.isArray(s)?s:[s,s,s])))
    matrix.setPosition(...point(x,y,z))
    copies.get(id).poses.push(matrix)
  }
  function solid(kind,x,y,z,w,h,d){
    const [cx,cy,cz]=point(x,y,z)
    const rx=(Math.abs(co*w)+Math.abs(si*d))/2,rz=(Math.abs(co*d)+Math.abs(si*w))/2
    const round=v=>Math.round(v*1000)/1000
    root.userData.collisions.push({kind,min:[cx-rx,cy,cz-rz].map(round),max:[cx+rx,cy+h,cz+rz].map(round)})
  }
  function complete(){
    for(const [id,{target,model,poses}] of copies){
      begin(id)
      model()
      finish(target,poses)
    }
    return Promise.allSettled(tasks).then(results=>{
      const failed=results.find(r=>r.status==='rejected')
      if(failed)throw failed.reason
      return root
    })
  }
  return {begin,finish,face,point,box,deck,panel,label,beam,drum,at,rand,pick,solid,instance,complete}
}
