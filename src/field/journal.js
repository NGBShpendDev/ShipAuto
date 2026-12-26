import {fieldSites,countShots,species} from './atlas.js'
import {storage} from '../home/account.js'

let db
// Photographs are local to this browser and profile. Only nine best shots
// are retained, independently of the player's existing postcard collection.
export async function album(id,blob,score){
 if(!db)db=new Promise((resolve,reject)=>{
  const req=indexedDB.open('shipauto.nature',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('prints')
  req.onerror=()=>reject(req.error)
  req.onsuccess=()=>resolve(req.result)
 })
 const key=[storage.albumOwner,id]
 const local=await db
 return new Promise((resolve,reject)=>{
  const tx=local.transaction('prints',blob?'readwrite':'readonly')
  const store=tx.objectStore('prints'),req=store.get(key)
  req.onsuccess=()=>{if(blob&&(!req.result||req.result.score<score))store.put({blob,score},key)}
  tx.oncomplete=()=>resolve(req.result?.blob)
  tx.onabort=()=>reject(tx.error)
 })
}
export function journal(parent,{add,button},game,start,clear){
 const {career,map,story}=game,scores=career.state.surveys
 const links=[]
 const city=map.name,local=fieldSites.filter(s=>s.city===city)
 const top=add(parent,'div','','fieldHead')
 add(top,'small','NATURE   /   '+city.toUpperCase()+'    ·    '+countShots(scores,city)+' OF 3    /    COLLECTION   '+countShots(scores)+' OF 9')
 add(top,'h2','Wings of Kosovo')
 const host={Gumnshita:'Hava',Prishtina:'Besa',Gjlian:'Sage'}[city]
 add(top,'p','Walk to the wildflowers and press Y. Match the two focus marks with ← → and press Y when the frame turns green. Bring all three local shots to '+host+' in a campaign to back a neighbourhood project.')
 const grid=add(parent,'div','','fieldGrid')
 for(const s of local){
  const card=add(grid,'article')
  const photo=add(card,'div','','fieldPrint')
  const link=add(photo,'a')
  const img=add(link,'img')
  img.alt=species[s.kind].name
  // Display the same wing design as the live model until a print is saved.
  const preview=async()=>{
   const {wingPrint}=await import('./nature.js')
   if(!photo.isConnected)return
   const right=wingPrint(s.kind),left=right.cloneNode()
   left.getContext('2d').drawImage(right,0,0)
   photo.replaceChildren(left,right)
  }
  if(scores[s.id])album(s.id).then(blob=>{
   if(!photo.isConnected)return
   if(!blob)return preview()
   link.href=img.src=URL.createObjectURL(blob)
   links.push(img.src);link.download=s.title+'.jpg';link.title='Download best photograph'
  }).catch(preview)
  else preview()
  add(card,'small',species[s.kind].name.toUpperCase()+'   /   '+(scores[s.id]?scores[s.id]+' PTS':'+80 XP'))
  add(card,'h3',s.title)
  add(card,'p',s.label)
  button(card,(scores[s.id]?'Revisit ':'Track ')+s.title,()=>start({...s,event:s}),'chosen')
 }
 const foot=add(parent,'div','','streetActions')
 add(foot,'p','Best prints stay on this device. Select a photograph to download it.')
 if(story.active)for(const s of fieldSites.filter(s=>s.city!==city&&s.mode===0)){
  const target=fieldSites.find(q=>q.city===s.city&&!scores[q.id])||s
  button(foot,'Travel to '+s.city,()=>start({...target,event:target}))
 }
 button(foot,'End detour',clear)
 return ()=>links.forEach(url=>URL.revokeObjectURL(url))
}
