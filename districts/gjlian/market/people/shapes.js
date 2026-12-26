import * as T from '../../vendor/three.module.min.js'
import {mergeGeometries} from '../../vendor/utils/BufferGeometryUtils.js'

// Static pieces are authored in the joint's rest frame, then batched by finish.
export function joint(parent,x=0,y=0,z=0){
  const g=new T.Group()
  parent.add(g)
  g.position.set(x,y,z)
  return g
}
function piece(parent,color,geometry,x,y,z){
  const m=new T.Mesh(geometry,null)
  m.userData.tint=new T.Color(color)
  m.position.set(x,y,z)
  parent.add(m)
  return m
}
export function oval(parent,color,x,y,z,w,h,d){
  const m=piece(parent,color,new T.SphereGeometry(1,20,14),x,y,z); m.scale.set(w,h,d); return m
}
export function box(parent,color,x,y,z,w,h,d){
  return piece(parent,color,new T.BoxGeometry(w,h,d),x,y,z)
}
// Cross sections from bottom to top: height, half width, depth radius, forward offset.
export function form(parent,color,rows,x=0,y=0,z=0,count=24){
  const vertices=[],indices=[]
  for(const [j,[h,w,d,dz=0,dx=0]] of rows.entries()){
    for(let i=0;i<count;i++){
      const t=i*Math.PI*2/count,a=j*count+i,b=j*count+(i+1)%count
      vertices.push(dx+w*Math.sin(t),h,dz+d*Math.cos(t))
      if(j)indices.push(a-count,b-count,a,b-count,b,a)
    }
  }
  // Duplicate the end rings so cap normals don't pull the side walls flat.
  const bottom=vertices.length/3,top=bottom+count
  vertices.push(...vertices.slice(0,3*count),...vertices.slice(-3*count))
  for(let i=1;i<count-1;i++)indices.push(bottom,bottom+i+1,bottom+i,top,top+i,top+i+1)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return piece(parent,color,geo,x,y,z)
}
export function line(parent,color,points,r,closed=false){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),closed)
  return piece(parent,color,new T.TubeGeometry(curve,Math.max(6,points.length*3),r,7,closed),0,0,0)
}
export function ring(parent,color,x,y,z,w,h,r){
  return line(parent,color,Array.from({length:20},(_,i)=>{
    const t=i*Math.PI/10
    return [x+w*Math.sin(t),y+h*Math.cos(t),z]
  }),r,true)
}
export function finish(group){
  const geos=[]
  group.updateWorldMatrix(true,true)
  const inv=group.matrixWorld.clone().invert()
  group.traverse(mesh=>{
    if(!mesh.isMesh)return
    const g=mesh.geometry,c=mesh.userData.tint
    g.deleteAttribute('uv')
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,mesh.matrixWorld))
    const rgb=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i)
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    geos.push(g)
  })
  group.clear()
  if(geos.length){
    const mesh=new T.Mesh(mergeGeometries(geos),new T.MeshStandardMaterial({vertexColors:true,roughness:.73}))
    mesh.castShadow=mesh.receiveShadow=true
    group.add(mesh)
    geos.forEach(g=>g.dispose())
  }
  return group
}
