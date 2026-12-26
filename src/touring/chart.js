import {roadTrip} from '../phase4/roads.js'
import {distance} from './events.js'

export const paint={memory:'#89ebcb',pace:'#f8bb83',parking:'#9fcfff',freight:'#e2b3ff',place:'#eee9cf',radio:'#ffcb6e'}
const letters={memory:'N',pace:'R',parking:'P',freight:'F',place:'•',radio:'M'}

// World coordinates stay north-up. Repaint only during interaction.
export function chart(canvas,game,points,select,nav){
 const {map,p}=game,ctx=canvas.getContext('2d')
 let w,h,scale,drag,active,legs=[]
 // Contours use the same elevation function as the tires. Cache once per chart.
 const contours=new Path2D()
 if(map.name==='Gumnshita'){
  const level=(x,z)=>Math.floor(map.ground(x,z)/1.5)
  for(let x=-116;x<116;x+=2)for(let z=-234;z<140;z+=2){
   const h=level(x,z)
   if(h!==level(x+2,z)){contours.moveTo(x+1,z-1);contours.lineTo(x+1,z+1)}
   if(h!==level(x,z+2)){contours.moveTo(x-1,z+1);contours.lineTo(x+1,z+1)}
  }
 }
 const center={x:p.x,z:p.z}
 function fit(){
  if(!canvas.clientWidth)return
  const dpr=Math.min(devicePixelRatio,2)
  w=canvas.clientWidth;h=canvas.clientHeight
  canvas.width=w*dpr;canvas.height=h*dpr
  ctx.setTransform(dpr,0,0,dpr,0,0)
  scale??=Math.min(w,h)/({Prishtina:124,Gjlian:182}[map.name]||115)
  draw()
 }
 const project=s=>[w/2+(s.x-center.x)*scale,h/2+(s.z-center.z)*scale]
 function draw(){
  ctx.fillStyle='#142e35';ctx.fillRect(0,0,w,h)
  const gap=(scale<1.5?50:scale<4?20:10)*scale
  ctx.strokeStyle='#85ddda16';ctx.lineWidth=1;ctx.beginPath()
  for(let x=(w/2-center.x*scale)%gap;x<w;x+=gap){ctx.moveTo(x,0);ctx.lineTo(x,h)}
  for(let y=(h/2-center.z*scale)%gap;y<h;y+=gap){ctx.moveTo(0,y);ctx.lineTo(w,y)}
  ctx.stroke()
  ctx.save()
  ctx.translate(w/2,h/2);ctx.scale(scale,scale);ctx.translate(-center.x,-center.z)
  ctx.strokeStyle='#72bbaa25';ctx.lineWidth=.9/scale;ctx.stroke(contours)
  map.radar(ctx,true)
  if(!legs.length)nav.draw(ctx,p,'#81e6c8',scale)
  else{
   ctx.lineWidth=3/scale;ctx.strokeStyle=paint[active.type]
   ctx.beginPath()
   for(const [x,z] of legs)ctx.lineTo(x,z)
   ctx.stroke()
  }
  ctx.restore()
  const pins=[...points].sort((a,b)=>(a===active)-(b===active))
  const labels=[]
  for(const item of pins){
   const [x,y]=project(item),tint=paint[item.type],selected=item===active
   ctx.beginPath();ctx.arc(x,y,selected?14:10,0,Math.PI*2)
   ctx.fillStyle=selected?tint:'#0b1e24';ctx.fill()
   ctx.strokeStyle=tint;ctx.lineWidth=2;ctx.stroke()
   ctx.textAlign='center';ctx.font='800 11px system-ui'
   ctx.fillStyle=selected?'#0b1e24':tint
   ctx.fillText(item.done?'✓':letters[item.type],x,y+4)
  }
  for(const item of pins.reverse()){
   const [x,y]=project(item)
   ctx.font='650 12px system-ui'
   const width=ctx.measureText(item.title).width+14
   const left=x+width+18<(y>h-65?w-205:w)?x+16:x-width-16
   if(x<0||x>w||y<0||y>h)continue
   if(item!==active&&(labels.some(([a,b,c])=>Math.abs(b-y)<23&&a<left+width&&c>left)||
     points.some(q=>{const [a,b]=project(q);return a>left-12&&a<left+width+12&&Math.abs(b-y)<20})))continue
   labels.push([left,y,left+width])
   ctx.textAlign='left';ctx.fillStyle='#0c1d24ed';ctx.fillRect(left,y-11,width,22)
   ctx.fillStyle=paint[item.type];ctx.fillText(item.title,left+7,y+4)
  }
  if(legs.length)for(const [i,stop] of active.event.stops.entries()){
   const [x,y]=project(stop)
   ctx.fillStyle=paint[active.type];ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.fill()
   ctx.fillStyle='#0b1e24';ctx.textAlign='center';ctx.fillText(i+1,x,y+4)
  }
  const [x,y]=project(p)
  ctx.save();ctx.translate(x,y);ctx.rotate(-game.pose().camera)
  ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(9,10);ctx.lineTo(0,6);ctx.lineTo(-9,10);ctx.closePath()
  ctx.fillStyle='#fff';ctx.strokeStyle='#13272e';ctx.lineWidth=3;ctx.stroke();ctx.fill();ctx.restore()
  ctx.fillStyle='#e2f1eb';ctx.textAlign='left';ctx.font='bold 11px system-ui'
  ctx.fillText('↑  N',16,25)
  const m=scale>6?5:scale>2?10:50
  ctx.fillRect(18,h-21,m*scale,2);ctx.fillText(m+' m',18,h-29)
 }
 function zoom(factor,x=w/2,y=h/2){
  const old=scale;scale=Math.min(17,Math.max(.66,scale*factor))
  center.x+=(x-w/2)*(1/old-1/scale);center.z+=(y-h/2)*(1/old-1/scale)
  draw()
 }
 canvas.onwheel=e=>{e.preventDefault();zoom(e.deltaY>0?.8:1.25,e.offsetX,e.offsetY)}
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId)
  drag={x:e.offsetX,y:e.offsetY,from:{...center}}
 }
 canvas.onpointermove=e=>{
  if(!drag)return
  center.x=drag.from.x-(e.offsetX-drag.x)/scale
  center.z=drag.from.z-(e.offsetY-drag.y)/scale
  draw()
 }
 canvas.onpointercancel=()=>drag=null
 canvas.onpointerup=e=>{
  if(!drag)return
  if(Math.hypot(e.offsetX-drag.x,e.offsetY-drag.y)<5){
   const x=center.x+(e.offsetX-w/2)/scale,z=center.z+(e.offsetY-h/2)/scale
   const pin=points.filter(q=>distance(q,{x,z})*scale<15).sort((a,b)=>distance(a,{x,z})-distance(b,{x,z}))[0]
   select(pin||{x,z,type:'place',title:'Custom pin',detail:'Follow this bearing. Clear the pin to return to your original objective.'})
  }
  drag=null
 }
 function show(item){
  active=item;legs=[]
  const stops=item?.event?.stops
  if(stops?.length>1){
   const xs=stops.map(s=>s.x),zs=stops.map(s=>s.z)
   center.x=(Math.min(...xs)+Math.max(...xs))/2
   center.z=(Math.min(...zs)+Math.max(...zs))/2
   scale=Math.min((w-80)/(Math.max(...xs)-Math.min(...xs)+1),(h-80)/(Math.max(...zs)-Math.min(...zs)+1),9)
   for(let i=1;i<stops.length;i++){
    const leg=roadTrip(map.name,stops[i-1],stops[i],1)
    if(leg)legs.push(...leg.path)
   }
  }
  else if(!item){center.x=p.x;center.z=p.z}
  else{
   const [x,y]=project(item)
   if(x<50||x>w-50||y<50||y>h-50){center.x=item.x;center.z=item.z}
  }
  draw()
 }
 fit()
 const observer=new ResizeObserver(fit)
 observer.observe(canvas)
 return {show,zoom,dispose:()=>observer.disconnect()}
}
