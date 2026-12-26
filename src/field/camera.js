import * as T from 'three'
import {fieldSites,flight,assess,species} from './atlas.js'
import {album} from './journal.js'

const near=(p,q)=>Math.hypot(q.x-p.x,q.z-p.z)
export function survey(game){
 const camera=new T.PerspectiveCamera(26,1,.012,780)
 const view=document.createElement('section')
 view.id='surveyLens'
 view.hidden=true
 view.innerHTML='<div><small>FIELD JOURNAL</small><strong></strong><span></span></div><i></i><footer><b></b><div><em></em><output></output></div><p></p></footer>'
 document.body.append(view)
 const node=s=>view.querySelector(s)
 const feedback=node('b'),target=node('em'),dial=node('output')
 const goal=new T.Vector3()
 let bed,loading,site,pose,frame,active=false,shutter=false,focus=.214,until=0
 function close(){
  view.hidden=true;document.body.classList.remove('fieldLens')
  active=shutter=false;frame=null
 }
 function advance(event,p,press){
  if(p.riding||p.armed||near(p,event)>2.35){
   if(active)close()
   return {hint:p.riding?'F  ·  Approach on foot':p.armed?'Put away your weapon':event.label+'  ·  Find the flowers'}
  }
  if(!press)return {hint:'Y  ·  Raise macro lens'}
  if(!active){
   if(!bed||site!==event)return {hint:'Preparing lens · press Y again'}
   active=true;focus=site.mode===0?.214:site.mode===1?.253:.242;until=0
   node('strong').textContent=species[site.kind].name
   node('span').textContent=site.label
   node('p').textContent=document.body.classList.contains('usingPad')?'← →  Focus    /    ↓  Shutter    /    ○  Back':'← →  Focus    /    Y  Shutter    /    Esc  Back'
   view.hidden=false;document.body.classList.add('fieldLens')
  }else if(frame?.pass)shutter=true
  else{
   until=p.now+.75
   feedback.textContent=frame?.ready?'Adjust focus':'Wait for the pose'
   game.effect('empty',.42)
  }
  return {hint:event.label}
 }
 function update(t,event){
  const {p,map}=game
  const q=!game.disabled()&&(event||fieldSites.find(s=>s.city===map.name&&near(p,s)<6))
  if(!q||q.city!==map.name||near(p,q)>9){
   if(bed)bed.root.visible=false
   if(active)close()
   site=null
   return
  }
  if(!bed){
   if(!loading)loading=import('./nature.js').then(m=>bed=m.habitat(game.scene)).catch(()=>{loading=null;game.say('Wildlife unavailable')})
   return
  }
  site=q
  bed.root.visible=true
  // Render precisely the pose that was scored on keydown.
  if(!shutter)pose=flight(t,site.kind)
  const body=bed.update(site,t,pose,map.ground(site.x,site.z),active||near(p,site)<2.8)
  if(!active)return
  if(game.busy()||!event||game.pose().riding){close();return}
  camera.aspect=game.camera.aspect
  camera.fov=(site.kind===1?18:25)/Math.min(1,camera.aspect*.91)
  camera.updateProjectionMatrix()
  body.getWorldPosition(goal)
  camera.position.copy(bed.root.position)
  camera.position.x+=pose.x*.89
  camera.position.y+=.158+pose.y*.31
  camera.position.z+=.146
  camera.lookAt(goal);camera.updateMatrixWorld()
  const distance=camera.position.distanceTo(goal)
  camera.userData.focus=focus
  frame=assess(site.mode,pose,focus-distance)
  view.classList.toggle('sharp',frame.pass)
  target.style.left=(distance-.115)/.17*100+'%'
  dial.style.left=(focus-.115)/.17*100+'%'
  if(t>until)feedback.textContent=Math.round(focus*100)+' cm  ·  '+(frame.pass?'Take the shot':frame.focus<=.32?(focus>distance?'Focus nearer  ←':'Focus farther  →'):site.label)
 }
 function shoot(canvas){
  if(!shutter||!frame)return
  const {id,title,city}=site,score=frame.score
  const record=score>(game.career.state.surveys[id]||0)
  if(record){
   const shot=document.createElement('canvas')
   const ratio=Math.min(1,1440/canvas.width,1080/canvas.height)
   shot.width=canvas.width*ratio;shot.height=canvas.height*ratio
   shot.getContext('2d').drawImage(canvas,0,0,shot.width,shot.height)
   shot.toBlob(blob=>{
    if(blob)album(id,blob,score).catch(()=>game.say('Local photo album unavailable'))
   },'image/jpeg',.94)
  }
  const reward=game.career.survey(id,score)
  close()
  game.effect('load',.55)
  game.say(title+'  ·  '+score+'/100  ·  '+(!game.career.saved?'Temporary score':reward==='folio'?city+' portfolio ready · I › Neighbours':reward?'New photo · +80 XP':record?'New best':'I › Field journal'))
  return true
 }
 function key(code){
  if(!active)return false
  if(code==='KeyY')return false
  if(code==='ArrowLeft'||code==='ArrowRight')focus=T.MathUtils.clamp(focus+(code==='ArrowLeft'?-.003:.003),.115,.285)
  else if(code==='Escape')close()
  else if(code==='KeyI'||code==='Tab'){close();return false}
  return true
 }
 return {advance,update,close,shoot,key,camera,get active(){return active},
  get status(){return active&&frame?{ready:frame.ready,pass:frame.pass,focus,score:frame.score}:null}}
}
