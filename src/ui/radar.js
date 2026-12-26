// The HUD and Touring atlas share street and building geometry. World space
// is in metres, while symbols and compass marks use a 360px drawing surface.
function circle(ctx,x,y,r,fill,edge,width=2){
 ctx.beginPath()
 ctx.arc(x,y,r,0,Math.PI*2)
 ctx.fillStyle=fill
 ctx.fill()
 if(edge){ctx.strokeStyle=edge;ctx.lineWidth=width;ctx.stroke()}
}

export function beginRadar(ctx,p,yaw){
 ctx.setTransform(1,0,0,1,0,0)
 ctx.fillStyle='#132630'
 ctx.fillRect(0,0,360,360)
 ctx.save()
 ctx.translate(180,180)
 ctx.rotate(yaw)
 ctx.scale(4,4)
 ctx.translate(-p.x,-p.z)
 ctx.beginPath()
 for(let i=-60;i<=60;i+=10){
  const x=Math.floor(p.x/10)*10+i,z=Math.floor(p.z/10)*10+i
  ctx.moveTo(x,p.z-70);ctx.lineTo(x,p.z+70)
  ctx.moveTo(p.x-70,z);ctx.lineTo(p.x+70,z)
 }
 ctx.strokeStyle='#b7e9ff13'
 ctx.lineWidth=.3
 ctx.stroke()
}

export function radarCar(ctx,model,color){
 ctx.save()
 ctx.translate(model.position.x,model.position.z)
 ctx.rotate(-model.rotation.y)
 ctx.beginPath()
 ctx.roundRect(-1.15,-2.2,2.3,4.4,.6)
 ctx.lineWidth=.55
 ctx.strokeStyle='#07151c'
 ctx.stroke()
 ctx.fillStyle=color
 ctx.fill()
 ctx.fillStyle='#314857'
 ctx.fillRect(-.85,-1.3,1.7,.75)
 ctx.restore()
}

export function endRadar(ctx,p,yaw,job){
 ctx.restore()
 const shade=ctx.createRadialGradient(180,180,100,180,180,180)
 shade.addColorStop(0,'#06101900')
 shade.addColorStop(1,'#040c1680')
 ctx.fillStyle=shade;ctx.fillRect(0,0,360,360)
 ctx.save()
 ctx.translate(180,180)
 ctx.rotate(yaw)
 ctx.beginPath()
 for(let i=0;i<60;i++){
  ctx.moveTo(0,-177)
  ctx.lineTo(0,i%15===0?-161:i%5===0?-166:-172)
  ctx.rotate(Math.PI/30)
 }
 ctx.strokeStyle='#f2fcff99'
 ctx.lineWidth=2
 ctx.stroke()
 ctx.restore()
 const sx=Math.sin(yaw),cz=Math.cos(yaw)
 const nx=180+sx*151,ny=180-cz*151
 circle(ctx,nx,ny,16,'#07131c','#bed4dc')
 ctx.font='900 21px system-ui'
 ctx.textAlign='center'
 ctx.fillStyle='#fff9eb'
 ctx.fillText('N',nx,ny+7)
 // Keep distant objectives on the rim without drawing over north.
 if(job){
  const dx=job[2]-p.x,dz=job[3]-p.z
  const d=Math.hypot(dx,dz)
  if(d>4){
   const m=Math.min(4,149/d)
   let x=(dx*cz-dz*sx)*m,y=(dx*sx+dz*cz)*m
   if(Math.hypot(180+x-nx,180+y-ny)<34){x*=.76;y*=.76}
   ctx.save()
   ctx.translate(180+x,180+y);ctx.rotate(Math.PI/4)
   ctx.fillStyle='#ffbe28';ctx.strokeStyle='#0b151e';ctx.lineWidth=5
   ctx.strokeRect(-10,-10,20,20);ctx.fillRect(-10,-10,20,20)
   ctx.fillStyle='#182530';ctx.fillRect(-4,-4,8,8)
   ctx.restore()
  }
 }
 circle(ctx,180,180,25,'#0a1c2588','#ffffff50',2)
 ctx.beginPath()
 ctx.moveTo(180,160);ctx.lineTo(195,196);ctx.lineTo(180,190);ctx.lineTo(165,196);ctx.closePath()
 ctx.lineJoin='round';ctx.lineWidth=5;ctx.strokeStyle='#081721';ctx.stroke()
 ctx.fillStyle='#fffaf0';ctx.fill()
}
