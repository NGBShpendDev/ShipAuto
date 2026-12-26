import * as T from 'three'
import {personalCar} from '../collection.js'
import {fleet} from '../fleet.js'
import {ride} from '../commuterMotion.js'
import {occupant,trafficDriver} from '../occupant.js'
import {clamp,angle} from '../layout.js'

const colors=['#56f6e1','#ff6876']
function badge(name,i){
  const canvas=document.createElement('canvas')
  canvas.width=256;canvas.height=64
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#06121bee';ctx.fillRect(0,0,256,64)
  ctx.fillStyle=colors[i];ctx.fillRect(0,0,12,64)
  ctx.font='italic 900 39px system-ui';ctx.textAlign='center'
  ctx.fillText(name.toUpperCase(),132,47)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const sprite=new T.Sprite(new T.SpriteMaterial({map,transparent:true,toneMapped:false,depthWrite:false}))
  sprite.name=name
  return sprite
}

// Store wingtip history in world space, so the wake follows the line
// through a turn instead of rotating rigidly with the aircraft.
function wake(color){
  const geometry=new T.BufferGeometry(),n=42
  const attr=new T.BufferAttribute(new Float32Array(n*4*3),3)
  const rgba=new T.BufferAttribute(new Float32Array(n*4*4),4)
  const indices=[],tint=new T.Color(color)
  for(let i=0;i<n;i++){
    for(let j=0;j<4;j++)rgba.setXYZW(i*4+j,tint.r,tint.g,tint.b,.66*(1-i/n)**1.5)
    if(i)for(const start of [i*4,i*4+2])indices.push(start-4,start,start+1,start+1,start-3,start-4)
  }
  geometry.setIndex(indices)
  geometry.setAttribute('position',attr);geometry.setAttribute('color',rgba)
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false}))
  mesh.frustumCulled=false
  const p=new T.Vector3()
  let count=0,last=-1
  return {mesh,draw(model,time,speed){
    if(time-last>.3||time<last||speed<10)count=0
    if(time-last>1/60||!count){
      attr.array.copyWithin(12,0,-12)
      count=Math.min(count+1,n);last=time
    }
    for(let j=0;j<4;j++){
      p.set((j<2?-1:1)*model.spec.flight.span*.41,.87+(j%2)*.125,.7).applyQuaternion(model.quaternion).add(model.position)
      attr.setXYZ(j,p.x,p.y,p.z)
    }
    attr.needsUpdate=true
    geometry.setDrawRange(0,(count-1)*12)
  }}
}

function opponent(game,r,i){
  const spec=fleet.find(v=>v.id===r.car),model=personalCar(spec)
  const group=new T.Group(),tag=badge(r.name,i)
  const driver=occupant(game.raceDriver(i),i)
  driver.position.copy(model.cabin.eye);driver.position.y-=.038
  model.add(driver)
  const hands=trafficDriver(driver,model.cabin.wheel)
  const chassis=spec.flight?null:ride(spec,model,model.wheels)
  const streak=spec.flight?wake(colors[i]):null
  group.name='Rival · '+r.name+' · '+spec.name
  group.add(model,tag)
  if(streak)group.add(streak.mesh)
  let last=-1
  const v={signal:0,crashes:0,blinkAt:0}
  function draw(state,pose,time,distance){
    const dt=time<last||time-last>.3?0:time-last
    last=time
    group.visible=distance<158
    if(!group.visible){last=-1;return}
    Object.assign(v,pose,{braking:state.braking})
    const {x,z,yaw,speed,lift}=pose
    let suspension
    if(chassis){
      suspension=chassis(v,time,game.map.ground)
      if(dt>0)game.raceTires({springs:suspension.contacts,speed,spin:0,drive:0,slide:Math.abs(state.slip)*2.45},dt,i)
    }else{
      model.position.set(x,game.map.ground(x,z)+lift,z)
      model.rotation.set(pose.nose,yaw,pose.bank,'YXZ')
      model.flight.height=lift
      model.flight.animate(dt,true)
      streak.draw(model,time,speed)
    }
    driver.visible=distance<45
    Object.assign(model.cabin,{steer:pose.steer,speed,braking:state.braking,lights:true})
    model.cabin.update(dt,false)
    if(driver.visible)hands(time,pose.steer,state.braking,suspension)
    tag.position.copy(model.position)
    tag.position.y+=spec.flight?2.9:2.1
    tag.visible=distance<88&&distance>4
    const scale=clamp(distance*.024,.35,1.46)
    tag.scale.set(scale*4,scale,1)
  }
  return {group,model,draw,color:colors[i],v}
}

export function opposition(game,root,racing){
  const pool=new Map(),entries=[]
  const ladder=document.createElement('div')
  ladder.className='raceOrder'
  document.querySelector('#hud header').append(ladder)
  const rows=Array.from({length:3},()=>{
    const row=document.createElement('div')
    row.append(document.createElement('b'),document.createElement('span'),document.createElement('small'))
    ladder.append(row)
    return row
  })
  let track,field,course,rank,near,progress,shown=-1
  function clear(){
    for(const e of entries)root.remove(e.group)
    entries.length=0
    field=near=null;ladder.hidden=true
  }
  clear()
  function reset(c,f){
    clear()
    if(!f)return
    course=c
    track=racing.track(c)
    shown=-1
    f.cars.forEach((r,i)=>{
      const key=i+r.car
      if(!pool.has(key))pool.set(key,opponent(game,r,i))
      const entry=pool.get(key)
      entry.group.visible=false
      entries.push(entry);root.add(entry.group)
    })
  }
  function sync(f){
    if(!f)return
    field={...f,cars:f.cars.map(v=>({...v}))}
    ladder.hidden=false
  }
  function order(){
    const racers=field.cars.map((r,i)=>({s:r.s,name:r.name,color:colors[i],done:r.finish!=null}))
    const self={s:progress,name:'You',color:'#ffca45'}
    racers.push(self)
    racers.sort((a,b)=>b.s-a.s)
    rank=racers.indexOf(self)+1
    racers.forEach((r,i)=>{
      const row=rows[i],diff=Math.round(r.s-progress)
      row.style.color=r.color
      row.children[0].textContent=i+1
      row.children[1].textContent=r.name
      row.children[2].textContent=r===self?field.pro?'PRO':'CLUB':r.done?'FINISH':(diff>0?'+':'')+diff+' m'
    })
  }
  function tick(ms,next){
    if(!field)return
    const p=game.pose()
    racing.advance(course,field,ms,p,next)
    const t=field.tick/40
    progress=racing.project(track,p,next).s
    if(t-shown>.08||t<shown){order();shown=t}
    near=null
    field.cars.forEach((r,i)=>{
      const e=entries[i],v=racing.pose(track,r)
      const dx=v.x-p.x,dz=v.z-p.z,d=Math.hypot(dx,dz,v.lift-(p.lift||0))
      if(r.finish!=null){
        // Clear the finish line and coast out of the gate.
        const coast=(ms-r.finish)/1000
        if(coast>1.25){e.group.visible=false;return}
        v.x-=Math.sin(v.yaw)*v.speed*coast;v.z-=Math.cos(v.yaw)*v.speed*coast
      }
      e.draw(r,v,t,d)
      if(d<26&&(!near||d<near.dist))near={dist:d,id:r.car,speed:r.speed,pan:clamp((dx*Math.cos(p.yaw)-dz*Math.sin(p.yaw))/9,-1,1)}
    })
  }
  function radar(ctx){
    for(const {group,model,color} of entries)if(group.visible){
      ctx.fillStyle=color;ctx.beginPath();ctx.arc(model.position.x,model.position.z,1.9,0,Math.PI*2);ctx.fill()
    }
  }
  // Bumper contact scrubs closing speed. The server steers rivals out of
  // a blocked lane, so holding the racing line can force an outside pass.
  function contact(model,d,dt){
    if(!field)return
    const a=model.rotation.y
    for(const e of entries){
      if(!e.group.visible||!Number.isFinite(e.v.x))continue
      const v=e.v,dx=v.x-model.position.x,dz=v.z-model.position.z
      if(Math.abs(v.lift-(model.flight?.height||0))>2.1)continue
      const front=-dx*Math.sin(a)-dz*Math.cos(a),side=dx*Math.cos(a)-dz*Math.sin(a)
      const width=track.wing?5.2:2.04
      if(front<0||front>5.1||Math.abs(side)>width)continue
      const closing=d.speed-v.speed*Math.cos(angle(a,v.yaw))
      if(closing<=0)continue
      if(front>3.4)d.speed-=Math.min(closing,Math.max(0,d.speed+2))
      else{
        d.speed-=Math.min(closing,dt*8)
        d.yawRate+=Math.sign(side)*dt*2
      }
    }
  }
  return {reset,sync,clear,tick,radar,contact,get rank(){return rank},get near(){return near}}
}
