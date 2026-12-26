// The guest save never changes when an account signs in. Signed-in storage
// lives in memory and only sends the game's selected keys to this origin.
let player,dirty=false,writing,timer,conflict=false,inbox=[],status='',required=false
let store,dialog,beforeSave=()=>{},enabled=false
const isHosted=()=>location.protocol==='https:'
const showStatus=()=>{
 for(const node of document.querySelectorAll('[data-save-status]'))node.textContent=saveLabel()
 for(const node of document.querySelectorAll('[data-player]'))node.textContent=accountLabel()
}
export const accountLabel=()=>player?player.name+(inbox.length?' · '+inbox.length+' invite'+(inbox.length===1?'':'s'):''):'Player account'
export const saveLabel=()=>player?status||'Synced · '+player.name:'Saved on this device'
export const accountActive=()=>!!dialog?.open
export const signedIn=()=>!!player
export const storage={
 getItem(key){return player?store[key]??null:localStorage.getItem(key)},
 keys(){return Object.keys(player?store:localStorage)},
 get gumnshitaStep(){return this.getItem('gumnshitaStep')},
 set gumnshitaStep(value){this.setItem('gumnshitaStep',String(value))},
 setItem(key,value){
  if(!player)return localStorage.setItem(key,value)
  if(store[key]===value)return
  store[key]=String(value)
  dirty=true
  if(!conflict){
   status='Saving…';showStatus()
   clearTimeout(timer);timer=setTimeout(flush,350)
  }
 }
}
async function request(path='',data){
 const body=data?JSON.stringify({id:player?.id,...data}):undefined
 const res=await fetch('/player'+path,{method:data?'POST':'GET',cache:'no-store',redirect:'error',
  headers:data?{'Content-Type':'application/json'}:{},body,keepalive:!!body&&body.length<55000,signal:AbortSignal.timeout(22000)})
 const result=await res.json().catch(()=>({}))
 if(!res.ok)throw Object.assign(Error(result.error||'Account service unavailable.'),{status:res.status})
 return result
}
export async function flush(){
 if(!player)return true
 if(writing){await writing;return dirty&&!conflict?flush():!dirty}
 if(!dirty||conflict)return !dirty
 clearTimeout(timer)
 dirty=false
 writing=request('/save',{save:store,version:player.version}).then(result=>{
  Object.assign(player,result)
  status=dirty?'Saving…':''
 }).catch(e=>{
  dirty=true
  conflict=e.status===409||e.status===401
  status=conflict?'Sync paused · Open account':'Not synced · Retrying'
  if(!conflict)timer=setTimeout(flush,10000)
 }).finally(()=>{writing=null;showStatus()})
 await writing
 return !dirty
}
const guestData=(campaigns=false)=>{
 const data={}
 for(const key of Object.keys(localStorage)){
  if(['shipauto.home.v1','shipauto.characters.v1','gumnshitaStep'].includes(key)||
   campaigns&&/^shipauto\.campaign\.v1\.[\da-f-]{36}$/.test(key))data[key]=localStorage.getItem(key)
 }
 return data
}
function exportSave(){
 const url=URL.createObjectURL(new Blob([JSON.stringify(guestData())],{type:'application/json'}))
 const link=document.createElement('a')
 link.href=url;link.download='ShipAuto-player.json';link.click()
 setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function error(text){dialog.querySelector('output').textContent=text}
const action=(id,label,primary=false)=>`<button type="button" data-do="${id}" class="${primary?'solid':''}">${label}</button>`
const activeKey='shipauto.campaign.v1.current'
async function inboxSync(dismiss){
 if(!player)return
 const r=await request('/inbox',{dismiss})
 const changed=JSON.stringify(inbox)!==JSON.stringify(r.invites)
 inbox=r.invites
 if(changed){
  showStatus()
  if(dialog.open)drawInvites()
 }
}
function drawInvites(){
 const area=dialog.querySelector('#incoming')
 if(!area)return
 area.innerHTML=inbox.map(i=>`<div class="entry"><b>${i.name}</b>${action('join-'+i.sender,'Join',true)}${action('skip-'+i.sender,'Decline')}</div>`).join('')||'<p>No pending invitations</p>'
}
function render(mode){
 const create=mode==='create',guest=Object.keys(guestData()).length>0
 const canInvite=/^#[\da-f]{24}$/.test(location.hash)
 const header=`<header><svg viewBox="0 0 594 100"><use href="#wordmark"/></svg>${required?'':action('close','Close')}</header>`
 const auth=`<small>Player account</small><h2>${create?'Create your player':'Welcome back'}</h2>
  <form id="playerForm" data-mode="${mode}">
   <label>Player name<input name="name" required autocapitalize="none" autocomplete="username" pattern="[a-zA-Z][a-zA-Z0-9_]{2,23}" maxlength="24" placeholder="Letters, numbers and underscores"></label>
   <label>Password<input name="password" type="password" required autocomplete="${create?'new-password':'current-password'}" minlength="12" maxlength="160" placeholder="At least 12 characters"></label>
   ${create&&isHosted()?'<label>Group code<input name="code" required autocomplete="off" placeholder="From the group owner"></label>':''}
   ${create&&guest?'<label class="use"><input name="import" type="checkbox"> Copy this browser’s guest save</label>':''}
   ${create?'<details><summary>Bring a save from another game address</summary><label>ShipAuto player file<input type="file" name="file" accept=".json"></label><p>Export the guest save from Player account on your original game address. Campaign rooms stay on the original server.</p></details>':''}
   <button class="solid">${create?'Create account':'Sign in'}</button>
  </form>
  <div class="entry">${create?action('login','Sign in instead'):action('create','Create account')}${guest?action('export','Export guest save'):''}</div>
  <p>${create?'Keep your password safe. There is no email recovery.':'Sign in to load your home, cars, wardrobe and career.'}</p>`
 const profile=player?`<small>Player account</small><h2>${player.name}</h2>
  <div class="entry"><span data-save-status>${saveLabel()}</span>${action('sync','Save now')}</div>
  ${conflict?'<p>Saving stopped because this session changed. Reloading discards unsynced changes.</p>'+action('reload','Load server save'):''}
  <section><small>Room invitations</small><div id="incoming"></div></section>
  ${canInvite?`<form id="sendInvite"><label>Invite a player<input name="name" required placeholder="Player name" maxlength="24"></label><button class="solid">Send room invite</button></form>`:'<p>Start a village room in Home → Friends to invite players by name.</p>'}
  <section>${action('logout','Sign out')}</section>`:''
 dialog.innerHTML=header+(player?profile:auth)+'<output role="status"></output>'
 drawInvites()
 if(player)inboxSync().catch(()=>error('Unable to load invitations.'))
}
export function openAccount(){
 if(!enabled)return
 render('login')
 if(!dialog.open)dialog.showModal()
}
async function submit(form){
 const data=new FormData(form)
 if(form.id==='sendInvite'){
  await request('/invite',{name:data.get('name').trim(),room:location.hash.slice(1)})
  form.reset();error('Invitation sent. It expires in 15 minutes.');return
 }
 const create=form.dataset.mode==='create'
 let save=create&&data.has('import')?guestData(true):{}
 if(create&&data.get('file')?.size){
  const file=data.get('file')
  if(file.size>220000)throw Error('File too large.')
  const input=JSON.parse(await file.text())
  save={}
  for(const key of ['shipauto.home.v1','shipauto.characters.v1','gumnshitaStep'])if(input[key])save[key]=input[key]
  if(!Object.keys(save).length)throw Error('Choose a ShipAuto player file.')
 }
 await request(create?'/create':'/login',{name:data.get('name').trim(),password:data.get('password'),code:data.get('code'),save})
 sessionStorage.removeItem(activeKey)
 location.reload()
}
async function run(id){
 if(id==='close')return dialog.close()
 if(id==='export')return exportSave()
 if(id==='login'||id==='create')return render(id)
 if(id==='reload')return location.reload()
 const [op,n]=id.split('-')
 if(op==='skip')return inboxSync(Number(n))
 beforeSave()
 if(!await flush()){render();error('Save pending. Check the connection or reload the server save.');return}
 if(id==='sync'){render();return}
 if(id==='logout'){
  await request('/logout',{})
  sessionStorage.removeItem(activeKey)
  history.replaceState(null,'',location.pathname+location.search)
  location.reload()
 }
 if(op==='join'){
  const invite=inbox.find(i=>i.sender===Number(n))
  if(!invite)return
  await inboxSync(invite.sender)
  sessionStorage.removeItem(activeKey)
  history.replaceState(null,'',location.pathname+'?play#'+invite.room)
  location.reload()
 }
}
async function busy(task){
 if(dialog.hasAttribute('aria-busy'))return
 dialog.setAttribute('aria-busy','true')
 error('')
 try{await task()}catch(e){error(e.message)}
 finally{dialog.removeAttribute('aria-busy')}
}
export async function setupAccount(preview,onSave){
 beforeSave=onSave
 dialog=document.getElementById('playerAccount')
 if(preview&&!isHosted())return
 // Older local servers still serve the current UI. Keep migration available
 // at the original address even when that process predates player accounts.
 function guestExport(){
  if(!Object.keys(guestData()).length)return
  for(const button of document.querySelectorAll('[data-player]')){
   button.hidden=false;button.textContent='Export guest save';button.onclick=exportSave
  }
 }
 if(!isHosted()&&!['localhost','127.0.0.1'].includes(location.hostname))return guestExport()
 let current
 try{current=await request()}catch{
  if(!isHosted())return guestExport()
  document.getElementById('loadline').textContent='Account service unavailable. Reload to retry.'
  throw Error('Account service unavailable')
 }
 enabled=true
 required=isHosted()&&!current.id
 if(current.id){
  player=current;store=current.save
  if(!preview){
   const refresh=()=>{if(!document.hidden)inboxSync().catch(()=>{})}
   setInterval(refresh,15000)
   refresh()
   addEventListener('online',()=>flush())
   addEventListener('pagehide',()=>{onSave();flush()})
   document.addEventListener('visibilitychange',()=>{if(document.hidden){onSave();flush()}else refresh()})
  }
 }
 dialog.oncancel=e=>{if(required||dialog.hasAttribute('aria-busy'))e.preventDefault()}
 dialog.onkeydown=e=>e.stopPropagation()
 dialog.onclick=e=>{const id=e.target.closest('[data-do]')?.dataset.do;if(id)busy(()=>run(id))}
 dialog.onsubmit=e=>{e.preventDefault();busy(()=>submit(e.target))}
 for(const node of document.querySelectorAll('[data-player]')){node.hidden=preview;node.onclick=openAccount}
 showStatus()
 if(required){openAccount();await new Promise(()=>{})}
}
export const accountsEnabled=()=>enabled
