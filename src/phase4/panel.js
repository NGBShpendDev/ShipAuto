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
    if(kind==='lobby'){
      content=add('section','')
      content.className='campaignArt'
      content.innerHTML=menuBrand
    }
    add('div',tag).className='area'
    add('h2',title).id='campaignTitle'
    if(kind==='lobby'){
      content=add('section','',dialog)
      content.className='campaignForm'
    }
    error=add('p','')
    error.setAttribute('role','alert')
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
  dialog.oncancel=e=>{if(busy||page==='ended')e.preventDefault()}

  function ended(reason) {
    if(!preview) sessionStorage.removeItem(active)
    screen('ended','CAMPAIGN','Session closed')
    add('p',reason)
    button('Back to village',preview?game.exitPreview:backToVillage,true)
  }

  function lobby(invite=inviteFromURL(),warning='') {
    screen('lobby','GUMNSHITA   /   CAMPAIGN',invite?'Join the cousins':'A postcard with no picture')
    error.textContent=warning
    const unlock=canStart()
    add('h3',invite?'Private session':preview?'Solo campaign':'Campaign & co-op').className='campaignMode'
    add('p',invite?'Choose a name for this private session.':unlock?
      'Follow Drita’s story or explore all three districts. Press M to switch between the 17 main chapters and 18 free-roam routes. Neighbours can unlock two extra chapters in the same save.':
      'Start the shared story and free roam now, or finish the five village jobs first. Press M in a session for routes, photos and travel.')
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
      if(invite) button('Join private session',()=>begin('private'),true)
      else {
        button('Play solo',()=>begin('solo'),true)
        if(!preview) button('Host private session',()=>begin('private'))
      }
      name.focus()
    }
    if(unlock&&!invite)handoff()
    if(preview) return
    const saves=profiles().filter(s=>!invite || s.credentials.roomId===invite.roomId)
    if(saves.length) {
      add('h3',signedIn()?'Continue from your account':'Continue on this device')
      for(const s of saves) {
        const role=s.mode==='solo'?'Solo':s.host?'Host':'Guest'
        const row=add('div','')
        row.className='household'
        add('span',s.name+' · '+role+' · '+s.credentials.roomId.slice(0,6),row)
        button('Continue',async()=>{await connect(s);close()},false,row)
      }
    }
    button('Back to village',()=>{if(invite)history.replaceState(null,'',location.pathname+location.search);close()}).className='back'
  }

  function confirmAction(title,text,action) {
    screen('confirm','HOST CONTROLS',title)
    add('p',text)
    button('Confirm',async()=>{await send(action);controls()},true)
    button('Cancel',controls)
  }

  function updateRoster(state) {
    if (!dialog.open||page!=='controls') return
    updateProgress(state)
    const version=JSON.stringify([state.cousins.map(p=>[p.id,p.online]),state.savedAt,state.epoch])
    if (version===rosterVersion) return
    rosterVersion=version
    roster.replaceChildren()
    const host=client().credentials.cousinId===state.hostId
    for(const p of state.cousins) {
      const row=add('div','',roster)
      row.className='household'
      add('span',p.name+(p.id===state.hostId?' · Host':'')+(p.online?'':' · Offline'),row)
      if(host&&p.id!==state.hostId) button('Remove',()=>confirmAction('Remove '+p.name+'?',
        'Their login and the old invite will stop working.',{type:'remove',cousinId:p.id}),false,row)
    }
    if(host) {
      if(preview) add('p','This preview is temporary. Checkpoints last until you exit.',roster)
      add('p',state.savedAt?'Checkpoint · '+new Date(state.savedAt).toLocaleString():'Set a checkpoint to come back to this moment.',roster)
      button('Save checkpoint',()=>send({type:'save'}),true,roster)
      if(state.savedAt) button('Restore checkpoint',()=>confirmAction('Restore checkpoint?',
        'Everyone returns to the saved progress and steps out of their vehicle.',{type:'restore'}),false,roster)
    }
  }

  function updateProgress(state) {
    const title=state.quest.active?.title??'The family tape'
    const stats=[['Missions',state.quest.completed.length,5],['Objectives',state.quest.journal.length,15]]
    if(state.radio)stats.push(['Radio Ura',state.radio.chapter,chapterCount?.()??12],
      ['Routes',Object.values(state.radio.runs).filter(r=>r.wins).length,18])
    const version=JSON.stringify([title,stats])
    if(version===progressVersion)return
    progressVersion=version
    dialog.querySelector('#campaignTitle').textContent=title
    const summary=dialog.querySelector('.campaignProgress')
    summary.replaceChildren()
    function stat(label,value,max){
      const item=add('div','',summary)
      add('span',label,item)
      add('b',value+' / '+max,item)
      const bar=add('progress','',item)
      bar.setAttribute('aria-label',label)
      bar.max=max
      bar.value=value
    }
    for(const row of stats)stat(...row)
  }

  function controls() {
    const game=client(), {state}=game
    screen('controls',state.mode==='solo'?'SOLO CAMPAIGN':'PRIVATE SESSION','')
    add('div','').className='campaignProgress'
    progressVersion=null
    if(state.radio){
      add('small','Press M in the game for the route book and the full journal.')
    }
    roster=add('section','')
    rosterVersion=null
    updateRoster(state)
    if(game.invite) {
      button('Copy invite link',async()=>{
        const url=new URL(location.href)
        url.hash='campaign='+game.invite.roomId+'.'+game.invite.code
        const link=add('input','',box)
        box.replaceChildren(link)
        link.readOnly=true;link.value=url.href;link.select()
        try {await navigator.clipboard.writeText(url.href);link.setAttribute('aria-label','Invite copied');add('small','Link copied',box)}
        catch {add('small','Copy the selected link to invite a cousin.',box)}
      })
      const box=add('div','')
    }
    if(state.quest.journal.length) button('Read journal',()=>{
      screen('journal','ENGLISH   /   ALBANIAN','Family journal')
      for(const line of game.state.quest.journal) {
        add('h3',line.speaker+' · '+line.by)
        add('p',line.en).lang='en'
        add('small',line.sq).lang='sq'
      }
      button('Back',controls)
    })
    button(preview?'Leave preview':'Leave session',leave)
    button('Resume',close)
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
