;(()=>{
  const front=document.getElementById('loading')
  const play=document.getElementById('startGame')
  const line=document.getElementById('loadline')
  let queued=false
  const ready=()=>{
    if(!front.classList.contains('ready'))return
    observer.disconnect()
    performance.mark('village-ready')
    play.removeEventListener('click',queue,true)
    window.removeEventListener('keydown',enter,true)
    if(queued&&!front.hidden)play.click()
  }
  const observer=new MutationObserver(ready)
  observer.observe(front,{attributes:true,attributeFilter:['class']})
  function queue(event){
    event.preventDefault()
    event.stopImmediatePropagation()
    queued=true
    play.lastChild.textContent='Starting…'
  }
  function enter(event){
    if(event.key==='Enter'&&!event.repeat)queue(event)
  }
  if(document.body.classList.contains('atTitle')){
    play.classList.add('picked')
    play.addEventListener('click',queue,true)
    window.addEventListener('keydown',enter,true)
    performance.mark('play-available')
  }
  function failed(error){
    console.error(error)
    observer.disconnect()
    line.dataset.failed='true'
    line.textContent='Could not load the game. '
    const retry=document.createElement('a')
    retry.href=location.href
    retry.textContent='Retry'
    retry.onclick=e=>{e.preventDefault();location.reload()}
    line.append(retry)
    play.hidden=true
    window.removeEventListener('keydown',enter,true)
  }
  import('./src/packs.js').then(()=>import('./src/game.js')).catch(failed)
})()
