import {apartment,garage,tower} from './buildings.js'
const pi=Math.PI
export function town(g,city,actors){
  const {box,deck,drum,face,beam,at,begin,finish,instance,solid,pick,rand}=g
  const {tree,person,cafe,car,stall,lamp,sign}=actors
  begin('Pavements and gardens')
  for(const sx of [-1,1])for(const sz of [-1,1]){
    for(const [x,w] of [[32.5,55],[84,32]])for(const [z,d] of [[27,42],[68,24]]){
      box(sx*x,.026,sz*z,w,.226,d,0xf4eee3,'court')
      if(z===27&&x===32.5){
        for(const k of [-1,1]){
          box(sx*x,.135,sz*z+k*20.8,55,.1,.38,0xd0c7b8)
          box(sx*x+27.3*k,.135,sz*z,.38,.1,42,0xd0c7b8)
        }
      }
    }
  }
  for(const [x,z,w,d] of [[33,27,24,12],[-32,27,20,17],[49,-22,12,19]]){
    box(x,.23,z,w,.23,d,0x988d78)
    deck(x,.35,z,w-.42,d-.42,0xe6ffba,'grass')
    for(const s of [-1,1])tree(x+s*w*.28,.35,z,.99,1)
  }
  finish(city)
  const colors=[0xffeacc,0xf9fdff,0xffc495,0xe9b795,0xfdde9d,0xbfcfca,0xffefdc,0xd99778]
  function place(x,z,a,w,d,f,id,col){
    at(x,.14,z,a,()=>{
      apartment(g,w,d,f,colors[col],id)
      solid('Shop and flats',0,0,0,w+.18,f*3.15+3.6,d+.25)
    })
  }
  begin('Old quarter')
  place(-49.3,-41,0,16,10.8,3,18,2)
  place(-31,-41,0,18.8,10.8,4,11,0)
  place(-14.1,-41,0,13.7,10.8,3,10,5)
  place(-53,-25,pi/2,18.9,10.4,4,0,4)
  place(-53,-11.8,pi/2,7.1,10.4,3,1,3)
  at(-37,.14,-28,0,()=>tower(g))
  finish(city)
  begin('Café terraces and market')
  for(let i=0;i<3;i++){
    cafe(-44.5,-11.3-i*5,0)
    cafe(-39.6,-10.7-i*4.85,2)
    stall(-13.9-i*5.7,-28,0,i)
    stall(-13.9-i*5.7,-16,pi,i===1?0:1)
  }
  stall(-10,-22,-pi/2,2)
  for(const z of [-30,-14]){
    for(const x of [-28.1,-9.1]){
      box(x,3,z,.11,5.72,.11,0x534436)
      solid('Bunting pole',x,0,z,.11,6,.11)
    }
    const p=(t,h=0)=>[-28.1+19*t,5.88-1.15*Math.sin(pi*t)+h,z]
    for(let i=0;i<21;i++){
      beam(p(i/21),p((i+1)/21),.024,0x403728)
      const pts=[p((i+.1)/21),p((i+.5)/21,-.76),p((i+.9)/21)]
      const c=[0xbb3c24,0xffce62,0x287270,0xffedc5][i%4]
      face('paint',c,pts);face('paint',c,pts.reverse())
    }
  }
  // Local spring fountain with a stepped stone basin and bronze spillways.
  at(-31.6,.14,-16.65,0,()=>{
    solid('Fountain',0,0,0,6.2,3.15,6.2)
    drum(0,0,0,3.41,3.3,.23,0xceb998,'stone',24)
    drum(0,.23,0,2.84,3.05,.54,0xead4b3,'paint',24)
    drum(0,.77,0,2.76,2.76,.032,0x3ca3aa,'water',32)
    drum(0,.8,0,.68,.33,1.44,0xc5b494,'stone')
    drum(0,1.88,0,.34,1.28,.53,0x527877,'steel',16)
    drum(0,2.41,0,1.21,1.2,.045,0x61bfc5,'water',16)
    drum(0,2.46,0,.24,.09,.9,0x50615f,'steel')
    for(let i=0;i<8;i++)at(0,0,0,i*pi/4,()=>{
      for(let j=0;j<6;j++){
        const p=t=>[0,2.44-1.63*t*t,1.23+t*.75]
        beam(p(j/6),p((j+1)/6),.044,0xa3dce2)
      }
    })
  })
  for(const [x,z] of [[-8,-10],[-32,-8.6],[-43.5,-30.7],[-29.5,-32.6],[-8.6,-33]]){
    drum(x,.14,z,1.42,1.4,.51,0xbdac93,'stone',12)
    solid('Planter',x,0,z,2.8,.65,2.8)
    tree(x,.65,z,.94,0)
  }
  for(let i=0;i<15;i++)person(-27+rand()*15,-24+rand()*4,rand()*6.28,i%6)
  for(let i=0;i<12;i++)person(-35+rand()*22,-8-rand()*4,rand()*6.28,i%6)
  for(let i=0;i<7;i++)person(-36,-11-i*1.84,rand()*6.28,i%6)
  finish(city)
  begin('High street')
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      place(s*(16.5+i*16.5),40.5,pi,15.8,11.3,3+(i%2),[2,9,14,18,0,19][i+(s>0?3:0)],i+2+(s>0?3:0))
      place(s*(16.5+i*16.5),13.8,0,15.7,9.4,2+(i%3),[19,13,15,2,11,18][i+(s>0?3:0)],i+(s<0?2:0))
    }
  }
  place(14,-28, -pi/2,32,10.6,4,9,6)
  place(31,-39.5,0,21,12.8,3,14,7)
  place(50.5,-39.5,0,15.7,12.8,3,13,0)
  place(31,-13.8,pi,21,10.6,2,21,5)
  for(let i=0;i<3;i++){
    cafe(24+i*5,-23,1)
    cafe(25+i*5,-28,3)
  }
  at(84,.14,-24,0,()=>garage(g))
  for(let i=0;i<4;i++)deck(71+i*3,.158,-12,.09,6,0xfff6de)
  for(let i=0;i<3;i++)car(72.5+i*3,-12,0,i)
  car(94,-12,0,1)
  sign(53,7.7,pi,22)
  sign(6.8,22,0,8)
  finish(city)
  // Reuse apartment shells outside the detailed commercial frontage.
  function house(x,z,a,id){
    const f=2+id%3
    instance(city,'Housing '+id,x,.14,z,a,1,()=>apartment(g,13.7,11.6,f,colors[id],id%2?null:18,false))
    at(x,0,z,a,()=>solid('Housing',0,0,0,14,4+f*3.15,12))
  }
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      house(s*(14.7+17.65*i),s*68,s===1?pi:0,(i+(s===1?0:1))%5)
      house(-s*(14.7+17.65*i),s*68,s===1?pi:0,(i+2)%5)
    }
    for(const t of [-1,1]){
      if(s<0||t>0)for(let i=0;i<2;i++)house(s*85,t*(17.6+i*18.5),-s*pi/2,(i+(s<0?1:0))%5)
      for(let i=0;i<5;i++){
        tree(s*(11+i*10.8),.14,t*60.5,.73+rand()*.39,i%3)
        if(i!==4)car(s*(16+i*10),t*57.48,pi/2,i)
      }
      for(let i=0;i<4;i++)lamp(s*(12+i*15),t*6.84)
      for(let i=0;i<3;i++)lamp(s*5.9,t*(14+i*14))
      for(const z of [11,21,32,43])tree(s*70,.14,t*z,.85,2)
      for(let i=0;i<4;i++)person(s*(12+rand()*42),t*7.7,rand()*6,i)
    }
  }
}
