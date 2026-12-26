import * as T from 'three'
import {effect} from '../foley.js'
import {milestones,maxLevel} from './career.js'

export function feedback(scene,focus,camera){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const hud=document.getElementById('levelHud'),toast=document.getElementById('xpToast')
 const badge=hud.querySelector('b'),meter=hud.querySelector('.meter span'),fill=hud.querySelector('em')
 const pulse=new T.Group()
 scene.add(pulse)
 const gold=0xffce77,mint=0x81f4d6
 const material=new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false,side:T.DoubleSide})
 const halo=new T.Mesh(new T.RingGeometry(.965,1,64),material)
 halo.rotation.x=-Math.PI/2;pulse.add(halo)
 const sparks=new T.InstancedMesh(new T.OctahedronGeometry(1),material.clone(),54)
 sparks.frustumCulled=false;pulse.add(sparks);pulse.visible=false
 const mote=new T.Object3D(),eye=new T.Vector3()
 let age=0,levelUp=false,animation
 function show(r){
  badge.textContent=r.level
  meter.textContent=r.level===maxLevel?'MAX LEVEL':r.earned+' / '+r.needed+' XP'
  fill.style.transform='scaleX('+r.fraction+')'
 }
 function reward({label,amount,bonus,before,after}){
  levelUp=after.level>before.level
  const unlock=milestones.findLast(t=>t.level>before.level&&t.level<=after.level)
  const title=levelUp?'Level '+after.level+(unlock?' · '+unlock.name:''):'+'+amount+' XP'
  const detail=(levelUp?'+'+amount+' XP · ':'')+label+(levelUp?' · +'+(after.level-before.level)+' skill pt':'')+(bonus?' · Rested +'+bonus:'')
  toast.firstElementChild.textContent=title
  toast.lastElementChild.textContent=detail
  toast.classList.toggle('rankUp',levelUp)
  toast.getAnimations().forEach(a=>a.cancel())
  toast.animate([{opacity:0,translate:reduced.matches?'0':'0 12px'},{opacity:1,translate:'0',offset:.12},
   {opacity:1,offset:.8},{opacity:0,translate:reduced.matches?'0':'0 -10px'}],{duration:levelUp?3650:2200})
  animation?.cancel()
  show(after)
  if(reduced.matches)return
  const scale=n=>'scaleX('+n+')'
  const frames=[{transform:scale(before.fraction)}]
  if(levelUp){
   frames.push({transform:scale(1),offset:.46},{transform:scale(0),offset:.48})
   badge.animate([{transform:'scale(1)'},{transform:'scale(1.36)'},{transform:'scale(1)'}],700)
  }
  frames.push({transform:scale(after.fraction)})
  animation=fill.animate(frames,{duration:levelUp?950:560,easing:'ease-out'})
  effect(levelUp?'rank':'xp')
  age=0;pulse.visible=true
  pulse.position.copy(focus);pulse.position.y+=.09
  sparks.count=levelUp?54:19
  material.color.set(levelUp?gold:mint)
  sparks.material.color.copy(material.color)
 }
 function tick(dt){
  if(!pulse.visible)return
  age+=dt
  const t=age/(levelUp?1.55:.86)
  if(t>=1||reduced.matches){pulse.visible=false;return}
  const radius=(levelUp?2.5:1.55)*(1-(1-t)**3)
  halo.scale.setScalar(radius)
  material.opacity=.9*(1-t)**2
  sparks.material.opacity=1-t*t
  eye.subVectors(camera.position,pulse.position)
  for(let i=0;i<sparks.count;i++){
   const a=i*2.4+1.4*t,r=radius*(.48+.35*Math.sin(i*35)**2)
   const y=(.56+.44*Math.cos(4*i))*(levelUp?3.7:2.25)*t*(2-t)
   mote.position.set(Math.cos(a)*r,y,Math.sin(a)*r)
   mote.rotation.set(t*3,a,t*5)
   mote.scale.set(.016,.064,.016).multiplyScalar((1-t*t)*Math.min(1,mote.position.distanceTo(eye)*.51))
   mote.updateMatrix();sparks.setMatrixAt(i,mote.matrix)
  }
  sparks.instanceMatrix.needsUpdate=true
 }
 return {show,reward,tick}
}
