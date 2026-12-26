import * as T from 'three'
import {symbols} from '../ui/activity-icons.js'

// Camera-facing map signs are visible at pedestrian distances. Only the
// pinned activity and nearest discovery get an icon, never the entire map.
export function signs(tint){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=192
  const ctx=canvas.getContext('2d')
  ctx.scale(3,3)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const sprite=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,toneMapped:false}))
  sprite.visible=false
  let last
  function show(item,game,p){
    sprite.visible=false
    if(!item)return
    const {x,z,kind}=item.s
    const range=Math.hypot(p.x-x,p.z-z)
    if(range>23||range<1.7)return
    if(kind!==last){
      ctx.clearRect(0,0,64,64)
      ctx.lineWidth=3
      ctx.lineJoin=ctx.lineCap='round'
      ctx.strokeStyle=tint
      ctx.fillStyle='#112528'
      ctx.beginPath();ctx.arc(32,32,29.8,0,Math.PI*2)
      ctx.fill();ctx.stroke()
      ctx.scale(.81,.81);ctx.translate(7.5,7.5)
      ctx.stroke(new Path2D(symbols[kind]||symbols.talk))
      ctx.setTransform(3,0,0,3,0,0)
      map.needsUpdate=true
      last=kind
    }
    sprite.visible=true
    sprite.position.set(x,game.map.ground(x,z)+1.12,z)
    sprite.scale.setScalar(.36+range*.029)
  }
  return {sprite,show}
}

export function markers(game){
  const gold=signs('#ffcb65'),mint=signs('#85f5cd')
  const root=new T.Group()
  root.name='Radio Ura · activities'
  root.add(gold.sprite,mint.sprite)
  game.scene.add(root)
  return {root,update(p,selected,other){
    gold.show(selected,game,p)
    mint.show(other,game,p)
  }}
}
