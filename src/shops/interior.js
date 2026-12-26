import * as T from 'three'
import {actor} from '../characters/actor.js'
import {joint,box,ring,finish} from '../characters/shapes.js'
import {applyPreset,initial} from '../characters/catalog.js'
import {icon} from '../characters/icons.js'
import {contact} from '../detail.js'
import {effect,footstep} from '../foley.js'
import {storage} from '../home/account.js'
import {balance,owns} from './stock.js'
import {floorPlan} from './floor.js'
import {decorate} from './decor.js'

const {sin,cos,PI,hypot,atan2}=Math
const {clamp,damp,smoothstep}=T.MathUtils
const delta=(a,b)=>atan2(sin(b-a),cos(b-a))
const still=()=>0

function employee(scene,source,name,x,z,top,color){
  const look=initial('human')
  applyPreset(look,name)
  Object.assign(look,{top,topColor:color,bottom:2,bottomColor:1,shoes:5,shoeColor:1,wrist:1})
  const npc=actor(scene,source,look)
  npc.root.position.set(x,0,z)
  npc.root.name=name
  npc.shadow=contact(npc.root,1.35,.8)
  return npc
}

function seatPose(f){
  f.sink=.368
  f.lean=.01
  f.yaw=f.twist=f.roll=f.shift=0
  for(const l of f.limbs){
    Object.assign(l,{z:.465,lift:.15,x:l.s*.125,pitch:0,spread:.21,elbow:-1.38,arm:-.22,curl:.47})
  }
}

function barberTools(assistant){
  const {bones,rig:{rest}}=assistant
  const grip=side=>{
    const g=joint(bones['hand_'+side])
    g.position.subVectors(rest['middle_01_'+side],rest['hand_'+side])
    return g
  }
  const comb=grip('l')
  box(comb,'#472b1e',0,0,0,.018,.013,.178)
  for(let i=0;i<16;i++)box(comb,'#472b1e',0,.018,.01*i-.066,.006,.034,.004)
  finish(comb)
  const shears=grip('r'),blades=[]
  for(const side of [-1,1]){
    const g=joint(shears,0,0,.046)
    ring(g,'#dbab64',0,0,-.048,.018,.014,.0028).rotation.x=PI/2
    box(g,'#c5d5db',0,0,.023,.009,.005,.123)
    finish(g)
    blades.push(g)
  }
  return (time,cutting)=>{
    const angle=cutting?.19+.17*sin(time*18):.21
    blades[0].rotation.y=angle;blades[1].rotation.y=-angle
  }
}

export function interior(game,store){
  const plan=floorPlan(store),{host,barber,index}=plan
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.035,48)
  scene.background=new T.Color('#292421')
  const decor=decorate(scene,store,plan,game.low)
  const person=actor(scene,game.source,game.look())
  // A first-person view still needs the customer's body in the mirror.
  const reflect=decor.mirror.onBeforeRender
  decor.mirror.onBeforeRender=function(...args){
    const visible=person.root.visible,front=decor.front.visible
    person.root.visible=decor.front.visible=true
    try{reflect.apply(this,args)}finally{person.root.visible=visible;decor.front.visible=front}
  }
  person.shadow=contact(person.root,1.32,.91,.87)
  const staff=employee(scene,game.source,host,0,-4.58,barber?7:4,barber?1:2)
  const assistant=employee(scene,game.source,barber?['Dren','Arben','Luan'][index]:['Hana','Nora','Elira'][index],
    barber?3.49:-4.52,barber?-1.94:.59,barber?4:7,barber?2:4)
  const snip=barber?barberTools(assistant):null
  const p=person.root.position
  p.set(0,0,3.44)
  person.root.rotation.y=PI
  const visitors=new Map(),held=new Set()
  let yaw=0,pitch=.187,first=false,time=0,notice=0,drag,trial,fit,last=0,previous,closed=false
  let vx=0,vz=0,reaction=0,focusStation,staffGesture=0,shownLook=game.look()
  const dialog=document.createElement('dialog')
  dialog.id='shopFloor'
  dialog.dataset.shop=store.kind
  dialog.style.setProperty('--shop-color',store.color)
  dialog.setAttribute('aria-label',store.title+' · '+store.city)
  dialog.innerHTML=`<div class="shop-sign">${icon(store.icon)}<div><strong>${store.title}</strong><small>${store.city} · ${store.label}</small></div></div>
    <div class="shop-wallet"><span></span><output></output><button data-floor="exit">Exit <kbd>Esc</kbd></button></div>
    <section class="shop-talk" aria-live="polite"><b></b><span lang="en"></span><span lang="sq"></span></section>
    <section class="shop-trial" hidden><span></span><button data-floor="review">Review <kbd>R</kbd></button><button data-floor="undo">Undo <kbd>X</kbd></button></section>
    <button class="shop-use" data-floor="use" hidden><kbd>E</kbd> <span></span></button>
    <div class="shop-guide"><kbd>WASD</kbd> Move　 Drag or <kbd>← →</kbd> Look　 <kbd>V</kbd> View　 <kbd>C</kbd> Wardrobe</div>`
  document.body.append(dialog)
  document.body.classList.add('shopping')
  dialog.showModal()
  dialog.tabIndex=-1
  dialog.focus()
  const $=s=>dialog.querySelector(s)
  function say(en,sq,duration=5.5){
    $('.shop-talk b').textContent=host
    $('.shop-talk [lang=en]').textContent=en
    $('.shop-talk [lang=sq]').textContent=sq
    $('.shop-talk').hidden=false
    notice=duration
    staffGesture=1.25
  }
  const ape=()=>game.look().model==='ape'
  if(!barber)say('Welcome to '+store.label+'! Outfits on the left, exclusive gear on the right.',
    'Mirë se erdhe në '+store.label+'! Veshjet majtas, aksesorët ekskluzivë djathtas.')
  else if(ape())say('Welcome! We’ll leave your fur as it is. Try the gear at the desk.',
    'Mirë se erdhe! Gëzofin po ta lëmë siç është. Provo aksesorët te banaku.')
  else say('Sit down for a haircut or a beard trim. You can try colors too.',
    'Ulu të t’i presim flokët a të ta rregullojmë mjekrën. Mund të provosh edhe ngjyra.')
  effect('steel',.56)
  const resetMotion=()=>{held.clear();vx=vz=0;drag=null}
  const lookAt=(dx,dy)=>{
    yaw-=dx*.005*game.sensitivity()
    pitch=clamp(pitch+dy*.003,-.22,.64)
  }
  dialog.onpointerdown=e=>{
    if(e.target.closest('button'))return
    drag=e.pointerId
    dialog.setPointerCapture(drag)
  }
  dialog.onpointermove=e=>{if(drag===e.pointerId)lookAt(e.movementX,e.movementY)}
  dialog.onlostpointercapture=()=>{drag=null}
  dialog.oncancel=e=>{e.preventDefault();leave()}
  const blur=()=>resetMotion()
  window.addEventListener('blur',blur)
  dialog.onkeyup=e=>held.delete(e.code)
  dialog.onkeydown=e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return
    if(e.code==='Tab'||e.code==='Enter'||e.code==='Space')return
    e.stopPropagation()
    e.preventDefault()
    if(e.repeat)return
    held.add(e.code)
    action(e.code)
  }
  function action(code){
    const e={code}
    if(e.code==='KeyE')use()
    if(e.code==='KeyV')first=!first
    if(e.code==='KeyC'){resetMotion();undo();game.customize(null,element=>fitting(element,false))}
    if(e.code==='KeyR'&&trial)review()
    if(e.code==='KeyX')undo()
    if(e.code==='Escape')leave()
  }
  dialog.onclick=e=>{
    const op=e.target.closest('[data-floor]')?.dataset.floor
    if(op==='exit')leave()
    if(op==='use')use()
    if(op==='review')review()
    if(op==='undo')undo()
  }
  function undo(){
    trial=null
    $('.shop-trial').hidden=true
    syncLook()
  }
  function syncLook(){
    const look=trial?.look||game.look()
    if(look!==shownLook){
      person.wear(look)
      shownLook=look
    }
  }
  function review(){
    if(trial)browse(trial.tab,trial.index)
  }
  function use(){
    const station=plan.nearest(p)
    if(!station||fit)return
    if(station.id==='door')return leave()
    if(barber&&ape()&&station.id!=='service'){
      say('I only cut human hair. Press C to change character or try the gear at the desk.',
        'Unë qeth vetëm njerëz. Shtyp C për të ndërruar personazhin ose provo aksesorët te banaku.')
      return
    }
    browse(barber&&ape()?'Gear':station.tab,undefined,station.id)
  }
  function browse(tab,index,id){
    resetMotion()
    undo()
    notice=0
    const salon=barber&&!ape()
    game.customize({...store,kind:salon?'barber':'clothing',tab,index,xp:game.xp,
      fitting:element=>fitting(element,salon,id)})
  }
  function fitting(element,salon,id){
    const original=p.clone(),heading=person.root.rotation.y
    const chair=salon?decor.chairs[id==='trim'?0:1]:null
    const state=fit={chair,full:!salon,angle:salon?0:-.24,zoom:1,element,look:game.look()}
    if(chair)p.copy(chair.position)
    else p.set(0,0,.22)
    let keep=null,pointer
    dialog.classList.add('at-counter')
    const rotate=amount=>{state.angle+=amount}
    const scale=factor=>{state.zoom=clamp(state.zoom*factor,.85,2)}
    element.onpointerdown=e=>{
      if(e.target.closest('button'))return
      pointer=e.pointerId;element.setPointerCapture(pointer)
    }
    element.onlostpointercapture=()=>{pointer=null}
    element.onpointermove=e=>{if(e.pointerId===pointer)rotate(e.movementX*.014)}
    element.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.0015))}
    return {
      change(look){state.look={...look}},
      showItem(slot,yaw){state.slot=slot;state.angle=yaw},
      focus(mode){state.full=mode==='full';state.zoom=1},
      rotate:d=>rotate(d*PI/4),scale,frame(){},
      walk:salon?null:choice=>{keep={...choice,look:state.look}},
      purchased(name){
        reaction=1.85
        effect('xp',.72)
        if(salon)say('That suits you. Come back any time.','Po të rri mirë. Hajde kur të duash.')
        else say(name+' is yours. Find it in your wardrobe.',name+' është në garderobën tënde.')
      },
      dispose(){
        if(chair)chair.rotation.y=0
        p.copy(original);person.root.rotation.y=heading
        fit=null;trial=keep
        dialog.classList.remove('at-counter')
        if(trial){
          const {item}=trial
          $('.shop-trial span').textContent='Preview · '+item.name+(owns(game.profile(),item.id)?'':' · €'+item.price)
          $('.shop-trial').hidden=false
          say('Check the mirror. Press R to review or X to change back.',
            'Shiko në pasqyrë. Shtyp R për ta parë prapë ose X për t’u kthyer si më parë.')
        }
        syncLook()
        resetMotion()
      }
    }
  }
  function leave(){
    if(closed)return
    closed=true
    if(game.wardrobe.active)game.wardrobe.close()
    game.send({action:'shop'})
    resetMotion()
    window.removeEventListener('blur',blur)
    document.body.classList.remove('shopping')
    dialog.close();dialog.remove()
    for(const a of [person,staff,assistant,...visitors.values()])a.dispose()
    decor.dispose()
    effect('latch',.62)
    game.exit()
  }
  const key=k=>Number(held.has(k))
  function move(dt){
    yaw+=(key('ArrowLeft')-key('ArrowRight'))*2.12*dt
    const pad=game.pad?.()
    if(pad)lookAt(pad.rx*dt*450,pad.ry*dt*450)
    const f=key('KeyW')-key('KeyS')-(pad?.y||0),s=key('KeyD')-key('KeyA')+(pad?.x||0)
    const speed=(key('ShiftLeft')||pad?.down.has('l3')?4.2:2.55)/Math.max(1,hypot(f,s))
    vx=damp(vx,(s*cos(yaw)-f*sin(yaw))*speed,15,dt)
    vz=damp(vz,(-s*sin(yaw)-f*cos(yaw))*speed,15,dt)
    const x=p.x,z=p.z
    for(let i=0;i<4;i++){
      const dx=vx*dt/4,dz=vz*dt/4
      const clear=(x,z)=>plan.clear(x,z)&&hypot(assistant.root.position.x-x,assistant.root.position.z-z)>.55
      if(clear(p.x+dx,p.z))p.x+=dx
      if(clear(p.x,p.z+dz))p.z+=dz
    }
    const motion=hypot(p.x-x,p.z-z)/dt
    const turn=motion>.12?clamp(delta(person.root.rotation.y,atan2(p.x-x,p.z-z))*14,-10,10):0
    person.root.rotation.y+=turn*dt
    if(person.motion(dt,time,{speed:motion,turnRate:turn,floor:still}))footstep(false)
    if(p.z>5.51&&Math.abs(p.x)<.81&&vz>.22)leave()
    return motion
  }
  function workers(dt){
    staffGesture-=dt;reaction-=dt
    const facing=clamp(atan2(p.x,p.z+4.58),-1,1)
    staff.motion(dt,time,{speed:0,lookYaw:facing,pose(f){
      const wave=smoothstep(staffGesture,0,.33)*(1-smoothstep(staffGesture,.95,1.25))
      f.nod+=wave*.105*sin(time*6)
      const [left,right]=f.limbs
      left.arm=-.35;left.elbow=-1.11;left.across=-.2
      right.arm=-.3-.92*wave;right.elbow=-1.02-.63*wave;right.spread=.17+.52*wave
      right.wrist=.27*wave*sin(15*time)
    }})
    const chair=fit?.chair,working=chair&&reaction>0
    snip?.(time,working)
    const a=assistant.root
    if(barber){
      const x=chair?.position.x??2.96
      a.position.x=working?damp(a.position.x,x+.39,7,dt):x+.64
      a.position.z=damp(a.position.z,working?-1.63:-1.98,7,dt)
      a.rotation.y=chair?-.69:-.59
    }else{
      a.rotation.y=-1.45
    }
    assistant.motion(dt,time,{speed:0,lookYaw:working?0:clamp(delta(a.rotation.y,atan2(p.x-a.position.x,p.z-a.position.z)),-.62,.62),pose(f){
      const busy=working?1:barber?.13:.59+.31*sin(time*1.5)
      f.lean+=.097*busy
      f.nod+=.14*busy
      for(const l of f.limbs){
        l.arm=-.39-busy*1.02+.076*sin(time*4+l.s)
        l.elbow=-.89+.45*busy+.11*sin((working?18:3)*time+l.s)
        l.across=-.32;l.curl=barber?.89:.45
      }
    }})
  }
  function updateVisitors(dt,motion){
    if(time-last>.075){
      const q=fit?previous:p
      if(q)game.send({action:'shop',kind:store.kind,city:store.city,x:q.x,z:q.z,
        yaw:fit?q.yaw:delta(0,person.root.rotation.y),speed:fit?0:Math.min(5,motion)})
      last=time
    }
    if(!fit)previous={x:p.x,z:p.z,yaw:delta(0,person.root.rotation.y)}
    const group=game.shoppers().filter(v=>v.look&&v.shopping.kind===store.kind&&v.shopping.city===store.city)
    for(const [id,a] of visitors)if(!group.some(v=>v.id===id)){a.dispose();visitors.delete(id)}
    for(const v of group){
      const target=v.shopping
      let a=visitors.get(v.id)
      if(!a){
        a=actor(scene,game.source,v.look)
        a.shadow=contact(a.root,1.28,.82)
        a.root.position.set(target.x,0,target.z)
        a.revision=v.revision
        visitors.set(v.id,a)
      }
      if(v.revision!==a.revision){a.wear(v.look);a.revision=v.revision}
      const t=a.root.position
      t.x=damp(t.x,target.x,14,dt);t.z=damp(t.z,target.z,14,dt)
      a.root.rotation.y+=delta(a.root.rotation.y,target.yaw)*(1-Math.exp(-dt*12))
      a.root.visible=!fit&&hypot(t.x-p.x,t.z-p.z)>.48
      a.motion(dt,time,{speed:target.speed,floor:still})
    }
  }
  function cameraView(){
    const width=innerWidth,height=innerHeight
    camera.clearViewOffset()
    camera.aspect=width/height
    person.root.visible=true
    if(fit){
      const {left,top,width:w,height:h}=fit.element.getBoundingClientRect()
      const seat=!!fit.chair,full=fit.full
      const isApe=fit.look.model==='ape'
      const detail=!full&&({
        neck:[isApe?1.46:person.eyeHeight-.28,.84],
        pack:[isApe?1.31:person.eyeHeight-.39,1.25],
        wrist:[isApe?.94:person.height*.47,1.03]
      })[fit.slot]
      const centre=detail?detail[0]:full?(seat?.74:isApe?.97:person.height*.475):(isApe?1.8:person.eyeHeight-(seat?.41:.035))
      const viewHeight=detail?detail[1]:full?(seat?2.24:2.77):isApe?.76:.648
      const distance=full?3.04:1.52
      camera.fov=2*Math.atan(viewHeight*height/(h*2*distance*fit.zoom))*180/PI
      camera.setViewOffset(width,height,(width-w)/2-left,(height-h)/2-top,width,height)
      camera.position.set(p.x,centre+(full?.18:.025),p.z+distance)
      camera.lookAt(p.x,centre,p.z)
    }else{
      const high=ape()?1.76:person.eyeHeight
      const sx=sin(yaw),sz=cos(yaw)
      let length=3.17
      // Keep the shoulder camera on this side of racks and walls.
      for(let d=.27;d<length;d+=.085){
        if(p.z+sz*d>5.54&&Math.abs(p.x+sx*d)<4.9)continue
        if(!plan.clear(p.x+d*sx,p.z+d*sz,.12)){length=d-.135;break}
      }
      const eye=first||length<.81
      person.root.visible=!eye
      camera.fov=eye?69:61
      const dist=eye?0:length
      const shoulder=eye?0:.3*Math.min(1,length*.53)
      const level=eye?high:1.27
      camera.position.set(p.x+dist*sx+shoulder*sz,level+dist*Math.tan(pitch),p.z+dist*sz-shoulder*sx)
      camera.lookAt(p.x-sx+shoulder*sz,level-Math.tan(pitch),p.z-sz-shoulder*sx)
    }
    decor.front.visible=camera.position.z<5.65
    camera.updateProjectionMatrix()
    game.renderer.render(scene,camera)
  }
  function frame(elapsed){
    if(closed)return
    const dt=clamp(elapsed,.001,.085)
    time+=dt
    const motion=fit||game.wardrobe.active?0:move(dt)
    if(closed)return
    if(fit){
      if(fit.look!==shownLook){shownLook=fit.look;person.wear(shownLook)}
      person.root.rotation.y=fit.angle
      if(fit.chair)fit.chair.rotation.y=fit.angle
      person.motion(dt,time,{speed:0,pose:fit.chair?seatPose:null})
    }else if(!game.wardrobe.active)syncLook()
    workers(dt)
    updateVisitors(dt,motion)
    if(game.wardrobe.active&&!fit)return
    if(!fit){
      const station=plan.nearest(p)
      if(station!==focusStation){
        focusStation=station
        $('.shop-use').hidden=!station
        if(station)$('.shop-use span').textContent=barber&&ape()&&station.id==='service'?'Ask '+host+' about gear':station.label
      }
      notice-=dt
      $('.shop-talk').hidden=notice<=0
      const funds='€'+(storage.wallet?.cash??balance(game.profile(),game.xp())).toLocaleString('en')
      if($('output').textContent!==funds)$('output').textContent=funds
      $('.shop-wallet span').textContent=visitors.size?'Crew · '+(visitors.size+1):''
    }
    cameraView()
  }
  function control({pressed}){
    if(pressed.has('options')||pressed.has('circle'))return leave()
    if(pressed.has('cross'))action('KeyE')
    if(pressed.has('r3'))action('KeyV')
    if(pressed.has('right'))action('KeyC')
    if(pressed.has('square'))action('KeyR')
    if(pressed.has('triangle'))action('KeyX')
  }
  return {frame,leave,control,get stats(){return {city:store.city,kind:store.kind,x:p.x,z:p.z,yaw,station:focusStation?.id,preview:trial?.item.id,
    staff:[staff.root.name,assistant.root.name],visitors:visitors.size,fitting:!!fit,seated:!!fit?.chair}}}
}
