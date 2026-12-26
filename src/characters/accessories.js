import {box,oval,form,line,ring} from './shapes.js'

const black='#171d25',gold='#edbf63',cream='#ffefcf',steel='#adbdc9'
const sides=[-1,1]
const {cos,sin,PI}=Math
export function millinery(g,id,c,y,z){
  const trim=id===7?gold:id===9?'#f9ad36':cream
  if(id===10){
    const ape=z>0,radius=ape?.161:.151
    const arc=Array.from({length:13},(_,i)=>[radius*cos(i*PI/12),(ape?.127:.159)*sin(i*PI/12)+.008,z])
    line(g,black,arc,.022)
    line(g,c,arc.map(([x,y,z])=>[x*1.1,y*1.1,z]),.009)
    for(const s of sides){
      oval(g,black,s*radius,-.009,z,.042,.086,.07)
      oval(g,c,s*(radius+.034),-.009,z,.023,.07,.059)
      oval(g,black,s*(radius+.052),-.009,z,.011,.041,.036)
      box(g,cream,s*(radius+.062),-.01,z,.002,.033,.009).rotation.x=.45
    }
    line(g,black,[[-radius-.029,-.045,z],[-.169,-.081,z+.12],[-.078,-.105,z+.192]],.006)
    oval(g,black,-.073,-.105,z+.196,.029,.015,.018)
    return
  }
  const height=id===7?.145:.118
  form(g,c,[[0,.131,.149],[.071,.123,.137],[height-.013,.106,.114],[height,.083,.088],[height-.008,.04,.052]],0,y,z,36)
  if(id===5){
    for(const s of sides){
      oval(g,c,s*.127,y-.065,z,.026,.099,.082)
      oval(g,'#e7c8a0',s*.134,y-.085,z,.025,.073,.083)
      box(g,black,s*.137,y-.158,z,.018,.061,.011)
    }
    oval(g,'#edd6b0',0,y+.028,z+.133,.118,.048,.023)
    for(let i=-6;i<=6;i++)oval(g,i%2?'#ead1a6':'#f3dbb1',i*.016,y+.028,z+.137,.022,.044+.004*cos(i*3),.021)
  }else if(id===9){
    oval(g,black,0,y,z+.144,.132,.011,.099)
    oval(g,c,0,y+.006,z+.145,.13,.009,.098)
    for(const s of sides)line(g,trim,[[s*.028,y+.005,z+.147],[s*.026,y+.075,z+.133],[s*.009,y+height,z+.062]],.006)
    oval(g,black,0,y+height,z,.014,.006,.014)
    for(let i=0;i<6;i++)box(g,i%2?black:cream,(i%3-1)*.013,y+.038+.013*Math.floor(i/3),z+.145,.013,.013,.006)
  }else{
    const brim=id===8?.265:id===6?.196:.171
    form(g,c,[[id===7?0:-.035,brim,brim+.012],[id===7?.01:-.025,brim,brim+.012],[.012,.128,.148]],0,y,z,40)
    form(g,black,[[.007,.134,.151],[.041,.131,.149]],0,y,z,36)
    if(id===6){
      for(let i=0;i<14;i++){
        const t=i*PI/7
        box(g,'#a98b60',.133*sin(t),y+.024,z+.152*cos(t),.036,.024,.006).rotation.y=t
      }
    }else if(id===8){
      for(const s of sides)oval(g,black,.129,y+.037,z+s*.044,.014,.039,.051).rotation.x=-s*.53
      oval(g,gold,.15,y+.039,z,.012,.018,.017)
    }else box(g,trim,.087,y+.026,z+.115,.034,.014,.007).rotation.y=.61
  }
}

export function optics(g,id,c,z,x){
  if(id===6||id===8){
    const h=id===6?.051:.031
    form(g,c,[[-h,.109,.055],[-h+.007,.128,.058],[h-.007,.128,.058],[h,.114,.056]],0,0,z-.027,36)
    form(g,id===6?'#287ca5':'#be391d',[[-h+.01,.109,.059],[h-.011,.123,.063]],0,0,z-.023,36)
    for(let i=0;i<4;i++){
      const y=h-.015-i*.004
      line(g,(id===6?['#d1fcff','#a1ecff','#83cfe3','#58aec7']:['#fff4a8','#ffcf47','#ee902a','#e95816'])[i],
        [[-.107,y-.008,z+.009],[-.063,y,z+.032],[0,y,z+.041],[.065,y-.009,z+.032],[.107,y-.016,z+.009]],.0024)
    }
    for(const s of sides)box(g,c,s*.122,.004,z-.073,.016,h,.142)
  }else{
    for(const s of sides){
      const cx=x*s
      const path=Array.from({length:20},(_,i)=>{
        const a=i*PI/10
        const q=t=>Math.sign(t)*Math.pow(Math.abs(t),.47)
        return [cx+.042*q(cos(a)),.031*q(sin(a))+.005*s*cos(a),z]
      })
      line(g,c,path,.005,true)
      for(let i=-3;i<=3;i++)oval(g,'#282436',cx+i*.008,.001*s*i,z,.016,.03,.004)
      box(g,gold,cx+s*.043,.017,z+.003,.015,.009,.009)
      line(g,steel,[[cx-.02,.009,z+.005],[cx-.015,.017,z+.005],[cx+.008,.017,z+.005]],.0015)
    }
    box(g,c,0,.01,z,.024,.005,.008)
  }
}
export function earrings(g,id,c,x,y,z){
  const length=id===5?.046:.03
  oval(g,c,x,y,z,.011,.011,.009)
  if(id===6){
    for(const i of [-1,1])box(g,c,x+i*.003,y-.018+i*.008,z+.004,.008,.021,.006).rotation.z=-.58
  }else{
    line(g,c,[[x,y,z],[x,y-length,z]],.002)
    form(g,id===5?'#bbf4ff':'#35b4aa',[[-.015,.003,.003],[0,.013,.012],[.008,.01,.009],[.015,.002,.002]],x,y-length,z,7)
    ring(g,c,x,y-length,z,.015,.018,.002)
  }
}
export function luggage(g,id,c,w,d){
  if(id===5){
    for(const s of sides){
      const x=w*s*.64
      line(g,black,[[x,-.085,-d],[x,.013,-.036],[x,-.003,.072],[x,-.122,d],[x,-.265,d*.91],[w*s,-.338,.016],[x,-.364,-d]],.022)
      box(g,'#dd6024',x,-.17,d,.029,.14,.011)
      box(g,steel,x,-.151,d+.006,.044,.028,.013)
      box(g,black,x,-.151,d+.014,.026,.009,.005)
    }
  }else if(id===6){
    line(g,c,[[w*.69,0,-.084],[w*.62,.002,.068],[0,-.195,d+.027],[-w*.79,-.355,d*.72],[-w*.97,-.38,0],[-w*.65,-.334,-d],[0,-.21,-d-.04]],.014,true)
    const x=-w*.53
    form(g,c,[[-.462,.091,.041],[-.441,.119,.059],[-.302,.122,.054],[-.289,.114,.033]],x,0,d+.005)
    form(g,'#512d25',[[-.386,.069,.048],[-.356,.113,.061],[-.286,.119,.055]],x,0,d+.013)
    box(g,gold,x,-.38,d+.075,.039,.027,.009)
    box(g,black,x,-.38,d+.081,.016,.007,.004)
  }else{
    for(const s of sides){
      const x=w*.66*s
      line(g,black,[[x,-.278,d],[x,-.076,d*.86],[x,.006,.014],[x,-.109,-d],[x,-.309,-d],[s*w,-.311,0],[x,-.288,d]],.017,true)
      box(g,steel,x,-.133,d,.041,.024,.013)
    }
    box(g,c,0,-.243,d+.027,.26,.144,.068)
    for(const s of sides){
      box(g,black,s*.065,-.245,d+.072,.119,.104,.034)
      for(let j=0;j<3;j++)box(g,s===1?'#fd8e34':steel,s*.065,-.269+j*.026,d+.091,.104,.009,.006)
    }
  }
}
export function collars(g,id,c,d){
  if(id===6){
    form(g,c,[[-.087,.118,d+.006],[-.049,.133,d+.021],[.012,.117,.139],[.052,.092,.112]])
    for(let i=0;i<3;i++)ring(g,'#71352c',0,-.037+i*.027,0,.122,.156,.005).rotation.x=PI/2
    box(g,c,.061,-.171,d+.021,.092,.226,.029).rotation.z=.15
    for(let i=0;i<6;i++)box(g,cream,.006+i*.014,-.29,d+.022,.008,.044,.011)
    box(g,cream,.046,-.24,d+.04,.089,.014,.007)
    return
  }
  for(const s of sides)line(g,c,[[s*.112,-.085,d-.004],[s*.108,.014,.033],[0,.009,-.085]],.005)
  for(let j=0;j<(id===7?2:1);j++)for(let i=-13;i<=13;i++){
    const theta=i*PI/26,h=sin(theta),y=-.085-cos(theta)*(id===7?.077+j*.038:.143)
    const z=d+.038-.042*h*h
    if(id===7)oval(g,c,h*.112,y,z,.009,.009,.009)
    else{
      const link=ring(g,c,0,0,0,.012,.009,.0033)
      link.position.set(h*.112,y,z)
      link.rotation.set(i%2?.94:0,0,theta,'ZXY')
    }
  }
  if(id===7)oval(g,'#a41928',0,-.206,d+.046,.015,.021,.01)
  else{
    box(g,c,0,-.26,d+.04,.08,.056,.009)
    for(let i=0;i<4;i++)for(let j=0;j<3;j++)box(g,(i+j)%2?black:cream,i*.017-.0255,-.277+j*.017,d+.046,.017,.017,.004)
  }
}
export function watches(g,id,c,s,r){
  form(g,c,[[0,r+.003,r+.003],[.052,r+.003,r+.003]])
  if(id===6){
    box(g,black,s*(r+.006),.026,0,.024,.056,.075)
    box(g,'#21494b',s*(r+.019),.026,0,.004,.04,.058)
    for(let i=-2;i<=2;i++)box(g,'#6af6cd',s*(r+.022),.026,i*.009,.002,.017,.004)
    form(g,black,[[.065,r+.004,r+.004],[.081,r+.004,r+.004]])
    return
  }
  const rim=id===5?gold:steel
  if(id===5)for(let i=0;i<14;i++){
    const t=i*PI/7
    box(g,rim,(r+.002)*sin(t),.026,(r+.002)*cos(t),.014,.044,.008).rotation.y=t
  }
  oval(g,rim,s*(r+.007),.026,0,.015,.035,.035)
  oval(g,black,s*(r+.016),.026,0,.009,.029,.029)
  for(let i=0;i<12;i++)box(g,rim,s*(r+.024),.026+.023*cos(i*PI/6),.023*sin(i*PI/6),.003,.004,.004)
  for(const ang of [-.65,.84])box(g,cream,s*(r+.026),.026+.01*cos(ang),.01*sin(ang),.002,.023,.003).rotation.x=ang
}
