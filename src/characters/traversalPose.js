import {Vector3,Quaternion,MathUtils,Euler} from 'three'
import {path} from '../traversal.js'
import {frame} from './retarget.js'
import takes from '../../assets/motion/traversal.js'

const {smoothstep:S,lerp,clamp}=MathUtils
const {sin,PI,max,min,sqrt,abs}=Math
const v=()=>new Vector3(),q=()=>new Quaternion()
const point=b=>b.getWorldPosition(v())
function aim(bone,from,to){
  const parent=bone.parent.getWorldQuaternion(q())
  const delta=q().setFromUnitVectors(from.normalize(),to.normalize())
  bone.quaternion.premultiply(parent.clone().invert().multiply(delta).multiply(parent))
}

// Keep the actor's segment lengths. The captured limb supplies the bend
// plane until the hand or sole takes load, then the support plane takes over.
function plant(a,b,c,target,pole,amount){
  if(amount<=0)return
  const start=point(a),mid=point(b),end=point(c)
  const u=start.distanceTo(mid),w=mid.distanceTo(end)
  const axis=target.sub(start),d=clamp(axis.length(),abs(u-w)+.001,u+w-.001)
  axis.normalize()
  const along=(u*u+d*d-w*w)/(2*d)
  const bend=pole.sub(start).projectOnPlane(axis).setLength(sqrt(max(0,u*u-along*along)))
  bend.add(start).addScaledVector(axis,along)
  const qa=a.quaternion.clone(),qb=b.quaternion.clone()
  aim(a,mid.sub(start),bend.clone().sub(start))
  aim(b,point(c).sub(bend),start.addScaledVector(axis,d).sub(bend))
  a.quaternion.slerp(qa,1-amount)
  b.quaternion.slerp(qb,1-amount)
}

export function traversalRig(model,b,rig){
  const pose=frame(takes),next=frame(takes),size=rig.size
  const world=(x,y,z)=>model.localToWorld(new Vector3(x,y,z))
  const local=bone=>model.worldToLocal(point(bone))
  const e=new Euler()
  const legs=['_l','_r'].map(side=>{
    const foot=b['foot'+side]
    const arm=b['upperarm'+side],fore=b['lowerarm'+side],hand=b['hand'+side]
    const reach=local(arm).distanceTo(local(fore))+local(fore).distanceTo(local(hand))-.003
    return {side,arm,reach,foot,sole:min(.13,local(foot).y),flat:foot.getWorldQuaternion(q()).premultiply(model.getWorldQuaternion(q()).invert())}
  })
  return state=>{
    const {u,name,height:h,depth}=state,{z,y,lift}=path(state)
    const vault=name==='vault',pull=name==='pull',drop=name==='drop',reach=name==='catch'
    const edge=h-y
    let grip=1,weight=1,hipY=size,brace=1
    if(vault){
      pose.read('hurdle',u)
      next.read('press',u*.56)
      // Keep the hurdler's pelvis, take-off and landing. The chest and
      // arms come from a weight-bearing playground climb.
      const press=S(u,.11,.38)*(1-S(u,.47,.71))
      for(const i of [1,2,3,4,5,9,10,11])pose.q[i].slerp(next.q[i],press)
      e.setFromQuaternion(pose.q[0],"YXZ")
      e.x=lerp(e.x,.98,press)
      pose.q[0].setFromEuler(e)
      hipY=lerp(size,edge+.53,lift)
      grip=S(u,.12,.31)*(1-S(u,.51,.63))
      weight=S(u,0,.16)*(1-S(u,.8,1))
    }else if(reach){
      pose.read('catch',u)
      pose.mix(next.read('hang',.5),S(u,.75,1))
      weight=S(u,0,.24)
      grip=S(u,.2,.72)
      brace=S(u,.53,1)
      hipY=lerp(size,edge-.81*size,S(u,.35,1))
    }else if(name==='hang'||drop){
      pose.read('hang',drop?.5:u)
      hipY=lerp(size,edge-.81*size,drop?1-S(u,0,.56):1)
      if(drop){
        grip=1-S(u,0,.23)
        brace=1-S(u,.1,.55)
        weight=1-S(u,.18,.68)
      }
    }else if(pull){
      pose.read('hang',.5)
      pose.mix(next.read('pull',u/.32),S(u,0,.09))
      pose.mix(next.read('press',(u-.24)/.31),S(u,.25,.46))
      pose.mix(next.read('knee',1-(u-.42)/.28),S(u,.48,.6))
      pose.mix(next.read('stand',(u-.66)/.34),S(u,.62,.79))
      grip=1-S(u,.57,.78)
      weight=1-S(u,.84,1)
      brace=1-S(u,.39,.65)
      hipY=edge+size*(-.81+.53*S(u,.01,.31)+.58*S(u,.28,.55)+.7*S(u,.6,1))
    }
    // A bar pull can swing under the support. A solid wall cannot.
    // Keep a little of the captured backswing and redirect it upward.
    if(pull){
      const redirect=S(u,0,.105)*(1-S(u,.24,.34))
      for(const index of [0,1,2]){
        const r=pose.q[index]
        e.setFromQuaternion(r,'YXZ')
        e.x=lerp(e.x,max(-.12,e.x),redirect)
        r.setFromEuler(e)
      }
    }
    rig.apply(pose)
    const hip=world(clamp(pose.p.x*.12,-.036,.036),hipY,rig.hip.z)
    b.pelvis.position.copy(b.pelvis.parent.worldToLocal(hip))
    const gripWidth=vault?.33:.206
    // Lift the palm clear before blending back to the arm swing.
    const release=vault?S(u,.445,.565):0
    const wristZ=(vault?min(.15,depth*.63):.012)-z+.23*release
    const wristY=edge+.043+.25*release
    // Intersect the reach spheres before solving either elbow. Correct
    // the hip once for both hands rather than stretching a shorter arm.
    if(grip>0){
      const shift=v()
      const spans=legs.map(({side,arm,reach})=>({
        error:local(arm).sub(new Vector3(side==='_l'?gripWidth:-gripWidth,wristY,wristZ-.029)),reach
      }))
      for(let i=0;i<4;i++)for(const {error,reach} of spans){
        const delta=error.clone().add(shift)
        if(delta.length()>reach)shift.addScaledVector(delta,reach/delta.length()-1)
      }
      const corrected=local(b.pelvis).addScaledVector(shift,grip)
      b.pelvis.position.copy(b.pelvis.parent.worldToLocal(model.localToWorld(corrected)))
    }
    for(const {side,foot,sole,flat} of legs){
      const s=side==='_l'?1:-1
      const hand=b['hand'+side],finger=b['middle_01'+side]
      const amount=grip*(vault&&s<0?S(u,.15,.34):1)
      const wrist=world(s*gripWidth,wristY,wristZ-.029)
      plant(b['upperarm'+side],b['lowerarm'+side],hand,wrist,
        world(s*.49,hipY+.21,vault?.1:-.38),amount)
      if(vault&&u>.65){
        const tip=local(hand)
        const clearance=S(tip.z+z,depth-.02,depth+.21)
        if(clearance<1&&tip.y<edge+.12){
          tip.y=lerp(edge+.12,tip.y,clearance)
          plant(b['upperarm'+side],b['lowerarm'+side],hand,model.localToWorld(tip),
            world(s*.51,hipY+.17,-.42),1)
        }
      }
      if(finger&&amount>0){
        const old=hand.quaternion.clone(),at=point(hand)
        aim(hand,point(finger).sub(at),world(s*gripWidth,wristY-.019,wristZ+.084).sub(at))
        hand.quaternion.slerp(old,1-amount)
      }
      const thigh=b['thigh'+side],shin=b['calf'+side]
      let load=brace,ankle,level=0
      if(vault){
        // Lift the trailing foot before the cap and release it once clear.
        load=S(u,.055,.235)*(1-S(u,.645,.83))
        const swing=S(u,.21,.64),tuck=S(u,.105,.32)*(1-S(u,.58,.84))
        const trail=lerp(-.215,.26,swing)+s*.047
        ankle=world(s*.147,lerp(hipY-.77*size,edge+sole+.037+s*.012,tuck),trail)
        level=load
      }else{
        const swing=pull?.55*S(u,.04,.46):0
        const wall=new Vector3(s*.14,edge-size*(s>0?1.37:1.53)+swing,-z-.24)
        ankle=wall
        level=brace
        if(pull){
          const t=S(u,s>0?.32:.49,s>0?.665:.83)
          const over=S(t,.58,1)
          ankle.y=lerp(wall.y,edge+sole,S(t,0,.74))+.08*sin(PI*t)
          ankle.z+=over*(.24+(s>0?.24:.12))
          ankle.x+=s*.21*sin(PI*t)
          level=max(1-S(u,.83,.98),over)
          load=1-S(u,.82,1)
        }
        ankle=model.localToWorld(ankle)
      }
      // Use a perpendicular in the plane of travel through the tuck.
      // A fixed pole can cross the thigh-to-ankle axis and flip the knee.
      const origin=local(thigh),to=model.worldToLocal(ankle.clone()).sub(origin)
      const transfer=pull?S(u,s>0?.38:.53,s>0?.52:.69):0
      const bend=vault
        ?world(origin.x+s*.025,origin.y+to.z,origin.z+max(.07,-to.y))
        :world(s*lerp(.42,.32,transfer),origin.y+transfer*(to.z+.13),lerp(-z-.24,origin.z+max(.15,-to.y),transfer))
      plant(thigh,shin,foot,ankle,bend,load)
      const upright=foot.parent.getWorldQuaternion(q()).invert().multiply(model.getWorldQuaternion(q())).multiply(flat)
      foot.quaternion.slerp(upright,level)
    }
    rig.finish(weight)
  }
}
