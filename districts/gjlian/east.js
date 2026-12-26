// The campaign extends the original valley at the East farms gate. Keep
// the archived Blender tile and its four attachment points unchanged.
import {roads as original,plan as tile} from './roads.js'
import {terrain as western} from './valley.js'
import {roadside} from './roadside.js'
import {farmsteads,lettering} from './farmsteads.js'
const {hypot,abs,sin,cos,PI,min,max}=Math
export const river={left:516,right:536,crossings:[-132,48,118]}
export const plan={
  mapArea:tile.mapArea+176000,tile:{min:[-260,-200],max:[700,200]},
  city:{...tile.city,share:32000/496000},countrysideShare:352000/496000
}
export const landmarks=[
  ['The old mill',336,-64],['Orchard exchange',448,-144],
  ['North bridge',506,-122],['East relay',650,-52],
  ['Pump house',570,130],['Bus depot',416,127],['Post office',448,38]
]
export const eastRoads=[
  ['Valley road',12,[[260,48],[324,48],[416,48],[464,48],[526,48],[636,48]]],
  ['Mill loop',11,[[324,48],[324,-64],[332,-94],[356,-118],[392,-132],[464,-132],
    [526,-132],[582,-132],[614,-114],[636,-78],[636,-52],[636,48],[624,80],[600,104],
    [564,118],[526,118],[464,118],[416,118],[370,106],[340,80],[324,48]]],
  ['Post road',10,[[464,-132],[464,-42],[464,48],[464,118]]]
].map(([name,width,points])=>({name,width,points,lanes:2}))
export const roads=original.concat(eastRoads)
const roadEdges=eastRoads.flatMap(({points})=>points.slice(1).map(([a,b],j)=>{
  const [x,z]=points[j],u=a-x,v=b-z
  return {x,z,u,v,d:u*u+v*v}
}))
const smooth=v=>v<=0?0:v>=1?1:v*v*(3-2*v)
export function distance(x,z){
  let best=Infinity
  for(const e of roadEdges){
    const a=x-e.x,b=z-e.z,t=min(1,max(0,(a*e.u+b*e.v)/e.d))
    best=min(best,(a-t*e.u)**2+(b-t*e.v)**2)
  }
  return Math.sqrt(best)
}
export function terrain(x,z){
  if(x<=260)return western(x,z)
  const blend=smooth((x-260)/48)
  const ridge=smooth(max((abs(z)-155)/45,(x-658)/42))
  const lift=(4+2.9*cos(z*.056)+2.1*sin(x*.08+z*.04)+ridge*(24+7*cos(.09*x-z*.07)))
  let pad=1
  for(const [,a,b] of landmarks)pad=min(pad,smooth((max(abs(a-x),abs(b-z))-26)/18))
  const rolling=lift*pad*smooth((distance(x,z)-13)/42)*smooth((abs(x-526)-11)/15)
  return -.13+rolling*blend+(blend===1?0:(western(260,z)+.13)*(1-blend))
}

// Interpolate the same diagonal as the 4 m ground mesh. An analytic
// height alone can leave small plants suspended on the steeper slopes.
export function soilHeight(x,z){
 const a=floor4(x),b=floor4(z),u=(x-a)/4,v=(z-b)/4
 if(u+v<=1)return (1-u-v)*terrain(a,b)+u*terrain(a+4,b)+v*terrain(a,b+4)
 return (u+v-1)*terrain(a+4,b+4)+(1-u)*terrain(a,b+4)+(1-v)*terrain(a+4,b)
}
const floor4=v=>4*Math.floor(v/4)

function surface(g,valley){
  const {begin,finish,face,deck,box,solid,beam}=g
  begin('Eastern pasture and river')
  const grid=(x,z)=>[x,terrain(x,z),z]
  const field=[0xaccd79,0xcdd085,0xccce70,0xccc183,0x9fc06a]
  for(let x=260;x<700;x+=4)for(let z=-200;z<200;z+=4){
    if(x>=516&&x<536)continue
    const corners=[grid(x,z+4),grid(x+4,z+4),grid(x+4,z),grid(x,z)]
    const plot=Math.floor(x/52)+Math.floor((z+204)/36)*3
    const tint=x<296||abs(z)>156||x>652?0xabce86:field[plot%field.length]
    face('grass',tint,corners,corners.map(([a,,b])=>[a/6,-b/6]),corners.map(([a,,b])=>
      .91+.16*sin(a*.083+b*.105)+.11*cos(b*.31)+.12*sin(a*.27-b*.171)))
  }
  // Broken banks with submerged stone and paired reeds.
  deck(526,-1.02,0,20,400,0x76b8ae,'water')
  for(const s of [-1,1])for(let i=0;i<390;i++){
    const z=-199+i*1.02
    if(river.crossings.some(b=>abs(z-b)<7.3))continue
    const x=526+s*(8.91+.58*sin(z*.83)+.58*cos(z*.27))
    const r=.36+.24*sin(z*7.98)
    g.drum(x,-1.26,z,r+.45,r,r*1.27+.21,0x9c947d,'stone',6,z)
    g.drum(526+9.41*s,-1.26,z,.94,.52,.94+.22*cos(z*.53),0x817e65,'stone',6,z+.77)
  }
  for(const s of [-1,1]){
    box(526+s*9.7,-.66,0,.68,1.04,400,0x968874,'stone')
    for(let k=0;k<74;k++){
      const z=k*5.3-194
      if(river.crossings.some(b=>abs(b-z)<10))continue
      for(let i=0;i<5;i++){
        const x=526+9.2*s+g.rand()*.26
        beam([x,-1.12,z+i*.31],[x-.24*s,-.6+g.rand(),z+i*.31+.11],.048,0x909244)
      }
    }
  }
  // Water collisions leave a full bridge width at every crossing.
  let edge=-200
  for(const z of [...river.crossings,207]){
    solid('River',526,-2,(edge+z-7)/2,20,7,z-7-edge)
    if(z>200)break
    edge=z+7
    box(526,-.44,z,23,.78,14,0xb5ae9a,'stone')
    for(const s of [-1,1]){
      const k=z+s*6.65
      box(526,.1,k,23,.24,.45,0xcfc6af,'stone')
      for(const edge of [-1,1])box(526+edge*10.51,.32,k,.86,1.58,.77,0xbab5a7,'stone')
      solid('Parapet',526,0,k,23,1.25,.45)
      for(const h of [.55,1.13])box(526,h,k,23,.1,.1,0x2c605e,'steel')
      for(let x=515;x<=537;x+=2)box(x,.63,k,.09,1.12,.09,0x264a49,'steel')
    }
  }
  finish(valley)
  begin('Eastern hay meadows')
  // Lay the cut straw on the field rather than on a horizontal plane.
  for(const [x,z] of [[291,19],[286,8],[361,24],[388,22],[385,79],[415,75],[491,-24],[558,23],[572,29],[601,73],[557,-93],[605,-62]]){
    const y=terrain(x,z)-.17
    g.at(x,y,z,.65*sin(x),()=>{
      solid('Baled straw',0,-.05,0,1.71,1.6,1.66)
      const rim=(a,v,r=.83)=>[v,.83+r*cos(a),r*sin(a)]
      for(let i=0;i<22;i++){
        const a=i*PI/11,b=a+PI/11
        face('grass',0xf6c578,[rim(a,-.84),rim(b,-.84),rim(b,.84),rim(a,.84)])
        for(const s of [-1,1]){
          face('grass',0xeabb73,[rim(a*s,.84*s),rim(b*s,.84*s),[.84*s,.83,0]])
          beam(rim(a,.54*s,.838),rim(b,.54*s,.838),.013,0xb5a181,'paint',3)
        }
      }
    })
  }
  finish(valley)
}

function asphalt(g,valley){
  g.begin('East valley highways')
  for(const [index,{points,width}] of eastRoads.entries()){
    const r=width/2,h=.006*index
    let mileage=0
    const at=(i,s,y)=>{
      const p=points[i],a=points[i-1]??p,b=points[i+1]??p
      const u=b[0]-a[0],v=b[1]-a[1],m=s/hypot(u,v)
      return [p[0]-v*m,y,p[1]+u*m]
    }
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i],a=points[i-1],l=hypot(x-a[0],z-a[1])
      function strip(left,right,y,material,color,t=0,end=1){
        const mix=(s,f)=>at(i-1,s,y).map((v,k)=>v+f*(at(i,s,y)[k]-v))
        const w=(right-left)/5,d=l*(end-t)/5
        const u=mileage/5
        const uv=material==='road'?[[u,1.1],[u+d,1.1],[u+d,-1.1],[u,-1.1]]:[[0,0],[d,0],[d,w],[0,w]]
        g.face(material,color,[mix(right,t),mix(right,end),mix(left,end),mix(left,t)],uv)
      }
      strip(-r-1.1,r+1.1,h-.042,'dust',0xded1bb)
      strip(-r,r,h,'road',0xdad7d1)
      mileage+=l
    }
  }
  g.finish(valley)
}

function stop(g,x,z,angle){
  g.at(x,0,z,angle,()=>{
    g.deck(0,-.016,0,13,6.8,0xbdb9a9,'court')
    g.box(0,2.87,0,6.2,.26,2.83,0x226362,'steel')
    for(const s of [-1,1])g.box(2.84*s,1.42,-.9,.15,2.9,.15,0x374c50,'steel')
    g.box(0,1.3,-1.01,5.7,2.54,.16,0x2c4548,'steel')
    g.box(0,.43,-.38,5.5,.15,.69,0xbb8853,'oak')
    g.solid('Bus shelter',0,-.12,-.59,6,3,1.24)
    g.panel(1.86,1.66,-.92,1.22,1.32,0xf7e5bd)
    for(let i=0;i<8;i++)g.panel(1.86,2.1-i*.12,-.91,.98-i%3*.14,.035,0x273638)
  })
}

export function buildEast(g,valley,actors){
  roadside(g,valley,terrain)
  farmsteads(g,valley)
  surface(g,valley)
  asphalt(g,valley)
  const {box,solid,deck,drum,beam,begin,finish,at}=g
  const {tree}=actors
  begin('Mill, depot and orchard')
  coach(g)
  for(const z of [37,41]){
    box(308,1.51,z,.12,3.4,.12,0x626862,'steel')
    solid('Road sign',308,-.15,z,.13,3.8,.13)
  }
  box(308.05,3.22,39,.1,1.14,6.05,0x4e5e5b,'steel')
  // Flat aprons run into the shoulders. Stops sit on their open side.
  for(const [x,z,w,d] of [[337,-64,17,31],[448,-144,32,15],[448,35,27,19],[416,130,42,14],[570,130,29,17],[649,-52,17,34],[506,-122,16,11]])
    deck(x,-.023,z,w,d,0xd6c3a0,'dust')
  // Mill wheel on the southern end of the mill.
  at(345,3.21,-53.45,0,()=>{
    for(let i=0;i<24;i++){
      const a=i*PI/12,b=a+PI/12
      const rim=(q,z)=>[3.1*cos(q),3.1*sin(q),z]
      for(const s of [-.48,.48])beam(rim(a,s),rim(b,s),.11,0x6a4230,'oak')
      beam(rim(a,-.57),rim(a,.57),.16,0x996640,'oak')
      if(i%3===0)beam([0,0,0],rim(a,0),.13,0x835433,'oak')
    }
    solid('Mill wheel',0,-3.3,0,6.6,6.6,1.4)
  })
  for(const [x,z,angle] of [[416,133,PI],[449,33,0],[338,-78,-PI/2],[600,-136,0]])stop(g,x,z,angle)
  for(const x of [561,566]){
    drum(x,-.16,139,2.24,2.24,7.8,0xa3b8b1,'steel',24)
    drum(x,7.64,139,2.36,.37,1.2,0x355a5e,'steel',24)
    solid('Water tank',x,-.2,139,4.6,9,4.6)
    for(let y=1;y<8;y+=1.5)drum(x,y,139,2.31,2.31,.11,0x476465,'steel',24)
  }
  for(let j=0;j<6;j++){
    const x=394+j*7
    box(x,3.12,130,7,.28,4.3,0x2a6060,'steel')
    box(x,1.54,131,.22,3.2,.22,0xe8dfbd)
    solid('Platform post',x,-.15,131,.3,3.35,.3)
    deck(x,.012,125,.13,6,0xfff2c7)
  }
  for(const [x,z] of [[437,-143],[440,-143],[457,-146],[455,-146],[345,-86],[433,32]]){
    for(let i=0;i<3;i++)box(x,.29+i*.57,z,1.78,.54,1.16,0xd99e5f,'oak')
    solid('Crates',x,-.15,z,1.8,1.86,1.2)
  }
  finish(valley)
  begin('Relay mast')
  at(656,0,-52,0,()=>{
    solid('Radio mast',0,-.18,0,6.5,34,6.5)
    const point=(i,y)=>[(3-.075*y)*cos(i*PI/2+PI/4),y,(3-.075*y)*sin(i*PI/2+PI/4)]
    for(let j=0;j<10;j++)for(let i=0;i<4;i++){
      const y=j*3,col=j%2?0xeedfd6:0xa33925
      beam(point(i,y),point(i,y+3),.17,col,'steel')
      beam(point(i,y),point(i+1,y+3),.085,col,'steel')
      beam(point(i,y),point(i+1,y),.1,col,'steel')
    }
    drum(0,30,0,.18,.09,7,0x873522,'steel')
    for(const y of [23,27])box(0,y,0,6,.17,.27,0xe7ebe6,'steel')
  })
  finish(valley)
  // Cluster larger shade trees beside buildings, then plant pollarded rows.
  for(const [x,z] of [[432,33],[426,23],[454,30],[473,32],[496,34],[451,57],[432,59],[455,76],
    [421,135],[431,135],[381,126],[332,-47],[340,-90],[458,-144],[430,-146],[580,126],[554,130],[623,-47]]){
    tree(x,soilHeight(x,z)-.16,z,.94+.28*g.rand(),0,true)
  }
  for(const [x,z,u,v,n] of [[272,37,12,0,4],[280,60,11,0,4],[347,32,14,0,5],[344,65,12,0,7],
    [504,34,0,-13,12],[545,37,13,0,6],[548,64,13,0,6],[311,17,0,-12,9],[339,19,0,-13,5],
    [391,-117,14,0,4],[479,-116,15,0,3],[547,-120,12,0,3],[622,-76,0,14,8],[482,104,11,0,3]]){
    for(let i=0;i<n;i++){
      const a=x+i*u+g.rand()*2,b=z+i*v+g.rand()*2
      if(distance(a,b)>9)tree(a,soilHeight(a,b)-.18,b,.77+g.rand()*.55,i%3===0?2:1,true)
    }
  }
  // Reuse instanced grove geometry and keep trunks clear of every route.
  for(let i=0;i<8;i++)for(let j=0;j<5;j++){
    const x=379+i*6,z=-114+j*6
    tree(x,soilHeight(x,z)-.13,z,.68,1,true)
  }
  for(let j=0;j<372;j++){
    const x=273+g.rand()*420,z=g.rand()*390-195
    if(distance(x,z)<30||abs(x-526)<13||landmarks.some(([,a,b])=>hypot(x-a,z-b)<31))continue
    if(x<440&&x>367&&z< -80&&z> -120||x>585&&x<615&&z< -98&&z> -122)continue
    tree(x,soilHeight(x,z)-.23,z,.73+.68*g.rand(),j%3,true)
  }
}

// The depot's parked coach sits in its own loading bay, clear of the racing line.
function coach(g){
  const {box,panel,beam,solid}=g
  const cream=0xe9dfc7,blue=0x17605e,trim=0x17292d
  g.at(398,0,125,0,()=>{
    solid('Valley coach',0,0,0,11.4,3.32,2.55)
    box(0,1.03,0,11.28,1.13,2.44,blue,'steel')
    box(0,2.28,0,11.16,1.51,2.41,trim,'glass')
    box(0,3.08,0,11.29,.23,2.5,cream,'steel')
    box(-1.1,3.26,0,4,.22,1.7,0xa9b0a8,'steel')
    for(const s of [-1,1]){
      box(0,1.53,s*1.24,11.25,.11,.06,0xffba4b)
      box(0,.64,s*1.24,11.25,.14,.06,0x2f3c3f)
      for(let i=-4;i<=4;i++){
        box(i*1.21,2.22,1.21*s,.085,1.58,.08,cream)
        box(i*1.21,1.06,1.235*s,.024,.69,.034,trim)
      }
      for(const x of [-3.78,3.78]){
        const wheel=(r,a,b,c)=>beam([x,.55,s*a],[x,.55,s*b],r,c,'paint',24)
        wheel(.57,1.17,1.29,0x121921)
        wheel(.33,1.29,1.305,0xa9b0b3)
        wheel(.19,1.305,1.32,0x37444b)
        // Close the cylindrical tread and hub at the outboard end.
        for(const [r,z,c] of [[.57,1.291,0x121921],[.33,1.306,0xa9b0b3],[.19,1.321,0x37444b]]){
          for(let j=0;j<24;j++){
            const at=k=>[x+r*cos(k*PI/12),.55+s*r*sin(k*PI/12),s*z]
            g.face('paint',c,[[x,.55,s*z],at(j),at(j+1)])
          }
        }
      }
      box(5.64,1.01,s*.82,.12,.24,.43,0xffedbb)
      box(-5.64,1.08,s*.98,.09,.59,.2,0xad2e29)
      box(5.69,2.52,s*1.34,.18,.4,.19,trim)
      box(5.35,2.72,s*1.27,.74,.05,.06,trim)
    }
    for(const x of [1.34,2.05]){
      box(x,1.61,-1.28,.71,2.54,.12,trim)
      g.at(x,0,-1.351,PI,()=>panel(0,1.72,0,.58,2,0x39525a,'glass'))
    }
    box(0,2.46,-1.266,11.04,.06,.065,trim)
    box(0,2.46,1.266,11.04,.06,.065,trim)
  })
}

// The departure displays are redrawn only when the room's decision changes.
export function boards(T,root){
  if(typeof document==='undefined')return
  lettering(T,root)
  const labels=[
    [308,3.22,39,-PI/2,'MULLIRI  ←','URAT  ↑'],
    [338,2.45,-78,-PI/2,'MULLIRI','06'],
    [449,2.45,33,0,'POSTA','06'],
    [416,2.45,133,PI,'GJLIAN',''],
    [394.8,2.73,123.73,PI,'GJLIAN',''],
    [600,2.45,-136,0,'URA','06']
  ]
  const signs=labels.map(([x,y,z,yaw,title,code],i)=>{
    const canvas=document.createElement('canvas')
    canvas.width=768;canvas.height=144
    const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas)
    texture.colorSpace=T.SRGBColorSpace
    texture.anisotropy=4
    const w=i===4?3.04:i===0?6:5.72
    const mesh=new T.Mesh(new T.PlaneGeometry(w,w*144/768),new T.MeshBasicMaterial({map:texture}))
    mesh.position.set(x,y,z)
    mesh.rotation.y=yaw
    mesh.translateZ(i===0||i===4?.015:-.89)
    mesh.name='Bus line · '+title
    root.add(mesh)
    return departure=>{
      ctx.fillStyle=i===0?'#19538a':'#143f42'
      ctx.fillRect(0,0,768,144)
      ctx.strokeStyle='#eee6c9';ctx.lineWidth=5;ctx.strokeRect(7,7,754,130)
      ctx.fillStyle='#fff3cf';ctx.font='bold 72px Arial';ctx.textAlign='left'
      ctx.fillText(title,36,98,414)
      ctx.fillStyle='#ffd485';ctx.textAlign='right'
      ctx.fillText(code||departure,732,98,282)
      texture.needsUpdate=true
    }
  })
  let current
  root.departure=value=>{
    if(current===value)return
    for(const paint of signs)paint(value)
    current=value
  }
  root.departure('—')
}
