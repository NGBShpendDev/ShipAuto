import {Color,InstancedMesh,Matrix4} from 'three'

const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
// The calendar runs from 05:45 to 20:30. Keep sunset, the automatic lights
// and a manual N jump on the same clock, even in campaign interiors.
export function sunPhase(minute){
 const arc=Math.PI*Math.max(0,Math.min(1,(minute-345)/885))
 const elevation=Math.sin(arc)
 return {arc,elevation,gold:1-smooth((elevation-.06)/.56),twilight:1-smooth(elevation/.245)}
}
const noon=new Color(0xfff1d9),sunset=new Color(0xffaf68),cloud=new Color(0xe6f2ff)
const lunar=new Color(0xb3cbff),sky=new Color(0xa7caff),blueHour=new Color(0x8aa5eb)
const ground=new Color(0xd6b395),stone=new Color(0x929eb0),nightGround=new Color(0x827e97)
const haze=new Color(0xb2c9de),lowSun=new Color(0xc1b6ba),rainHaze=new Color(0x98aebe),nightHaze=new Color(0x202b41)

export function illuminate(scene,sun,hemi,weather,phase){
 const {gold,twilight}=phase,wet=weather.rain.value,dark=weather.night.value
 const lamps=Math.max(dark,twilight*.88,gold*.44+wet*.2)
 weather.gold.value=gold
 weather.twilight.value=twilight
 weather.practicals.value=lamps
 sun.color.copy(noon).lerp(sunset,gold).lerp(cloud,wet).lerp(lunar,dark)
 sun.intensity=(5.65+.52*gold)*(1-.89*wet)*(1-.8*twilight)*(1-dark)+1.12*dark*(1-.6*wet)
 hemi.color.copy(sky).lerp(blueHour,Math.max(gold*.58,dark)).lerp(cloud,wet*.57)
 hemi.groundColor.copy(ground).lerp(stone,wet*.8).lerp(nightGround,dark)
 hemi.intensity=(.96+.53*wet)*(1-.24*twilight)*(1-dark)+.86*dark
 scene.environmentIntensity=(.47+.17*wet)*(1-.34*twilight)*(1-dark)+.27*dark
 scene.fog.color.copy(haze).lerp(lowSun,gold*.68).lerp(rainHaze,wet).lerp(nightHaze,Math.max(twilight*.54,dark))
 scene.fog.density=.0066+.0015*gold+.0105*wet+.002*dark
 return lamps
}

// Sky, sun and cloud colour are linear until the same HDR pass as the street.
export const skyShader=`
 varying vec3 v;
 uniform sampler2D cloud,alps;
 uniform vec3 hazeColor;
 uniform float rain,flash,night,drift,gold,twilight;
 uniform vec3 sunDir;
 void main(){
  vec3 d=normalize(v);
  vec2 uv=vec2(.5+atan(d.z,d.x)/6.283185,.5+asin(clamp(d.y,-1.,1.))/3.14159);
  // Two turns of the panorama at an equal scale in both axes. The ridges
  // stand 14 degrees high, with a texel or more of detail per screen pixel.
  float ridge=.5+(uv.y-.5)*2.;
  vec3 a=texture2D(alps,vec2(uv.x*2.+.23,clamp(ridge,.503,.99))).rgb;
  vec3 b=texture2D(cloud,vec2(uv.x+.32+drift,.5+abs(uv.y-.5))).rgb;
  float air=smoothstep(.175,.32,a.b-a.r*.48)*smoothstep(.502,.52,ridge);
  air=max(air,smoothstep(.655,.67,ridge));
  float facing=max(0.,dot(d,normalize(sunDir)));
  float horizon=exp(-max(d.y,0.)*4.6);
  vec3 high=mix(vec3(.098,.34,.78),vec3(.095,.16,.4),gold);
  vec3 low=mix(vec3(1.03,1.24,1.42),vec3(1.65,.76,.43),gold);
  vec3 dome=mix(high,low,horizon);
  float cloudCover=smoothstep(.12,.71,dot(b,vec3(.54,.39,.07))-.3*max(0.,b.b-b.r));
  vec3 vapour=mix(vec3(.88,1.04,1.2),vec3(1.8,.99,.62),gold*(.32+.68*facing));
  vec3 daylight=mix(dome*(.52+b*.68),b*vapour*1.55,cloudCover*.84);
  // The valley air collects at the foot of the slopes and thins toward the crest.
  float aerial=.2+.5*exp(-max(d.y,0.)*11.);
  vec3 mountains=mix(a*vec3(.57,.65,.76),mix(low*.5,hazeColor,.62),aerial);
  vec3 col=mix(mountains,daylight,air);
  vec3 sunlight=mix(vec3(1.,.86,.68),vec3(1.,.46,.14),gold);
  col+=sunlight*air*(1.35*pow(facing,11.)+3.4*pow(facing,165.)+18.*smoothstep(.99987,.99996,facing));
  vec3 storm=vec3(.12,.18,.27)+b*vec3(.32,.43,.51)+horizon*.14;
  col=mix(col,mix(mountains*.69,storm,air),rain);
  col=mix(col,col*vec3(.39,.29,.38)+horizon*vec3(.16,.053,.046),twilight);
  vec2 cell=uv*vec2(741.,395.);
  float seed=fract(sin(dot(floor(cell),vec2(19.33,78.21)))*43210.5);
  float stars=smoothstep(.993,1.,seed)*(1.-smoothstep(0.,.28,length(fract(cell)-.5)))*smoothstep(.15,.52,d.y);
  float moon=max(0.,dot(d,normalize(vec3(-.53,.47,.78))));
  vec3 skyNight=vec3(.005,.011,.037)+horizon*vec3(.053,.056,.088)+b*vec3(.024,.027,.049);
  skyNight+=vec3(.53,.68,.92)*(stars+pow(moon,150.)*.23+smoothstep(.99977,.99987,moon)*2.)*(1.-rain);
  vec3 moonlit=dot(a,vec3(.25,.6,.15))*vec3(.07,.1,.17);
  skyNight=mix(mix(moonlit,hazeColor,aerial*.9),skyNight,air);
  col=mix(col,skyNight,night);
  // Sheet lightning fills the cloud base and leaves the ridges in silhouette.
  col+=flash*air*vec3(.6,.72,1.)*(.25+horizon*.7+1.5*b*b);
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // Do not stretch the last scanline of the panorama beneath the horizon.
  float valley=smoothstep(165.,270.,cameraPosition.x);
  float hazeEdge=mix(.05,.13,valley)+.12*rain;
  gl_FragColor.rgb=mix(linearToOutputTexel(vec4(hazeColor,1.)).rgb,gl_FragColor.rgb,smoothstep(-.056,hazeEdge,d.y));
 }`

// The top plate is 53.7 cm above the centre of the opal diffuser.
export const lanterns=[[-4,2.46,-10],[24,2.46,-10.6],[-12,2.46,0],
 ...[-3.87,-2.29,0,2.29,3.87].map(x=>[x-4,2.49,-5.05])]
export function hangLanterns(scene,model,wind){
 const anchors=wind?.line(lanterns.map(([x,y,z],i)=>[x,y+.537,z,.52+.012*i,i<3?.009:.092]))
 let glass
 model.updateMatrixWorld(true)
 model.traverse(o=>{
  if(!o.isMesh)return
  const group=new InstancedMesh(o.geometry,o.material,lanterns.length)
  group.name='Courtyard · '+o.material.name
  for(const [i,p] of lanterns.entries())group.setMatrixAt(i,new Matrix4().makeTranslation(...p).multiply(o.matrixWorld))
  wind?.bind(group,anchors)
  if(o.material.name==='Milk glass')glass=o.material
  else group.receiveShadow=true
  scene.add(group)
 })
 return lamps=>{glass.emissiveIntensity=1.24+lamps*4.8}
}
