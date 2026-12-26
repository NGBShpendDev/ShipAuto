import { bounds, trees } from './layout.js';

export const footprint = { min: [-76, -70], max: [76, 70], plannedShare: .35 };
export const entries = {
  south: [0, 0, 35], north: [0, 0, -35],
  west: [-43, 0, -11], east: [43, 0, -11],
  kurrizi: [0, 0, 18], garage: [-38.17, 0, 33], garageEast: [-31.83, 0, 33]
};
// Lane center lines, right-hand traffic. Closed by repeating the starting point.
export const routes = [1,-1].map(side => {
  const x = 49 + 2.4*side, z = 43 + 2.4*side;
  const path = [];
  for (let i=0; i<4; i++) {
    for (let j=0; j<=6; j++) {
      const a = (i + j/6)*Math.PI/2;
      path.push([(i===0||i===3?1:-1)*(x-6)+6*Math.cos(a),0,
                 (i<2?1:-1)*(z-6)+6*Math.sin(a)]);
    }
  }
  path.push(path[0]);
  return side===-1 ? path : path.reverse();
});
export const collisions = bounds.map(([kind,x,y,z,X,Y,Z]) =>
  ({kind,min:[x,y,z],max:[X,Y,Z]}));

/** Test a vertical cylinder against local static solids, including the preview edge. */
export function canStand(x,z,r=.32,height=1.8,feet=0) {
  if (Math.abs(x)+r>76 || Math.abs(z)+r>70) return false;
  for (const {min,max} of collisions) {
    if (feet>=max[1] || feet+height<=min[1]) continue;
    const dx=Math.max(0,min[0]-x,x-max[0]), dz=Math.max(0,min[2]-z,z-max[2]);
    if (dx*dx+dz*dz < r*r) return false;
  }
  return true;
}

/** Returns immediately. Await district.ready before spawning or traversing meshes. */
export function createDistrict(THREE) {
  const root = new THREE.Group();
  root.name='Prishtina';
  root.userData={footprint, entries, collisions, routes};
  let disposed=false;
  function release(group) {
    const resources = new Set();
    group.traverse(obj=>{
      if (!obj.isMesh) return;
      resources.add(obj.geometry);
      resources.add(obj.material);
      if (obj.isInstancedMesh) resources.add(obj);
      for(const field of Object.values(obj.material)) if(field?.isTexture) resources.add(field);
    });
    for(const item of resources) { item.dispose(); item.image?.close?.(); }
    group.clear();
  }
  root.dispose=()=>{disposed=true;release(root);};
  root.ready=(async()=>{
    const { GLTFLoader }=await import('./vendor/loaders/GLTFLoader.js');
    const {MeshoptDecoder}=await import('./vendor/meshopt_decoder.module.js');
    const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const assets=await Promise.allSettled([
      loader.loadAsync(new URL('./assets/block.glb',import.meta.url).href),
      loader.loadAsync(new URL('./assets/linden.glb',import.meta.url).href)
    ]);
    const error=assets.find(a=>a.status==='rejected');
    if(disposed || error){
      for(const a of assets) if(a.value) release(a.value.scene);
      if(error) throw error.reason;
      return root;
    }
    const [block,tree]=assets.map(a=>a.value.scene);
    root.add(block,contactShadows(THREE));
    tree.updateMatrixWorld();
    tree.traverse(obj=>{
      if(!obj.isMesh) return;
      const mesh=new THREE.InstancedMesh(obj.geometry,obj.material,trees.length);
      mesh.name='Lindens · '+obj.material.name;
      const dummy=new THREE.Object3D();
      trees.forEach(([x,z,s,t],i)=>{
        dummy.position.set(x,0,z); dummy.rotation.y=t; dummy.scale.setScalar(s);
        dummy.updateMatrix();
        mesh.setMatrixAt(i,dummy.matrix.multiply(obj.matrixWorld));
      });
      root.add(mesh);
    });
    root.traverse(obj=>{
      if(!obj.isMesh) return;
      const m=obj.material;
      if(m.name==='Linden') {
        m.transparent=false;
        m.alphaTest=.42;
        m.depthWrite=true;
      }
      obj.castShadow=!obj.name.startsWith('Boulevard') && obj.name!=='Pavement AO';
      obj.receiveShadow=true;
      if(m.map) m.map.anisotropy=4;
    });
    return root;
  })();
  return root;
}

// Low-frequency occlusion where objects meet the pavement. One local mask,
// independent of the host renderer's shadow resolution or lighting rig.
function contactShadows(T) {
  const scale=8, w=152*scale, h=140*scale, data=new Uint8Array(w*h*4);
  for (const {kind,min,max} of collisions) {
    if(min[1]>.1) continue;
    const range=kind==='lamp'||kind==='bollard' ? .45:kind==='tree'?1.4:kind==='shop'?2.9:1.2;
    const strength=['café','tree','bench'].includes(kind) ? .31:.63;
    const i0=Math.max(0,Math.floor((min[0]+76-range)*scale));
    const j0=Math.max(0,Math.floor((min[2]+70-range)*scale));
    const i1=Math.min(w,(max[0]+76+range)*scale);
    const j1=Math.min(h,(max[2]+70+range)*scale);
    for(let j=j0;j<j1;j++) for(let i=i0;i<i1;i++){
      const x=(i+.5)/scale-76, z=(j+.5)/scale-70;
      const dx=Math.max(0,min[0]-x,x-max[0]),dz=Math.max(0,min[2]-z,z-max[2]);
      const a=strength*Math.max(0,1-Math.sqrt(dx*dx+dz*dz)/range)**2;
      const ix=((h-1-j)*w+i)*4+3;
      data[ix]=Math.max(data[ix],255*a);
    }
  }
  const texture=new T.DataTexture(data,w,h,T.RGBAFormat);
  texture.magFilter=texture.minFilter=T.LinearFilter;
  texture.needsUpdate=true;
  const material=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,
    toneMapped:false,fog:false});
  const mesh=new T.Mesh(new T.PlaneGeometry(152,140),material);
  mesh.name='Pavement AO'; mesh.rotation.x=-Math.PI/2;
  mesh.position.y=.021;
  return mesh;
}
