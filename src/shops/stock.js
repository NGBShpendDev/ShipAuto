import {initial,outfit,options,hair} from '../characters/catalog.js'

// IDs are also the receipt keys. A bundle unlocks its finish for individual
// pieces, and is available as a complete look under Outfits.
export const finishes=['Lagoon','Saffron','Orchid','Glacier','Cherry','Cypress']
const collections=[
  ['lagoon','Lake run',165,13, [8,6,0],[3,2,1],1,1],
  ['rally','Rally club',195,14,[14,4,1],[2,1,2],2,1],
  ['orchid','After hours',225,15,[3,2,5],[0,2,1],0,3],
  ['glacier','First snow',180,16,[10,8,3],[2,2,2],2,4],
  ['cherry','Redline',210,17,[11,4,1],[3,1,1],1,1],
  ['cypress','Ridge trail',175,18,[2,1,3],[1,1,2],3,0]
]
const gear=[
  ['ranch','Western hat','Wide brim · brass trim',85,'hat',{hat:4,hatColor:11}],
  ['pilot','Sunset pilots','Gold frames · amber lenses',95,'glasses',{glasses:5,lensColor:5}],
  ['token','Compass chain','Double chain · compass pendant',125,'neck',{neck:5,neckColor:5}],
  ['cargo','Courier bag','Crossbody · quick-release buckle',110,'pack',{pack:4,packColor:6}]
]
const signatures=[
  ['snow','Frost fade','Platinum tips · dark roots',60,20],
  ['berry','Berry braid','Rose tips · chestnut roots',70,21],
  ['honey','Honey waves','Amber ends · dark roots',80,22],
  ['midnight','Midnight bob','Blue ends · black roots',65,23]
]
const special={hat:4,glasses:5,neck:5,pack:4,cut:20}
export const baseDyes=13
export const balance=(profile,xp)=>Math.max(0,500+xp-(profile.spent??0))
export const owns=(profile,id)=>profile.purchases?.includes(id)??false
export function available(profile,key,i){
  if(i<(special[key]??Infinity))return true
  if(key==='cut')return owns(profile,signatures[i-20]?.[0])
  return owns(profile,gear.find(row=>row[4]===key)?.[0])
}
export function finishUnlocked(profile,i){
  return i<baseDyes||owns(profile,profile.model+'-'+collections[i-baseDyes]?.[0])
}
export function stock(model,kind){
  if(kind==='barber'){
    if(model!=='human')return {}
    return {
      Signature:signatures.map(([id,name,detail,price,cut])=>({id,name,detail,price,icon:'character',items:{cut,hairColor:cut===21?1:0}})),
      Haircuts:hair.cut.slice(0,20).map((name,cut)=>({name,detail:'Classic cut',price:0,items:{cut},icon:'character'})),
      Beards:hair.beard.map((name,beard)=>({name,detail:'Shave & trim',price:0,items:{beard},icon:'character'})),
    }
  }
  if(kind!=='clothing')return {}
  const schema=options[model]
  return {
    Outfits:collections.map(([key,name,price,color,human,ape,hat,glasses])=>{
      const [top,bottom,shoes]=model==='ape'?ape:human
      const items={...outfit(initial(model)),top,bottom,shoes,hat,glasses,topColor:color,hatColor:color,
        bottomColor:1,shoeColor:color,lensColor:1}
      if(model==='human'&&['cherry','rally'].includes(key))items.hat=0
      return {id:model+'-'+key,name,price,items,icon:'top',color,detail:[schema.top[top],schema.bottom[bottom],schema.shoes[shoes]].join(' · ')}
    }),
    Gear:gear.map(([id,name,detail,price,icon,items])=>({id,name,detail,price,icon,items}))
  }
}
export function purchasedOutfits(profile){
  return stock(profile.model,'clothing').Outfits.filter(item=>owns(profile,item.id))
}

// Return a new save only after validating the current catalog and balance.
// Callers write it once before publishing the changed appearance to peers.
export function checkout(data,xp,kind,tab,index,tint){
  const profile=data.profiles[data.active],model=profile.model
  const item=stock(model,kind)[tab]?.[index]
  if(!item||!Number.isInteger(index)||!Number.isSafeInteger(xp)||xp<0)throw Error('Choose a valid item.')
  const cost=owns(profile,item.id)?0:item.price
  if(balance(profile,xp)<cost)throw Error('Earn more career XP to afford this item.')
  const next=structuredClone(data),buyer=next.profiles[next.active]
  if(cost){
    buyer.spent=(buyer.spent??0)+cost
    buyer.purchases??=[]
    buyer.purchases.push(item.id)
  }
  Object.assign(buyer[model],item.items)
  if(kind==='barber'){
    buyer.human.hat=0
    if(tint!==undefined){
      if(!Number.isInteger(tint)||!hair.hairColor[tint])throw Error('Choose a valid shade.')
      buyer.human[tab==='Beards'?'beardColor':'hairColor']=tint
    }
  }
  return next
}
