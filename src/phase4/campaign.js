import {panel, explain, remember, backToVillage, inviteFromURL, resumeProfile} from './panel.js'

import {districtTravel,missionUpdates} from '../ui/transitions.js'
import {routeBook} from './radio.js'
let base=location.origin+'/radio'
const $=id=>document.getElementById(id)
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)

export function campaign(game) {
  let book,adapter,client,id,stop,frame,mine,epoch,seen,loading=false,busy=false,offline=false
  let busTrip=0,gridSerial=0
  let sample=null,lastPose='',lastTime=0,sentAt=0,retry,opening=false,closed=false
  const ui=panel({game,chapterCount:()=>book?.chapterCount,preview:game.preview,pause:game.pause,canStart:game.canStart,client:()=>client,connect,send,leave})
  const updateMission=missionUpdates()
  const shortcut=document.createElement('button')
  shortcut.className='routeChip'
  shortcut.dataset.story=''
  shortcut.textContent='M   Story & free roam'
  shortcut.onclick=()=>ui.lobby()
  if(!game.preview)$('hudActions').append(shortcut)
  const menuButton=$('campaignMenu')
  const frozen=()=>loading||offline||busy
  // Keep a delayed motion request from letting the local car outrun the
  // server. Keep the poll and the render loop alive while input waits.
  const waiting=()=>sample && (game.auto||performance.now()-sentAt>400)
  const hint=text=>{$('campaignStatus').textContent=text}
  const promptError=e=>game.notify(explain(e))

  async function connect({credentials,mode,invite,name}) {
    if(opening) return
    opening=true
    try {
      if(!(await fetch(base+'/health')).ok&&location.protocol==='http:')base='http://127.0.0.1:8787'
      adapter=await import(base+'/adapter/client.js')
      const {CampaignClient}=adapter
      const next=credentials ? await CampaignClient.resume(base,credentials) :
        invite ? await CampaignClient.join(base,invite,name) : await CampaignClient.create(base,mode,name,{garage:game.garage(),temporary:game.preview})
      if(!game.preview) remember(next)
      game.endTutorialNetwork()
      history.replaceState(null,'',location.pathname+location.search)
      client=next
      shortcut.remove()
      id=client.credentials.cousinId
      if(!game.preview&&client.state.mode==='private'){
        game.joinHomes?.(client.credentials.roomId,client.state.cousins.find(p=>p.id===id).name,id)
      }
      $('invite').hidden=$('share').hidden=$('restart').hidden=$('home').hidden=true
      $('menu').classList.add('onCampaign')
      menuButton.textContent='Session & saves'
      game.pause()
      game.clearDialog()
      seen=client.state.quest.journal.length
      if(client.state.radio&&adapter.radio)book=routeBook({
        game,api:adapter,send,client,who:()=>id,busy:frozen
      })
      stop=client.watch(receive,lost)
      client.send({type:"wear",look:game.look()}).catch(recover)
      if(client.invite && !credentials) game.notify('Room created. Open Esc → Session & saves to copy your invite.')
    } finally {opening=false}
  }

  function lost(error) {
    if(!client||closed) return
    offline=true
    if(error.status===401||error.status===403) {
      closed=true
      clearTimeout(retry)
      stop?.()
      hint('Session closed')
      ui.ended(explain(error))
      return
    }
    hint('Reconnecting…')
    if(!retry) retry=setTimeout(async()=>{
      retry=null
      try { const state=await client.sync(); if(offline) receive(state) }
      catch(e) { lost(e) }
    },1200)
  }

  async function leave() {
    closed=true
    stop?.()
    clearTimeout(retry)
    offline=true
    try {await client.disconnect()} finally {
      if(game.preview) game.exitPreview()
      else backToVillage()
    }
  }

  function receive(state) {
    if(closed||game.away?.()) return
    const next=adapter.villageFrame(state,id)
    const self=next.players.find(p=>p.id===id)
    if(!self) return
    if(loading) return // Re-read the newest full snapshot when the scene finishes.
    if(next.district!==game.map.name) {
      loading=true
      hint('Entering '+next.district+'…')
      game.pause()
      const arrive=districtTravel(game.map.name,next.district)
      game.map.show(next.district).then(()=>{
        arrive()
        loading=false
        receive(client.state)
      },error=>{
        console.error(error)
        hint('District unavailable')
        arrive(()=>{
          loading=false
          receive(client.state)
        })
      })
      return
    }
    const restored=epoch!==state.epoch
    // A lost acknowledgement can leave the server one input behind. Keep
    // the local prediction only if authority, district and epoch survived.
    // Seat changes, travel and restores still apply the server pose.
    // A local bus changes only its passenger's position in this district.
    // The trip count also survives a missed acknowledgement and reconnect.
    const trip=state.radio?.busTrips?.[id]??0
    const serial=state.series?.drivers[id]?.serial
    const staged=serial!=null&&gridSerial!==serial
    if(staged)gridSerial=serial
    const reset=staged||restored||frame?.district!==next.district||trip!==busTrip
    busTrip=trip
    const changed=reset||mine?.seat!==self.seat||mine?.vehicle!==self.vehicle
    if(offline) {clearTimeout(retry);retry=null;lastPose='';hint('')}
    offline=false
    if(changed) {lastPose='';hint('')}
    if(restored) {
      if(epoch!==undefined) {
        game.clearDialog()
        game.notify('Checkpoint restored')
        seen=state.quest.journal.length
      }
      epoch=state.epoch
    }
    for(const line of state.quest.journal.slice(seen)) game.subtitle(line)
    seen=state.quest.journal.length
    mine=self
    frame=next
    game.apply(frame,mine,changed,reset)
    book?.update(state)
    updateMission(state,frame.district)
    $('crew').textContent=state.mode==='solo'?'SOLO':frame.online+' / 4'
    $('district').textContent=frame.district.toUpperCase()
    ui.updateRoster(state)
  }

  // One outstanding sample. Never replay pre-restore motion or queue old render frames.
  async function publish() {
    if(!frame||offline||loading) return
    const pose=game.pose()
    const cmd=adapter.motion(client.state,id,pose)
    if(!cmd) return
    const key=JSON.stringify(cmd)
    if(key===lastPose&&!book?.racing?.field) return
    const before=epoch
    await client.send(cmd)
    if(epoch===before && !offline && !loading) lastPose=key
  }
  async function recover(e) {
    if(!e.status || e.status>=500 || e.status===401) return lost(e)
    try {await client.sync()} catch(err) {lost(err)}
    promptError(e)
  }
  function tick(time) {
    if(game.away?.())return
    if(frame&&!ui.open&&!frozen())book?.tick(mine.seat===0?frame.vehicles.find(v=>v.id===mine.vehicle):null)
    if(!client||!frame||frozen()||sample||time-lastTime<.067) return
    lastTime=time
    sentAt=performance.now()
    sample=publish().catch(recover).finally(()=>{sample=null})
  }
  async function send(cmd) {
    if(frozen()) throw new Error('Wait for the session to reconnect.')
    const start=epoch
    busy=true
    try {
      await sample
      if(offline||loading||epoch!==start) return
      if(cmd.type!=='restore') await publish()
      if(epoch===start&&!loading) await client.send(cmd)
    } catch(e) {await recover(e);throw e}
    finally {busy=false}
  }
  function submit(cmd) {void send(cmd).catch(promptError)}
  function closest() {
    const p=game.pose()
    return frame.vehicles.filter(v=>!v.pose.lift&&distance(v.pose,p)<4.3)
      .sort((a,b)=>distance(a.pose,p)-distance(b.pose,p))[0]
  }
  function seat(takeWheel=false) {
    if(!frame||frozen()) return
    if(game.pose().lift)return game.notify('Land before getting out. Hold Shift to descend.')
    if(Math.abs(game.pose().speed)>2.5 && mine.vehicle) return game.notify('Slow down first.')
    if(mine.vehicle&&!takeWheel&&!game.canExit())return game.notify('No space to get out. Move the car first.')
    if(mine.vehicle) return submit(takeWheel ?
      {type:'enter',vehicle:mine.vehicle,seat:0} : {type:'exit'})
    const car=closest()
    if(!car) return game.notify('Move closer to a vehicle.')
    if(!game.canBoard(car.id))return game.notify('Move to a clear side of the car.')
    const seat=car.seats.indexOf(null)
    if(seat<0) return game.notify('All four seats are taken.')
    submit({type:'enter',vehicle:car.id,seat})
  }

  function action() {
    if(!frame||frozen()) return {}
    const p=game.pose()
    const objective=client.state.quest.active?.objective
    const gate=adapter.places[adapter.gateways[frame.district]]
    const ride=frame.vehicles.find(v=>v.id===mine.vehicle)
    if(ride && mine.seat!==0) return !ride.seats[0] ?
      {text:'Take the wheel',run:()=>seat(true)} : {text:'Riding with your cousin'}
    if(book?.racing)return {text:'M · Race & fly for retry or withdrawal'}
    if(p.lift)return {}
    const stop=()=>game.notify('Brake before continuing.')
    const moving=ride&&Math.abs(p.speed)>1.2
    const routeAction=book?.action(ride)
    if(routeAction)return routeAction
    if(objective&&!book?.progress.pin) {
      const {action,place,id:step}=objective
      const target=adapter.places[place]
      const cargo=action==='load'||action==='unload'
      if(frame.district===target.district&&distance(p,target)<(cargo?8:5)) {
        if(!cargo&&ride) return {text:'Step out to continue',run:()=>seat()}
        if(cargo&&!ride) return {text:'Bring a vehicle as driver'}
        if(action==='unload'&&!ride.cargo) return {text:'Bring the loaded vehicle'}
        const label={talk:'Talk',record:'Record',load:'Load speaker',unload:'Unload speaker',mix:'Choose opening'}
        return {near:true,text:label[action],run:moving?stop:()=>{
          if(action==='mix') ui.choose('mix',[
            ['Drita’s voice',{type:'interact',step,choice:'voices'}],
            ['Village sounds',{type:'interact',step,choice:'village'}]
          ])
          else submit({type:'interact',step})
        }}
      }
    }
    if(distance(p,gate)<8) {
      const options=adapter.districts.filter(d=>d!==frame.district)
        .map(to=>[to,{type:'travel',to}])
      return {text:ride?'Drive to another district':'Take the minibus',run:moving?stop:()=>ui.choose('travel',options)}
    }
    const car=!ride&&closest()
    if(car) return {text:'Enter '+(adapter.series?.specials[car.id]?.name||car.id),run:()=>seat(),key:'F'}
    return {}
  }

  menuButton.onclick=()=>client ? ui.controls() : ui.lobby()
  function init() {
    const invite=inviteFromURL()
    if(invite) ui.lobby(invite)
    else if(!location.hash) {
      const saved=resumeProfile()
      if(saved) {
        hint('Opening campaign…')
        connect(saved).catch(e=>{hint('');ui.lobby(null,explain(e))})
      }
    }
  }
  return {
    resumeHome(){frame=null;receive(client.state)},
    get book(){return game.away?.()?null:book},
    routes(){if(book)book.open();else if(client)ui.controls();else ui.lobby()},
    init,tick,seat,action,wear:look=>client?.send({type:"wear",look}).catch(recover),
    interact(){const choice=action();if(choice.run) choice.run();else if(choice.text)game.notify(choice.text);else seat()},
    lobby:()=>ui.lobby(), get open(){return ui.open||opening||!!book?.openNow},
    get active(){return !!client&&!game.away?.()},get frozen(){return !game.away?.()&&(frozen()||!!waiting())},get frame(){return game.away?.()?null:frame},
    // Menus and actions can proceed during an ordinary motion acknowledgement.
    // send() waits for that sample before it publishes a new interaction.
    get busy(){return !game.away?.()&&frozen()},
    get canAuto(){return !opening&&(ui.canAuto||book?.canAuto)},
    closeChoice:()=>{if(ui.open)ui.close()},
    get places(){return adapter?.places},
    get gate(){return adapter.places[adapter.gateways[frame.district]]},
    get self(){return mine},get state(){return client?.state},
  }
}
