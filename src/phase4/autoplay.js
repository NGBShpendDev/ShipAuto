import {roadTrip} from './roads.js'
import {jobs} from '../layout.js'
import {driveRoute,walkRoute} from './navigation.js'

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const brake=({speed},input)=>{
  if(Math.abs(speed)<.08) return true
  input.hold('Space')
}

// Plan just the current objective. A handoff discards all waypoints. The game
// and the server retain the player, seats, cargo, dialogue and quest state.
function* plan(g,goal) {
  const {story,p}=g
  const walk=(point,r=2.4)=>{
    const task=walkRoute(p,[point.x,point.z],r,g.clear)
    task.limit=90+distance(p,point)/5
    return task
  }
  const drive=name=>driveRoute(name,g.driveBlocked)
  const tap=code=>()=>{
    if(g.talking) return
    g.input.tap(code)
    return true
  }
  function* exit() {
    if(!g.riding)return
    yield brake
    yield tap('KeyF')
    yield ()=>!g.riding
  }
  function* board(point) {
    if(g.riding)return
    yield walk(point,2.8)
    yield tap('KeyF')
    yield ()=>g.riding
  }
  function* choose(label) {
    if(!story.open) yield tap('KeyE')
    // Leave the English options visible for a beat. Taking over here
    // leaves the choice open, including the two possible openings.
    let delay=1.6
    yield ({dt})=>{
      if((delay-=dt)>0)return
      const panel=document.querySelector('#campaign[open]:not([aria-busy])')
      if(!panel) return
      const name=panel.querySelector('input')
      if(name&&!name.value.trim()) name.value='Arta'
      const button=[...panel.querySelectorAll('button')].find(b=>b.textContent===label)
      if(!button) throw Error('Choose a destination to continue.')
      button.click()
      return true
    }
    yield ()=>!story.open
  }
  function* ridge() {
    const yaw=g.vehicle.rotation.y
    // When the tutorial car is still facing into the garage, back it
    // around the corner first. A car already on the road can join directly.
    if(p.z> -4&&p.z<9&&p.x<12&&Math.sin(yaw)>.32)yield drive('reverse')
    yield drive(p.x<7&&Math.abs(p.z)<17?'ridge':'junction')
  }

  if(!story.active){
    const i=g.step
    if(i===jobs.length){
      if(g.shared) throw Error('Choose a campaign session for your group.')
      yield* choose('Play solo')
      return
    }
    if(i<3) {
      yield* exit()
      yield walk({x:jobs[i][2],z:jobs[i][3]},[.69,1.5,1.7][i])
    } else {
      yield* board(g.tutorialCar.position)
      if(!g.near) {
        if(i===3) yield* ridge()
        else yield drive('garage')
      }
      yield brake
    }
    if(g.near)yield tap('KeyE')
    return
  }

  const {state,frame,places}=story
  if(goal){
    const {s,run,motor,radius}=goal, city=frame.district
    const cars=state.vehicles.filter(v=>(!v.seats[0]||v.seats[0]===story.self.id)&&(!run?.car||run.car===v.id))
    const car=cars.find(v=>v.id===story.self.vehicle)||cars.find(v=>v.pose.district===city&&v.id==='hatchback')||
      cars.find(v=>v.pose.district===city)||cars[0]
    if(motor&&!car)throw Error('Wait for your cousin to free the route vehicle.')
    if(g.riding&&(!motor||car.id!==story.self.vehicle))yield* exit()
    const destination=motor&&car.pose.district!==city?car.pose.district:s.district
    if(motor&&car.pose.district===city)yield* board(car.pose)
    const travel=destination!==city
    const target=travel?story.gate:s, reach=travel?7.8:radius
    if(g.riding){
      if(distance(p,target)>reach-.2){
        const trip=roadTrip(city,p,target,reach)
        if(!trip)throw Error('Move closer to the road and press P.')
        yield drive(trip)
      }
      yield brake
      if(distance(p,target)>reach)return // backing out of the terminal
    }else yield walk(target,travel?4:2.6)
    if(travel)yield* choose(destination)
    else yield tap('KeyE')
    return
  }
  const objective=state.quest.active?.objective
  if(!objective){
    yield ()=>!g.talking
    return
  }
  const {id,place}=objective, target=places[place], city=frame.district
  const ride=()=>frame.vehicles.find(v=>v.id===story.self.vehicle)
  const available=state.vehicles.filter(v=>!v.seats[0]||v.seats[0]===story.self.id)
  const local=available.filter(v=>v.pose.district===city)
    .sort((a,b)=>distance(p,a.pose)-distance(p,b.pose))
  const car=id==='deliver'?state.vehicles.find(v=>v.cargo):
    ride()||(id==='ticket'?local.find(v=>v.id==='hatchback'):null)||local[0]
  const needsCar=id==='deliver'||id==='collect'
  if(needsCar&&car?.seats[0]&&car.seats[0]!==story.self.id)
    throw Error('Your cousin is driving the delivery vehicle.')
  if(g.riding&&story.self.vehicle!==car?.id)yield* exit()

  // Fetch a missing delivery vehicle by minibus. Other on-foot trips can
  // also use the regular gate menu if the family car is in another city.
  const pickup=needsCar?(car||available[0]):null
  if(needsCar&&!pickup)throw Error('Wait for a cousin to free a vehicle.')
  const destination=pickup&&pickup.pose.district!==city?pickup.pose.district:target.district
  if(destination!==city){
    if(car?.pose.district===city&&(!needsCar||pickup===car))yield* board(car.pose)
    if(g.riding){
      if(distance(p,story.gate)>7){
        if(city==='Gumnshita')yield* ridge()
        else yield drive(city==='Gjlian'?'station':'terminal')
      }
      yield brake
    }else yield walk(story.gate,4)
    yield* choose(destination)
    return
  }
  const far=distance(p,target)>(id==='peppers'?28:12)
  if(needsCar||['ticket','peppers','promise'].includes(id)&&(far||g.riding)&&car){
    yield* board(car.pose)
    if(distance(p,target)>(needsCar?7:5)){
      if(id==='ticket')yield* ridge()
      else yield drive(id==='peppers'?'market':id==='deliver'?'school':'hall')
    }
    yield brake
  }
  if(!needsCar){
    yield* exit()
    yield walk(target,id==='borrow'||id==='cut'?1.6:2.4)
  }
  if(!story.action().near) throw Error('Move closer to the marker, then press P.')
  if(id==='cut') yield* choose('Village sounds')
  else yield tap('KeyE')
}

export function autoplay(g) {
  const $=id=>document.getElementById(id)
  const bar=$('playback'),label=bar.querySelector('output'),pause=$('pauseRun')
  const rate=bar.querySelector('select')
  const requestedRate=Number(new URL(location.href).searchParams.get('rate'))
  rate.value=requestedRate===.5?'.5':String(requestedRate||1)
  if(!rate.value)rate.value='1'
  rate.onchange=()=>rate.blur()
  let active=false,paused=false,finished=false,task,steps,objective,elapsed
  function manual(){
    active=paused=finished=false
    steps=task=null
    g.input.flush()
    document.body.classList.remove('watching')
    $('watchRun').hidden=false
    const control=document.querySelector('dialog[open] .handoff')
    if(control)control.textContent='Auto play · P'
    bar.hidden=true
    document.activeElement?.blur()
  }
  function start(){
    if(g.story.book?.racing)return g.notify('Withdraw from Race & fly to use Auto play.')
    if(g.riding&&g.vehicle.flight?.height)return g.notify('Land before starting Auto play.')
    if(g.story.open){
      if(!g.story.canAuto)return
      if(g.story.active)g.story.closeChoice()
      const handoff=document.querySelector('dialog[open] .handoff')
      if(handoff)handoff.textContent='Take over · P'
    }
    active=true
    finished=paused=false
    g.prepare()
    document.activeElement?.blur()
    document.body.classList.add('watching')
    $('watchRun').hidden=true
    bar.hidden=false
    pause.textContent='Pause'
    rate.disabled=g.shared
    if(g.shared) rate.value='1'
    label.textContent='Continuing…'
  }
  const toggle=()=>active?manual():start()
  $('watchRun').onclick=$('watchMenu').onclick=toggle
  $('takeOver').onclick=manual
  $('stopRun').hidden=!g.preview
  $('stopRun').onclick=g.exitPreview
  pause.onclick=()=>{
    if(finished)return manual()
    paused=!paused
    pause.textContent=paused?'Resume':'Pause'
    if(paused)g.input.flush()
    pause.blur()
  }
  function tick(dt){
    if(!active||paused)return
    if(g.story.frozen||g.controls().air)return g.input.flush()
    try{
      const {state,frame,book}=g.story,quest=state?.quest
      if(book?.canAuto){
        steps=null
        return book.operate(dt)
      }
      const next=quest?[state.epoch,frame.district,quest.active?.objective.id,book?.version].join('/'):g.step
      if(!steps||objective!==next){
        objective=next
        const goal=book?.autoGoal()
        steps=plan(g,goal)
        task=null
        label.textContent=goal?.side?'Route '+Math.min(book.routeCount,book.progress.clears+1)+'/'+book.routeCount:
          goal?'Radio Ura '+Math.min(book.chapterCount,state.radio.chapter+1)+'/'+book.chapterCount:
          quest?'Mission '+Math.min(5,quest.completed.length+1)+'/5':'Village '+Math.min(5,g.step+1)+'/5'
      }
      if(g.riding&&!g.driver){
        label.textContent='Passenger'
        steps=null
        return
      }
      const error=document.querySelector('#campaign[open]:not([aria-busy]) [role=alert]')?.textContent
      if(error)throw Error(error)
      if(!task){
        task=steps.next().value
        elapsed=0
        if(!task){
          steps=null
          if(quest&&!quest.active&&(!book||!book.progress.route&&book.progress.clears===book.routeCount)){
            finished=paused=true
            label.textContent=book?(book.chapterCount+5)+'/'+(book.chapterCount+5)+' · '+book.routeCount+'/'+book.routeCount+' · Complete':'Part I · Complete'
            pause.textContent='Free roam'
          }
          return
        }
      }
      elapsed+=dt
      if(elapsed>(task.limit??90))throw Error('Route blocked. Move clear and press P to continue.')
      if(task({...g.controls(),dt},g.input))task=null
    }catch(error){
      manual()
      g.notify(error.message)
    }finally{g.input.flush()}
  }
  if(g.preview)start()
  return {tick,toggle,manual,get active(){return active},get rate(){return !active?1:paused?0:g.shared?1:Number(rate.value)},get finished(){return finished}}
}
