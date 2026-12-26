import * as T from 'three'
import {joint,box,oval,ring,finish} from '../characters/shapes.js'

// Fit the PA to the existing uprights. These parts are above the counter,
// inside the same footprint. Only a station with a recording needs the mesh.
export function transmitter(root){
 const mount=joint(root)
 mount.name='Radio Ura · street PA'
 const dark=0x15232a,brass=0xcc995b
 for(const s of [-1,1]){
  const x=s*1.31
  box(mount,dark,x,1.65,-.124,.065,.55,.48)
  box(mount,brass,x,1.88,.048,.314,.06,.32)
  box(mount,dark,x,1.63,.07,.336,.48,.32)
  for(const [y,r] of [[1.54,.121],[1.76,.059]]){
   ring(mount,brass,x,y,.234,r,r,.009)
   oval(mount,0x303537,x,y,.236,r*.91,r*.91,.023)
   oval(mount,dark,x,y,.255,r*.44,r*.44,.012)
  }
 }
 box(mount,dark,0,1.735,-.29,1.48,.34,.069)
 for(let i=-3;i<=3;i++)box(mount,brass,i*.2,1.612,-.252,.009,.027,.015)
 finish(mount)
 const bars=new T.InstancedMesh(new T.BoxGeometry(.045,1,.015),new T.MeshBasicMaterial({toneMapped:false}),21)
 bars.name='Radio Ura · live levels'
 bars.frustumCulled=false
 for(let i=0;i<bars.count;i++)bars.setColorAt(i,new T.Color(i>16?0xff7546:i>12?0xffce6b:0x79f5c3))
 const matrix=new T.Matrix4()
 mount.add(bars)
 let last=-1
 return function update(active,live,t){
  mount.visible=active
  if(!active)return
  const beat=live?Math.floor(t*12):0
  if(last===beat)return
  last=beat
  for(let i=0;i<bars.count;i++){
   const h=live?.028+.188*Math.abs(Math.sin(i*.36+t*6.3)*Math.sin(4.2*t-i*.19)):.016
   bars.setMatrixAt(i,matrix.makeScale(1,h,1).setPosition((i-10)*.066,1.626+h*.5,-.243))
  }
  bars.instanceMatrix.needsUpdate=true
 }
}
