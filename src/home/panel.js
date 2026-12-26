import {paintStudio,paintControls} from './paint.js'
import {menuBrand,choiceKeys} from '../ui/menus.js'
import {work} from './work.js'
import {carPrices,euro} from './economy.js'
import {storage,saveLabel,accountLabel,accountsEnabled} from './account.js'
import * as T from 'three'
import {fleet} from '../fleet.js'
import {colors,spawns,milestones,threshold,maxLevel,skills,skillCap} from './career.js'
import {friends,houseRank,label,homeActions} from './social.js'
import {bayOf} from './parking.js'

const icons={
 Work:'M3 7H21V20H3ZM8 7V4H16V7M3 11L12 14L21 11M12 12V16',
 Friends:'M4 20v-2a6 6 0 0 1 12 0v2M10 4a3.5 3.5 0 1 0 .01 0M16 5a3 3 0 0 1 0 6M18 14q3 1 3 6',
 Home:'M2 11 12 3l10 8M5 9v12h5v-7h4v7h5V9',
 Garage:'M2 21V7l10-4 10 4v14M6 21V10h12v11M6 14h12M6 18h12',
 Career:'M4 20v-5m5 5V9m5 11v-7m5 7V4',
 key:'M15 14a6 6 0 1 0-5-5l-8 8v5h5v-3h3zM17 7h.1',
 moon:'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z',
 shirt:'M8 4a4 4 0 0 0 8 0l6 3-2 6-3-1v9H7v-9l-3 1-2-6z',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3',
 check:'m4 12 5 5L20 6',close:'M5 5l14 14M19 5 5 19'
}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[k]}"/></svg>`
const number=n=>String(n).padStart(2,'0')
const button=(action,text,active=false,disabled=false)=>`<button data-action="${action}" class="${active?'chosen':''}" ${disabled?'disabled':''}>${text}</button>`
const bar=f=>`<div class="xpTrack"><div style="width:${100*Math.min(1,f)}%"></div></div>`
const tour=[
 ['Courtyard',[-.6,2.3,9.3],[-4,2.72,-5],46],
 ['Lounge',[-3.5,1.72,-6.64],[-4.34,1.19,-11.53],57],
 ['Workshop',[-5.84,1.86,-1.14],[-13.45,1.73,0],54],
 ['North bays',[-12,3.1,-4],[-14,1,-12],60],
 ['South bays',[-12.4,3.1,4],[-15.42,1,10.7],64]
]
export function estatePanel(game){
 const dialog=document.getElementById('estate')
 choiceKeys(dialog,'nav button')
 choiceKeys(dialog,'.roster button',()=>matchMedia('(min-width:761px)').matches)
 const {career,scene,renderer,actor}=game,{state:s}=career
 const studio=paintStudio(game,dialog)
 let editing=false
 const lens=new T.PerspectiveCamera(50,1,.08,780)
 let tab='Home',car=0,view=0,started=0,training=false
 const tabs=['Home','Garage','Career']
 let page='jobs'
 if(!game.preview&&accountsEnabled())tabs.push('Work')
 if(!game.preview)tabs.push('Friends')
 function tourControls(){return game.inVillage()?`<div class="tour">${button('prev','‹')}<div><small>Property tour &nbsp; ${number(view+1)} / 05</small>${tour[view][0]}<div class="viewSteps" aria-hidden="true">${tour.map((_,i)=>'<span class="'+(i===view?'current':'')+'"></span>').join('')}</div></div>${button('next','›')}</div>`:'<div class="tour">Tour available in Gumnshita</div>'}
 function home(){
  const room=game.room()
  if(game.visiting()){
   const h=room.house,{tier,title}=houseRank(h)
   return `<section class="property"><div class="eyebrow">Visiting &nbsp; / &nbsp; Level ${h.level}</div><h2>${label(h)}’s home</h2>
    <h4>${title}</h4><p>${h.bays.filter(Boolean).length} of ${tier} bays used</p>
    <div class="upNext actions">${button('Garage','View garage',true)}${button('leave','End visit')}</div>
    <p>You can explore and ride along. Your career stays with you.</p></section>${tourControls()}`
  }
  const {tier,next,title}=career.rank
  const canRest=tier>=2&&game.local()&&!game.riding()&&game.inside()&&!s.rested
  const boost='+'+career.restRate()+'% XP'
  const restHint=s.rested?'Rested · '+boost+' for '+s.rested+' more rewards':tier<2?'Rest unlocks at level 2':!game.inside()?'Rest inside the tower house (kulla) for '+boost:'Rest for '+boost+' on your next '+(tier>=5?8:5)+' rewards'
  const start=threshold(milestones.findLast(m=>m.level<=career.rank.level).level)
  return `<section class="property">
   <div class="eyebrow">Gumnshita &nbsp; / &nbsp; Tier ${number(tier)} of 06</div>
   <h2>${title}</h2>
   <div class="summary">${icon('Garage')} ${s.bays.filter(Boolean).length} / ${tier} ${tier===1?'bay':'bays'} used <span></span> ${icon('Home')} ${spawns[s.spawn]} spawn</div>
   <div class="actions">${button(room?'enter':'return',icon('key')+(room&&!room.space?'Enter my home':'Return home'),true,room?game.riding()||!game.inVillage():!game.local())}
    ${room?button('Friends',room.space?'Host friends':'Friends'):''}${room?.space?button('leave',game.campaign()?'Back to campaign':'Back to village'):''}
    ${button('closet',icon('shirt')+'Wardrobe')}${button('rest',icon('moon')+'Rest',false,!canRest)}</div>
   <p>${game.local()?restHint:room?'Enter your home on foot in Gumnshita to rest or host friends.':'Return and rest are available in the village.'}</p>
   <h3>Spawn point</h3><div class="choices">${spawns.map((name,i)=>button('spawn:'+i,(i>=tier?icon('lock'):'')+name+(i>=tier?' · '+milestones[i].level:''),s.spawn===i,i>=tier)).join('')}</div>
   ${tier>=4?`<h3>Accent lighting</h3><div class="choices">${colors.map((color,i)=>button('color:'+i,'<span style="background:'+color+'">'+(s.color===i?icon('check'):'')+'</span><span class="sr">'+['Amber','Mint','Iris','Coral'][i]+'</span>')).join('')}</div>`:''}
   ${next?`<div class="upNext"><div class="eyebrow">Level ${number(next.level)} &nbsp; / &nbsp; ${threshold(next.level)-s.xp} XP away</div><h4>${next.name}</h4><p>${next.perk}</p>${bar((s.xp-start)/(threshold(next.level)-start))}</div>`:''}
  </section>
  ${tourControls()}`
 }
 function garage(){
  const guest=game.visiting(),room=game.room(),collection=guest?room.house:s
  const {tier}=guest?houseRank(collection):career.rank,spec=fleet[car],slot=bayOf(collection,spec.id),stored=slot>=0
  const wallet=!guest&&storage.wallet,buy=wallet&&!wallet.cars.includes(spec.id)
  const full=collection.bays.filter(Boolean).length>=tier
  const reason=!game.local()?'Enter your own home to manage vehicles.':!game.keys()?'Get the keys from the tower house (kulla) first.':game.riding()?'Exit the car to manage your collection.':!game.atHome()?'Return home to manage your collection.':''
  const list=fleet.map(({name,id},i)=>{
   const b=bayOf(collection,id)
   return button('car:'+i,`<img src="assets/garage/${id}.jpg" alt="">${name}<small>${b>=0?'BAY '+number(b+1):wallet?wallet.cars.includes(id)?'Owned':euro(carPrices[id]):'Village'}</small>`,i===car)
  }).join('')
  const stage=`<div class="vehicleStage">
    <canvas tabindex="0" aria-label="Rotate ${spec.name} by dragging or using arrow keys"></canvas>
    <span aria-hidden="true">${number(car+1)}</span>
    <div class="rotateHint">↔ &nbsp; Drag to rotate</div>
   </div>`
  if(editing&&!guest)return `<section class="finishPanel"><div class="eyebrow">Paint studio</div><h2>${spec.name}</h2>${paintControls(button)}</section>
   <section class="vehicle">${stage}<div class="paintLabel" aria-live="polite"></div></section>`
  return `<section class="roster"><div class="eyebrow">${guest?label(collection)+"’s garage":"Family garage"} &nbsp; / &nbsp; ${collection.bays.filter(Boolean).length} of ${tier} stored</div>
   <h2>Collection</h2><div class="carList" aria-label="Vehicles">${list}</div></section>
   <section class="vehicle" aria-live="polite">
   ${stage}
   <div class="eyebrow">${stored?(slot<3?'North':'South')+' bay '+number(slot+1):wallet?'Cash '+euro(wallet.cash):'Village car'} &nbsp; / &nbsp; ${number(car+1)} of ${number(fleet.length)}</div>
   <h2>${spec.name}</h2>
   <dl class="specs">
    <div><dt>Top speed</dt><dd>${Math.round((spec.flight?.cruise||spec.limit)*3.6)} <span>km/h</span></dd></div>
    <div><dt>Length</dt><dd>${spec.length.toFixed(2)} <span>m</span></dd></div>
    <div><dt>${guest?'Width':'Distance'}</dt><dd>${guest?spec.width.toFixed(2):s.distance[spec.id].toLocaleString()} <span>m</span></dd></div>
   </dl>
   ${guest?'<p>Guest access · Only the owner can manage these cars.</p>'+button('Friends','Visit details'):`
   <div class="actions">${button('customPaint','Customize paint',true)}${room&&!room.space?button('enter','Enter my home',true,game.riding()||!game.inVillage()):''}
   ${buy?button('buy:'+car,'Buy · '+euro(carPrices[spec.id]),true,wallet.cash<carPrices[spec.id])+button('Work','Work & bank'):button('park',stored?'Park in bay':'Store car',false,!!reason||(!stored&&full))}
   ${button('deliver','Bring to drive',false,!!reason||!stored)}
   ${stored&&room?.space&&!game.campaign()?button('takeOut','Drive into village',false,!!reason):''}
   ${stored?button('remove','Release bay',false,!!reason):''}</div>
   <p>${buy?'Borrow village cars for free. Buy a title to store this model in your garage.':reason||(!stored&&full?'Release a bay to store this car.':stored?'Bring this car to the front drive. Releasing it returns it to its village spot.':'Store this car at home across visits. The workshop lane stays clear.')}</p>
   ${tier>=3?button('service','Service stored cars',false,!!reason||!s.bays.some(Boolean)):''}`}
  </section>`
 }
 function skillPage(){
  const current=[career.mileageXP()+' XP / 200 m',career.plateXP()+' XP / hit','+'+career.restRate()+'% rested XP']
  return skills.map(({name,description},i)=>{
   const n=s.training[i]
   return `<div class="task">
    <div class="allocate">${button('less:'+i,'−<span class="sr">'+name+'</span>',false,!n||!game.atHome()||game.visiting())}
    ${n} / ${skillCap}
    ${button('more:'+i,'+<span class="sr">'+name+'</span>',false,n===skillCap||!career.points())}</div>
    <h4>${name}</h4><small>${current[i]}</small><p>${description}</p>
   </div>`
  }).join('')+'<p>Earn one skill point per level. Reassign points for free at home.</p>'
 }
 function careerPage(){
  const {level}=career.rank,mastery=Object.values(s.distance).filter(n=>n>=50).length
  const track=(name,n,goal,tip)=>`<div class="task"><small>${n} / ${goal}</small><h4>${name}</h4>${bar(n/goal)}<p>${tip}</p></div>`
  return `<section><div class="eyebrow">${s.xp.toLocaleString()} lifetime XP &nbsp; / &nbsp; ${(s.meters/1000).toFixed(2)} km</div>
   <h2>Career</h2>
   <div class="choices">${button('tasks','Challenges',!training)}${button('skills','Skills · '+career.points()+' available',training)}</div>
   ${training?skillPage():`
   ${track('Family story',s.village+s.campaign,20,'Village jobs earn 90–180 XP. Story steps earn 100 or 200 XP.')}
   ${track('Radio Ura',s.broadcasts,66,'40 XP per scene and 70 XP per chapter.')}
   ${track('Free roam',s.routes.length,23,'Earn 80 XP the first time you finish each route.')}
   ${track('Race & fly',s.series.length,9,'Win each street race and flight mission for 100 XP.')}
   ${track('Collector',mastery,fleet.length,'Drive each car 50 m for 65 XP. Finish the fleet for 200 extra.')}
   ${track('Home run',Math.min(200,career.trip),200,'Drive 200 m, then stop inside the garage for 90 XP. Mileage pays '+career.mileageXP()+' XP every 200 m.')}
   ${track('Precision',s.bulls%5,5,'Hit plates for '+career.plateXP()+' XP or the center for '+(career.plateXP()+10)+'. Every fifth bullseye adds 60 XP.')}
   <p>${s.returns} round trips &nbsp; · &nbsp; ${s.hits} hits &nbsp; · &nbsp; ${s.bulls} bullseyes</p>`}
   </section><section class="timeline"><div class="eyebrow">Automatic upgrades &nbsp; / &nbsp; ${maxLevel} levels</div>
   ${milestones.map(({level:l,name,perk},i)=>`<div class="${l<=level?'done':l===career.rank.next?.level?'upcoming':''}">
    <b>${number(l)}</b><div><h4>${name}</h4><p>${perk}${i>0&&i<6?' · Bay '+(i+1):''}</p></div><small>${l<=level?icon('check'):threshold(l).toLocaleString()+' XP'}</small></div>`).join('')}
   </section>`
 }
 function render(note=''){
  const r=career.rank,incoming=game.room()?.roster.filter(p=>p.incoming).length
  const same=dialog.dataset.tab===tab
  const scroll=same?dialog.querySelector('main')?.scrollTop:0
  const list=dialog.querySelector('.carList')
  const left=list?.scrollLeft,top=list?.scrollTop
  const active=same&&dialog.contains(document.activeElement)?document.activeElement.dataset.action:null
  if(tab!=='Garage'||game.visiting())editing=false
  dialog.toggleAttribute('data-paint',editing)
  dialog.dataset.tab=tab
  dialog.innerHTML=`<div class="estateTop">${menuBrand}<nav aria-label="Home and career">${tabs.map(name=>button(name,icon(name)+name+(name==='Friends'&&incoming?' ('+incoming+')':''),tab===name)).join('')}</nav>
   <div class="levelMeter"><b>LV ${number(r.level)}</b><div>${r.level===maxLevel?'MAX LEVEL':r.earned+' / '+r.needed+' XP'}${bar(r.fraction)}</div></div>
   <button aria-label="Back to game" data-action="close">${icon('close')}</button></div>
   <main>${tab==='Home'?home():tab==='Garage'?garage():tab==='Friends'?friends(game,button):tab==='Work'?work(game,button,page):careerPage()}</main>
   <footer><span><kbd>H</kbd> or <kbd>Esc</kbd> &nbsp; Back to game</span><output></output><span>${accountsEnabled()?'<button data-player data-action="account">'+accountLabel()+'</button>':''}<span data-save-status>${career.saved?saveLabel():'Save unavailable'}</span></span></footer>`
  dialog.querySelector('output').textContent=note||''
  const link=dialog.querySelector('input[readonly]')
  if(link){link.value=location.href;link.onclick=()=>link.select()}
  for(const b of dialog.querySelectorAll('nav button,.carList button,.choices button'))b.setAttribute('aria-pressed',b.classList.contains('chosen'))
  for(const [key,label] of [['prev','Previous view'],['next','Next view']])dialog.querySelector('[data-action="'+key+'"]')?.setAttribute('aria-label',label)
  dialog.querySelector('main').scrollTop=scroll||0
  const cars=dialog.querySelector('.carList')
  if(cars){
   cars.scrollTo(left||0,top||0)
   cars.querySelector('.chosen')?.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  if(tab==='Garage')studio.mount(car,editing)
  else studio.clear()
  const previous=active&&dialog.querySelector('[data-action="'+CSS.escape(active)+'"]:enabled')
  const focus=previous||dialog.querySelector('nav .chosen')
  focus.focus({preventScroll:true})
 }
 function open(target){
  editing=false
  tab=game.inVillage()?target:'Career';view=0;started=performance.now()
  game.pause()
  delete dialog.dataset.tab
  dialog.showModal()
  render()
 }
 dialog.onclick=async e=>{
  const btn=e.target.closest('button')
  if(!btn||dialog.hasAttribute('aria-busy'))return
  const [action,index]=btn.dataset.action.split(':'),i=Number(index)
  let note=''
  if(action==='jobs'||action==='deeds'||action==='rentals')page=action
  if(['start','cancel','deposit','withdraw','buy','property','rental','collect'].includes(action)){
   dialog.setAttribute('aria-busy','true')
   dialog.querySelector('output').textContent='Saving transaction…'
   try{
    const w=await storage.trade(action==='buy'?'car':action,action==='buy'?fleet[i].id:i,i)
    if(action==='property')game.apply()
    if(action==='start')return dialog.close()
    note=action==='cancel'?'Job cancelled':w.history[0].name+' · Cash '+euro(w.cash)
   }catch(e){note=e.message}
   finally{dialog.removeAttribute('aria-busy')}
   if(!dialog.open)return
  }
  if(homeActions.includes(action))return game.socialAction(action,i)
  if(action==='close')return dialog.close()
  if(action==='return'||action==='closet'){
   dialog.close()
   return action==='return'?game.home():game.customize()
  }
  if(tabs.includes(action)){tab=action;started=performance.now();if(tab==='Work')page='jobs'}
  if(action==='car')car=i
  if(action==='customPaint'){
   editing=true;render()
   dialog.querySelector('.paints [aria-pressed=true]').focus({preventScroll:true})
   return
  }
  if(editing&&['paint','sheen','compare','factory','cancelPaint','applyPaint'].includes(action)){
   if(!studio.change(action,i)){
    dialog.querySelector('output').textContent='Unable to save finish'
    return
   }
   if(!['cancelPaint','applyPaint'].includes(action))return
   editing=false
   render(action==='applyPaint'?'Finish applied':'')
   dialog.querySelector('[data-action=customPaint]').focus({preventScroll:true})
   return
  }
  if(action==='Garage')editing=false
  if(action==='skills'||action==='tasks')training=action==='skills'
  if(action==='more'||action==='less'&&game.atHome()&&!game.visiting()){
   if(career.train(i,action==='more'?1:-1))note=skills[i].name+' · '+s.training[i]+' / '+skillCap
  }
  if(action==='next'||action==='prev'){view=(view+(action==='next'?1:tour.length-1))%tour.length;started=performance.now()}
  if(action==='spawn'||action==='color'){
   s[action]=i;career.save();game.apply()
   note=action==='spawn'?spawns[i]+' spawn selected':'Lighting updated'
  }
  if(action==='rest'&&career.rest()){
   game.rest()
   note='Rested · +'+career.restRate()+'% XP'
  }
  if(['park','remove','deliver','service','takeOut'].includes(action))note=game.manage(action,car)
  render(note)
  dialog.querySelector(`[data-action="${btn.dataset.action}"]:enabled`)?.focus({preventScroll:true})
 }
 function draw(now){
  if(tab!=='Home')return
  if(!game.inVillage())return game.renderDistrict()
  const [,eye,target,fov]=tour[view]
  const wide=innerWidth>760
  lens.aspect=innerWidth/innerHeight
  lens.fov=fov
  lens.position.fromArray(eye)
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)lens.position.x+=.42*Math.sin((now-started)*.00032)
  lens.lookAt(...target)
  lens.setViewOffset(innerWidth,innerHeight,wide?-Math.min(innerWidth*.2,265):0,wide?0:innerHeight*.27,innerWidth,innerHeight)
  const visible=actor.visible
  actor.visible=false
  renderer.render(scene,lens)
  actor.visible=visible
 }
 return {open,draw,close:()=>editing?dialog.querySelector('[data-action=cancelPaint]').click():dialog.close(),get active(){return dialog.open},get tab(){return tab},refresh:render,notice:text=>dialog.querySelector('output').textContent=text}
}
