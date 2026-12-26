import {districts} from '../characters/collections.js'
import * as T from 'three'
import {Reflector} from '../../vendor/objects/Reflector.js'
import {joint,box,oval,form,line,ring,finish} from '../characters/shapes.js'
import {headgear,torsoGear} from '../characters/gear.js'
import {contact} from '../detail.js'
import {brand,flooring,poster,lettering,rug} from './finishes.js'

const ink='#171f23',cream='#fbead0',gold='#e4b46e',iron='#383c40',leather='#903629',walnut='#663b2a'
const {PI,sin,cos}=Math
function plant(g,x,z){
  form(g,'#b46548',[[0,.23,.23],[.51,.305,.305],[.55,.32,.32]],x,0,z)
  oval(g,walnut,x,.54,z,.296,.028,.296)
  for(let i=0;i<16;i++){
    const a=i*2.39,h=.48+(i%5)*.19,r=.54-.023*i
    const leaf=oval(g,['#386a46','#38614d','#5a8957'][i%3],x+sin(a)*r*.55,.53+h*.5,z+cos(a)*r*.55,.092,h*.57,.028)
    leaf.rotation.set(Math.atan2(r,h),a,0,'YXZ')
  }
}
function shirt(g,x,y,z,i,palette){
  const m=joint(g,x,y,z),color=palette[i%7]
  ring(m,gold,0,-.042,0,.046,.053,.009)
  line(m,walnut,[[-.25,-.19,0],[0,-.082,0],[.25,-.19,0]],.022)
  form(m,color,[[-.88,.247,.069],[-.81,.244,.065],[-.49,.214,.071],[-.22,.233,.08],[-.17,.164,.073],[-.134,.092,.058]])
  for(const s of [-1,1]){
    const sleeve=joint(m,s*.192,-.214,0)
    sleeve.rotation.z=s*.47
    form(sleeve,color,[[-.28,.085,.064],[-.075,.089,.074],[.025,.077,.054]])
    form(sleeve,cream,[[-.27,.086,.065],[-.254,.087,.065]])
  }
  oval(m,ink,0,-.145,0,.083,.025,.06)
  if(i%2)for(let j=0;j<3;j++)oval(m,cream,0,-.401-j*.041,0,.22,.009,.078)
  else box(m,cream,.099,-.308,.07,.079,.032,.009)
}
function stack(g,x,y,z,i,palette){
  for(let j=0;j<4;j++){
    const b=joint(g,x,y+.046+j*.091,z)
    b.rotation.y=sin(i+j)*.065
    const color=palette[(i+Math.floor(j/2))%7]
    box(b,color,0,0,0,.51,.088,.342)
    oval(b,color,0,0,.158,.256,.047,.056)
    box(b,cream,.142,0,.21,.056,.021,.009)
  }
}
function products(g,x,y,z,n){
  for(let i=0;i<n;i++){
    const p=joint(g,x+(i-(n-1)/2)*.145,y,z)
    const h=[.153,.228,.093,.193][i%4],c=[cream,'#295857',ink,'#a4542e'][i%4]
    form(p,c,[[0,.052,.052],[h-.025,.052,.052],[h,.036,.036]],0,0,0,12)
    form(p,gold,[[h,.035,.035],[h+.025,.035,.035]],0,0,0,12)
    box(p,cream,0,h*.45,.052,.068,h*.35,.003)
    box(p,iron,0,h*.48,.055,.046,.01,.003)
  }
}
function chair(parent,x,z){
  const g=joint(parent,x,0,z)
  const base=joint(g)
  form(base,iron,[[0,.44,.44],[.04,.45,.45],[.1,.34,.34],[.14,.16,.16],[.42,.098,.098]])
  form(base,gold,[[.075,.39,.39],[.097,.36,.36],[.11,.185,.185]])
  form(base,ink,[[.4,.21,.21],[.48,.29,.29]])
  box(base,leather,0,.533,0,.69,.139,.63)
  oval(base,leather,0,.584,0,.353,.054,.324)
  box(base,walnut,0,.935,-.306,.658,.77,.116).rotation.x=-.14
  for(let i=-3;i<=3;i++)oval(base,leather,i*.089,.968,-.235,.064,.374,.081).rotation.x=-.14
  for(const s of [-1,1]){
    box(base,gold,s*.17,1.345,-.317,.032,.245,.032)
    for(const a of [-.18,.18])box(base,gold,s*.372,.684,a,.042,.386,.045)
    box(base,leather,s*.372,.882,0,.112,.09,.549)
    line(base,gold,[[s*.254,.45,.26],[s*.254,.266,.5],[s*.254,.137,.545]],.02)
  }
  box(base,ink,0,.151,.561,.626,.04,.246)
  for(let j=-3;j<=3;j++)box(base,iron,0,.173,.56+j*.03,.58,.012,.012)
  oval(base,leather,0,1.443,-.323,.239,.118,.103)
  finish(base)
  return g
}

export function decorate(scene,s,plan,low){
  const {barber,index}=plan
  const room=joint(scene),g=joint(room),lit=joint(room),front=joint(room)
  const oak=['#b77749','#996246','#ad7146'][index]
  const {palette}=districts[s.city]
  const brandColor=barber?['#174e49','#153d4c','#24554e'][index]:palette[1]
  const chairs=[],lamps=[],shadows=[]
  function shadow(x,z,w,d,strength=.76){
    const m=contact(room,w,d,strength)
    m.position.set(x,.016,z);shadows.push(m)
  }
  function panel(parent,map,x,y,z,w,h,yaw=0,lit=false){
    const material=lit?new T.MeshBasicMaterial({map,toneMapped:false}):new T.MeshStandardMaterial({map,roughness:.78})
    const m=new T.Mesh(new T.PlaneGeometry(w,h),material)
    m.position.set(x,y,z);m.rotation.y=yaw;m.receiveShadow=!lit;parent.add(m)
    return m
  }
  const floor=panel(room,flooring(barber),0,0,0,11.8,12.1)
  floor.rotation.x=-PI/2
  floor.material.roughness=.58
  const mat=panel(room,rug(barber),0,.005,3.9,2.48,2.8)
  mat.rotation.x=-PI/2
  box(g,barber?'#eee1c8':'#ede2cb',0,2,-6.04,11.84,4,.1)
  box(g,barber?'#dad3bc':ink,0,4,0,11.9,.18,12)
  box(g,ink,0,.1,-5.95,11.75,.2,.109)
  for(let i=-22;i<=22;i++)box(g,i%2?walnut:oak,i*.096,1.95,-5.91,.084,3.9,.114)
  box(g,ink,0,2.45,-5.794,4.11,1.805,.15)
  panel(room,brand(s,barber),0,2.45,-5.713,4.032,1.708,0,true)
  // Lit till, card reader, a folded order or a set of styling products.
  box(g,ink,0,.52,-3.82,3.15,1,.76)
  for(let i=-19;i<=19;i++)box(g,barber?brandColor:oak,i*.079,.52,-3.41,.058,.9,.085)
  for(const h of [.11,.94])box(g,gold,0,h,-3.352,3.18,.027,.02)
  box(g,barber?walnut:ink,0,1.034,-3.82,3.32,.104,.86)
  box(lit,'#ffe4ac',0,.972,-3.386,3.17,.012,.014)
  box(g,ink,.77,1.118,-3.77,.259,.06,.22)
  box(g,iron,.77,1.23,-3.77,.063,.23,.066)
  box(g,ink,.77,1.391,-3.77,.494,.319,.043).rotation.x=.19
  box(g,gold,.77,1.39,-3.729,.075,.03,.01)
  box(g,iron,.29,1.112,-3.577,.145,.073,.216).rotation.x=.24
  if(barber)products(g,-.88,1.092,-3.72,6)
  else stack(g,-.94,1.11,-3.7,3,palette)
  shadow(0,-3.82,5,1.8)
  for(const side of [-1,1]){
    const wall=joint(g,side*5.78,0,0)
    wall.rotation.y=-side*PI/2
    box(wall,cream,0,2,0,12,4,.167)
    box(wall,barber?brandColor:walnut,0,.664,.107,12,1.328,.109)
    for(let i=-39;i<40;i++)box(wall,barber?'#204544':oak,i*.15,.684,.171,.017,1.25,.022)
    box(wall,gold,0,1.365,.16,12,.048,.06)
    for(let k=-1;k<=1;k++){
      const a=3.68*k
      box(g,ink,side*2.55,3.854,a,.112,.092,3.72)
      for(const b of [-.97,.97]){
        form(g,iron,[[3.51,.117,.117],[3.76,.117,.117],[3.86,.045,.045]],side*2.55,0,a+b)
        oval(lit,'#fff3c8',side*2.55,3.503,a+b,.104,.012,.104)
      }
    }
    for(let i=0;i<3;i++){
      const z=i*3.25-3.5
      const x=side*1.82
      box(g,iron,x,3.48,z,.019,.98,.019)
      form(g,barber?gold:iron,[[2.892,.252,.252],[2.959,.248,.248],[3.119,.077,.077],[3.234,.05,.05]],x,0,z)
      oval(lit,'#fff4cf',x,2.89,z,.239,.059,.239)
    }
    plant(g,side*4.46,4.98);shadow(side*4.46,4.98,1.38,1.38)
    const artZ=barber?2.17:-4.79
    box(wall,walnut,side*artZ,2.32,.138,1.24,1.75,.108)
    panel(room,poster(s,side===1),side*5.58,2.32,artZ,1.15,1.64,-side*PI/2)
    if(barber){
      const x=side*2.96
      const seat=chair(room,x,-1.26)
      chairs.push(seat)
      shadow(x,-1.26,2.2,2.18,.9)
      box(g,walnut,side*3.35,.47,-4.98,2.55,.94,.92)
      box(g,ink,side*3.35,.969,-4.98,2.63,.077,1.04)
      for(let i=-1;i<=1;i++){
        box(g,oak,side*3.35+i*.808,.525,-4.5,.783,.752,.055)
        box(g,gold,side*3.35+i*.808,.744,-4.45,.211,.032,.046)
      }
      products(g,side*3.35,1.017,-4.74,11)
      if(side===1){
        box(wall,walnut,2.15,.26,.653,2.56,.424,.884)
        for(let i=-1;i<=1;i++){
          box(wall,leather,2.15+i*.84,.482,.671,.815,.211,.879)
          box(wall,leather,2.15+i*.84,.768,.292,.815,.736,.25)
        }
      }else{
        for(let i=0;i<4;i++){
          box(wall,oak,-2.15,.507+i*.354,.576,2.6,.071,.93)
          products(wall,-2.15,.548+i*.354,.89,16)
        }
      }
      for(let i=0;i<4;i++){
        box(wall,oak,-side*2.39,.624+i*.433,.391,3.27,.064,.595)
        products(wall,-side*2.39,.661+i*.433,.565,18)
      }
      panel(room,lettering(side>0?'GROOMING':'AFTERSHAVE',gold),5.514*side,2.654,-2.39,2.27,.422,-side*PI/2,true)
    }else{
      const x=side*2.91
      box(g,ink,x,.397,.12,1.32,.78,2.01)
      box(g,oak,x,.834,.12,1.52,.113,2.18)
      for(let k=-1;k<=1;k++)box(g,walnut,x+k*.408,.42,1.133,.37,.63,.067)
      panel(room,lettering(side>0?'GEAR':'OUTFITS',s.color),x,.478,1.169,1.236,.218,0,true)
      shadow(x,.12,2.65,3.57)
      for(let i=-1;i<=1;i++)for(const n of [-1,1]){
        const dx=x+n*.338,dz=.1+i*.655
        if(side<0)stack(g,dx,.904,dz,i+2+n+index,palette)
        else{
          const item=joint(g,dx,1.047,dz)
          item.rotation.y=(n<0?-.51:.32)+i*.28
          box(g,ink,dx,.958,dz,.489,.114,.44)
          if(i===1){
            item.position.y=1.021
            headgear(item,{model:'ape',hat:5+index*2+Number(n>0),hatColor:n<0?[6,1,8][index]:[11,2,3][index]})
          }else if(i===0){
            item.position.y=1.53
            torsoGear(item,{pack:n<0?2:1,packColor:n<0?6:4,neck:0},.14,.065)
          }else{
            item.position.y=1.237
            oval(item,walnut,0,-.046,0,.139,.178,.093)
            headgear(item,{model:'human',glasses:6+index,lensColor:[1,5,1][index]})
          }
        }
      }
      for(let i=-1;i<=1;i++){
        box(wall,ink,i*3.21,1.564,.565,.046,2.86,.048)
        for(const h of [.382,2.876])box(wall,oak,i*3.21,h,.431,.117,.073,.75)
      }
      for(const h of [.362,2.84])box(wall,oak,0,h,.449,6.53,.079,.81)
      for(let i=-4;i<=4;i++)stack(wall,i*.678,.408,.462,5+i+index,palette)
      box(wall,gold,0,2.399,.49,6.45,.033,.033)
      for(let i=-8;i<=8;i++){
        const rack=joint(wall,i*.367,2.399,.51)
        rack.rotation.y=side*.934
        shirt(rack,0,0,0,i+8+index+(side>0?2:0),palette)
      }
      panel(room,lettering(side>0?'ESSENTIALS':'NEW IN',s.color),side*5.364,3.165,0,2.24,.415,-side*PI/2,true)
    }
  }
  // One planar reflection per room. The other barber bay has a framed print.
  const mx=3.4,my=barber?2.025:1.48,mh=barber?1.82:2.68,mz=barber?-5.73:-5.68
  box(g,walnut,mx,my,mz-.081,2.34,mh+.25,.138)
  const mirror=new Reflector(new T.PlaneGeometry(2.05,mh),{color:0xb5ada5,clipBias:.003,textureWidth:low?384:768,textureHeight:low?512:1024,multisample:0})
  mirror.position.set(mx,my,mz);room.add(mirror)
  for(const side of [-1,1]){
    box(g,gold,mx+side*1.098,my,mz,.125,mh+.16,.099)
    box(lit,'#ffedbf',mx+side*1.098,my,mz+.06,.041,mh,.022)
  }
  if(barber){
    box(g,walnut,-3.38,2.056,-5.813,1.49,1.99,.141)
    panel(room,poster(s,true),-3.38,2.056,-5.73,1.37,1.87)
    for(const sx of [-1,1])for(let i=0;i<6;i++)oval(lit,cream,-3.38+sx*.87,1.29+i*.3,-5.765,.059,.059,.055)
  }else{
    panel(room,lettering('MIRROR',s.color),mx,3.102,mz,1.62,.294,0,true)
    box(g,ink,-3.4,1.44,-5.026,2.46,2.88,1.7)
    for(let i=-9;i<=9;i++){
      const z=-4.119+.036*sin(i*1.8)
      form(g,i%2?brandColor:'#a9452e',[[.134,.104,.094],[1.76,.081,.073],[2.716,.077,.063]],-3.4+i*.119,0,z,12)
    }
    box(g,gold,-3.4,2.753,-4.02,2.42,.04,.044)
    panel(room,lettering('FITTING',s.color),-3.4,3.032,-4.06,1.95,.358,0,true)
  }
  // Window wall and the glazed street door.
  const entry=joint(front)
  box(entry,brandColor,0,2,6.034,11.8,4,.12)
  for(const s of [-1,1]){
    box(entry,ink,s*3,1.73,5.92,3.98,2.35,.13)
    for(let j=-1;j<=1;j++)box(entry,'#c7d9db',s*3+j*1.26,1.73,5.83,1.206,2.2,.05)
    for(let j=0;j<13;j++)box(entry,walnut,s*3,2.888-j*.077,5.77,3.91,.038,.104)
  }
  box(entry,walnut,0,1.33,5.85,1.72,2.66,.135)
  box(entry,'#879fa3',0,1.65,5.77,1.4,1.65,.053)
  box(entry,gold,.611,1.151,5.703,.049,.547,.088)
  finish(entry)
  panel(front,lettering('EXIT',s.color),0,2.97,5.81,1.433,.265,PI,true)
  finish(g)
  g.children[0].castShadow=false
  finish(lit)
  lit.children[0].material.dispose()
  lit.children[0].material=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  lit.children[0].castShadow=false
  const ambient=new T.HemisphereLight(0xffefd9,0xb99580,1.14)
  const key=new T.DirectionalLight(0xffe5c2,1.74)
  key.position.set(-3,6,4)
  key.castShadow=true
  Object.assign(key.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.35,far:25})
  key.shadow.mapSize.setScalar(low?512:1024)
  key.shadow.normalBias=.022
  scene.add(ambient,key)
  for(const [x,z,power,col] of [[0,-3.84,16,0xffe4b2],[-3,.6,14,0xffdba5],[3,.6,16,0xffebbf],[0,4.9,31,0xd3eeff]]){
    const l=new T.PointLight(col,power,6.2,2)
    scene.add(l);l.position.set(x,3.27,z);lamps.push(l)
  }
  return {chairs,front,mirror,dispose(){
    key.shadow.dispose()
    mirror.dispose()
    room.remove(mirror)
    mirror.geometry.dispose()
    for(const m of shadows){m.material.dispose();m.removeFromParent()}
    room.traverse(m=>{
      if(!m.isMesh)return
      m.geometry.dispose()
      m.material.map?.dispose()
      m.material.dispose()
    })
    room.removeFromParent()
    scene.remove(ambient,key,...lamps)
  }}
}
