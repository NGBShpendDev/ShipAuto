import {wardrobeModels,footwear,finishMount} from './wearables.js'
import {tailor} from './tailor.js'
import {expedition} from './expedition.js'
import {fabricIndex} from './collections.js'
import {textile} from './textiles.js'
import * as T from 'three'
import {clone} from '../../vendor/utils/SkeletonUtils.js'
import {surface,undercoat} from './pelt.js'
import {Rig} from '../../assets/openape/art/hero/rig.js'
import {apeMotion} from './locomotion.js'
import {joint,box,form,oval,line} from './shapes.js'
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
    if(a.pieces.bottom&&/Shorts/.test(name))o.visible=false
    if(a.pieces.top&&/BikerVest_MAT/.test(name))o.visible=false
    if(/Hat/.test(name))o.visible=a.hat===3
    if((a.glasses>=6||a.pieces.glasses)&&/Heart_MAT/.test(name))o.visible=false
    if(/FlipFlop/.test(name))o.visible=!a.shoes
    const color=/Shorts/.test(name)?a.bottomColor:/Vest/.test(name)?a.topColor:/Hat/.test(name)?a.hatColor:/FlipFlop/.test(name)?a.shoeColor:0
    if((a.shoes||a.pieces.bottom||a.pieces.top==='jacket') && o.name==='BAYC_Fur_Cheetah_GEO'){
      // Tuck the toes inside closed shoes in bind space, leaving the shared GLB intact.
      mat.onBeforeCompile=shader=>{
        // The high knee pose pulls the thigh past the original shorts line.
        // Only cull covered skin on this dressed instance, in bind space.
        if(a.pieces.bottom)shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\nif(clothP.y>.115 && clothP.y<1.036) discard;')
        shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
          `#include <begin_vertex>
          ${a.pieces.shoes?`if(position.y<.155){
            transformed.z=clamp(position.z,-.046,.122);
            transformed.x=sign(position.x)*(.11+.64*(abs(position.x)-.11));
            transformed.y=max(.058,position.y);
          }`:a.shoes?'if(position.y<.11)transformed.z=clamp(position.z,-.068,.113);':''}
          ${a.pieces.bottom?`if(position.y>.107&&position.y<1.03){
            transformed.x=sign(position.x)*(.097+.55*(abs(position.x)-.097));
            transformed.z*=.52;
          }`:''}
          ${a.pieces.top==='jacket'?`if(abs(position.x)<.751&&position.y>1.3&&position.y<1.63){
            float shoulder=smoothstep(.053,.119,abs(position.x));
            float collar=1.-smoothstep(1.53,1.62,position.y);
            transformed.yz=mix(position.yz,vec2(1.49,-.023),.8*max(shoulder,collar));
          }`:''}`)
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
    if(o.name==='BAYC_Fur_Cheetah_GEO'&&(a.pieces.shoes||a.pieces.bottom||a.pieces.top==='jacket')){
      const key=mat.customProgramCacheKey()+'-'+(a.pieces.shoes||'bare')+'-'+a.pieces.top+'-'+a.pieces.bottom
      mat.customProgramCacheKey=()=>key
    }
  })
  undercoat(model,a)
  const rig=new Rig(model)
  // Author in the unposed GLB's metre coordinates. attach() preserves the
  // bind-space offset despite the skeleton's different local bone axes.
  const tile=fabricIndex(a,'top')
  function mount(bone,g){
    if(g.children.length){
      rig.bones[bone].attach(finishMount(g))
      if(!a.pieces.top&&tile>=0&&g.children[0].material.vertexColors&&/^(spine_04|upperarm|lowerarm)/.test(bone))textile(g.children[0].material,tile,a.topColor,'ape')
    }
    else g.removeFromParent()
  }
  const head=joint(model,0,1.869,0)
  headgear(head,a)
  mount('head',head)
  const chest=joint(model,0,1.544,-.016)
  const coat=tile>=0?0xffffff:dye(a.topColor,[ink,'#717753','#aa3b24','#294d88'][a.top])
  if(a.top&&!a.pieces.top){
    const thick=a.top===2||tile===5||tile===7
    form(chest,coat,[[-.494,.168,.153],[-.464,.181,.158],[-.276,.16,.136],[-.129,.182,.148],[-.052,.178,.127],[.004,.118,.099],[.049,.085,.086]])
    if(thick)for(let i=0;i<5;i++)oval(chest,coat,0,-.427+i*.092,0,.189,.083,.166)
    if(a.top===1||tile===0||tile===2)for(const s of [-1,1]){
      box(chest,coat,s*.079,-.19,.127,.116,.129,.053)
      box(chest,ink,s*.079,-.155,.157,.108,.023,.008)
      box(chest,silver,s*.079,-.155,.162,.014,.012,.004)
    }
    if(tile>=0){
      const trim=[1,2,4,8].includes(tile)?ivory:ink
      form(chest,trim,[[.002,.119,.102],[.05,.099,.092],[.068,.096,.09]])
      if([3,4].includes(tile))for(const s of [-1,1]){
        box(chest,trim,.062*s,-.106,.144,.04,.208,.013).rotation.z=-s*.37
        for(let i=0;i<3;i++)oval(chest,'#ce9c4d',s*.041,-.251-i*.054,.146,.009,.009,.005)
      }
      if(tile===6)for(const y of [-.14,-.185])form(chest,trim,[[y,.184,.151],[y+.025,.185,.152]])
      box(chest,trim,.086,-.128,thick?.157:.134,.062,.031,.013)
      box(chest,'#d27940',.086,-.128,thick?.165:.142,.043,.008,.005)
    }
    line(chest,silver,[[0,-.49,.157],[0,-.426,.171],[0,-.222,thick?.176:.147],[0,-.09,thick?.168:.14],[0,.041,.09]],.005)
    form(chest,ink,[[-.511,.167,.153],[-.474,.181,.161]])
  }
  torsoGear(chest,a,.164,a.top?.168:.134)
  mount('spine_04',chest)
  expedition(chest,a,a.top?.168:.134)
  if(a.bottom&&!a.pieces.bottom){
    const waist=joint(model,0,1,0)
    form(waist,pants,[[-.126,.129,.078],[-.081,.162,.108],[-.016,.164,.116],[.063,.159,.112]])
    mount('pelvis',waist)
  }
  for(const [side,s] of [['l',1],['r',-1]]){
    const fore=joint(model,s*.762,1.504,-.008)
    fore.rotation.z=s*Math.PI/2
    if(!a.pieces.top&&(a.top===3||[1,4,6,8].includes(tile))){
      const upper=joint(model,s*.171,1.504,-.03)
      upper.rotation.z=fore.rotation.z
      oval(upper,coat,0,0,0,.084,.085,.084)
      form(upper,coat,[[-.377,.068,.068],[-.19,.073,.074],[0,.083,.083]])
      if(tile>=0)form(upper,ink,[[-.354,.072,.072],[-.319,.074,.074]])
      if(tile<0||tile===6)for(let i=-1;i<=1;i++)box(upper,ivory,s*.071,-.17,i*.016,.009,.331,.009)
      mount('upperarm_'+side,upper)
      form(fore,coat,[[0,.056,.056],[.14,.071,.073,-.017],[.257,.068,.068,-.026]])
    }
    wrist(fore,a,s,.062)
    mount('lowerarm_'+side,fore)
    if(a.bottom&&!a.pieces.bottom){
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
      if(a.pieces.shoes)footwear(foot,a,s)
      else shoe(foot,a,a.shoes===2)
      mount('foot_'+side,foot)
    }
  }
  if(a.pieces.top||a.pieces.bottom)tailor(model,rig.bones,a)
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
      if(o.userData.wearable||!o.isSkinnedMesh||player.look?.model==="human")o.geometry.dispose()
    })
    skeletons.forEach(s=>s.dispose())
    figure.clear()
  }
  let revision=0
  function wear(next,refresh=false){
    const ticket=++revision
    const pieces=wardrobeModels(next,refresh?null:()=>{
      if(ticket===revision)wear(player.look,true)
    })
    const dressed={...next,pieces}
    if(figure.parent!==root){
      root.add(figure)
      figure.position.set(0,0,0);figure.rotation.set(0,0,0);figure.scale.setScalar(1)
    }
    clear()
    root.name='Player:'+next.model
    Object.assign(player,next.model==='ape'?ape(figure,source,dressed,tint,seed):human(figure,dressed,seed),{look:{...next}})
  }
  const player={root,figure,wear,dispose(){revision++;player.passage?.clear();clear();player.shadow?.material.dispose();root.removeFromParent()}}
  wear(look)
  return player
}
