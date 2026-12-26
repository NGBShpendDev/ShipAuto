import {outputVolume} from '../foley.js'

export const defaults={deadzone:15,rumble:true,volume:100,sensitivity:100,scale:100,lens:100,steady:true,roadLine:true,style:true,speedLens:!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches,flashes:!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches,headMotion:!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches,flip:false,large:false,contrast:false,quiet:false,guidance:true,tint:'Mint'}
export const colors={Mint:'#77f5cf',White:'#ffffff',Coral:'#ff917b',Ice:'#72d9ff',Amber:'#ffc366'}
const key='shipauto.touring.options'
let raw
try{raw=JSON.parse(localStorage.getItem(key))}catch{}
export const prefs={...defaults}
for(const [k,v] of Object.entries(defaults)){
 if(typeof raw?.[k]===typeof v)prefs[k]=raw[k]
}
for(const [k,min,max] of [['deadzone',5,35],['volume',0,100],['sensitivity',40,200],['scale',50,100],['lens',80,130]])
 prefs[k]=Math.max(min,Math.min(max,prefs[k]))
if(!Object.hasOwn(colors,prefs.tint))prefs.tint='Mint'
export function applyPrefs(save=false){
 for(const k of ['large','contrast','quiet'])document.body.classList.toggle('tour-'+k,prefs[k])
 outputVolume(prefs.volume)
 if(save)try{localStorage.setItem(key,JSON.stringify(prefs))}catch{}
}
export function options(parent,ui,earned,resize){
 const {add,button}=ui
 const col=add(parent,'div','','tourOptions')
 const sample=add(col,'div','','settingsSample')
 const visual=add(col,'section'),input=add(col,'section')
 const turn=add(sample,'div','↱   Right in 20 m','sampleTurn')
 turn.hidden=!prefs.guidance
 const caption=add(sample,'div','','sampleCaption')
 add(caption,'b','Hava')
 add(caption,'span','Remember the way home! Bring it back to our garage.').lang='en'
 add(caption,'span','Mos e harro rrugën për në shtëpi! Ktheje në garazhin tonë.').lang='sq'
 add(visual,'h3','Readability')
 add(input,'h3','Camera & performance')
 function control(box,key,text,min,max){
  const row=add(box,'label',text)
  const field=add(row,'input')
  field.setAttribute('aria-label',text)
  field.dataset.setting=key
  if(max){
   field.type='range';field.min=min;field.max=max;field.step=5;field.value=prefs[key]
   const out=add(row,'output',field.value+'%')
   const sync=()=>{field.style.setProperty('--fill',(field.value-min)*100/(max-min)+'%');out.textContent=field.value+'%'}
   sync()
   field.oninput=()=>{prefs[key]=+field.value;sync();applyPrefs(true)}
   if(key==='scale')field.onchange=resize
  }else{
   field.type='checkbox';field.checked=prefs[key]
   field.onchange=()=>{prefs[key]=field.checked;turn.hidden=!prefs.guidance;applyPrefs(true);if(key==='steady')resize()}
  }
 }
 control(visual,'large','Larger bilingual subtitles')
 control(visual,'contrast','High contrast captions & objectives')
 control(visual,'quiet','Hide control tips')
 control(visual,'guidance','Route line & turn directions')
 control(visual,'roadLine','Glowing route line on the road')
 control(visual,'style','Style chains while driving')
 control(visual,'flashes','Lightning flashes in storms')
 control(input,'headMotion','First-person walking motion')
 control(input,'speedLens','Camera reacts to speed')
 control(input,'flip','Invert vertical look')
 control(input,'lens','Field of view',80,130)
 control(input,'sensitivity','Look speed',40,200)
 control(input,'volume','Game audio',0,100)
 control(input,'scale','Render scale',50,100)
 control(input,'steady','Steady frame rate · adapts sharpness')
 add(input,'h3','Controller')
 add(input,'p','','padStatus').setAttribute('role','status')
 control(input,'deadzone','Stick dead zone',5,35)
 control(input,'rumble','Road, drift & impact vibration')
 add(visual,'p','Route color · unlock more in Passport')
 const palette=add(visual,'div','','routeColors')
 function selectColor(){
  for(const b of palette.children){
   const selected=b.textContent===prefs.tint
   b.classList.toggle('chosen',selected)
   b.setAttribute('aria-pressed',selected)
  }
  sample.style.setProperty('--sampleRoute',colors[prefs.tint])
 }
 for(const [name,id] of [['Mint'],['White'],['Coral','driver'],['Ice','kerb'],['Amber','story']]){
  const b=button(palette,name,()=>{prefs.tint=name;applyPrefs(true);selectColor()})
  b.style.setProperty('--swatch',colors[name])
  if(id&&!earned.includes(id)){b.disabled=true;b.title='Unlock in Passport'}
 }
 selectColor()
 const reset=button(input,'Restore defaults',()=>{
  Object.assign(prefs,defaults)
  turn.hidden=!prefs.guidance
  applyPrefs(true);resize()
  for(const field of col.querySelectorAll('input')){
   const key=field.dataset.setting
   if(field.type==='checkbox')field.checked=prefs[key]
   else{
    field.value=prefs[key]
    field.style.setProperty('--fill',(field.value-field.min)*100/(field.max-field.min)+'%')
    field.nextElementSibling.textContent=field.value+'%'
   }
  }
  selectColor()
 },'restorePrefs')
 reset.title='Reset settings for this device'
 add(parent,'p','Tab   World map   ·   I   Local atlas   ·   Y   Touring action   ·   M   Story & free roam   ·   U   Shops   ·   H   Home   ·   C   Character   ·   Esc   Game menu')
}
