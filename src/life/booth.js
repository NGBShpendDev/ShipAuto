import * as T from 'three'
import {joint,box,oval,ring,line,finish} from '../characters/shapes.js'
import {transmitter} from './airwaves.js'
import {booths} from './calendar.js'

const brass=0xc8964e,oak=0x804327,ink=0x142426,linen=0xe9d8b9,rust=0xb63724,blue=0x276061
function goods(group,name,choice){
 const b=(...v)=>box(group,...v),o=(...v)=>oval(group,...v)
 if(name==='Hava'&&!choice||name==='Sage'){
  b(oak,0,.04,0,.65,.08,.39)
  for(const s of [-1,1])b(0xc68a56,0,.084,s*.19,.67,.075,.02)
  for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){
   const x=i*.19,z=j*.105,y=.14+(1-Math.abs(j))*.042
   if(name==='Hava'){
    o(0xe8a45a,x,y,z,.098,.056,.059)
    for(const d of [-.037,0,.037])b(linen,x+d,y+.055,z,.013,.004,.04).rotation.y=.35
   }else if(choice){
    o(i===j?0xb5ac46:rust,x,y,z,.064,.066,.064)
    b(0x403325,x,y+.06,z,.008,.038,.008)
   }else{
    b(linen,x,y+.056,z,.15,.21,.022).rotation.x=-.32
    o(rust,x,y+.05,z+.016,.017,.05,.007)
   }
  }
 }else if(name==='Besa'||name==='Hava'){
  for(let i=0;i<9;i++){
   const x=i*.068-.27,h=.2+(i%3)*.038
   if(name==='Besa'&&choice){
    b(linen,x,.09+i*.016,0,.255,.012,.21).rotation.y=i*.17
    b(blue,x,.098+i*.016,0,.21,.006,.164).rotation.y=i*.17
   }else{
    b([blue,rust,oak,linen][i%4],x,h*.5,0,.06,h,.19)
    b(brass,x,h*.72,.098,.052,.015,.005)
   }
  }
 }else if(name==='Luan'&&!choice){
  for(let i=-1;i<=1;i++)for(const z of [-.09,.09]){
   const x=i*.195
   b(linen,x,.08,z,.113,.16,.113)
   b(blue,x,.08,z,.118,.069,.118)
   b(ink,x,.165,z,.13,.017,.13)
  }
 }else if(name==='Teuta'){
  for(let i=-1;i<=1;i+=2){
   b(ink,i*.185,.178,0,.26,.34,.23)
   for(const j of [0,1])ring(group,brass,i*.185,.105+j*.145,.12,.059,.059,.008)
  }
  if(choice){b(ink,0,.2,.12,.017,.4,.017);o(0x8c9b9b,0,.42,.12,.044,.07,.044)}
 }else{
  b(name==='Luan'?ink:rust,0,.126,0,.54,.252,.3)
  b(brass,0,.169,.153,.18,.073,.013)
  b(ink,0,.257,0,.57,.018,.31)
  line(group,ink,[[-.2,.25,0],[-.13,.33,.08],[.13,.33,.08],[.2,.25,0]],.012)
  if(choice)line(group,blue,[[.2,.245,.05],[.29,.12,.11],[.2,-.12,.32],[-.08,.16,.175]],.014)
 }
 finish(group)
}

export function kiosk(scene){
 const root=joint(scene),body=joint(root)
 root.name='Radio Ura · listening post'
 const b=(...v)=>box(body,...v)
 for(const s of [-1,1]){
  b(ink,1.44*s,1.19,-.34,.076,2.38,.076)
  b(brass,1.44*s,1.19,-.291,.015,2.38,.013)
  b(oak,1.44*s,1.98,.02,.07,.06,.91).rotation.x=-.57
  b(blue,1.445*s,.48,0,.049,.96,.82)
 }
 b(ink,0,.42,0,2.86,.83,.79)
 for(let i=0;i<29;i++)b(i%2?0x28666a:0x214d51,(i-14)*.1,.45,.41,.095,.87,.045)
 b(oak,0,.93,0,3.09,.105,1.02)
 b(brass,0,.857,.454,3.06,.034,.021)
 b(ink,0,2.28,-.29,3.04,.47,.116)
 for(let i=-8;i<=8;i++){
  const c=i%2?linen:rust
  b(c,i*.188,2.56,.11,.188,.048,1.5).rotation.x=.124
  b(c,i*.188,2.383,.85,.188,.181,.036)
 }
 // Field recorder with spools, grille and pull-out aerial.
 b(ink,0,1.177,0,.73,.39,.32)
 b(oak,0,1.17,.152,.69,.342,.03)
 for(const s of [-1,1]){
  oval(body,ink,.146*s,1.204,.185,.108,.108,.019)
  ring(body,brass,.146*s,1.204,.208,.097,.097,.008)
  oval(body,linen,.146*s,1.204,.209,.026,.026,.007)
 }
 line(body,brass,[[.32,1.28,0],[.32,1.46,0],[.51,1.84,0]],.008)
 for(let i=-4;i<5;i++)b(i===-4?rust:linen,i*.05,1.053,.18,.043,.027,.038)
 finish(body)
 const string=joint(root)
 for(let i=-6;i<7;i++)oval(string,0xffdd85,i*.23,1.955+.003*i*i,.77,.038,.054,.038)
 line(string,ink,[[-1.51,2.16,.77],[0,2.015,.77],[1.51,2.16,.77]],.008)
 finish(string)
 const glow=string.children[0].material
 glow.emissive.setHex(0xffaa39)
 const lamp=new T.PointLight(0xffbd72,0,6,2)
 // The light stays in the scene when the kiosk is hidden. A change in the
 // number of lights would rebuild every lit material and freeze the game.
 scene.add(lamp)
 const sheet=document.createElement('canvas')
 sheet.width=1024;sheet.height=512
 const ctx=sheet.getContext('2d'),texture=new T.CanvasTexture(sheet)
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
 function placard(y,z,width,height,top,bottom){
  const geo=new T.PlaneGeometry(width,height),uv=geo.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setY(i,1-(top+(1-uv.getY(i))*(bottom-top))/512)
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({map:texture,toneMapped:false}))
  mesh.position.set(0,y,z);root.add(mesh)
 }
 placard(2.276,-.224,2.91,.42,0,152)
 placard(.46,.439,2.47,.69,172,488)
 let previous,city,pa
 const displays=new Map()
 function update(name,map,weather,visits,finale,p,feature,live,t){
  const loc=booths[name]
  root.visible=Math.hypot(p.x-loc.x,p.z-loc.z)<83
  if(!root.visible){lamp.intensity=0;return}
  if(city!==name){
   root.position.set(loc.x,map.ground(loc.x,loc.z),loc.z);root.rotation.y=loc.yaw;city=name
   lamp.position.set(0,1.96,.64).applyAxisAngle(root.up,loc.yaw).add(root.position)
  }
  if(feature&&!pa)pa=transmitter(root)
  pa?.(!!feature,live,t)
  const key=[name,weather.open,visits.map(v=>v.host+v.option),finale,feature?.id,live].join('/')
  lamp.intensity=weather.night?14:weather.wet?6:1.8
  glow.emissiveIntensity=weather.open?1.7:.05
  if(key===previous)return
  previous=key
  for(const item of displays.values())item.visible=false
  for(const v of visits){
   const id=v.host+v.option
   if(!displays.has(id)){
    const g=joint(root,loc.guests.indexOf(v.host)? .92:-.92,.985,0)
    goods(g,v.host,v.option);g.name=v.label;displays.set(id,g)
   }
   displays.get(id).visible=true
  }
  ctx.fillStyle='#102d32';ctx.fillRect(0,0,1024,512)
  ctx.textAlign='center';ctx.fillStyle='#ffda93';ctx.font='900 86px system-ui'
  ctx.fillText('RADIO   /   URA',512,106)
  ctx.fillStyle='#fff1d0';ctx.fillRect(0,172,1024,340)
  ctx.fillStyle='#a63623';ctx.font='800 38px system-ui'
  ctx.fillText(name.toUpperCase()+'    •    '+(live?'LIVE    /    NË TRANSMETIM':finale?'SUNDAY EDITION':weather.open?'ON AIR':'18:00 – 01:00'),512,247)
  ctx.fillStyle='#12383a';ctx.font='850 78px system-ui'
  ctx.fillText(feature?.title||visits.at(-1)?.label||'MIRË SE VINI',512,352,970)
  ctx.font='700 36px system-ui'
  ctx.fillText(feature?feature.host+'    /    '+(live?'LISTENING PARTY':'EVERY HOUR'):visits.length===2?visits[0].label+'   +   '+visits[1].label:'ZËRAT E LAGJES    /    01',512,432,950)
  texture.needsUpdate=true
 }
 return {update,root,hide(){root.visible=false;lamp.intensity=0}}
}
