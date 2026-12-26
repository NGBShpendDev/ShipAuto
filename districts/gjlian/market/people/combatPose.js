import {captureRig,frame} from './retarget.js'
import {traversalRig} from './traversalPose.js'
import {Vector3,MathUtils} from '../../vendor/three.module.min.js'
import takes from './combat.js'

const {smoothstep}=MathUtils
const joints=['clavicle','upperarm','lowerarm','thigh','calf','foot']
const mixamo=['Shoulder','Arm','ForeArm','UpLeg','Leg','Foot','Hand','ToeBase']
export function residentBones(root){
  const find=name=>root.getObjectByName(name)||root.getObjectByName('mixamorig'+name)
  const b={pelvis:find('Hips'),spine_01:find('Spine'),spine_02:find('Spine1'),spine_03:find('Spine2'),head:find('Head')}
  for(const [key,side] of [['l','Left'],['r','Right']]){
    b['middle_01_'+key]=find(side+'Knuckle')
    ;[...joints,'hand','ball'].forEach((name,i)=>b[name+'_'+key]=find(side+mixamo[i]))
  }
  return b
}

export function combatRig(model,b){
  const rig=captureRig(model,b),{hip,size,soles}=rig,pelvis=b.pelvis
  const climb=traversalRig(model,b,rig)
  const pose=frame(takes),action=frame(takes),v=new Vector3()
  return (state,t,speed=0)=>{
    if(state.traversal)return climb(state)
    const {name,u,weight,mirror,range=Infinity}=state
    const down=name==='down'
    pose.read('guard',.5+.5*Math.sin(3.1*t))
    let blend=0
    if(down){
      action.read('fall',u/.34)
      // Match a supine landing to a separate get-up, before the sit-up.
      if(u>.34)action.mix(pose.read('rise',(u-.42)/.58),smoothstep(u,.34,.46))
      pose.read('guard',.5)
      blend=smoothstep(u,0,.085)*(1-smoothstep(u,.89,1))
    }else if(name!=='guard'){
      action.read(name,u,mirror)
      blend=smoothstep(u,0,name==='hit'?.21:.27)*(1-smoothstep(u,.7,1))
    }
    pose.mix(action,blend)
    const legs=weight*(1-smoothstep(speed,.05,1.2)*(1-blend))
    rig.apply(pose)
    // Ground in model space, including the back, hands and knees during
    // impact. Root travel for the side step belongs to collision handling.
    let floor=Infinity
    for(const [bone,radius] of soles){
      floor=Math.min(floor,model.worldToLocal(bone.getWorldPosition(v)).y-radius)
    }
    const x=pose.p.x,z=pose.p.z
    // The kick was captured with a step in. Shorten that step on the
    // supporting leg before extension to keep the sole on the near side.
    const kick=name==='kick',punch=name==='jab'||name==='cross'
    const limit=kick?size*1.18+.195:punch?size*.81+.145:0
    const retreat=MathUtils.clamp(limit-range,0,kick?.69:.31)*blend
    const pelvisHeight=model.worldToLocal(pelvis.getWorldPosition(v)).y-floor
    const recoil=down?smoothstep(u,.03,.18)*(1-smoothstep(u,.52,.95)):0
    const shift=name==='dodge'?0:name==='kick'?1:.38
    v.set(hip.x+size*x*shift,pelvisHeight,
      hip.z+size*(down?-.55*recoil:name==='hit'?-.13*blend:z*shift)-retreat)
    pelvis.parent.worldToLocal(model.localToWorld(v))
    pelvis.position.copy(v)
    rig.finish(weight,legs)
  }
}
