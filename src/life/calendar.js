export const booths={
 Gumnshita:{x:-13.7,z:8.03,yaw:Math.PI,label:'Oven yard',guests:['Hava','Fadil']},
 Prishtina:{x:6,z:3,yaw:-Math.PI/2,label:'Kurrizi passage',guests:['Besa','Luan']},
 Gjlian:{x:-19,z:-11,yaw:0,label:'Market square',guests:['Sage','Teuta']}
}
export function atBooth(city,p,r=.35){
 const {x,z,yaw}=booths[city],dx=p.x-x,dz=p.z-z
 return Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw))<1.56+r&&Math.abs(dx*Math.sin(yaw)+dz*Math.cos(yaw))<.53+r
}
export function front(city){
 const {x,z,yaw,label}=booths[city]
 return {x:x+1.95*Math.sin(yaw),z:z+1.95*Math.cos(yaw),title:label}
}
// Sunday can follow the valley and a street encore in older campaigns.
export function sundayOnAir(radio){
 if(!radio)return false
 const end=radio.eastFirst?(radio.encoreFirst?23:22):14
 return radio.chapter>=end&&radio.choices[radio.eastFirst?5:3]!==undefined
}
export const stamp=m=>[Math.floor(m/60),Math.floor(m%60)].map(n=>String(n).padStart(2,'0')).join(':')
const times=[0,300,365,480,670,752,910,990,1060,1170,1260,1380,1440]
export function clock(start=1122){
 let minute=start,override=null,last='',storm=false
 function sample(){
  const h=minute/60,night=h<5.75||h>=20.5
  const index=times.findIndex(t=>t>minute)
  const phase=h<5?'Late night':h<8?'Dawn':h<12?'Morning':h<17?'Afternoon':h<20.5?'Evening':'Night'
  const wet=override??(storm||[2,5,8].includes(index))
  const open=h>=18||h<1
  return {minute,night,phase,wet,open,storm,display:stamp(minute),
   forecast:storm?'Storm over the pass':(wet?'Rain':'Clear')+' · '+(override!==null?'manual until '+stamp(times[index]%1440):wet?'clearing at '+stamp(times[index]):'showers at '+stamp([300,670,990].find(t=>t>minute)??300))}
 }
 function advance(dt,chapter){
  minute=(minute+dt*.75)%1440
  storm=chapter===9
  const front=times.findIndex(t=>t>minute)+'/'+storm
  if(last!==front){override=null;last=front}
  return sample()
 }
 const jump=m=>{override=null;minute=m;return sample()}
 function rain(){override=!sample().wet;return sample()}
 return {advance,jump,rain,sample}
}

// Sidewalk beats. Last point is the sheltered stop by the radio desk.
export const walks={
 Gumnshita:[
  [[-18,4.8],[-16.65,5.4],[-14.87,6.69]],
  [[-9.4,6.45],[-11.4,6.1],[-12.58,6.67]],
  [[-16.3,11.7],[-18.45,9.5],[-17.8,7.4],[-15.95,7.29]]
 ],
 Prishtina:[
  [[1.2,18],[1.2,8],[2.4,4.1],[4.78,4.15]],
  [[2,-6],[2,-1.5],[3.15,1],[4.68,1.87]],
  [[-2,16],[-2,7],[-.5,3.8],[3.16,3.24]]
 ],
 Gjlian:[
  [[-8,-7.65],[-13,-8.1],[-17.82,-9.67]],
  [[-29,-8.54],[-24,-8.54],[-20.25,-9.68]],
  [[-28,-10.3],[-24.1,-10.2],[-21.42,-10]]
 ]
}
