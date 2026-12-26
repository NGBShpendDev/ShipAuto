// The album uses blobs outside localStorage so an image never crowds out a save.
let database
function gallery(){
 if(!database)database=new Promise((resolve,reject)=>{
  const req=indexedDB.open('shipauto.postcards',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('shots',{autoIncrement:true})
  req.onerror=()=>reject(req.error)
  req.onsuccess=()=>resolve(req.result)
 })
 return database
}
async function access(action){
 const db=await gallery()
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('shots','readwrite'),store=tx.objectStore('shots')
  let result
  const req=store.getAllKeys()
  req.onsuccess=()=>{
   const keys=req.result
   if(action instanceof Blob){
    if(keys.length>=12)store.delete(keys[0])
    store.add(action)
   }else if(action)store.delete(action)
   const all=store.getAll()
   all.onsuccess=()=>{result=all.result.map((blob,i)=>({blob,id:keys[i]})).reverse()}
  }
  tx.oncomplete=()=>resolve(result)
  tx.onabort=()=>reject(tx.error)
 })
}
function download(url){
 const link=document.createElement('a')
 link.download='Kosova-Nights-'+Date.now()+'.jpg';link.href=url;link.click()
}
export function postcards(parent,{add,button},image,town,earned){
 const body=add(parent,'div','','postLayout')
 const photo=add(body,'canvas'),ctx=photo.getContext('2d')
 const panel=add(body,'section')
 const formats={'Landscape':1.6,'Square':1,'Portrait':.8}
 const films={Natural:'none',Warm:'sepia(.25) saturate(1.22) contrast(1.04)',Mist:'saturate(.66) brightness(1.12)'}
 if(earned.includes('ink'))films.Sepia='sepia(.8) contrast(1.15)'
 if(earned.includes('beat'))films.Night='hue-rotate(18deg) brightness(.75) saturate(1.6)'
 if(earned.includes('radio'))films.Silver='grayscale(1) contrast(1.24)'
 function select(text,choices){
  const node=add(add(panel,'label',text),'select')
  for(const s of choices)add(node,'option',s)
  node.oninput=paint
  return node
 }
 function slide(text,value,min=0,max=100){
  const n=add(add(panel,'label',text),'input')
  n.type='range';n.min=min;n.max=max;n.value=value;n.oninput=paint
  return n
 }
 const format=select('Format',Object.keys(formats)),film=select('Film',Object.keys(films))
 const frame=select('Frame',['Location','Clean',...(earned.includes('all')?['Postmark']:[])])
 const zoom=slide('Zoom',100,100,250),x=slide('Horizontal',50),y=slide('Vertical',50)
 const light=slide('Exposure',100,50,160)
 function paint(){
  const ratio=formats[format.value],sw=Math.min(image.width,image.height*ratio)*100/zoom.value,sh=sw/ratio
  const w=photo.width=Math.round(1600*Math.min(1,ratio)),h=photo.height=Math.round(w/ratio)
  ctx.filter=(films[film.value]==='none'?'':films[film.value])+' brightness('+light.value+'%)'
  ctx.drawImage(image,(image.width-sw)*x.value/100,(image.height-sh)*y.value/100,sw,sh,0,0,w,h)
  ctx.filter='none'
  if(frame.value==='Clean')return
  ctx.fillStyle='#f7f1e1';ctx.fillRect(0,h-105,w,105)
  ctx.fillStyle='#152f34';ctx.font='italic 800 49px system-ui';ctx.fillText(town,48,h-36)
  ctx.font='650 24px system-ui';ctx.textAlign='right';ctx.fillText('KOSOVA NIGHTS    /    KOSOVË',w-48,h-40)
  if(frame.value==='Postmark'){
   ctx.translate(w-147,h-132);ctx.rotate(-.3)
   ctx.strokeStyle=ctx.fillStyle='#dc512e';ctx.lineWidth=6;ctx.textAlign='center'
   ctx.beginPath();ctx.arc(0,0,92,0,Math.PI*2);ctx.stroke()
   ctx.font='800 29px system-ui';ctx.fillText('KOSOVË',0,-8);ctx.font='700 19px system-ui';ctx.fillText('3  /  3',0,29)
  }
 }
 paint()
 const shelf=add(parent,'div','','postShelf'),urls=new Set()
 function clean(){for(const url of urls)URL.revokeObjectURL(url);urls.clear()}
 const status=add(panel,'small','Last 12 saved here')
 async function load(action){
  try{
   const pics=await access(action)
   if(!shelf.isConnected)return
   clean();shelf.replaceChildren()
   for(const {id,blob} of pics){
    const cell=add(shelf,'div'),img=add(cell,'img')
    img.src=URL.createObjectURL(blob);urls.add(img.src)
    img.alt='Saved postcard '+id
    button(cell,'JPG',()=>download(img.src))
    button(cell,'Delete',e=>{
     if(e.target.textContent==='Confirm')load(id)
     else e.target.textContent='Confirm'
    })
   }
   if(action instanceof Blob)status.textContent='Saved in album · '+pics.length+' / 12'
  }catch{status.textContent='Album unavailable · download a JPG instead'}
 }
 button(panel,'Save to album',()=>photo.toBlob(blob=>load(blob),'image/jpeg',.91),'chosen')
 button(panel,'Download JPG',()=>download(photo.toDataURL('image/jpeg',.94)))
 load()
 return clean
}
