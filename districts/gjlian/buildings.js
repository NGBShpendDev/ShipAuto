const pi=Math.PI, white=0xfff1d1, trim=0xe6d8bf,iron=0x324247,wood=0x875032
const panes=[0x35505b,0x456374,0x263b46,0x69909c,0x486470]
export function roof(g,w,d,y,h,tint=0xffe1c5){
  const {face,box}=g
  w+=.94;d+=.94
  box(0,y,0,w,.24,d,0x573d32)
  const ridge=Math.max(.3,w-d*.76),top=y+h
  for(const s of [-1,1])g.at(0,0,0,s<0?pi:0,()=>{
    face('tile',tint,[[-w/2,y+.12,d/2],[w/2,y+.12,d/2],[ridge/2,top,0],[-ridge/2,top,0]],
        [[0,0],[w/3,0],[(w+ridge)/6,d/5],[(w-ridge)/6,d/5]])
    face('tile',tint,[[w/2,y+.12,d/2],[w/2,y+.12,-d/2],[ridge/2,top,0]],[[0,0],[d/3,0],[d/6,d/5]])
    g.beam([w/2,y+.1,d/2],[ridge/2,top,0],.11,0xa65334)
    g.beam([-w/2,y+.1,d/2],[-ridge/2,top,0],.11,0xa65334)
  })
  box(0,top,0,ridge,.18,.2,0xb6623f)
  box(-w*.28,top-.55,-.65,.78,2.55,.8,white,'brick')
  box(-w*.28,top+.75,-.65,1,.18,1,trim)
}
export function apartment(g,w,d,floors,color,id,detail=true){
  const {box,panel,label,face,at,pick}=g
  const h=floors*3.15+.65
  box(0,h/2,0,w,h,d,color,'stucco')
  box(0,.38,0,w+.14,.76,d+.14,0x938375,'stone')
  for(const y of [3.56,h-.18])box(0,y,0,w+.4,.25,d+.4,trim)
  const stripe=pick([0x993f2e,0x246154,0xba6a29,0x294d61])
  for(let j=0;j<4;j++)at(0,0,0,j*pi/2,()=>{
    const W=j%2?d:w,D=(j%2?w:d)/2
    const bays=Math.floor(W/3.05)
    for(let i=0;i<bays;i++){
      const x=W*((i+.5)/bays-.5)
      for(let f=1;f<floors;f++){
        const y=2.12+f*3.15,balcony=detail&&j===0&&i%2===0
        panel(x,y,D+.023,1.94,2.18,white)
        panel(x,y,D+.04,1.66,1.93,pick(panes),'glass',null,[.5,.6,1.3,1.2])
        panel(x,y,D+.06,.09,1.96,white)
        panel(x,y+.52,D+.065,1.75,.075,white)
        if(j===0||detail)box(x,y-1.06,D+.1,2.12,.13,.33,trim)
        if(balcony){
          box(x,y-1.19,D+.48,2.87,.2,1.25,trim)
          box(x,y-.24,D+1.03,2.78,.095,.095,iron)
          for(let k=-4;k<=4;k++)box(x+k*.336,y-.68,D+1.03,.044,.91,.055,iron)
          for(const s of [-1,1])box(x+s*1.35,y-.24,D+.53,.075,.09,1.06,iron)
          if(i%3===0){
            box(x,y-.34,D+1.12,1.31,.32,.3,wood)
            box(x,y-.11,D+1.12,1.4,.25,.41,0x566b27)
            for(let k=-2;k<=2;k++)box(x+.26*k,y+.02,D+1.2,.15,.13,.16,0xe44129)
          }
        }
      }
      const bw=W/bays-.35
      panel(x,1.73,D+.09,bw,2.95,iron)
      panel(x,1.72,D+.1,bw-.22,2.66,pick(panes),'glass',null,[.34,.4,1.08,1.26])
      panel(x,1.73,D+.13,.09,2.9,trim)
      if(j===0&&id!=null){
        const n=6
        for(let k=0;k<n;k++){
          const l=x-bw/2+bw*k/n,r=l+bw/n,c=k%2?stripe:white
          face('paint',c,[[l,2.56,D+1.68],[r,2.56,D+1.68],[r,3.12,D+.16],[l,3.12,D+.16]])
          panel((l+r)/2,2.45,D+1.68,r-l,.24,c)
        }
      }
    }
    if(j===0&&id!=null){
      box(0,3.48,D+.24,5.85,1.12,.26,iron)
      label(0,3.48,D+.38,5.76,1.06,id)
    }
    if(detail)for(const s of [-1,1])box(s*(W/2-.18),h/2,D+.12,.21,h,.22,trim)
  })
  roof(g,w,d,h,Math.min(3,d*.27),pick([0xffd8cb,0xfffbeb,0xe4c4bd,0xc9b8aa]))
}
export function tower(g){
  const {box,at,panel,label,face,drum,solid,beam}=g
  solid('Clock tower',0,0,0,6.9,25,6.9)
  box(0,9,0,5.8,18,5.8,0xfff4df,'stone')
  for(const [y,w,h] of [[.25,7,.5],[.75,6.5,.5],[1.1,6.13,.22],[5.1,6.3,.35],[12.7,6.25,.35],[13.1,6.55,.35],[17.8,6.4,.5],[18.3,6.8,.5]]){
    box(0,y,0,w,h,w,0xf0d9b4)
    box(0,y+h*.5,0,w+.14,.096,w+.14,0x9a7351)
  }
  for(let j=0;j<4;j++)at(0,0,0,j*pi/2,()=>{
    for(const s of [-1,1]){
      box(2.6*s,9,3,.43,16.96,.24,trim)
      box(2.52*s,19.85,2.54,.57,2.73,.57,trim)
      box(2.52*s,20.91,2.54,.84,.34,.84,white)
      panel(1.13*s,9.55,2.92,.54,2.4,0x362f2a)
    }
    panel(0,2.15,2.94,2.5,2.52,0x593729,'oak')
    label(0,5.98,2.97,3.73,1.03,4)
    for(let i=0;i<18;i++){
      const p=(k,r)=>[r*Math.cos(pi*k/18),3.41+r*Math.sin(pi*k/18),2.98]
      face('paint',0x442d24,[[0,3.41,2.98],p(i,1.26),p(i+1,1.26)])
      face('paint',trim,[p(i,1.31),p(i,1.65),p(i+1,1.65),p(i+1,1.31)])
    }
    for(let i=0;i<48;i++){
      const a=i*pi/24,b=(i+1)*pi/24
      const p=(t,r)=>[r*Math.cos(t),15.48+r*Math.sin(t),3.02]
      const u=t=>[.0625+.062*Math.cos(t),.125+.124*Math.sin(t)]
      face('type',0xffffff,[[0,15.48,3.02],p(a,1.78),p(b,1.78)],[[.0625,.125],u(a),u(b)])
      face('steel',0x78532b,[p(a,1.78),p(a,1.92),p(b,1.92),p(b,1.78)])
    }
    for(let i=-5;i<=5;i++)box(i*.4,19.04,2.73,.064,1,.07,iron)
    box(0,19.53,2.73,4.6,.11,.1,iron)
    beam([-3.79,21.17,3.79],[-.64,24.28,.64],.1,0x344b47)
  })
  drum(0,19.1,0,1.05,.54,1.9,0xab742d,'steel',16)
  box(0,21.1,0,6.95,.49,6.95,white)
  drum(0,21.2,0,5.36,.92,3.08,0x35726c,'steel',4,pi/4)
  drum(0,24.27,0,.76,.32,1.03,0x385654,'steel')
  drum(0,25.27,0,.13,.09,1.83,0xb59752,'steel')
  drum(0,26.62,0,.33,0,.71,0xe8ad50,'steel')
}
export function garage(g){
  const {box,solid,panel,label,drum}=g
  solid('Garage lintel',0,4.64,0,24,1.63,13)
  box(0,5.96,0,24,.52,13,iron,'steel')
  box(0,5.19,0,23.9,1.09,12.97,0xb63a20)
  for(let i=-11;i<=11;i++)box(i,6.3,0,.1,.18,13,0x718188,'steel')
  for(const x of [-11.6,-4,4,11.6]){
    box(x,2.39,0,.74,4.8,12.9,0xd2d7d3)
    solid('Service bay wall',x,0,0,.74,5.9,12.9)
    box(x,1,6.49,.77,1.6,.14,0xc03017)
  }
  box(0,2.38,-6.16,24,4.76,.68,0xbbbbab)
  solid('Garage back',0,0,-6.16,24,4.76,.68)
  for(const x of [-7.8,7.8]){
    box(x,2.36,6,6.9,4.8,.41,0x708089,'steel')
    solid('Shutter',x,0,6,6.9,4.8,.41)
    for(let i=1;i<15;i++)panel(x,i*.308,6.22,6.9,.046,iron)
    for(let i=-1;i<=1;i++)panel(x+i*1.95,2.85,6.24,1.7,.61,0x283d48,'glass')
  }
  label(0,5.19,6.52,6.44,1.03,6)
  box(0,6.93,5.56,6.84,1.51,.37,iron)
  label(0,6.93,5.76,6.78,1.45,5)
  for(const x of [-2.52,2.52]){
    box(x,1.77,0,.41,3.52,.57,0x27518d)
    solid('Lift',x,0,0,.41,3.52,.57)
    box(x,.34,0,.83,.29,2.86,0xd5a12b)
  }
  for(let i=0;i<5;i++)drum(10,.16+.35*i,7.32,.51,.51,.32,0x232225,'paint',16)
  solid('Tyres',10,0,7.32,1,1.9,1)
}
