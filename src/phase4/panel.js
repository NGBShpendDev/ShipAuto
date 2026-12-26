import {menuBrand} from '../ui/menus.js'
import {storage,signedIn} from '../home/account.js'
const shelf='shipauto.campaign.v1.'
const active=shelf+'current'

export function remember(client) {
  const {credentials,state}=client
  const key=shelf+credentials.cousinId
  const name=state.cousins.find(p=>p.id===credentials.cousinId).name
  storage.setItem(key,JSON.stringify({credentials,name,mode:state.mode,host:credentials.cousinId===state.hostId}))
  sessionStorage.setItem(active,key)
}

function profiles() {
  const saves=[]
  for (const key of storage.keys()) {
    if (!key.startsWith(shelf)) continue
    try {
      const profile=JSON.parse(storage.getItem(key))
      if (profile?.credentials?.cousinId) saves.push({key,...profile})
    } catch { /* Leave an unreadable profile untouched. */ }
  }
  return saves
}

export function resumeProfile() {
  return profiles().find(p=>p.key===sessionStorage.getItem(active))
}

export function backToVillage() {
  sessionStorage.removeItem(active)
  history.replaceState(null,'',location.pathname+location.search)
  location.reload()
}

export function inviteFromURL() {
  const match=/^#campaign=([\da-f-]{36})\.([\w-]{16})$/i.exec(location.hash)
  return match ? {roomId:match[1],code:match[2]} : null
}

export function panel({game,preview,pause,connect,send,leave,canStart,client,chapterCount}) {
  const dialog=document.createElement('dialog')
  dialog.id='campaign'
  dialog.setAttribute('aria-labelledby','campaignTitle')
  document.body.append(dialog)
  let busy=false, error, roster, rosterVersion, progressVersion, page, content=dialog
  function add(tag,text,parent=content) {
    const node=document.createElement(tag)
    node.textContent=text
    parent.append(node)
    return node
  }
  function screen(kind,tag,title) {
    page=kind
    dialog.dataset.page=kind
    dialog.replaceChildren()
    content=dialog
    const wide=kind==='lobby'||kind==='controls'
    if(wide){
      content=add('section','')
      content.className='campaignArt'
      content.innerHTML=menuBrand
    }
    add('div',tag).className='area'
    add('h2',title).id='campaignTitle'
    if(wide){
      content=add('section','',dialog)
      content.className='campaignForm'
    }
    error=add('p','')
    error.setAttribute('role','alert')
    dialog.scrollTop=0
    pause()
    if(!dialog.open) dialog.showModal()
  }
  function button(label,task,primary=false,parent=content) {
    const b=add('button',label,parent)
    if(primary) b.className='primary'
    b.onclick=async()=>{
      if(busy) return
      busy=true
      dialog.setAttribute('aria-busy','true')
      error.textContent=''
      try { await task() }
      catch(e) { error.textContent=explain(e) }
      finally {busy=false;dialog.removeAttribute('aria-busy')}
    }
    return b
  }
  function close(){dialog.close()}
  function back(){
    if(page==='lobby'&&inviteFromURL())history.replaceState(null,'',location.pathname+location.search)
    close()
  }
  dialog.oncancel=e=>{
    if(busy||page==='ended')return e.preventDefault()
    if(page==='confirm'||page==='journal'){e.preventDefault();controls()}
    else if(page==='lobby'&&inviteFromURL()){e.preventDefault();back()}
  }

  function ended(reason) {
    if(!preview) sessionStorage.removeItem(active)
    screen('ended','CAMPAIGN','Session closed')
    add('p',reason)
    button('Back to village',preview?game.exitPreview:backToVillage,true)
  }

  function lobby(invite=inviteFromURL(),warning='') {
    screen('lobby','GUMNSHITA   /   CAMPAIGN',invite?'Join the cousins':'A postcard with no picture')
    dialog.toggleAttribute('data-invited',!!invite)
    const art=dialog.querySelector('.campaignArt')
    add('div',invite?'Private invitation   /   Up to four cousins':'Gumnshita   •   Prishtina   •   Gjlian',art).className='campaignTrail'
    error.textContent=warning
    const unlock=canStart()
    add('h3',invite?'Private session':preview?'Solo campaign':'Campaign & co-op').className='campaignMode'
    const saves=preview?[]:profiles().filter(s=>!invite||s.credentials.roomId===invite.roomId)
    add('p',invite?'Choose a name to join the shared story.'+(saves.length?' Returning cousins can reconnect below.':''):
      'Follow Drita’s story solo or host up to three cousins. Press M in the game for story chapters and free roam.')
    if(!invite){
      const counts=add('div','')
      counts.className='storyCounts'
      for(const [n,label] of [[25,'Main chapters'],[23,'Free-roam routes'],[4,'Cousins']]){
        const entry=add('div','',counts)
        add('b',n,entry)
        add('span',label,entry)
      }
    }
    if (invite||unlock||!preview) {
      add('label','Cousin name').htmlFor='campaignName'
      const name=add('input','')
      name.id='campaignName'
      name.setAttribute('aria-label','Cousin name')
      name.placeholder='Enter your name'
      name.maxLength=24
      name.autocomplete='off'
      name.value=storage.getItem('shipauto.lastCousin')||''
      async function begin(mode) {
        const value=name.value.trim()
        if(!value) {name.focus();throw new Error('Enter a cousin name.')}
        await connect({name:value,mode,invite})
        if(!preview) storage.setItem('shipauto.lastCousin',value)
        close()
      }
      const modes=add('div','')
      modes.className='modeActions'
      if(invite) button('Join private session',()=>begin('private'),true,modes)
      else {
        button('Play solo',()=>begin('solo'),true,modes)
        if(!preview)button('Host private session',()=>begin('private'),false,modes)
      }
      name.focus()
    }
    if(unlock&&!invite)handoff()
    if(preview) return
    if(saves.length) {
      add('h3',signedIn()?'Continue from your account':'Continue on this device')
      for(const s of saves) {
        const role=s.mode==='solo'?'Solo':s.host?'Host':'Guest'
        const row=add('div','')
        row.className='household'
        add('b',String(s.name||'?').slice(0,1).toUpperCase(),row).className='crewBadge'
        const profile=add('span',s.name,row)
        add('small',role+'   /   '+s.credentials.roomId.slice(0,6).toUpperCase(),profile)
        button('Continue',async()=>{await connect(s);close()},false,row)
      }
    }
    button('Back to village',back).className='back'
  }

  function confirmAction(title,text,action) {
    screen('confirm','HOST CONTROLS',title)
    add('p',text)
    button('Confirm',async()=>{await send(action);controls()},true)
    button('Cancel',controls).focus({preventScroll:true})
  }

  function updateRoster(state) {
    if (!dialog.open||page!=='controls') return
    updateProgress(state)
    const {credentials,invite}=client()
    const version=JSON.stringify([state.cousins.map(p=>[p.id,p.online]),state.savedAt,state.epoch,invite?.code])
    if (version===rosterVersion) return
    rosterVersion=version
    const previous=roster.querySelector('button:focus')?.textContent
    roster.replaceChildren()
    const host=credentials.cousinId===state.hostId
    const crew=add('div','',roster)
    crew.className='crewList'
    const online=state.cousins.filter(p=>p.online).length
    add('h3',state.mode==='solo'?'Your session':'Cousins   /   '+online+' online   /   '+state.cousins.length+' of 4 seats',crew)
    for(const p of state.cousins) {
      const row=add('div','',crew)
      row.className='household'
      row.dataset.online=String(p.online)
      add('b',p.name.slice(0,1).toUpperCase(),row).className='crewBadge'
      const profile=add('span',p.name+(p.id===credentials.cousinId?'  ·  You':''),row)
      add('small',(p.id===state.hostId?'Host':'Guest')+'   /   '+(p.online?'Online':'Offline'),profile)
      if(host&&p.id!==state.hostId) button('Remove',()=>confirmAction('Remove '+p.name+'?',
        'Their login and the old invite will stop working.',{type:'remove',cousinId:p.id}),false,row)
    }
    if(invite){
      const sharing=add('div','',roster)
      sharing.className='invitePanel'
      const full=state.cousins.length>=4
      const copy=button('Copy invite link',async()=>{
        const url=new URL(location.href)
        url.hash='campaign='+invite.roomId+'.'+invite.code
        const link=add('input','',box)
        box.replaceChildren(link)
        link.setAttribute('aria-label','Private invitation link')
        link.readOnly=true;link.value=url.href;link.select()
        link.onclick=()=>link.select()
        try {await navigator.clipboard.writeText(url.href);link.setAttribute('aria-label','Invite copied');add('small','Link copied',box)}
        catch {add('small','Copy the selected link to invite a cousin.',box)}
      },false,sharing)
      copy.disabled=full
      add('small',full?'All seats reserved. Offline cousins can reconnect.':
        ['localhost','127.0.0.1','[::1]'].includes(location.hostname)?'This link works on this computer.':'Only share with the cousins you want to join.',sharing)
      const box=add('div','',sharing)
      box.setAttribute('role','status')
    }
    const checkpoint=add('div','',roster)
    checkpoint.className='checkpoint'
    add('h3','Host checkpoint',checkpoint)
    const status=add('p',state.savedAt?'Saved '+new Date(state.savedAt).toLocaleString():'No checkpoint yet',checkpoint)
    status.setAttribute('role','status')
    add('small',preview?'Temporary preview. Checkpoints expire on exit.':host?
      'One slot for this story. Saving replaces the previous checkpoint.':'Only the host can save or restore shared progress.',checkpoint)
    if(host){
      button('Save checkpoint',()=>send({type:'save'}),true,checkpoint)
      if(state.savedAt)button('Restore checkpoint',()=>confirmAction('Restore checkpoint?',
        'Everyone returns to the saved progress and steps out of their vehicle.',{type:'restore'}),false,checkpoint)
    }
    if(previous&&previous!=='Remove')Array.from(roster.querySelectorAll('button')).find(b=>b.textContent===previous)?.focus({preventScroll:true})
  }

  function updateProgress(state) {
    const title=state.quest.active?.title??'The family tape'
    const stats=[['Missions',state.quest.completed.length,5],['Objectives',state.quest.journal.length,15]]
    if(state.radio)stats.push(['Radio Ura',state.radio.chapter,chapterCount?.()??20],
      ['Routes',Object.values(state.radio.runs).filter(r=>r.wins).length,23])
    const version=JSON.stringify([title,stats])
    if(version===progressVersion)return
    progressVersion=version
    dialog.querySelector('#campaignTitle').textContent=title
    const summary=dialog.querySelector('.campaignProgress')
    summary.replaceChildren()
    for(const [label,value,max] of stats){
      const item=add('div','',summary)
      add('span',label,item)
      add('b',value+' / '+max,item)
      const bar=add('progress','',item)
      bar.setAttribute('aria-label',label)
      bar.max=max
      bar.value=value
    }
  }

  function controls() {
    const {state}=client()
    screen('controls',state.mode==='solo'?'SOLO CAMPAIGN':'PRIVATE SESSION','')
    add('div','',dialog.querySelector('.campaignArt')).className='campaignProgress'
    progressVersion=null
    add('h3','Session & saves').className='campaignMode'
    roster=add('div','')
    roster.className='sessionBody'
    rosterVersion=null
    updateRoster(state)
    const actions=add('div','')
    actions.className='sessionActions'
    button('Resume',close,true,actions)
    if(state.quest.journal.length) button('Read journal',()=>{
      screen('journal','ENGLISH   /   ALBANIAN','Family journal')
      const journal=add('div','')
      journal.className='familyLog'
      for(const line of client().state.quest.journal) {
        const entry=add('article','',journal)
        add('h3',line.speaker+' · '+line.by,entry)
        add('p',line.en,entry).lang='en'
        add('small',line.sq,entry).lang='sq'
      }
      button('Back',controls).focus({preventScroll:true})
    },false,actions)
    button(preview?'Leave preview':'Leave session',leave,false,actions)
    if(state.radio)add('small','Press M in the game for the route book and full journal.')
    actions.firstElementChild.focus({preventScroll:true})
  }

  function handoff(){
    const control=add('button','')
    control.className='handoff'
    control.textContent=game.auto?'Take over · P':'Auto play · P'
    control.onclick=()=>game.toggleAuto()
  }
  function choose(kind,options) {
    screen(kind,kind==='travel'?'DISTRICT TRAVEL':'FADIL’S COUNTER',kind==='travel'?'Where to?':'Open the tape with…')
    for(const [label,cmd] of options) button(label,async()=>{await send(cmd);close()})
    button('Cancel',close)
    handoff()
  }
  return {lobby,controls,choose,updateRoster,ended,close,
    get canAuto(){return dialog.open&&!busy&&!!dialog.querySelector('.handoff')},
    get open(){return dialog.open}}

}

export function explain(e) {
  const errors={
    ROUTE_CAR:'Use the same car or reset the route in M.',IN_RACE:'Reset or finish timed routes first.',LOCKED:'Complete the required lead first.',BRAKE:'Brake before delivery.',
    SESSION_CLOSED:'This login was replaced or removed. Choose a saved game to reconnect.',
    ACCESS_DENIED:'That login or invitation is no longer valid.', FULL:'All four cousin slots are reserved.',
    NAME_TAKEN:'A cousin already uses that name.', BAD_NAME:'Use letters, numbers, spaces, periods, apostrophes or hyphens.',
    TOO_FAR:'Move closer first.', SEAT_TAKEN:'That seat was just taken.', WRONG_STEP:'Another cousin advanced the mission.',
    STALE_WORLD:'The host restored a checkpoint.', DRIVER_ONLY:'Only the driver can do that.',
    EXIT_FIRST:'Step out first.', WRONG_VEHICLE:'Bring the vehicle carrying the loudspeaker.'
  }
  return errors[e.code] || (e instanceof TypeError?'Campaign service unavailable. Check port 8787 and try again.':e.message)
}
