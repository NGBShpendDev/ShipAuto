import {registerHooks} from 'node:module'
import {readFile} from 'node:fs/promises'
import {test} from 'node:test'
import assert from 'node:assert/strict'

registerHooks({resolve(id,context,next){
  return next(id==='three'?new URL('../vendor/three.module.js',import.meta.url).href:id,context)
}})
globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({})
const T=await import('three')
const {GLTFLoader}=await import('../vendor/loaders/GLTFLoader.js')
const {Rig}=await import('../assets/openape/art/hero/rig.js')
const {apeMotion,locomotion}=await import('../src/characters/locomotion.js')
const {rigHava,residentMotion}=await import('../src/characters/residents.js')

async function load(id){
  const bytes=await readFile(new URL('../assets/'+id+'.glb',import.meta.url))
  const {scene:root,animations}=await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
  return {root,animations}
}
const position=(root,name)=>root.getObjectByName(name).getWorldPosition(new T.Vector3())

for(const id of ['openape/art/hero/ape','openape/razz']){
  test(id+' keeps planted ankles as the chest and shoulders move',async()=>{
    const {root}=await load(id),rig=new Rig(root),move=apeMotion(rig,root)
    const shoulders=[],ankles=[],chest=[],arms=[]
    for(let i=0;i<360;i++){
      move(1/60,i/60,{speed:0})
      root.updateMatrixWorld(true)
      shoulders.push(position(root,'upperarm_l').y-position(root,'upperarm_r').y)
      ankles.push(position(root,'foot_l'))
      chest.push(rig.bones.spine_04.quaternion.clone())
      arms.push(position(root,'hand_l').z)
    }
    const span=values=>Math.max(...values)-Math.min(...values)
    assert(span(shoulders)>.019)
    assert(Math.max(...chest.map(q=>q.angleTo(chest[0])))>.03)
    assert(span(arms)>.05)
    assert(Math.max(...ankles.map(p=>p.distanceTo(ankles[0])))<.005)
    let contacts=0
    for(let i=0;i<300;i++){
      const speed=i<90?2.92:i<240?6.9:0
      if(move(1/60,i/60,{speed,turnRate:i>180?2:0,floor:()=>0}))contacts++
      root.updateMatrixWorld(true)
      for(const b of rig.list)assert(b.matrixWorld.elements.every(Number.isFinite))
    }
    assert(contacts>10&&contacts<16)
  })
}

test('footfalls suspend in air and resume with one landing',()=>{
  const sample=locomotion(1)
  for(let i=0;i<45;i++){
    const f=sample(1/60,i/60,{speed:5,airborne:true,vertical:5-i*.25,clearance:.45})
    assert(!f.contact)
  }
  assert(sample(1/60,.75,{speed:0}).contact)
  for(let i=46;i<120;i++)assert(!sample(1/60,i/60,{speed:0}).contact)
})

test('Sage returns to idle after waving and bowing',async()=>{
  const model=await load('openape/sage'),move=residentMotion(model,2.3)
  for(let i=0;i<1080;i++){
    const t=i/60,near=t%10<5
    move(1/60,t,{look:near?.24:null,distance:near?3:9})
    if(t%10>4){
      for(const side of ['Left','Right']){
        const hand=position(model.root,side+'Hand'),arm=position(model.root,side+'Arm')
        assert(hand.y<arm.y-.25,'return from gesture at '+t)
      }
    }
  }
})

test('Hava follows the player with her upper body and planted boots',async()=>{
  const model=await load('collection/hava')
  rigHava(model.root)
  const skin=model.root.getObjectByName('Hava2'),move=residentMotion(model,1.7)
  const p=skin.geometry.attributes.position
  const boot=Array.from(p.array).findIndex((v,i)=>i%3===1&&v<.025)
  const index=(boot-1)/3
  assert(index>=0)
  const point=new T.Vector3().fromBufferAttribute(p,index)
  for(let i=0;i<100;i++)move(1/60,i/60,{distance:2,look:.65})
  model.root.updateMatrixWorld(true)
  assert(model.root.getObjectByName('Head').rotation.y>.18)
  assert(skin.applyBoneTransform(index,point.clone()).distanceTo(point)<1e-5)
})

test('capture loops close on every channel and share left and right strike times',async()=>{
  const {default:takes}=await import('../assets/motion/takes.js')
  for(const name of ['quiet','watch','wait','walk','brisk','jog','run']){
    const c=takes[name].channels
    for(const [key,a] of Object.entries(c)){
      assert.equal(a.length,c.yaw.length)
      assert(a.every(Number.isFinite))
      assert.equal(a.at(-1),a[0],name+' '+key)
    }
    if(['walk','brisk','jog','run'].includes(name)){
      const half=(c.lz.length-1)/2
      assert(c.lz[0]>c.rz[0]&&c.rz[half]>c.lz[half])
      assert(c.llift[0]<260&&c.rlift[half]<260)
    }
  }
})

test('walk, sprint, stop and restart blend continuously at game acceleration',()=>{
  const sample=locomotion(3.9)
  let speed=0,prev
  const lifts=[],elbows=[]
  for(let i=0;i<540;i++){
    const target=i<60?0:i<150?2.92:i<270?6.9:i<360?0:i<430?6.9:0
    speed+=(target-speed)*(1-Math.exp(-(target?10:14)/60))
    const f=sample(1/60,i/60,{speed})
    for(const [j,leg] of f.limbs.entries()){
      if(prev){
        assert(Math.abs(leg.elbow-prev[j].elbow)<.26,'elbow at '+i)
        assert(Math.abs(leg.lift-prev[j].lift)<.1,'ankle at '+i)
        assert(Math.abs(leg.z-prev[j].z)<.16,'stride at '+i)
      }
      if(i>=210&&i<270){
        lifts.push(leg.lift)
        elbows.push(leg.elbow)
      }
      if(i>=510)assert(leg.lift<.001)
    }
    prev=f.limbs.map(l=>({...l}))
  }
  assert(Math.max(...lifts)>.35)
  assert(Math.min(...elbows)<-1.4)
})

test('standing actors have independent timing with both feet planted',()=>{
  const a=locomotion(.7),b=locomotion(3.9)
  let difference=0
  for(let i=0;i<600;i++){
    const f=a(1/60,i/60,{}),g=b(1/60,i/60,{})
    difference+=Math.abs(f.gaze-g.gaze)
    for(const l of [...f.limbs,...g.limbs])assert.equal(l.lift,0)
  }
  assert(difference/600>.05)
})

test('fitted humans stride at different heights without moving their gameplay roots',async()=>{
  const {actor}=await import('../src/characters/actor.js')
  const {initial}=await import('../src/characters/catalog.js')
  const scene=new T.Scene()
  for(const frame of [0,1]){
    const player=actor(scene,null,{...initial('human'),frame,height:frame?10:90})
    const heights=[]
    for(let i=0;i<300;i++){
      const speed=i<60?0:i<120?1.7:i<240?6.9:0
      const p=player.root.position
      p.z+=speed/60
      const before=p.clone()
      player.motion(1/60,i/60,{speed,floor:()=>0})
      assert(p.equals(before))
      const y=position(player.root,'foot_l').y
      assert(Number.isFinite(y))
      heights.push(y)
    }
    assert(Math.max(...heights.slice(120,240))>heights[0]+.24)
    assert(Math.abs(heights.at(-1)-heights[0])<.01)
    player.dispose()
  }
})

test('Fadil layers standing capture onto his counter animation without accumulating offsets',async()=>{
  const model=await load('collection/fadil')
  const move=residentMotion(model,4.1)
  const head=model.root.getObjectByName('mixamorigHead')
  move(1/60,1,{distance:8,look:null})
  const first=head.quaternion.clone()
  for(let i=0;i<90;i++)move(1/60,1+i/60,{distance:2,look:-.7})
  const turned=head.quaternion.clone()
  assert(turned.angleTo(first)>.12)
  for(let i=0;i<60;i++)move(0,1+89/60,{distance:2,look:-.7})
  assert(turned.angleTo(head.quaternion)<1e-5)
})

const {jumpSpeed,gravity}=await import('../src/characters/maneuvers.js')

test('jump cuts have ordered toe-off, apex and grounded first contact',async()=>{
  const {default:takes}=await import('../assets/motion/takes.js')
  for(const name of ['jump','bound','leap','airTurn']){
    const {flight:[off,apex,land],channels:c}=takes[name]
    assert(0<off&&off<apex&&apex<land&&land<1)
    const i=Math.round(land*(c.sink.length-1))
    assert.equal(Math.min(c.llift[i],c.rlift[i]),0)
    assert(Math.max(...c.sink.slice(i,i+14))>c.sink[i])
  }
})

test('the three takeoffs respond to speed, suspend steps, land once and recover',()=>{
  const peaks=[]
  for(const speed of [0,2.92,6.9]){
    const move=locomotion(2),dt=1/60
    for(let i=0;i<90;i++)move(dt,i*dt,{speed})
    let vertical=jumpSpeed,clearance=.002,apex,contact
    for(let i=0;i<60;i++){
      vertical-=gravity*dt
      clearance=Math.max(0,clearance+vertical*dt)
      const f=move(dt,1.5+i*dt,{speed,vertical,clearance,airborne:clearance>0})
      if(clearance===0){
        assert(f.contact)
        assert(Math.min(...f.limbs.map(l=>l.lift))<.001)
        contact=f.sink
        break
      }
      assert(!f.contact)
      assert(f.drop<=clearance)
      if(!apex&&vertical<0)apex=Math.max(...f.limbs.map(l=>l.lift))
    }
    peaks.push(apex)
    let compression=0
    for(let i=0;i<90;i++){
      const f=move(dt,2.2+i*dt,{speed:0})
      assert(!f.contact)
      if(i<12)compression=Math.max(compression,f.sink)
      if(i>75)assert(f.sink<.06&&f.limbs.every(l=>l.lift<.001))
    }
    assert(compression>contact+.03)
  }
  assert(peaks[0]<peaks[1]&&peaks[1]<peaks[2])
})

test('interrupting landing with another sprint jump retains the last pose',()=>{
  for(let offset=0;offset<20;offset++){
    const move=locomotion(1.2),dt=1/60
    for(let i=0;i<90+offset;i++)move(dt,i*dt,{speed:6.9})
    let previous
    for(let jump=0;jump<2;jump++){
      let vertical=jumpSpeed,clearance=.002
      while(clearance>0){
        vertical-=gravity*dt
        clearance=Math.max(0,clearance+vertical*dt)
        const f=move(dt,2+jump*.7+(jumpSpeed-vertical)/gravity,
          {speed:6.9,vertical,clearance,airborne:clearance>0})
        for(const [i,l] of f.limbs.entries()){
          if(!previous)continue
          assert(Math.abs(previous[i].elbow-l.elbow)<.28)
          assert(Math.abs(previous[i].z-l.z)<.17)
        }
        previous=f.limbs.map(l=>({...l}))
      }
    }
  }
})

test('pivots mirror the supporting foot, while cuts and reversals blend back to the stride',()=>{
  for(const [speed,error] of [[0,1.5],[2.92,1.5],[6.9,1.5],[2.92,Math.PI]]){
    const left=locomotion(1),right=locomotion(1)
    let turn=error,peak=0
    for(let i=0;i<100;i++){
      const rate=Math.min(turn*10,6)
      const l=left(1/60,i/60,{speed,turnRate:rate,headingError:turn})
      const r=right(1/60,i/60,{speed,turnRate:-rate,headingError:-turn})
      turn-=rate/60
      const toe=l.limbs[0].toe
      assert(Math.abs(toe+r.limbs[1].toe)<1e-8)
      peak=Math.max(peak,Math.abs(toe))
      if(i>80)assert.equal(toe,0)
    }
    assert(peak>.03)
  }
})

test('remote height packets drive the airborne turn through a single landing',()=>{
  const straight=locomotion(.4),turning=locomotion(.4)
  let height=0,twist=0,contacts=0
  for(let i=0;i<75;i++){
    if(i%3===0){
      const t=(i+1)/60
      height=Math.max(0,jumpSpeed*t-.5*gravity*t*t)
    }
    const state={speed:0,airborne:height>0,clearance:height}
    const a=straight(1/60,i/60,state)
    const b=turning(1/60,i/60,{...state,turnRate:i<28?4:0})
    if(b.contact){
      contacts++
      assert.equal(height,0)
    }
    if(height>0)twist=Math.max(twist,Math.abs(a.twist-b.twist))
    assert(Number.isFinite(b.sink)&&b.drop<=height)
  }
  assert(twist>.06)
  assert.equal(contacts,1)
})
