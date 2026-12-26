import * as T from 'three'
import {dyes} from './catalog.js'

let atlas
// Project in the garment's rest space. Mirrored, inset UVs keep adjacent fabric
// swatches out of the sample, including across seams during animation.
export function textile(mat,tile,dye,part,cut,height=1.81){
  if(typeof document==='undefined')return
  if(!atlas){
    atlas=new T.TextureLoader().load(new URL('../../assets/wardrobe/fabrics.jpg',import.meta.url).href)
    atlas.colorSpace=T.SRGBColorSpace
    atlas.anisotropy=4
  }
  const ape=part==='ape'
  mat.roughness=tile===5?.43:tile===3?.58:.84
  mat.customProgramCacheKey=()=>'fije-'+part
  mat.onBeforeCompile=shader=>{
    const dens=[2.35,2.5,1.55,2.9,1.75,2.75,1.7,1.9,2.45][tile]
    Object.assign(shader.uniforms,{
      weaveSheet:{value:atlas},weaveTile:{value:new T.Vector2(tile%3,2-Math.floor(tile/3))},
      weaveScale:{value:dens*(part==='shoes'?1.8:1)},weaveTint:{value:new T.Color(dye?dyes[dye]:0xffffff)},
      weaveDye:{value:dye?.68:0},
      weaveContrast:{value:[.55,.08,.83,.52,.18,.38,.14,.09,.08][tile]},
      weaveHeight:{value:height},weaveCut:{value:cut??-1}
    })
    shader.vertexShader='varying vec3 weaveP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n weaveP=position;')
    shader.fragmentShader=`varying vec3 weaveP;
      uniform sampler2D weaveSheet;
      uniform vec2 weaveTile;
      uniform float weaveScale,weaveDye,weaveContrast,weaveCut,weaveHeight;
      uniform vec3 weaveTint;
    `+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      // On batched ape garments pure white marks cloth, preserving trims and accessories.
      ${ape?'if(min(vColor.r,min(vColor.g,vColor.b))>.999){':'{'}
        vec2 projected=vec2(weaveP.x+.45*weaveP.z,weaveP.y+.23*weaveP.z)*weaveScale;
        vec2 uvWeave=1.-abs(mod(projected+vec2(.58,.29),2.)-1.);
        vec3 cloth=texture2D(weaveSheet,(weaveTile+.018+uvWeave*.964)/3.).rgb;
        float luma=dot(cloth,vec3(.299,.587,.114));
        cloth=mix(cloth,weaveTint*(.11+luma*1.56),weaveDye);
        float folds=${ape?'1.':'clamp(.62+1.35*sqrt(dot(diffuseColor.rgb,vec3(.299,.587,.114))),.63,1.56)'};
        ${part==='top'||part==='outer'?`
          // The lining, lapels and hardware remain separate from the print.
          vec3 patternPoint=weaveP/weaveHeight;
          float edge=abs(patternPoint.x);
          float rise=patternPoint.y;
          vec3 binding=vec3(.022,.023,.029);
          if(patternPoint.z>.023){
            if(weaveCut==3.){
              float lapel=(rise-.695)*.34;
              cloth=mix(cloth,binding,1.-smoothstep(lapel+.014,lapel+.016,edge));
              cloth=mix(cloth,vec3(.74,.695,.59),1.-smoothstep(lapel-.004,lapel-.002,edge));
              float knot=1.-smoothstep(.005,.007,edge+.058*abs(rise-.792));
              if(rise>.70)cloth=mix(cloth,vec3(.113,.012,.021),knot);
              if(rise<.70&&rise>.594){
                float button=length(vec2(edge-.014,mod(rise-.002,.034)-.017));
                cloth=mix(cloth,vec3(.74,.51,.23),1.-smoothstep(.003,.0045,button));
              }
            }else if(weaveCut==2.||weaveCut==8.||weaveCut==11.||weaveCut==4.){
              float notch=max(0.,rise-.75)*.18;
              if(edge<notch+.006)cloth=binding;
              if(weaveCut==11.||weaveCut==4.){
                float button=length(vec2(edge,mod(rise,.039)-.0195));
                if(rise<.757)cloth=mix(cloth,vec3(.79,.72,.55),1.-smoothstep(.002,.0035,button));
              }else if(abs(edge-notch)<.0018)cloth=vec3(.39,.37,.31);
              if(edge>.042&&edge<.079&&rise>.744&&rise<.756&&patternPoint.x>0.)
                cloth=rise<.749?binding:vec3(.81,.65,.38);
            }
          }
        `:part==='bottom'||part==='trouser'?`
          float outer=smoothstep(.15,.165,abs(weaveP.x));
          cloth=mix(vec3(.018,.021,.028)+.07*diffuseColor.rgb,cloth,mix(weaveContrast,.78,outer));
        `:part==='shoes'?`
          float sole=1.-smoothstep(.027,.034,weaveP.y);
          cloth=mix(.46*cloth+.4*diffuseColor.rgb,vec3(.041,.037,.035),sole);
        `:''}
        ${part==='outer'||part==='trouser'?`
          float nativeLight=dot(diffuseColor.rgb,vec3(.299,.587,.114));
          float hardware=smoothstep(.44,.83,nativeLight)*(1.-smoothstep(.78,.98,nativeLight));
          float garmentLight=clamp(.48+sqrt(nativeLight)*2.25,.53,1.37);
          float originalWeight=mix(.20+.19*hardware,.017,smoothstep(.135,.47,nativeLight));
          diffuseColor.rgb=mix(cloth*garmentLight,diffuseColor.rgb,originalWeight);
        `:'diffuseColor.rgb=cloth*folds;'}
      }`)
  }
}
