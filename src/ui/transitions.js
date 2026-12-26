// Game state drives every cue. None of these effects holds up input, travel or saves.
const $=id=>document.getElementById(id)
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
export function loading(done,total){
 const tray=document.querySelector('.loadTray')
 if(tray.classList.contains('failed'))return
 if(!done)$('loadline').textContent='Loading Gumnshita…'
 $('loadAmount').textContent=done+' / '+total
 tray.style.setProperty('--loaded',done/total)
 tray.classList.add('measured')
 if(done===total)$('loadline').textContent='Preparing the first frame…'
}
export function revealWorld(){
 if(reduced())return
 $('game').animate([{opacity:.32},{opacity:1}],{duration:340,easing:'ease-out'})
 $('hud').animate([{opacity:0},{opacity:1}],{duration:270,easing:'ease-out'})
}

let cueTimer
export function announce(message){
 const cue=$('missionCue')
 clearTimeout(cueTimer)
 cue.textContent=message
 cue.hidden=false
 if(!reduced()){
  cue.animate([{opacity:0,transform:'translateX(-10px)'},{opacity:1,transform:'none'}],{duration:260,easing:'ease-out'})
  $('title').animate([{opacity:.35,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:300,easing:'ease-out'})
 }
 cueTimer=setTimeout(()=>{cue.hidden=true},3100)
}

// Snapshot only progress counters. Resuming a save is not a mission completion.
export function checkpoint(state,district){
 return {epoch:state.epoch,district,missions:state.quest.completed.length,
  objectives:state.quest.journal.length,chapter:state.radio?.chapter||0,
  scenes:state.radio?.journal?.length||0,
  wins:Object.values(state.radio?.runs||{}).reduce((sum,r)=>sum+(r.wins||0),0)}
}
export function changeLabel(before,now){
 if(!before)return 'Campaign  /  '+now.district
 if(before.epoch!==now.epoch)return ''
 if(now.missions>before.missions)return now.missions===5?'The family tape complete':'Mission '+now.missions+' complete'
 if(now.chapter>before.chapter)return 'Radio Ura  /  Chapter '+now.chapter+' complete'
 if(now.wins>before.wins)return 'Route complete'
 if(now.district!==before.district)return 'Arrived in '+now.district
 if(now.objectives>before.objectives||now.scenes>before.scenes)return 'Objective updated'
 return ''
}
export function missionUpdates(){
 let before
 return (state,district)=>{
  const now=checkpoint(state,district)
  const label=changeLabel(before,now)
  before=now
  if(label)announce(label)
 }
}

export function districtTravel(from,to){
 const cover=$('districtPass')
 const button=cover.querySelector('button')
 const show=()=>{
  cover.querySelector('h2').textContent=to
  cover.querySelector('p').textContent='Leaving '+from+'…'
  cover.hidden=false
 }
 const delay=setTimeout(show,140)
 return retry=>{
  clearTimeout(delay)
  if(retry){
   show()
   cover.classList.add('failed')
   cover.querySelector('p').textContent='Could not load '+to+'.'
   button.hidden=false
   button.focus()
   button.onclick=()=>{
    button.hidden=true
    button.onclick=null
    cover.classList.remove('failed')
    cover.hidden=true
    retry()
   }
   return
  }
  if(!cover.hidden){
   cover.hidden=true
   revealWorld()
  }
 }
}
