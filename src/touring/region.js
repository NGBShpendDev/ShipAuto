// A schematic of the three separate gameplay spaces. The street atlas handles metres.
export const districts=[
 {name:'Gumnshita',x:240,y:357,icon:'M2 11 12 3l10 8M5 10v11h14V10m-9 11v-7h4v7'},
 {name:'Prishtina',x:600,y:175,icon:'M3 21V9h7v12m0-17h10v17M2 21h20M6 13h1m-1 4h1m7-9h2m-2 4h2m-2 4h2'},
 {name:'Gjlian',x:720,y:504,icon:'M3 10l2-6h14l2 6M3 10q2 6 6 0 3 6 6 0 4 6 6 0M5 13v8h14v-8M9 21v-5h6v5'}
]
const roads=[
 'M240 357 C265 310 335 348 339 278 S440 236 469 208 S546 185 600 175',
 'M240 357 C262 421 356 393 380 456 S494 484 527 525 S641 491 720 504',
 'M600 175 C662 195 634 230 691 243 S768 271 747 321 S704 379 735 413 S730 476 720 504'
]
// Deterministic shaded relief, cached at one resolution regardless of device scale.
let base
function terrain(){
 const canvas=document.createElement('canvas')
 canvas.width=1000;canvas.height=700
 const c=canvas.getContext('2d')
 let seed=736
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const heights=new Float32Array(700000)
 for(const size of [156,78,39,19,9,4,2]){
  const stride=Math.ceil(1000/size)+1
  const grid=Float32Array.from({length:stride*(Math.ceil(700/size)+1)},random)
  const smooth=t=>t*t*(3-2*t)
  for(let y=0;y<700;y++){
   const row=Math.floor(y/size)*stride,b=smooth(y%size/size)
   for(let x=0;x<1000;x++){
    const i=row+Math.floor(x/size),a=smooth(x%size/size)
    heights[y*1000+x]+=size*((grid[i]*(1-a)+grid[i+1]*a)*(1-b)+(grid[i+stride]*(1-a)+grid[i+stride+1]*a)*b)
   }
  }
 }
 const img=c.createImageData(1000,700)
 for(let i=0;i<heights.length;i++){
  const v=heights[i],west=heights[i-1]??v,north=heights[i-1000]??v
  const relief=(v-west+v-north)*3.4
  const line=Math.floor(v/15)!==Math.floor((north+west)/30)?15:0
  const light=relief+line+(v-140)*.14
  img.data[4*i]=22+light*.75
  img.data[4*i+1]=54+light
  img.data[4*i+2]=62+light*.82
  img.data[4*i+3]=255
 }
 c.putImageData(img,0,0)
 function path(d,color,width){
  c.strokeStyle=color;c.lineWidth=width;c.stroke(new Path2D(d))
 }
 for(let i=0;i<=1000;i+=50)path('M'+i+' 0v700 M0 '+i+'h1000','#abefe814',1)
 for(const d of [
  'M484 -10 Q411 96 497 128 T562 275 Q485 350 590 376 T629 459 Q553 518 679 569 T739 720',
  'M1020 352 Q923 400 833 370 T681 424 Q658 443 630 459'
 ]){
  path(d,'#0a2438',10);path(d,'#3594af',6);path(d,'#72c4d0',1.3)
 }
 for(const [n,{x,y}] of districts.entries()){
  c.save();c.translate(x,y);c.rotate([-.48,.29,-.27][n])
  const r=[4,9,7][n]
  for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++){
   if(Math.hypot(a,b)>r*1.1-random()*r*.42)continue
   c.fillStyle=random()<.3?'#819691':'#607d7c'
   c.fillRect(a*13,b*10,5+random()*5,3+random()*4)
  }
  c.restore()
 }
 for(const d of [
  'M-8 430 Q121 445 178 392 T240 357 Q181 303 206 205 T98 -10',
  'M580 -8 Q534 55 600 175 Q698 85 750 111 T1010 45',
  'M1010 607 Q845 650 822 546 T720 504 Q721 599 532 714',
  'M-10 120 C88 128 68 258 205 205 S336 137 339 278',
  'M380 456 Q281 506 324 560 T232 710 M747 321 Q860 310 884 177 T1020 146'
 ]){
  path(d,'#112833',6);path(d,'#789292',2)
 }
 for(const d of roads){path(d,'#07161e',10);path(d,'#a4b7ab',5);path(d,'#384e54',2)}
 return canvas
}
export function landscape(canvas,origin,selected){
 const c=canvas.getContext('2d')
 c.drawImage(base??=terrain(),0,0)
 const ids=districts.map(d=>d.name)
 for(const [i,[a,b]] of [[0,1],[0,2],[1,2]].entries()){
  const direct=origin!==selected&&[ids[a],ids[b]].every(d=>d===origin||d===selected)
  if(!direct)continue
  c.save()
  c.shadowColor='#ffb200';c.shadowBlur=13;c.strokeStyle='#ffc045';c.lineWidth=6
  const road=new Path2D(roads[i])
  c.stroke(road)
  c.shadowBlur=0;c.setLineDash([6,12]);c.strokeStyle='#614d2a';c.lineWidth=2;c.stroke(road)
  c.restore()
 }
}
