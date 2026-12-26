// The same vector mark as the title screen. Reuse the symbol in index.html.
export const menuBrand='<svg class="menuBrand" viewBox="0 0 594 100" role="img" aria-label="Kosova Nights"><use href="#wordmark"/></svg>'

// Arrow keys activate only choices such as tabs and colors. Never trigger
// save, purchase, reset or other commands while moving the focus.
export function choiceKeys(root,selector,vertical=()=>false,group=()=>null){
 root.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!e.target.matches(selector))return
  const id=group(e.target)
  const rows=()=>[...root.querySelectorAll(selector)].filter(b=>!b.disabled&&!b.hidden&&group(b)===id)
  const choices=rows(),i=choices.indexOf(e.target)
  const [back,next]=vertical()?['ArrowUp','ArrowDown']:['ArrowLeft','ArrowRight']
  if(i<0||![back,next,'Home','End'].includes(e.key))return
  e.preventDefault()
  const n=e.key==='Home'?0:e.key==='End'?choices.length-1:(i+choices.length+(e.key===next?1:-1))%choices.length
  choices[n].click()
  // The handler may rebuild the list on each selection.
  const button=rows()[n]
  button?.focus({preventScroll:true})
  button?.scrollIntoView({block:'nearest',inline:'nearest'})
 })
}
