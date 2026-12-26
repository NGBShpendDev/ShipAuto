export {scans}
const line=document.getElementById('loadline')
const low=new URLSearchParams(location.search).has('low')
const pending=new Map()
const active=Object.keys(files).filter(id=>id!=='reflection'||!low)
const total=active.reduce((sum,id)=>sum+sizes[id],0)
let received=0,phase='',phasePercent=0
line.addEventListener("progress",()=>progress(0))
function progress(n){
  received+=n
  if(line.dataset.failed)return
  const pct=Math.min(100,Math.round(100*received/total))
  line.style.setProperty('--loaded',(phasePercent||pct*.88)+'%')
  const action=line.dataset.action
  line.textContent=(action?action+'  /  ':'')+(phase||(received>=total?'Opening the village…':'Loading models · '+pct+'%'))
}
progress(0)
async function read(id){
  const response=await fetch(new URL('../'+files[id],import.meta.url))
  if(!response.ok)throw Error('Could not load '+id+' ('+response.status+')')
  const stream=response.body.pipeThrough(new DecompressionStream('gzip'))
  const value=await new Response(stream).arrayBuffer()
  progress(sizes[id])
  return columnar.includes(id)?meshColumns(value,false):value
}
for(const id of active){
  const result=read(id)
  result.catch(()=>{}) // a model may fail before its consumer imports this file
  pending.set(id,result)
}
function takePack(id){
  const result=pending.get(id)
  pending.delete(id)
  return result
}
export const reflection=low?null:takePack('reflection').catch(()=>null)
export const characterData=takePack('people').then(decodeWardrobe)
characterData.catch(()=>{})
export async function loadModel(loader,id){
  return loader.parseAsync(await (takePack(id)||read(id)),'')
}
// Begin texture fetches during module loading, before the world constructor.
// Browser image requests use the same mode as Three's anonymous ImageLoader.
for(const id of ['alps','sky','road','court','grass','stone','lime']){
  const image=new Image()
  image.crossOrigin='anonymous'
  image.src=new URL('../'+scans[id],import.meta.url)
}

// Yield before procedural assembly and the first GPU submission so a click,
// a cancel or a screen reader update can be handled between expensive stages.
export async function stage(text,pct){
  phase=text
  phasePercent=pct
  progress(0)
  if(document.visibilityState==='visible'){
    if(globalThis.scheduler?.yield)await scheduler.yield()
    else await new Promise(resolve=>setTimeout(resolve,0))
  }
}
