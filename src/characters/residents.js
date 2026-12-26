import * as T from 'three'
import {combatRig,residentBones,scanReaction} from './combatPose.js'
import {Rig} from '../../assets/openape/art/hero/rig.js'
import {apeMotion,locomotion} from './locomotion.js'
import {actor} from './actor.js'
import {initial,applyPreset} from './catalog.js'
import {contact} from '../detail.js'
import {angle,clamp,ground,road} from '../layout.js'
import {touchesCar} from '../fleet.js'

const {sin,cos,hypot,atan2,PI}=Math
const {smoothstep}=T.MathUtils

// Hava is a single posed scan. Skin the upper body in its original metre
// coordinates, with zero weight below the hips to keep both boots in place.
export function rigHava(root){
  const mesh=root.getObjectByName('Hava2'),g=mesh.geometry
  const bones=[]
  function bone(name,parent,y,x=0){
    const b=new T.Bone()
    b.name=name
    b.position.set(x,y,0)
    parent.add(b)
    bones.push(b)
    return b
  }
  const base=bone('Base',root,0),spine=bone('Spine',base,.88)
  const chest=bone('Spine2',spine,.31),neck=bone('Neck',chest,.2)
  bone('Head',neck,.07)
  bone('LeftShoulder',chest,.16,.075)
  bone('RightShoulder',chest,.16,-.075)
  const p=g.attributes.position,ids=new Uint16Array(p.count*4),weights=new Float32Array(ids.length)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),r=Math.abs(x)
    const arm=smoothstep(r,.112,.19)*smoothstep(y,.77,1.18)*(1-smoothstep(y,1.35,1.47))
    const waist=smoothstep(y,.75,1.09),rib=smoothstep(y,1.04,1.3)
    const throat=smoothstep(y,1.33,1.45),head=smoothstep(y,1.4,1.51)
    const mix=[1-waist,waist*(1-rib),rib*(1-throat),throat*(1-head),head]
    let j=4*i
    for(let k=0;k<5;k++)if(mix[k]>0){
      ids[j]=k
      weights[j++]=mix[k]*(1-arm)
    }
    if(arm){ids[j]=x>0?5:6;weights[j]=arm}
  }
  g.setAttribute('skinIndex',new T.BufferAttribute(ids,4))
  g.setAttribute('skinWeight',new T.BufferAttribute(weights,4))
  const skin=new T.SkinnedMesh(g,mesh.material)
  skin.name=mesh.name
  skin.castShadow=skin.receiveShadow=true
  mesh.removeFromParent()
  root.add(skin)
  root.updateMatrixWorld(true)
  skin.bind(new T.Skeleton(bones))
}

// Layer attention over the authored clips. Restore the previous mixer output
// first, including joints with constant or missing animation tracks.
export function residentMotion({root,animations},seed){
  const bones=residentBones(root)
  const fight=bones.pelvis?combatRig(root,bones):null
  const saved=Object.values(bones).filter(Boolean).map(b=>({b,q:new T.Quaternion(),p:new T.Vector3()}))
  let restore=false
  const mixer=new T.AnimationMixer(root),sample=locomotion(seed)
  const idle=animations[0]&&mixer.clipAction(animations[0]).play()
  if(idle){idle.time=seed%animations[0].duration;mixer.update(0)}
  const greetings=animations.filter(a=>['greet','bow'].includes(a.name))
  const e=new T.Euler(),q=new T.Quaternion(),layers=[]
  root.updateMatrixWorld(true)
  for(const name of ['Spine','Spine2','Neck','Head','LeftShoulder','RightShoulder']){
    const b=root.getObjectByName(name)||root.getObjectByName('mixamorig'+name)
    if(!b)continue
    const parent=b.parent.getWorldQuaternion(new T.Quaternion())
    const inv=parent.clone().invert()
    layers.push({b,base:b.quaternion.clone(),add(x,y,z){
      q.setFromEuler(e.set(x,y,z,'YXZ')).premultiply(inv).multiply(parent)
      b.quaternion.premultiply(q)
    }})
  }
  let near=false,cooldown=0,age=10,count=0,gesture,attention=0
  return (dt,t,{distance,look,combat})=>{
    if(restore){
      for(const {b,q,p} of saved){b.position.copy(p);b.quaternion.copy(q)}
      restore=false
    }
    for(const {b,base} of layers)b.quaternion.copy(base)
    cooldown-=dt
    age+=dt
    if(distance>6)near=false
    if(distance<4.4&&!near&&look!=null&&cooldown<=0){
      near=true
      age=0
      cooldown=9
      if(greetings.length){
        const clip=greetings[count++%greetings.length]
        gesture=mixer.clipAction(clip).reset().setLoop(T.LoopOnce,1).play()
        gesture.clampWhenFinished=true
      }
    }
    let weight=1
    if(gesture){
      // Keep idle running at zero weight. Fading out an action with the
      // mixer disables it and can leave Sage in bind pose after the wave.
      const remaining=gesture.getClip().duration-age
      const blend=smoothstep(age,0,.42)*smoothstep(remaining,0,.5)
      weight-=.8*blend
      idle.setEffectiveWeight(1-blend)
      gesture.setEffectiveWeight(blend)
      if(remaining<=0){gesture.stop();gesture=null}
    }
    mixer.update(dt)
    for(const layer of layers)layer.base.copy(layer.b.quaternion)
    // Stationary rigs have fixed legs. Transfer the thorax, collars and head
    // in their bind axes, yielding to the authored wave and bow.
    // A change of focus borrows the upper body of the captured pivot.
    // The counter, table and greeting marks keep the lower body stationary.
    const error=(look??0)-attention
    attention=T.MathUtils.damp(attention,look??0,5,dt)
    const f=sample(dt,t,{speed:0,lookYaw:look,headingError:error})
    const nod=age<1.2?.082*sin(age*7)*sin(PI*age/1.2):0
    const [waist,chest,neck,head,left,right]=layers
    const yaw=f.twist+f.yaw,lean=f.lean-.048
    waist.add(.36*lean*weight,.42*yaw*weight,weight*(f.roll-.54*f.shift))
    chest.add(.64*lean*weight,.58*yaw*weight,weight*(f.bank+.54*f.shift))
    neck.add(.32*(f.nod+.04)*weight,.32*f.gaze*weight,.38*f.tilt*weight)
    head.add((nod+.68*(f.nod+.04))*weight,.68*f.gaze*weight,.62*f.tilt*weight)
    left.add(0,-weight*f.limbs[0].glide,weight*f.limbs[0].shrug)
    right.add(0,weight*f.limbs[1].glide,-weight*f.limbs[1].shrug)
    if(combat&&fight){
      for(const {b,q,p} of saved){p.copy(b.position);q.copy(b.quaternion)}
      restore=true
      fight(combat,t)
    }else if(combat)scanReaction(combat,waist,chest,head)
  }
}

const looks={
  Luan:['Luan',{top:2,topColor:8,hat:1,hatColor:1,wrist:1}],
  Besa:['Elira',{frame:1,top:1,topColor:7,bottom:0,cut:5,glasses:2,ears:1}],
  Rrahman:['Arben',{age:88,top:4,topColor:2,beard:3,hairColor:5,beardColor:5,build:77}],
  Teuta:['Hana',{frame:1,age:67,top:3,topColor:9,bottom:2,shoes:2,cut:5,glasses:2}],
  Dren:['Dren',{top:7,topColor:4,bottom:0,hat:2,hatColor:1}],
  Nora:['Nora',{frame:1,top:2,topColor:3,neck:4,shoes:2}],
  Arben:['Arben',{top:1,topColor:6,cut:0,beard:1,shoes:1}],
  Hana:['Hana',{top:4,topColor:8,cut:3,ears:2,bottom:2}],
  Ilir:['Dren',{top:2,topColor:1,cut:1,beard:4,skin:3,age:62,hat:1,build:65}],
  Elira:['Elira',{top:0,topColor:11,cut:6,hat:0,bottom:1,skin:2,shoes:1}]
}

// One instance per resident. Reuse travelling characters when switching maps.
// Each stop gives x, z and facing, followed by an optional second walking stop.
const stops={
  Gumnshita:{
    Fadil:[24,-13.79,0],Hava:[-6.17,-9.75,1.09],
    Razz:[-5.5,1.92,1.01,[-9.67,1.92,1.85]],Sage:[19,.18,-.72],
    Luan:[road(-117)+3.45,-115.7,-1.86],Dren:[20.55,-7.85,-.63,[18.3,-7.85,.55]]
  },
  Prishtina:{
    Luan:[-2.65,34.5,1.29],Besa:[2.85,18.15,-1.28],
    Sage:[-3.25,17.82,1.14],Razz:[5,-9.2,1.85,[10,-9.2,-1.93]]
  },
  Gjlian:{
    // The animated market owns the six counter roles and their collisions.
    Teuta:[-57.6,47.3,-.14],Sage:[-23.1,-24.9,.97],
    Razz:[-13,-20.47,-1.9,[-13,-24.6,1.93]],
    Elira:[-14,-31.1,1.7,[-20,-31.1,1.15]]
  }
}

export function residents(scene,models,cars){
  const group=new T.Group(),pool=new Map()
  group.name='Residents'
  scene.add(group)
  rigHava(models.Hava.root)
  let active=[],district
  function create(name){
    let root,motion
    if(models[name]){
      root=models[name].root
      if(name==='Razz'){
        const animate=apeMotion(new Rig(root),root,3.9)
        motion=(dt,t,s)=>animate(dt,t,{...s,lookYaw:s.look})
      }else motion=residentMotion(models[name],{Hava:1.7,Fadil:4.1,Sage:2.3}[name])
    }else{
      const [preset,clothes]=looks[name],look=initial('human')
      applyPreset(look,preset)
      const player=actor(group,null,Object.assign(look,clothes))
      root=player.root
      motion=(dt,t,s)=>player.motion(dt,t,{...s,lookYaw:s.look})
    }
    group.add(root)
    root.name=name
    contact(root,1.14,.83,.77)
    const npc={root,motion}
    pool.set(name,npc)
    return npc
  }
  function enter(city,floor){
    district=city
    for(const {root} of pool.values())root.visible=false
    active=Object.entries(stops[city]).map(([name,stop])=>{
      const {root,motion}=pool.get(name)||create(name)
      const [x,z,yaw,end]=stop
      root.position.set(x,name==='Fadil'?.025:name==='Hava'?.055:floor(x,z),z)
      root.rotation.y=yaw
      root.visible=true
      motion(0,0,{speed:0,distance:Infinity})
      return {root,motion,stop,end,wait:name==='Razz'?5:8,walking:false,returning:false,
        greeted:false,age:10}
    })
  }
  function update(t,dt,focus,floor=ground){
    if(dt<=0)return
    if(dt>1/30){
      const steps=Math.ceil(dt*60)
      for(let i=1;i<=steps;i++)update(t-dt+i*dt/steps,dt/steps,focus,floor)
      return
    }
    for(const npc of active){
      const {root,motion,stop,end}=npc,p=root.position
      const dx=focus.x-p.x,dz=focus.z-p.z,distance=hypot(dx,dz)
      root.visible=distance<74
      if(!root.visible)continue
      if(root.combat){
        motion(dt,t,{speed:0,distance,floor,combat:root.combat})
        continue
      }
      let speed=0,turnRate=0,headingError=0
      if(end){
        if(!npc.walking&&distance>3.6&&(npc.wait-=dt)<=0)npc.walking=true
        const dest=npc.returning?stop:end
        const left=hypot(dest[0]-p.x,dest[1]-p.z)
        const yaw=npc.walking?atan2(dest[0]-p.x,dest[1]-p.z):(npc.returning?end:stop)[2]
        const turn=angle(root.rotation.y,yaw)
        headingError=turn
        turnRate=clamp(turn*5,-3,3)
        root.rotation.y+=turnRate*dt
        if(npc.walking){
          const step=Math.min(left,1.7*dt*smoothstep(left,-.15,.7)*smoothstep(cos(turn),.86,1))
          const x=p.x+sin(yaw)*step,z=p.z+cos(yaw)*step
          if(left<.045||district==='Gumnshita'&&touchesCar(cars,x,z,.44)){
            npc.walking=false
            npc.wait=6
            npc.returning=!npc.returning
          }else if(hypot(focus.x-x,focus.z-z)>1.25||hypot(focus.x-x,focus.z-z)>distance){
            p.set(x,floor(x,z),z)
            speed=step/dt
          }
        }
      }
      const bearing=angle(root.rotation.y,atan2(dx,dz))
      const look=distance<6&&Math.abs(bearing)<1.72?clamp(bearing,-.82,.82)*(1-smoothstep(distance,4,6)):null
      if(distance>6)npc.greeted=false
      npc.age+=dt
      if(!npc.greeted&&distance<3.9&&look!=null&&npc.age>7){
        npc.age=0
        npc.greeted=true
      }
      const acknowledge=npc.age<1.15?sin(npc.age*7.8)*sin(PI*npc.age/1.15):0
      motion(dt,t,{speed,turnRate,headingError,distance,look,floor,acknowledge})
    }
  }
  function blocked(x,z,r){
    return active.some(({root:{position:p}})=>hypot(x-p.x,z-p.z)<r+.34)
  }
  enter('Gumnshita',ground)
  return {group,enter,update,blocked}
}
