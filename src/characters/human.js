import {footwear,finishMount} from './wearables.js'
import {tailor} from './tailor.js'
import {expedition} from './expedition.js'
import {combatRig} from './combatPose.js'
import {whiskers} from './whiskers.js'
import {Vector3 as V,Quaternion,MathUtils} from 'three'
import {expression} from './expression.js'
import {animateFace} from './face.js'
import {body} from './body.js'
import {surfaces} from './surfaces.js'
import {joint} from './shapes.js'
import {headgear,torsoGear,wrist} from './gear.js'
import {locomotion,groundFoot,anchor} from './locomotion.js'

export function human(root,a,seed=root.id){
  const rig=body(a)
  const {bones:b,rest:r,eye,model,height}=rig
  rig.dress(surfaces(a,rig))
  if(a.pieces?.top||a.pieces?.bottom)tailor(model,b,a)
  whiskers(a,rig)
  const controls=expression(seed)
  animateFace(rig,controls,a)
  const lashes=model.getObjectByName('fineLashes'),fibers=model.getObjectByName('Facial hair')
  const brows=model.getObjectByName('brow'+a.brows)
  // Subpixel features sit inside the head's existing shadow silhouette.
  for(const mesh of [lashes,brows,model.getObjectByName('eye')])mesh.castShadow=false
  const scale=height/1.81
  function mount(name,point,size,decorate){
    const g=joint(b[name])
    g.position.copy(point).sub(r[name])
    g.scale.setScalar(size)
    decorate(g)
    if(g.children.length)finishMount(g)
    else g.removeFromParent()
    return g
  }
  // Fit the frames, earrings and hats independently around the head.
  const bare={...a,hat:0,ears:0,glasses:0}
  if(a.glasses)mount('head',new V(0,eye.y+.003*scale,eye.z-.052*scale),.69*scale,
    g=>headgear(g,{...bare,glasses:a.glasses}))
  if(a.ears)mount('head',new V(0,eye.y,eye.z-.086*scale),.69*scale,
    g=>headgear(g,{...bare,ears:a.ears}))
  if(a.hat)mount('head',new V(0,eye.y-.004*scale,eye.z-.081*scale),.76*scale,g=>{
    g.scale.z=.82*scale
    headgear(g,{...bare,hat:a.hat})
  })
  const chest=mount('spine_03',new V(0,r.upperarm_l.y+.048*scale,r.upperarm_l.z-.011),scale,
    g=>torsoGear(g,a,r.upperarm_l.x/scale,.15))
  expedition(chest,a,.15)
  const combat=combatRig(model,b)
  const sample=locomotion(seed,scale)
  const sleeveRoom=a.pieces?.top==='jacket'?.044:0
  const clearance=Math.max(.036,.066+(a.frame?.055:0)+.00055*(a.hips-a.shoulders))+sleeveRoom
  const limbs=['l','r'].map((key,i)=>{
    const s=i?-1:1,side='_'+key
    if(a.pieces?.shoes){
      const point=r['foot'+side].clone()
      point.y=0;point.z+=.031*scale
      mount('foot'+side,point,scale,g=>footwear(g,a,s))
    }
    const delta=(from,to)=>r[to+side].clone().sub(r[from+side])
    const arm=delta('upperarm','lowerarm').normalize(),fore=delta('lowerarm','hand').normalize()
    mount('lowerarm'+side,r['hand'+side],scale,g=>{
      g.quaternion.setFromUnitVectors(new V(0,-1,0),fore)
      wrist(g,a,s,.041)
    })
    // Bring the angled rest pose into the hanging-arm frame once per build.
    const down=new V(0,-1,0)
    const upperQ=new Quaternion().setFromUnitVectors(arm,down)
    const foreQ=new Quaternion().setFromUnitVectors(fore.applyQuaternion(upperQ),down)
    const digits=delta('hand','middle_01').normalize().applyQuaternion(upperQ).applyQuaternion(foreQ)
    const handQ=new Quaternion().setFromUnitVectors(digits,new V(-s*.07,-1,.08).normalize())
    const thigh=delta('thigh','calf'),shin=delta('calf','foot')
    const align=v=>new Quaternion().setFromUnitVectors(v.clone().normalize(),down)
    const foreBind=foreQ.multiply(upperQ)
    const fingers=['index','middle','ring','pinky'].flatMap((digit,i)=>[1,2,3].map((j)=>({
      bone:b[digit+'_0'+j+side],bend:[.53,.84,.49][j-1]*[.75,.96,1.09,1.18][i],fan:j===1?(i-1.3)*.027:0
    })))
    return {side,fingers,sole:{bank:0},upperQ,undoUpper:upperQ.clone().invert(),foreBind,undoFore:foreBind.clone().invert(),
      handBind:handQ.multiply(foreBind),u:thigh.length(),v:shin.length(),thighQ:align(thigh),shinQ:align(shin)}
  })
  root.add(model)
  const offset=new V(),undo=new Quaternion(),inverse=new Quaternion(),hip=b.pelvis.position.clone()
  return {bones:b,rig,joints:rig.skeleton.bones.length,height,eyeHeight:eye.y,motion(dt,t,state){
    if(Number.isFinite(state.distance)){
      lashes.visible=state.distance<10
      brows.visible=state.distance<29
      if(fibers)fibers.visible=state.distance<15
    }
    const f=sample(dt,t,state)
    state.pose?.(f)
    rig.blink(controls.update(dt,t,state,f))
    if(state.combat)for(const limb of f.limbs)limb.curl+=(1.28-limb.curl)*state.combat.weight
    b.pelvis.position.copy(hip)
    b.pelvis.position.x+=f.shift*scale
    b.pelvis.position.y-=Math.max(0,f.sink-.019)*scale+f.drop
    b.pelvis.rotation.set(0,f.yaw,f.roll)
    undo.copy(b.pelvis.quaternion).invert()
    // The lumbar spine carries the lean. Most rotation is thoracic.
    const lean=f.lean-.045
    b.spine_01.rotation.set(.42*lean,.19*f.twist,.26*f.bank,'YXZ')
    b.spine_02.rotation.set(.34*lean,.34*f.twist,.34*f.bank,'YXZ')
    b.spine_03.rotation.set(.24*lean,.47*f.twist,.40*f.bank,'YXZ')
    b.neck_01.rotation.set(.4*(f.nod+.038),.38*f.gaze,.4*f.tilt)
    b.head.rotation.set(.6*(f.nod+.038),.62*f.gaze,.6*f.tilt)
    for(let i=0;i<2;i++){
      const {side,upperQ,undoUpper,foreBind,undoFore,handBind,u,v,thighQ,shinQ}=limbs[i]
      const {s,shrug,glide,arm,spread,elbow,z,lift,pitch,x,curl,wrist}=f.limbs[i]
      b['clavicle'+side].rotation.set(0,-s*glide,s*shrug*.52)
      const upper=b['upperarm'+side],fore=b['lowerarm'+side]
      upper.rotation.set(arm-.48*f.lean+.06,0,s*(spread+clearance-.52*shrug)-.8*(f.bank+f.roll))
      upper.quaternion.multiply(upperQ)
      fore.rotation.set(elbow,0,s*((f.limbs[i].across??0)-.117))
      // Bend in the hanging arm's frame, independent of the fitted rest angle.
      fore.quaternion.premultiply(undoUpper).multiply(foreBind)
      const hand=b['hand'+side]
      hand.rotation.set(.6*wrist,f.limbs[i].palm||0,-s*.024+(f.limbs[i].fan||0))
      hand.quaternion.premultiply(undoFore).multiply(handBind)
      const grip=state.weapon||state.combat||state.passage||state.traversal||state.pose
      for(const {bone,bend,fan} of limbs[i].fingers){
        bone.rotation.set(grip?0:fan*(1-Math.min(1,curl)),0,-s*curl*(grip?.68:bend))
      }
      // Solve the two-link leg using this character's own bind lengths.
      const thigh=b['thigh'+side],shin=b['calf'+side],foot=b['foot'+side]
      offset.copy(thigh.position).applyQuaternion(b.pelvis.quaternion).add(b.pelvis.position).add(r.Root)
      const sole=limbs[i].sole
      anchor(sole,root.parent,state,dt,f.limbs[i],x*scale,(z+.05)*scale)
      const ankleX=x*scale+sole.dx,ankleZ=(z+.05)*scale+sole.dz
      const dx=ankleX-offset.x,dz=ankleZ-offset.z
      groundFoot(sole,root.parent,state,dt,f.limbs[i],ankleX,ankleZ)
      const down=offset.y-r['foot'+side].y-sole.height+f.drop-Math.max(lift,.16*Math.sin(pitch))*scale
      const h=Math.hypot(down,dx)
      const knee=Math.acos(MathUtils.clamp((h*h+dz*dz-u*u-v*v)/(2*u*v),-.99,1))
      const angle=-Math.atan2(dz,h)-Math.atan2(v*Math.sin(knee),u+v*Math.cos(knee))
      thigh.rotation.set(angle,0,Math.atan2(dx,down),'ZXY')
      thigh.quaternion.multiply(thighQ)
      shin.rotation.set(angle+knee,0,Math.atan2(dx,down),'ZXY')
      shin.quaternion.multiply(shinQ)
      foot.rotation.set(sole.pitch,sole.twist+f.limbs[i].toe,sole.bank,'ZXY')
      foot.quaternion.multiply(inverse.copy(shin.quaternion).invert())
      shin.quaternion.premultiply(inverse.copy(thigh.quaternion).invert())
      thigh.quaternion.premultiply(undo)
    }
    if(state.traversal||state.combat)combat(state.traversal||state.combat,t,state.speed)
    return f.contact
  }}
}
