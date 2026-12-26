// Free-roam driving style. Drifts, close passes and flat-out runs build one
// chain. Easing off banks it, an impact breaks it. Simulation time only.
export const driftRate=(slide,speed)=>slide>.28&&Math.abs(speed)>5.5?90*slide*Math.min(1.5,Math.abs(speed)/14):0
export const chainXP=points=>points<60?0:Math.max(3,Math.min(40,Math.round(points/20)))

export function styleChain(){
 let points=0,idle=0,label='',passes=0
 const kinds=new Set(),near=new Map(),rested=new Map()
 const multiplier=()=>1+.5*Math.max(0,kinds.size-1)
 function clear(){points=idle=passes=0;label='';kinds.clear()}
 function add(kind,amount){
  kinds.add(kind);label=kind;points+=amount;idle=0
 }
 return {
  clear(){clear();near.clear();rested.clear()},
  get active(){return points>=12},
  get points(){return Math.round(points*multiplier())},
  get multiplier(){return multiplier()},
  get label(){return label==='Close pass'&&passes>1?label+' ×'+passes:label},
  get left(){return Math.max(0,1-idle/2.4)},
  advance(dt,{speed,slide=0,rough=false,limit=30,impact=false,close=[]}){
   if(impact){
    const lost=Math.round(points*multiplier())
    clear();near.clear()
    return lost>=60?{lost}:null
   }
   idle+=dt
   for(const [id,t] of rested)if(t<=dt)rested.delete(id);else rested.set(id,t-dt)
   const drift=driftRate(slide,speed)
   if(drift)add('Drift',drift*dt)
   else if(!rough&&speed>.82*limit)add('Flat out',22*dt)
   const present=new Set()
   for(const {id,relative} of close){
    present.add(id)
    near.set(id,Math.max(near.get(id)||0,relative))
   }
   // A pass counts once the other car is clear again without contact.
   for(const [id,relative] of near)if(!present.has(id)){
    near.delete(id)
    if(relative<9||rested.has(id))continue
    rested.set(id,6);passes++
    add('Close pass',55+Math.min(45,relative))
   }
   if(points&&idle>2.4){
    const banked=Math.round(points*multiplier())
    clear()
    return banked>=60?{banked}:null
   }
   return null
  }
 }
}
