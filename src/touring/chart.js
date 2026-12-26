import {roadTrip} from '../phase4/roads.js'
import {distance} from './events.js'

export const paint={field:'#f4b7ff',street:'#ff9179',memory:'#89ebcb',pace:'#f8bb83',sprint:'#ff8f6b',drift:'#7fe0ff',parking:'#9fcfff',freight:'#e2b3ff',place:'#eee9cf',radio:'#ffcb6e'}
const symbols={
 field:'M12 12Q3 -1 2 6Q1 13 7 13Q2 18 7 20Q10 21 12 13Q14 21 17 20Q22 18 17 13Q23 13 22 6Q21 -1 12 12M12 12L9 5M12 12L15 5',
 street:'M9 4a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 9v2a7 7 0 0 0 14 0V9M12 18v4M8 22h8',
 memory:'M3 5h18v14H3z M3 6l9 7 9-7',
 pace:'M5 22V3M5 5q4-4 8-1t8-1v10q-4 4-8 1t-8 1',
 sprint:'M12 8a7 7 0 1 0 .1 0M12 15l3-4M9 3h6M12 3v5',
 drift:'M4 20Q6 9 20 8M9 21Q11 14 21 13M16 3l5 5-5 5',
 parking:'M8 20V4h6a5 5 0 0 1 0 10H8',
 freight:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10',
 place:'M12 3l9 9-9 9-9-9z',
 car:'M4 11l3-6h10l3 6M3 11h18v7H3zM6 18v2M18 18v2',
 radio:'M3 8h18v12H3zM4 8l13-6M7 12h10M7 16h3M16 16h1',
 done:'M3 12l6 6L21 5'
}

// World coordinates stay north-up. Repaint only during interaction.
export function chart(canvas,game,points,select,nav){
 const {map,p}=game,ctx=canvas.getContext('2d')
 let w,h,scale,drag,active,legs=[],visible=[],wide=false
 const glyphs=Object.fromEntries(Object.entries(symbols).map(([id,path])=>[id,new Path2D(path)]))
 const localScale=()=>Math.min(w,h)/({Prishtina:124,Gjlian:182}[map.name]||106)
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
  if(!canvas.clientWidth||!canvas.clientHeight)return
  const zoomRatio=scale?scale/localScale():1
  const dpr=Math.min(devicePixelRatio,2)
  w=canvas.clientWidth;h=canvas.clientHeight
  canvas.width=w*dpr;canvas.height=h*dpr
  ctx.setTransform(dpr,0,0,dpr,0,0)
  scale=Math.min(17,zoomRatio*localScale())
  if(wide)overview()
  else draw()
 }
 const project=s=>[w/2+(s.x-center.x)*scale,h/2+(s.z-center.z)*scale]
 function draw(){
  const paper=ctx.createRadialGradient(w*.48,h*.46,0,w*.48,h*.46,Math.max(w,h)*.68)
  paper.addColorStop(0,'#1b3744');paper.addColorStop(1,'#091723')
  ctx.fillStyle=paper;ctx.fillRect(0,0,w,h)
  const gap=(scale<1.5?50:scale<4?20:10)*scale
  ctx.strokeStyle='#85ddda16';ctx.lineWidth=1;ctx.beginPath()
  for(let x=(w/2-center.x*scale)%gap;x<w;x+=gap){ctx.moveTo(x,0);ctx.lineTo(x,h)}
  for(let y=(h/2-center.z*scale)%gap;y<h;y+=gap){ctx.moveTo(0,y);ctx.lineTo(w,y)}
  ctx.stroke()
  ctx.save()
  ctx.translate(w/2,h/2);ctx.scale(scale,scale);ctx.translate(-center.x,-center.z)
  ctx.strokeStyle='#95bdbc33';ctx.lineWidth=.9/scale;ctx.stroke(contours)
  map.radar(ctx,true)
  if(!legs.length)nav.draw(ctx,p,'#81e6c8',scale)
  else{
   ctx.lineJoin=ctx.lineCap='round';ctx.strokeStyle='#071019';ctx.lineWidth=7/scale
   ctx.beginPath()
   for(const [x,z] of legs)ctx.lineTo(x,z)
   ctx.stroke()
   ctx.strokeStyle=paint[active.type];ctx.lineWidth=3/scale;ctx.stroke()
  }
  ctx.restore()
  // Overlapping stops remain available through search and zoom.
  const pins=[]
  const priority=q=>q===active?0:q.icon==='car'?3:q.type==='place'?2:1
  const candidates=active?[active,...points.filter(q=>q!==active)]:[...points]
  for(const q of candidates.sort((a,b)=>priority(a)-priority(b))){
   if(q!==active&&(distance(q,p)*scale<23||pins.some(other=>distance(q,other)*scale<20)))continue
   pins.push(q)
  }
  visible=pins
  pins.reverse()
  const labels=[]
  for(const item of pins){
   const [x,y]=project(item),tint=paint[item.type],selected=item===active
   if(x< -24||y< -24||x>w+24||y>h+24)continue
   const r=selected?16:item.type==='place'?9:12
   ctx.save();ctx.translate(x,y)
   if(selected){
    ctx.beginPath();ctx.arc(0,0,23,0,Math.PI*2);ctx.fillStyle='#ffbf323f';ctx.fill()
   }
   ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2)
   ctx.fillStyle=selected?'#ffbf32':'#0b1823';ctx.fill()
   ctx.strokeStyle=selected?'#fff6dc':tint;ctx.lineWidth=selected?2:1.5;ctx.stroke()
   ctx.scale(r/15,r/15);ctx.translate(-12,-12)
   ctx.strokeStyle=selected?'#0b1823':tint;ctx.lineWidth=2.7;ctx.lineJoin=ctx.lineCap='round'
   ctx.stroke(glyphs[item.done?'done':item.icon||item.type])
   ctx.restore()
  }
  for(const item of pins.reverse()){
   const [x,y]=project(item)
   ctx.font='650 12px system-ui'
   const width=ctx.measureText(item.title).width+14
   const pad=item===active?21:16
   const left=x+width+pad<(y>h-65?w-205:w)?x+pad:x-width-pad
   if(x<0||x>w||y<12||y>h-12||left<0||left+width>w)continue
   if(item!==active&&((item.icon==='car'&&scale<8)||y>h-65||(y<64&&(left<68||left+width>w-120))))continue
   if(item!==active&&(labels.some(([a,b,c])=>Math.abs(b-y)<23&&a<left+width&&c>left)||
     [p,...pins].some(q=>{const [a,b]=project(q);return a>left-12&&a<left+width+12&&Math.abs(b-y)<20})))continue
   labels.push([left,y,left+width])
   ctx.textAlign='left';ctx.fillStyle=item===active?'#ffbf32':'#07131dee';ctx.fillRect(left,y-11,width,22)
   ctx.fillStyle=item===active?'#101820':paint[item.type];ctx.fillText(item.title,left+7,y+4)
  }
  ctx.textAlign='center';ctx.font='800 11px system-ui'
  if(legs.length)for(const [i,stop] of active.event.stops.entries()){ 
   const [x,y]=project(stop)
   ctx.fillStyle=paint[active.type];ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.fill()
   ctx.fillStyle='#0b1e24';ctx.textAlign='center';ctx.fillText(i+1,x,y+4)
  }
  const [x,y]=project(p)
  ctx.save();ctx.translate(x,y);ctx.rotate(-game.pose().camera)
  ctx.beginPath();ctx.arc(0,0,21,0,Math.PI*2);ctx.fillStyle='#030c1677';ctx.fill();ctx.strokeStyle='#fff8';ctx.lineWidth=1;ctx.stroke()
  ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(9,10);ctx.lineTo(0,6);ctx.lineTo(-9,10);ctx.closePath()
  ctx.fillStyle='#fff';ctx.strokeStyle='#13272e';ctx.lineWidth=3;ctx.stroke();ctx.fill();ctx.restore()
  ctx.fillStyle='#e2f1eb';ctx.textAlign='left';ctx.font='bold 11px system-ui'
  ctx.beginPath();ctx.arc(32,33,19,0,2*Math.PI);ctx.fillStyle='#0b1723';ctx.fill()
  ctx.strokeStyle='#ffffff90';ctx.stroke()
  ctx.fillStyle='#ffbf32';ctx.textAlign='center';ctx.fillText('▲',32,31)
  ctx.fillStyle='#fff9ee';ctx.fillText('N',32,43);ctx.textAlign='left'
  const m=[100,50,20,10,5,2,1].find(n=>n*scale<Math.min(95,w*.28))||1
  ctx.fillRect(18,h-21,m*scale,2);ctx.fillText(m+' m',18,h-29)
 }
 function overview(){
  wide=true
  const {min,max}=map.root.userData.plan?.tile||map.root.userData.footprint||{min:[-110,-235],max:[110,140]}
  center.x=(max[0]+min[0])/2
  center.z=(max[1]+min[1])/2
  scale=Math.min(w/(max[0]-min[0]+80),h/(max[1]-min[1]+60))
  draw()
 }
 function locate(){wide=false;scale=localScale();center.x=p.x;center.z=p.z;draw()}
 function zoom(factor,x=w/2,y=h/2){
  wide=false
  const old=scale;scale=Math.min(17,Math.max(Math.min(.66,w/1040,h/460),scale*factor))
  center.x+=(x-w/2)*(1/old-1/scale);center.z+=(y-h/2)*(1/old-1/scale)
  draw()
 }
 canvas.onkeydown=e=>{
  if(e.metaKey||e.altKey||e.ctrlKey)return
  const v={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key]
  if(v){
   wide=false;center.x+=v[0]*35/scale;center.z+=v[1]*35/scale;draw()
  }else if(e.key==='+'||e.key==='=')zoom(1.25)
  else if(e.key==='-')zoom(.8)
  else if(e.key==='Home')locate()
  else return
  e.preventDefault()
 }
 canvas.onwheel=e=>{e.preventDefault();zoom(e.deltaY>0?.8:1.25,e.offsetX,e.offsetY)}
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId)
  drag={x:e.offsetX,y:e.offsetY,from:{...center}}
 }
 canvas.onpointermove=e=>{
  if(!drag)return
  wide=false
  center.x=drag.from.x-(e.offsetX-drag.x)/scale
  center.z=drag.from.z-(e.offsetY-drag.y)/scale
  draw()
 }
 canvas.onpointercancel=()=>drag=null
 canvas.onpointerup=e=>{
  if(!drag)return
  if(Math.hypot(e.offsetX-drag.x,e.offsetY-drag.y)<5){
   const x=center.x+(e.offsetX-w/2)/scale,z=center.z+(e.offsetY-h/2)/scale
   const pin=visible.filter(q=>distance(q,{x,z})*scale<15).sort((a,b)=>distance(a,{x,z})-distance(b,{x,z}))[0]
   select(pin||{x,z,type:'place',title:'Custom pin',detail:'Follow this bearing. Clear the pin to return to your original objective.'})
  }
  drag=null
 }
 function show(item){
  wide=false;active=item;legs=[]
  const stops=item?.event?.stops
  if(stops?.length>1){
   const xs=stops.map(s=>s.x),zs=stops.map(s=>s.z)
   center.x=(Math.min(...xs)+Math.max(...xs))/2
   center.z=(Math.min(...zs)+Math.max(...zs))/2
   scale=Math.max(.1,Math.min((w-80)/(Math.max(...xs)-Math.min(...xs)+1),(h-80)/(Math.max(...zs)-Math.min(...zs)+1),9))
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
 return {show,zoom,overview,locate,dispose:()=>observer.disconnect()}
}
