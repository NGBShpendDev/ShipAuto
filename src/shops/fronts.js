import {districts} from '../characters/collections.js'
import * as T from 'three'
import {paths} from '../characters/icons.js'
import {joint,box,oval,ring,line,finish} from '../characters/shapes.js'
import {shops} from './locations.js'
import {brand} from './finishes.js'

const ink='#162329',cream='#f7efdc',gold='#edbd75',wood='#9c5b39'
const graphics={}

function sign(root,s){
  const key=s.label
  if(!graphics[key]){
    const canvas=document.createElement('canvas')
    canvas.width=1536;canvas.height=208
    const c=canvas.getContext('2d')
    c.fillStyle=ink;c.fillRect(0,0,1536,208)
    c.fillStyle=s.color;c.fillRect(0,198,1536,10)
    c.save()
    c.translate(160,23);c.scale(6.4,6.4)
    c.strokeStyle=s.color;c.lineWidth=1.8;c.lineCap=c.lineJoin='round'
    c.stroke(new Path2D(paths[s.icon]))
    c.restore()
    c.fillStyle=cream;c.font='900 150px system-ui';c.letterSpacing='16px'
    c.fillText(s.title,365,151,480)
    c.fillStyle=s.color;c.font='700 53px system-ui';c.letterSpacing='4px'
    c.fillText(s.label.toUpperCase(),900,121,558)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=4
    graphics[key]=new T.MeshBasicMaterial({map,toneMapped:false})
  }
  const panel=new T.Mesh(new T.PlaneGeometry(6.78,.92),graphics[key])
  panel.position.set(0,3.18,.648)
  root.add(panel)
  const door=new T.Mesh(new T.RingGeometry(.82,.92,48),new T.MeshBasicMaterial({color:s.color,toneMapped:false}))
  door.rotation.x=-Math.PI/2
  door.position.set(0,.026,1.7)
  root.add(door)
}

function rail(g,x,colors){
  box(g,gold,x,2.18,.28,2.31,.04,.04)
  for(let i=-1;i<=1;i++){
    const dx=x+i*.71,color=colors[i+1]
    ring(g,gold,dx,2.12,.28,.057,.08,.011)
    line(g,gold,[[dx-.25,1.92,.28],[dx,2.04,.28],[dx+.25,1.92,.28]],.014)
    box(g,color,dx,1.58,.3,.47,.73,.11)
    for(const side of [-1,1])box(g,color,dx+.255*side,1.81,.3,.155,.26,.12).rotation.z=side*.48
    oval(g,ink,dx,1.94,.356,.096,.046,.01)
    box(g,cream,dx+.12,1.75,.36,.054,.046,.012)
    for(let j=0;j<3;j++)box(g,colors[(i+j+1)%3],dx,.54+j*.077,.29,.58,.071,.36)
  }
}
function chair(g,x){
  box(g,gold,x,1.67,.129,1.46,1.51,.07)
  box(g,'#96bec1',x,1.67,.17,1.38,1.43,.02)
  for(const s of [-1,1])for(let i=0;i<5;i++)oval(g,cream,x+s*.84,1.09+i*.288,.185,.055,.055,.055)
  box(g,wood,x,.95,.22,2.24,.1,.24)
  oval(g,ink,x,.53,.38,.34,.05,.17)
  box(g,gold,x,.76,.36,.13,.53,.12)
  box(g,'#982f29',x,1.27,.32,.68,.61,.13)
  box(g,'#982f29',x,1.66,.32,.34,.13,.15)
  for(const s of [-1,1]){
    box(g,gold,x+s*.375,1.13,.42,.052,.24,.05)
    box(g,ink,x+s*.375,1.24,.42,.095,.071,.29)
    for(let j=0;j<3;j++)box(g,[ink,cream,wood][j],x+s*(.68+.119*j),1.086,.245,.088,.18,.1)
  }
  box(g,ink,x,1,.44,.7,.14,.3)
}
export function addShops(parent,city){
  const doors=[]
  for(const s of shops[city]){
    const root=joint(parent,s.bx,s.y,s.bz),g=joint(root)
    root.name=s.title+' · '+s.label
    root.rotation.y=s.side*Math.PI/2
    const barber=s.kind==='barber',accent=barber?'#117e78':s.color
    const back=s.back
    box(g,ink,0,1.8,(.08-back)/2,6.8,3.6,.08+back)
    if(city==='Prishtina')box(g,ink,0,3.47,-.69,7.58,1.48,2)
    box(g,ink,0,3.18,.3,6.8,.95,.68)
    box(g,accent,0,2.67,.39,6.84,.12,.93)
    box(g,wood,0,.54,.119,1.24,1.08,.055)
    box(g,cream,0,1.81,.118,1.24,1.47,.052)
    box(g,gold,0,.017,.379,1.19,.034,.55)
    const signIn=new T.Mesh(new T.PlaneGeometry(1.08,.451),new T.MeshBasicMaterial({map:brand(s,barber),toneMapped:false}))
    signIn.position.set(0,1.92,.165)
    root.add(signIn)
    for(const d of [-1,1]){
      const door=joint(root,d*.306,0,.69)
      box(door,ink,0,1.292,0,.613,2.584,.068)
      box(door,'#435357',0,1.474,.039,.529,2.058,.018)
      for(const y of [.505,2.428])box(door,accent,0,y,.052,.527,.027,.014)
      box(door,gold,-d*.219,1.217,.086,.035,.597,.075)
      finish(door)
      doors.push({s,door,d})
      for(const x of [.685,3.305])box(g,accent,d*x,1.3,.305,.17,2.6,.59)
      box(g,wood,d*2,.25,.33,2.52,.5,.54)
      box(g,gold,d*2,.47,.599,2.48,.05,.02)
      box(g,cream,d*2,2.49,.33,2.34,.047,.13)
      if(barber)chair(g,d*2)
      else rail(g,d*2,districts[city].palette.slice(d>0?0:3))
    }
    if(barber){
      box(g,cream,-.69,1.72,.61,.205,1.1,.19)
      for(let i=0;i<8;i++)box(g,i%2?'#d33427':'#20569c',-.69,1.28+.125*i,.711,.236,.067,.018).rotation.z=.51
      for(const y of [1.19,2.25])oval(g,gold,-.69,y,.63,.168,.104,.15)
    }
    finish(g)
    sign(root,s)
  }
  return (p,dt)=>{
    for(const {s,door,d} of doors){
      const distance=Math.hypot(p.x-s.x,p.z-s.z)
      const target=.306+.607*(1-T.MathUtils.smoothstep(distance,1.04,2.23))
      door.position.x=T.MathUtils.damp(door.position.x,d*target,11,dt)
    }
  }
}

export function drawShops(ctx,city,p,yaw,tracking){
  const pins=shops[city]
  for(const s of pins){
    const active=s===pins[tracking]
    const dx=s.x-p.x,dz=s.z-p.z,d=Math.hypot(dx,dz)
    if(!active&&d>40)continue
    const m=Math.min(1,37/d)
    ctx.save()
    ctx.translate(p.x+dx*m,p.z+dz*m)
    ctx.rotate(-yaw)
    ctx.scale(.25,.25)
    ctx.beginPath()
    ctx.arc(0,0,active?21:17,0,2*Math.PI)
    ctx.fillStyle=s.color;ctx.fill()
    ctx.strokeStyle=active?cream:ink;ctx.lineWidth=3;ctx.stroke()
    ctx.translate(-12,-12)
    ctx.strokeStyle=ink;ctx.lineCap=ctx.lineJoin='round'
    ctx.stroke(new Path2D(paths[s.icon]))
    ctx.restore()
  }
}
