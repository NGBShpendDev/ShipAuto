import * as T from 'three'
import {clone} from '../../vendor/utils/SkeletonUtils.js'
import {surface,undercoat} from './pelt.js'
import {Rig} from '../../assets/openape/art/hero/rig.js'
import {apeMotion} from './locomotion.js'
import {joint,box,form,oval,line,finish} from './shapes.js'
import {headgear,torsoGear,wrist,shoe,dye,ink,ivory,silver} from './gear.js'
import {human} from './human.js'
import {initial} from './catalog.js'

function ape(root,source,a,tint,seed){
  const body=joint(root),model=clone(source)
  body.add(model)
  const pants=dye(a.bottomColor,a.bottom===1?'#646844':'#303345')
  model.traverse(o=>{
    if(!o.isMesh)return
    o.castShadow=o.receiveShadow=true
    o.frustumCulled=false
    const mat=o.material=o.material.clone()
    const name=mat.name
    if(/Hat/.test(name))o.visible=a.hat===3
    if(/FlipFlop/.test(name))o.visible=!a.shoes
    const color=/Shorts/.test(name)?a.bottomColor:/Vest/.test(name)?a.topColor:/Hat/.test(name)?a.hatColor:/FlipFlop/.test(name)?a.shoeColor:0
    if(a.shoes && o.name==='BAYC_Fur_Cheetah_GEO'){
      // Tuck the toes inside closed shoes in bind space, leaving the shared GLB intact.
      mat.onBeforeCompile=shader=>{
        shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nif(position.y < .11) transformed.z = clamp(position.z, -.068, .113);')
      }
    }else if(a.bottom && /Shorts/.test(name)){
      mat.map=null
      mat.color.set(pants)
    }else if(color){
      // Keep the original texture's stitching and surface detail under the dye.
      mat.color.set(dye(color))
      mat.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
          'diffuseColor.rgb *= 0.45 + 1.6 * dot(texture2D(map,vMapUv).rgb,vec3(.299,.587,.114));')
      }
    }else if(/Vest|Hat/.test(name))mat.color.multiply(new T.Color(tint))
    surface(mat)
  })
  undercoat(model,a)
  const rig=new Rig(model)
  // Author in the unposed GLB's metre coordinates. attach() preserves the
  // bind-space offset despite the skeleton's different local bone axes.
  function mount(bone,g){
    if(g.children.length)rig.bones[bone].attach(finish(g))
    else g.removeFromParent()
  }
  const head=joint(model,0,1.869,0)
  headgear(head,a)
  mount('head',head)
  const chest=joint(model,0,1.544,-.016)
  const coat=dye(a.topColor,[ink,'#717753','#aa3b24','#294d88'][a.top])
  if(a.top){
    const thick=a.top===2
    form(chest,coat,[[-.494,.168,.153],[-.464,.181,.158],[-.276,.16,.136],[-.129,.182,.148],[-.052,.178,.127],[.004,.118,.099],[.049,.085,.086]])
    if(thick)for(let i=0;i<5;i++)oval(chest,coat,0,-.427+i*.092,0,.189,.083,.166)
    if(a.top===1)for(const s of [-1,1]){
      box(chest,coat,s*.079,-.19,.127,.116,.129,.053)
      box(chest,ink,s*.079,-.155,.157,.108,.023,.008)
      box(chest,silver,s*.079,-.155,.162,.014,.012,.004)
    }
    line(chest,silver,[[0,-.49,.157],[0,-.426,.171],[0,-.222,thick?.176:.147],[0,-.09,thick?.168:.14],[0,.041,.09]],.005)
    form(chest,ink,[[-.511,.167,.153],[-.474,.181,.161]])
  }
  torsoGear(chest,a,.164,a.top?.168:.134)
  mount('spine_04',chest)
  if(a.bottom){
    const waist=joint(model,0,1,0)
    form(waist,pants,[[-.126,.129,.078],[-.081,.162,.108],[-.016,.164,.116],[.063,.159,.112]])
    mount('pelvis',waist)
  }
  for(const [side,s] of [['l',1],['r',-1]]){
    const fore=joint(model,s*.762,1.504,-.008)
    fore.rotation.z=s*Math.PI/2
    if(a.top===3){
      const upper=joint(model,s*.171,1.504,-.03)
      upper.rotation.z=fore.rotation.z
      oval(upper,coat,0,0,0,.084,.085,.084)
      form(upper,coat,[[-.377,.068,.068],[-.19,.073,.074],[0,.083,.083]])
      for(let i=-1;i<=1;i++)box(upper,ivory,s*.071,-.17,i*.016,.009,.331,.009)
      mount('upperarm_'+side,upper)
      form(fore,coat,[[0,.056,.056],[.14,.071,.073,-.017],[.257,.068,.068,-.026]])
    }
    wrist(fore,a,s,.062)
    mount('lowerarm_'+side,fore)
    if(a.bottom){
      const leg=joint(model,s*.094,1.014,0)
      form(leg,pants,[[-.437,.071,.075,.018],[-.289,.075,.089,.009],[-.103,.091,.113],[.02,.073,.11]])
      if(a.bottom===1){
        box(leg,pants,s*.079,-.288,0,.044,.151,.136)
        box(leg,ink,s*.102,-.238,0,.006,.017,.123)
      }else box(leg,ivory,s*.076,-.288,.013,.007,.312,.015)
      mount('thigh_'+side,leg)
      const shin=joint(model,s*.098,.595,.02)
      oval(shin,pants,0,0,0,.073,.068,.077)
      form(shin,pants,[[-.5,.058,.058,-.053],[-.434,.068,.069,-.05],[-.137,.077,.085,-.02],[.038,.076,.077]])
      form(shin,ink,[[-.5,.061,.063,-.053],[-.459,.067,.07,-.052]])
      mount('calf_'+side,shin)
    }
    if(a.shoes){
      const foot=joint(model,s*.109,0,.008)
      foot.scale.set(1.4,1.14,1.33)
      foot.rotation.y=s*.12
      shoe(foot,a,a.shoes===2)
      mount('foot_'+side,foot)
    }
  }
  return {motion:apeMotion(rig,root.parent,seed),joints:rig.list.length}
}

// Keep the outer transform stable across swaps, including player position,
// network interpolation targets and visibility while seated.
export function actor(scene,source,look=initial(),tint=0xffffff){
  const root=joint(scene),figure=joint(root)
  const seed=root.id*2.39996%6.283
  function clear(){
    const skeletons=new Set()
    figure.traverse(o=>{
      if(!o.isMesh)return
      o.material.dispose()
      if(o.isSkinnedMesh)skeletons.add(o.skeleton)
      if(!o.isSkinnedMesh||player.look?.model==="human")o.geometry.dispose()
    })
    skeletons.forEach(s=>s.dispose())
    figure.clear()
  }
  function wear(next){
    if(figure.parent!==root){
      root.add(figure)
      figure.position.set(0,0,0);figure.rotation.set(0,0,0);figure.scale.setScalar(1)
    }
    clear()
    root.name='Player:'+next.model
    Object.assign(player,next.model==='ape'?ape(figure,source,next,tint,seed):human(figure,next,seed),{look:{...next}})
  }
  const player={root,figure,wear,dispose(){player.passage?.clear();clear();player.shadow?.material.dispose();root.removeFromParent()}}
  wear(look)
  return player
}
