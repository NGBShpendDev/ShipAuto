import * as T from '../../vendor/three.module.min.js'
import {hairColors} from './catalog.js'

// Scatter short tapered fibers on the actual sculpted face. Coordinates in
// the head's rest frame keep the tips attached when the character looks around.
export function whiskers(a,{model,eye,bones,rest,height}){
  if(![1,2,3,4,5,9,10,12,13,14].includes(a.beard))return
  const {index,attributes}=model.getObjectByName('skin').geometry
  const scale=height/(a.frame?1.71:1.81),density=(a.beardDensity??50)*.01
  const positions=[],colors=[]
  const color=new T.Color(hairColors[a.beardColor])
  const p=new T.Vector3(),u=p.clone(),v=p.clone(),n=p.clone(),root=p.clone(),tip=p.clone(),width=p.clone()
  let seed=84953
  function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  function vertex(point,f){
    positions.push(point.x-rest.head.x,point.y-rest.head.y,point.z-rest.head.z)
    colors.push(color.r*f,color.g*f,color.b*f)
  }
  const lengths=[0,6,8,10,1.2,16,0,0,0,4,6,0,4,2.7,6]
  for(let i=0;i<index.count;i+=3){
    p.fromBufferAttribute(attributes.position,index.array[i])
    if(p.y>eye.y+.007||p.y<eye.y-.15*scale||p.z<eye.z-.1*scale)continue
    u.fromBufferAttribute(attributes.position,index.array[i+1]).sub(p)
    v.fromBufferAttribute(attributes.position,index.array[i+2]).sub(p)
    n.crossVectors(u,v)
    const count=n.length()*(140000+330000*density)/(scale*scale)
    n.normalize()
    if(n.z<-.28||n.y>.72)continue
    for(let j=Math.floor(count+random());j>0;j--){
      const b=Math.sqrt(random()),c=random()
      root.copy(p).addScaledVector(u,b*c).addScaledVector(v,b*(1-c))
      const x=Math.abs(root.x)/scale,y=(eye.y-root.y)/scale,z=(root.z-eye.z)/scale
      if(y<.002||y>.13||z<-.072||x>.071||x>.061&&z<-.056)continue
      const noise=(random()-.5)*.004
      const side=x>.052&&z>-.078&&z<-.038&&y<.067&&y>.008
      const jaw=y>.086-x*.69+noise&&z>-.074&&y<.119+noise
      const lip=x<.028&&Math.abs(y-.054-x*.33)<.004+noise
      const chin=x<.026&&y>.079+noise&&y<.119
      const strap=y>.103-x*.80+noise&&y<.117
      const patch=y>.079&&y<.089&&x<.008
      if(Math.hypot(x,(y-.068)*3.1)<.021||Math.abs(x)<.009&&y<.051)continue
      let grow=side||jaw||lip
      if(a.beard===1)grow=lip
      if(a.beard===2)grow=lip||chin
      if(a.beard===9)grow=strap||side
      if(a.beard===10)grow=lip||(strap&&x<.035)||patch
      if(a.beard===12)grow=patch
      if(a.beard===14)grow=side
      if(!grow)continue
      const length=scale*.001*lengths[a.beard]*(.62+.63*random())*(lip?.69:1)
      const sign=Math.sign(root.x)
      tip.set((lip?.95:-.15)*sign+random()*.4-.2,-1,.08).addScaledVector(n,.68).normalize().multiplyScalar(length).add(root)
      width.set(n.z,random()*.28-.14,-n.x).normalize().multiplyScalar(scale*(.00012+.00023*random()))
      const tint=.55+random()*.9
      vertex(root.add(width),tint*.65)
      vertex(root.addScaledVector(width,-2),tint*.73)
      vertex(tip,tint*1.56)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  mesh.name='Facial hair'
  bones.head.add(mesh)
}
