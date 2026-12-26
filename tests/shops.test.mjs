import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {routes,chapters,emptyRadio,motor} from '../services/campaign/src/radio.ts'
import {blocked} from '../src/layout.js'
import {canStand} from '../districts/prishtina/index.js'
import {profile,current,loadProfiles,saveProfiles} from '../src/characters/profiles.js'
import {validLook,initial} from '../src/characters/catalog.js'
import {stock,balance,checkout,available,purchasedOutfits,finishUnlocked} from '../src/shops/stock.js'
import {shops,hitsShop,entrance} from '../src/shops/locations.js'

const start=(active=0)=>({active,profiles:[profile(),profile('Guest','human')]})
const {collisions}=JSON.parse(readFileSync(new URL('../districts/gjlian/assets/layout.json',import.meta.url)))
test('every district has an accessible door and a solid wall behind each shop',()=>{
  for(const [city,stores] of Object.entries(shops)){
    assert.deepEqual(stores.map(s=>s.kind),['clothing','barber'])
    for(const s of stores){
      assert(hitsShop(city,s.bx,s.bz,.32))
      assert(!entrance(city,{x:s.bx,z:s.bz}))
      assert.equal(entrance(city,{x:s.x,z:s.z}),s)
      for(let i=0;i<=4;i+=.25){
        const x=s.x+s.side*i,z=s.z+s.forward*i
        assert(!hitsShop(city,x,z,.32))
        if(city==='Prishtina')assert(canStand(x,z,.38))
        if(city==='Gjlian')assert(!collisions.some(({min,max})=>
          x>min[0]-.38&&x<max[0]+.38&&z>min[2]-.38&&z<max[2]+.38))
        if(city==='Gumnshita')assert(!blocked(x,z,.38))
      }
    }
  }
})
test('shops keep radio objectives and vehicle stops clear',()=>{
  const story=[0,1].flatMap(n=>chapters({...emptyRadio(),choices:[n,n,n]}))
  for(const route of [...routes,...story])for(const stop of route.stops){
    assert(!hitsShop(stop.district,stop.x,stop.z,motor(stop)?1.1:.34),route.id)
    assert(!entrance(stop.district,stop),route.id)
  }
})
test('all merchandise fits the multiplayer schema and charges once per profile',()=>{
  for(const active of [0,1]){
    const data=start(active),model=current(data).model
    for(const kind of ['clothing','barber']){
      for(const [tab,items] of Object.entries(stock(model,kind))){
        items.forEach(({id,price,items},index)=>{
          const bought=checkout(data,0,kind,tab,index)
          assert(validLook(current(bought)))
          assert.deepEqual(current(bought),{...initial(model),...items})
          const buyer=bought.profiles[active]
          assert.equal(balance(buyer,0),500-price)
          if(id)assert.deepEqual(buyer.purchases,[id])
          assert.deepEqual(bought.profiles[1-active],data.profiles[1-active])
          assert.deepEqual(checkout(bought,0,kind,tab,index),bought)
          assert.deepEqual(data,start(active))
        })
      }
    }
  }
})
test('unlocks and receipts survive a reload and remain separate for cousins',t=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  let raw
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>raw,setItem:(_,v)=>raw=v}})
  t.after(()=>original?Object.defineProperty(globalThis,'localStorage',original):delete globalThis.localStorage)
  const a=checkout(start(),0,'clothing','Gear',0)
  const b=checkout(a,0,'clothing','Outfits',2)
  saveProfiles(b)
  const saved=loadProfiles()
  assert.deepEqual(saved,b)
  const [owner,guest]=saved.profiles
  assert.deepEqual(purchasedOutfits(owner).map(o=>o.id),['ape-orchid'])
  assert(available(owner,'hat',4)&&!available(guest,'hat',4))
  assert(finishUnlocked(owner,15)&&!finishUnlocked(guest,15))
  assert(!finishUnlocked(owner,14))
  owner.model='human'
  assert(!finishUnlocked(owner,15))
  assert.equal(purchasedOutfits(owner).length,0)
  assert(available(owner,'hat',4))
})
test('insufficient funds and invalid items leave saves untouched, XP increases spending power',()=>{
  const a=checkout(start(),0,'clothing','Outfits',2)
  const b=checkout(a,0,'clothing','Outfits',4)
  const before=structuredClone(b)
  assert.equal(balance(b.profiles[0],0),65)
  assert.throws(()=>checkout(b,19,'clothing','Gear',0))
  assert.throws(()=>checkout(b,20,'clothing','Gear',-1))
  assert.throws(()=>checkout(b,20,'clothing','Gear',.5))
  assert.throws(()=>checkout(b,20,'barber','Haircuts',0))
  assert.throws(()=>checkout(b,NaN,'clothing','Gear',0))
  assert.deepEqual(before,b)
  const paid=checkout(b,20,'clothing','Gear',0)
  assert.equal(balance(paid.profiles[0],20),0)
  assert.equal(balance(checkout(paid,20,'clothing','Outfits',2).profiles[0],20),0)
})
test('human hair and beard shades are independent and styling preserves the original ape',()=>{
  const data=start(1)
  current(data).hat=2
  const styled=checkout(data,0,'barber','Signature',1,4)
  assert.equal(current(styled).hat,0)
  assert.equal(current(styled).hairColor,4)
  assert(available(styled.profiles[1],'cut',21))
  assert(!available(styled.profiles[1],'cut',22))
  assert.throws(()=>checkout(styled,0,'barber','Beards',1,100))
  const trimmed=checkout(styled,0,'barber','Beards',1,5)
  assert.equal(current(trimmed).beardColor,5)
  assert.equal(current(trimmed).hairColor,4)
  assert.equal(current(trimmed).cut,21)
  assert.equal(balance(trimmed.profiles[1],0),430)
  assert.deepEqual(trimmed.profiles[0],profile())
  assert.deepEqual(trimmed.profiles[1].ape,initial())
})
