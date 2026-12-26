import {road} from '../layout.js'

export const euro=n=>'€'+n.toLocaleString('en')
export const carPrices={
 diesel:0,metro:350,regent:620,adriatic:950,velour:1250,prestige:1650,
 silber:2200,veloce:2900,moor:3500,flaka:4400,deti:5600,rrufe:7600,bora:9200,shqipe:12800
}
// The deed carries its full value towards the next renovation.
export const deeds=[0,400,1200,2700,5400,9500]
const roadStop=(name,z)=>[name,road(z),z]
export const contracts=[
 {name:'Morning post',pay:145,foot:true,stops:[
  ['Kulla steps',-4,-3.25],['Fadil’s shopfront',23,-6.6],['Workshop gate',-8,0]]},
 {name:'Valley express',pay:310,stops:[
  roadStop('Village pickup',0),roadStop('South bend',94),roadStop('North turn',-66),roadStop('Village drop',12)]},
 {name:'Midnight freight',pay:560,stops:[
  roadStop('North pickup',-18),roadStop('Ridge pass',-182),roadStop('Pasture road',116),roadStop('Hill station',-116),roadStop('Depot',-6)]}
]
export const radius=route=>route.foot?2.7:6
export const crewBonus=route=>Math.round(route.pay*.25)

// Rent accrues in real time, even between sessions. Only the server pays it out.
export const rentals=[
 {name:'Gumnshita cottage',price:850,rent:35},
 {name:'Gjlian market flat',price:2300,rent:90},
 {name:'Prishtina penthouse',price:6800,rent:240}
]
export const rentPeriod=30*60*1000
export function rentDue(index,from,now){
 const periods=Math.max(0,Math.floor((now-from)/rentPeriod))
 return {amount:Math.min(8,periods)*rentals[index].rent,next:from+(periods+1)*rentPeriod}
}
