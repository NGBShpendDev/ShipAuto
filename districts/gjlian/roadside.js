export const valleyWalks={
  // Walk on the aprons, clear of the traffic lanes, bus stops and mission anchors.
  Mira:[335,-70,1.6,[335,-57,-1.7]],Agim:[337,-56,-1.9],
  Arben:[435,35.8,.8,[445,35.8,-.6]],Arta:[446,36.4,-2.1],
  Hana:[437,59,-1,[449,59,-1.4]],Ilir:[429,126,-2.9,[418,126,-2]],
  Luan:[411,127,-1.6],Nora:[409.6,126.6,1.2],
  Besa:[442,-140,1.3,[454,-140,-1.9]],Dren:[455,-141,-.91],
  Genc:[565,129,2.4,[578,129,-1.2]],
}

// Small roadside structures and utility easements, measured from the road edges.
export function roadside(g,valley,terrain){
 const {beam,box,at,drum,solid,deck}=g
 const steel=0x637274
 g.begin('East valley · utility lines and crossings')
 for(const z of [48,-132,118]){
  for(const s of [-1,1])for(const k of [-1,1]){
   const a=526+s*12,b=526+s*26,y=z+k*6.53
   for(let x=a;x!==b;x+=s*2){
    box(x,.336,y,.125,.9,.14,steel,'steel')
    box(x,.69,y,.09,.096,.17,k===1?0xe99634:0xe8e3d3)
   }
   for(const h of [.49,.645])box((a+b)/2,h,y,14,.142,.15,0xb1b8ad,'steel')
   box(a,1.19,y,.24,2.49,.32,0xd9d6c3)
   for(let i=0;i<3;i++)box(a,1.26+.39*i,y,.254,.188,.33,0x383c39)
  }
 }
 // Sagged aerial cable pairs and ceramic insulators above the shoulders.
 for(const [x,z,stepX,stepZ,n] of [[273,58,35,0,6],[483,58,44,0,5],[314,-89,0,31,5],[475,-119,0,35,5],[382,-144,36,0,2],[397,99,38,0,4]]){
  for(let i=0;i<n;i++){
   const a=x+stepX*i,b=z+stepZ*i,h=terrain(a,b)
   if(a>514&&a<538)continue
   drum(a,h-.25,b,.171,.109,8.58-h,0x775a3e,'bark')
   solid('Utility pole',a,h,b,.35,8.4-h,.35)
   box(a,7.96,b,stepZ?2.47:.138,.148,stepX?2.47:.138,steel)
   for(const k of [-1,1]){
    const u=a+(stepZ?k:0),v=b+(stepX?k:0)
    drum(u,8,v,.064,.074,.34,0xa7baa9,'steel')
    for(let j=0;j<3;j++)drum(u,8.104+j*.073,v,.111,.097,.05,0xa6b9b0)
    const wire=t=>[u+stepX*t,8.34-3.53*t*(1-t),v+stepZ*t]
    if(i<n-1)for(let j=0;j<10;j++)beam(wire(j/10),wire((j+1)/10),.015,0x272b2c,'paint',3)
   }
  }
 }
 // Parcel fencing follows the contours and leaves open access to the shops.
 for(const [x,z,a,length] of [[275,35,0,34],[344,35,0,62],[343,62,0,68],
  [546,32,0,58],[548,62,0,65],[341,-37,-1.571,57],[355,-82,0,67],
  [403,-120,0,47],[478,-120,0,27],[542,-120,0,32],[481,91,0,30],[581,94,0,16]]){
  const pt=(i,r=0)=>{const u=x+Math.cos(a)*i,v=z-Math.sin(a)*i;return [u,terrain(u,v)+r,v]}
  for(let i=0;i<=length;i+=2.6){
   const [u,y,v]=pt(i)
   box(u,y+.59,v,.147,1.35,.13,0xa88362,'oak')
   if(i+2.6>length)continue
   for(const h of [.51,1.014])beam(pt(i,h),pt(i+2.6,h),.069,0xb69b72,'oak',4)
   const [e,f,l]=pt(i+2.6)
   solid('Pasture fence',(u+e)/2,Math.min(y,f),(v+l)/2,Math.abs(e-u)+.14,1.27+Math.abs(y-f),Math.abs(l-v)+.14)
  }
 }
 for(const [x,z,w,d] of [[425,36,14,12],[484,40,22,3],[429,61,11,10],
  [483,64,24,9],[414,-142,24,7],[360,-58,6,31],[585,130,12,10],[434,128,11,9]]){
  deck(x,-.048,z,w,d,0xcdbeac,'dust')
 }
 for(const [x,z,side] of [[423,35,0],[427,35,0],[425,60,1],[483,40,1],[488.6,40,1],[586,130,0],[433,128,0],[411,-142,1]]){
  const w=side?4.75:2,d=side?2:4.75
  solid('Parked car',x,-.048,z,w,1.54,d)
  for(const s of [-1,1])deck(x+(side?0:1.57*s),-.039,z+(side?1.54*s:0),side?w:.088,side?.09:d,0xc5beac)
 }
 // Opal lanterns share the street light schedule. Collision centres also
 // locate their halo and the baked falloff on the surrounding ground.
 for(const [x,z] of [[330,38],[333,-55],[333,-72],[430,40],[453,40],[437,56],[454,56],
  [474,40],[495,40],[505,56],[547,40],[401,125],[427,125],[434,-139],[458,-139],[566,126],[582,126]]){
  solid('Lamp',x,-.18,z,.31,4.96,.31)
  drum(x,-.21,z,.194,.141,.78,steel,'steel')
  drum(x,.52,z,.106,.066,3.97,0x354040,'steel')
  drum(x,4.41,z,.136,.23,.12,0x293739,'steel')
  drum(x,4.53,z,.187,.218,.39,0xf5e6b8,'paint')
  drum(x,4.92,z,.301,.052,.192,0x314643,'steel')
 }
 // Split kerbstones, lowered entrances and grated drains.
 for(const [x,z,n,side] of [[431,41.9,24,-1],[475,41.9,20,-1],[432,54.1,24,1],[393,123.62,36,1],
   [435,-137.61,22,-1],[557,123.61,22,1]]){
  deck(x+n/2,-.011,z+side*1.47,n,2.96,0xb8b3a6,'court')
  for(let i=0;i<n;i++){
   const cut=i>n/2-2&&i<n/2+2
   box(x+i+.5,cut?-.049:.009,z+side*.146,.986,.13,.303,i%5?0xbdb5a6:0xada899,'stone')
  }
  for(let i=2;i<n;i+=11){
   const a=x+.5+i
   deck(a,.014,z-side*.17,.53,.31,0x272829)
   for(let k=-3;k<=3;k++)box(a+k*.067,.021,z-side*.17,.034,.015,.313,steel,'steel')
  }
 }
 // Slatted wood stacks at the mill and deliveries at the fruit exchange.
 for(const [x,z,turn] of [[339,-70,1.57],[438,-147,0],[454,-148,0],[434,31,0]]){
  at(x,0,z,turn,()=>{
   solid('Produce bins',0,-.128,0,2.19,1.65,.97)
   for(const s of [-1,1])for(let k=0;k<3;k++){
    const h=k*.5
    box(s*.558,h+.068,0,1.06,.112,.923,0x9c7048,'oak')
    for(const i of [-1,1]){
     for(const j of [-1,1])box(s*.558+i*.476,h+.25,j*.399,.08,.51,.076,0xcd9b6b,'oak')
     for(let j=0;j<3;j++)box(s*.558,h+.17+.136*j,.45*i,1.054,.101,.05,0xbf8e61,'oak')
     box(s*.558+.506*i,h+.278,0,.05,.372,.88,0xbd9164,'oak')
    }
    if(k===2)for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)
     drum(s*.558+i*.168,h+.38,j*.153,.098,.073,.15,j%2?0xa63722:0xddad36,'paint',6)
   }
  })
 }
 // Cafe terrace, slatted tables and enamel chairs.
 deck(443,-.016,60,21,7,0xcebfa7,'court')
 for(const x of [435,440,445,450])at(x,0,61.6,0,()=>{
  solid('Cafe table',0,-.15,0,2.5,1.12,1.09)
  for(let i=-3;i<=3;i++)box(0,.802,.132*i,1.06,.073,.122,0xac6d3a,'oak')
  for(const k of [-1,1])for(const s of [-1,1]){
   box(k*.415,.36,s*.32,.058,.81,.058,steel)
   box(k*1.084,.41,s*.22,.042,1.01,.042,steel)
   box(k*.717,.21,s*.22,.04,.46,.041,steel)
  }
  for(const k of [-1,1]){
   box(k*.911,.452,0,.47,.07,.49,0x375d59)
   for(let i=0;i<3;i++)box(k*1.08,.63+.11*i,0,.05,.089,.48,0xa47e53,'oak')
   drum(k*.29,.842,.18,.049,.052,.113,0xece3c9)
  }
 })
 g.finish(valley)
}
