import {outputVolume} from '../foley.js'

export const defaults={volume:100,sensitivity:100,scale:100,headMotion:!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches,flip:false,large:false,contrast:false,quiet:false,guidance:true,tint:'Mint'}
export const colors={Mint:'#77f5cf',White:'#ffffff',Coral:'#ff917b',Ice:'#72d9ff',Amber:'#ffc366'}
const key='shipauto.touring.options'
let raw
try{raw=JSON.parse(localStorage.getItem(key))}catch{}
export const prefs={...defaults}
for(const [k,v] of Object.entries(defaults)){
 if(typeof raw?.[k]===typeof v)prefs[k]=raw[k]
}
for(const [k,min,max] of [['volume',0,100],['sensitivity',40,200],['scale',50,100]])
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
 const visual=add(col,'section'),input=add(col,'section')
 add(visual,'h3','Readability')
 add(input,'h3','Camera & performance')
 function control(box,key,text,min,max){
  const row=add(box,'label',text)
  const field=add(row,'input')
  if(max){
   field.type='range';field.min=min;field.max=max;field.step=5;field.value=prefs[key]
   const out=add(row,'output',field.value+'%')
   field.oninput=()=>{prefs[key]=+field.value;out.textContent=field.value+'%';applyPrefs(true)}
   if(key==='scale')field.onchange=resize
  }else{
   field.type='checkbox';field.checked=prefs[key]
   field.onchange=()=>{prefs[key]=field.checked;applyPrefs(true)}
  }
 }
 control(visual,'large','Larger bilingual subtitles')
 control(visual,'contrast','High contrast captions & objectives')
 control(visual,'quiet','Hide control tips')
 control(visual,'guidance','Route line & turn directions')
 control(input,'headMotion','First-person walking motion')
 control(input,'flip','Invert vertical look')
 control(input,'sensitivity','Look speed',40,200)
 control(input,'volume','Game audio',0,100)
 control(input,'scale','Render scale',50,100)
 add(visual,'p','Route color · claim more in Passport')
 for(const [name,id] of [['Mint'],['White'],['Coral','driver'],['Ice','kerb'],['Amber','story']]){
  if(!id||earned.includes(id))button(visual,name,()=>{prefs.tint=name;refresh()},prefs.tint===name?'chosen':'')
 }
 function refresh(){applyPrefs(true);resize();parent.replaceChildren();options(parent,ui,earned,resize)}
 button(input,'Restore defaults',()=>{Object.assign(prefs,defaults);refresh()})
 add(parent,'p','I   Atlas   ·   Y   Touring action   ·   M   Story & free roam   ·   U   Shops   ·   H   Home   ·   C   Character   ·   Esc   Game menu')
}
