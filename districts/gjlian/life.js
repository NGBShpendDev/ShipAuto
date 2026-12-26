const pi=Math.PI,metal=0x29383b,cream=0xffefd2
const palette=[0xd04b30,0x258477,0xe99b2f,0x34568a,0xeedcb8,0x963546]
export function life(g,city,valley){
  const {box,panel,label,beam,face,at,drum,instance,rand,pick,solid}=g
  function crown(x,y,z,w,h,d,tint,n=8){
    const rings=[]
    for(let i=0;i<3;i++){
      rings.push(Array.from({length:n},(_,j)=>{
        const r=(i===1?1:.68)*(.83+.33*rand()),a=(j+i*.5)*2*pi/n
        return [x+w*r*Math.sin(a),y+h*((i-1)*.65+rand()*.31-.16),z+d*r*Math.cos(a)]
      }))
    }
    for(let j=0;j<n;j++){
      const k=(j+1)%n
      face('paint',tint,[[x,y-h,z],rings[0][k],rings[0][j]],null,[.33,.42,.55])
      for(let i=0;i<2;i++){
        const a=rings[i],b=rings[i+1],l=.42+i*.28
        face('paint',tint,[a[j],a[k],b[j]],null,[l,l,l+.3])
        face('paint',tint,[b[j],a[k],b[k]],null,[l+.3,l,l+.3])
      }
      face('paint',tint,[rings[2][j],rings[2][k],[x,y+h,z]],null,[1,1,1.25])
    }
  }
  function tree(x,y,z,size,variant=0,rural=false){
    const tall=variant===2
    instance(rural?valley:city,(rural?'Grove ':'Square trees ')+variant,x,y,z,rand()*6.28,size,()=>{
      drum(0,0,0,.31,.11,4.6,0xb99572,'bark',7)
      if(tall){
        for(let i=0;i<4;i++)crown(0,2.7+i*1.98,0,1.52-i*.27,2.7,1.52-i*.27,0x547044)
      }else{
        const tones=variant?[0x87993d,0xabb048,0x708a38]:[0x648834,0x598039,0x799a40]
        for(let i=0;i<8;i++){
          const a=i*2.4,r=1+rand()*.82,u=Math.sin(a)*r,v=Math.cos(a)*r,b=3.7+i*.32
          beam([0,2+i*.18,0],[u,b,v],.11,0x564334)
          crown(u,b+.31,v,1.35,1.59,1.44,pick(tones),7)
          for(let j=0;j<4;j++)crown(u*1.4+(rand()-.5)*1.8,b+rand()*1.6,v*1.4+(rand()-.5)*1.8,.65,.85,.65,pick(tones),5)
        }
        crown(0,6.48,0,1.94,1.77,1.93,tones[1])
      }
    })
    solid('Trunk',x,y,z,.58*size,4*size,.58*size)
  }
  function person(x,z,a,id){
    instance(city,'Pedestrians '+id,x,.15,z,a,.92+rand()*.14,()=>{
      const skin=pick([0xc77c50,0xf2b487,0xedaf79,0x965c42]),c=palette[id]
      const step=rand()*.35
      for(const s of [-1,1]){
        beam([s*.115,.86,0],[s*.15,.12,step*s],.1,0x344250, 'paint',7)
        box(s*.15,.06,step*s+.065,.182,.123,.31,metal)
        beam([s*.24,1.31,0],[s*.32,1.03,-s*.16],.086,c)
        beam([s*.32,1.03,-s*.16],[s*.3,.88,.17-s*.21],.064,skin)
      }
      box(0,1.075,0,.48,.59,.31,c)
      drum(0,1.36,0,.1,.11,.11,skin)
      drum(0,1.44,0,.145,.181,.278,skin)
      drum(0,1.64,-.038,.196,.159,.126,id===4?0xb17432:0x422f25)
    })
  }
  function stall(x,z,a,id){
    at(x,.15,z,a,()=>{
      solid('Market',0,0,0,4,2.84,3)
      box(0,.52,.52,3.82,1,.98,cream,'oak')
      for(const s of [-1,1])for(const t of [-1,1])box(s*1.79,1.24,t*1.18,.1,2.49,.1,0x61432c)
      for(let i=-5;i<5;i++){
        const col=i%2?cream:palette[id],l=i*.42,r=l+.42
        face('paint',col,[[l,2.42,1.55],[r,2.42,1.55],[r,3.27,0],[l,3.27,0]])
        face('paint',col,[[l,3.27,0],[r,3.27,0],[r,2.42,-1.55],[l,2.42,-1.55]])
        box(l+.21,2.28,1.55,.42,.31,.04,col)
        box(l+.21,2.28,-1.55,.42,.31,.04,col)
      }
      for(let j=-2;j<=2;j++){
        const fruit=pick([0xe72d13,0xffab12,0xa5c435,0xe35520,0x6d9631])
        box(j*.73,1.07,.48,.69,.22,.86,0xc59258)
        for(let k=0;k<9;k++)drum(j*.73+(k%3-1)*.19,1.17,.24+Math.floor(k/3)*.21,.115,.067,.1+rand()*.11,fruit,'paint',5)
      }
      person(.6,-.73,0,id)
      person(rand()-.51,1.98,pi+.2,(id+2)%6)
    })
  }
  function cafe(x,z,id){
    solid('Terrace',x,0,z,2.8,2.55,2.8)
    instance(city,'Café '+id,x,.15,z,rand()*pi,1,()=>{
      drum(0,0,0,.09,.068,2.8,metal)
      drum(0,.76,0,.75,.75,.089,0xffce8c,'oak',16)
      for(let i=0;i<12;i++){
        const a=i*pi/6,b=a+pi/6,c=i%3?palette[id]:cream
        const p=(t,y)=>[1.91*Math.sin(t),y,1.91*Math.cos(t)]
        face('paint',c,[p(a,2.41),p(b,2.41),[0,3.08,0]])
        face('paint',c,[p(a,2.21),p(b,2.21),p(b,2.41),p(a,2.41)])
      }
      for(let i=0;i<3;i++)at(0,0,0,i*2*pi/3,()=>{
        box(0,.52,1,.54,.1,.5,0xb07841)
        box(0,.78,1.23,.52,.52,.08,0xb07841)
        for(const s of [-1,1])box(s*.18,.25,1,.065,.5,.38,metal)
        drum(0,.86,.49,.082,.092,.14,cream)
      })
    })
  }
  function car(x,z,a,id){
    const c=[0x9d2e23,0xe4ddcc,0x304960,0x3f7371][id]
    instance(city,'Parked cars '+id,x,.15,z,a,1,()=>{
      box(0,.63,0,1.91,.68,4.35,c,'steel')
      box(0,.97,-.07,1.85,.2,3.96,c,'steel')
      box(0,1.31,-.27,1.72,.57,2.34,0x274055,'glass')
      box(0,1.62,-.27,1.76,.12,2.32,c,'steel')
      for(const s of [-1,1])at(0,0,0,s<0?pi:0,()=>{
        const offset=s<0?1.44:.9
        face('glass',0x344f5b,[[-.86,1,offset+.55],[.86,1,offset+.55],[.86,1.6,offset],[-.86,1.6,offset]])
        box(0,.41,2.18,1.86,.17,.1,metal)
        panel(0,.58,2.19,.59,.14,cream)
        for(const t of [-1,1]){
          box(t*.68,.81,2.18,.44,.16,.06,s<0?0xd02c0c:cream)
          beam([.76,.37,t*1.38],[1.027,.37,t*1.38],.36,0x191c1f,'paint',14)
          at(1.03,.37,t*1.38,pi/2,()=>{
            for(let i=0;i<14;i++){
              const p=(k,r)=>[r*Math.sin(k*pi/7),r*Math.cos(k*pi/7),0]
              face('paint',0x191c1f,[[0,0,0],p(i+1,.36),p(i,.36)])
              face('steel',0xa2acb3,[[0,0,.01],p(i+1,.216),p(i,.216)])
            }
          })
        }
        box(.868,1.34,0,.07,.55,.093,c)
        box(.98,1.2,.65,.26,.157,.15,c)
      })
    })
    solid('Parked car',x,0,z,a?4.42:2,1.83,a?2:4.42)
  }
  function lamp(x,z){
    instance(city,'Street lamps',x,.15,z,0,1,()=>{
      drum(0,0,0,.22,.136,.72,metal)
      drum(0,.7,0,.101,.074,3.52,metal)
      drum(0,4.22,0,.21,.41,.68,0xffd897)
      drum(0,4.9,0,.53,.056,.48,metal)
      for(const s of [-1,1])beam([s*.2,4.23,0],[s*.4,4.91,0],.036,metal)
    })
    solid('Lamp',x,0,z,.41,5.5,.41)
  }
  function sign(x,z,angle,id){
    at(x,0,z,angle,()=>{
      box(0,2.55,0,5,1.25,.14,metal)
      label(0,2.55,.08,4.96,1.2,id)
      for(const s of [-1,1]){
        box(s*1.72,1.19,0,.115,2.38,.12,0x97a0a1,'steel')
        solid('Signpost',s*1.72,0,0,.14,2.56,.14)
      }
    })
  }
  return {person,tree,cafe,stall,lamp,car,sign}
}
