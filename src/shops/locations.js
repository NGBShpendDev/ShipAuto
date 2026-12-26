import {districts} from '../characters/collections.js'
// Local +Z points out from each shop window. Use the same doors for scenery,
// collision, proximity prompts and navigation.
function front(city,kind,bx,y,bz,side){
  const barber=kind==='barber',forward=side?0:1
  return {
    city,kind,bx,y,bz,side,forward,back:city==='Gumnshita'?.2:1.7,x:bx+side*1.7,z:bz+forward*1.7,
    title:barber?'TEHU':'FIJE',label:barber?'Barber shop':districts[city].label,
    icon:barber?'scissors':'wardrobe',color:barber?'#52e2cd':districts[city].color
  }
}
export const shops={
  Gumnshita:[front('Gumnshita','clothing',17.18,0,21,-1),front('Gumnshita','barber',-5.18,0,24,1)],
  Prishtina:[front('Prishtina','clothing',-8.05,.04,-3,1),front('Prishtina','barber',8.05,.04,-3,-1)],
  Gjlian:[front('Gjlian','clothing',16.5,.14,20.2,0),front('Gjlian','barber',-16.5,.14,20.2,0)]
}
export function hitsShop(city,x,z,r){
  for(const s of shops[city]){
    const across=(x-s.bx)*s.forward-(z-s.bz)*s.side,depth=(x-s.bx)*s.side+(z-s.bz)*s.forward
    if(Math.abs(across)<3.4+r&&depth<.6+r&&depth> -s.back-r)return true
  }
  return false
}
export function entrance(city,p){
  return shops[city].find(s=>Math.hypot(s.x-p.x,s.z-p.z)<2.15&&
    (p.x-s.bx)*s.side+(p.z-s.bz)*s.forward>.6)
}
