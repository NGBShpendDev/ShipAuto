import {Color as C} from '../../vendor/three.module.min.js'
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
  mat.bumpScale=.00048
  shade(mat,'skin',{
    eye,faceScale:height/(a.frame?1.71:1.81),cut:a.cut===20?17:a.cut>20?0:a.cut,scalpTint:new C(hairColors[a.hairColor]),
    maturity:(a.age??50)*.01,density:(a.beardDensity??50)*.01,beard:a.beard,hairTint:new C(hairColors[a.beardColor]),detail:a.detail,makeup:a.makeup,inkStyle:a.tattoo,
    elbow:rest.lowerarm_l,hand:rest.hand_l
  },`
    vec3 q=(bindPoint-vec3(0.,eye.y,eye.z))/faceScale;
    vec2 uv=q.xy;
    float n=fract(52.982*fract(dot(floor(vMapUv*3600.),vec2(.06711056,.00583715))));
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
      if(detail==1.)diffuseColor.rgb*=1.-.44*cheekMask*step(.91,n);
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
      diffuseColor.rgb*=.96+.08*n;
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
}
