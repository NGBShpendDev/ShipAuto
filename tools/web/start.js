;(()=>{
  const front=document.getElementById('loading')
  const nav=document.getElementById('frontActions')
  const line=document.getElementById('loadline')
  const items=[...nav.children]
  let queued=null
  const title=document.body.classList.contains('atTitle')
  function select(item){
    for(const button of items)button.classList.toggle('picked',button===item)
  }
  function queue(item){
    if(queued)delete queued.dataset.queued
    queued=item
    if(item){
      select(item)
      item.dataset.queued=''
      line.dataset.action=item.textContent.trim()
    }else delete line.dataset.action
    line.dispatchEvent(new Event('progress'))
  }
  function click(event){
    const item=event.target.closest('button')
    if(!items.includes(item))return
    event.preventDefault()
    event.stopImmediatePropagation()
    queue(item)
  }
  function key(event){
    if(!['Enter','ArrowDown','ArrowUp','Escape'].includes(event.key))return
    event.preventDefault()
    event.stopImmediatePropagation()
    if(event.repeat)return
    const index=Math.max(0,items.indexOf(document.activeElement))
    if(event.key==='Enter')queue(items[index])
    else if(event.key==='Escape')queue(null)
    else items[(index+items.length+(event.key==='ArrowDown'?1:-1))%items.length].focus()
  }
  function focus(event){select(event.target)}
  function cleanup(){
    observer.disconnect()
    nav.removeEventListener('click',click,true)
    nav.removeEventListener('focusin',focus)
    window.removeEventListener('keydown',key,true)
    if(queued)delete queued.dataset.queued
  }
  const observer=new MutationObserver(()=>{
    if(!front.classList.contains('ready'))return
    const choice=queued
    cleanup()
    performance.mark('village-ready')
    if(choice&&!front.hidden)choice.click()
  })
  observer.observe(front,{attributes:true,attributeFilter:['class']})
  if(title){
    front.append(line)
    select(items[0])
    nav.addEventListener('click',click,true)
    nav.addEventListener('focusin',focus)
    window.addEventListener('keydown',key,true)
    performance.mark('play-available')
  }
  function failed(error){
    console.error(error)
    cleanup()
    line.dataset.failed='true'
    line.textContent='Could not load the game. '
    const retry=document.createElement('a')
    retry.href=location.href
    retry.textContent='Retry'
    retry.onclick=e=>{e.preventDefault();location.reload()}
    line.append(retry)
    nav.hidden=true
  }
  Promise.all([import('./src/packs.js'),import('./src/game.js')]).catch(failed)
})()
