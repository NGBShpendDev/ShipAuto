import {storage} from '../home/account.js'
import {districts} from '../characters/collections.js'
import {icon} from '../characters/icons.js'
import {dyes,hairColors} from '../characters/catalog.js'
import {current,saveProfiles} from '../characters/profiles.js'
import {balance,checkout,owns,stock,finishes,baseDyes} from './stock.js'

export function counter({el,stage,focus,store,data,onApply,close}){
  const $=s=>el.querySelector(s)
  const barber=store.kind==='barber'
  const line=districts[store.city]
  const catalog=stock(current(data).model,store.kind,store.city)
  const categories=Object.keys(catalog)
  let tab=categories[0],index=0,tint
  const customer=()=>data.profiles[data.active]
  el.dataset.shop=store.kind
  if(!barber)el.style.setProperty('--shop-color',line.color)
  el.setAttribute('aria-label',store.title)
  $('nav').innerHTML=icon(barber?'scissors':'wardrobe')+'<strong>'+store.title+'</strong> · '+store.city
  $('.overline').innerHTML='<span></span><b></b><output aria-label="Balance"></output>'
  $('.overline b').textContent=customer().name
  $('.heading').innerHTML='<h2>'+(barber?'Barber':line.label)+'</h2>'
  const leave=$('[data-do=reset]')
  leave.textContent=leave.title=store.fitting?'Back':'Leave'
  leave.removeAttribute('aria-label')
  leave.dataset.do='close'
  const pay=$('[data-do=apply]')
  pay.removeAttribute('aria-label')
  pay.removeAttribute('title')
  pay.dataset.do='purchase'
  if(stage.walk){
    const walk=document.createElement('button')
    walk.textContent='Try on floor'
    walk.dataset.do='walk'
    pay.before(walk)
  }
  const preview=$('.lookCaption')
  preview.querySelector('span').textContent=barber?'Style preview':'Fitting room'
  const number=document.createElement('small')
  $('.heading').append(number)
  const note=document.createElement('div')
  note.className='shop-note'
  note.textContent=storage.wallet?'Cash · H → Work for jobs and banking':'Earn €1 per career XP · Each profile starts with €500'
  $('.actions').after(note)
  const palette=document.createElement('div')
  palette.className='swatches'
  if(barber)$('.subnav').after(palette)
  let lastItem,busy=false
  function render(){
    const income=store.xp(),funds=storage.wallet?.cash??balance(customer(),income)
    const rows=$('.rows'),savedScroll=rows.scrollTop
    const item=catalog[tab][index],equipped=current(data)
    const previous=document.activeElement?.dataset.do
    number.textContent=String(index+1).padStart(2,'0')+' / '+String(catalog[tab].length).padStart(2,'0')
    preview.querySelector('b').textContent=item.name
    const price=owns(customer(),item.id)?0:item.price
    const trying={...equipped,...item.items}
    if(barber){
      trying.hat=0
      const key=tab==='Beards'?'beardColor':'hairColor'
      if(tint!==undefined)trying[key]=tint
      const shades=['Black','Chestnut','Brown','Copper','Blond','Silver','Auburn','Plum','Blue','Teal']
      palette.innerHTML=hairColors.map((color,i)=>`<button data-do="shade:${i}" style="--dye:${color}" title="${shades[i]}" aria-label="${shades[i]}" aria-pressed="${i===trying[key]}"></button>`).join('')
    }
    const same=Object.keys(equipped).every(k=>equipped[k]===trying[k])
    $('.overline output').textContent='€'+funds.toLocaleString('en')
    $('.subnav').innerHTML=categories.map(t=>`<button data-do="category:${t}" aria-pressed="${tab===t}">${t}</button>`).join('')
    const chip=o=>o.tile===undefined?'background:'+(dyes[o.color]||'var(--shop-ink)'):
      'background-image:url(assets/wardrobe/fabrics.jpg);background-size:300% 300%;background-position:'+o.tile%3*50+'% '+Math.floor(o.tile/3)*50+'%'
    rows.innerHTML=catalog[tab].map((o,i)=>`<button class="product" data-do="try:${i}" aria-pressed="${index===i}">
      <i style="${chip(o)}">${icon(o.icon)}</i>
      <span>${o.name}<small>${o.detail}</small></span>
      <b>${owns(customer(),o.id)?'Owned':o.price?'€'+o.price:'Free'}</b></button>`).join('')
    rows.scrollTop=savedScroll
    if(previous)el.querySelector('[data-do="'+CSS.escape(previous)+'"]')?.focus({preventScroll:true})
    rows.querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest'})
    pay.disabled=same&&!price||price>funds
    el.toggleAttribute('data-short',price>funds)
    if(stage.walk)$('[data-do=walk]').disabled=same
    pay.textContent=price>funds?'Need €'+(price-funds)+' more':price?'Buy & wear · €'+price:same?'Equipped':barber?'Apply style':'Wear now'
    $('[role=status]').textContent=price>funds?(storage.wallet?'Withdraw funds or take a job in H → Work.':'Complete jobs or drive to earn more.'):price?'€'+(funds-price)+' left after purchase'+(item.color?' · Unlocks '+finishes[item.color-baseDyes]+' dye':''):barber?'Your hat comes off for styling.':'Already in your wardrobe.'
    if(!barber&&item!==lastItem){
      const closeup=['hat','glasses','ears','neck','wrist','pack'].includes(item.icon)
      focus(closeup?'face':'full')
      stage.showItem?.(item.icon,item.items.pack===5?Math.PI-.43:item.icon==='ears'?-.93:item.icon==='wrist'?-1.03:-.24)
      lastItem=item
    }
    stage.change(trying)
  }
  function select(next){
    tab=next
    index=0
    tint=undefined
    $('.rows').scrollTop=0
    focus(barber?'face':'full')
    render()
  }
  select(categories.includes(store.tab)?store.tab:tab)
  if(store.index!=null){index=store.index;render()}
  return async(action,key)=>{
    if(busy)return
    if(action==='walk'){
      stage.walk({tab,index,item:catalog[tab][index]})
      return close()
    }
    if(action==='category')return select(key)
    if(action==='shade'){
      tint=Number(key)
      return render()
    }
    if(action==='try'){
      index=Number(key)
      render()
    }
    if(action==='purchase'&&!pay.disabled){
      const {name,id,price}=catalog[tab][index]
      let next
      try{
        next=checkout(data,store.xp(),store.kind,tab,index,tint,store.city,storage.wallet?.cash)
        if(storage.wallet&&price&&!owns(customer(),id)){
          busy=pay.disabled=true
          pay.textContent='Processing…'
          await storage.trade('shop',id)
        }
        if(storage.wallet)for(const p of next.profiles)p.purchases=[...storage.wallet.items]
        if(!el.isConnected)return
        saveProfiles(next)
      }catch(e){
        if(!el.isConnected)return
        if(storage.wallet)customer().purchases=[...storage.wallet.items]
        render()
        $('[role=status]').textContent=storage.wallet?e.message:'Unable to save. No charge made.'
        return
      }finally{busy=false}
      data=next
      onApply(next)
      stage.purchased?.(name)
      render()
      $('[role=status]').textContent=name+' equipped · Saved to this profile'
    }
  }
}
