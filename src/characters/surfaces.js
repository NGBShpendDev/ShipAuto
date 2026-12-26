import {fabricIndex,fitted} from './collections.js'
import {textile} from './textiles.js'
import {skin,shade} from './face.js'
import * as T from 'three'
import {hairColors,dyes} from './catalog.js'

const textures=new Map()
function texture(id){
  if(typeof document==='undefined')return null
  if(!textures.has(id)){
    const t=new T.TextureLoader().load(new URL('../../assets/people/'+id+'.webp',import.meta.url).href)
    if(!id.endsWith('N'))t.colorSpace=T.SRGBColorSpace
    t.anisotropy=4
    textures.set(id,t)
  }
  return textures.get(id)
}
const C=T.Color
export function surfaces(a,{eye,rest,height}){
  return (kind,id,normal)=>{
    if(kind==='eyes')id='iris'+a.iris
    if(kind==='skin'&&a.skin>=5)id+='Dark'
    const fibers=kind==='lashes'||kind==='brows'&&a.brows>=5
    if(fibers){
      const color=kind==='lashes'?0x211916:hairColors[a.hairColor]
      return new T.MeshStandardMaterial({color,roughness:.83,side:T.DoubleSide})
    }
    const strands=['hair','brows','beard'].includes(kind)
    const mat=strands?new T.MeshLambertMaterial({map:texture(id)}):new T.MeshStandardMaterial({map:texture(id),roughness:.79})
    if(kind==='skin')skin(mat,a,eye,rest,height)
    else if(kind==='eyes'){
      // The atlas puts the clear corneal shell in the lower right corner.
      // A shaded iris underneath and a view-dependent glint in animateFace.
      mat.roughness=.35
      shade(mat,'iris',{eye},`
        if(vMapUv.x>.84 && vMapUv.y<.16)discard;
        vec2 center=vMapUv.x+vMapUv.y>1.?vec2(.705,.702):vec2(.293,.298);
        float radius=length(vMapUv-center);
        float ring=smoothstep(.075,.103,radius)*(1.-smoothstep(.103,.13,radius));
        float lid=1.-.48*smoothstep(.0,.006,bindPoint.y-eye.y);
        diffuseColor.rgb*=1.26*lid*(1.-.28*ring);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.95,.88,.86),smoothstep(.11,.25,radius));`)
    }else if(strands){
      mat.side=T.DoubleSide
      mat.alphaTest=kind==='hair'?.19:kind==='beard'?.33-.002*(a.beardDensity??50):.29
      mat.alphaToCoverage=true
      const tint=new C(hairColors[kind==='beard'?a.beardColor:a.hairColor])
      const brim=kind==='hair'&&a.hat&&a.hat!==10?eye.y+(a.hat===2?.024:.033)*(height/1.81):10
      const special=kind==='hair'&&a.cut>=20
      const tips=new C(['#d2d9ed','#e14480','#f1a442','#3970ff'][a.cut-20]||'#000000')
      shade(mat,'strands',{tint,brim,tips,gradient:special?a.cut:0,trim:kind==='hair'?(a.cut===20?17:a.cut):0,coils:Number(id==='hair2'),eye},`
        if(bindPoint.y>brim)discard;
        vec3 q=bindPoint-vec3(0.,eye.y,eye.z);
        float grain=fract(52.982*fract(dot(floor(vMapUv*1550.),vec2(.06711056,.00583715))));
        if(trim==17.||trim==19.){
          float line=mix(.044,.066,smoothstep(.028,.065,abs(q.x)))-.074*smoothstep(.10,.17,-q.z);
          diffuseColor.a*=smoothstep(line-.016,line+.008,q.y+.005*grain);
        }
        float lum=dot(diffuseColor.rgb,vec3(.299,.587,.114));
        float amount=gradient==20.?smoothstep(.055,.12,q.y):gradient>0.?1.-smoothstep(gradient==23.?-.09:-.18,.058,q.y):0.;
        diffuseColor.rgb=(mix(tint,tips,amount)*(.30+2.9*sqrt(lum))+vec3(.036*lum))*(.83+.34*grain);
        diffuseColor.rgb*=.78+.30*smoothstep(-.08,.095,q.y);
        if(coils>.5){
          float crown=smoothstep(.02,.134,bindPoint.y-eye.y);
          diffuseColor.rgb=tint*(.58+.42*crown+.45*grain);
        }`)
    }else{
      const dye=dyes[kind==='shoes'?a.shoeColor:a[kind+'Color']]
      if(normal){
        mat.normalMap=texture(id+'N')
        mat.normalScale.set(.6,.6)
      }
      mat.side=T.DoubleSide
      const color=dye!=='Original'?dye:kind==='top'?[null,'#7b3f2d',null,null,null,'#292e32','#81323c','#55583c'][a.top]:null
      const tile=fabricIndex(a,kind)
      if(tile>=0){
        textile(mat,tile,kind==='shoes'?a.shoeColor:a[kind+'Color'],kind,fitted(a,kind),height)
      }else if(id==='stripe'){
        // Keep the stripe spacing even across the extended hem.
        shade(mat,'stripes',{tint:new C(color||'#24242b'),band:height*.069},`
          float stripe=smoothstep(-.08,.08,sin(6.283185*bindPoint.y/band));
          diffuseColor.rgb=mix(tint,vec3(.85,.82,.74),stripe);`)
      }else if(color){
        const tint=new C(color)
        shade(mat,'fabric',{tint,gain:id==='tee'?1.3:id==='jacket'?4.8:3.3},`
          float lum=dot(diffuseColor.rgb,vec3(.299,.587,.114));
          diffuseColor.rgb=mix(tint*(.05+gain*lum),diffuseColor.rgb,.065);`)
      }
    }
    return mat
  }
}
