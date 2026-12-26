import {shops} from './locations.js'

// X and Z in interior metres. The door faces the centre aisle in both plans.
export function floorPlan(store){
  const barber=store.kind==='barber',index=['Gumnshita','Prishtina','Gjlian'].indexOf(store.city)
  const host=barber?['Luan','Dren','Arben'][index]:['Elira','Hana','Nora'][index]
  const boxes=[],stations=[]
  const zone=(id,label,x,z,r,tab)=>stations.push({id,label,x,z,r,tab})
  const block=(x,z,w,d)=>boxes.push({x,z,w:w/2,d:d/2})
  zone('door','Return to '+store.city,0,5.68,1.42)
  block(0,-3.82,3.3,.84)
  block(0,-4.86,1,.7)
  zone('service','Talk to '+host,0,-2.86,1.77,barber?'Signature':'Outfits')
  for(const s of [-1,1]){
    block(s*5.38,0,.93,11.99)
    block(s*4.46,4.98,.82,.84)
    if(barber){
      block(s*2.96,-1.26,1.1,1.46)
      block(s*3.35,-4.98,2.55,1.04)
      block(s*4.54,2.15,.87,2.68)
      zone(s<0?'trim':'chair',s<0?'Beard trim':'Sit for a cut',s*2.96,-1.02,2.04,s<0?'Beards':'Signature')
      zone(s<0?'products':'lounge',s<0?'Hair colour & cuts':'Browse styles',s*3.98,2.15,1.42,s<0?'Haircuts':'Signature')
    }else{
      block(s*2.91,.12,1.48,2.18)
      zone(s<0?'rack':'gear',s<0?'Browse outfits':'Try exclusive gear',s*2.91,.12,2.08,s<0?'Outfits':'Exclusive')
      zone(s<0?'rail':'shelf',s<0?'Shop the rail':'Browse exclusives',s*4.53,-2.69,1.5,s<0?'Tops':'Exclusive')
    }
  }
  if(!barber){
    block(-3.4,-5.04,2.46,1.72)
    zone('fitting','Fitting room',-3.37,-3.84,1.49,'Outfits')
    zone('mirror','Try local gear',3.38,-4.98,1.67,'Exclusive')
  }
  function clear(x,z,r=.31){
    if(Math.abs(x)>5.8-r||Math.abs(z)>5.94-r)return false
    return !boxes.some(b=>Math.hypot(Math.max(0,Math.abs(x-b.x)-b.w),Math.max(0,Math.abs(z-b.z)-b.d))<r)
  }
  function nearest(p){
    let best,dist=Infinity
    for(const s of stations){
      const d=Math.hypot(s.x-p.x,s.z-p.z)
      if(d<s.r&&d<dist){best=s;dist=d}
    }
    return best
  }
  return {host,barber,index,stations,clear,nearest}
}

// Private fitting poses never go over the wire. Interior coordinates are
// independent from the authoritative street pose used for travel and saves.
export function shopPose(o){
  if(typeof o?.city!=='string'||!Object.hasOwn(shops,o.city)||!shops[o.city].some(s=>s.kind===o.kind))return null
  if(![o.x,o.z,o.yaw,o.speed].every(Number.isFinite)||Math.abs(o.x)>5.8||Math.abs(o.z)>6||
     Math.abs(o.yaw)>Math.PI+.001||o.speed<0||o.speed>5)return null
  return {city:o.city,kind:o.kind,x:o.x,z:o.z,yaw:o.yaw,speed:o.speed}
}
