module.exports=async(p,name,out)=>{
 const budget=await p.evaluate(async()=>{
  const {renderer:r,scene,camera}=ship,draw=r.renderBufferDirect
  const totals={},timing={},gl=r.getContext()
  r.renderBufferDirect=function(c,s,g,m,o,group){
   const pass=c===camera?'main':c.isOrthographicCamera?'shadow':'extra'
   let root=o
   while(root.parent&&root.parent!==scene&&root.parent.name!=='Gumnshita')root=root.parent
   const key=pass+' '+(root.name||o.material?.name||g.userData.tileSize&&'tree'||g.userData.groundCover&&'grass'||'other')
   const sum=totals[key]??=[0,0]
   sum[0]++;sum[1]+=Math.min(g.drawRange.count,g.index?.count||g.attributes.position.count)*(o.isInstancedMesh?o.count:1)/3
   return draw.apply(this,arguments)
  }
  const f=ship.stats.frames
  while(ship.stats.frames<f+2)await new Promise(requestAnimationFrame)
  r.renderBufferDirect=draw
  return Object.entries(totals).sort((a,b)=>b[1][1]-a[1][1])
 })
 require('fs').writeFileSync(out+'/'+name+'.json',JSON.stringify(budget))
}
