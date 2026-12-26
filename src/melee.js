import {MathUtils,Vector3} from 'three'
import {angle} from './layout.js'

const {atan2,sin,hypot,min,max,abs}=Math
const {clamp}=MathUtils
const lengths={jab:.48,cross:.53,kick:.87,block:.64,dodge:.55,hit:.45,down:3.6}
const strike={jab:.47,cross:.44,kick:.475}
const limb={jab:['middle_01_l','LeftHand'],cross:['middle_01_r','RightHand'],kick:['foot_r','RightFoot']}
const bearing=(a,b)=>atan2(b.x-a.x,b.z-a.z)
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z)
function fighter(root){
  return {root,name:'guard',u:0,weight:0,mirror:false,damage:0,count:0,wait:0,age:0}
}
function play(f,name,mirror=false){
  Object.assign(f,{name,u:0,mirror,spent:false,range:undefined})
}
function state(f){
  const {name,u,weight,mirror,range}=f
  return weight?{name,u,weight,mirror,range}:null
}

// Combat is local to the encounter. Only pose data travels to other players.
export function melee(me,scene,residents,clear,sound,market=()=>[]){
  const self=fighter(me),p=me.position,npcs=new Map(),point=new Vector3()
  let active=false,blocking=false,buffer=null,combo=0,clock=0,next=0
  const stats={hits:0,blocks:0,evades:0,falls:0,taken:0}
  const locked=()=>self.name==='down'||self.name==='hit'
  function cancel(){
    active=blocking=false
    buffer=null
    self.weight=self.damage=0
    play(self,'guard')
  }
  function command(move,side=1){
    if(move==='release'){blocking=false;return}
    if(!active||locked())return
    if(move==='block')blocking=true
    if(self.name!=='guard'){
      if(self.u>.54||move==='block')buffer={move,side,until:clock+.25}
      return
    }
    if(move==='punch'){
      if(clock>next)combo=0
      move=combo++%2?'cross':'jab'
      next=clock+.9
    }
    play(self,move,move==='dodge'&&side<0)
  }
  function nearest(facing,range){
    let best=null
    function consider(root){
      const q=root.position,d=distance(p,q)
      if(!root.visible||root.parent?.visible===false||d>=range||abs(p.y-q.y)>.48||npcs.get(root)?.name==='down')return
      if(abs(angle(facing,bearing(p,q)))>.7)return
      best=root
      range=d
    }
    for(const root of residents.children)consider(root)
    for(const root of scene.children)if(root.pedestrian)consider(root)
    for(const root of market())consider(root)
    return best
  }
  function opponent(root){
    if(!npcs.has(root)){
      const f=fighter(root)
      f.home=root.rotation.y
      npcs.set(root,f)
    }
    return npcs.get(root)
  }
  function impact(f,other,root){
    const a=f.root.position,b=root.position,d=distance(a,b)
    if(abs(angle(f.root.rotation.y,bearing(a,b)))>.72||abs(a.y-b.y)>.48)return
    if(other?.name==='dodge'&&other.u>.09&&other.u<.85){stats.evades++;return}
    const [bone,alt]=limb[f.name]
    const joint=f.root.getObjectByName(bone)||f.root.getObjectByName(alt.replace('Hand','Knuckle'))||
      f.root.getObjectByName(alt)||f.root.getObjectByName('mixamorig'+alt)
    if(!joint)return
    joint.getWorldPosition(point)
    // Swept reach accepts a close target the extended fist has just passed.
    const reach=distance(a,point),kick=f.name==='kick'
    if(d>reach+.32||point.y<b.y+.5||point.y>b.y+2.02)return
    const over=clamp(d/max(.01,reach),0,1)
    if(hypot(a.x+(point.x-a.x)*over-b.x,a.z+(point.z-a.z)*over-b.z)>.37)return
    for(let k=.16;k<d-.1;k+=.12){
      if(!clear(a.x+(b.x-a.x)*k/d,a.z+(b.z-a.z)*k/d))return
    }
    if(other?.name==='block'&&other.u>.08&&other.u<.77&&abs(angle(root.rotation.y,bearing(b,a)))<1.28){
      stats.blocks++
      sound('parry')
      return
    }
    if(!other)other=opponent(root)
    other.age=0
    other.damage+=kick?2:1
    const down=other.damage>=3
    if(down){other.damage=0;stats.falls++}
    other.alert=true
    if(other===self){stats.taken++;buffer=null}
    else stats.hits++
    play(other,down?'down':'hit',f.name==='cross')
    other.wait=.38
    sound('strike',kick?1.2:.87)
  }
  function advance(f,dt){
    const local=f===self,move=f.name
    f.age+=dt
    if(f.age>4)f.damage=0
    if(move==='guard')return
    const prev=f.u
    f.u=min(1,f.u+dt/(lengths[move]*(local||!strike[move]?1:1.29)))
    if(move==='block'&&local&&blocking&&prev<=.6)f.u=min(f.u,.6)
    if(move==='down'&&prev<.165&&f.u>=.165)sound('strike',1.4)
    if(strike[move]&&prev<.2&&f.range===undefined){
      const target=local?nearest(me.rotation.y,1.63):me
      if(target)f.range=distance(f.root.position,target.position)
    }
    if(strike[move]&&prev<.22&&f.u>=.22)sound('swing')
    if(strike[move]&&!f.spent&&prev>=strike[move]){
      f.spent=true
      const root=local?nearest(me.rotation.y,1.63):me
      if(root&&(local||active&&self.name!=='down'))impact(f,local?npcs.get(root):self,root)
    }
    if(f.u>=1){
      play(f,'guard')
      if(local&&buffer?.until>=clock&&(buffer.move!=='block'||blocking))command(buffer.move,buffer.side)
      else if(local&&blocking)command('block')
      if(local)buffer=null
      if(!local&&move==='down'){f.alert=false;f.age=0}
    }
  }
  function tick(dt,yaw){
    clock+=dt
    if(active){
      self.weight=min(1,self.weight+dt*7)
      advance(self,dt)
      const target=nearest(yaw,2.1),face=target?bearing(p,target.position):yaw
      if(target&&distance(p,target.position)<1.55&&clear((p.x+target.position.x)/2,(p.z+target.position.z)/2)){
        // Square up on approach, but never counter until actually hit.
        const f=opponent(target)
        if(!f.alert)f.age=0
      }
      if(!locked())me.rotation.y+=clamp(angle(me.rotation.y,face),-dt*13,dt*13)
    }else self.weight=max(0,self.weight-dt*6)
    for(const [root,f] of npcs){
      const q=root.position,d=distance(p,q)
      if(!root.visible||d>74||root.parent?.visible===false||root.marketActor&&!market().includes(root)){root.combat=null;npcs.delete(root);continue}
      advance(f,dt)
      const engaged=active&&d<2&&f.age<6
      if(f.alert&&f.name==='guard'&&engaged&&(f.wait-=dt)<=0&&d<1.26&&self.name!=='down'){
        const move=['jab','cross','kick','block'][f.count++%4]
        play(f,d>1.06&&move!=='block'?'kick':move)
        f.wait=.49
      }
      const leaving=f.name==='guard'&&!engaged
      if(f.name!=='down'){
        const delta=angle(root.rotation.y,leaving?f.home:bearing(q,p))
        root.rotation.y+=clamp(delta,-dt*6,dt*6)
        if(leaving&&abs(delta)>.08){f.weight=max(.05,f.weight-dt*4)}
        else f.weight=clamp(f.weight+dt*(leaving?-5:10),0,1)
      }else f.weight=min(1,f.weight+dt*10)
      root.combat=state(f)
      if(!root.combat)npcs.delete(root)
    }
  }
  function react(root,down){
    const f=opponent(root)
    if(f.name!=='down')play(f,down?'down':'hit')
  }
  return {command,tick,cancel,react,
    toggle(){
      active=!active
      blocking=false;buffer=null
      if(!active)play(self,'guard')
    },
    get active(){return active},get locked(){return locked()},
    get pose(){return state(self)},
    get speed(){return self.name==='guard'?1.85:self.name==='block'?.84:0},
    get slide(){return self.name==='dodge'?(self.mirror?-1:1)*2.6*sin(Math.PI*self.u):0},
    get stats(){return {...stats,active,pose:state(self)}}
  }
}
