import {choiceKeys,menuBrand} from '../ui/menus.js'
import * as T from 'three'
import {competition} from './series.js'
import {recording} from '../life/stories.js'
import {markers} from './markers.js'

const label={search:'Finds',photo:'Photography',dial:'Radio',drive:'Time trial',run:'Foot race',courier:'Delivery',talk:'Story',choice:'Decision'}
const verb={search:'Search',photo:'Take photo',dial:'Tune receiver',drive:'Start time trial',run:'Start sprint',courier:'Stop for delivery',talk:'Talk',choice:'Decide'}
const time=ms=>(ms/1000).toFixed(1)+' s'
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function el(parent,name,text,cls){
  const node=document.createElement(name)
  if(cls)node.className=cls
  if(text!=null)node.textContent=text
  parent.append(node)
  return node
}
function button(parent,text,onclick,cls){
  const b=el(parent,'button',text,cls)
  b.onclick=onclick
  return b
}

// A route pin is local to each cousin. The stops, results, decisions and
// unlocked shuttle destinations are part of the shared room checkpoint.
export function routeBook({game,api,send,client,who,busy}) {
  const {routes,chapters,motor,timed,radius,frequency,required,rating}=api.radio
  const races=api.series&&competition(game,api.series,who)
  const travelCredit=api.radio.travelCredit||rating
  const book=el(document.body,'dialog',null,'routeBook')
  choiceKeys(book,'nav button')
  choiceKeys(book,'.routeFilter [aria-pressed]')
  book.setAttribute('aria-label','Radio Ura route book')
  book.addEventListener('keydown',e=>{if(e.code==='KeyM'&&!e.repeat&&!wait)book.close()})
  const chip=button(document.getElementById('hudActions'),'M   Route book',()=>open(races?.run?'Race & fly':'Story'),'routeChip')
  const dialog=document.getElementById('menu')
  let state,radio,episodes,episode,needed=[],pin='',selected,points=[],capture
  let filter,previous,wait=false,tab='Story',delay,direction,visibleUntil
  const key='shipauto.routes.'+client.credentials.roomId
  if(!game.preview)pin=sessionStorage.getItem(key)||''
  const albumKey=key+'.photos'
  let album={}
  try{album=JSON.parse(localStorage.getItem(albumKey)||'{}')}catch{}
  const beam=new T.InstancedMesh(new T.RingGeometry(.94,1,48),new T.MeshBasicMaterial({
    side:T.DoubleSide,toneMapped:false,transparent:true,opacity:.85,depthWrite:false
  }),routes.length+1)
  beam.name='Radio Ura · field markers'
  beam.frustumCulled=false;beam.count=0
  const signs=markers(game)
  const hudMarker=document.getElementById('marker')
  signs.root.add(beam)
  const obj=new T.Object3D(),color=new T.Color()
  const side=id=>routes.find(r=>r.id===id)
  const entry=r=>{
    const run=radio.runs[r.id]
    const i=r===episode?radio.scene:run?.next||0
    return {r,run,i,s:r.stops[i]}
  }
  function refresh(){
    episodes=chapters(radio,state.quest.ending)
    const departure=radio.choices[radio.eastFirst?4:5]
    game.map.root?.departure?.(departure==null?'—':api.radio.departure(radio))
    episode=!state.quest.active&&episodes[radio.chapter]
    needed=episode?required(radio,episode):[]
    const goal=side(pin)||(['gate','free'].includes(pin)?null:side(needed[0])||episode)
    selected=goal?entry(goal):null
    points=routes.filter(r=>!radio.runs[r.id]?.wins||radio.runs[r.id]?.next||r===goal).map(entry)
    if(episode&&!needed.length)points.push(entry(episode))
    points=points.filter(o=>o.s.district===game.map.name)
    beam.count=0
    for(const {r,s} of points){
      const active=goal===r
      const size=active?radius(s):.84
      obj.position.set(s.x,game.map.ground(s.x,s.z)+.105,s.z)
      obj.scale.setScalar(size);obj.rotation.x=-Math.PI/2;obj.updateMatrix()
      beam.setMatrixAt(beam.count,obj.matrix)
      beam.setColorAt(beam.count++,color.setHex(active?0xffcc67:0x65f3cd))
    }
    beam.instanceMatrix.needsUpdate=true
    if(beam.instanceColor)beam.instanceColor.needsUpdate=true
  }
  function update(next){
    state=next
    races?.update(next)
    const info=next.radio
    const version=[next.epoch,game.map.name,next.quest.journal.length,info.journal.length,info.support?.length,info.reports?.length,JSON.stringify(info.runs)].join('/')
    if(previous===version)return
    if(lastEpoch!==undefined&&lastEpoch!==next.epoch) {
      setPin('')
      if(book.open)book.close()
    }
    previous=version
    if(radio&&next.epoch===lastEpoch){
      for(const visit of (info.support||[]).slice(radio.support?.length||0)){
        const host=api.radio.hosts.find(h=>h.name===visit.host)
        const [en,sq]=host.replies[visit.option]
        game.subtitle({speaker:visit.host,en,sq})
        if(travelCredit(info,host.district)>=2&&travelCredit(radio,host.district)<2)game.notify(host.district+' shuttle unlocked')
      }
      for(const report of (info.reports||[]).slice(radio.reports?.length||0)){
        const feature=api.radio.features?.find(f=>f.id===report.id)
        if(!feature)continue
        game.subtitle({speaker:feature.host,en:feature.en,sq:feature.sq})
        const city=feature.district
        if(travelCredit(info,city)>=2&&travelCredit(radio,city)<2)game.notify(city+' shuttle unlocked')
        if(api.districts.every(d=>api.radio.aired(info,d))&&!api.districts.every(d=>api.radio.aired(radio,d)))
          game.notify('Bonus chapter unlocked · A street on every line')
      }
      if(api.radio.busOpen?.(info)&&!api.radio.busOpen(radio))
        game.notify('East valley bus unlocked · M → Travel in Gjlian')
      for(const line of info.journal.slice(radio.journal.length))game.subtitle(line)
      for(const r of routes){
        const run=info.runs[r.id]
        if(run?.wins>(radio.runs[r.id]?.wins||0)){
          const district=r.stops[0].district
          const unlocked=travelCredit(info,district)>=2&&travelCredit(radio,district)<2
          game.notify(r.title+' complete'+(run.best?' · Best '+time(run.best):'')+(unlocked?' · '+district+' shuttle unlocked':''))
          if(pin===r.id)setPin('')
        }
      }
    }
    lastEpoch=next.epoch
    radio=info
    refresh()
    if(book.open&&book.dataset.page==='board')open(tab,true)
  }
  let lastEpoch
  function setPin(id){
    pin=id
    if(!game.preview)sessionStorage.setItem(key,pin)
  }
  function track(id){
    game.onTrack?.()
    setPin(id);refresh();book.close()
  }
  function nearby(radiusLimit=true){
    const p=game.pose()
    return points.filter(o=>o.r!==selected?.r&&(!radiusLimit||distance(p,o.s)<radius(o.s)+1.6))
      .sort((a,b)=>distance(p,a.s)-distance(p,b.s))
  }
  function page(kind,title){
    book.dataset.page=kind
    book.replaceChildren()
    const head=el(book,'div',null,'routeHead')
    const titleBox=el(head,'div')
    if(kind==='board')titleBox.innerHTML=menuBrand
    else {
      el(titleBox,'small','KOSOVA NIGHTS    /    RADIO URA')
      el(titleBox,'h2',title)
    }
    if(['decision','dial','photo'].includes(kind)){
      // Keep a takeover window even when one render advances many ticks.
      visibleUntil=performance.now()+(kind==='decision'?1800:650)
      delay=2
      button(head,game.auto?'Take over · P':'Auto play · P',game.toggleAuto,'handoff')
    }
    if(kind==='board'&&!races?.run)button(head,'Auto play · P',()=>{book.close();game.toggleAuto()},'handoff')
    button(head,'Close  ×',()=>book.close())
    if(!book.open){book.showModal();game.pause()}
  }
  function card(list,r){
    const {s,i,run}=entry(r)
    const b=el(list,'article',null,'routeItem')
    b.dataset.route=r.id
    b.dataset.kind=r.stops[0].kind
    if(selected?.r===r)b.classList.add('pinned')
    el(b,'div',null,'routeArt')
    const meta=el(b,'div',null,'routeMeta')
    const text=label[s.kind]+'   ·   '+s.district
    el(meta,'small',text+(needed.includes(r.id)?'   /   Story lead':''))
    const par=r.par?'   ·   Target '+r.par+' s':''
    el(meta,'span',(run?.wins?'✓ '+run.wins+' clear'+(run.wins>1?'s':''):'80 XP')+par)
    el(b,'h3',r.title)
    el(b,'p',r.brief)
    el(b,'div',(i+1)+' / '+r.stops.length+'   ·   '+s.label+(s.district===game.map.name?'   ·   '+Math.round(distance(s,game.pose()))+' m':''))
    const actions=el(b,'footer')
    button(actions,selected?.r===r?'Resume route':i?'Continue':run?.wins?'Replay':'Track route',()=>track(r.id),'gold')
    if(i)button(actions,'Reset route',()=>reset(r,run))
    if(run?.best)el(actions,'small','Best '+time(run.best)+(run.best<=r.par*1000?'  ★':''))
  }
  function emptyBook(body,photos){
    const empty=el(body,'article',null,'emptyBook')
    const art=el(empty,'div',null,'routeArt')
    art.dataset.kind=photos?'photo':'dial'
    const copy=el(empty,'div')
    el(copy,'small',photos?'PHOTO ALBUM':'ENGLISH   /   ALBANIAN')
    el(copy,'h3',photos?'Your first shot':'Your first conversation')
    el(copy,'p',photos?'At a photo stop, drag to frame the view. Press E to take the shot, then choose Save photo to keep it on this device.':'Talk to the family to start your journal. Each entry keeps the English caption alongside the Albanian dialogue.')
    const localPhoto=photos&&routes.find(r=>r.stops[0].kind==='photo'&&r.stops[0].district===game.map.name)
    if(localPhoto)button(copy,'Track '+localPhoto.title,()=>track(localPhoto.id),'gold')
    else button(copy,photos?'Browse free roam':'View story',()=>open(photos?'Free roam':'Story'),'gold')
  }
  function reset(r,run){
    page('confirm','Restart '+r.title+'?')
    el(book,'p','This clears the current attempt for everyone. Completed runs and records stay saved.')
    button(book,'Restart',async()=>{
      if(await commit({type:'restartRoute',id:r.id,lap:run.wins}))track(r.id)
    },'gold')
    button(book,'Cancel',()=>open(tab))
  }
  function open(which='Story',refreshing=false){
    if(!state||busy()||wait||game.auto||game.paused())return
    const keep=refreshing?book.querySelector('.routeContents')?.scrollTop:0
    const focused=refreshing?document.activeElement:null
    const route=focused?.closest('[data-route]')?.dataset.route
    tab=which
    page('board','Route book')
    const nav=el(book,'nav')
    book.querySelector('.routeHead>div').after(nav)
    nav.setAttribute('aria-label','Radio Ura')
    for(const name of ['Story','Free roam',...(races?['Race & fly']:[]),'Travel','Journal','Photos']){
      button(nav,name,()=>open(name),tab===name?'selected':'').setAttribute('aria-pressed',tab===name)
    }
    const body=el(book,'section',null,'routeContents')
    const counts=el(body,'div',null,'routeScore')
    el(counts,'h2',tab==='Story'?'Radio Ura':tab)
    el(counts,'span',(state.quest.completed.length+radio.chapter)+' / '+(5+episodes.length)+' chapters')
    el(counts,'span',Object.values(radio.runs).filter(r=>r.wins).length+' / '+routes.length+' routes')
    el(counts,'span',Object.keys(album).length+' photos')
    if(tab==='Story'){
      const first=state.quest.active
      const hero=el(body,'article',null,'routeFeature')
      el(hero,'small',first?'PART I    /    THE FAMILY TAPE':episode?.id==='echoes'?'BONUS    /    STREET STORIES':episode&&['sunday','firstlight'].includes(episode.id)?'BONUS    /    SUNDAY EDITION':episode&&radio.chapter>=12?'PART III    /    THE LAST BUS':episode?'PART II    /    RADIO URA':'ON AIR    /    COMPLETE')
      el(hero,'h3',first?.title||episode?.title||'The line stays open')
      el(hero,'p',first?.objective.prompt||episode?.brief||radio.journal.at(-1)?.en)
      if(episode&&!needed.length)el(hero,'div',(radio.scene+1)+' / '+episode.stops.length+'   ·   '+entry(episode).s.label+'   ·   '+entry(episode).s.district)
      if(first||episode)button(hero,needed.length?'Follow first lead':'Follow story',()=>track(''),'gold')
      button(hero,'Explore freely',()=>track('free'))
      if(radio.support){
        const h=episode&&api.radio.sponsor(radio,episode.id)
        const lead=h&&api.radio.support(radio,h.name)
        const cities=new Set(radio.support.map(v=>api.radio.hosts.find(h=>h.name===v.host).district))
        const support=el(body,'aside',null,'routeSupport')
        el(support,'p',lead?h.name+' backed this chapter with '+h.offers[lead.option]+'.':needed.length&&h?'Alternate lead · Bring a touring result to '+h.name+' at '+h.location+' in '+h.district+'.':
          cities.size===3?'Sunday edition   ·   All three districts have joined. Two extra chapters unlocked.':'Sunday edition   ·   '+cities.size+' / 3 districts. Back a neighbour in each district to unlock two chapters after Radio Ura.')
        button(support,h?'Visit '+h.name:'Meet the neighbours',()=>{book.close();game.neighbours(h?.name)})
      }
      if(api.radio.features){
        const feature=episode&&api.radio.fieldLead(radio,episode.id)
        const next=episode&&api.radio.features.find(f=>f.host===api.radio.sponsor(radio,episode.id)?.name)
        const box=el(body,'aside',null,'routeSupport')
        const n=api.districts.filter(d=>api.radio.aired(radio,d)).length
        el(box,'p',feature?'On air · '+recording(feature.id).title+' changed this lead.':
          next?'Another way in · Record '+recording(next.id).title+' in '+next.district+' and air it at the local desk.':
          n===3?'A street on every line · Bonus chapter unlocked.':'Street stories · '+n+' / 3 districts on air. Broadcast from all three for another chapter.')
        button(box,'Street stories',()=>{book.close();game.neighbours('stories')})
      }
      if(needed.length){
        el(body,'h3','Complete either lead to continue')
        const grid=el(body,'div',null,'routeGrid')
        for(const id of needed)card(grid,side(id))
      }else{
        el(body,'p','Press Q near a mint marker to follow a local job. It counts toward the story even if you find it early. Your first finish earns career XP.')
        button(body,'Browse free roam',()=>open('Free roam'))
      }
    }else if(tab==='Race & fly'){
      races.board(body,state,el,button,async cmd=>{
        if(await commit(cmd))book.close()
      })
    }else if(tab==='Free roam'){
      const bar=el(body,'div',null,'routeFilter')
      filter??=game.map.name
      for(const d of [...api.districts,'All'])button(bar,d,()=>{
        filter=d
        open(tab)
        book.querySelector('.routeFilter .selected')?.focus({preventScroll:true})
      },d===filter?'selected':'').setAttribute('aria-pressed',d===filter)
      button(bar,'Clear pin',()=>track('free'))
      el(body,'p','You can switch routes at any stop. Timed runs use the real clock until you finish or reset. Drive or run through the markers after starting.')
      const grid=el(body,'div',null,'routeGrid')
      const jobs=routes.filter(r=>filter==='All'||r.stops[0].district===filter)
      const pos=game.pose()
      const priority=r=>r===selected?.r?-1000:needed.includes(r.id)?-500:entry(r).s.district===pos.district?distance(pos,entry(r).s):500
      for(const r of jobs.sort((a,b)=>priority(a)-priority(b)))card(grid,r)
    }else if(tab==='Travel'){
      el(body,'p','Complete two local routes, neighbourhood projects or street broadcasts in a district to unlock a direct shuttle there. Travel on foot. Your car stays behind. Every district gate remains free from the start.')
      const stops=el(body,'div',null,'shuttleStops')
      for(const d of api.districts){
        const n=travelCredit(radio,d)
        const row=el(stops,'article',null,'routeItem')
        el(row,'small',Math.min(2,n)+' / 2 SHUTTLE CREDITS')
        el(row,'h3',d)
        if(d===game.map.name)row.setAttribute('aria-current','location')
        if(d===game.map.name)el(row,'p','You are here')
        else if(n<2)el(row,'p',(2-n)+' more to unlock')
        else button(row,'Ride to '+d,async()=>{if(await commit({type:'shuttle',to:d}))book.close()},'gold')
      }
      if(game.worldMap&&!game.preview&&!races?.run)button(body,'World map',()=>{book.close();game.worldMap()},'gold')
      button(body,'Mark local gate',()=>track('gate'))
      if(api.radio.valleyStops){
        const open=api.radio.busOpen(radio)
        el(body,'h3','East valley bus'+(open?' · '+api.radio.departure(radio):''))
        el(body,'p',!open?'Finish The Last Bus to unlock seven local stops.':
          game.map.name!=='Gjlian'?'Travel to Gjlian to use the local line.':'Ride on foot. Your car stays where you parked it.')
        if(open&&game.map.name==='Gjlian'){
          const line=el(body,'div',null,'routeFilter busStops')
          api.radio.valleyStops.forEach((s,stop)=>{
            const b=button(line,s.label,async()=>{
              if(await commit({type:'valleyBus',stop}))book.close()
            })
            b.disabled=distance(game.pose(),s)<3
          })
        }
      }
    }else if(tab==='Journal'){
      const lines=[...state.quest.journal,...radio.journal]
      for(const v of radio.support||[]){
        const h=api.radio.hosts.find(h=>h.name===v.host),[en,sq]=h.replies[v.option]
        lines.push({speaker:h.name+' · '+h.offers[v.option],en,sq,by:v.by})
      }
      for(const r of radio.reports||[]){
        const f=api.radio.features.find(f=>f.id===r.id)
        if(f)lines.push({speaker:f.host+' · '+recording(f.id).title,en:f.en,sq:f.sq,by:r.by})
      }
      if(!lines.length)emptyBook(body,false)
      for(const line of lines.reverse()){
        el(body,'h3',line.speaker+' · '+line.by);el(body,'p',line.en).lang='en';el(body,'small',line.sq).lang='sq'
      }
    }else if(!Object.keys(album).length){
      emptyBook(body,true)
    }else{
      el(body,'p','Your latest shot at each photo stop is saved on this device. Drag to frame your view before pressing E.')
      const grid=el(body,'div',null,'routeGrid')
      for(const {url,caption} of Object.values(album).reverse()){
        const item=el(grid,'figure')
        const img=el(item,'img');img.alt=caption;img.src=url
        el(item,'figcaption',caption)
      }
    }
    body.scrollTop=keep||0
    const scope=route?book.querySelector('[data-route="'+CSS.escape(route)+'"]'):book
    const previous=focused&&Array.from(scope?.querySelectorAll('button')||[]).find(b=>b.textContent===focused.textContent)
    const target=previous||nav.querySelector('.selected')
    target.focus({preventScroll:true})
  }
  async function commit(cmd){
    if(wait||busy())return false
    wait=true
    try{await send(cmd);return true}
    catch(e){
      if(book.open)el(book,'p',({IN_RACE:'Finish or reset your current route first.',EXIT_FIRST:'Step out of the vehicle first.',LAND_FIRST:'Land before changing vehicles.',GRID_BUSY:'Move the parked vehicle off the starting grid.',CAR_BUSY:'That vehicle is occupied or carrying cargo.',OFF_AIR:'No signal. Try another frequency.'})[e.code]||e.message,'routeError')
      return false
    }finally{wait=false}
  }
  function tune(cmd){
    page('dial','Find the broadcast')
    const goal=frequency(cmd.id,cmd.step)
    el(book,'p','Sweep the dial until the signal fills the meter. Use the arrow keys for fine tuning.')
    const readout=el(book,'output'),meter=el(book,'progress'),dial=el(book,'input')
    dial.type='range';dial.min=880;dial.max=1079;dial.value=goal>970?910:1040
    dial.setAttribute('aria-label','Frequency');meter.max=1
    const lock=button(book,'Lock signal',async()=>{
      if(await commit({...cmd,input:+dial.value}))book.close()
    },'gold')
    dial.oninput=event=>{
      if(event?.isTrusted&&game.auto)game.toggleAuto()
      const error=Math.abs(goal-dial.value)
      meter.value=1-Math.sqrt(error/200)
      readout.textContent=(dial.value/10).toFixed(1)+' MHz   ·   '+(error?Math.round(meter.value*100)+'%':'On air')
      lock.disabled=!!error
    }
    direction=Math.sign(goal-dial.value)
    dial.oninput();dial.focus()
  }
  function trigger(o){
    if(wait||book.open||busy())return
    const {s,i,r,run}=o
    const cmd={type:'radio',id:r.id,step:i,lap:run?.wins||0}
    if(s.choices){
      page('decision',s.label)
      s.choices.forEach((answer,input)=>button(book,answer,async()=>{
        if(await commit({...cmd,input}))book.close()
      },'gold'))
    }else if(s.kind==='dial')tune(cmd)
    else if(s.kind==='photo'){signs.root.visible=false;capture={cmd,s}}
    else void commit(cmd)
  }
  function afterRender(canvas){
    if(!capture)return
    const {cmd,s}=capture;capture=null;signs.root.visible=true
    const photo=document.createElement('canvas')
    photo.width=420;photo.height=Math.round(420*canvas.height/canvas.width)
    photo.getContext('2d').drawImage(canvas,0,0,photo.width,photo.height)
    const url=photo.toDataURL('image/jpeg',.78)
    page('photo','Keep this shot?')
    const img=el(book,'img');img.src=url;img.alt=s.label
    button(book,'Save photo',async()=>{
      if(!await commit(cmd))return
      album[cmd.id+'/'+cmd.step]={url,caption:s.district+' · '+s.label}
      try{if(!game.preview)localStorage.setItem(albumKey,JSON.stringify(album))}
      catch{game.notify('The album is full. This shot will last until you leave.')}
      book.close()
    },'gold')
    button(book,'Retake',()=>book.close())
  }
  // Pin through the route book so the HUD and manual controls follow the
  // same stop across a handoff. A manually pinned job takes precedence.
  const tours=[
    ['mail','climb','crumbs','foot','dawn','relay'],
    ['loop','coffee','print','facades','stairs','static'],
    ['produce','ring','dash','film','seeds','bells']
  ]
  const pending=id=>!radio.runs[id]?.wins||radio.runs[id].next
  function autoGoal(){
    if(pin&&!side(pin))track('')
    if(!pin&&!state.quest.active){
      const count=Math.min(radio.chapter,tours.length)
      const jobs=tours.slice(0,count).flat().filter(pending)
      if(radio.chapter>=12)jobs.push(...['waybills','threebridges','stubs','panorama','aerials'].filter(pending))
      const id=jobs.find(id=>radio.runs[id]?.next)||jobs[0]
      if(id)track(id)
    }
    if(!selected)return
    const {r,s,run}=selected
    return {s,run,motor:motor(s),radius:radius(s),side:r!==episode}
  }
  function operate(dt){
    if(book.dataset.page==='board'){book.close();return}
    if(wait||busy())return
    const error=book.querySelector('.routeError')
    if(error)throw Error(error.textContent)
    const confirm=book.querySelector('.gold')
    if(!confirm)return
    if(confirm.disabled){
      const dial=book.querySelector('input')
      if(+dial.value===+dial.max||+dial.value===+dial.min)direction*=-1
      dial.stepUp(direction)
      dial.dispatchEvent(new Event('input'))
      return
    }
    if((delay-=dt)<=0&&performance.now()>=visibleUntil)confirm.click()
  }
  function HUD(baseJob,gate){
    if(races?.run)return races.HUD()
    if(pin==='free')return {title:'Free roam',job:null}
    if(pin==='gate')return {title:'District travel',job:['Minibus','Use E at the gate to travel',gate.x,gate.z]}
    if(!selected)return baseJob?null:{title:'Radio Ura · On air',job:null}
    const {r,s,i,run}=selected
    let target=s
    let instruction=r===episode?s.label:verb[s.kind]+' · '+s.label
    if(s.kind==='courier'&&r!==episode)instruction=(i?'Deliver to ':'Collect at ')+s.label+' · Stop the car'
    if(timed(s)&&i)instruction='Cross '+s.label+' · '+time(Math.max(0,Date.now()-run.start))
    const car=state.vehicles.find(v=>v.seats[0]===who())
    if(motor(s)&&(!car||run?.car&&run.car!==car.id)){
      const available=state.vehicles.filter(v=>!run?.car||v.id===run.car)
      const next=available.find(v=>v.pose.district===game.map.name&&!v.seats[0])||available[0]
      if(next){target=next.pose;instruction='Take the wheel of the '+next.id+' · F'}
    }
    if(target.district!==game.map.name){
      instruction='Travel to '+target.district+' · E at the gate';target=gate
    }
    const icon=target===s?s.kind:target===gate?'travel':'car'
    return {title:r.title,icon,job:[(r===episode?'Radio Ura':needed.includes(r.id)?'Story lead':label[s.kind])+'  ·  '+(i+1)+' / '+r.stops.length,instruction,target.x,target.z]}
  }
  function action(ride){
    if(!selected)return
    const {s,i,run}=selected,p=game.pose()
    if(p.district!==s.district||distance(p,s)>radius(s))return
    if(!motor(s)&&ride)return {text:'F · Step out to continue'}
    if(motor(s)&&!ride||run?.car&&run.car!==ride?.id)return
    if(s.kind==='courier'&&Math.abs(p.speed)>=1.2)return {text:'Brake to make the delivery'}
    return {text:timed(s)&&i?'Checkpoint':s.kind==='courier'?(r===episode?'Confirm stop':i===0?'Load parcels':'Deliver parcel'):verb[s.kind],near:true,run:()=>trigger(selected)}
  }
  function quick(){
    if(busy()||!state||game.auto||book.open||dialog.open||game.paused())return
    const other=nearby()[0]
    if(!other)return
    track(other.r===episode?'':other.r.id)
    game.notify('Following '+other.r.title+' · M to switch back')
  }
  function tick(ride){
    signs.root.visible=!capture&&!races?.run
    const menuKey=document.body.classList.contains('usingPad')?'↑':'M'
    if(races?.run){
      if(chip.textContent!==menuKey+'   Race & fly')chip.textContent=menuKey+'   Race & fly'
      races.tick();return
    }
    chip.hidden=game.auto
    if(!state||book.open||dialog.open||busy()||game.paused())return
    if(ride===null&&state.vehicles.some(v=>v.seats.includes(who())))return
    const other=nearby(false)[0],p=game.pose()
    // The pinned stop gets one symbol. Keep the world sign at interaction range.
    const showSign=hudMarker.hidden||hudMarker.dataset.type!==selected?.s.kind
    signs.update(p,showSign&&selected?.s.district===p.district?selected:null,other)
    const hint=menuKey==='↑'?'↑   Route book':other&&distance(p,other.s)<radius(other.s)+1.6?'Q   '+other.r.title+'   ·   M Routes':'M   Route book'
    if(chip.textContent!==hint)chip.textContent=hint
    if(!game.auto&&selected?.i&&timed(selected.s)&&(!motor(selected.s)||ride)&&action(ride)?.near)trigger(selected)
  }
  function radar(ctx){
    if(races?.run)return races.radar(ctx)
    for(const {s} of points){
      ctx.strokeStyle='#72ffcd';ctx.lineWidth=.65;ctx.beginPath();ctx.arc(s.x,s.z,1.52,0,Math.PI*2);ctx.stroke()
    }
  }
  return {update,quick,HUD,action,tick,radar,afterRender,autoGoal,operate,
    get racing(){return races?.run},
    contact:races?.contact,
    get nearRival(){return races?.near},
    get chapterCount(){return episodes?.length||20},
    get routeCount(){return routes.length},
    get hosts(){return radio?.support?api.radio.hosts:[]},
    get lead(){return episode&&api.radio.sponsor?.(radio,episode.id)?.name},
    get reports(){return radio?.reports||[]},
    get canAir(){return !!api.radio.features},
    async airReport(id){
      if(!api.radio.features||!game.recorded(id)||game.auto||!state)return false
      return commit({type:'airReport',id})
    },
    async contribute(host,event,option){
      if(!radio?.support||!game.hasResult(event)||game.auto||!state)return false
      return commit({type:'contribute',host,event,option})
    },
    localRoutes(city=game.map.name){
      return routes.map(entry).filter(o=>o.s.district===city)
       .map(({r,s,run})=>({id:r.id,title:r.title,detail:r.brief,x:s.x,z:s.z,wins:run?.wins||0,lead:needed.includes(r.id)}))
    },
    trackRoute(id){if(side(id)&&!busy()&&!game.auto)track(id)},
    get canAuto(){return book.open&&!!book.querySelector('.handoff')},
    get version(){return [radio.chapter,radio.scene,pin,selected?.i].join('/')},
    open(which){
      filter=game.map.name
      open(which||(races?.run?'Race & fly':null)||(!needed.length&&nearby().length?'Free roam':'Story'))
    },
    get openNow(){return book.open},
    get progress(){
      return {race:races?.run,records:state?.series?.records,reports:radio?.reports||[],chapter:radio?.chapter,scene:radio?.scene,route:selected?.r.id,stop:selected?.i,pin,
        clears:Object.values(radio?.runs??{}).filter(run=>run.wins).length,
        photos:Object.keys(album).length,choices:radio?.choices?.slice()}
    }
  }
}
