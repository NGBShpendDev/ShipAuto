import {storage} from '../home/account.js'
import {initial,outfit,validLook} from './catalog.js'

const key='shipauto.characters.v1'
export function profile(name='My Ape',model='ape'){
  return {name,model,ape:initial(),human:initial('human'),sets:[],...(storage.wallet?{purchases:[...storage.wallet.items]}:{})}
}
// Only the old web edition forced an unedited "Player" to be human. Never
// reinterpret a saved choice made after both models became available.
function restoreStarter(data){
  if(!storage.legacyHumanStarter||data.modelChoice||data.profiles.length!==1)return data
  const p=data.profiles[0]
  if(p.name!=='Player'||p.model!=='human'||p.sets.length||p.purchases?.length||p.spent)return data
  for(const model of ['ape','human']){
    if(Object.entries(initial(model)).some(([key,value])=>p[model][key]!==value))return data
  }
  p.model='ape'
  return data
}
export function loadProfiles(){
  try{
    const data=JSON.parse(storage.getItem(key))
    for(const {human} of data.profiles){
      human.frame??=Number(human.shoulders<30&&human.hips>60)
      human.origin??=0
      for(const k of ['age','chin','chinHeight','eyeTilt','browHeight','browAngle','noseTip','nostrils','lipCurve','beardDensity'])human[k]??=50
    }
    for(const p of data.profiles){
      if(!Array.isArray(p.purchases)||!p.purchases.every(id=>typeof id==='string'))delete p.purchases
      if(storage.wallet)p.purchases=[...storage.wallet.items]
      if(!Number.isSafeInteger(p.spent)||p.spent<0)delete p.spent
    }
    if(Number.isInteger(data.active)&&data.profiles[data.active]&&data.profiles.every(p=>
      typeof p.name==='string'&&['ape','human'].includes(p.model)&&['ape','human'].every(m=>validLook(p[m])&&p[m].model===m)&&
      p.sets.every(s=>typeof s.name==='string'&&['ape','human'].includes(s.model)&&
        validLook({...p[s.model],...s.items})&&Object.keys(s.items).every(k=>Object.hasOwn(outfit(p[s.model]),k)))))return restoreStarter(data)
  }catch{ /* No usable local save. */ }
  return {active:0,profiles:[profile()]}
}
export function saveProfiles(data){
  storage.setItem(key,JSON.stringify(storage.legacyHumanStarter?{...data,modelChoice:true}:data))
}
export function current(data){
  const p=data.profiles[data.active]
  return p[p.model]
}
