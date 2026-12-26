import * as T from 'three'
import {terrain} from '../../districts/gjlian/east.js'

// Mask the actual paving and building footprints. A 0.5 m cell is smaller
// than a tuft. Use triangle edges so bends and irregular shoulders stay clear.
export function plantingMask(valley){
 const w=880,h=800,occupied=new Uint8Array(w*h)
 function mark(ax,az,bx,bz,cx,cz){
  const x0=Math.max(0,Math.floor((Math.min(ax,bx,cx)-260)*2)),x1=Math.min(w,Math.ceil((Math.max(ax,bx,cx)-260)*2))
  const z0=Math.max(0,Math.floor((Math.min(az,bz,cz)+200)*2)),z1=Math.min(h,Math.ceil((Math.max(az,bz,cz)+200)*2))
  for(let j=z0;j<z1;j++)for(let i=x0;i<x1;i++){
   const x=260.25+i*.5,z=-199.75+j*.5
   const a=(x-ax)*(bz-az)-(z-az)*(bx-ax)
   const b=(x-bx)*(cz-bz)-(z-bz)*(cx-bx)
   const c=(x-cx)*(az-cz)-(z-cz)*(ax-cx)
   if(Math.min(a,b,c)>=0||Math.max(a,b,c)<=0)occupied[j*w+i]=1
  }
 }
 valley.traverse(o=>{
  if(!o.isMesh||o.isInstancedMesh)return
  const building=o.parent.userData.plot!==undefined
  if(!building&&!['dust','road','court','water'].includes(o.material.name))return
  const {index,attributes:{position:p}}=o.geometry
  for(let i=0;i<index.count;i+=3){
   const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
   if(building&&Math.max(p.getY(a),p.getY(b),p.getY(c))>0)continue
   mark(p.getX(a),p.getZ(a),p.getX(b),p.getZ(b),p.getX(c),p.getZ(c))
  }
 })
 return (x,z)=>{
  const a=(x-260)*2|0,b=(z+200)*2|0
  if(a<2||a>=w-2||b<2||b>=h-2)return false
  const k=b*w+a
  return !(occupied[k]||occupied[k-1]||occupied[k+1]||occupied[k-w]||occupied[k+w])
 }
}

function patchGeometry(bloom){
 const xyz=[],rgb=[],ix=[]
 let seed=2762
 const rnd=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296)
 function vertex(x,y,z,r,g,b){xyz.push(x,y,z);rgb.push(r,g,b)}
 const {cos,sin,PI}=Math
 for(let i=0;i<(bloom?4:23);i++){
  const x=rnd()-.5,z=rnd()-.5,ang=rnd()*2*PI
  const hw=bloom?.004:.006+.011*rnd(),u=cos(ang)*hw,v=sin(ang)*hw
  const h=bloom?.26+.34*rnd():.12+.25*rnd(),s=bloom?6:8
  const l=xyz.length/3
  for(let k=0;k<=2;k++){
   const t=k*.5,bend=t*t*s,w=k===0?1:k===1?.71:bloom?.48:0
   for(const sign of [-1,1])vertex(x+sign*u*w+v*bend,h*t,z+sign*v*w-u*bend,
    .085+.48*t,.134+.5*t,.042+.124*t)
  }
  ix.push(l,l+1,l+2,l+1,l+3,l+2,l+2,l+3,l+4)
  if(!bloom)continue
  ix.push(l+3,l+5,l+4)
  const a=x+s*v,b=z-s*u,petals=i%2?5:7
  for(let j=0;j<petals;j++){
   const q=2*PI*j/petals,k=xyz.length/3
   vertex(a,h,b,.92,.52,.042)
   for(const r of [q-.49,q+.49])vertex(a+.038*cos(r),h+.011+.013*sin(r),b+.038*sin(r),
     1,i%2?.76:.057,i%2?.53:.023)
   ix.push(k,k+1,k+2)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setIndex(ix);g.computeVertexNormals()
 return g
}

export function understory(parent,valley,u,low){
 const free=plantingMask(valley)
 const size=low?16:27,count=(size*2+1)**2
 const m=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
 m.onBeforeCompile=s=>{
  s.uniforms.seconds=u.streetTime
  s.uniforms.rainfall=u.streetWet
  s.vertexShader='uniform float seconds,rainfall;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vec2 root=instanceMatrix[3].xz;
   float sway=sin(root.x*.78+root.y*.58+seconds*1.81+.61*position.x);
   float t=length(cameraPosition.xz-root);
   float fade=1.-smoothstep(${size-10}.,${size-3}.,t);
   transformed.y*=fade;
   transformed.x+=transformed.y*transformed.y*(.31+.27*rainfall)*sway;
  `)
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`
   #include <normal_fragment_begin>
   normal=normalize(.36*normal+mat3(viewMatrix)*vec3(0.,1.,0.));
  `)
 }
 const grass=new T.InstancedMesh(patchGeometry(false),m,count)
 const flowers=new T.InstancedMesh(patchGeometry(true),m,count)
 for(const mesh of [grass,flowers]){
  mesh.frustumCulled=false;mesh.receiveShadow=true
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);parent.add(mesh)
 }
 grass.name='Meadow · bent fescue'
 flowers.name='Meadow · poppies and chamomile'
 const heights=new Float32Array(111*101)
 for(let z=0;z<=100;z++)for(let x=0;x<=110;x++)heights[z*111+x]=terrain(260+x*4,-200+z*4)
 const M=new T.Matrix4(),tint=new T.Color()
 // A stable hash per square metre keeps the plants fixed to the ground
 // while the player moves. Shear each patch onto the triangle it grows on.
 return p=>{
  let n=0,k=0
  const X=Math.floor(p.x),Z=Math.floor(p.z)
  for(let i=Math.max(X-size,260);i<=Math.min(X+size,699);i++)for(let j=Z-size;j<=Z+size;j++){
   if((i-X)**2+(j-Z)**2>size*size)continue
   const mix=Math.imul(i,0x1f123bb5)^Math.imul(j,0x5f356495)
   const seed=Math.imul(mix^(mix>>>13),0x2c1b3c6d)>>>0
   const x=i+(seed&255)/256,z=j+((seed>>>8)&255)/256
   if(!free(x,z))continue
   const u=(x-260)*.25,v=(z+200)*.25,f=u%1,g=v%1,id=(u|0)+111*(v|0)
   const flip=f+g>1
   const a=heights[id+1],b=heights[id+111],c=heights[id+(flip?112:0)]
   const y=flip?c*(f+g-1)+a*(1-g)+b*(1-f):c*(1-f-g)+a*f+b*g
   const dx=(flip?c-b:a-c)*.25,dz=(flip?c-a:b-c)*.25
   const hue=(seed>>>16)/65536,patch=.5+.25*Math.sin(.66*x-.14*z)+.25*Math.cos(.71*z+.3*x)
   const h=.28+.49*patch+hue*.42
   const turn=hue*6.283,cs=Math.cos(turn)*1.27,sn=Math.sin(turn)*1.27
   M.set(cs,0,sn,x, dx*cs-dz*sn,h,dx*sn+dz*cs,y-.014, -sn,0,cs,z, 0,0,0,1)
   grass.setMatrixAt(n,M)
   grass.setColorAt(n++,tint.setHSL(.155+.092*patch,.39+.16*hue,.263+.126*hue))
   if(patch>.61&&hue>.68&&Math.abs(dx)+Math.abs(dz)<.53)flowers.setMatrixAt(k++,M)
  }
  grass.count=n;flowers.count=k
  grass.instanceMatrix.needsUpdate=flowers.instanceMatrix.needsUpdate=true
  if(grass.instanceColor)grass.instanceColor.needsUpdate=true
 }
}
