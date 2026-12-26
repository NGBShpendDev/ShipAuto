import * as T from '../vendor/three.module.min.js'
import {rebuild,portraitMaps} from '../portraits.js'
import {detail,reachArm} from './performance.js'
import {conversation,sample,pepper,contact} from './exchange.js'
async function standalone(paints){
  const [{human},{initial},{palette},shapes]=await Promise.all([
    import('./people/human.js'),import('./people/catalog.js'),import('./people/surfaces.js'),import('./people/shapes.js')
  ])
  return {human,initial,shapes,paints:paints??palette()}
}

const {sin,cos,PI}=Math
// Coordinates on the two sides of the aisle. Distance along the circuit is
// measured in metres so both semicircles preserve the length of a stride.
// Leave the recording spot at (-19.6, -24) clear for the whole loop.
const r=1.22, straight=11.72, half=straight+PI*r
export function circuit(distance){
  const d=distance%(2*half),sign=d<half?1:-1
  const t=d%half,u=Math.max(0,(t-straight)/r)
  return [-24.05+sign*(straight/2-Math.min(t,straight)-r*sin(u)),
          -22+sign*r*cos(u),-PI/2-u+(sign<0?PI:0)]
}
// x, z, heading, role, frame, hair, top, dye, trousers, accessories
export const residents=[
 [-19.02,-28.11,-.105,'seller',0,9,4,7,4,{beard:3,beardDensity:73,beardColor:1,hairColor:1,age:72,build:64,brows:5,height:73,wrist:1,skin:1,cheeks:62,chin:58,jaw:65,bridge:65,eyeSize:48,iris:1,nose:60}],
 [-14.5,-28.35,-.4,'seller',1,4,1,3,2,{age:67,hairColor:2}],
 [-25.6,-28.3,.2,'seller',0,7,7,7,1,{beard:4,age:85,glasses:2}],
 [-14,-15.65,3.1,'seller',0,2,4,8,0,{beard:4}],
 [-19.1,-15.68,3.45,'seller',1,5,6,2,0,{hairColor:3}],
 [-25.6,-15.65,2.7,'seller',1,4,7,6,0,{age:77,hairColor:5}],
 [-9.66,-22,-1.57,'seller',0,0,0,2,1,{hat:1}],
 [-19.50,-26.425,3.035,'browse',1,15,10,0,8,{hairColor:1,ears:2,bag:true,age:43,height:70,brows:6,detail:1,makeup:0,eyeSize:40,skin:1,cheeks:65,iris:3,jaw:38,lips:57,shoes:3}],
 [-17.99,-26.18,-2.58,'browse',0,8,14,0,7,{bottomColor:1,age:78,hairColor:5,beardColor:5,beard:8,brows:5}],
 [-24.73,-26.16,-2.98,'browse',1,15,12,0,4,{bottomColor:6,age:55,bag:true,hairColor:3}],
 [-13.2,-26,3.62,'browse',0,1,2,1,1,{pack:1}],
 [-19.65,-17.95,.46,'browse',1,11,2,11,2,{hairColor:4,bag:true}],
 [-25.2,-17.82,-.34,'browse',0,0,4,2,0,{bottomColor:11,beard:4,age:62}],
 [-26.88,-19.04,-.88,'talk',0,16,10,8,2,{beard:3}],
 [-27.93,-18.46,2.3,'listen',1,13,9,0,4,{glasses:1,bag:true}],
 [-33.2,-23.06,-.79,'talk',1,4,1,3,0,{hairColor:2}],
 [-34.12,-22.31,2.27,'listen',0,0,2,6,1,{age:78,hairColor:5}],
 [-43.73,-25.98,-1.03,'talk',0,8,2,6,0,{beard:4,bottomColor:1}],
 [-44.91,-25.48,2.08,'listen',1,15,2,3,8,{bag:true}],
 [-54.95,-25.73,1.42,'seller',1,5,4,2,2,{ears:1}],
 [-52.8,-23.11,-1.73,'browse',0,2,1,8,0,{beard:4}],
 // The four walkers start on different sides of the loop.
 [2.2,0,0,'walk',1,11,8,0,4,{bag:true,hairColor:2,bottomColor:1}],
 [11.7,0,0,'walk',0,1,7,7,1,{pack:1,packColor:6,beard:4}],
 [half+3.28,0,0,'walk',1,13,14,0,7,{hairColor:1,bag:true}],
 [half+8.53,0,0,'walk',0,17,2,8,6,{glasses:1,beard:3,bottomColor:11}]
]
function parcel({box,line,finish,oval}){
  const bag=new T.Group()
  for(const side of [-1,1]){
    const x=side*.072
    line(bag,'#967047',[[x,-.17,-.09],[x*.5,-.06,-.055],[0,0,0],[x*.5,-.06,.055],[x,-.17,.09]],.005)
    box(bag,'#bc905c',x,-.315,0,.009,.317,.296)
    box(bag,'#d9b47f',0,-.315,side*.146,.145,.318,.007)
    box(bag,'#c39969',x,-.172,0,.011,.022,.299)
  }
  box(bag,'#56432a',0,-.197,0,.14,.008,.287)
  for(let i=0;i<7;i++)oval(bag,i%2?'#a63817':'#79912a',.04*cos(i*2),-.172,.035*(i-3),.043,.045,.045)
  return finish(bag)
}
function footfall(){
  const size=64,alpha=new Uint8Array(size*size*4)
  for(let j=0;j<size*size;j++){
    const r2=((j%size-31.5)**2+(Math.floor(j/size)-31.5)**2)/1024
    alpha[j*4+3]=Math.max(0,(1-r2)**3)*112
  }
  const map=new T.DataTexture(alpha,size,size)
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})
}
export async function crowd(paletteOverride,library){
  const {human,initial,shapes,paints}=library??await standalone(paletteOverride)
  const names=['Rrahman','Dren','Arben','Hana',null,'Nora','Ilir']
  const group=new T.Group()
  group.name='Gjlian • market patrons'
  const shadow=footfall(),plane=new T.PlaneGeometry(1.28,.89)
  const fruit=pepper()
  const maps=portraitMaps()
  const walkers=[]
  const people=residents.map(([x,z,yaw,role,frame,cut,top,topColor,bottom,extras],i)=>{
    const root=new T.Group(),seed=i*4.781+.36
    root.name=names[i]??role+' '+(i+1)
    const look={...initial('human'),frame,cut,top,topColor,bottom,
      hairColor:i%3,shoes:i%3,skin:[1,2,3,1,2][i%5],age:29+i*13%47,iris:i%5,brows:i%4,
      jaw:32+i*19%44,cheeks:29+i*21%42,nose:32+i*17%37,height:29+i*23%47,waist:40+i*9%31,
      chin:25+i*11%52,browHeight:29+i*13%41,eyeTilt:35+i*17%35,noseTip:26+i*7%46,lips:33+i*13%37,
      build:32+i*13%41,...extras}
    const body=new T.Group()
    root.add(body)
    const rig=human(body,look,seed,paints?.texture)
    rebuild(rig.rig,look,i,maps)
    const animate=detail(rig.rig,look,seed,[0,1,2,4,5,7,8,9,10,11,12,13,14,15,16,17,18,19,20].includes(i))
    const reach=i===0||i===7?reachArm(rig.rig,i===7):null
    const target=new T.Vector3()
    const seller=i===0
    const gaze=new T.Vector3()
    const pointOfInterest=new T.Vector3()
    root.traverse(o=>{
      if(!o.isSkinnedMesh)return
      o.boundingSphere=new T.Sphere(new T.Vector3(0,.99,0),1.26)
      o.frustumCulled=true
    })
    const floor=new T.Mesh(plane,shadow)
    floor.rotation.x=-PI/2
    floor.position.y=.016
    root.add(floor)
    const bag=extras.bag?parcel(shapes):null
    if(bag)root.add(bag)
    const walk=role==='walk'
    if(walk)walkers.push(root)
    group.add(root)
    const state={speed:walk?1.16:0,floor:()=>root.position.y}
    let sway=0,rate=0,distance=x
    function update(dt,time,focus,reply=0){
      const t=time+seed
      if(walk){
        const [nx,nz]=circuit(distance+.45)
        let gap=focus?Math.hypot(nx-focus.x,nz-focus.z):Infinity
        for(const other of walkers){
          if(other===root)continue
          gap=Math.min(gap,Math.hypot(nx-other.position.x,nz-other.position.z))
        }
        state.speed=1.16*T.MathUtils.smoothstep(gap,.24,.85)
        if(library?.occupied&&state.speed){
          const [x,z]=circuit(distance+state.speed*dt)
          if(library.occupied(x,z,.31))state.speed=0
        }
        distance+=state.speed*dt
      }
      const [px,pz,a]=walk?circuit(distance):[x,z,yaw]
      root.position.set(px,px<-47.8?.188:.145,pz)
      root.rotation.y=a
      const beat=conversation(i,time,seed)
      const attend=seller&&focus?reply:0
      if(attend){
        beat.speak+=attend*(1-beat.speak)
        beat.down*=1-.82*attend
        beat.answer+=.27*attend*(1+sin(t*5))
      }
      const {speak,answer,down,reach:amount}=beat
      state.lookYaw=beat.side*.37+.062*sin(1.71*t)
      let pose,tilt,pressure,turn
      if(reach){
        const pass=sample(beat.t)
        const S=T.MathUtils.smoothstep
        const close=(a,b)=>S(beat.t,a,a+.31)*(1-S(beat.t,b-.28,b))
        pressure=seller?close(1.64,6.43)+close(9.81,11.98):close(5.07,10.66)
        tilt=pass[3]*.42
        turn=.45*S(beat.t,7.1,8.58)*(1-S(beat.t,8.65,9.62))
        if(seller){
          fruit.position.set(pass[0],pass[1],pass[2])
          fruit.rotation.set(0,.13+turn,tilt,'ZXY')
        }
        const h=seller?.044:-.047
        target.set(pass[0]-sin(tilt)*h,pass[1]+cos(tilt)*h,pass[2])
        group.localToWorld(target)
        // Look to the person first, then lead the hands toward the sample.
        const other=residents[seller?7:0]
        gaze.set(other[0],seller?1.765:1.86,other[1])
        pointOfInterest.set(pass[0],pass[1],pass[2])
        gaze.lerp(pointOfInterest,down)
        if(attend)gaze.lerp(pointOfInterest.set(focus.x,focus.y+1.64,focus.z),attend)
        const bearing=Math.atan2(gaze.x-px,gaze.z-pz)-a
        state.lookYaw=T.MathUtils.clamp(Math.atan2(sin(bearing),cos(bearing))*.71,-.78,.78)
        beat.gaze=group.localToWorld(gaze)
      }
      state.pose=f=>{
        pose=f
        const l=f.limbs[0],hand=f.limbs[1]
        const gesture=speak*(.62+.38*sin(4.28*t))
        f.nod+=.12*answer+.036*speak*sin(4*t)+.29*down
        f.lean+=.042*answer+.051*gesture+.063*down
        if(role==='seller'||role==='talk'||role==='listen'){
          hand.elbow-=.38+.63*gesture
          hand.arm-=.11+.42*gesture
          hand.wrist+=.29*gesture*cos(3*t)
          l.elbow-=.15+.31*speak
          l.across-=.19*speak
        }else if(role==='browse'){
          if(!beat.paired)f.nod+=.18+.122*sin(t)
          f.lean+=.06
          hand.elbow-=.35+.45*gesture
          hand.arm-=.07+.44*gesture
        }
        if(reach){
          const gap=Math.abs(fruit.position.z-pz)
          const bend=amount*(.063+T.MathUtils.smoothstep(gap,.46,.9)*.71)
          f.lean+=bend
          // Counter-rotate at the neck as the torso leans. The shopper
          // alternates between the vendor's eyes and the sample in her hand.
          const focus=i===0?.072:-.024
          const pitch=focus+.239*down+.042*answer+.018*speak*sin(t*5.14)
          f.nod=pitch-f.lean+.012
          f.gaze-=amount*.08
          f.twist+=amount*.10
          hand.curl=.22+.68*pressure
          // Emphasize the price with the free hand, away from the produce.
          if(seller){
            l.arm-=.23*gesture
            l.elbow-=.55*gesture
            l.wrist+=.31*gesture
            l.curl=.18+.47*(1-gesture)
          }
        }
        if(bag){l.arm*=.44;l.elbow=-.16;l.spread=.208;l.curl=1.3}
      }
      rig.motion(dt,time,state)
      if(reach)reach(target,amount,root,pressure,seller,tilt,turn)
      animate(dt,t,beat,pose)
      if(bag){
        const palm=rig.bones.hand_l
        palm.updateWorldMatrix(true,false)
        root.worldToLocal(bag.position.setFromMatrixPosition(palm.matrixWorld))
        bag.position.y-=.082
        const goal=walk?-.31*pose.limbs[0].arm:.027*cos(t)+.085*amount
        for(let left=Math.min(.1,dt);left>0;left-=1/90){
          const h=Math.min(left,1/90)
          rate+=h*(45*(goal-sway)-5*rate)
          sway+=h*rate
        }
        bag.rotation.x=sway
        bag.rotation.z=.048*sin(t*2.5)+.06*amount
      }
    }
    update(0,0)
    return update
  })
  group.add(fruit)
  const shadeContact=contact(fruit,[group.children[0],group.children[7]])
  shadeContact()
  await Promise.all([paints?.ready(),maps.ready()])
  let time=0,replyAge=Infinity
  const pedestrians=group.children.filter((_,i)=>residents[i]&&residents[i][3]!=='seller')
  return {group,blocked(x,z,r){
    return pedestrians.some(({position:p})=>(x-p.x)**2+(z-p.z)**2<(r+.27)**2)
  },respond(){replyAge=0},update(dt,focus){
    group.visible=!focus||Math.hypot(focus.x+30,focus.z+22)<78
    if(!group.visible)return
    time+=dt
    replyAge+=dt
    const reply=T.MathUtils.smoothstep(replyAge,0,.34)*(1-T.MathUtils.smoothstep(replyAge,4.2,4.85))
    for(const pose of people)pose(dt,time,focus,reply)
    shadeContact()
  }}
}
