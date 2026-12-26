import * as T from 'three'
import {contact} from '../detail.js'
import {actor} from './actor.js'

export function preview(canvas,source,look){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(28,1,.03,20)
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
  renderer.setPixelRatio(Math.min(2,devicePixelRatio))
  const person=actor(scene,source,look)
  person.shadow=contact(person.root,1.6,.82,.42)
  function light(color,power,x,y,z){
    const l=new T.DirectionalLight(color,power)
    l.position.set(x,y,z)
    scene.add(l)
    return l
  }
  const sky=new T.HemisphereLight(0xfff7ef,0xd6ccbe,1.7)
  scene.add(sky)
  const key=light(0xfff1d6,2.07,4,6,4)
  const edge=light(0xffdfb9,2.3,-4,4,-4)
  light(0xd2edff,.56,-3,1,4)
  let yaw=-.29,zoom=1,focus='full',drag=null,pending=null
  function frame(dt,t){
    if(pending){person.wear(pending);pending=null}
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    if(camera.aspect!==w/h||Math.abs(canvas.height-h*renderer.getPixelRatio())>1){
      renderer.setSize(w,h,false)
      camera.aspect=w/h
      camera.updateProjectionMatrix()
    }
    const a=person.look,ape=a.model==='ape'
    sky.intensity=ape?1.7:1.04
    key.intensity=ape?2.07:3.2
    edge.intensity=ape?2.3:3.1
    const height=ape?2.11:person.height+.055
    const center=focus==='face'?(ape?1.82:person.eyeHeight-.045):height*.504
    const size=focus==='face'?(ape?.59:.465):height*1.095
    const distance=Math.max(size,.98/camera.aspect*(focus==='face'?.5:1))/(2*Math.tan(Math.PI*14/180)*zoom)
    camera.position.set(0,center+distance*.042,distance)
    camera.lookAt(0,center,0)
    person.root.rotation.y=yaw
    person.motion(dt,t,{speed:0,footwork:{}})
    renderer.render(scene,camera)
  }
  function scale(k){zoom=T.MathUtils.clamp(zoom*k,.78,2.6)}
  canvas.onpointerdown=e=>{drag=e.clientX;canvas.setPointerCapture(e.pointerId)}
  canvas.onlostpointercapture=()=>drag=null
  canvas.onpointermove=e=>{
    if(drag===null)return
    yaw+=(e.clientX-drag)*.013
    drag=e.clientX
  }
  canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.001))}
  return {
    frame,change(a){pending=a},
    focus(mode){focus=mode;zoom=1;yaw=mode==='face'?0:-.29},
    scale,rotate(direction){yaw+=direction*Math.PI/4},
    dispose(){person.dispose();renderer.dispose();renderer.forceContextLoss()},
  }
}
