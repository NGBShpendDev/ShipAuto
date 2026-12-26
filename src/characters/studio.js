import {menuBrand,choiceKeys} from '../ui/menus.js'
import {icon} from './icons.js'
import {applyPreset,presets,outfit,options,body,face,hair,dyes} from './catalog.js'
import {profile,current,saveProfiles} from './profiles.js'
import {preview} from './preview.js'
import {counter} from '../shops/counter.js'
import {available,finishUnlocked,finishes,purchasedOutfits} from '../shops/stock.js'

const labels={
  chin:'Chin depth',chinHeight:'Chin height',eyeTilt:'Eye tilt',browHeight:'Brow height',browAngle:'Brow angle',
  noseTip:'Nose tip',nostrils:'Nostril width',lipCurve:'Mouth corners',beardDensity:'Beard density',
  frame:'Body type',origin:'Face shape',age:'Maturity',
  hat:'Headwear',top:'Top',bottom:'Bottoms',shoes:'Footwear',glasses:'Eyewear',neck:'Neck',wrist:'Wrist',pack:'Back',
  makeup:'Makeup',ears:'Earrings',tattoo:'Arm tattoo',skin:'Skin tone',iris:'Eye color',jaw:'Jaw width',cheeks:'Cheekbones',spacing:'Eye spacing',eyeSize:'Eye size',
  nose:'Nose width',bridge:'Nose depth',lips:'Lips',detail:'Complexion',cut:'Hairstyle',beard:'Facial hair',
  hairColor:'Hair color',beardColor:'Facial hair color',brows:'Eyebrows',
}
const groups={
  Clothing:['hat','top','bottom','shoes'],Gear:['glasses','neck','wrist','pack','ears'],
  Body:Object.keys(body),Face:Object.keys(face),Hair:Object.keys(hair),
}
const colors={hat:'hatColor',top:'topColor',bottom:'bottomColor',shoes:'shoeColor',glasses:'lensColor',neck:'neckColor',pack:'packColor',ears:'earColor',wrist:'wristColor'}
const dyeNames=['Original','Ink','Ivory','Red','Orange','Gold','Olive','Pine','Blue','Indigo','Rose','Leather','Slate']
const button=(action,label,symbol,content='')=>`<button data-do="${action}" aria-label="${label}" title="${label}">${symbol?icon(symbol):''}${content}</button>`
const title=k=>labels[k]||k[0].toUpperCase()+k.slice(1)
const tabs=(items,active)=>items.map(k=>`<button data-do="tab:${k}" aria-pressed="${active===k}">${k}</button>`).join('')
const views=['Character','Wardrobe','Outfits']

export function studio(source,onApply){
  const el=document.createElement('dialog')
  el.tabIndex=-1
  el.id='studio'
  el.setAttribute('aria-label','Character studio')
  document.body.append(el)
  choiceKeys(el,'nav [data-do^="view:"]')
  choiceKeys(el,'.subnav [data-do^="tab:"]')
  choiceKeys(el,'.identity button')
  choiceKeys(el,'.subnav [data-do^="category:"]')
  choiceKeys(el,'.rows .product',()=>true)
  choiceKeys(el,'.swatches [data-do^="shade:"]')
  choiceKeys(el,'.swatches [data-do^="pick:"]',undefined,b=>b.dataset.do.split(':')[1])
  let data,view,group,stage,original,full,shopping
  const $=s=>el.querySelector(s)
  const person=()=>data.profiles[data.active], look=()=>current(data)
  function focus(mode){
    full=mode==='full'
    stage.focus(mode)
    $('.stage').classList.toggle('portrait',!full)
    $('[data-do="zoom"]').textContent=full?'Face view':'Full body'
  }
  function open(saved,start='Wardrobe',store=null,roomStage=store?.fitting){
    if(el.open)return
    delete el.dataset.shop
    el.style.removeProperty('--shop-color')
    el.setAttribute('aria-label','Character studio')
    original=saved
    data=structuredClone(saved)
    el.innerHTML=`
      <div class="topline">
        <div class="brand">${menuBrand}</div>
        <nav>${views.map(v=>button('view:'+v,v,v.toLowerCase(),v)).join('')}</nav>
        ${button('close','Cancel changes','close','<span>Esc</span>')}
      </div>
      <section class="controls">
        <div class="overline"><span></span><select aria-label="Active character"></select>${icon('down')}${button('add','New character','plus')}</div>
        <div class="heading"><h2></h2>${button('shuffle','Randomize','random')}</div>
        <div class="subnav"></div>
        <div class="rows"></div>
        <div role="status"></div>
        <div class="actions">${button('reset','Reset changes','reset','Reset')}${button('apply','Save and play','check','Save & play')}</div>
      </section>
      <div class="stage">
        <div class="lookCaption"><span></span><b></b></div>
        <div class="sun"></div><div class="ticks"></div>
        <canvas aria-label="3D character preview. Drag to rotate and scroll to zoom."></canvas>
        <div class="camera">
          ${button('ccw','Rotate left','left')}${icon('turn')}${button('cw','Rotate right','right')}
          ${button('zoom','Switch camera view','','Face view')}
          ${button('out','Zoom out','minus')}${button('in','Zoom in','plus')}
        </div>
      </div>`
    el.showModal()
    el.focus()
    el.toggleAttribute('data-fitting',!!roomStage)
    stage=roomStage?roomStage($('.stage')):preview($('canvas'),source,look())
    if(store){
      view='Store'
      shopping=counter({el,stage,focus,store,data,onApply,close})
      return
    }
    $('.overline select').onchange=e=>{data.active=Number(e.target.value);stage.change(look());navigate(view)}
    navigate(start)
  }
  function navigate(page,section){
    view=page
    group=section||(view==='Wardrobe'?'Clothing':'Body')
    focus(['Face','Hair'].includes(group)?'face':'full')
    draw()
    $('.rows').scrollTop=0
  }
  function palette(key){
    const list=options[look().model][key]
    const label=colors[key]?key:Object.keys(colors).find(k=>colors[k]===key)||key
    return '<div class="swatches">'+list.map((color,i)=>{
      if(list===dyes&&!finishUnlocked(person(),i))return ''
      const name=title(label)+' · '+(list===dyes?[...dyeNames,...finishes][i]:i+1)
      return `<button data-do="pick:${key}:${i}" style="--dye:${color==='Original'?'transparent':color}" aria-label="${name}" title="${name}" aria-pressed="${look()[key]===i}"></button>`
    }).join('')+'</div>'
  }
  function field(key){
    const list=options[look().model][key],n=look()[key],label=title(key)
    if(list===100)return `<label class="slider">${label}<input type="range" min="0" max="100" value="${n}" data-key="${key}" aria-label="${label}"><output>${n}</output></label>`
    if(list[0].startsWith('#'))return `<div class="field">${label}${palette(key)}</div>`
    const color=colors[key]
    const selection=look().model==='human'&&list.length>=6
      ? '<select class="choice" aria-label="'+label+'" data-choice="'+key+'">'+list.map((item,i)=>
          available(person(),key,i)?'<option value="'+i+'"'+(i===n?' selected':'')+'>'+item+'</option>':'').join('')+'</select>'
      : '<span>'+list[n]+'</span>'
    return `<div class="field"><div class="stepper">${color?icon(key):''}${label}
      ${button('prev:'+key,'Previous '+label,'left')}
      ${selection}${button('next:'+key,'Next '+label,'right')}</div>
      ${color&&list[n]!=='None'?palette(color):''}</div>`
  }
  function draw(){
    const p=person(),rows=$('.rows'),scroll=rows.scrollTop
    $('[role=status]').textContent=''
    $('.overline select').replaceChildren(...data.profiles.map((item,i)=>new Option(item.name,i,false,i===data.active)))
    for(const v of views)$('[data-do="view:'+v+'"]').setAttribute('aria-pressed',v===view)
    $('h2').textContent=view
    $('.lookCaption span').textContent=p.model==='ape'?'Ape':'Human'
    $('.lookCaption b').textContent=p.name
    $('[data-do="shuffle"]').hidden=view==='Outfits'||view==='Character'&&p.model==='ape'
    $('.subnav').innerHTML=view==='Wardrobe'?tabs(['Clothing','Gear'],group):view==='Character'&&p.model==='human'?tabs(['Body','Face','Hair'],group):''
    if(view==='Outfits'){
      rows.innerHTML='<form><input maxlength="28" aria-label="Outfit name" placeholder="Name this outfit" required><button>Save outfit</button></form>'
      const matching=p.sets.filter(s=>s.model===p.model)
      const bought=purchasedOutfits(p)
      for(const set of bought)rows.insertAdjacentHTML('beforeend','<div class="set">'+button('bought:'+set.id,'Wear '+set.name,'wardrobe','<span>'+set.name+'</span>')+'Owned</div>')
      if(!matching.length&&!bought.length)rows.insertAdjacentHTML('beforeend','<p>Save your current clothing and gear here to change outfits during play.</p>')
      for(const set of matching){
        const index=p.sets.indexOf(set)
        const row=document.createElement('div')
        row.className='set'
        row.innerHTML=button('wear:'+index,'Equip outfit','outfits','<span></span>')+button('delete:'+index,'Remove outfit','trash')
        row.querySelector('span').textContent=set.name
        rows.append(row)
      }
    }else{
      const identity=view==='Character'?`<div class="identity"><input maxlength="24" aria-label="Character name"><div>${['ape','human'].map(m=>`<button aria-pressed="${m===p.model}" data-do="model:${m}">${title(m)}</button>`).join('')}</div></div>`:''
      const starts=view==='Character'&&group==='Body'&&p.model==='human'?'<label class="starts">Starting look<select aria-label="Starting look"><option value="">Choose preset</option>'+Object.keys(presets).map(name=>'<option>'+name+'</option>').join('')+'</select></label>':''
      rows.innerHTML=identity+starts+(view==='Character'&&p.model==='ape'
        ?'<p>Your original ape keeps his fur, face and build. Change his clothing and gear in the wardrobe.</p>'+button('view:Wardrobe','Dress ape','wardrobe','Open wardrobe')
        :groups[group].map(field).join(''))
      if(identity) $('.identity input').value=p.name
      if(starts) $('.starts select').onchange=e=>{
        if(!e.target.value)return
        applyPreset(look(),e.target.value)
        stage.change(look())
        draw()
      }
      if(view==='Character'&&p.model==='human'){
        if(group==='Body'&&[1,2,3,4].includes(look().top))rows.insertAdjacentHTML('beforeend','<p>Choose a tee or tank top to see arm tattoos.</p>')
        if(group==='Hair'&&look().hat)rows.insertAdjacentHTML('beforeend','<p>Remove headwear in Wardrobe to see the full hairstyle.</p>')
      }
    }
    rows.scrollTop=scroll
  }
  function close(){
    shopping=null
    stage.dispose()
    stage=null
    el.close()
  }
  el.oncancel=e=>{e.preventDefault();close()}
  el.oninput=e=>{
    const k=e.target.dataset.key
    if(k){
      look()[k]=Number(e.target.value)
      e.target.nextElementSibling.textContent=e.target.value
      stage.change(look())
    }else if(e.target.matches('.identity input')){
      person().name=e.target.value.trim()||'Player '+(data.active+1)
      $('.overline select').selectedOptions[0].textContent=person().name
      $('.lookCaption b').textContent=person().name
    }
  }
  el.onchange=e=>{
    const key=e.target.dataset.choice
    if(!key)return
    look()[key]=Number(e.target.value)
    stage.change(look())
  }
  el.onsubmit=e=>{
    e.preventDefault()
    const name=$('form input').value.trim(),p=person()
    if(!name)return
    if(p.sets.some(s=>s.model===p.model&&s.name===name)){
      $('[role=status]').textContent='Choose a different outfit name.'
      return
    }
    p.sets.push({model:p.model,name,items:outfit(look())})
    draw()
    $('[role=status]').textContent='Outfit added. Save & play to keep your changes.'
  }
  el.onclick=e=>{
    const target=e.target.closest('[data-do]')
    if(!target)return
    const [action,key,value]=target.dataset.do.split(':'),p=person(),a=look(),schema=options[a.model]
    if(shopping&&['try','category','purchase','shade','walk'].includes(action))return shopping(action,key)
    switch(action){
      case 'close':return close()
      case 'apply':
        try{saveProfiles(data)}catch{$('[role=status]').textContent='Could not save. Check browser storage.';return}
        onApply(data)
        return close()
      case 'view':return navigate(key)
      case 'tab':return navigate(view,key)
      case 'zoom':return focus(full?'face':'full')
      case 'ccw':return stage.rotate(-1)
      case 'cw':return stage.rotate(1)
      case 'out':return stage.scale(.85)
      case 'in':return stage.scale(1.18)
      case 'add':
        data.active=data.profiles.push(profile('Player '+(data.profiles.length+1),'human'))-1
        stage.change(look());navigate('Character')
        $('.identity input').select()
        return
      case 'reset':
        data=structuredClone(original)
        stage.change(look());return navigate(view)
      case 'model':
        p.model=key
        stage.change(look());return navigate('Character')
      case 'pick':a[key]=Number(value);break
      case 'next':case 'prev':
        do{
          a[key]=(a[key]+(action==='next'?1:-1)+schema[key].length)%schema[key].length
        }while(!available(p,key,a[key]))
        break
      case 'shuffle':
        for(const k of groups[group]){
          const pick=list=>list[Math.floor(Math.random()*list.length)]
          a[k]=schema[k]===100?Math.floor(Math.random()*101):pick(schema[k].map((_,i)=>i).filter(i=>available(p,k,i)))
          if(colors[k])a[colors[k]]=pick(dyes.map((_,i)=>i).filter(i=>finishUnlocked(p,i)))
        }
        break
      case 'bought':Object.assign(a,purchasedOutfits(p).find(o=>o.id===key).items);break
      case 'wear':Object.assign(a,p.sets[key].items);break
      case 'delete':p.sets.splice(Number(key),1);break
    }
    stage.change(look())
    draw()
    if(action==='wear')$('[role=status]').textContent='Equipped '+p.sets[key].name
    if(e.detail===0)el.querySelector('[data-do="'+target.dataset.do+'"]')?.focus({preventScroll:true})
  }
  return {open,close,get active(){return el.open},frame(dt,t){stage?.frame(dt,t)}}
}
