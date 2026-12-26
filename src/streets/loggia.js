import * as T from 'three'

// Local +Z faces the street. Width, soil height and depth follow the six
// hand-placed containers, including the two on the projecting gallery.
export const boxes=[
 [-7.17,4.05,-4.17,1.48],[-.88,4.05,-4.17,1.42],
 [-7.03,.68,-5.65,1.4],[-.96,.68,-5.65,1.4],
 [-8,.28,-3.25,1.42],[3.95,.28,-3.32,1.19]
]

export function foliage(u){
 const m=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.72})
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,u)
  s.vertexShader='uniform float streetTime,streetWet; varying float soilHeight;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   soilHeight=position.y;
   #ifdef BALCONY
    float dist=distance(instanceMatrix[3].xz,cameraPosition.xz);
    transformed*=1.-smoothstep(20.,29.,dist);
   #endif
   float phase=dot(instanceMatrix[3].xz,vec2(.67,.52))+position.x*5.;
   float sway=(.053+.082*streetWet)*abs(soilHeight)*sin(phase+streetTime*2.);
   transformed.x+=sway;
   transformed.z+=sway*.42+.009*soilHeight*sin(phase*4.+streetTime*8.);
  `)
  s.fragmentShader='varying float soilHeight; uniform float lampLevel;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   outgoingLight*=.56+.55*smoothstep(.015,.18,abs(soilHeight));
   outgoingLight+=diffuseColor.rgb*(vec3(.55,.28,.12)*lampLevel+.11);
   #include <opaque_fragment>`)
 }
 return m
}

// Recover the lower edge of each opening in district space. The optimizer
// may have shuffled its vertices or baked the building transform.
export function opening(mesh,parent,point,width,height,normal,seed){
 const matrix=new T.Matrix4().copy(parent.matrixWorld).invert().multiply(mesh.matrixWorld)
 const base=point.clone().applyMatrix4(matrix)
 const n=normal.clone().transformDirection(matrix)
 if(base.y<2.7||base.y>18.5||Math.abs(n.y)>.02||width<1.03)return
 return {base,turn:Math.atan2(n.x,n.z),width,height,seed}
}

export function loggias(parent,windows,model,small,u,low){
 const parts=[],plants=[],pots=[],v=new T.Object3D(),village=parent.name==='Gumnshita'
 function at(base,a){
  const c=Math.cos(a),s=Math.sin(a)
  return function part(x,y,z,w,h,d,color,batch=parts,slope=0){
   v.position.set(base.x+x*c+z*s,base.y+y,base.z+z*c-x*s)
   v.rotation.set(slope,a,0,'YXZ');v.scale.set(w,h,d);v.updateMatrix()
   batch.push([v.matrix.clone(),new T.Color(color)])
  }
 }
 function trough(part,width,floor,reach,seed,isHome){
  const metal=0x393936,lip=0xb28149
  const stain=seed>.55?0x985239:0x82523b
  part(0,floor,reach,width,.22,.28,stain)
  part(0,floor+.107,reach,width+.04,.033,.313,metal)
  part(0,floor-.087,reach,width+.016,.025,.305,lip)
  for(const side of [-1,1]){
   const x=side*width*.369
   part(x,floor,reach+.154,.04,.24,.028,metal)
   part(x,floor-.106,reach,.04,.04,.35,metal)
   if(isHome){
    part(x,floor-.188,reach-.063,.04,.038,.265,metal,parts,-.71)
    for(const y of [-.058,.061])part(x,floor+y,reach+.173,.021,.021,.016,lip)
   }
  }
  const count=isHome?3:2
  for(let i=0;i<count;i++){
   const size=1+.17*Math.sin(i*3.7+seed*83.)
   part(width*((i+.5)/count-.5),floor+.11,reach,width/count/.48,size,1,
    i===0?0xffd5b8:i===1?0xd8ffff:0xffffff,isHome?plants:pots)
  }
 }
 if(village){
  boxes.forEach(([x,y,z,w],i)=>trough(at(new T.Vector3(x,y,z),0),w,0,0,i/6,true))
 }else{
  for(const {base,turn,width:w,height:h,seed} of windows){
   const part=at(base,turn)
   const balcony=parent.name==='Prishtina'&&Math.abs(h-2.47)<.024
   const bronze=seed<.4?0x715445:0x525756
   // Projecting limestone lintels, a narrow shadow line and mullions.
   part(0,h+.105,.065,w+.24,.123,.223,0xc9b9a1)
   part(0,h+.033,.09,w+.13,.028,.145,bronze)
   if(!balcony){
    part(0,-.086,.119,w+.3,.089,.278,0xaca494)
    if(w>1.78)part(0,h*.68,.043,w,.045,.069,bronze)
   }
   if(low||base.y>13.4)continue
   if(balcony){
    if(seed<.51)trough(part,Math.min(1.62,w*.75),1.02,1.58,seed,false)
    if(seed>.65){
     // Individual fabric strips share one instance batch with the trim.
     const sail=seed>.83?0x96614b:0x496562
     for(let i=0;i<11;i++){
      const x=w*((i+.5)/11-.5)
      part(x,h-.06,.58,w/11,.032,1.25,i%2?sail:0xe2cdab,parts,.27)
      part(x,h-.284,1.178,w/11,.126,.033,i%2?sail:0xe2cdab)
     }
    }
   }else if(seed<.127&&h<2.18)trough(part,Math.min(1.34,w*.84),.012,.246,seed,false)
  }
 }
 function batch(name,g,m,items,cast){
  if(!items.length)return
  const mesh=new T.InstancedMesh(g,m,items.length)
  mesh.name=name;mesh.receiveShadow=true;mesh.castShadow=cast
  items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
  parent.add(mesh)
  return mesh
 }
 batch('Gallery · masonry and fittings',new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.65}),parts,!low)
 batch('Gallery · ivy and geraniums',model,foliage(u),plants,!low)
 if(!pots.length)return
 const leaves=foliage(u)
 leaves.defines={BALCONY:1}
 const active=batch('Gallery · balcony flowers',small,leaves,pots,false)
 // Keep one draw and a stable world-space bound. Refill the visible prefix
 // only after moving two metres. Spare radius covers the camera boom.
 active.computeBoundingSphere()
 let x=Infinity,z=Infinity
 return p=>{
  if((x-p.x)**2+(z-p.z)**2<4)return
  x=p.x;z=p.z
  let count=0
  for(const [matrix,color] of pots){
   const e=matrix.elements
   if((e[12]-x)**2+(e[14]-z)**2>40**2)continue
   active.setMatrixAt(count,matrix);active.setColorAt(count++,color)
  }
  active.count=count
  active.instanceMatrix.needsUpdate=active.instanceColor.needsUpdate=true
 }
}
