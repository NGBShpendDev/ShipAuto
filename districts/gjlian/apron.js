import * as T from './vendor/three.module.min.js'
const {sin,cos,PI}=Math
const S=T.MathUtils.smoothstep

// Interpolate the fitted shirt surface and bone weights directly, including
// clavicle motion at the two shoulder straps. Bucket triangles in 2 cm cells.
function fit(shirt){
  const {attributes:a,index}=shirt.geometry,p=a.position,bins=new Map()
  const cell=x=>Math.floor(50*x)
  for(let k=0;k<index.count;k+=3){
    const [i,j,l]=index.array.subarray(k,k+3)
    const x=p.getX(i),y=p.getY(i),u=p.getX(j),v=p.getY(j),s=p.getX(l),t=p.getY(l)
    if(Math.max(p.getZ(i),p.getZ(j),p.getZ(l))<.015||Math.abs(x)>.235)continue
    const d=(v-t)*(x-s)+(s-u)*(y-t)
    if(Math.abs(d)<1e-10)continue
    const f={i,j,l,x,y,u,v,s,t,d}
    for(let b=cell(Math.min(x,u,s));b<=cell(Math.max(x,u,s));b++)
      for(let c=cell(Math.min(y,v,t));c<=cell(Math.max(y,v,t));c++){
        const id=b+128*c
        if(!bins.has(id))bins.set(id,[])
        bins.get(id).push(f)
      }
  }
  const pelvis=shirt.skeleton.bones.findIndex(b=>b.name==='pelvis')
  return function sample(X,Y){
    const yy=Math.max(1.049,Y)
    let z=.015,verts
    for(const {i,j,l,x,y,u,v,s,t,d} of bins.get(cell(X)+128*cell(yy))??[]){
      const b=((v-t)*(X-s)+(s-u)*(yy-t))/d,c=((t-y)*(X-s)+(x-s)*(yy-t))/d,e=1-b-c
      if(Math.min(b,c,e)<-.00001)continue
      const depth=p.getZ(i)*b+p.getZ(j)*c+p.getZ(l)*e
      if(depth>z){z=depth;verts=[[i,b],[j,c],[l,e]]}
    }
    // Past the front-facing surface the strap rolls over the shoulder.
    // Keep its top attached to the last covered shoulder triangle.
    if(!verts&&Y>1.56){
      const edge=sample(X,1.56)
      return {...edge,z:edge.z-.95*(Y-1.56)}
    }
    const weights=new Map()
    const hold=S(Y,.935,1.071)
    if(verts)for(const [vertex,b] of verts)for(let n=0;n<4;n++){
      const id=a.skinIndex.getComponent(vertex,n)
      weights.set(id,(weights.get(id)??0)+hold*b*a.skinWeight.getComponent(vertex,n))
    }
    if(!verts||hold<1)weights.set(pelvis,(weights.get(pelvis)??0)+(verts?1-hold:1))
    const blend=Array.from(weights).sort((x,y)=>y[1]-x[1]).slice(0,4)
    const sum=blend.reduce((a,b)=>a+b[1],0)
    return {z,blend,sum}
  }
}

export function apron(shirt){
  const sample=fit(shirt),position=[],color=[],ids=[],weight=[],index=[],uv=[]
  const canvas=new T.Color(0x384b52),leather=new T.Color(0x95502d),brass=new T.Color(0xd29a58)
  const binding=new T.Color(0x596764),thread=new T.Color(0xe7c9a0)
  function patch(nx,ny,tint,shape){
    const start=position.length/3
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const u=i/nx,v=j/ny
      const [x,y,offset,gain=1]=shape(u,v)
      const {z,blend,sum}=sample(x,y)
      const drape=(1-S(y,.89,1.09))*.042
      const wrinkle=(1-S(y,1.22,1.44))*(.0037*sin(x*78+y*8)+.0026*sin(47*y+42*x))
      position.push(x,y,z+offset+drape+wrinkle)
      color.push(tint.r*gain,tint.g*gain,tint.b*gain)
      uv.push(x,y)
      for(let h=0;h<4;h++){
        ids.push(blend[h]?.[0]??0)
        weight.push((blend[h]?.[1]??0)/sum)
      }
      const a=start+j*(nx+1)+i
      if(i&&j)index.push(a-nx-2,a-nx-1,a,a-nx-2,a,a-1)
    }
  }
  // Waxed linen bib, folded binding, front pocket and leather straps.
  const width=y=>.121+.044*(1-S(y,1.12,1.437))
  patch(37,64,canvas,(u,v)=>{
    const y=.87+v*.582,x=(2*u-1)*width(y)
    return [x,y-.007*(1-(2*u-1)**2),.018,.83+.15*cos(6*u+5*v)+.09*cos(28*u-7*v)]
  })
  patch(34,2,binding,(u,v)=>[(2*u-1)*.121,1.441+.012*v-.007*(1-(2*u-1)**2),.021])
  patch(18,12,binding,(u,v)=>[(2*u-1)*.081,1.244+.102*v,.024+.006*v])
  patch(18,2,canvas,(u,v)=>[(2*u-1)*.081,1.335+.012*v,.032])
  for(const sign of [-1,1]){
    patch(2,42,binding,(u,v)=>{
      const y=.87+v*.582
      return [sign*(width(y)-u*.006),y,.021]
    })
    const strap=(u,v)=>[sign*(.094+.022*v+.027*(u-.5)),1.405+.197*v,.027+.002*sin(u*PI)-.026*S(v,.935,1)]
    patch(6,41,leather,(u,v)=>[...strap(u,v),.67+.4*sin(PI*u)])
    for(const edge of [.11,.85])for(let j=0;j<26;j++)
      patch(1,1,thread,(u,v)=>{
        const [x,y,z]=strap(edge+.046*u,.017+.035*j+.019*v)
        return [x,y,z+.001]
      })
    for(const y of [1.418,1.443]){
      patch(14,4,brass,(u,v)=>{
        const t=u*2*PI,r=.0056*v
        return [sign*(.094+.11*(y-1.405))+r*cos(t),y-r*sin(t),.030+.0028*(1-v*v),1-.45*v]
      })
    }
  }
  const g=new T.BufferGeometry()
  g.setIndex(index)
  for(const [name,array,size] of [['position',position,3],['color',color,3],['uv',uv,2],['skinWeight',weight,4]])
    g.setAttribute(name,new T.Float32BufferAttribute(array,size))
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4))
  g.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.76,vertexColors:true})
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 weave;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n weave=uv;')
    shader.fragmentShader='varying vec2 weave;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float stitch=sin(weave.x*3000.)*sin(weave.y*3450.);
      float fade=1.-smoothstep(.0004,.0025,length(fwidth(weave)));
      float wear=fract(52.982*fract(dot(floor(weave*800.),vec2(.06711056,.00583715))));
      diffuseColor.rgb*=1.+.21*fade*stitch+.22*(wear-.5);
      roughnessFactor-=.39*smoothstep(.14,.43,diffuseColor.r);
    `)
  }
  const bib=new T.SkinnedMesh(g,mat)
  bib.name='Waxed market apron'
  bib.bind(shirt.skeleton,shirt.bindMatrix)
  bib.castShadow=bib.receiveShadow=true
  shirt.parent.add(bib)
}
