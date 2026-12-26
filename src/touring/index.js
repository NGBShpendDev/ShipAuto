import * as T from 'three'
import {attempt,distance,events,medal,types} from './events.js'
import {guide} from './guide.js'
import {navigator} from './navigation.js'
import {prefs,colors,applyPrefs} from './prefs.js'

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
  ring.scale.setScalar(!e||e.type==='memory'?1.45:4.8)
  group.position.set(q.x,game.map.ground(q.x,q.z)+.13,q.z)
  const slope=(z)=>game.map.ground(q.x+Math.sin(group.rotation.y)*z,q.z+Math.cos(group.rotation.y)*z)
  bay.rotation.x=-Math.atan((slope(3)-slope(-3))/6)
  ring.rotation.x=-Math.PI/2-Math.atan((slope(3)-slope(-3))/6)
 }
 return {group,focus}
}

export function touring(game){
 const {map,career,p,story}=game
 const hint=document.getElementById('tourHint'),chip=document.getElementById('tourChip')
 const mark=groundMark(game),nav=navigator(game.clear)
 const panel=guide(game,nav,track,clear,()=>run?.event||pin)
 let requestedPage,run,pin,city,status='',snapshot=false,signs,wasVisible,scope
 applyPrefs()
 const target=()=>run?.target||pin
 function clear(){
  run=pin=null;status='';mark.focus(null)
 }
 function track(item){
  clear()
  game.untrackShop()
  city=map.name
  scope=game.scope()
  if(item.event)run=attempt(item.event)
  else pin=item
  mark.focus(target(),run?.event)
 }
 function nearby(){
  return events.find(e=>e.city===map.name&&e.type==='memory'&&!career.state.tour.best[e.id]&&distance(e.stops[0],p)<2.9)
 }
 function tick(dt,press=false){
  if(game.disabled()||target()&&(city!==map.name||scope!==game.scope())){
   if(target())clear()
   return
  }
  if(!run&&press){
   const event=nearby()
   if(event)track({event})
  }
  if(pin&&distance(p,pin)<2.6){game.say('Reached '+pin.title);clear()}
  if(!run)return
  const prev=run.index,e=run.event
  const r=run.advance(game.pose(),dt,press)
  status=r.hint||''
  if(r.cancel){clear();game.say(r.cancel);return}
  if(r.done){
   const {record,streak}=career.completeTour(e,r)
   clear()
   if(e.type==='memory')game.line({speaker:e.title,en:e.en,sq:e.sq})
   else game.say(e.title+' · '+medal(r.score)+'  '+r.score+'/100'+(record?' · New best':'')+(streak?' · Daily set complete':''))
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
 chip.onclick=()=>request(game.life.context()?.host|| (game.life.context()?'desk':null))
 function beforeRender(){
  if(!snapshot)return
  mark.group.visible=false
  signs=game.scene.getObjectByName('Radio Ura · activities')
  if(signs){wasVisible=signs.visible;signs.visible=false}
 }
 function afterRender(canvas){
  if(!snapshot)return
  snapshot=false
  if(signs)signs.visible=wasVisible
  mark.group.visible=!!target()
  if(!game.busy()&&!game.disabled())panel.open(canvas,requestedPage)
 }
 function hud(job,shop){
  chip.hidden=game.disabled()
  if(chip.hidden){hint.textContent='';nav.update(p,null);return}
  const q=target(),e=run?.event
  const close=!q&&!game.pose().riding&&nearby()
  const context=game.life.context()
  const caption=context?context.text:close?'Y  ·  '+close.title:'I   Touring atlas'
  if(chip.textContent!==caption)chip.textContent=caption
  const need=q&&e&&e.type!=='memory'&&game.needsKeys()&&!game.pose().car
  const dest=need?{x:-4,z:-8.06}:q||shop||(job&&{x:job[2],z:job[3]})
  const pose=game.pose()
  if(!panel.dialog.open)nav.update(p,prefs.guidance&&dest,map.name,pose.riding,pose.now)
  const text=nav.hint(p,pose.camera)
  if(hint.textContent!==text)hint.textContent=text
  if(need)return {title:e.title,job:['Collect the keys','E  ·  Take the keys from the kulla table',dest.x,dest.z]}
  if(!q)return
  const subtitle=e?types[e.type]+'  ·  '+(run.index+1)+' / '+e.stops.length:'Custom waypoint'
  return {title:e?.title||q.title,job:[subtitle,status||q.label||'I  ·  End detour',q.x,q.z]}
 }
 return {request,hud,clear,tick,beforeRender,afterRender,
  radar(ctx){if(!game.disabled())nav.draw(ctx,p,colors[prefs.tint],4)},
  get active(){return panel.dialog.open},
  get stats(){return {id:run?.event.id,step:run?.index,title:pin?.title,completed:Object.keys(career.state.tour.best).length}},
  key(e){
   if(panel.dialog.open){
    if(e.target.type==='search')return true
    if(e.code==='KeyI'&&!e.repeat&&!e.ctrlKey&&!e.metaKey)panel.dialog.close()
    return true
   }
   if(!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!game.disabled()&&!game.busy()){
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
