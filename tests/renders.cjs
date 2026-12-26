module.exports=async p=>{
 await p.keyboard.press('w')
 await p.waitForFunction(()=>ship.stats.frames>45)
 const report=await p.evaluate(async()=>{
  const {renderer:r,scene:s,camera:cam}=ship
  const totals={},cars={}
  const draw=r.renderBufferDirect
  r.renderBufferDirect=function(c,s,g,m,o,group){
   let a=o,path=[]
   while(a.parent){
    if(a.name)path.unshift(a.name)
    a=a.parent
   }
   const shadow=!!c.isOrthographicCamera&&!s
   if(shadow||c===cam){
    let type=path[0]==='Gumnshita'?path[1]:path[0]
    if(!type&&o.isInstancedMesh)type=o.geometry.userData.tileSize?'Trees':o.geometry.userData.groundCover?'Grass':'Buildings'
    if(type&&/Sheep|Cow|Dog/.test(type))type='Stock'
    if(ship.cars.some(v=>v.name===type)||path[0]==='Road traffic'){
     const label=o.name||o.material.name||'extra'
     const count=cars[label]??={draws:0,tris:0}
     count.draws++;count.tris+=Math.round((g.index?.count||g.attributes.position.count)/3)
     type=path[0]==='Road traffic'?'Traffic':'Fleet'
    }
    const t=totals[type||'other']??=[0,0,0,0],i=shadow?2:0
    t[i]++;t[i+1]+=Math.round((g.index?.count||g.attributes.position.count)/3)*(o.isInstancedMesh?o.count:1)
   }
   return draw.call(r,c,s,g,m,o,group)
  }
  try{
   while(!Object.keys(totals).length)await new Promise(requestAnimationFrame)
  }finally{r.renderBufferDirect=draw}
  return {totals,cars:Object.entries(cars).sort((a,b)=>b[1].tris-a[1].tris).slice(0,28)}
 })
 console.log(JSON.stringify(report))
}
