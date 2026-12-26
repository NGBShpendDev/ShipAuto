// Centerlines use [x,z]. Right-hand traffic, north is -Z. The edge tangents
// are straight so connectors can be snapped without changes to the mesh.
export const plan={
  mapArea:320000,
  city:{min:[-100,-80],max:[100,80],share:.10},
  tile:{min:[-260,-200],max:[260,200]},countrysideShare:.55
}
const streets=[
  ['Prishtina road',12,[[-260,-48],[-239,-48],[-194,-43],[-147,-11],[-110,0],[-64,0],[0,0],[64,0],[108,0],[146,10],[180,42],[220,48],[260,48]]],
  ['Gumnshita road',10,[[-39,-200],[-39,-180],[-12,-133],[0,-93],[0,-52],[0,0],[0,52],[0,94],[23,144],[33,177],[33,200]]],
  ['Market street',8,[[-64,-52],[0,-52],[64,-52]]],
  ['Garden street',8,[[-64,52],[0,52],[64,52]]],
  ['West street',8,[[-64,-52],[-64,0],[-64,52]]],
  ['Workshop street',8,[[64,-52],[64,0],[64,52]]]
]
function smooth(anchors){
  const out=[anchors[0]]
  for(let i=0;i<anchors.length-1;i++){
    const a=anchors[i-1]||anchors[i],b=anchors[i],c=anchors[i+1],d=anchors[i+2]||c
    const N=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/4)
    for(let j=1;j<=N;j++){
      const t=j/N
      out.push(b.map((v,k)=>{
        const start=(v===a[k]||v===c[k])?0:(c[k]-a[k])/2
        const end=(c[k]===d[k]||v===c[k])?0:(d[k]-v)/2
        return +(v+(c[k]-v)*(3-2*t)*t*t+t*(1-t)*((1-t)*start-t*end)).toFixed(4)
      }))
    }
  }
  return out
}
export const roads=streets.map(([name,width,anchors])=>({name,width,lanes:2,points:smooth(anchors)}))
export function roadWidth(index,x,z){
  const taper=index===0?Math.min(1,Math.max(0,(-x-190)/42)):index===1?Math.min(1,Math.max(0,(-z-141)/36)):0
  return roads[index].width-taper*(index===0?2:3.46)
}
export const entries=[
  ['Prishtina',0,0,1,0],['Gumnshita',1,0,0,1],['East farms',0,-1,-1,0],['South fields',1,-1,0,-1]
].map(([name,i,end,dx,dz])=>{
  const {points,name:road}=roads[i], [x,z]=points.at(end),width=roadWidth(i,x,z)
  return {name,road,width,center:[x,0,z],inward:[dx,0,dz],spawn:[x+dx*7-dz*width/4,0,z+dz*7+dx*width/4]}
})
const segments=roads.flatMap(({width,points})=>points.slice(1).map(([x,z],i)=>{
  const [a,b]=points[i],u=x-a,v=z-b
  return {a,b,u,v,len:u*u+v*v,r:width/2}
}))
export function vergeDistance(x,z){
  let min=Infinity
  for(const {a,b,u,v,len,r} of segments){
    const t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/len))
    const dx=x-a-u*t,dz=z-b-v*t
    min=Math.min(min,Math.sqrt(dx*dx+dz*dz)-r)
  }
  return min
}
export function streetscape(g,group){
  const {begin,finish,face,deck}=g
  begin('Two-lane roads')
  for(const [index,{points,width}] of roads.entries()){
    let len=0
    const r=width/2
    function edge(i,s,h){
      const [x,z]=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)]
      const u=b[0]-a[0],v=b[1]-a[1],d=s*roadWidth(index,x,z)/width/Math.hypot(u,v)
      return [x-v*d,h,z+u*d]
    }
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i],a=points[i-1],d=Math.hypot(x-a[0],z-a[1])
      const cross=index===0||index===2||index===3?(x+a[0])/2:(z+a[1])/2
      const junction=Math.abs(cross)<7||Math.abs(Math.abs(cross)-(index===0||index===2||index===3?64:52))<5
      function strip(l,b,h,color,k='paint',f=0,e=1){
        const mix=(s,t)=>edge(i-1,s,h).map((v,j)=>v+(edge(i,s,h)[j]-v)*t)
        face(k,color,[mix(b,f),mix(b,e),mix(l,e),mix(l,f)],[[len/6,b/6],[(len+d)/6,b/6],[(len+d)/6,l/6],[len/6,l/6]])
      }
      if(index<2)strip(-r-1.05,r+1.05,-.043-index*.005,0xe7d1b4,'dust')
      strip(-r,r,-index*.002,0xe3e0dc,'road')
      if(!junction){
        strip(-.075,.075,.011,0xf6efda,'paint',.04,.58)
        if(index<2)for(const s of [-1,1])strip(s*(r-.35)-.07,s*(r-.35)+.07,.009,0xebe6d8)
      }
      len+=d
    }
  }
  for(const side of [-1,1])for(let i=-4;i<=4;i++){
    deck(side*8,.024,i*1.15,3,.55,0xf4ecda)
    deck(i*.99,.024,side*9,.48,3,0xf4ecda)
  }
  finish(group)
}
