import {vergeDistance} from './roads.js'
import {roof} from './buildings.js'
const {sin,cos,abs,max,min,PI}=Math
const smooth=x=>{const t=max(0,min(1,x));return t*t*(3-2*t)}
const farms=[[-154,61],[145,-64],[-115,-123],[137,125]]
export const farmTracks=farms.map(([x,z])=>{
  let end=z,dir=Math.sign(z)
  while(vergeDistance(x,end)>.3){
    if(abs(end-z)>200)throw new Error('Farm access misses through road')
    end-=dir
  }
  return {width:6,points:[[x,z-10*dir],[x,end]]}
})
function onTrack(x,z,margin){
  return farmTracks.some(({points:[[a,b],[,c]]})=>abs(x-a)<=3+margin&&z>=min(b,c)-margin&&z<=max(b,c)+margin)
}
export function terrain(x,z){
  let edge=max(abs(x)-100,abs(z)-80)
  if(edge<=0)return -.13
  for(const [a,b] of farms){
    edge=min(edge,max(abs(x-a)-28,abs(z-b)-19))
  }
  for(const {points:[[a,b],[,c]]} of farmTracks)edge=min(edge,max(abs(x-a)-9,min(b,c)-z,z-max(b,c)))
  const hill=5.2+3.6*sin(x*.037+z*.021)+2.6*cos(z*.063-x*.015)
  const ridge=smooth(max((abs(x)-197)/72,(abs(z)-144)/62))
  return -.13+smooth(edge/35)*smooth((vergeDistance(x,z)-5)/33)*
    (hill+ridge*(16+8*sin(z*.045+x*.042)+4*cos(x*.096-z*.08)))
}
export function valleyScene(g,group,actors){
  const {at,box,beam,deck,face,solid,drum,panel,begin,finish,instance,rand,pick}=g
  const {tree,sign}=actors
  begin('Valley floor')
  // Four-metre grid. World-space UVs keep the ground continuous over the hills.
  const grid=[]
  for(let i=0;i<=130;i++){
    const x=i*4-260
    grid.push(Array.from({length:101},(_,j)=>[x,terrain(x,j*4-200),j*4-200]))
  }
  const crops=[0xf8e584,0x9dc764,0x96bb58,0xe7ae61,0xc1d368,0xffc867,0xb7c765]
  const plots=new Map()
  const plot=(x,z)=>Math.floor((x+262)/44)+31*Math.floor((z+202)/32)
  for(let i=0;i<130;i++)for(let j=0;j<100;j++){
    const x=i*4-258,z=j*4-198,q=plot(x,z)
    const pts=[grid[i][j+1],grid[i+1][j+1],grid[i+1][j],grid[i][j]]
    if(!plots.has(q))plots.set(q,pick(crops))
    const field=abs(x)<207&&abs(z)<156&&vergeDistance(x,z)>5&&(abs(x)>100||abs(z)>80)
    const bright=field?1.3:.93
    const tint=field?plots.get(q):0xabce86
    const shades=pts.map(([a,y,b])=>bright*(1-.19*sin(a*.039+b*.054)+.1*cos(a*.1-b*.051)))
    face('grass',tint,pts,pts.map(([a,y,b])=>[a/13,-b/13]),shades)
    // Following the same diagonal as the ground prevents crop rows floating.
    const yard=farms.some(([a,b])=>abs(x-a)<29&&abs(z-b)<21)
    if(field&&q%3!==1&&!yard&&!onTrack(x,z,2)){
      const [A,B,C,D]=pts
      for(let row=0;row<3;row++){
        const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t+(i===1?.085:0))
        const l=(row+.11)/3,r=(row+.42)/3
        const color=q%2?0x9a813e:0x677835
        face('paint',color,[lerp(A,B,l),lerp(A,B,r),lerp(A,C,r),lerp(A,C,l)])
        face('paint',color,[lerp(A,C,l),lerp(A,C,r),lerp(D,C,r),lerp(D,C,l)])
      }
    }
  }
  finish(group)
  begin('Smallholdings')
  for(const [i,[x,z]] of farms.entries())at(x,0,z,z>0?PI:0,()=>{
    deck(0,-.077,0,54,37,0xf5d99c,'dust')
    box(-6,2.47,-3,19,5.25,11,0xfcd4b1,'brick')
    solid('Barn',-6,0,-3,19,8,11)
    at(-6,0,-3,0,()=>roof(g,19,11,5.1,3.62))
    box(-6,2,2.64,6,4,.23,0xb78158,'oak')
    for(const s of [-1,1]){
      beam([-6+2.84*s,.11,2.8],[-6-2.84*s,3.92,2.8],.105,0xfff3d0)
      panel(-6+6.33*s,2.74,2.53,2.21,1.81,0x314449,'glass')
    }
    for(const m of [0,1]){
      const a=7+m*6.8
      drum(a,-.14,-5,3,3,11,0xa6b5bd,'steel',20)
      for(const t of [-1,1])box(a+t*.38,5.54,-1.87,.08,11.08,.1,0x545e60,'steel')
      for(let k=0;k<25;k++)box(a,.41+k*.43,-1.87,.83,.064,.08,0x49545a,'steel')
      solid('Grain silo',a,0,-5,6,12.95,6)
      for(let j=0;j<10;j++)drum(a,.8+j,-5,3.06,3.06,.106,0x647887,'steel',20)
      drum(a,10.86,-5,3.21,.42,2.12,0x597377,'steel',20)
    }
    for(let j=0;j<6;j++){
      const u=15+j%3*2.6,v=5+Math.floor(j/3)*3.8
      drum(u,-.14,v,1.24,1.24,1.89,0xffc659,'grass',12)
      for(const y of [.35,1.2])drum(u,y,v,1.254,1.254,.05,0xd1b472,'paint',12)
      solid('Hay bale',u,-.14,v,2.47,1.89,2.47)
    }
    for(const s of [-1,1]){
      for(let j=0;j<=12;j++)box(26*s,.73,-16+j*2.7,.17,1.72,.17,0x794931)
      solid('Fence',26*s,0,0,.18,1.64,32.6)
      for(const h of [.5,1.15])box(26*s,h,0,.14,.15,32.5,0xb5885d)
      for(let j=0;j<4;j++)tree(-22+j*4.8,-.14,s*13,.68,1,true)
    }
    instance(group,'Farm tractor',7,-.075,7,.6,1,()=>tractor(g))
    at(7,-.075,7,.6,()=>solid('Tractor',0,0,0,3.12,3.35,5.24))
    const reach=abs(z-farmTracks[i].points[1][1])
    deck(0,-.065,(10+reach)/2,6,reach-10,0xf2d4a1,'dust')
  })
  sign(-121,-10,PI/2,7)
  sign(-124,8,-PI/2,4)
  sign(6.9,-91,PI,16)
  sign(-6.8,-91,0,8)
  finish(group)
  for(let j=0;j<515;j++){
    const x=rand()*506-253,z=rand()*388-194
    if(abs(x)<104&&abs(z)<84||vergeDistance(x,z)<6)continue
    if(farms.some(([a,b])=>abs(x-a)<31&&abs(z-b)<22 )||onTrack(x,z,2))continue
    if(abs(x)<200&&abs(z)<150&&rand()<.64)continue
    const size=.67+rand()*.85
    tree(x,terrain(x,z)-.46,z,size,j%3,true)
  }
  for(let j=0;j<16;j++){
    const x=-180+j*4.5,z=26
    if(abs(x+154)>4)tree(x,terrain(x,z)-.36,z,.82,2,true)
  }
}

// Four farms share a single short-wheelbase tractor.
function tractor({box,panel,beam,drum,at,face}){
  const green=0x477044,rubber=0x292b27,cream=0xffc651
  box(0,.91,0,1.58,.64,4.52,green)
  box(0,1.52,1.12,1.56,.87,2.15,green)
  box(0,2.13,-.84,1.87,1.79,1.94,0x305063,'glass')
  box(0,3.06,-.84,2.2,.22,2.27,green)
  box(0,.69,2.33,1.64,.37,.34,rubber)
  drum(.64,1.92,1.07,.101,.098,1.13,rubber)
  panel(0,1.51,2.21,1.31,.67,rubber)
  for(let i=-4;i<=4;i++)panel(i*.133,1.51,2.22,.047,.59,0x778382)
  for(const side of [-1,1]){
    box(side*.59,1.88,2.22,.29,.2,.12,0xffebc2)
    box(side*1.17,2.08,-1.21,.79,.13,2.24,green)
    for(const t of [-1,1])box(side*.94,2.17,-.84+t*.97,.12,1.75,.13,rubber)
    for(const [r,z] of [[1,-1.22],[.65,1.62]]){
      const x=side*1.17
      beam([x-.36,r,z],[x+.36,r,z],r,rubber,'paint',16)
      for(const t of [-1,1])at(x+.36*t,r,z,t*Math.PI/2,()=>{
        const p=(i,d,h)=>[d*sin(i*PI/8),d*cos(i*PI/8),h]
        for(let i=0;i<16;i++){
          face('paint',rubber,[[0,0,0],p(i+1,r,0),p(i,r,0)])
          face('paint',cream,[[0,0,.015],p(i+1,r*.59,.015),p(i,r*.59,.015)])
          face('paint',green,[[0,0,.03],p(i+1,r*.31,.03),p(i,r*.31,.03)])
        }
      })
    }
  }
}
