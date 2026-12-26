import {leafLight} from '../surfaces.js'
import * as T from 'three'
import {buildings,ground} from '../layout.js'

// A moving gust passes from tree to tree, with a second, shorter wavelength
// for the outer leaves. Use identical deformation for the shadow caster.
export function lindens(tree,uniforms){
 const m=tree.material
 m.side=T.DoubleSide
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:m.map,alphaTest:m.alphaTest,side:T.DoubleSide})
 tree.customDepthMaterial=depth
 function bind(shader){
  Object.assign(shader.uniforms,uniforms)
  shader.vertexShader='varying vec3 canopyTint; uniform float streetTime,streetWet;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float phase=dot(instanceMatrix[3].xz,vec2(-.32,.18));
   float t=streetTime;
   float gust=.7+.43*sin(t*1.24+phase)+streetWet*.76;
   float tip=smoothstep(2.1,6.45,position.y);
   float edge=smoothstep(.45,2.16,length(position.xz));
   float sunlit=clamp(.09+.66*tip+.39*edge+.09*sin(phase+position.x*5.2+position.z*2.),.0,1.);
   canopyTint=mix(vec3(.49,.64,.61),vec3(1.21,1.15,.89),sunlit);
   canopyTint.r+=.12*cos(phase*6.);
   float ripple=position.x*3.9+position.y*.84+phase;
   transformed.x+=tip*gust*(.103+.067*sin(t*2.1+phase+position.y*.83));
   transformed.z+=gust*(.045*tip*cos(ripple*.72+t*1.8)+.018*sin(ripple+8.4*t));
   transformed.y+=.027*gust*cos(ripple+7.6*t)*tip;
  `)
  if(shader.fragmentShader.includes('#include <normal_fragment_begin>')){
   leafLight(shader)
   shader.fragmentShader='varying vec3 canopyTint;\n'+shader.fragmentShader.replace('#include <color_fragment>',
     '#include <color_fragment>\n diffuseColor.rgb*=canopyTint;')
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
    #include <normal_fragment_begin>
    normal=normalize(normal*.77+mat3(viewMatrix)*vec3(.02,.54,.01));
   `)
  }
 }
 for(const mat of [depth,m]){mat.onBeforeCompile=bind;mat.customProgramCacheKey=()=>'linden-breeze-2'}
 tree.boundingSphere=null
}

// Preserve tree positions, scale, and collisions. The detailed market grove
// has its own animation. Only replace the old faceted outer square trees.
export function squareTrees(root,wood){
 const sites=[],matrix=new T.Matrix4()
 for(const group of root.children){
  if(!group.name.startsWith('Square trees '))continue
  const old=group.children.find(o=>o.isInstancedMesh)
  if(!old)continue
  for(let i=0;i<old.count;i++){
   old.getMatrixAt(i,matrix)
   const narrow=group.name.endsWith('2')
   matrix.scale(new T.Vector3(narrow?.96:1.53,narrow?1.96:1.66,narrow?.87:1.5))
   sites.push(matrix.clone())
  }
  group.visible=false
 }
 if(!sites.length)return
 for(const [g,m] of [[wood.stem,wood.bark],[wood.limbs,wood.bark],[wood.lightCrown,wood.leaves]]){
  const trees=new T.InstancedMesh(g,m,sites.length)
  trees.name='Avenue · '+(m===wood.leaves?'Leaves':'Branches')
  trees.castShadow=trees.receiveShadow=true
  sites.forEach((matrix,i)=>{
   trees.setMatrixAt(i,matrix)
   if(m===wood.leaves)trees.setColorAt(i,new T.Color().setRGB(.98+.23*Math.cos(i),1.23,.75))
  })
  root.add(trees)
 }
}

// Kitchen flues follow the roof layout in blender/village.py. Vapour starts
// vertically, then cools and bends downwind as the plume disperses.
export function chimneys(root,uniforms,noise){
 const data=[]
 for(const [name,x,z,turn] of buildings){
  if(name==='Garazhi')continue
  const y=ground(x,z)+(name==='Kulla'?6.15:name==='Dyqan'?4.25:6.4)+3.31
  const offset=(name==='Kulla'?10:name==='Dyqan'?9:11)*.24
  const a=turn*Math.PI/2
  for(let i=0;i<17;i++){
   data.push(x+offset*Math.cos(a)-.8*Math.sin(a),y,z-.8*Math.cos(a)-offset*Math.sin(a),i/17)
  }
 }
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
 geo.setAttribute('flue',new T.InstancedBufferAttribute(new Float32Array(data),4))
 geo.instanceCount=data.length/4
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{...uniforms,ash:{value:noise}},
  vertexShader:`
   uniform float streetTime,streetWet;
   attribute vec4 flue;
   varying vec2 q;varying float fade,seed;
   void main(){
    float age=fract(flue.w+streetTime*.18);
    float shift=streetTime*.82+flue.z*.36;
    float rise=age*(8.-3.9*age);
    float run=age*age*(4.+2.67*streetWet);
    vec3 pos=flue.xyz+vec3(run+age*.58*sin(shift+age*6.),rise,age*.67*cos(shift+age*4.)-run*.36);
    vec4 eye=viewMatrix*vec4(pos,1.);
    eye.xy+=position.xy*(.51+4.6*age);
    q=position.xy;
    seed=flue.w+flue.x;
    fade=(1.-age)*(1.-smoothstep(32.,84.,-eye.z))*smoothstep(0.,.05,age);
    gl_Position=projectionMatrix*eye;
   }`,
  fragmentShader:`
   uniform sampler2D ash;
   uniform float streetTime,streetDark;
   varying vec2 q;varying float fade,seed;
   void main(){
    float n=texture2D(ash,q*.57+vec2(seed,-streetTime*.063)).r;
    float a=fade*(.043+.35*n)*(1.-smoothstep(.0,.5,length(q)));
    gl_FragColor=vec4(mix(vec3(.67,.64,.6),vec3(.083,.105,.14),streetDark),a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 const vapour=new T.Mesh(geo,mat)
 vapour.name='Wood stove vapour';vapour.frustumCulled=false;root.add(vapour)
}
