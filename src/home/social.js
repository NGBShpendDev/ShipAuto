import {signedIn,accountsEnabled,storage} from './account.js'
import {rank,threshold} from './career.js'

export const houseRank=house=>rank(threshold(house.level),house.tier)
export const label=p=>p.name+' #'+p.id
export const homeActions=['account','enter','leave','invite','cancel','accept','decline','dismiss','share','rejoin','quit','session']
export function friends(game,button){
 const room=game.room(),campaign=game.campaign()
 const local=['127.0.0.1','localhost','[::1]'].includes(location.hostname)
 const tip=local?'This link works on this computer. For friends on your Wi-Fi, open Play Kosova Nights Family.command.':'Share this link with up to three friends who can reach this server.'
 if(!room){
  return `<section><div class="eyebrow">Gumnshita &nbsp; / &nbsp; Multiplayer</div>
   <h2>Friends at home</h2>
   ${accountsEnabled()?'<div class="actions">'+button('account',signedIn()?'Check invitations':'Sign in or register')+'</div>':''}
   ${campaign?button('session','Session & saves',true):button('share','Start room & copy link',true,game.riding())}
   ${!campaign&&storage.wallet?.room?button('rejoin','Rejoin last village',false,game.riding()):''}
   <p>${campaign?'Use a private campaign to visit friends.':game.riding()?'Step out of the car first.':tip}</p></section>
   <section><div class="eyebrow">How to host</div>
    <h3>01 &nbsp; Join the same room</h3><p>Everyone keeps their own home, garage and career.</p>
    <h3>02 &nbsp; Enter your home</h3><p>Choose who to invite. The room link alone only opens the shared village.</p>
    <h3>03 &nbsp; Show your collection</h3><p>Guests can explore and ride along. Only you can drive or change your garage.</p>
   </section>`
 }
 const {own,house,space,roster}=room
 const hosting=space===own.id
 const blocked=game.riding()||!game.inVillage()
 const where=!space?campaign?'Campaign':'Shared village':hosting?'Your home':label(house)+'’s home'
 const others=roster.filter(p=>p.id!==own.id)
 const rows=others.map(p=>{
  const here=hosting&&p.space===own.id
  const status=p.incoming?'Invited you home':here?'Your guest':p.outgoing?'Invite sent':space&&p.id===space?'Hosting you':!p.space?campaign?'In campaign':'In village':p.space===p.id?'At home':'Visiting'
  const controls=p.incoming?button('accept:'+p.id,'Visit',true,blocked)+button('decline:'+p.id,'Decline'):
   here?button('dismiss:'+p.id,'End visit'):p.outgoing?button('cancel:'+p.id,'Cancel invite'):
   hosting?button('invite:'+p.id,'Invite',true):''
  return `<div class="friend"><b>${p.level}</b><div><h4>${label(p)}</h4><p>${status}</p></div><div class="actions">${controls}</div></div>`
 }).join('')
 return `<section><div class="eyebrow">${campaign?'Private campaign':'Village room'} &nbsp; / &nbsp; ${label(own)}</div>
  <h2>${where}</h2>
  <div class="actions">${hosting?button('Garage','Open garage',true):button('enter','Enter my home',true,blocked)}
  ${space?button('leave',campaign?'Back to campaign':'Back to village'):''}</div>
  <p>${blocked?'Return to Gumnshita on foot to enter a home.':hosting?'Choose a player to invite. Leaving home ends all visits.':house?'Explore the property or view the collection in Garage.':'Enter your home to host, or accept a friend’s invitation.'}</p>
  <div class="upNext"><div class="actions">${campaign?button('session','Session & saves',false,!!space):button('share','Copy room link')+(signedIn()?button('account','Invite by name'):accountsEnabled()?button('account','Sign in'):'')+button('quit','Leave room')}</div>
   ${campaign?'<p>The host can copy the campaign link in Session & saves.</p>':'<input readonly aria-label="Room link"><p>'+tip+'</p>'}</div>
  </section>
  <section><div class="eyebrow">Online &nbsp; / &nbsp; ${roster.length} of 4</div>
  <h2>Friends</h2>${rows||'<div class="task"><h4>Waiting for friends</h4><p>Share the room link to get started.</p></div>'}
  <p>Invitations expire after two minutes. Guests can ride along as passengers.</p></section>`
}
