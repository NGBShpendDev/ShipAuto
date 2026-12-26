import * as T from 'three'

// Camera-facing map signs are visible at pedestrian distances. Only the
// pinned activity and nearest discovery get an icon, never the entire map.
const symbols={
  search:'M9 18h46v31H9z M10 19l22 17 22-17 M11 47l15-15m27 15L38 32',
  dial:'M10 22h44v28H10z M14 22L45 9 M17 30h29 M18 38h11m-11 5h11 M46 41a5 5 0 1 0-10 0 5 5 0 1 0 10 0',
  photo:'M9 21h13l4-6h12l4 6h13v28H9z M42 35a10 10 0 1 0-20 0 10 10 0 1 0 20 0 M47 27h1',
  drive:'M16 52V13m1 2c11-9 17 8 32-1v22c-14 9-21-8-32 1',
  run:'M39 15a4 4 0 1 0-8 0 4 4 0 1 0 8 0 M12 31l8-8 14 1 9 9 10-3 M33 25l-7 10 13 7 5 11 M26 36l-8 12H8',
  courier:'M11 21l21-10 21 10v22L32 54 11 43z M11 21l21 11 21-11 M32 32v22 M22 16l21 11v8',
  talk:'M11 14h42v29H32L19 53V43h-8z M21 25h22m-22 8h12'
}
function signs(tint){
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
