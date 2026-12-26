import * as T from 'three'
import {choiceKeys} from '../ui/menus.js'

const palette=[
 ['Factory',null],['Cherry','#fd353c'],['Saffron','#ffb316'],['Pine','#0fbb91'],
 ['Adriatic','#218bff'],['Iris','#af78ff'],['Pearl','#f4eee7'],['Graphite','#373e4c']
]
function coat(car,finish){
 const color=palette[finish?.paint||0][1]
 const rgba=car.paintTint.value
 if(color)new T.Color(color).toArray(rgba)
 rgba[3]=color?1:0
 car.satin.value=finish?.satin?1:0
}

// Draw only on demand. Reuse the fleet's geometry, shaders and environment.
// The preview never moves, opens or recolours a vehicle in the simulation.
export function paintStudio(game,dialog){
 const {career,cars,renderer}=game
 const saved=career.state.finishes
 for(const car of cars)coat(car,saved[car.spec.id])
 const stage=new T.Scene(),camera=new T.PerspectiveCamera(30,1,.1,100)
 stage.background=new T.Color('#14212d')
 const light=new T.DirectionalLight(0xfff1dd,2.8)
 light.position.set(2,6,-3)
 const rim=new T.DirectionalLight(0xc2e1ff,3.6)
 rim.position.set(-3,3,4)
 stage.add(light,rim,new T.HemisphereLight(0xdaf0ff,0x665748,1.65))
 let car,model,draft,angle,canvas,request,drag,compare=false
 const redraw=()=>{if(!request)request=requestAnimationFrame(draw)}
 const resize=new ResizeObserver(redraw)
 function draw(){
  request=0
  if(!dialog.open||!canvas?.isConnected||!canvas.clientHeight)return
  const src=renderer.domElement
  const aspect=canvas.clientWidth/canvas.clientHeight
  const width=Math.min(src.width,Math.round(src.height*aspect)),height=Math.round(width/aspect)
  if(!width||!height)return
  canvas.width=width;canvas.height=height
  camera.aspect=src.width/src.height
  const {length,width:beam}=car.spec
  const distance=Math.max(3.05,length*.69,Math.hypot(length,beam)/aspect*1.22)
  camera.fov=2*Math.atan(distance*src.height/(height*15))*180/Math.PI
  camera.position.set(Math.sin(angle)*7.2,2.64,-Math.cos(angle)*7.2)
  camera.lookAt(0,.64,0)
  camera.updateProjectionMatrix()
  const current=saved[car.spec.id]
  try{
   coat(car,compare?current:draft||current)
   renderer.render(stage,camera)
   canvas.getContext('2d').drawImage(src,(src.width-width)/2,(src.height-height)/2,width,height,0,0,width,height)
  }finally{coat(car,current)}
 }
 function clear(){
  resize.disconnect()
  if(model)stage.remove(model)
  model=car=canvas=draft=drag=null
  compare=false
 }
 dialog.addEventListener('close',clear)
 choiceKeys(dialog,'.paints button')
 choiceKeys(dialog,'.sheens button')
 function mount(index,edit){
  const next=cars[index]
  if(next!==car){
   clear()
   car=next
   model=car.clone()
   model.visible=true
   model.position.set(0,0,0)
   model.rotation.set(0,0,0)
   stage.add(model)
   angle=-.87
  }
  if(edit)draft??={paint:0,satin:false,...saved[car.spec.id]}
  else {draft=null;compare=false}
  canvas=dialog.querySelector('.vehicleStage canvas')
  resize.disconnect()
  resize.observe(canvas)
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e.clientX}
  canvas.onpointermove=e=>{
   if(drag==null)return
   angle-=(e.clientX-drag)*.012
   drag=e.clientX
   redraw()
  }
  canvas.onpointercancel=canvas.onpointerup=()=>drag=null
  canvas.onkeydown=e=>{
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    angle+=e.key==='ArrowLeft'?-.32:.32
    e.preventDefault();redraw()
   }
  }
  if(edit)sync()
  redraw()
 }
 function sync(){
  dialog.querySelectorAll('.paints button,.sheens button').forEach(b=>{
   const [group,id]=b.dataset.action.split(':')
   b.setAttribute('aria-pressed',Number(id)===(group==='paint'?draft.paint:+draft.satin))
  })
  const shown=compare?saved[car.spec.id]||{paint:0}:draft
  dialog.querySelector('.paintLabel').textContent=(compare?'Saved  /  ':'')+palette[shown.paint][0]+'  /  '+(shown.satin?'Satin':'Gloss')
  dialog.querySelector('[data-action=compare]').setAttribute('aria-pressed',compare)
  redraw()
 }
 function change(action,index){
  compare=action==='compare'&&!compare
  if(action==='paint')draft.paint=index
  if(action==='sheen')draft.satin=!!index
  if(action==='factory')draft={paint:0,satin:false}
  if(action==='applyPaint'){
   const id=car.spec.id,original=saved[id]
   if(draft.paint||draft.satin)saved[id]={...draft}
   else delete saved[id]
   career.save()
   if(!career.saved){
    if(original)saved[id]=original
    else delete saved[id]
    return false
   }
   coat(car,draft)
  }
  sync()
  return true
 }
 return {mount,change,clear}
}

export function paintControls(button){
 const colors=palette.map(([label,color],i)=>`<button data-action="paint:${i}" style="--chip:${color||'linear-gradient(135deg,#899aaa,#fff 50%,#485564 51%)'}" title="${label}" aria-label="${label}"></button>`).join('')
 return `<div class="finishOptions">
  <div class="eyebrow">Body color</div>
  <div class="paints">${colors}</div>
  <div class="eyebrow">Finish</div>
  <div class="sheens">${button('sheen:0','Gloss')}${button('sheen:1','Satin')}</div>
  <div class="actions">${button('compare','Compare saved')}${button('factory','Factory reset')}</div>
  <p>Saved per model for your view of the fleet. Other players keep their own colors.</p>
  <div class="actions">${button('applyPaint','Apply finish',true)}${button('cancelPaint','Cancel')}</div>
 </div>`
}
