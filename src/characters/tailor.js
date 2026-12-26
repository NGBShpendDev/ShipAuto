import * as T from 'three'
import {piece} from './wearables.js'
import {dyes} from './catalog.js'
import {fabricIndex,fitted} from './collections.js'
import {textile} from './textiles.js'

const {smoothstep,lerp}=T.MathUtils
const V=T.Vector3,M=T.Matrix4
const shift=v=>new M().makeTranslation(v.x,v.y,v.z)
const rotation=(from,to)=>new M().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(from.normalize(),to.normalize()))

// Generated clothes have a different resting stance than either player rig.
// Bind each section in the garment's frame, keeping every original bone intact.
export function tailor(model,bones,a){
  model.updateWorldMatrix(true,true)
  const toModel=model.matrixWorld.clone().invert()
  const bind=name=>new M().multiplyMatrices(toModel,bones[name].matrixWorld)
  const origin=name=>new V().setFromMatrixPosition(bind(name))
  const ape=a.model==='ape',chest=ape?'spine_04':'spine_03'
  const shoulder=origin('upperarm_l'),hip=origin('pelvis'),ankle=origin('foot_l')
  const width=Math.abs(shoulder.x),size=ape?1:(shoulder.y-hip.y)/.473
  const cut=ape?-1:fitted(a,'top')
  const front=ape?-.016:shoulder.z
  for(const slot of ['top','bottom']){
    const id=a.pieces[slot]
    if(!id)continue
    const base=piece(id),geo=base.geometry,attr=geo.attributes.position
    const indices=new Uint16Array(attr.count*4),weights=new Float32Array(attr.count*4)
    const names=[],inv=[]
    function link(name,anchor,axis,next){
      const mat=bind(name).invert()
      if(anchor){
        const target=origin(name)
        mat.multiply(shift(target)).multiply(rotation(axis,origin(next).sub(target))).multiply(shift(anchor.clone().negate()))
      }
      names.push(name);inv.push(mat)
      return names.length-1
    }
    const waist=link('pelvis'),spine=link(chest)
    const legs=slot==='bottom',vest=id==='vest',tee=id==='shirt'
    const boots=a.pieces.shoes==='boot'
    const bottom=legs?ankle.y+(boots?.032:-.016):hip.y-(ape?.041:cut===3?.08:.056*size)
    const top=legs?hip.y+(ape?.037:.102*size):shoulder.y+(ape?.11:.159*size)
    const yMin=legs?-.412:vest?-.36:tee?-.422:-.442
    const yMax=legs?.386:vest?.406:tee?.427:.5
    const yAt=y=>lerp(bottom,top,(y-yMin)/(yMax-yMin))
    const axis={}
    for(const s of [-1,1]){
      const side=s>0?'_l':'_r'
      if(legs){
        const upper=new V(s*width*.56,hip.y,hip.z),knee=new V(s*width*.56,yAt(-.035),.035)
        const foot='foot'+side
        const leg=[link('thigh'+side,upper,knee.clone().sub(upper),'calf'+side),
          link('calf'+side,knee,new V(0,-1,-.06),foot)]
        // The foot rotates independently of the calf as the toe leaves
        // the ground. Keep the hem inside the moving shoe opening.
        const cuff=new V(s*width*.56,ankle.y,.008)
        leg.push(names.length)
        names.push(foot)
        inv.push(bind(foot).invert().multiply(shift(origin(foot))).multiply(shift(cuff.negate())))
        axis[s]=leg
      }else if(!vest){
        const arm=new V(s*width,shoulder.y,front)
        const slope=tee?.54:.21
        const dir=new V(s*slope,-1,0).normalize()
        const length=origin('lowerarm'+side).distanceTo(origin('upperarm'+side))
        const elbow=arm.clone().addScaledVector(dir,length)
        axis[s]=[link('upperarm'+side,arm,dir,'lowerarm'+side),
          link('lowerarm'+side,elbow,new V(s*.09,-1,.08),'hand'+side),
          length,origin('hand'+side).distanceTo(origin('lowerarm'+side))]
      }
    }
    function blend(i,one,two,t){
      indices[i*4]=one;indices[i*4+1]=two
      weights[i*4]=1-t;weights[i*4+1]=t
    }
    for(let i=0;i<attr.count;i++){
      const x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i),s=x<0?-1:1
      const abs=Math.abs(x),Y=yAt(y)
      if(legs){
        const [thigh,calf,foot]=axis[s]
        // Keep the saddle on the pelvis so opposite strides don't pull the
        // two sides of a shared seam in different directions.
        const saddle=(1-smoothstep(abs,0,.058))*smoothstep(y,.083,.173)
        const split=smoothstep(.26-y,0,.25)*(1-saddle)
        const breadth=ape?.171:(.193+.00062*(a.hips-50)+(a.frame?.008:0))*size
        const cuff=smoothstep(-y,.24,.39)
        const X=x*breadth/.14+s*(width*.56-.077*breadth/.14)*split
        const Z=z*(ape?1.5-.44*smoothstep(y,.19,.32):1.47)*size+lerp(hip.z,.018+.071*size*smoothstep(-y,.045,.19),split)
        const tuck=cuff*(boots?.59:.29)
        // The asymmetrical boots are mirrored. Their padded opening is
        // ahead of the ankle pivot and slightly outside the shin axis.
        const dx=boots?(ape?.025:.014):0
        const dz=boots?(ape?.048:.036):.013
        attr.setXYZ(i,lerp(X,s*width*.56,tuck)+s*dx*cuff,Y,lerp(Z,.008,tuck)+dz*cuff)
        if(y>.08)blend(i,waist,thigh,smoothstep(.34-y,0,.24)*(1-saddle))
        else if(cuff)blend(i,calf,foot,cuff)
        else blend(i,thigh,calf,smoothstep(.051-y,0,.16))
        continue
      }
      const hem=smoothstep(-y,.12,.34)
      const half=ape?.189:Math.max(width+((cut===3?.007:.019)+.00053*(a.waist-50))*size,
        (.177+hem*(.04+.00062*(a.hips-50)+(a.frame?.008:0)))*size)
      const baseWidth=vest?.19:tee?.202:.251
      const thickness=ape?.156:Math.max(.15*size+(a.frame?.019:0)+.00053*(a.build-50),
        (.143+hem*(.034+.0003*(a.hips-50)))*size)
      let X=x*half/baseWidth,Z=front+z*thickness/(vest?.146:tee?.158:.18)
      Z+=smoothstep(y,.12,.36)*(vest?.046:.034)
      if(tee)Z+=.017*smoothstep(y,-.12,.1)
      if(ape&&y<-.2)Z+=.035*smoothstep(-y,.2,.33)
      // At the armpit the surfaces join. Below it there is an air gap,
      // so every vertex on the inner cuff must follow the forearm fully.
      const seam=tee?.211:.238+.024*smoothstep(-y,.09,.27)
      const feather=tee?.011+.048*smoothstep(y,.10,.28):.009+.06*smoothstep(y,-.05,.24)
      const armWeight=vest||tee&&y<0?0:smoothstep(abs,seam-feather,seam+feather)*smoothstep(.435-y,0,.167)
      const rise=ape&&id==='jacket'?.026+.014*smoothstep(abs,.075,.173):smoothstep(abs,.075,.173)*.035
      let outY=Y+smoothstep(y,.19,.335)*rise
      if(armWeight>0){
        const [upper,lower,length,forearm]=axis[s]
        const upperRun=tee?(.33-y)*.60*size:Math.min(1,(.32-y)/.40)*length*.979
        const lowerRun=tee?0:Math.max(0,(-y-.08)/.41)*(forearm-.023)
        const armY=shoulder.y-upperRun-lowerRun
        const armX=width+upperRun*(tee?.54:.21)+lowerRun*.09
        const center=tee?.218+(.34-y)*.35:.263+(.32-y)*.168
        X=lerp(X,s*(armX+(abs-center)*(tee?1.05*size:ape?.93:.88*size)),armWeight)
        const dz=tee?.028:.042+.049*smoothstep(.235-y,0,.21)-.061*smoothstep(-y,.18,.48)
        Z=lerp(Z,shoulder.z+(z+dz)*(tee?1.12:.89)*size+.08*lowerRun,armWeight)
        outY=lerp(Y,armY,armWeight)
        if(armWeight<1)blend(i,spine,upper,armWeight)
        else blend(i,upper,lower,tee?0:smoothstep(-y,.012,.185))
      }else blend(i,waist,spine,smoothstep(Y,hip.y-.064,shoulder.y-.12))
      attr.setXYZ(i,X,outY,Z)
    }
    geo.setAttribute('skinIndex',new T.BufferAttribute(indices,4))
    geo.setAttribute('skinWeight',new T.BufferAttribute(weights,4))
    const mesh=new T.SkinnedMesh(geo,base.material)
    mesh.name=base.name
    mesh.userData.wearable=id
    mesh.frustumCulled=false
    mesh.castShadow=mesh.receiveShadow=true
    mesh.bind(new T.Skeleton(names.map(n=>bones[n]),inv),new M())
    if(ape&&legs){
      const tint=new T.Color(a.bottomColor?dyes[a.bottomColor]:'#646844')
      mesh.material.onBeforeCompile=s=>{
        s.uniforms.cargoTint={value:tint}
        s.fragmentShader='uniform vec3 cargoTint;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
          diffuseColor.rgb=cargoTint*(.33+3.45*sqrt(dot(diffuseColor.rgb,vec3(.299,.587,.114))));`)
      }
    }else textile(mesh.material,fabricIndex(a,slot),a[slot+'Color'],legs?'trouser':'outer',cut,a.frame?1.71+(a.height-50)*.003:ape?2:1.81+(a.height-50)*.003)
    model.add(mesh)
  }
}
