import {headPiece,eyewear,timepiece,earPiece,neckPiece,attach} from './wearables.js'
import {millinery,optics,earrings,luggage,collars,watches} from './accessories.js'
import {box,oval,form,line,ring} from './shapes.js'
import {dyes} from './catalog.js'
export const ink='#212129', ivory='#f6edd8', brass='#efb84d', silver='#abb7ba'
export const dye=(i,base)=>i?dyes[i]:base

// Eyeline is y=0, face points towards +Z. The fisherman's hat lives in the ape GLB.
export function headgear(g,a){
  const ape=a.model==='ape'
  const hat=dye(a.hatColor,a.hat===2?'#9a3a2a':'#354c41')
  if(a.hat&&a.pieces?.hat)headPiece(g,a)
  else if(a.hat>=5)millinery(g,a.hat,hat,ape?.05:.048,ape?.048:-.008)
  else if(a.hat && !(ape && a.hat===3)){
    const z=ape?.048:-.008, y=ape?.05:.048
    const h=a.hat===2?.149:.124
    form(g,hat,[[0,.126,.145],[.048,.124,.143],[h-.031,.106,.114],[h-.009,.066,.077],[h,.02,.025]],0,y,z)
    if(a.hat===1){
      oval(g,hat,0,y+.002,z+.146,.113,.009,.081).rotation.x=.105
      oval(g,ink,0,y+h,z,.012,.005,.012)
      for(let i=-1;i<=1;i++)box(g,ivory,i*.013,y+.045,z+.144,.008,.028,.004).rotation.z=-.35
    }else if(a.hat===2){
      form(g,hat,[[-.01,.132,.15],[.004,.137,.154],[.04,.134,.15],[.046,.124,.142]],0,y,z)
      box(g,ivory,0,y+.015,z+.154,.045,.029,.005)
      box(g,ink,0,y+.015,z+.157,.034,.006,.002)
    }else if(a.hat===4){
      form(g,hat,[[-.008,.216,.222],[.002,.215,.221],[.006,.123,.143],[.111,.118,.126],[.151,.096,.11],[.16,.068,.08]],0,y,z)
      form(g,ink,[[.01,.13,.149],[.044,.13,.149]],0,y,z)
      for(const s of [-1,1])oval(g,brass,s*.05,y+.027,z+.14,.006,.006,.005)
      box(g,brass,0,y+.028,z+.151,.035,.019,.006)
    }else{
      form(g,hat,[[-.043,.173,.192],[0,.126,.146]],0,y,z)
      form(g,ink,[[0,.128,.147],[.026,.127,.146]],0,y,z)
    }
  }
  if(a.ears)for(const s of [-1,1]){
    const x=s*(ape?.155:.114),y=ape?-.037:-.046,z=ape?.038:.008
    const metal=dye(a.earColor,a.ears===2?brass:silver)
    if(a.pieces?.ears){earPiece(g,a,x,y,z);continue}
    if(a.ears>=4){earrings(g,a.ears,metal,x,y,z);continue}
    oval(g,metal,x,y,z,.007,.007,.006)
    if(a.ears>1)ring(g,metal,x,y-.018,z,.016,.019,.003)
  }
  if(!a.glasses)return
  if(a.pieces?.glasses)return eyewear(g,a)
  const f=dye(a.lensColor,a.glasses===3?brass:ink)
  const z=ape?.177:.12,x=ape?.049:.046
  if(a.glasses>=6)optics(g,a.glasses,f,z,x)
  else if(a.glasses===5){
    for(const s of [-1,1]){
      ring(g,f,s*x,-.004,z,.044,.039,.003)
      oval(g,'#75351f',s*x,-.004,z,.044,.039,.005)
      line(g,'#edaf67',[[s*x-.025,.005,z+.005],[s*x-.015,.018,z+.005],[s*x+.005,.021,z+.005]],.002)
    }
    for(const y of [.009,.027])box(g,f,0,y,z,.036,.004,.006)
  }else if(a.glasses===4){
    form(g,f,[[-.032,.11,.036],[-.027,.119,.041],[.036,.122,.043]],0,0,z-.021)
    box(g,'#81cec9',0,.019,z+.023,.124,.004,.003)
  }else{
    const w=a.glasses===3?.036:.044,h=a.glasses===3?.036:.031
    for(const s of [-1,1]){
      ring(g,f,s*x,0,z,w,h,.004)
      if(a.glasses!==2){
        oval(g,'#1c2736',s*x,0,z,w,.99*h,.006)
        line(g,'#748394',[[s*x-.018,.011,z+.006],[s*x-.01,.018,z+.006],[s*x,.021,z+.006]],.0016)
      }
    }
    box(g,f,0,.009,z,.025,.006,.006)
  }
  for(const s of [-1,1])line(g,f,[[s*.087,.009,z],[s*.119,.009,z-.034],[s*.124,0,.008]],.004)
}

// Anchor at neckline. Depth and widths follow body shape and bulky outerwear.
export function torsoGear(g,a,w,d){
  const color=dye(a.packColor,'#76764c'), neck=dye(a.neckColor,[null,brass,silver,'#b22b22',ink][a.neck])
  if(a.pieces?.pack==='sling'){
    const courier=a.pack===4
    const depth=d+(a.frame?.026:.006)+(a.pieces.top?.025:0)
    if(courier){
      line(g,ink,[[-w*.75,.012,0],[-w*.61,-.115,depth],[w*.78,-.37,depth],[w,-.37,0],[w*.6,-.31,-d],[-w*.72,-.09,-d]],.02,true)
    }else for(const s of [-1,1]){
      const x=w*.65*s
      line(g,ink,[[x,-.26,depth],[x,-.093,depth*.87],[x,.034,.01],[x,-.115,-d],[x,-.288,-d],[s*w,-.29,0]],.018,true)
      box(g,silver,x,-.149,depth,.041,.022,.014)
    }
    attach(g,'sling',[courier?w*.44:0,courier?-.366:-.246,depth+.026],[.28,.256,.242],0,
      a.packColor>1?color:null,.72)
  }else if(a.pieces?.pack){
    line(g,color,[[w*.69,0,-.084],[w*.62,.002,.068],[0,-.195,d+.027],[-w*.79,-.355,d*.72],[-w*.97,-.38,0],[-w*.65,-.334,-d],[0,-.21,-d-.04]],.014,true)
    attach(g,'satchel',[-w*.53,-.367,d+.024],[.254,.22,.26],0,a.packColor&&a.packColor!==11?color:null)
  }else if(a.pack>=5)luggage(g,a.pack,color,w,d)
  else if(a.pack===4){
    line(g,ink,[[-w*.75,.012,0],[-w*.61,-.115,d],[w*.78,-.37,d*.88],[w,-.37,0],[w*.6,-.31,-d],[-w*.72,-.09,-d]],.02,true)
    const x=w*.44
    box(g,color,x,-.371,d+.031,.228,.143,.092)
    box(g,ink,x,-.367,d+.078,.225,.017,.008)
    box(g,silver,x,-.367,d+.085,.034,.028,.008)
    box(g,ivory,x+.057,-.332,d+.078,.063,.012,.007)
  }else if(a.pack){
    const back=-d-.064
    form(g,color,[[-.39,.115,.068],[-.36,.14,.081],[-.082,.14,.084],[-.045,.115,.072],[-.03,.073,.043]],0,0,back)
    for(const s of [-1,1]){
      const x=w*s*.64
      line(g,ink,[[x,-.16,back],[x,-.008,-.065],[x,.006,.02],[x,-.079,d*.9],[x,-.245,d*.86],[s*w,-.29,0],[x,-.313,back]],.019)
      box(g,silver,x,-.173,d*.92,.042,.022,.014)
      box(g,ink,s*.086,-.198,back-.086,.023,.346,.011)
    }
    box(g,color,0,-.302,back-.097,.199,.139,.056)
    box(g,ink,0,-.257,back-.127,.175,.008,.006)
    box(g,ivory,0,-.297,back-.128,.056,.022,.006)
    if(a.pack===2){
      oval(g,'#a1875d',0,-.058,back-.075,.201,.062,.063)
      for(const s of [-1,1])box(g,ink,s*.068,-.058,back-.129,.028,.082,.018)
    }
    if(a.pack===3){
      box(g,ink,0,-.146,back-.092,.156,.089,.048)
      box(g,'#74cbb9',0,-.142,back-.117,.08,.029,.003)
      line(g,ink,[[.092,-.134,back],[.092,.136,back]],.005)
    }
  }
  if(a.pieces?.neck)neckPiece(g,a,d)
  else if(a.neck>=6)collars(g,a.neck,neck||ivory,d+(a.frame&&a.neck>6?.024:0))
  else if(a.neck===5){
    const metal=neck||brass
    for(const depth of [.137,.204])line(g,metal,[[0,-depth,d+.028],[-.088,-.103,d+.015],[-.096,.015,.046],[0,.023,-.067],[.096,.015,.046],[.088,-.103,d+.015]],.005,true)
    oval(g,metal,0,-.23,d+.032,.039,.039,.009)
    oval(g,ink,0,-.23,d+.038,.032,.032,.006)
    for(const angle of [0,Math.PI/2])box(g,metal,0,-.23,d+.046,.009,.053,.003).rotation.z=angle
  }else if(a.neck===1||a.neck===2){
    line(g,neck,[[0,-.185,d+.014],[-.075,-.113,d+.002],[-.093,.005,.035],[0,.013,-.064],[.093,.005,.035],[.075,-.113,d+.002]],.007,true)
    ring(g,neck,0,-.205,d+.018,.019,.022,.004)
  }else if(a.neck===3){
    form(g,neck,[[-.09,.044,.04,d*.8],[-.04,.098,d+.019],[.019,.105,.102],[.053,.084,.083]])
    line(g,ivory,[[-.085,0,.07],[0,-.068,d+.013],[.085,0,.07]],.003)
  }else if(a.neck===4){
    line(g,neck,[[-.106,-.04,.073],[-.115,.009,0],[0,.012,-.104],[.115,.009,0],[.106,-.04,.073]],.017)
    for(const s of [-1,1]){
      oval(g,neck,s*.099,-.062,d*.79,.046,.062,.047)
      oval(g,silver,s*.106,-.062,d*.79+.037,.028,.039,.012)
    }
  }
}
export function wrist(g,a,s,r){
  if(!a.wrist || a.wrist===1 && s<0)return
  if(a.pieces?.wrist)return s>0?timepiece(g,a,r):undefined
  const color=dye(a.wristColor,a.wrist===1?ink:a.wrist===2?ivory:brass)
  if(a.wrist>=4)return s>0?watches(g,a.wrist,color,s,r):undefined
  const h=a.wrist===2?.078:.04
  form(g,color,[[0,r,r],[h,r,r]])
  if(a.wrist===1){
    oval(g,brass,s*r,h/2,0,.012,.029,.029)
    oval(g,ink,s*(r+.009),h/2,0,.006,.022,.022)
    box(g,ivory,s*(r+.015),h/2+.006,0,.002,.013,.003)
    box(g,ivory,s*(r+.015),h/2,.006,.002,.003,.014)
  }else form(g,ink,[[.012,r+.001,r+.001],[.018,r+.001,r+.001]])
}
export function shoe(g,a,boots,high=false){
  const c=dye(a.shoeColor,boots?'#905d37':ivory),sole=boots?ink:'#d6d2c4'
  form(g,sole,[[0,.064,.142,.047],[.012,.072,.15,.047],[.035,.072,.15,.047]])
  form(g,c,[[.035,.072,.149,.047],[.068,.071,.145,.047],[.094,.064,.123,.038],[.134,.064,.083],[boots?.221:high?.176:.136,.067,.077]])
  for(let i=0;i<4;i++){
    const z=.089+i*.021,y=.137-i*.01
    line(g,boots?ink:'#928d81',[[-.04,y-.012,z-.013],[0,y,z],[.04,y-.012,z-.013]],.0035)
  }
  if(boots||high)form(g,ink,[[boots?.19:.158,.069,.08],[boots?.226:.18,.069,.08]])
  for(const s of [-1,1])for(let i=0;i<3;i++)box(g,boots?ink:'#474c53',s*.068,.06,.035+i*.019,.009,.038,.01).rotation.x=-.4
}
