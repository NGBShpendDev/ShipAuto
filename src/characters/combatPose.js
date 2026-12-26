import {Vector3,Quaternion,MathUtils} from 'three'
import takes from '../../assets/motion/combat.js'

const {smoothstep,lerp}=MathUtils
const vec=()=>new Vector3(),quat=()=>new Quaternion()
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

function frame(){
  const q=Array.from({length:15},quat),p=vec(),end=quat()
  return {q,p,read(name,u,mirror=false){
    const track=takes[name],at=MathUtils.clamp(u,0,1)*(track.length-1)
    const a=track[Math.floor(at)],b=track[Math.ceil(at)],s=at%1
    p.set(lerp(a[0],b[0],s)*(mirror?-1:1),lerp(a[1],b[1],s),lerp(a[2],b[2],s)).multiplyScalar(.0001)
    for(let i=0;i<15;i++){
      const k=3+4*(mirror&&i>=3?i+(i<9?6:-6):i)
      const r=q[i].fromArray(a,k).normalize().slerp(end.fromArray(b,k).normalize(),s)
      if(mirror){r.y=-r.y;r.z=-r.z}
    }
    return this
  },mix(other,amount){
    for(let i=0;i<15;i++)q[i].slerp(other.q[i],amount)
    p.lerp(other.p,amount)
  }}
}

// Cache corrections while the skeleton is still in bind pose. The source
// uses straight arms and legs, while each fitted avatar has different axes.
export function combatRig(model,b){
  const inv=model.getWorldQuaternion(quat()).invert(),links=[]
  const point=bone=>model.worldToLocal(bone.getWorldPosition(vec()))
  const pelvis=b.pelvis,hip=point(pelvis),size=hip.y
  const spine=b.spine_05?5:3
  function bind(bone,index,axis,child,leg=false,ratio=0){
    const rest=bone.getWorldQuaternion(quat()).premultiply(inv)
    if(child)rest.premultiply(quat().setFromUnitVectors(point(child).sub(point(bone)).normalize(),axis))
    links.push({bone,index,rest,leg,ratio,original:quat()})
  }
  bind(pelvis,0)
  for(let i=1;i<=spine;i++)bind(b['spine_0'+i],1,null,null,false,i/spine)
  bind(b.head,2)
  const soles=[[pelvis,.13],[b.head,.155],[b['spine_0'+spine],.14]]
  for(const [side,s,k] of [['_l',1,3],['_r',-1,9]]){
    const out=new Vector3(s,0,0),down=new Vector3(0,-1,0)
    bind(b['clavicle'+side],k)
    bind(b['upperarm'+side],k+1,out,b['lowerarm'+side])
    bind(b['lowerarm'+side],k+2,out,b['hand'+side])
    bind(b['hand'+side],k+2,out,b['middle_01'+side])
    bind(b['thigh'+side],k+3,down,b['calf'+side],true)
    bind(b['calf'+side],k+4,down,b['foot'+side],true)
    const foot=b['foot'+side],toe=b['ball'+side]
    const raised=toe&&point(foot).y>.16
    bind(foot,k+5,raised?new Vector3(.07,-.38,.92).normalize():null,raised?toe:null,true)
    soles.push([foot,raised?.1:point(foot).y],[b['calf'+side],.07],[b['hand'+side],.065],[b['upperarm'+side],.105])
    if(toe)soles.push([toe,point(toe).y])
  }
  const pose=frame(),action=frame(),tmp=quat(),parent=quat(),world=quat(),v=vec(),before=vec()
  return ({name,u,weight,mirror,range=Infinity},t,speed=0)=>{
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
    model.getWorldQuaternion(world)
    before.copy(pelvis.position)
    for(const {bone,index,rest,ratio,original} of links){
      original.copy(bone.quaternion)
      bone.parent.getWorldQuaternion(parent).invert()
      if(ratio)tmp.copy(pose.q[0]).slerp(pose.q[1],ratio)
      else tmp.copy(pose.q[index])
      bone.quaternion.copy(parent).multiply(world).multiply(tmp).multiply(rest)
    }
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
    pelvis.position.lerpVectors(before,v,legs)
    for(const {bone,leg,original} of links)bone.quaternion.slerp(original,1-(leg?legs:weight))
  }
}
