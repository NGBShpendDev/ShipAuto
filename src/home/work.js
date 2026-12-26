import {storage} from './account.js'
import {contracts,deeds,euro,crewBonus,radius,rentals,rentDue} from './economy.js'
import {tiers} from './career.js'

export function work(game,button,page){
 const w=storage.wallet
 if(!w)return `<section><div class="eyebrow">Private multiplayer</div><h2>Work together</h2>
 <p>Create a player account to take paid contracts, own cars and upgrade your home. Each cousin gets a separate save and €500 in starting cash.</p>
 <div class="actions">${button('account','Sign in or register',true)}</div></section>
 <section><h3>How to play</h3><h4>Open a village in Friends</h4><p>Invite up to three cousins. Choose the same job and check in at a stop together for a 25% bonus.</p></section>`
 const room=game.room(),live=room&&!room.space&&!game.campaign()&&game.inVillage()
 const j=w.job,active=contracts[j?.route]
 const wallet=`<section>
  <div class="eyebrow">Personal account &nbsp; / &nbsp; ${w.completed} jobs completed</div>
  <h2>Wallet</h2>
  <div class="wallet"><div><small>Cash</small><strong>${euro(w.cash)}</strong></div><div><small>Bank</small><strong>${euro(w.bank)}</strong></div></div>
  <div class="choices">${button('deposit:100','Deposit €100',false,w.cash<100)}${button('deposit:'+w.cash,'Deposit all',false,!w.cash)}
  ${button('withdraw:100','Withdraw €100',false,w.bank<100)}${button('withdraw:'+w.bank,'Withdraw all',false,!w.bank)}</div>
  <p>Shops, vehicles and deeds use cash. Bank funds stay on deposit until you withdraw them.</p>
  <h3>Cash activity &nbsp; / &nbsp; ${euro(w.earned)} earned</h3>
  <div class="cashHistory">${w.history.map(h=>`<div class="cashLine"><span>${h.name}</span><b>${h.amount>0?'+':'−'}${euro(Math.abs(h.amount))}</b></div>`).join('')}</div>
 </section>`
 const nav=`<div class="choices">${button('jobs','Job board',page==='jobs')}${button('deeds','Deeds',page==='deeds')}${button('rentals','Rentals',page==='rentals')}${button('Garage','Vehicles · '+w.cars.length)}</div>`
 if(page==='rentals')return wallet+`<section>${nav}<h2>Rental portfolio</h2>
 <p>Buy an income property and collect rent every 30 minutes, even when you’re offline. Each unit holds up to eight payments.</p>
 ${rentals.map(({name,price,rent},i)=>{
  const from=w.leases?.[i],now=Date.now()
  const due=from===undefined?null:rentDue(i,from,now)
  return `<div class="contract"><div><h4>${name}</h4><p>${euro(rent)} per payment${due?' · Owned':''}</p></div>
   ${!due?button('rental:'+i,'Buy · '+euro(price),false,w.cash<price):button('collect:'+i,due.amount?'Collect '+euro(due.amount):'Due in '+Math.ceil((due.next-now)/60000)+' min',!!due.amount,!due.amount)}</div>`
 }).join('')}
 <p>Reopen Rentals to refresh amounts. Your own home and garage are managed separately.</p></section>`
 if(page==='deeds')return wallet+`<section>${nav}<h2>House deeds</h2>
  <p>Improve your Gumnshita home early or earn upgrades with XP. Paid deeds count toward the next price.</p>
  ${tiers.map(({name,perk},i)=>{
   const price=deeds[i]-deeds[w.property-1],owned=i<game.career.rank.tier
   return `<div class="contract"><div><h4>${name}</h4><p>${perk}</p></div>${owned?'<small>Unlocked</small>':button('property:'+(i+1),'Buy · '+euro(price),false,w.cash<price)}</div>`
  }).join('')}</section>`
 const reconnect=!room&&!game.campaign()&&w.room
 const prompt=live?'':`<div class="actions">${room?.space?button('leave','Leave house',true):reconnect?button('rejoin','Rejoin village',true,game.riding()):button('Friends','Open Friends',true)}</div>
 <p>${game.campaign()?'Return to the village outside the campaign.':'Start or join a village in Friends to work. You can also play alone.'}</p>`
 return wallet+`<section>${nav}<h2>${j?'On duty':'Job board'}</h2>${prompt}
 ${j?`<div class="eyebrow">${active.name} &nbsp; / &nbsp; ${euro(active.pay+(j.crew?crewBonus(active):0))}</div>
 ${active.stops.map(([name],i)=>`<div class="contract"><h4>0${i+1} &nbsp; ${name}</h4><small>${i<j.index?'Done':i===j.index?'Next stop':''}</small></div>`).join('')}
 <div class="actions">${button('close','Follow marker',true,!live)}${button('cancel','Cancel job')}</div>`:
 contracts.map((route,i)=>{
  const crew=room?.roster.filter(p=>p.id!==room.own.id&&p.contract===i).length
  return `<div class="contract"><div><h4>${route.name}</h4><p>${route.foot?'On foot':'Driver or passenger'} · ${route.stops.length} stops${crew?' · '+crew+' on duty':''}</p></div>
   ${button('start:'+i,'Start · '+euro(route.pay),true,!live)}</div>`
 }).join('')}
 <h3>${j?.crew?'Crew bonus secured':'Crew bonus · +25%'}</h3>
 <p>Pick the same job and stop together at one marker. Each player earns the full payout. Stop briefly at every marker to check in automatically.</p>
 </section>`
}

let checking=false,nextTry=0
export function workTarget(p,riding,speed,playing,notify){
 const j=storage.wallet?.job
 if(!j)return
 const route=contracts[j.route],[name,x,z]=route.stops[j.index]
 const correct=riding!==!!route.foot,near=Math.hypot(p.x-x,p.z-z)<=radius(route)
 if(playing&&correct&&near&&Math.abs(speed)<2&&!checking&&performance.now()>nextTry){
  checking=true
  storage.trade('stop',j.index).then(w=>{
   notify(w.job?name+' · Checked in'+(w.job.crew&&!j.crew?' · Crew bonus secured':''):route.name+' · +'+euro(w.history[0].amount)+' · Cash '+euro(w.cash))
  }).catch(e=>{
   if(e.status!==400)notify(e.message)
  }).finally(()=>{checking=false;nextTry=performance.now()+1200})
 }
 const instruction=!correct?(route.foot?'Get out and walk to the marker':'Ride in a vehicle to the marker'):near?'Stop and hold still to check in':'Follow the marker and stop briefly'
 return {title:route.name+' · '+(j.index+1)+' / '+route.stops.length,job:[name,instruction,x,z]}
}
