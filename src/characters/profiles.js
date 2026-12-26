import {storage} from '../home/account.js'
import {initial,outfit,validLook} from './catalog.js'

const key='shipauto.characters.v1'
export function profile(name='My Ape',model='ape'){
  return {name,model,ape:initial(),human:initial('human'),sets:[]}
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
      if(!Number.isSafeInteger(p.spent)||p.spent<0)delete p.spent
    }
    if(Number.isInteger(data.active)&&data.profiles[data.active]&&data.profiles.every(p=>
      typeof p.name==='string'&&['ape','human'].includes(p.model)&&['ape','human'].every(m=>validLook(p[m])&&p[m].model===m)&&
      p.sets.every(s=>typeof s.name==='string'&&['ape','human'].includes(s.model)&&
        validLook({...p[s.model],...s.items})&&Object.keys(s.items).every(k=>Object.hasOwn(outfit(p[s.model]),k)))))return data
  }catch{ /* No usable local save. */ }
  return {active:0,profiles:[profile()]}
}
export function saveProfiles(data){
  storage.setItem(key,JSON.stringify(data))
}
export function current(data){
  const p=data.profiles[data.active]
  return p[p.model]
}
