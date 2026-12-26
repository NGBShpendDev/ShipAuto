import * as T from 'three'
import {opposition} from './opponents.js'

const time=s=>s.toFixed(1)+' s'
const amber=0xffbf32,ice=0x66f9ec

function marker(primary){
  const group=new T.Group(),m=new T.MeshBasicMaterial({toneMapped:false,transparent:true,opacity:primary?.88:.38,depthWrite:false})
  const ring=new T.Mesh(new T.TorusGeometry(1,.023,6,72),m)
  group.add(ring)
  const post=new T.BoxGeometry(.2,3.8,.2)
  const posts=[-1,1].map(side=>{
    const mesh=new T.Mesh(post,m)
    mesh.position.set(side*4.4,1.9,0)
    group.add(mesh)
    return mesh
  })
  const banner=new T.Mesh(new T.BoxGeometry(8.9,.16,.2),m)
  banner.position.y=3.75
  group.add(banner)
  function set(gates,i,ground){
    group.visible=!!gates[i]
    if(!group.visible)return
    const [x,z,h]=gates[i],[a,b,y=0]=gates[i-1]
    group.position.set(x,ground(x,z)+(h||.15),z)
    group.rotation.y=Math.atan2(a-x,b-z)
    ring.visible=h!=null
    for(const mesh of [...posts,banner])mesh.visible=!ring.visible
    ring.scale.setScalar(h?8:5)
    ring.rotation.x=!h?-Math.PI/2:Math.atan2(h-y,Math.hypot(a-x,b-z))
    m.color.setHex(primary?i===gates.length-1?0xffffff:amber:ice)
  }
  return {group,set}
}

export function competition(game,api,who){
  const {aircraft,courses,specials,racing}=api
  const root=new T.Group(),gates=[marker(true),marker(false)]
  root.name='Race & fly'
  root.visible=false
  game.scene.add(root)
  root.add(...gates.map(marker=>marker.group))
  const pack=opposition(game,root,racing)
  let course,run,serial,pro=false
  function update(state){
    const next=state.series?.drivers[who()]
    if(!next){
      const result=state.series?.results[who()]
      if(run&&result?.id===course.id&&state.epoch===run.epoch){
        const won=result.place?result.place===1:result.time<=course.target*1000
        if(won)game.winSeries(course)
        const label=result.place?['','Victory','2nd place','3rd place'][result.place]:won?'Mission complete':'Over target'
        game.notify(label+' · '+time(result.time/1000)+' · M → Race & fly')
      }
      if(run)pack.clear()
      root.visible=false
      run=null
      return
    }
    const changed=serial!==next.serial||run?.epoch!==state.epoch
    if(changed){
      game.clearDialog()
      game.onTrack?.()
      course=courses.find(c=>c.id===next.id)
      serial=next.serial
      pack.reset(course,next.field)
      if(next.field)pro=next.field.pro
    }
    if(changed||run.next!==next.next){
      if(!changed)game.raceSound(.6)
      gates.forEach((g,i)=>g.set(course.gates,next.next+i,game.map.ground))
    }
    pack.sync(next.field)
    run={...next,epoch:state.epoch}
    root.visible=true
  }
  function elapsed(){return run.start==null?0:Math.max(0,(Date.now()-run.start)/1000)}
  function tick(){
    if(run?.field)pack.tick(1000*elapsed(),run.next)
  }
  function HUD(){
    const [x,z,h]=course.gates[run.next],n=course.gates.length-1
    const flight=h!=null
    const lap=course.id==='boulevard'||course.id==='orbit'
    const stage=lap?'Lap '+Math.ceil(run.next*2/n)+'/2':flight?h?'Ring':'Landing':'Gate'
    const status=(run.field?'P'+(pack.rank||3)+'/3  ·  ':'')+stage+'  '+run.next+'/'+n+'  ·  '+time(elapsed())+(run.field?'':' / '+course.target+' s')
    const target=run.field&&!run.start?'W · Launch and take the lead':
      h===0?'Brake over the circle · Shift to land':flight?
      (run.next===1&&!course.airRace?'Q · Rise to ':'Fly through at ')+h+' m AGL':
      run.next===n?'Finish line':pack.rank===1?'Defend the lead':'Pass the leaders'
    return {title:course.title,icon:'flag',height:h,flight,job:[status,target,x,z]}
  }
  function radar(ctx){
    const {gates}=course
    ctx.strokeStyle='#ffbf32';ctx.lineWidth=1.05;ctx.beginPath()
    for(let i=run.next-1;i<gates.length;i++)ctx.lineTo(gates[i][0],gates[i][1])
    ctx.stroke()
    pack.radar(ctx)
  }
  function board(body,state,el,button,send){
    const records=state.series?.records??{}
    const count=Object.values(records).filter(r=>r.wins).length
    const intro=el(body,'div',null,'routeFilter')
    el(intro,'strong',count+' / '+courses.length+' won')
    if(run)button(intro,'Withdraw from '+course.title,()=>send({type:'withdraw'}))
    el(body,'p','Win against two rivals or complete a timed landing mission for 100 XP on your first win. The clock starts when you move and runs through menus.')
    const modes=['Club','Pro'].map((name,i)=>button(intro,name,()=>{pro=!!i;refresh()}))
    function refresh(){
      modes.forEach((b,i)=>{b.classList.toggle('selected',!!i===pro);b.setAttribute('aria-pressed',!!i===pro)})
    }
    refresh()
    el(intro,'small',state.mode==='solo'?'Closed roads':'Live traffic')
    const grid=el(body,'div',null,'routeGrid')
    for(const c of [...courses].sort((a,b)=>Number(aircraft(a.car)&&!a.airRace)-Number(aircraft(b.car)&&!b.airRace))){
      const race=c.airRace||!aircraft(c.car)
      const active=run&&c===course
      const item=el(grid,'article',null,'routeItem'+(active?' pinned':''))
      item.dataset.route=c.id
      const img=el(item,'img',null,'routeArt')
      img.src='/assets/garage/'+c.car+'.jpg'
      img.alt=specials[c.car].name
      img.style.cssText='width:100%;margin:0;aspect-ratio:2.5;object-fit:cover'
      const meta=el(item,'div',null,'routeMeta')
      el(meta,'small',c.district+'  ·  '+(c.airRace?'Air race':race?'Street race':'Flight mission'))
      el(meta,'span',race?Math.round(racing.track(c).length)+' m':c.target+' s')
      el(item,'h3',c.title)
      el(item,'p',c.brief)
      const record=records[c.id]
      el(item,'div',specials[c.car].name+(record?'   ·   '+(record.proWins?'★ PRO ':record.wins?'★ ':record.place?'P'+record.place+' ':'')+time(record.best/1000)+' · '+record.by:''))
      const row=el(item,'footer')
      button(row,active?'Restart':record?'Replay':race?'Race':'Launch',()=>send({type:'grid',course:c.id,pro:race&&pro}),'gold')
      if(active)button(row,'Resume',()=>body.closest('dialog').close())
    }
  }
  return {update,board,tick,HUD,radar,contact:pack.contact,get near(){return pack.near},get run(){return run}}
}
