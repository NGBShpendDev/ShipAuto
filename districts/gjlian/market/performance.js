// All offsets are in bind-space metres. The GPU applies them before skinning,
// so the same deformations reach the visible surface and its shadow.
import * as T from '../vendor/three.module.min.js'
import {rootShader} from '../groom.js'
const {sin,cos,abs,exp}=Math
const {smoothstep:S,clamp}=T.MathUtils
const bell=(u,w)=>exp(-(u*u)/(w*w))
function blend(mesh,key,displace){
  const g=mesh.geometry,p=g.attributes.position
  const targets=g.morphAttributes.position??=[]
  const values=new Float32Array(p.count*3)
  for(let j=0;j<p.count;j++){
    const d=displace(p.getX(j),p.getY(j),p.getZ(j))
    if(d)values.set(d,j*3)
  }
  g.morphTargetsRelative=true
  const attribute=new T.BufferAttribute(values,3)
  attribute.name=key
  const index=targets.push(attribute)-1
  mesh.updateMorphTargets()
  return value=>{mesh.morphTargetInfluences[index]=value}
}

// Keep the original pores, facial hair and cosmetics. Add warm perfusion,
// orbital shadows and folds in the same fitted, unposed coordinates.
function complexion(mat,seam,roots){
  const base=mat.onBeforeCompile
  const expression=new T.Vector3(0,0,seam)
  mat.customProgramCacheKey=()=> roots?'market-skin-roots-v4':'market-skin-v4'
  mat.onBeforeCompile=shader=>{
    base(shader)
    shader.uniforms.marketExpression={value:expression}
    // The shared rig also has a casual gaze. Keep the local tracked gaze
    // authoritative for performers watching the same moving sample.
    if(shader.uniforms.eyeTurn)shader.uniforms.eyeTurn={value:new T.Vector3()}
    // Broader red than blue scattering at the terminator. Work per light
    // after shadow attenuation so an awning still shields the face.
    const physical=T.ShaderChunk.lights_physical_pars_fragment.replace(
      'vec3 irradiance = dotNL * directLight.color;',`
      vec3 irradiance = dotNL * directLight.color;
      float incident=dot(geometryNormal,directLight.direction);
      vec3 wrap=vec3(.38,.18,.105);
      vec3 softened=clamp((incident+wrap)/(1.+wrap),0.,1.);
      reflectedLight.directDiffuse+=skinScatter*directLight.color*
        (softened-vec3(dotNL))*.31831;
    `)
    shader.fragmentShader='vec3 skinScatter;\n'+shader.fragmentShader
      .replace('#include <lights_physical_pars_fragment>',physical)
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor-.062*smoothstep(.012,.024,q.z)*
          (1.-smoothstep(.005,.019,abs(q.x))),.38,.8);
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        // In millimetres on the unposed surface. Filter the pore pattern
        // before it becomes smaller than the pixel footprint.
        vec2 dermis=vec2(q.x+.56*q.z,q.y-.31*q.z)*1000.;
        vec2 dx=dFdx(dermis),dy=dFdy(dermis);
        float pixel=max(length(dx),length(dy));
        float nearSkin=1.-smoothstep(.28,1.6,pixel);
        vec2 cell=dermis*.98+.25*sin(dermis.yx*1.35);
        vec2 h=fract(sin(vec2(dot(floor(cell),vec2(13.27,78.19)),dot(floor(cell),vec2(72.13,19.53))))*5432.7);
        vec2 offset=fract(cell)-.5-.53*(h-.5);
        float pore=exp(-dot(offset,offset)*38.)*nearSkin*(.43+.57*h.x);
        vec3 Tskin=normalize(cross(abs(normal.y)<.95?vec3(0.,1.,0.):vec3(1.,0.,0.),normal));
        vec3 Bskin=cross(normal,Tskin);
        normal=normalize(normal-.34*pore*(Tskin*offset.x+Bskin*offset.y));
        diffuseColor.rgb*=1.-.085*pore;
        roughnessFactor=clamp(roughnessFactor+.096*pore,.37,.78);
        skinScatter=diffuseColor.rgb*.72;
      `)
      .replace('#include <opaque_fragment>',`
        float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
        outgoingLight-=totalSpecular*vec3(.24,.28,.30);
        outgoingLight+=diffuseColor.rgb*vec3(.023,.031,.021)*grazing*grazing;
        #include <opaque_fragment>
      `)
    if(roots){
      rootShader(shader)
      shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
        float fringe=smoothstep(-.076,-.049,q.z)*smoothstep(-.041,-.016,q.y);
        float fuzz=fract(dot(floor(q.xy*2090.+q.z*632.),vec2(.754877,.56984)));
        float roots=fringe*smoothstep(-.004,.016,vRoot+.005*(fuzz-.5));
        diffuseColor.rgb*=1.-.18*fringe*smoothstep(-.014,.002,vRoot);
        diffuseColor.rgb=mix(diffuseColor.rgb,scalpTint*(.36+fuzz),roots*(.7+.27*fuzz));
        roughnessFactor+=.14*roots;
        #include <metalnessmap_fragment>
      `)
    }
    // Break the painted beard boundary into irregular stubble. Keep the
    // layer underneath the tapered physical hairs so it never reads solid.
    shader.fragmentShader=shader.fragmentShader.replace('area*strength);',
      'area*strength*(.38+.44*grain));')
      .replace('1.-.44*cheekMask*step(.91,n)','1.-.16*cheekMask*step(.91,n)')
    shader.fragmentShader='uniform vec3 marketExpression;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      vec3 face=(bindPoint-vec3(0.,eye.y,eye.z))/faceScale;
      if(face.y>-.119&&face.y<.085&&face.z>-.025){
        float x=abs(face.x), y=face.y;
        float creaseX=.016-.46*(y+.04)+.0016*sin(112.*y)+.001*sign(face.x);
        float fold=(1.-smoothstep(.0002,.0029,abs(x-creaseX)))*
          smoothstep(-.082,-.065,y)*(1.-smoothstep(-.046,-.035,y));
        float fan=max(x-.043,0.);
        float crowsFeet=(.5+.5*cos(1610.*(y+.002)+sin(430.*y)*fan*312.))*
          smoothstep(.042,.048,x)*(1.-smoothstep(.047,.061,x))*(1.-smoothstep(.0,.011,abs(y+.003)));
        float d=length((vec2(x,y)-vec2(eye.x/faceScale,-.002))*vec2(.85,1.26));
        float socketShade=1.-smoothstep(.006,.022,d);
        float lipY=y+marketExpression.z+.0016*smoothstep(.008,.019,x)-.0009*cos(250.*x);
        float corners=1.-smoothstep(.015,.024,x);
        float lips=corners*(1.-smoothstep(.003,.009,abs(lipY)))*smoothstep(.009,.019,face.z);
        float line=1.-smoothstep(.00025,.0014+.0013*marketExpression.x,abs(lipY));
        diffuseColor.rgb*=1.-(.09+.14*maturity+.12*marketExpression.y)*fold-.21*maturity*crowsFeet;
        diffuseColor.rgb*=mix(vec3(1.),vec3(.96,.93,.95),socketShade);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.93,.815,.835),lips)*(1.-lips*line*(.4+.49*marketExpression.x));
        float ridge=1.-smoothstep(.001,.005,abs(y-.003+9.*(x-.03)*(x-.03)));
        float tired=(1.-smoothstep(.004,.018,abs(x-.031)))*(1.-smoothstep(.001,.005,abs(y+.012)));
        float bridge=1.-smoothstep(.004,.013,x);
        float grain=fract(91.17*fract(dot(floor(vMapUv*vec2(5400.,4600.)),vec2(.0611,.0193))));
        float temple=1.-smoothstep(.027,.063,x);
        float browLine=cos(y*723.+1.34*cos(x*92.)+.08*cos(x*316.));
        float forehead=temple*(1.-smoothstep(.005,.024,abs(y-.044)));
        float furrow=pow(.5+.5*browLine,9.)*maturity*forehead;
        float spots=(1.-smoothstep(.013,.037,length(vec2(x-.036,y+.026))))*step(.93,grain);
        diffuseColor.rgb*=1.-.17*furrow-.125*spots-.08*tired-.125*ridge*socketShade;
        diffuseColor.rgb*=mix(vec3(1.),vec3(1.018,.97,.965),tired+.5*fold);
        // Broad mottling and warm capillaries under cooler orbital skin.
        vec2 field=face.xy*vec2(211.,262.)+face.z*74.;
        float blush=(1.-smoothstep(.006,.033,length(vec2(x-.042,y+.026))))+.48*bridge;
        float mottling=sin(field.y+.46*sin(field.x*3.1))*cos(field.x-.32*sin(field.y*1.82));
        diffuseColor.rgb*=1.+vec3(.059,-.014,-.007)*(blush+.31*mottling);
        diffuseColor.rgb*=.974+.052*grain+.023*mottling;
        roughnessFactor+=.035*mottling+.04*blush;
        roughnessFactor-=.14*lips+.04*socketShade+.085*bridge+.04*forehead;
        roughnessFactor+=.09*(grain-.5);
      }
    `)
  }
  return expression
}

export function detail(rig,look,seed,featured){
  const {model,eye,rest:r,height}=rig
  const [skin,coat,pants]=model.children.filter(o=>o.isSkinnedMesh)
  // Protect fine detail in direct sunlight under the awnings.
  skin.material.color.multiplyScalar(.82)
  skin.material.roughness=.584
  skin.material.bumpScale=.00021
  const unit=height/(look.frame?1.71:1.81)
  const seam=look.frame?.064:.072
  const mouth=eye.y-unit*seam
  const face=[]
  if(featured){
    // Jaw, cheek and lip movement overlap. The brows follow the same
    // expression as their underlying skin, even on the strand-based meshes.
    const eyes=model.getObjectByName('eye')
    const expression=complexion(skin.material,seam,!!skin.geometry.attributes.rootDistance)
    eyes.material.color.setRGB(.72,.68,.62)
    eyes.material.roughness=.22
    const iris=eyes.material.onBeforeCompile
    eyes.material.customProgramCacheKey=()=> 'market-cornea-v1'
    eyes.material.onBeforeCompile=shader=>{
      iris(shader)
      if(shader.uniforms.eyeTurn)shader.uniforms.eyeTurn={value:new T.Vector3()}
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 cornea=vMapUv-center;
        float shine=1.-smoothstep(.005,.017,length(cornea-vec2(.029,.026)));
        float stallGlint=1.-smoothstep(.008,.022,length((cornea-vec2(-.033,.025))*vec2(1.,2.8)));
        outgoingLight+=vec3(.97,1.,1.03)*(.5*shine+.18*stallGlint);
        #include <opaque_fragment>
      `)
    }
    const eyeCenter=eye.clone().setX(0).sub(r.head)
    const gaze=new T.Vector3()
    let yaw=0,pitch=0
    const purse=blend(skin,'Round vowels',(x,y,z)=>{
      if(z<eye.z+.007||abs(y-mouth)>.032)return
      const w=bell(x,.021)*bell(y-mouth,.011)
      return [-x*.20*w,0,.0047*w]
    })
    const glance=blend(eyes,'Glance',(x,y,z)=>[.14*(z-eye.z),0,-.14*(x-Math.sign(x)*eye.x)])
    const lower=blend(eyes,'Read',(x,y,z)=>[0,-.17*(z-eye.z),.17*(y-eye.y)])
    const raise=(x,y,z)=>{
      if(z<eye.z-.03||y<eye.y+.005)return
      const w=bell(abs(x)-eye.x,.023)*bell(y-eye.y-.022,.014)
      return [0,w*(x<0?.0036:.0023),0]
    }
    const brow=blend(skin,'Brow',raise)
    const hairs=blend(model.getObjectByName('brow'+look.brows),'Arch',raise)
    const jawMotion=(x,y,z)=>{
      if(z<eye.z-.03||abs(x)>.067||abs(y-mouth)>.07)return
      const m=bell(x,.030)*bell(y-mouth,.036)*S(z-eye.z,-.024,.014)
      const w=1-S(y-mouth,-.002,.002)
      return [0,m*(.0016-.009*w),m*(.002-.0036*w)]
    }
    const open=blend(skin,'Speech',jawMotion)
    const beard=model.getObjectByName('Facial hair')
    const beardMove=beard&&blend(beard,'Jaw',(x,y,z)=>jawMotion(x+r.head.x,y+r.head.y,z+r.head.z))
    const smile=blend(skin,'Smile',(x,y,z)=>{
      if(z<eye.z-.017||abs(y-mouth)>.065)return
      const w=bell(abs(x)-.022,.017)*bell(y-mouth,.016)
      return [Math.sign(x)*w*.0033,w*.005+.0023*bell(y-mouth-.024,.016)*bell(abs(x)-.04,.02),-w*.0015]
    })
    face.push((t,s,dt)=>{
      const pulse=.51+.29*sin(t*19+seed)+.2*sin(t*32+.4*seed)
      const voice=s.speak*pulse
      open(voice)
      beardMove?.(voice)
      purse(s.speak*(.5+.5*sin(t*13+seed))*(1-.42*pulse))
      smile(s.smile)
      expression.set(voice,s.smile,seam)
      let horizontal=.067*s.side,vertical=.14*s.down
      if(s.gaze){
        rig.bones.head.worldToLocal(gaze.copy(s.gaze)).sub(eyeCenter)
        horizontal=clamp(Math.atan2(gaze.x,gaze.z),-.31,.31)
        vertical=clamp(Math.atan2(-gaze.y,Math.hypot(gaze.x,gaze.z)),-.19,.34)
      }
      const follow=1-exp(-dt*25)
      yaw+=follow*(horizontal-yaw)
      pitch+=follow*(vertical-pitch)
      glance((yaw+.016*Math.tanh(8*sin(2.3*t+seed)))/.14)
      lower((pitch+.009*cos(t*2))/.17)
      const blink=skin.morphTargetInfluences[0]
      const narrow=clamp(.025+.39*pitch+.14*s.smile+.013*s.speak,0,.31)
      rig.blink(blink+(1-blink)*narrow)
      const lift=.19+.63*s.speak+.31*s.answer+.13*sin(t*2)
      brow(lift);hairs(lift)
    })
  }
  // The waistband and collar remain pinned. Each sleeve bunches towards
  // the elbow, independently of the opposite arm. A damped hem trails turns.
  const hip=r.pelvis.y
  const ease=[2,8,10,11,12,14].includes(look.top)?1:.58
  const hem=blend(coat,'Hem',(x,y,z)=>{
    if(abs(x)>.245||y>hip+.29)return
    const w=(1-S(abs(x),.175,.244))*(1-S(y-hip,-.035,.258))*ease
    return [w*(.013+.005*cos(44*z)),w*.009*sin(23*x),w*.019*sin(21*x+4*z)]
  })
  const breath=blend(coat,'Breathing',(x,y,z)=>{
    const w=bell(y-hip-.30,.17)*bell(x,.19)
    return [x*.019*w,w*.002,w*.005*S(z,-.01,.084)]
  })
  const folds=['l','r'].map((side,j)=>{
    const elbow=r['lowerarm_'+side],knee=r['calf_'+side]
    const cuff=blend(coat,'Gather '+side,(x,y,z)=>{
      if(abs(x-elbow.x)>.16)return
      const f=bell(y-elbow.y,.101)*bell(x-elbow.x,.085)
      const ripple=sin(115*(y-elbow.y)+31*z)*.0038
      return [f*(.003+ripple)*(j?-1:1),f*(ripple+.009),f*ripple]
    })
    const leg=blend(pants,'Knee '+side,(x,y,z)=>{
      if(x*knee.x<0)return
      const w=bell(y-knee.y,.108)
      return [w*.003*sin(85*y),w*.009,w*(.005+.005*sin(y*94+12*x))]
    })
    return (f,reach)=>{
      cuff(clamp(-f.elbow*.7+(j?.4*reach:0),0,1))
      leg(clamp(5*f.lift+.35*abs(f.z),0,1))
    }
  })
  let shift=0,velocity=0
  return (dt,t,state,f)=>{
    for(const apply of face)apply(t,state,dt)
    const goal=clamp(f.twist*1.8+4*f.shift+.25*sin(t*1.8+seed)+.22*f.limbs[0].z,-1,1)
    for(let left=Math.min(dt,.1);left>0;left-=1/90){
      const h=Math.min(left,1/90)
      velocity+=h*(107*(goal-shift)-11*velocity)
      shift+=h*velocity
    }
    hem(shift)
    breath(.45+.36*f.breath+.13*state.speak)
    folds.forEach((apply,i)=>apply(f.limbs[i],state.reach))
  }
}

// Two-link reach with an outward/downward elbow pole. Solve in the district
// frame, then convert each desired bone orientation back to its parent frame.
const V=T.Vector3,Q=T.Quaternion
export function reachArm(rig,shopper=false){
  const {bones:b,rest:r}=rig
  const a=b.upperarm_r,e=b.lowerarm_r,w=b.hand_r
  const u=r.lowerarm_r.clone().sub(r.upperarm_r),v=r.hand_r.clone().sub(r.lowerarm_r)
  const L=u.length(),M=v.length()
  u.normalize();v.normalize()
  const fingers=r.middle_01_r.clone().sub(r.hand_r).normalize()
  const shoulder=new V(),axis=new V(),pole=new V(),elbow=new V(),wrist=new V()
  const rotation=new Q(),inv=new Q(),dir=new V(),grip=new V()
  function aim(joint,from,delta,weight){
    joint.parent.getWorldQuaternion(inv).invert()
    rotation.setFromUnitVectors(from,delta.normalize()).premultiply(inv)
    joint.quaternion.slerp(rotation,weight)
  }
  // Use the knuckle line to keep the thumb above the curled fingers.
  // Each hand cradles a different end of the pepper.
  const width=r.index_01_r.clone().sub(r.pinky_01_r)
  const normal=width.clone().cross(fingers).normalize()
  const up=fingers.clone().cross(normal)
  const basis=new T.Matrix4().makeBasis(normal,up,fingers)
  const bind=new Q().setFromRotationMatrix(basis).invert()
  const side=new V(),vertical=new V(),orientation=new Q()
  const curl=[]
  // Unit vectors expressed in the palm frame. The index leads, the
  // little finger closes last. The thumb comes across from the far side.
  const unit=(n,y,z)=>normal.clone().multiplyScalar(n).addScaledVector(up,y).addScaledVector(fingers,z).normalize()
  // Offsets in radians fitted against the skinned pads at both transfers.
  const bend=shopper?[-.318,-.04,-.163,-.38,0]:[-.145,.015,-.183,-.51,0]
  const thumbOpen=[unit(.9,.48,.15),unit(.92,.26,.22),unit(.58,.23,.61)]
  const thumbGrip=[unit(.88,.24,.35),unit(.91,-.10,shopper?.465:.39),unit(.46,-.43,.79)]
  for(const [i,name] of ['index','middle','ring','pinky','thumb'].entries()){
    for(let k=1;k<=3;k++){
      const key=name+'_0'+k+'_r'
      const source=k===3?r[key].clone().sub(r[name+'_02_r']):r[name+'_0'+(k+1)+'_r'].clone().sub(r[key])
      const theta=[0,.37,1.13,1.99][k]+bend[i]
      const spread=.076*(1.5-i)
      const open=i===4?thumbOpen[k-1]:unit(.09*k,spread,1)
      const closed=i===4?thumbGrip[k-1]:unit(sin(theta),spread*.38,cos(theta))
      source.normalize()
      curl.push([b[key],new Q().setFromUnitVectors(source,open),new Q().setFromUnitVectors(source,closed),i])
    }
  }
  const desiredGrip=new Q()
  return (target,weight,root,pressure,seller,tilt,turn)=>{
    if(weight<=0)return
    a.getWorldPosition(shoulder)
    root.getWorldQuaternion(rotation)
    // Rotate the palm with the sample throughout inspection. Tilting
    // the wrist independently used to sweep the lobes through the pads.
    const yaw=(seller?-.035:Math.PI-.037)+turn
    grip.set(sin(yaw)*cos(tilt),sin(yaw)*sin(tilt),cos(yaw))
    vertical.set(-sin(tilt),cos(tilt),0)
    side.crossVectors(vertical,grip).normalize()
    grip.crossVectors(side,vertical)
    orientation.setFromRotationMatrix(basis.makeBasis(side,vertical,grip)).multiply(bind)
    // Open the fingertips before withdrawing the wrist. Moving both
    // at the same rate drags the pads through the fruit on release.
    const retreat=.069*(1-S(pressure,.05,.65))
    wrist.copy(target).addScaledVector(grip,(seller?-.120:-.105)-retreat)
      .addScaledVector(side,-(seller?.057:.055)-.035*(1-pressure))
    axis.subVectors(wrist,shoulder)
    const d=clamp(axis.length(),abs(L-M)+.004,L+M-.002)
    axis.normalize()
    pole.set(-.69,-1,-.35).applyQuaternion(rotation)
    pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    const along=(L*L-M*M+d*d)/(2*d)
    elbow.copy(shoulder).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,L*L-along*along)))
    aim(a,u,dir.subVectors(elbow,shoulder),weight)
    aim(e,v,dir.subVectors(wrist,elbow),weight)
    w.quaternion.slerp(inv.copy(e.getWorldQuaternion(rotation)).invert().multiply(orientation),weight)
    for(const [joint,open,closed,index] of curl){
      const delay=[.02,0,.10,.18,.31][index]
      desiredGrip.slerpQuaternions(open,closed,S(pressure,.28+delay,1)).premultiply(orientation)
      inv.copy(joint.parent.getWorldQuaternion(rotation)).invert()
      joint.quaternion.slerp(desiredGrip.premultiply(inv),weight)
    }
  }
}
