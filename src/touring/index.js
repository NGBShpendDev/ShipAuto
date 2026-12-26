import * as T from 'three'
import {attempt,distance,events,medal,types} from './events.js'
import {survey} from '../field/camera.js'
import {fieldSites} from '../field/atlas.js'
import {stories,assignment,streetRun} from '../life/stories.js'
import {signs as activitySign} from '../phase4/markers.js'
import {front} from '../life/calendar.js'
import {guide} from './guide.js'
import {navigator} from './navigation.js'
import {prefs,colors,applyPrefs} from './prefs.js'
import {roadLine} from './roadline.js'

function groundMark(game){
 const group=new T.Group()
 const material=new T.MeshBasicMaterial({color:0x90ffdb,side:T.DoubleSide,toneMapped:false,depthWrite:false,transparent:true,opacity:.94})
 const ring=new T.Mesh(new T.RingGeometry(.94,1,56),material)
 ring.rotation.x=-Math.PI/2
 const bay=new T.Group()
 for(const s of [-1,1]){
  const bar=new T.Mesh(new T.BoxGeometry(.11,.025,6.8),material)
  bar.position.x=s*1.78;bay.add(bar)
  const end=new T.Mesh(new T.BoxGeometry(3.6,.025,.11),material)
  end.position.z=s*3.4;bay.add(end)
 }
 group.add(bay,ring);group.visible=false;game.scene.add(group)
 function focus(q,e){
  group.visible=!!q
  if(!q)return
  bay.visible=e?.type==='parking';ring.visible=!bay.visible
  group.rotation.y=e?.yaw||0
  ring.scale.setScalar(!e||e.type==='field'||e.type==='memory'||e.type==='street'&&!q.motor?1.45:e?.type==='sprint'?7:4.8)
  group.position.set(q.x,game.map.ground(q.x,q.z)+.13,q.z)
  const slope=(z)=>game.map.ground(q.x+Math.sin(group.rotation.y)*z,q.z+Math.cos(group.rotation.y)*z)
  bay.rotation.x=-Math.atan((slope(3)-slope(-3))/6)
  ring.rotation.x=-Math.PI/2-Math.atan((slope(3)-slope(-3))/6)
 }
 return {group,focus}
}

export function touring(game){
 const {map,career,p,story}=game
 const lens=survey(game)
 const hint=document.getElementById('tourHint'),chip=document.getElementById('tourChip')
 const mapButton=document.getElementById('openMap')
 const meter=document.createElement('div')
 meter.className='streetMeter';meter.hidden=true
 meter.append(document.createElement('i'))
 document.getElementById('objective').after(meter)
 function level(m){
  if(!m){if(!meter.hidden)meter.hidden=true;return}
  meter.hidden=false
  meter.classList.toggle('pulse',!!m.pulse)
  meter.classList.toggle('miss',!!m.miss)
  meter.firstChild.style.transform='scaleX('+Math.min(1,m.value)+')'
 }
 const mark=groundMark(game),nav=navigator(game.clear),line=roadLine(game.scene,game.map.ground)
 const mic=activitySign('#ff9578')
 mic.sprite.name='Radio Ura · field microphone'
 game.scene.add(mic.sprite)
 // One reusable marker. The raised microphone clears the other activity signs.
 const focus={s:{kind:'street'}}
 function showMic(q,e){
  let spot=e?.type==='street'?q:null
  if(!q){
   let range=23
   for(const s of stories){
    if(s.city!==map.name||career.state.recordings[s.id])continue
    const d=distance(p,s.stops[0])
    if(d<range){range=d;spot=s.stops[0]}
   }
  }
  if(!spot){mic.sprite.visible=false;return}
  focus.s.x=spot.x;focus.s.z=spot.z
  mic.show(focus,game,p)
  if(mic.sprite.visible)mic.sprite.position.y+=.98
 }
 const panel=guide(game,nav,track,clear,()=>destination||run?.event||pin)
 let requestedPage,run,pin,destination,city,status='',snapshot=false,signs,wasVisible,scope
 applyPrefs()
 const target=()=>run?.target||pin
 function clear(){
  lens.close()
  destination=run=pin=null;status='';mark.focus(null);level(null)
 }
 function track(item){
  clear()
  game.untrackShop()
  city=map.name
  scope=game.scope()
  if(item.city&&item.city!==city){
   // Keep the desired stop separate from the current district's exit.
   destination=item
   pin={...story.gate,title:item.city+' · '+item.title,label:'Stop at the gate and press E for '+item.city}
  }else if(item.event?.type==='field'){
   const event=item.event
   run={event,index:0,target:event.stops[0],advance:(p,dt,press)=>lens.advance(event,p,press)}
  }else if(item.event?.type==='street')run=streetRun(assignment(item.event,story.state?.radio,game.life.day))
  else if(item.event)run=attempt(item.event)
  else pin=item
  mark.focus(target(),run?.event)
 }
 function nearby(){
  return events.find(e=>e.city===map.name&&e.type==='memory'&&!career.state.tour.best[e.id]&&distance(e.stops[0],p)<2.9)||
    stories.find(e=>e.city===map.name&&!career.state.recordings[e.id]&&distance(e.stops[0],p)<(e.stops[0].motor?5:2.7))||
    fieldSites.find(e=>e.city===map.name&&!career.state.surveys[e.id]&&distance(e,p)<2.35)
 }
 function tick(dt,press=false){
  if(game.disabled()||target()&&scope!==game.scope()){
   if(target())clear()
   return
  }
  if(target()&&city!==map.name){
   if(!destination)return clear()
   if(story.frame?.district!==map.name)return
   track(destination)
  }
  if(destination)return
  if(!run&&press){
   const event=nearby()
   if(event)track({event})
  }
  if(pin&&distance(p,pin)<2.6){game.say('Reached '+pin.title);clear()}
  if(!run)return
  const prev=run.index,e=run.event
  const r=run.advance(game.pose(),dt,press)
  if(r.sound)game.effect(r.sound,.78)
  level(run.meter)
  status=r.hint||''
  if(r.cancel){clear();game.say(r.cancel);return}
  if(r.done){
   if(e.type==='street'){
    career.recordStreet(e.id,r.score)
    clear();game.life.refresh()
    game.line({speaker:e.host,en:e.en,sq:e.sq})
    if(story.active&&!story.book?.reports.some(a=>a.id===e.id)){
     track({...front(map.name),title:'Radio Ura',label:'Enter  ·  Air '+e.title})
    }
    game.say(e.title+'  ·  '+r.score+'/100  ·  '+(!career.saved?'Storage full':story.active?'Recorded':'Saved for your next campaign'))
    return
   }
   const {record,streak}=career.completeTour(e,r)
   clear()
   if(e.type==='memory')game.line({speaker:e.title,en:e.en,sq:e.sq})
   else game.say(e.title+' · '+medal(r.score)+'  '+r.score+'/100'+(r.time?'  ·  '+r.time.toFixed(1)+' s':r.points?'  ·  '+r.points+' points':'')+(record?' · New best':'')+(streak?' · Daily set complete':''))
   const host=story.book?.hosts.find(h=>h.accepts.includes(e.id))
   if(host&&!story.state.radio.support.some(v=>v.host===host.name)){
    game.line({speaker:host.name,en:'Bring that to me at the '+host.location+'. Find me under I › Neighbours.',
     sq:'Ma sill edhe mua. Më gjen te I › Neighbours.'})
   }
   if(!career.saved)game.say('Storage full · this result is temporary')
   return
  }
  if(prev!==run.index)mark.focus(target(),e)
  if(r.line)game.say(r.line)
 }
 function request(which){
  if(game.disabled()||game.busy()||snapshot)return
  requestedPage=which
  snapshot=true
 }
 const world=()=>request('world')
 mapButton.onclick=world
 chip.onclick=()=>{
  const context=game.life.context()
  if(context)request(context.host||'desk')
  else if(!target()&&nearby())tick(0,true)
  else world()
 }
 function beforeRender(){
  lens.update(game.pose().now,run?.event.type==='field'?run.event:null)
  if(!snapshot&&!lens.active)return
  mark.group.visible=false
  line.hide()
  mic.sprite.visible=false
  signs=game.scene.getObjectByName('Radio Ura · activities')
  if(signs){wasVisible=signs.visible;signs.visible=false}
 }
 function afterRender(canvas){
  if(!snapshot&&!lens.active)return
  if(signs)signs.visible=wasVisible
  mark.group.visible=!!target()
  if(lens.shoot(canvas))clear()
  if(!snapshot)return
  snapshot=false
  if(!game.busy()&&!game.disabled())panel.open(canvas,requestedPage)
 }
 function hud(job,shop){
  chip.hidden=mapButton.disabled=game.disabled()
  if(chip.hidden){mic.sprite.visible=false;line.hide();hint.textContent='';nav.update(p,null);return}
  const q=target(),e=run?.event
  showMic(q,e)
  const close=!q&&nearby()
  const context=game.life.context()
  const pad=document.body.classList.contains('usingPad')
  const caption=context?(pad?context.text.replace(/^Enter/,'↓'):context.text):close?(pad?'↓':'Y')+'  ·  '+close.title:pad?'Create · Map':'Tab · World map'
  if(chip.textContent!==caption)chip.textContent=caption
  const need=q&&e&&e.type!=='field'&&e.type!=='memory'&&(e.type!=='street'||q.motor)&&game.needsKeys()&&!game.pose().car
  const dest=need?{x:-4,z:-8.06}:q||shop||(job&&{x:job[2],z:job[3]})
  const pose=game.pose()
  if(!panel.dialog.open)nav.update(p,prefs.guidance&&dest,map.name,pose.riding,pose.now)
  if(prefs.guidance&&prefs.roadLine&&dest&&pose.riding&&!pose.height&&nav.routed)line.update(nav.path(p),colors[prefs.tint],pose.now)
  else line.hide()
  const text=nav.hint(p,pose.camera)
  if(hint.textContent!==text)hint.textContent=text
  if(destination)return {title:q.title,job:['District travel',pin.label,q.x,q.z]}
  if(need)return {title:e.title,job:['Collect the keys','E  ·  Take the keys from the kulla table',dest.x,dest.z]}
  if(!q)return
  const subtitle=e?(e.type==='street'?e.host:e.type==='field'?'Field journal':types[e.type])+'  ·  '+(run.index+1)+' / '+e.stops.length:'Custom waypoint'
  return {title:e?.title||q.title,job:[subtitle,status||q.label||'I  ·  End detour',q.x,q.z]}
 }
 return {lens,request,world,hud,clear,tick,beforeRender,afterRender,
  radar(ctx){if(!game.disabled())nav.draw(ctx,p,colors[prefs.tint],4)},
  get active(){return panel.dialog.open},
  get closed(){return !!run?.closed},
  get stats(){return {lens:lens.status,surveys:career.state.surveys,id:run?.event.id,step:run?.index,title:pin?.title,recordings:{...career.state.recordings},meter:run?.meter?.value,completed:Object.keys(career.state.tour.best).length}},
  key(e){
   if(lens.key(e.code)){e.preventDefault?.();return true}
   if(panel.dialog.open){
    if(e.target.type==='search')return true
    if(e.code==='KeyI'&&!e.repeat&&!e.ctrlKey&&!e.metaKey)panel.dialog.close()
    return true
   }
   if(!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!game.disabled()&&!game.busy()){
    // Reserve Tab only on the play surface. Menus and HUD controls keep native focus traversal.
    if(e.code==='Tab'&&!e.shiftKey&&(e.target===document.body||e.target.id==='game')){
     e.preventDefault();world();return true
    }
    if(e.code==='KeyI'){request();return true}
    if(e.code==='Enter'&&e.target.tagName!=='BUTTON'){
     const context=game.life.context()
     if(context){request(context.host||'desk');return true}
    }
    if(e.code==='KeyY'){tick(0,true);return true}
   }
   return false
  }
 }
}
