// The build prefixes the same-origin manifest. Start network I/O before
// character construction. Drop the temporary buffers once Three takes over.
const line=document.getElementById('loadline')
const total=Object.keys(files).length
let loaded=0
async function read(id){
  const response=await fetch(new URL('../'+files[id],import.meta.url))
  if(!response.ok)throw Error('Could not load '+id+' ('+response.status+')')
  const decoded=new Response(response.body.pipeThrough(new DecompressionStream('gzip')))
  const value=await (id==='people'?decoded.json():decoded.arrayBuffer())
  loaded++
  if(!line.dataset.failed){
    line.style.setProperty('--loaded',Math.round(90*loaded/total)+'%')
    line.textContent=loaded===total?'Opening the village…':'Loading models · '+loaded+' / '+total
  }
  return value
}
const pending=new Map()
for(const id of Object.keys(files)){
  const result=read(id)
  // A fetch can fail before its consumer imports this module.
  result.catch(()=>{})
  pending.set(id,result)
}
export const characterData=pending.get('people')
export async function loadModel(loader,id){
  const data=await (pending.get(id)||read(id))
  pending.delete(id)
  return loader.parseAsync(data,'')
}
