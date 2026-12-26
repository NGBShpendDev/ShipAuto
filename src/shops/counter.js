import {icon} from '../characters/icons.js'
import {dyes,hairColors} from '../characters/catalog.js'
import {current,saveProfiles} from '../characters/profiles.js'
import {balance,checkout,owns,stock,finishes,baseDyes} from './stock.js'

export function counter({el,stage,focus,store,data,onApply,close}){
  const $=s=>el.querySelector(s)
  const barber=store.kind==='barber'
  const catalog=stock(current(data).model,store.kind)
  const categories=Object.keys(catalog)
  let tab=categories[0],index=0,tint
  const customer=()=>data.profiles[data.active]
  el.dataset.shop=store.kind
  el.setAttribute('aria-label',store.title)
  $('nav').innerHTML=icon(barber?'scissors':'wardrobe')+'<strong>'+store.title+'</strong> · '+store.city
  $('.overline').innerHTML='<span></span><b></b><output aria-label="Balance"></output>'
  $('.overline b').textContent=customer().name
  $('.heading').innerHTML='<h2>'+(barber?'Barber':'Boutique')+'</h2>'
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
  const note=document.createElement('div')
  note.className='shop-note'
  note.textContent='Earn €1 per career XP · Each profile starts with €500'
  $('.actions').after(note)
  const palette=document.createElement('div')
  palette.className='swatches'
  if(barber)$('.subnav').after(palette)
  function render(){
    const income=store.xp(),funds=balance(customer(),income)
    const rows=$('.rows'),savedScroll=rows.scrollTop
    const item=catalog[tab][index],equipped=current(data)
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
    rows.innerHTML=catalog[tab].map((o,i)=>`<button class="product" data-do="try:${i}" aria-pressed="${index===i}">
      <i style="background:${dyes[o.color]||'var(--shop-ink)'}">${icon(o.icon)}</i>
      <span>${o.name}<small>${o.detail}</small></span>
      <b>${owns(customer(),o.id)?'Owned':o.price?'€'+o.price:'Free'}</b></button>`).join('')
    rows.scrollTop=savedScroll
    pay.disabled=same&&!price||price>funds
    if(stage.walk)$('[data-do=walk]').disabled=same
    pay.textContent=price>funds?'Need €'+(price-funds)+' more':price?'Buy & wear · €'+price:same?'Equipped':barber?'Apply style':'Wear now'
    $('[role=status]').textContent=price>funds?'Complete jobs or drive to earn more.':price?'€'+(funds-price)+' left after purchase'+(item.color?' · Unlocks '+finishes[item.color-baseDyes]+' dye':''):barber?'Your hat comes off for styling.':'Already in your wardrobe.'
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
  return (action,key)=>{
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
      const name=catalog[tab][index].name
      let next
      try{
        next=checkout(data,store.xp(),store.kind,tab,index,tint)
        saveProfiles(next)
      }catch{
        $('[role=status]').textContent='Unable to save. No charge made.'
        return
      }
      data=next
      onApply(next)
      stage.purchased?.(name)
      render()
      $('[role=status]').textContent=name+' equipped · Saved to this profile'
    }
  }
}
