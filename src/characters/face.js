import {Color as C} from 'three'
import {hairColors} from './catalog.js'

export function shade(mat,id,uniforms,glsl){
  mat.customProgramCacheKey=()=>id
  mat.onBeforeCompile=shader=>{
    for(const [key,value] of Object.entries(uniforms))shader.uniforms[key]={value}
    shader.vertexShader='varying vec3 bindPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n bindPoint=position;')
    const fields=Object.entries(uniforms).map(([key,v])=>'uniform '+(typeof v==='number'?'float':'vec3')+' '+key+';').join('\n')
    shader.fragmentShader='varying vec3 bindPoint;\n'+fields+'\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+glsl)
  }
}

// Masks use the unposed surface so ink, hair and cosmetics follow every pose.
export function skin(mat,a,eye,rest,height){
  const tone=['#fff8ee','#fff1e4','#f6d5bb','#e0b399','#c48a6e','#ffefda','#e3c6b8','#beaa98'][a.skin]
  mat.color.set(tone).multiplyScalar(a.skin===0?1.23:1)
  mat.roughness=.59
  mat.bumpMap=mat.map
  mat.bumpScale=.00034
  shade(mat,'skin',{
    eye,faceScale:height/(a.frame?1.71:1.81),cut:a.cut===20?17:a.cut>20?0:a.cut,scalpTint:new C(hairColors[a.hairColor]),
    maturity:(a.age??50)*.01,density:(a.beardDensity??50)*.01,beard:a.beard,hairTint:new C(hairColors[a.beardColor]),detail:a.detail,makeup:a.makeup,inkStyle:a.tattoo,
    elbow:rest.lowerarm_l,hand:rest.hand_l
  },`
    vec3 q=(bindPoint-vec3(0.,eye.y,eye.z))/faceScale;
    vec2 uv=q.xy;
    // Hash in texture space so pores follow expressions, and fade subpixel
    // detail before it can sparkle at normal conversation distances.
    vec2 skinAtlasCell=floor(vMapUv*3370.);
    vec3 seed3=fract(skinAtlasCell.xyx*vec3(.1031,.1030,.0973));
    seed3+=dot(seed3,seed3.yzx+33.33);
    float n=fract((seed3.x+seed3.y)*seed3.z);
    float pores=1.-smoothstep(.55,3.2,length(fwidth(vMapUv))*3370.);
    if(cut>=17. && q.y>-.093){
      float temple=smoothstep(.04,.079,abs(q.x));
      float frontLine=.061+.008*temple-.012*smoothstep(.025,.05,abs(q.x));
      float rim=mix(frontLine,-.004,smoothstep(.019,.081,-q.z))-.073*smoothstep(.10,.17,-q.z);
      float edge=q.y-rim+.003*(n-.5);
      float fade=smoothstep(-.002,cut==17.?.060:.010,edge);
      float hair=fade*(cut==18.?.83:cut==17.?.91:.58);
      diffuseColor.rgb=mix(diffuseColor.rgb,scalpTint*(.56+1.14*n),hair*(.8+.2*n));
    }
    if(q.y>-.145 && q.z>-.086){
      float front=smoothstep(-.076,-.024,q.z);
      float ax=abs(q.x);
      vec2 cheek=vec2(ax,q.y);
      float smile=length((uv+vec2(0.,.068))*vec2(1.,2.95));
      float cheekMask=1.-smoothstep(.007,.030,length(cheek-vec2(.039,-.031)));
      vec2 socket=cheek-vec2(eye.x/faceScale,0.);
      float crease=1.-smoothstep(.0004,.0024,abs(socket.y+.011-12.*socket.x*socket.x));
      float orbit=1.-smoothstep(.007,.023,length(socket*vec2(.86,1.3)));
      diffuseColor.rgb*=1.-front*orbit*(.105+.32*maturity*crease);
      float flush=cheekMask*.095+.06*(1.-smoothstep(.002,.014,length(uv-vec2(0.,-.036))));
      diffuseColor.rgb*=vec3(1.,1.-flush,1.-flush*.7);
      if(detail==1.)diffuseColor.rgb*=1.-.23*cheekMask*step(.91,n)*pores;
      if(detail==2.)diffuseColor.rgb*=.28+.72*smoothstep(.001,.0022,length(uv-vec2(-.037,-.056)));
      if(detail==3.)diffuseColor.rgb+=vec3(.075,.023,.013)*(1.-smoothstep(.001,.002,abs(q.x+.04+q.y*.24)))*(1.-smoothstep(.008,.018,abs(q.y-.016)));
      if(detail==4.)diffuseColor.rgb*=mix(vec3(1.),vec3(1.08,.65,.72),cheekMask);
      if(makeup==2.||makeup==3.){
        float lip=front*(1.-smoothstep(.017,.025,smile));
        diffuseColor.rgb*=mix(vec3(1.),makeup==2.?vec3(1.,.15,.22):vec3(.56,.16,.39),lip);
      }
      if(makeup==1.||makeup==4.){
        float liner=length((cheek-vec2(eye.x/faceScale,.003))*vec2(.57,1.));
        diffuseColor.rgb*=1.-front*.62*(1.-smoothstep(.004,makeup==1.?.009:.016,liner));
      }
      if(beard>0.){
        float grain=fract(91.17*fract(dot(floor(vMapUv*vec2(4800.,2250.)),vec2(.0611,.0193))));
        float jaw=1.-smoothstep(-.081,-.059,q.y-ax*.52);
        float upper=(1.-smoothstep(.019,.032,ax))*(1.-smoothstep(.003,.0085,abs(q.y+.055+.31*ax)));
        float chin=(1.-smoothstep(.018,.031,ax))*(1.-smoothstep(-.084,-.072,q.y));
        float sides=smoothstep(.047,.065,ax)*smoothstep(-.077,-.057,q.z)*(1.-smoothstep(-.031,-.018,q.z));
        float strap=(1.-smoothstep(-.099,-.091,q.y-ax*.75));
        float soul=(1.-smoothstep(.005,.011,ax))*(1.-smoothstep(.004,.008,abs(q.y+.083)));
        float area=max(max(jaw,upper),sides);
        if(beard==1.||beard==8.)area=upper;
        if(beard==2.||beard==11.)area=max(upper,chin);
        if(beard==9.)area=max(strap,sides);
        if(beard==10.)area=max(upper,max(strap*(1.-smoothstep(.031,.046,ax)),soul));
        if(beard==12.)area=soul;
        if(beard==14.)area=sides;
        area*=smoothstep(.018,.026,smile)*smoothstep(-.13,-.11,q.y)*(1.-smoothstep(-.019,.002,q.y))*smoothstep(-.081,-.037,q.z);
        float opacity=beard==4.?.34:beard==13.?.58:beard>=5.&&beard<=8.?.48:.93;
        float rough=.42+.36*grain+.50*n;
        float strength=clamp(opacity*(.56+.82*density)+(.22*n+.18*grain-.17),0.,1.);
        diffuseColor.rgb=mix(diffuseColor.rgb,hairTint*rough,area*strength);
      }
      float nearSkin=1.-smoothstep(.00055,.003,length(fwidth(uv)));
      diffuseColor.rgb*=1.+.07*(n-.5)*nearSkin*pores;
      // A warm, thin ear and a soft shadow beneath the lower lip.
      float ear=smoothstep(.058,.074,ax)*(1.-smoothstep(.025,.053,abs(q.y+.019)));
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.17,.89,.79),ear);
      diffuseColor.rgb*=1.-.11*front*(1.-smoothstep(.001,.009,length(vec2(q.x*.48,q.y+.082))));

    }
    if(inkStyle>0.){
      vec3 axis=hand-elbow;
      float t=dot(bindPoint-elbow,axis)/dot(axis,axis);
      if(t>0. && t<1. && distance(bindPoint,elbow+t*axis)<.096){
        float pattern=inkStyle==1.?t: t+.125*abs(bindPoint.z-elbow.z)*20.;
        float bands=step(abs(pattern-.45),.039)+step(abs(pattern-.53),.017);
        if(inkStyle==3.)bands=step(.19,t)*step(t,.86)*smoothstep(.1,.28,cos(t*53.)+sin(pattern*64.));
        diffuseColor.rgb*=1.-bands*vec3(.81,.75,.69);
      }
    }`)
  const paint=mat.onBeforeCompile
  mat.onBeforeCompile=shader=>{
    paint(shader)
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        float nose=(1.-smoothstep(.009,.034,abs(q.x)))*smoothstep(-.056,-.022,q.y)*smoothstep(-.02,.01,q.z);
        roughnessFactor=clamp(.61-.174*nose+.06*(n-.5)*pores,.36,.72);
        // expression shading`)
      .replace('#include <opaque_fragment>',`
        float scatter=pow(1.-min(1.,abs(dot(normal,normalize(vViewPosition)))),2.6);
        outgoingLight+=vec3(.34,.082,.044)*diffuseColor.rgb*scatter*min(1.,length(irradiance)*.38);
        #include <opaque_fragment>`)
  }
}

// Animate in bind space before skinning. The same deformation applies to the
// fitted surface, separate brow and lash cards, and attached beard fibers.
export function animateFace(rig,controls,a){
  const {model,rest,eye,height}=rig
  const unit=height/(a.frame?1.71:1.81)
  // Vertex 694 is the midline lip seam in the shared MakeHuman topology.
  const lip=(model.getObjectByName('skin').geometry.attributes.position.getY(694)-eye.y)/unit
  const uniforms={focusEye:eye,faceUnit:unit,lipY:lip,headOrigin:rest.head,
    eyeTurn:controls.gaze,expression:controls.mood,articulation:controls.speech}
  const fields=`uniform vec3 focusEye, headOrigin, eyeTurn, expression, articulation;
    uniform float faceUnit, lipY;`
  model.traverse(o=>{
    if(!o.isMesh||!(/^(skin|brow\d+|eye|fineLashes|longBeard|boxed|walrus|pointed|Facial hair)$/.test(o.name)))return
    const mat=o.material,compile=mat.onBeforeCompile,key=mat.customProgramCacheKey()
    const local=o.name==='Facial hair',eyes=o.name==='eye',skin=o.name==='skin'
    mat.customProgramCacheKey=()=>key+(eyes?'_gaze':local?'_fibers':'_expression')
    mat.onBeforeCompile=shader=>{
      compile.call(mat,shader)
      for(const [k,value] of Object.entries(uniforms))shader.uniforms[k]={value}
      const adjust=eyes?`
        vec3 pivot=vec3(sign(position.x)*focusEye.x,focusEye.y,focusEye.z+.002*faceUnit);
        vec3 radius=position-pivot;
        float yaw=eyeTurn.x-sign(position.x)*eyeTurn.z;
        // Small-angle rotation keeps the eye inside its fitted socket.
        vec3 omega=vec3(-eyeTurn.y,yaw,0.);
        vec3 travel=cross(omega,radius);
        transformed+=travel+.5*cross(omega,travel);
      `:`
        vec3 fp=(position${local?'+headOrigin':''}-vec3(0.,focusEye.y,focusEye.z))/faceUnit;
        if(fp.y>-.17 && fp.y<.072 && fp.z>-.063){
          float ax=abs(fp.x), side=sign(fp.x), front=smoothstep(-.063,-.008,fp.z);
          float mouth=fp.y-lipY;
          float corner=1.-smoothstep(.004,.027,length(vec2(ax-.021,mouth*1.14)));
          float lips=1.-smoothstep(.006,.025,length(vec2(ax*.79,mouth*1.47)));
          float jaw=(1.-smoothstep(-.005,.003,mouth))*(1.-smoothstep(.029,.075,ax));
          float cheek=1.-smoothstep(.004,.034,length(vec2(ax-.039,fp.y+.032)));
          float socket=ax-focusEye.x/faceUnit;
          float brow=(1.-smoothstep(.008,.025,abs(fp.y-.021)))*(1.-smoothstep(.012,.034,abs(socket)));
          float lid=(1.-smoothstep(.003,.014,abs(fp.y)))*(1.-smoothstep(.006,.019,abs(socket)));
          vec3 delta;
          delta.x=side*(.0039*corner*expression.x-.0024*lips*articulation.y*smoothstep(.0,.01,ax));
          delta.y=.0058*corner*expression.x+.0038*cheek*expression.y
             +.0049*brow*expression.z*(1.+.17*side)-.0076*jaw*articulation.x
             +lid*(.005*eyeTurn.y-.0015*articulation.z*sign(fp.y+.002));
          delta.z=.0029*cheek*expression.y-.0016*corner*expression.x
             +.0038*lips*articulation.y-.0018*jaw*articulation.x;
          transformed+=delta*front*faceUnit;
        }`
      shader.vertexShader=fields+'\n'+shader.vertexShader.replace('#include <morphtarget_vertex>','#include <morphtarget_vertex>\n'+adjust)
      if(skin||eyes)shader.fragmentShader=fields+'\n'+shader.fragmentShader
      if(skin){
        shader.fragmentShader=shader.fragmentShader.replace('// expression shading',`
          if(q.y>-.14 && q.z>-.03){
            float ax=abs(q.x);
            float moist=1.-smoothstep(.014,.023,length(vec2(q.x,(q.y-lipY)*2.9)));
            float ridge=1.-smoothstep(.003,.026,length(vec2(q.x,q.y+.028)));
            roughnessFactor=clamp(roughnessFactor-.025*ridge-.165*moist,.33,.72);
            float crease=abs(ax-.016+.51*(q.y+.044));
            float fold=(1.-smoothstep(.0003,.0027,crease))*(1.-smoothstep(.008,.019,abs(q.y+.056)));
            float join=(1.-smoothstep(.0003,.0017,abs(q.y-lipY+3.1*ax*ax)))*moist;
            diffuseColor.rgb*=1.-fold*(.045+.105*expression.y+.05*maturity)-join*(.13+.44*articulation.x);
          }`).replace('#include <opaque_fragment>',`
          if(q.y>-.134 && q.z>-.072){
            float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);
            outgoingLight+=vec3(.115,.042,.024)*rim*sqrt(max(diffuseColor.rgb,vec3(0.)));
          }
          #include <opaque_fragment>`)
      }
      if(eyes)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        // The photographed atlas has a 0.033 UV pupil and 0.113 UV iris.
        // Dilate in shade while preserving the outer limbus and white.
        float illumination=dot(irradiance,vec3(.2126,.7152,.0722));
        float shadeAmount=1.-smoothstep(.28,2.6,illumination);
        if(radius<.114){
          float dilation=shadeAmount*.47*(1.-smoothstep(.026,.114,radius));
          vec2 irisUV=center+(vMapUv-center)*(1.-dilation);
          vec3 pigment=texture2D(map,irisUV).rgb;
          vec3 source=texture2D(map,vMapUv).rgb;
          outgoingLight+= (pigment-source)*min(.87,illumination*.28)*lid;
          outgoingLight*=.16+.84*smoothstep(.027,.036,radius*(1.-dilation));
        }
        vec3 reflection=reflect(-normalize(vViewPosition),normal);
        float sky=smoothstep(.88,.995,dot(reflection,normalize(vec3(-.42,.54,1.))));
        float pin=smoothstep(.979,.999,dot(reflection,normalize(vec3(.34,.42,1.))));
        outgoingLight+=vec3(.88,.94,1.)*(.21*sky*sky+.45*pin)*lid*(1.-.72*shadeAmount);
        #include <opaque_fragment>`)
    }
  })
}
