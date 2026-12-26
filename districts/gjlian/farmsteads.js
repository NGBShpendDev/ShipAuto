// East valley shopfronts. Front is +Z, local origin at the centre of the footprint.
import {roof} from './buildings.js'
const {PI,floor,sin}=Math
const cream=0xe9dcc0,iron=0x374343,shadow=0x332a22,terra=0xa15032
const fronts=[
 // address, fascia, painted joinery, awning, roof
 ['MULLIRI  •  1958',0x6b3627,0x553c2a,false,0xc08d6c],
 ['PEMË  TË  FRESKËTA',0x375443,0x3b5c49,true,0xdaab88],
 ['POSTA   /   GJLIAN',0x243f5a,0x3e5557,true,0xe2b494],
 ['BUKË  E  NGROHTË',0x84382a,0x644a39,true,0xc09979],
 ['KAFE   URA',0x15514c,0x385c52,true,0xdba588],
 ['BILETA    •    INFORMATA',0x215354,0x2a4748,true,0xc28263],
 ['STACIONI  I  UJIT',0x294f69,0x566465,false,0xb59681]
]
export const plots=[
 [347,-64,-PI/2,19,11,2,0xecdbb7],[448,-154,0,18,11,1,0xf4bd8b],
 [442,23,0,16,10,2,0xffe5b3],[485,31,0,13,10,2,0xead3b9],
 [442,69,PI,18,10,1,0xe7c7a5],[398,141,PI,18,11,1,0xedcc9a],
 [574,141,PI,15,10,1,0xc2d3c8]
]
function sash(g,X,Y,D,wood,door,shutter,wide){
 const {box,panel}=g
 const h=door?2.59:wide?2.12:1.69,w=wide?2.6:door?1.58:1.65
 const low=Y-h/2,top=Y+h/2
 // Projecting lime reveal with an inset timber sash and a deep shadow under the lintel.
 panel(X,Y,D+.012,w+.42,h+.38,0x998b73,'stucco',null,[.65,.65,.93,.93])
 panel(X,Y,D+.024,w+.25,h+.23,shadow)
 panel(X,Y,D+.033,w,h,0x527181,'glass',null,[.78,.72,1.06,1.08])
 for(const s of [-1,1]){
  box(X+s*(w/2+.118),Y,D+.087,.157,h+.27,.165,cream,'stone')
  box(X+s*w/2,Y,D+.088,.085,h,.109,wood,'oak')
  if(shutter){
   const a=X+s*(w/2+.54)
   box(a,Y,D+.156,.65,h+.17,.107,wood,'oak')
   for(let j=0;j<10;j++)panel(a,low+.125+j*.16,D+.214,.51,.137,wood,'oak',null,[.45,.5,1.3,1.27])
   for(const k of [-1,1])box(a,Y+k*.68,D+.225,.47,.042,.035,iron)
  }
 }
 for(const v of [top,top-.39,low])box(X,v,D+.085,w,.076,.1,wood,'oak')
 box(X,top+.13,D+.096,w+.46,.16,.24,cream,'stone')
 for(const k of wide?[-.43,.43]:[0])box(X+k,Y,D+.091,.055,h,.074,wood,'oak')
 if(!door){
  box(X,low-.09,D+.167,w+.5,.117,.446,0xb3ad9e,'stone')
  panel(X,low-.194,D+.014,w+.39,.093,0x987b63,'stucco',null,[1,1,.47,.47])
 }else{
  box(X,.36,D+.083,w,.67,.105,wood,'oak')
  for(const s of [-1,1]){
   panel(X+s*.39,.37,D+.144,.58,.47,wood,'oak',null,[.56,.56,1.05,1.08])
   box(X+s*.113,1.15,D+.171,.035,.44,.073,0xb1904d,'steel')
  }
  box(X,.046,D+.269,w+.39,.11,.51,0xc4b59b,'stone')
 }
}
function canopy(g,x,d,width,pigment){
 const {box,face,beam}=g
 const n=Math.round(width/.3)
 for(let j=0;j<n;j++){
  const a=x+width*(j/n-.5),b=a+width/n,c=j%2?pigment:0xe2d4b5
  // Slight sag between the roller and the weighted front rail.
  const top=(u,t)=>[u,3.31-.53*t-.072*sin(t*PI),d+.16+1.6*t]
  for(let q=0;q<4;q++){
   const t=q/4,l=t+.25
   face('canvas',c,[top(a,l),top(b,l),top(b,t),top(a,t)])
  }
  const hem=t=>[a+(b-a)*t,2.64-.071*sin(PI*t),d+1.763]
  for(let q=0;q<6;q++){
   const t=q/6,l=t+1/6,A=hem(t),B=hem(l)
   face('canvas',c,[A,B,[B[0],2.78,B[2]],[A[0],2.78,A[2]]],null,[.72,.75,.98,1])
  }
 }
 for(const k of [-1,1]){
  const a=x+k*(width/2-.12)
  box(a,2.18,d+.099,.099,.27,.18,iron,'steel')
  beam([a,2.14,d+.12],[a,2.78,d+1.73],.036,iron,'steel')
  beam([a,3.28,d+.12],[a,2.76,d+1.73],.038,iron,'steel')
 }
 box(x,2.76,d+1.75,width+.08,.065,.06,iron)
}
function balcony(g,x,d,w){
 const {box}=g
 box(x,3.82,d+.68,w,.21,1.47,0xcdbb98,'stone')
 for(const s of [-1,1]){
  box(x+s*(w/2-.15),3.62,d+.42,.21,.31,.78,cream)
  for(let j=0;j<=7;j++)box(x+s*(w/2-.05),4.41,d+.12+j*.18,.036,.99,.044,iron)
  box(x+s*(w/2-.05),4.94,d+.76,.08,.09,1.35,iron)
 }
 for(let a=-w/2+.08;a<w/2;a+=.15)box(x+a,4.41,d+1.37,.036,.99,.044,iron)
 for(const y of [4.04,4.75,4.94])box(x,y,d+1.37,w,.067,.086,iron)
 for(const s of [-1,1]){
  const a=x+s*w*.29
  box(a,4.13,d+1.48,1.12,.27,.29,terra,'stucco')
  box(a,4.274,d+1.48,1.17,.053,.346,0xc07856,'stucco')
  box(a,4.306,d+1.48,1.086,.023,.275,0x402a19)
  for(const k of [-1,1])box(a+k*.362,4.142,d+1.658,.037,.33,.033,iron,'steel')
 }
}
export function farmsteads(g,valley){
 const {box,at,panel,solid,drum,beam}=g
 plots.forEach(([x,z,angle,w,d,levels,paint],id)=>{
  const H=levels*3.3+.82,[name,accent,wood,shade,tile]=fronts[id]
  g.begin('Farmstead · '+name)
  at(x,0,z,angle,()=>{
   solid('Valley building',0,-.22,0,w+.69,H+2.55,d+.69)
   box(0,H/2-.09,0,w,H+.18,d,paint,'stucco')
   box(0,.306,0,w+.18,.92,d+.18,0xbdb19d,'stone')
   box(0,.785,0,w+.219,.088,d+.219,cream,'stone')
   for(let i=1;i<=levels;i++){
    const y=i===levels?H-.22:3.72
    box(0,y,0,w+.22,.205,d+.22,cream,'stucco')
    box(0,y+.108,0,w+.355,.067,d+.355,0xcac2ad,'stone')
   }
   roof(g,w,d,H,2.46,tile)
   // Overlapping clay ridge caps and the shadow gap beneath the flashing.
   const ridge=w+.94-(d+.94)*.76
   for(let j=0;j<ridge-.25;j+=.34){
    const k=j-ridge/2
    beam([k,H+2.48,0],[k+.318,H+2.48,0],.158,j%3?0xa75332:0xb8603a,'paint',9)
    beam([k+.306,H+2.48,0],[k+.35,H+2.48,0],.174,0x8e4029,'paint',9)
   }
   for(const s of [-1,1])drum(-(w+.94)*.28+s*.216,H+3.29,-.65,.151,.164,.42,terra,'brick')
   for(let wall=0;wall<4;wall++)at(0,0,0,wall*PI/2,()=>{
    const W=wall%2?d:w,D=(wall%2?w:d)/2
    const n=floor(W/3.45),bay=W/n
    panel(0,H-.57,D+.01,W,.598,paint,'stucco',null,[1,1,.28,.28])
    for(let k=0;k<n;k++){
     const X=bay*(k+.5-n/2)
     for(let row=0;row<levels;row++){
      const door=!wall&&!row&&k===floor(n/2)
      const display=!wall&&!row&&!door&&shade
      sash(g,X,door?1.36:display?1.87:2.02+3.3*row,D,wood,door,!display&&!door&&bay>3.38&&id!==6,display)
     }
    }
    // A single downspout per corner, pipe clips, gutter and exposed rafter tails.
    const a=W/2-.34
    box(0,H+.06,D+.51,W+.96,.16,.164,iron,'steel')
    for(let j=-W/2+.31;j<W/2;j+=.63)box(j,H-.158,D+.234,.092,.132,.513,0x654637,'oak')
    drum(a,.12,D+.205,.076,.076,H-.46,iron,'steel')
    beam([a,H-.34,D+.205],[a,H+.06,D+.51],.078,iron,'steel')
    for(let y=.5;y<H-.5;y+=1.76)drum(a,y,D+.205,.091,.091,.07,0x918778,'steel')
    if(!wall){
     // Gooseneck sign lamps, mounting brackets and a door intercom.
     for(const side of [-1,1]){
      const a=side*2.24
      box(a,3.81,D+.18,.104,.25,.086,iron,'steel')
      beam([a,3.82,D+.183],[a,3.84,D+.694],.026,iron,'steel')
      drum(a,3.7,D+.694,.131,.045,.137,iron,'steel')
      drum(a,3.684,D+.694,.105,.118,.02,0xffe8b9)
     }
     const bell=bay*(floor(n/2)+.5-n/2)-1.131
     box(bell,1.432,D+.085,.178,.356,.093,iron,'steel')
     panel(bell,1.43,D+.133,.145,.317,0xb6a182,'steel')
     for(let k=0;k<5;k++)panel(bell,1.548-k*.018,D+.135,.112,.006,0x211f1a)
     box(bell,1.346,D+.145,.101,.05,.035,cream)
     if(shade)for(const s of [-1,1])canopy(g,s*W*.245,D,W*.464,accent)
     if(levels===2&&id!==0)balcony(g,0,D,W*.49)
     box(0,3.43,D+.235,5.73,.61,.239,shadow,'oak')
     for(const s of [-1,1])box(0,3.43+s*.286,D+.364,5.73,.038,.048,0xbc994d,'steel')
    }else if(wall===1){
     box(-1.6,2.98,D+.26,1.19,.72,.5,0xc5c3b6,'steel')
     for(let j=0;j<10;j++)panel(-1.48,2.72+.055*j,D+.52,.79,.029,0x464b48)
     box(-2.34,1.5,D+.08,.05,3,.088,0xbcac95)
    }
   })
  })
  g.finish(valley).userData.plot=id
 })
}

// One atlas for the shop signs, with individual vertex tints in the masonry.
export function lettering(T,root){
 const c=document.createElement('canvas');c.width=1024;c.height=1024
 const ctx=c.getContext('2d'),pos=[],uv=[],ix=[]
 ctx.textAlign='center';ctx.font='bold 70px Georgia';ctx.textBaseline='middle'
 plots.forEach(([x,z,a,w,d],i)=>{
  const [title,color]=fronts[i],top=i*128
  ctx.fillStyle='#'+color.toString(16).padStart(6,'0');ctx.fillRect(0,top,1024,128)
  ctx.fillStyle='#fff0cd';ctx.fillText(title,512,top+65,930)
  const j=pos.length/3
  for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
   const f=d/2+.362
   pos.push(x+Math.sin(a)*f+Math.cos(a)*s*2.82,3.43+t*.26,z+Math.cos(a)*f-Math.sin(a)*s*2.82)
   uv.push(s<0?.004:.996,1-(top+(t<0?122:6))/1024)
  }
  ix.push(j,j+1,j+2,j,j+2,j+3)
 })
 const g=new T.BufferGeometry(),tex=new T.CanvasTexture(c)
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals()
 const signs=new T.Mesh(g,new T.MeshStandardMaterial({map:tex,roughness:.57}))
 signs.name='Enamel shop signs';signs.receiveShadow=true;root.add(signs)
}
