import * as T from 'three'

// Use the actual planter footprints. No additional obstacles in the streets.
export function gardens(root,flower,u,low){
 // Gjlian already has plants modelled in its circular stone beds.
 if(root.name!=='Prishtina')return
 const beds=root.userData.collisions.filter(b=>b.kind.toLowerCase()==='planter')
 if(!beds.length)return
 const count=low?8:14
 const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.78})
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,u)
  s.vertexShader='uniform float streetTime,streetWet;varying float heightAboveSoil;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    heightAboveSoil=max(.0,position.y);
    float phase=dot(instanceMatrix[3].xz,vec2(.32,.74));
    transformed.x+=heightAboveSoil*heightAboveSoil*(.034+.063*streetWet)*sin(phase+streetTime*2.);
  `)
  s.fragmentShader='uniform float lampLevel; varying float heightAboveSoil;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    float leafTip=smoothstep(.015,.26,heightAboveSoil);
    outgoingLight*=.49+.69*leafTip;
    outgoingLight+=diffuseColor.rgb*vec3(1.,.68,.29)*lampLevel*(1.23-.85*leafTip);
    #include <opaque_fragment>
  `)
 }
 const plants=new T.InstancedMesh(flower,m,beds.length*count)
 const bronze=new T.MeshStandardMaterial({color:0xbc8950,metalness:.74,roughness:.29})
 const milk=new T.MeshStandardMaterial({color:0xf6e2b1,emissive:0xffac4b})
 const shape=new T.BoxGeometry()
 const bezel=new T.InstancedMesh(shape,bronze,beds.length*2)
 const line=new T.InstancedMesh(shape,milk,beds.length)
 plants.name='Terrace · summer planting'
 bezel.name='Terrace · bronze edging'
 line.name='Terrace · recessed light'
 const a=new T.Object3D()
 function place(batch,i,x,y,z,w,h,d,angle=0){
  a.position.set(x,y,z);a.scale.set(w,h,d);a.rotation.y=angle
  a.updateMatrix();batch.setMatrixAt(i,a.matrix)
 }
 beds.forEach(({min,max},i)=>{
  const x=(min[0]+max[0])/2,z=(min[2]+max[2])/2,w=max[0]-min[0],d=max[2]-min[2],y=max[1]
  place(bezel,i*2,x,y-.027,z,w+.096,.066,d+.096)
  place(bezel,i*2+1,x,y-.112,z,w+.052,.023,d+.052)
  place(line,i,x,y-.082,z,w+.046,.04,d+.046)
  for(let j=0;j<count;j++){
   const angle=j*2*Math.PI/count+i*.51
   const dx=Math.cos(angle),dz=Math.sin(angle)
   const r=(.398+.027*Math.sin(13*i+j*5.7))/Math.max(Math.abs(dx),Math.abs(dz))
   const size=.93+.25*Math.cos(j*2+i)
   place(plants,i*count+j,x+w*r*dx,y,z+d*r*dz,1.06,size,1.06,angle*5.3)
   plants.setColorAt(i*count+j,new T.Color().setRGB(1+.34*Math.cos(j+i),1+.18*Math.sin(3*j),.8+.28*Math.cos(j*2)))
  }
 })
 plants.receiveShadow=bezel.receiveShadow=true
 root.add(plants,bezel,line)
 return level=>{milk.emissiveIntensity=.13+level*2.28}
}
