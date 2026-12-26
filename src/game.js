import {setupAccount,storage,accountActive,openAccount} from './home/account.js'
import {fly} from './flight.js'
import {advance as integrate,dynamics,offroad,settle,suspension,transmission,vanSpec} from './dynamics.js'
import {traffic} from './traffic.js'
import {overlaps as nearTraffic} from './lanes.js'
import {tires} from './tires.js'
import {rectangle,disc,contact as intersects} from './contacts.js'
import {solidWorld} from './solidWorld.js'
import {contactPatch,impacts} from './collision.js'
import {houseRank,label} from './home/social.js'
import {session,motorPool} from './home/session.js'
import {neighbourhoodLife} from './life/index.js'
import {hasResult} from './life/studio.js'
import {touring as createTouring} from './touring/index.js'
import {controller} from './ui/controller.js'
import {commands} from './ui/gamepad.js'
import {dashboard,objectiveIcon} from './ui/hud.js'
import {beginRadar,radarCar,endRadar} from './ui/radar.js'
import {announce,loading} from './ui/transitions.js'
import {gameInterface} from './ui/interface.js'
import {prefs} from './touring/prefs.js'
import {career} from './home/career.js'
import {workTarget} from './home/work.js'
import {estatePanel} from './home/panel.js'
import {property} from './home/property.js'
import {feedback} from './home/feedback.js'
import {bays,clearSpot,driveway,parkingSpot} from './home/parking.js'
import {drivingHands,passage} from './driver.js'
import {effect} from './foley.js'
import {traversal,findEdge} from './traversal.js'
import {melee} from './melee.js'
import {armory} from './weapons.js'
import {beams,mirrors} from './cockpit.js'
import * as T from 'three'
import {jumpSpeed,gravity} from './characters/maneuvers.js'
import {actor as createActor} from './characters/actor.js'
import {studio} from './characters/studio.js'
import {shops,entrance} from './shops/locations.js'
import {interior} from './shops/interior.js'
import {drawShops} from './shops/fronts.js'
import {current,loadProfiles} from './characters/profiles.js'
import {autoplay} from './phase4/autoplay.js'
import {campaign} from './phase4/campaign.js'
import {districts} from './phase4/districts.js'
import {fleet} from './phase4/vehicles.js'
import {fleet as models,nearest,touchesCar,placeCar} from './fleet.js'
import {roll} from './collection.js'
import {road,jobs,sin,cos,PI,hypot,angle,clamp,damp,min,max,abs} from './layout.js'
import {sound,footstep,unlock} from './foley.js'
import {contact} from './detail.js'
import {world} from './world.js'
import {streets} from './streets/index.js'
import {firstFrame,warm,prime} from './firstFrame.js'
import {steady} from './steady.js'
import {tempest} from './storm.js'
import {styleChain} from './touring/style.js'
import {windscreen} from './field/windshield.js'
import {cameraPass} from './optics.js'
const $=id=>document.getElementById(id),menu=$('menu'),canvas=$('game')
const url=new URL(location.href),low=url.searchParams.has('low')
const preview=url.searchParams.get('watch')==='1'
let savePlayer=()=>{}
await setupAccount(preview,()=>savePlayer())
let playback,touring,life
function exitPreview(){
 const back=new URL(location.href)
 back.searchParams.delete('watch')
 back.searchParams.delete('rate')
 location.replace(back)
}
const V=T.Vector3
const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,.055,780)
const renderer=new T.WebGLRenderer({canvas,antialias:!low,powerPreference:'high-performance'})
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1
const pace=steady()
function resize(){
 if(!prefs.steady)pace.reset()
 renderer.setPixelRatio(pace.scale*prefs.scale/100*min(devicePixelRatio,low?.8:1.5,Math.sqrt(3686400/(innerWidth*innerHeight))))
 renderer.setSize(innerWidth,innerHeight,false)
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
}
resize();onresize=resize
const glassRain=windscreen()
const renderView=cameraPass(renderer,low)
const w=await world(scene,renderer,low,loading)
const applyProperty=property(scene)
const map=districts(scene,w),{ground,blocked}=map
const street=streets(scene,renderer,w,low)
const vehicles=fleet(scene,w,ground)
const rearView=mirrors(renderer,scene,low,w.culling,()=>map.root),lightning=tempest(scene,w.sky),lighting=beams(scene),garage=[...w.cars,vehicles.cars.van.model]
const commuters=traffic(scene,garage,map,w.people.group),trails=tires(scene)
let smoke=0
let cockpit=false,night=false,eyeView=false,inspect=false,focusLens=0
function actor(look,tint){
 const a=createActor(scene,w.ape,look,tint)
 a.shadow=contact(a.root,1.15,.85,.87)
 return a
}
let profiles=loadProfiles()
const me=actor(current(profiles))
const damage=impacts(scene)
const hands=drivingHands(),transition=passage(me)
const guns=armory({scene,cast:w.cast,camera,map,garage,send,onReaction:(root,down)=>bout.react(root,down),onPlate:bull=>{if(!preview)progress.plate(bull)}})
const bout=melee(me.root,scene,w.people.group,(x,z)=>!blocked(x,z,.055,1,true)&&!(story.active?vehicles.overlaps(x,z,.055):touchesCar(w.cars,x,z,.055)),effect,()=>map.root.patrons||[])
function equip(id,animate=false){
 bout.cancel()
 eyeView=inspect=false
 if(id)transition.clear(riding)
 guns.equip(id,animate)
 me.root.visible=(!id||guns.shoulder)&&!riding
 if(!id){camTarget.copy(p);camTarget.y+=1.42;pitch=clamp(pitch,-.39,.94)}
}
function ready(){return !shopFloor&&!touring?.active&&!inHouse()&&!playback?.active&&!estate.active&&!story.open&&!story.frozen&&!wardrobe.active&&!menu.open&&!riding}
function atShop(){return map.name==='Gumnshita'&&dist(24,-11.7)<3.3}
const wardrobe=studio(w.ape,data=>{
 profiles=data
 me.wear(current(data))
 if(story.active){
  story.wear(me.look)
  homeSocket?.send({action:'wear',look:me.look})
 }
 else send({action:'wear',look:me.look})
})
let tracking=-1,shopFloor=null,shoppers=[]
function atCounter(){
 if(!preview&&ready()&&!air)return entrance(map.name,p)
}
function visit(store){
 if(shopFloor||transition.active||bout.locked||climb.pose||climb.height)return
 guns.release()
 equip(0)
 keys.clear()
 vel.setScalar(0)
 clearTimeout(lobbyTimer)
 if(shops[map.name][tracking]===store)tracking=-1
 shopFloor=interior({
  renderer,source:w.ape,low,wardrobe,customize,look:()=>me.look,
  profile:()=>profiles.profiles[profiles.active],xp:()=>progress.state.xp,
  pad:()=>pad.input,sensitivity:()=>prefs.sensitivity/100,shoppers:()=>shoppers,
  send:packet=>homeSocket?.send(packet),
  exit(){
   shopFloor=null
   keys.clear()
   if(map.name!==store.city||riding)return
   if(clear(store.x,store.z))p.set(store.x,ground(store.x,store.z),store.z)
   me.root.rotation.y=store.side*PI/2
   yaw=me.root.rotation.y-PI
   pitch=.16
   camTarget.copy(p);camTarget.y+=1.42
  }
 },store)
 document.exitPointerLock?.()
}
function customize(store=null,roomStage=store?.fitting){
 guns.release()
 if(wardrobe.active)return
 if(menu.open)menu.close()
 keys.clear()
 document.exitPointerLock?.()
 wardrobe.open(profiles,'Wardrobe',store,roomStage)
}
$('customize').onclick=()=>customize()
let selected=0
let car=w.car, wheels=w.wheels
const p=me.root.position,keys=new Set(),vel=new V(),camTarget=new V()
let yaw=0,pitch=.176,vy=0,air=0,wet=false,speed=0,steer=0,riding=false,driver=false,simTime=0,step=preview?0:Number(storage.gumnshitaStep)||0,notice=0,manual=0
function freePath(x,z,feet,r){
 return !solids.blocked(disc(x,z,r),feet)
}
const climb=traversal(map,me.root,freePath)
const standFloor=(x,z)=>ground(x,z)+climb.support(x,z)
function canClimb(){return !guns.active&&!bout.active&&!transition.active&&!air&&!climb.height&&ready()}
let roadStop=0,lastRoadPose=-1
let room=null,peers=new Map(),myId=0,seat=-1,lastPose=0
const solids=solidWorld(map,w.people,garage,commuters,peers,solidTraffic)
w.people.occupied=(x,z,r=.4)=>solidTraffic()&&commuters.hit(x,z,r)||
 (story.active?vehicles.overlaps(x,z,r):touchesCar(w.cars,x,z,r))
let social=null,homeSocket=null,campaignRoom=false,ownNight=false,exiting=false
const inHouse=()=>!!social?.space
const visiting=()=>inHouse()&&social.space!==myId
const hosting=()=>inHouse()&&social.space===myId
const locked=v=>visiting()||v?.owner&&v.owner!==myId
const syncPool=motorPool(scene,w.cars,garage,damage)
const lines=[]
let lobbyTimer
function pause(){
 if(estate.active)estate.close()
 guns.release()
 keys.clear()
 if(menu.open)menu.close()
 document.exitPointerLock?.()
}
function clearPeers(){
 for(const a of peers.values())a.dispose()
 peers.clear()
}
function endTutorialNetwork(){
 commuters.disconnect()
 clearTimeout(lobbyTimer)
 homeSocket?.close()
 homeSocket=room=null
 updateProperty(null)
 syncPool()
 campaignRoom=false
 selectVehicle(0)
 clearPeers()
}
function clearDialog(){
 notice=0
 lines.length=0
 $('dialog').replaceChildren()
}
function showLine(line=lines.shift()){
 const speaker=document.createElement('b'),en=document.createElement('small')
 speaker.textContent=line.speaker
 en.textContent=line.en
 en.lang='en'
 const sq=document.createElement('span')
 sq.lang='sq'
 sq.textContent=line.sq
 $('dialog').replaceChildren(speaker,en,sq)
 w.people.speak(line,simTime,speaker)
 notice=6
}
function exitPoint(v){
 const {x,z}=v.position
 for(const r of [1.57,2.44,3.22,4.08]){
  for(let i=0;i<12;i++){
   const a=v.rotation.y+PI+i*PI/6,u=x+r*cos(a),w=z-r*sin(a)
   if(freePath(u,w,.07,.31)&&solids.passage(v,u,w))return new V(u,ground(u,w),w)
  }
 }
}
function positionOnFoot(mine,leaving){
 if(leaving){
  const door=exitPoint(car)
  if(door){p.copy(door);return}
 }
 p.set(mine.x,ground(mine.x,mine.z),mine.z)
 // A restored save can put the actor at a vehicle centre or in a crowd.
 if(freePath(p.x,p.z,.07,.31))return
 for(const r of [1.62,2.65,3.25,4.4]) {
  for(let i=0;i<12;i++) {
   const a=mine.yaw+i*PI/6,x=mine.x+r*cos(a),z=mine.z-r*sin(a)
   if(freePath(x,z,.07,.31)){p.set(x,ground(x,z),z);return}
  }
 }
}
let previousStory
function applyCampaign(frame,mine,changed,reset){
 if(changed||reset)shopFloor?.leave()
 if(reset)progress.resetTrip()
 if(!preview){
  const current=story.state
  const baseline=current.mode==='private'?(previousStory?.epoch===current.epoch?previousStory:current):null
  progress.progress('campaign',current.quest.journal.length,false,baseline?.quest.journal.length)
  progress.radio(current.radio,baseline?.radio)
  previousStory=current
 }
 const previousSeat=seat
 const localDriver=mine.seat===0?mine.vehicle:null
 vehicles.sync(frame,localDriver,changed)
 if(reset)clearPeers()
 if(changed){
  resetDrive()
  equip(0)
  keys.clear()
  vel.setScalar(0)
  air=vy=manual=steer=speed=0
  if(mine.vehicle){
   const active=vehicles.cars[mine.vehicle]
   car=active.model;wheels=active.wheels
   if(car.cabin.drive)settle(car,wheels)
   board(mine.seat)
  }else{
   cockpit=false;riding=driver=false;seat=-1;me.root.visible=true
   me.root.rotation.y=mine.yaw
   positionOnFoot(mine,!reset&&previousSeat>=0)
  }
  if(reset)transition.clear(riding)
  else if(!mine.vehicle&&previousSeat>=0)transition.start(car,previousSeat,p,false)
  else if(!mine.vehicle)transition.clear(false)
  if(reset)yaw=riding?mine.yaw:mine.yaw-PI
  camTarget.copy(p);camTarget.y+=1.42
 }
 if(riding&&!driver)speed=mine.speed
 for(const [id,a] of peers)if(!frame.players.some(v=>v.id===id)){a.dispose();peers.delete(id)}
 for(const v of frame.players){
  if(v.id===mine.id)continue
  if(!peers.has(v.id)){
   const a=actor(v.look)
   a.root.position.set(v.x,ground(v.x,v.z),v.z)
   peers.set(v.id,a)
  }
  const peer=peers.get(v.id)
  if(peer.goal&&peer.goal.revision!==v.revision)peer.wear(v.look)
  peer.goal=v
 }
}
const story=campaign({
 away:()=>campaignRoom&&inHouse(),
 canBoard:id=>solids.passage(vehicles.cars[id].model,p.x,p.z),
 canExit:()=>!!exitPoint(car),
 joinHomes:(code,name,id)=>connect(code.replaceAll('-','').slice(0,24),name,id),
 preview,exitPreview,toggleAuto:()=>playback.toggle(),get auto(){return !!playback?.active},garage(){
  const {x,z}=car.position
  if(riding&&hypot(x+13.28,z)<1.85&&abs(speed)<=1.2)return {x,z,yaw:angle(0,car.rotation.y)}
 },
 worldMap:()=>touring.world(),
 neighbours:name=>touring.request(name||'desk'),hasResult:id=>hasResult(progress,id),recorded:id=>!!progress.state.recordings[id],
 onTrack:()=>{touring?.clear();tracking=-1},
 winSeries:course=>{if(!preview)progress.winSeries(course)},
 raceDriver:i=>w.people.group.getObjectByName(i?'Dren':'Luan'),
 raceTires:(d,dt,i)=>trails.trace(d,dt,wet,4+4*i),
 raceSound:level=>effect('tick',level),
 map,scene,paused:()=>!!shopFloor||touring?.active||estate.active||wardrobe.active,pause,clearDialog,endTutorialNetwork,apply:applyCampaign,canStart:()=>step>=jobs.length,
 look:()=>me.look,subtitle:line=>lines.push(line),
 notify(text){$('dialog').textContent=text;notice=3},
 pose(){
  const {x,z}=riding?car.position:p
  return {x,z,district:map.name,yaw:angle(0,riding?car.rotation.y:me.root.rotation.y),speed:riding?speed:vel.length(),air,
   ...(riding&&car.flight?{lift:car.flight.height,nose:car.rotation.x,bank:car.rotation.z}:{})}
 }
})
function resetDrive(){
 if(car.cabin.drive)settle(car,wheels)
 trails.reset()
}
function selectVehicle(id){
 resetDrive()
 selected=id;car=w.cars[id];wheels=car.wheels;speed=steer=0
}
const fx=feedback(scene,p,camera)
const progress=career({storage:preview?null:storage,step,onReward:event=>{
 fx.reward(event)
 if(event.after.level!==event.before.level)applyHome()
 if(estate.active)estate.refresh()
}})
savePlayer=()=>{if(!preview)progress.save()}
fx.show(progress.rank)
const propertyRank=()=>visiting()?houseRank(social.house):progress.rank
const applyHome=()=>applyProperty(propertyRank(),visiting()?social.house.color:progress.state.color)
applyHome()
const local=()=>hosting()||!room&&!story.active&&!preview
const inside=()=>map.name==='Gumnshita'&&p.x>-9&&p.x<1&&p.z>-14&&p.z< -6
const atHome=()=>map.name==='Gumnshita'&&p.x>=-19.5&&p.x<=5.5&&p.z>=-15.8&&p.z<=(p.x<-11.5?14:9)
const estate=estatePanel({preview,room:()=>social,visiting,socialAction,campaign:()=>!!story.state,
 career:progress,renderer,scene,cars:w.cars,actor:me.root,pause,home,customize,local,inside,atHome,
 inVillage:()=>map.name==="Gumnshita",renderDistrict:()=>renderView(scene,camera),
 riding:()=>riding,keys:()=>step>0,rest:()=>controls('KeyN'),manage,apply:applyHome})
$('manage').onclick=()=>estate.open('Home')
function openEstate(){
 if(!playback.active&&!story.frozen&&!story.open&&!wardrobe.active){
  estate.open(social?.roster.some(q=>q.incoming)?'Friends':!menu.open&&map.name==='Gumnshita'&&dist(-13.28,0)<3.3?'Garage':'Home')
 }
}
$('levelHud').onclick=openEstate
addEventListener('pagehide',()=>{if(driver&&!preview)progress.save()})
function manage(action,id){
 if(action==='park'&&storage.wallet&&!storage.wallet.cars.includes(models[id].id))return 'Buy a title first.'
 if(!local()||riding||!step||!atHome())return 'Manage cars on foot at your own home.'
 if(hosting()){
  homeSocket.sync()
  send({action:'home',op:action,model:id})
  return 'Updating garage…'
 }
 const {bays:slots}=progress.state
 if(action==='service'){
  if(progress.rank.tier<3)return
  w.cars.forEach((v,i)=>{if(slots.includes(models[i].id))repairCar(v)})
  return 'Stored cars repaired'
 }
 const spec=models[id],v=w.cars[id],current=slots.indexOf(spec.id)
 if(current<0&&action!=='park')return
 const slot=current>=0?current:slots.slice(0,progress.rank.tier).indexOf(null)
 if(slot<0)return 'Release a bay first.'
 const pose=action==='remove'?spec:action==='deliver'?driveway:bays[slot]
 if(!clearSpot(pose,id,w.cars,p,blocked))return 'Space occupied. Move clear and try again.'
 placeCar(v,pose);roll(v,0)
 Object.assign(v.cabin,{open:false,speed:0,steer:0,braking:false})
 slots[slot]=action==='remove'?null:spec.id
 progress.save()
 return spec.name+(action==='remove'?' returned to the village':action==='deliver'?' on the front drive':' parked in bay 0'+(slot+1))
}
function repairCar(v){
 damage.restore(v)
 if(room)send({action:'repair',vehicle:w.cars.indexOf(v)})
 else if(commuters.shared)homeSocket?.send({action:'repair',vehicle:campaignCar(v)})
}
function recover(){
 if(car.flight?.height)return message('Land before recovering the aircraft.')
 if(car.owner)return message('Step out and enter your home to return this car.')
 const spot=local()?parkingSpot(progress.state,models[selected]):models[selected]
 if(!clearSpot(spot,selected,w.cars,riding?null:p,blocked))return message('Parking spot occupied. Move clear and try again.')
 progress.resetTrip()
 message(models[selected].name+' returned to its parking spot.')
 repairCar(car)
 resetDrive()
 placeCar(car,spot)
 speed=steer=0
 roll(car,0)
}
function resetFleet(personal=local()){
 w.cars.forEach((v,i)=>{
  damage.restore(v);v.cabin.indicate(0);v.cabin.revision=0
  placeCar(v,personal?parkingSpot(progress.state,models[i]):models[i])
 })
 selectVehicle(0)
}
function home(defaultSpawn=false){
 climb.reset()
 progress.resetTrip()
 equip(0)
 if(riding)exit(true)
 transition.clear(false)
 p.set(-1.21,0,5.45);vel.setScalar(0);air=vy=0
 yaw=.209
 const spawn=defaultSpawn||!local()?0:progress.state.spawn
 if(spawn===1){p.set(-4,0,-7.42);yaw=0}
 if(spawn===2){p.set(-12.6,0,-1.94);yaw=-PI/2}
 if(touchesCar(w.cars,p.x,p.z,.31)){
  for(const [x,z] of [[-1.21,5.45],[-4,-7.42]]){
   if(!touchesCar(w.cars,x,z,.31)){p.set(x,0,z);break}
  }
 }
 me.root.rotation.y=PI+yaw;pitch=.092;camTarget.copy(p);camTarget.y+=1.42
}
if(!preview&&!url.hash)resetFleet()
home(!!url.hash)
const dist=(x,z)=>hypot(p.x-x,p.z-z)
function message(html,duration=4){$('dialog').innerHTML=html;notice=duration}
function advance(n){
 if(n<=step)return
 const [,,, ,speaker,sq,en]=jobs[n-1]
 if(!preview)progress.progress('village',n,false,room?step:0)
 step=n;if(!room&&!preview)storage.gumnshitaStep=step
 announce(n===jobs.length?'Village complete  /  Welcome home':'Village job '+n+' complete')
 if(!playback?.active&&step===jobs.length)lobbyTimer=setTimeout(()=>{
  if(!playback?.active&&step===jobs.length&&!story.active&&!story.open&&!menu.open&&!wardrobe.active&&!estate.active&&!touring.active)story.lobby()
 },6200)
 showLine({speaker,sq,en})
}
function near(){
 if(riding&&car.flight?.height)return false
 if(inHouse()&&step)return false
 const j=jobs[step]
 return j&&dist(j[2],j[3])<(step===4?1.85:step===3?4.5:step===0?1.08:2.55)&&(step>=3?riding:!riding)
}
function interact(){
 const store=atCounter()
 if(store&&!(story.active?story.action().near:near()))return visit(store)
 if(story.active)return story.interact()
 if(inHouse()){
  if(near())return socialAction('keys')
  if(!riding&&inside())return estate.open('Home')
  if(!riding&&dist(-13.28,0)<3.3)return estate.open('Garage')
  return vehicle()
 }
 if(!playback.active&&!riding&&inside()&&step)return estate.open('Home')
 if(!playback.active&&!riding&&dist(-13.28,0)<3.3)return estate.open('Garage')
 if(step>=jobs.length){clearTimeout(lobbyTimer);return story.lobby()}
 if(near()){
  if(step===4&&abs(speed)>1.2)return message('Stop the car in the garage first.')
  if(room)send({action:'step',step:step+1})
  else advance(step+1)
 }else vehicle()
}
function exit(reset=false){
 if(!riding)return
 if(car.flight?.height)return message('Land before getting out. Hold Shift to descend.')
 if(driver&&!preview)progress.save()
 const oldSeat=seat,door=exitPoint(car)
 if(door)p.copy(door)
 else if(!reset)return message('No space to get out. Move the car first.')
 resetDrive();cockpit=false;pitch=.14
 riding=driver=false;seat=-1;vel.setScalar(0);speed=0;me.root.visible=true
 transition.start(car,oldSeat,p,false)
 exiting=!!room
 send({action:'exit'})
}
function vehicle(){
 if(climb.height||climb.pose)return
 if(story.active)return story.seat()
 if(riding){if(abs(speed)>2.5)return message('Slow down to get out.');return exit()}
 const id=nearest(w.cars,p)
 if(id<0)return
 if(!step&&!visiting()&&!w.cars[id].owner&&!social?.keys)return message('The keys are on the low table in the tower house (kulla).')
 if(!solids.passage(w.cars[id],p.x,p.z))return message('Move to a clear side of the car.')
 if(room)return send({action:'enter',vehicle:id})
 selectVehicle(id)
 board(0)
}
function board(i){
 equip(0)
 if(!riding)transition.start(car,i,p,true)
 p.copy(car.position)
 cockpit=false
 eyeView=false;seat=i;riding=true;driver=i===0;air=vy=0;manual=0;vel.setScalar(0);me.root.visible=false
}
function syncControls(v){
 const c=v.cabin
 send({action:'controls',vehicle:w.cars.indexOf(v),lights:c.lights,open:c.open,signal:c.signal})
}
function controls(code){
 if(code==='KeyN'){if(!visiting()){setNight(!night);life.wait(night?1336:1122)}return}
 if(code==='KeyV'){
  if(!riding){
   if(transition.active||playback.active)return
   if(guns.active){
    guns.toggleView();me.root.visible=guns.shoulder
    return
   }
   inspect=false
   eyeView=!eyeView
   pitch=eyeView?.065:.176
   camTarget.copy(p);camTarget.y+=1.41
   return
  }
  cockpit=!cockpit;yaw=car.rotation.y;pitch=cockpit?.217:.18;manual=0
  return
 }
 const v=riding?car:garage.filter(v=>v.visible&&v.position.distanceTo(p)<3.8).sort((a,b)=>a.position.distanceTo(p)-b.position.distanceTo(p))[0]
 if(!v||riding&&!driver)return
 if(locked(v))return message('Only the owner can change this car.')
 const c=v.cabin
 if(v.flight?.height&&(code==='KeyG'||code==='KeyO'))return message('Land first.')
 if(code==='KeyG'){
  if(abs(c.speed)>.6)return message('Stop before repairing.',2)
  repairCar(v);message('Bodywork, glass and engine repaired.',2);return
 }
 const signal={KeyZ:-1,KeyX:1,KeyJ:2}[code]
 if(signal)c.indicate(c.signal===signal?0:signal)
 else if(code==='KeyO'){
  if(abs(c.speed)>1.5)return message('Stop to open the doors.',2)
  if(guns.active)c.toggleDoor()
  else transition.toggle(v,riding)
 }else{c.lights=!c.lights;autoLit=null}
 syncControls(v)
}
// Headlights come on once when the driver meets the dark, and go off by day
// only if they came on by themselves. L always has the last word.
let dim=false,dimCar=null,autoLit=null
function autoLights(){
 dim=w.sky.material.uniforms.practicals.value>(dim?.45:.6)
 const now=riding&&driver&&dim?car:null
 if(now===dimCar)return
 if(now&&!now.cabin.lights){now.cabin.lights=true;autoLit=now;syncControls(now)}
 else if(!now&&riding&&driver&&autoLit===car){car.cabin.lights=false;autoLit=null;syncControls(car)}
 dimCar=now
}
function updateCars(dt){
 damage.tick(dt)
 autoLights()
 let lit=null
 for(const v of garage){
  if(!v.visible)continue
  const c=v.cabin
  if(riding&&v===car&&driver){
   c.steer=steer;c.speed=speed
   if(Math.abs(c.signal)===1&&abs(speed)>1){
    if(-steer*c.signal>.61)c.turned=true
    if(c.turned&&abs(steer)<.15){c.indicate(0);syncControls(v)}
   }
   c.braking=!!c.drive?.braking||keys.has('Space')||speed*(key('KeyW')-key('KeyS'))<0
  }else if(!room&&!story.active){c.steer=c.speed=0;c.braking=false}
  v.flight?.animate(dt,riding&&v===car)
  const prev=c.blink
  c.update(dt,riding&&v===car&&cockpit)
  if(v===car&&riding&&c.signal&&prev!==c.blink)effect('tick',c.blink?1:.62)
  if(c.lights&&(!lit||v.position.distanceTo(p)<lit.position.distanceTo(p)))lit=v
 }
 transition.pose(dt,simTime,riding?car:null,seat,cockpit)
 hands(riding&&driver&&cockpit?car:null,simTime+me.root.id%5,transition.hand)
 for(const peer of peers.values())peer.passage?.pose(dt,simTime,peer.vehicle,peer.goal.seat)
 glassRain(riding?car:null,simTime,w.sky.material.uniforms,cockpit)
 lighting(lit)
}
function toggle(){
 guns.release()
 if(menu.open)return menu.close()
 if(playback.active)playback.manual()
 document.exitPointerLock?.()
 menu.showModal()
 interfaceUI.pauseSummary()
 keys.clear()
}
$('play').onclick=toggle;$('weather').onclick=()=>{wet=life.rain();toggle()}
$('home').onclick=()=>{if(room)socialAction('enter');else home();toggle()}
$('restart').onclick=()=>{if(room){location.href=location.pathname;return}step=0;if(!preview)storage.gumnshitaStep=0;resetFleet();home(true);toggle()}
addEventListener("pointerdown",unlock)
onkeydown=e=>{
 if(shopFloor)return
 if(accountActive()||interfaceUI.visible)return
 if(touring?.key(e))return
 if(e.isTrusted&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
  if(!inHouse()&&e.code==='KeyP'&&!estate.active&&!wardrobe.active&&(!story.open||playback.active||story.canAuto&&(e.target.tagName!=='INPUT'||e.target.type==='range'))){
   e.preventDefault()
   if(!e.repeat)playback.toggle()
   return
  }
  if(playback.active){
   if(['KeyW','KeyA','KeyS','KeyD','KeyE','KeyF','ArrowLeft','ArrowRight','Escape'].includes(e.code)&&!e.repeat&&!story.open&&e.target.tagName!=='SELECT'){
    playback.manual()
   }else{
    if(e.code==='Space'&&!e.repeat&&e.target===document.body){e.preventDefault();$('pauseRun').click()}
    return
   }
  }
 }
 if(e.isTrusted)unlock()
 if(estate.active){
  if(!e.repeat&&['Escape','KeyH'].includes(e.code)){e.preventDefault();estate.close()}
  return
 }
 if(story.open||wardrobe.active||e.repeat||e.ctrlKey||e.metaKey)return
 command(e,true)
}
function command(e,keyboard=false){
 if(e.code==='KeyQ'&&story.book&&!story.book.racing&&!(riding&&car.flight))return story.book.quick()
 if(!inHouse()&&(!preview||story.book)&&e.code==='KeyM'&&!story.busy)return story.routes()
 if(e.code==='KeyH')return openEstate()
 if(e.code==='KeyC')return customize()
 if(e.code==='Escape'){e.preventDefault();toggle();return}
 if(menu.open||story.busy)return
 if(climb.pose){
  if(keyboard)keys.add(e.code)
  if(e.code==='Space')climb.begin(yaw+PI)
  return
 }
 if(story.frozen&&e.code!=='KeyE'&&e.code!=='KeyF')return
 if(e.code==='KeyU'&&!preview&&!playback.active){
  touring.clear()
  tracking=tracking===1?-1:tracking+1
  const target=shops[map.name][tracking]
  return message(target?target.title+' · '+target.label+' · Follow the outlined radar icon':'Shop finder off',3)
 }
 if(e.code==='KeyB'&&atCounter())return visit(atCounter())
 if(keyboard)keys.add(e.code)
 if(ready()){
  if(bout.locked)return
  if(e.code==='Digit3'&&!air&&!transition.active){
   if(!bout.active)equip(0)
   return bout.toggle()
  }
  if(bout.active){
   if(e.code==='KeyK')return bout.command('punch')
   if(e.code==='KeyJ')return bout.command('kick')
   if(e.code==='KeyL')return bout.command('block')
   if(e.code==='KeyX')return bout.command('dodge',key('KeyA')||pad.input?.x<0?-1:1)
   if(e.code==='KeyV'||e.code==='Space')return
   if(e.code==='Digit0')return bout.toggle()
   if(['KeyF','KeyO','KeyE'].includes(e.code))bout.cancel()
  }
  if(['Digit1','Digit2','Digit0'].includes(e.code))return equip(Number(e.code.slice(-1)),true)
  if(guns.active){
   if(e.code==='KeyR')return guns.reload()
   if(e.code==='KeyK')return guns.trigger()
   if(e.code==='KeyB'&&atShop()){guns.refill();message('Ammunition replenished.',2);return}
  }
 }
 if(['KeyO','KeyL','KeyV','KeyN','KeyZ','KeyX','KeyJ','KeyG'].includes(e.code))return controls(e.code)
 if(e.code==='KeyE'&&!(riding&&car.flight?.height))interact()
 if(e.code==='KeyF')vehicle()
 if(e.code==='KeyT')wet=life.rain()
 if(e.code==='KeyR'&&!story.active&&(!room||driver))recover()
 if(e.code==='Space'&&!riding&&!air){
  if(canClimb()&&climb.begin(yaw+PI)){
   eyeView=inspect=false
   vel.setScalar(0)
   return
  }
  vy=jumpSpeed;air=.002
 }
}
onkeyup=e=>{keys.delete(e.code);if(e.code==='KeyL')bout.command('release')}
onblur=()=>{keys.clear();inspect=false;guns.release();bout.command('release')}
canvas.oncontextmenu=e=>e.preventDefault()
// Keep the original focus angle on each press. A wheel or trackpad lets
// the player inspect details at the stall while holding the same button.
let inspectionFov=24,focusAngle=24
canvas.addEventListener('wheel',e=>{
 if(touring?.lens.active){e.preventDefault();touring.lens.key(e.deltaY>0?'ArrowRight':'ArrowLeft');return}
 if(!eyeView||!inspect||!ready())return
 e.preventDefault()
 const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1)
 inspectionFov=clamp(inspectionFov+delta*.032,10,38)
},{passive:false})
canvas.onmousedown=e=>{
 if(touring?.lens.active){if(!e.button)touring.tick(0,true);return}
 if(bout.active&&ready()){
  if(e.button===0)bout.command('punch')
  if(e.button===2)bout.command('block')
  return
 }
 if(eyeView&&ready()&&e.button===2){inspectionFov=24;inspect=true}
 if(!guns.active||!ready())return
 if(e.button===0)guns.trigger()
 if(e.button===2)guns.aim(true)
}
addEventListener('mouseup',e=>{if(e.button===2){inspect=false;guns.aim(false);bout.command('release')}})
menu.oncancel=e=>{e.preventDefault();menu.close()}
canvas.onclick=()=>!touring?.lens.active&&!playback.active&&canvas.requestPointerLock?.()?.catch(()=>{})
document.addEventListener('pointerlockchange',()=>{if(!shopFloor&&!touring.active&&!playback.active&&!document.pointerLockElement&&!estate.active&&!menu.open&&!wardrobe.active&&!story.open&&!story.frozen)toggle()})
onmousemove=e=>{
 if(shopFloor)return
 if(touring.active||playback.active&&e.isTrusted)return
 if(estate.active||story.open||wardrobe.active||menu.open||(!document.pointerLockElement&&!(e.buttons&3)))return
 yaw-=clamp(e.movementX,-150,150)*.003*(playback.active?1:prefs.sensitivity/100)*(1-.51*guns.zoom)
 pitch=clamp(pitch+e.movementY*.0023*(prefs.flip?-1:1)*prefs.sensitivity/100*(1-.51*guns.zoom),guns.active?-1.38:-.39,guns.active?1.38:.94);manual=2.25
}
const key=c=>{
 if(keys.has(c))return 1
 const state=pad.input
 if(!state||playback.active)return 0
 if(c==='ShiftLeft')return Number(state.down.has(!riding?'circle':car.flight?'l1':'r1'))
 if(c==='Space')return Number(riding&&state.down.has('circle'))
 if(c==='KeyQ')return Number(riding&&state.down.has('r1'))
 return 0
}
// Auto play solves static swept arcs. Manual multiplayer uses the room's
// collision bodies only after its first authoritative traffic frame.
function solidTraffic(){return !playback?.active&&(commuters.shared||!room&&story.state?.mode!=='private')}
function clear(x,z,pad=0){
 return freePath(x,z,air+climb.height+.07,.31+pad)
}
function walk(dt,forward,side){
 if(climb.pose){
  const done=climb.step(dt,forward)
  if(done)footstep(false)
  me.shadow.material.opacity=climb.pose?0:.82
  me.shadow.position.y=.033
  me.motion(dt,simTime,{speed:0,traversal:climb.pose})
  return
 }
 const mag=hypot(forward,side),target=mag?(bout.active?bout.speed:key('ShiftLeft')||key('ShiftRight')?6.9:2.92)/max(1,mag):0
 const x=side*cos(yaw)-forward*sin(yaw),z=-forward*cos(yaw)-side*sin(yaw)
 const intentYaw=mag?angle(me.root.rotation.y,Math.atan2(x,z)):0
 // Shorten the first step into a reversal, then push off the new support leg.
 const push=air||bout.active?target:target*(.62+.38*cos(intentYaw))
 const k=air?3:mag?10:14
 vel.x=damp(vel.x,x*push,k,dt)
 vel.z=damp(vel.z,z*push,k,dt)
 if(bout.active&&!bout.speed){
  vel.x=bout.slide*cos(yaw)
  vel.z=-bout.slide*sin(yaw)
 }
 const prevX=p.x,prevZ=p.z
 if(vel.x||vel.z){
  const {pose,hit,corner}=solids.move(disc(p.x,p.z,.31),air+climb.height+.07,vel.x*dt,vel.z*dt)
  p.x=pose.x;p.z=pose.z
  if(corner)vel.setScalar(0)
  else if(hit){
   const inward=min(0,vel.x*hit.nx+vel.z*hit.nz)
   vel.x-=inward*hit.nx;vel.z-=inward*hit.nz
  }
 }
 const motion=hypot(p.x-prevX,p.z-prevZ)/dt
 let turn=0
 if(!bout.active&&(mag||motion>.16)){
  const heading=motion>.16?angle(me.root.rotation.y,Math.atan2(p.x-prevX,p.z-prevZ)):intentYaw
  const steerTo=mag&&abs(intentYaw)>1.7?intentYaw:heading
  turn=clamp(steerTo*15,-10,10)
  me.root.rotation.y+=turn*dt
 }
 if(climb.height&&!climb.support(p.x,p.z)){
  if(climb.exit(p.x,p.z,vel)){
   air+=climb.height
   climb.leave()
  }else{
   p.x=prevX;p.z=prevZ
   vel.setScalar(0)
  }
 }
 if(air){vy-=gravity*dt;air=max(0,air+vy*dt);if(!air)vy=0}
 p.y=standFloor(p.x,p.z)+air
 me.shadow.position.y=.033-air
 me.shadow.material.opacity=.82/(1+air*4)
 if(transition.active&&!motion&&!air)return
 if(guns.active){
  me.root.rotation.y=yaw+PI
  turn=0
 }
 const contactNow=guns.move(me,dt,simTime,{speed:motion,combat:bout.pose,turnRate:turn,headingError:guns.active||bout.active?0:intentYaw,intentYaw:guns.active||bout.active?0:clamp(intentYaw,-1.3,1.3),floor:climb.height?standFloor:ground,vertical:vy,airborne:air>0,clearance:air},pitch)
 if(contactNow)street.steps.contact(p,me.root.rotation.y,motion,map,simTime)
 if(contactNow)footstep(abs(p.x-road(p.z))>4.3&&(p.z>9||p.z< -16||p.x>15))
}
function footprint(x,z,yaw,pad=0){
 const spec=car.spec||vanSpec
 const body=rectangle(x,z,yaw,spec.width+2*pad,spec.length+2*pad)
 body.car=car
 return body
}
function driveBlocked(x,z,a,pad=0){
 return solids.blocked(footprint(x,z,a,pad),.1)
}
function campaignCar(v){return v===vehicles.cars.van.model?'van':v===w.car?'hatchback':v.spec.id}
function crash(x,z,a,speed,spec,body){
 const npc=body.traffic
 const impact=contactPatch(x,z,a,speed,spec.width,spec.length,(u,v,r)=>
  intersects(disc(u,v,r),body)&&(body.car||true))
 const strike=(v,u,d,force,main)=>{
  if(commuters.shared&&npc&&main)return
  if(room)send({action:'impact',vehicle:w.cars.indexOf(v),x:u,z:d,force})
  else if(commuters.shared)homeSocket?.send({action:'impact',vehicle:campaignCar(v),x:u,z:d,force})
  else damage.hit(v,u,d,force,main)
 }
 strike(car,impact.x,impact.z,abs(speed),true)
 if(impact.other){
  const v=impact.other,pos=v.worldToLocal(car.localToWorld(new V(impact.x,0,impact.z)))
  strike(v,clamp(pos.x,-1,1),clamp(pos.z,-2.6,2.6),abs(speed)*.83,false)
 }
}
let bumps=0
function drivetrain(){
 const spec=car===vehicles.cars.van.model?vanSpec:(car.spec??models[0])
 const axles=wheels.map(w=>w.position.z)
 return car.cabin.drive=dynamics(spec,max(...axles)-min(...axles))
}
function airspace(x,z,h,r){
 if(h<2.25&&(blocked(x,z,r,h+.08)||solidTraffic()&&commuters.hit(x,z,r)))return false
 return !garage.some(v=>{
  if(!v.visible||v===car||abs((v.flight?.height||0)-h)>2.35)return false
  const reach=v.flight?v.spec.flight.span*.5:(v.spec?.length??4.62)*.5
  return hypot(x-v.position.x,z-v.position.z)<r+reach
 })
}
function cityClear(x,z,h,r){return !blocked(x,z,r,h+.04,true)}
function pilot(dt,forward,side,d){
 const q=car.position,x=q.x,z=q.z,a=car.rotation.y
 const lift=key('KeyQ')-max(key('ShiftLeft'),key('ShiftRight'))
 if(lift>0&&car.cabin.open)car.cabin.open=false
 if(!fly(car,d,dt,{pedal:forward,side,lift,brake:key('Space')},ground,airspace,map.name==='Gumnshita'?undefined:cityClear))return false
 speed=d.speed;steer=d.steer
 if(cockpit)yaw+=car.rotation.y-a
 if(!preview)progress.drive(car.spec.id,hypot(q.x-x,q.z-z))
 return true
}
function drive(dt,forward,side){
 const q=car.position,d=car.cabin.drive||drivetrain()
 if(driver){
  if(story.book?.racing?.field)story.book.contact(car,d,dt)
  if(!car.flight||playback.active||transition.active||!pilot(dt,forward,side,d))groundDrive(dt,forward,side,d,q)
 }else{
  d.speed=speed
  transmission(d,dt,abs(speed)>.5?.45:0)
 }
 p.copy(q)
 if(manual<=0){
  const offset=transition.active&&!cockpit&&!playback.active&&abs(speed)<.35?transition.side*.96:0
  yaw+=angle(yaw,car.rotation.y+offset)*(1-Math.exp(-4.2*dt))
 }
}
// Free-roam style chains. Only the person at the wheel scores.
const chain=styleChain(),chainHud=$('styleChain')
let chainBumps=0
function flair(dt,d){
 if(preview||!prefs.style||touring.stats.id){chain.clear();chainBumps=bumps;return}
 const close=[],body=footprint(car.position.x,car.position.z,car.rotation.y,.85)
 const vx=-sin(car.rotation.y)*speed,vz=-cos(car.rotation.y)*speed
 if(abs(speed)>5&&solidTraffic())for(const v of commuters.flow?.cars||[]){
  if(abs(v.x-body.x)>8||abs(v.z-body.z)>8)continue
  if(!intersects(body,rectangle(v.x,v.z,v.yaw,v.spec.width,v.spec.length)))continue
  close.push({id:v.slot,relative:hypot(vx+sin(v.yaw)*(v.speed||0),vz+cos(v.yaw)*(v.speed||0))})
 }
 const result=chain.advance(dt,{speed,slide:d.slide,rough:d.rough,limit:d.spec.limit,impact:bumps>chainBumps,close})
 chainBumps=bumps
 if(result?.banked)progress.recordStyle(result.banked)
 else if(result?.lost){$('dialog').textContent='Impact · style chain lost';notice=2}
}
function chainMeter(){
 const show=riding&&driver&&chain.active
 if(chainHud.hidden===show)chainHud.hidden=!show
 if(!show)return
 chainHud.children[0].textContent=chain.points
 chainHud.children[1].textContent=chain.label+(chain.multiplier>1?'  ×'+chain.multiplier.toFixed(1):'')
 chainHud.children[2].style.transform='scaleX('+chain.left+')'
}
function groundDrive(dt,forward,side,d,q){
  const spec=d.spec,b=car.rotation.y
  if(playback.active){
   // Preserve the turning radius and stopping distances of the route solver.
   const old=speed
   steer=damp(steer,-side,8.5,dt)
   const tune=(car.spec??models[0])
   if(car.cabin.health===0)speed=damp(speed,0,4,dt)
   else speed+=dt*forward*(forward*speed<0?14:tune.accel*(1-.006*car.cabin.damage))
   speed=damp(speed,0,key('Space')?6:forward?.21:1.07,dt)
   speed=clamp(speed,-8,tune.limit*(1-.006*car.cabin.damage))
   d.speed=speed;d.steer=steer;d.delta=steer*.36;d.lat=d.lock=d.spin=d.slip=d.slide=0
   d.braking=!!key('Space');d.yawRate=steer*speed/(2.83+abs(speed)*.26)
   d.ax=clamp((speed-old)/dt,-10,10);d.ay=speed*d.yawRate
   transmission(d,dt,abs(forward))
  }else{
   const grade=(ground(q.x-sin(b),q.z-cos(b))-ground(q.x+sin(b),q.z+cos(b)))*.5
   const input={pedal:forward,turn:-side,brake:key('Space'),hand:!car.flight&&(key('ShiftLeft')||key('ShiftRight')),
    rough:offroad(map.name,q.x,q.z),grade,damage:car.cabin.damage,wet}
   integrate(d,dt/2,input);integrate(d,dt/2,input)
   speed=d.speed;steer=d.steer
  }
  const a=b+d.yawRate*dt
  const vx=-sin(a)*speed-cos(a)*d.lat,vz=-cos(a)*speed+sin(a)*d.lat
  const move=solids.move(footprint(q.x,q.z,b),.1,vx*dt,vz*dt,a-b)
  const {pose,hit}=move
  if(!preview){
   progress.drive(spec.id,hypot(pose.x-q.x,pose.z-q.z))
   if(map.name==='Gumnshita'&&hypot(pose.x+13.28,pose.z)<1.85&&abs(speed)<1.2)progress.park()
  }
  q.x=pose.x;q.z=pose.z
  if(cockpit)yaw+=pose.yaw-b
  car.rotation.y=pose.yaw
  if(hit){
   const {nx,nz,body}=hit,{x,z,yaw:heading}=move.impact,npc=body.traffic
   const inward=min(0,vx*nx+vz*nz)
   const impact=move.glide?-inward:hypot(speed,d.lat)
   if(impact>.2)bumps++
   if(impact>3&&!playback.active)pad.rumble()
   if(npc&&impact>.2&&commuters.shared){
    homeSocket?.send({action:'trafficHit',slot:npc.slot,force:min(43,impact)})
   }
   if(npc&&impact>.2||impact>=2.8)commuters.react(x,z,npc?.slot,impact)
   if(impact>=2.8&&!body.person)crash(x,z,heading,speed<0?-impact:impact,spec,body)
   // Resolve in world space and return the surviving tangent to the tyres.
   const bounce=body.person||impact<1?0:.14
   const rx=(vx-inward*nx)*move.glide-bounce*inward*nx
   const rz=(vz-inward*nz)*move.glide-bounce*inward*nz
   d.ax=-Math.sign(speed)*min(15,impact*2)
   d.speed=speed=-rx*sin(heading)-rz*cos(heading)
   d.lat=-rx*cos(heading)+rz*sin(heading)
   d.yawRate=0
  }
  suspension(d,dt,car,wheels,ground)
  trails.trace(d,dt,wet)
  if(!playback.active){pad.feel(d,performance.now());flair(dt,d)}
}
const eyes=new V(),view=new V(),forwardV=new V()
let boom=3.93,sprintLens=0,roofLift=0,rushLens=0,pull=0,glance=0
function cameraStep(dt){
 street.steps.head.step(dt,air>0)
 const inside=riding&&cockpit
 sprintLens=damp(sprintLens,riding||guns.active?0:clamp(vel.length()-3,0,3.9),5,dt)
 focusLens=damp(focusLens,eyeView&&inspect?1:0,10,dt)
 focusAngle=damp(focusAngle,inspect?inspectionFov:24,10,dt)
 camera.userData.inspection=eyeView&&focusLens>.04?focusLens:0
 const rush=riding&&prefs.speedLens?clamp((abs(speed)-7)/34,0,1):0
 rushLens=damp(rushLens,rush*rush*(3-2*rush),2.4,dt)
 const lens100=prefs.lens/100
 const fov=inside?Math.round(10*min(96,(73+5*rushLens)*lens100))*.1:guns.active?65-25*guns.zoom:eyeView?52-Math.round((52-focusAngle)*10*focusLens)*.1:Math.round(10*min(82,(52+sprintLens+14*rushLens)*lens100))*.1
 if(camera.fov!==fov){camera.fov=fov;camera.near=inside?.022:.055;camera.updateProjectionMatrix()}
 if(guns.active||eyeView){
  roofLift=0
  camera.position.copy(p);camera.position.y+=1.64
  camera.rotation.set(-pitch,yaw,0,'YXZ')
  if(prefs.headMotion&&eyeView&&!guns.active)street.steps.head.apply(camera,yaw,1-focusLens)
  if(guns.shoulder){
   // Retract toward the eye before the camera passes through scenery.
   view.set(.54,.12,1.86-.62*guns.zoom).applyQuaternion(camera.quaternion)
   for(let i=1;i<=20;i++){
    eyes.copy(p).addScaledVector(view,i/20);eyes.y+=1.64
    if(blocked(eyes.x,eyes.z,.115,eyes.y-ground(eyes.x,eyes.z)))break
    camera.position.copy(eyes)
   }
  }
  camera.updateMatrixWorld();w.sky.position.copy(camera.position)
  return
 }
 if(inside){
  const c=car.cabin
  eyes.copy(c.eye)
  if(seat%2)eyes.x*=-1
  if(seat>=2)eyes.z+=.63
  // Looking back from the seat shows only trim. Use the rear window instead.
  const rear=!!key('KeyB')
  if(rear)eyes.set(0,c.eye.y+.06,(car.spec?.length??4.62)/2+.12)
  car.localToWorld(camera.position.copy(eyes))
  const turn=clamp(angle(car.rotation.y,yaw),-1.52,1.52)
  yaw=car.rotation.y+turn
  if(manual<=0)pitch=damp(pitch,.217,4,dt)
  camera.quaternion.copy(car.quaternion)
  camera.rotateY(rear?PI:turn);camera.rotateX((rear?-.09:-pitch)+c.shake*.044*sin(simTime*57))
  camera.updateMatrixWorld();w.sky.position.copy(camera.position)
  return
 }
 pull=damp(pull,riding&&prefs.speedLens?clamp((car.cabin.drive?.ax||0)*.075,-.55,.7):0,3.2,dt)
 const back=riding&&key('KeyB')?PI:0,look=yaw+back
 const side=riding?0:.53,distance=riding?(car.flight?9.4:6.45)+abs(speed)*(prefs.speedLens?.026:.044)+pull-1.33*sin(PI*transition.phase):3.93
 eyes.set(p.x+side*cos(yaw),p.y+(riding?1.52:1.41),p.z-side*sin(yaw))
 camTarget.lerp(eyes,1-Math.exp(-dt*17))
 view.set(sin(look)*cos(pitch),sin(pitch),cos(look)*cos(pitch))
 let reach=distance
 for(let r=.25;r<distance;r+=.12){
  const x=camTarget.x+view.x*r,z=camTarget.z+view.z*r,y=camTarget.y+view.y*r
  if(blocked(x,z,.13,y-ground(x,z))||ground(x,z)>y-.2){reach=max(.22,r-.14);break}
 }
 // Retract immediately for walls and ease back out after clearing them.
 if(back!==glance){glance=back;boom=reach}
 boom=min(reach,damp(boom,reach,5.8,dt))
 const lens=camera.position.copy(camTarget).addScaledVector(view,boom)
 // Anticipate a car crossing the shoulder camera. Keep the near plane
 // above its roof even when a frame lands midway through the crossing.
 let lift=0,minimum=0
 if(!riding&&boom>1.2&&commuters.flow){
  for(const v of commuters.flow.cars){
   if(abs(v.x-lens.x)>5||abs(v.z-lens.z)>5||!nearTraffic(v,lens.x,lens.z,1.35))continue
   const roof=v.spec.height?v.spec.height+.25:v.spec.id==='velour'||v.spec.id==='moor'?2.36:2.08
   const clearance=ground(v.x,v.z)+roof-lens.y
   lift=max(lift,clearance)
   if(nearTraffic(v,lens.x,lens.z,.24))minimum=max(minimum,clearance)
  }
 }
 roofLift=riding?0:max(minimum,damp(roofLift,lift,lift>roofLift?14:5,dt))
 lens.y+=roofLift
 camera.lookAt(camTarget);if(riding)camera.rotateZ(car.cabin.shake*.025*sin(simTime*51));camera.updateMatrixWorld()
 w.sky.position.copy(camera.position)
}
const ctx=$('map').getContext('2d'),display=dashboard()
function hud(){
 const session=story.frame
 const route=session&&story.book?.HUD(session.job,story.gate)
 let job=route?route.job:session?session.job:inHouse()&&step?null:jobs[step]
 if(!session&&!riding&&job&&step>=3){
  const closest=playback.active?w.cars[selected]:w.cars.reduce((a,b)=>a.position.distanceToSquared(p)<b.position.distanceToSquared(p)?a:b)
  const {x,z}=closest.position
  job=[job[0],'Press F to enter a car, then '+(step===3?'drive to the ridge':'return to the garage'),x,z]
 }
 const action=session?story.action():null
 const contract=!campaignRoom&&room&&social&&!inHouse()&&!session&&map.name==='Gumnshita'&&
  workTarget(p,riding,riding?speed:vel.length(),!estate.active&&!menu.open&&!wardrobe.active&&!document.hidden,notifyHome)
 const detour=contract||touring.hud(job,shops[map.name][tracking])
 if(detour)job=detour.job
 const title=detour?detour.title:session?(route?.title||story.state.quest.active?.title):['Homecoming','At Fadil’s','In the pasture','The long road','The long road'][step]
 $('title').textContent=title||'Welcome home'
 const finished=session?story.state.quest.completed.length+(story.state.radio?.chapter||0):step
 const total=session?5+(story.book?.chapterCount??20):jobs.length
 $('jobIndex').textContent=route||detour||finished===total?'':String(finished+1).padStart(2,'0')+' / '+String(total).padStart(2,'0')
 $('titleSq').lang=detour||route&&job?'en':'sq'
 $('titleSq').textContent=job?job[0]:'Mirë se erdhe'
 $('objective').textContent=job?job[1]:session?(story.book?'M  ·  Choose a route or return to the story':'Family tape complete  •  Free roam'):'Garage return complete  •  Start the campaign'
 display.drive(riding,car,speed,driver,seat,story.self?.vehicle)
 $('location').textContent=map.name!=='Gumnshita'?map.name:p.z< -72?'Ridge · Kodra':abs(p.x-road(p.z))<4?'Road · Rruga':p.x>15?(p.z<0?'Fadil’s · Te Fadili':'Pasture · Kullota'):'Yard · Oborri'
 display.tips(riding?(driver?'driver':'passenger'):guns.active?'weapon':bout.active?'melee':inHouse()?'home':eyeView?'eye':'walk',pad.active)
 const nearby=nearest(w.cars,p)
 $('prompt').innerHTML=near()?'<kbd>E</kbd> &nbsp; '+['Take keys','Talk to Fadil','Call the dog','Check in','Park'][step]:riding?'':nearby>=0?'<kbd>F</kbd> &nbsp; Enter '+w.cars[nearby].spec.name+' &nbsp; <kbd>O</kbd> Doors &nbsp; <kbd>L</kbd> Lights':''
 if(!session)$('cargo').textContent=''
 if(session){
  const cargo=session.vehicles.find(v=>v.cargo)
  $('location').textContent=session.district
  $('cargo').textContent=cargo?'Speaker aboard · '+cargo.id:''
  $('prompt').innerHTML=action.text?(action.run?'<kbd>'+(action.key||'E')+'</kbd> &nbsp; ':'')+action.text:''
 }else if(step===jobs.length&&(nearby<0||riding))$('prompt').innerHTML='<kbd>E</kbd> &nbsp; Start campaign'
 if(!session&&!riding&&!near()){
  if(inside()&&step)$('prompt').innerHTML='<kbd>E</kbd> &nbsp; Manage home'
  if(dist(-13.28,0)<3.3)$('prompt').innerHTML='<kbd>E</kbd> &nbsp; Manage garage'
 }
 if(inHouse()){
  $('title').textContent=visiting()?'Visiting '+label(social.house):'Your home'
  if(step)$('objective').textContent=visiting()?'H · View garage or end visit':'H · Manage garage or invite friends'
 }
 if(!riding&&nearby>=0&&locked(w.cars[nearby])&&!near())$('prompt').textContent='F · Ride along in '+w.cars[nearby].spec.name
 if(climb.pose){
  $('prompt').innerHTML=climb.pose.name==='hang'?'<kbd>W</kbd> Pull up &nbsp; <kbd>S</kbd> Drop':''
 }else if(canClimb()){
  const edge=findEdge(map,p,yaw+PI,freePath)
  if(edge)$('prompt').innerHTML='<kbd>Space</kbd> &nbsp; '+(edge.vault?'Vault':'Grab ledge')
 }
 if(guns.active&&atShop())$('prompt').innerHTML='<kbd>B</kbd> Refill ammunition'
 if(!preview&&!playback.active){
  const store=atCounter(),target=shops[map.name][tracking]
  if(target)$('location').textContent=target.title+' · '+Math.round(dist(target.x,target.z))+' m'
  if(store){
   const busy=session?action.near:near()
   $('prompt').innerHTML=(busy?$('prompt').innerHTML+' &nbsp; <kbd>B</kbd>':'<kbd>E</kbd>')+' &nbsp; Enter '+store.title+' · '+store.label
  }
 }
 if(riding&&car.flight){
  const f=car.flight
  $('location').textContent=(f.height?'Flight':'Ground')+' · '+f.height.toFixed(1)+' m AGL'
  if(driver)$('tips').innerHTML='<kbd>Q</kbd> Rise &nbsp; <kbd>Shift</kbd> Land &nbsp; <kbd>Space</kbd> Brake &nbsp; <kbd>V</kbd> View'
  if(f.blocked)$('prompt').textContent=f.height?'Obstacle · Rise or turn away':'Taxi to open ground for takeoff'
 }
 if(pad.active){
  $('levelHud').querySelector('kbd').hidden=riding
  const labels={E:'✕',F:'△',B:'L3',O:'□',Space:riding?'○':'□',Q:'R1',Shift:'L1',V:'R3',W:'LS ↑',S:'LS ↓'}
  for(const k of document.querySelectorAll(riding&&car.flight?'#prompt kbd,#tips kbd':'#prompt kbd')){
   if(labels[k.textContent])k.textContent=labels[k.textContent]
  }
  const objective=$('objective')
  const label=objective.textContent.replace(/\b(E|F|M|Y|H)\b|\bI(?=\s*·)/g,k=>({E:'✕',F:'△',M:'↑',I:'Create',Y:'↓',H:'←'})[k])
  if(objective.textContent!==label)objective.textContent=label
 }else if($('levelHud').querySelector('kbd').hidden)$('levelHud').querySelector('kbd').hidden=false
 if(riding&&car.cabin.health===0)$('prompt').textContent='Engine stalled · repairing'
 const show=job&&!guns.active&&(detour||!(session?action.near===true:near()))
 if(show){
  const target=new V(job[2],ground(job[2],job[3])+(route?.height||2.16),job[3]).project(camera)
  const type=objectiveIcon({detour,session,route,step,riding,job,gate:session&&story.gate,action:story.state?.quest.active?.objective.action})
  const range=dist(job[2],job[3])
  display.marker(target,route?.flight?hypot(range,(car.flight?.height||0)-route.height):range,type)
 }else display.marker(null)
 beginRadar(ctx,p,yaw)
 map.radar(ctx,true)
 story.book?.radar(ctx)
 if(map.name==='Gumnshita'){
  ctx.fillStyle='#8bead0'
  ctx.beginPath()
  for(const [x,z] of [[-7,-9],[-7,-12],[-4,-14.5],[-1,-12],[-1,-9],[-3,-9],[-3,-11],[-5,-11],[-5,-9]])ctx.lineTo(x,z)
  ctx.fill()
  ctx.fillRect(-17,-2.6,6,5.2);ctx.fillStyle='#264744'
  for(let i=0;i<3;i++)ctx.fillRect(-16,-1.8+i*1.4,4,.75)
  for(const {x,z} of bays.slice(0,propertyRank().tier))ctx.fillRect(x-1.2,z-2.8,2.4,5.6)
 }
 if(!session)for(const model of w.cars){
  if(!model)continue
  radarCar(ctx,model,model.owner===myId?'#ffce77':model.owner?'#74cfdf':'#dde7e6')
 }
 else for(const {model,cargo} of Object.values(vehicles.cars)){
  if(model.visible)radarCar(ctx,model,cargo.visible?'#ffb545':'#dde7e6')
 }
 touring.radar(ctx)
 if(!preview)drawShops(ctx,map.name,p,yaw,tracking)
 for(let a of peers.values()){ctx.fillStyle='#74cfdf';ctx.beginPath();ctx.arc(a.root.position.x,a.root.position.z,1.9,0,2*PI);ctx.fill()}
 endRadar(ctx,p,yaw,job)
}
const requested=new Set()
playback=autoplay({
 preview,story,p,clear,exitPreview,driveBlocked,
 get shared(){return !!room||story.state?.mode==='private'},
 get driver(){return driver},
 get vehicle(){return car},
 get tutorialCar(){return w.cars[selected]},
 get near(){return near()},
 prepare(){
  pause()
  if(guns.active)equip(0)
  clearTimeout(lobbyTimer)
  requested.clear()
 },
 notify(text){$('dialog').textContent=text;notice=5},
 get riding(){return riding},get step(){return step},get talking(){return notice>0||lines.length>0},
 controls:()=>({p,yaw,carYaw:car.rotation.y,speed,steer,air,bumps}),
 input:{
  hold(code){requested.add(code)},
  tap(code){
   dispatchEvent(new KeyboardEvent('keydown',{code}))
   dispatchEvent(new KeyboardEvent('keyup',{code}))
  },
  flush(){
   for(const code of keys)if(!requested.has(code))dispatchEvent(new KeyboardEvent('keyup',{code}))
   for(const code of requested)if(!keys.has(code))dispatchEvent(new KeyboardEvent('keydown',{code}))
   requested.clear()
  },
  look(turn){dispatchEvent(new MouseEvent('mousemove',{buttons:1,movementX:Math.round(-turn/.003)}))}
 }
})
let last=performance.now(),frames=0,accumulator=0

function simulate(dt){
  if(shopFloor)return
  playback?.tick(dt)
  if(touring.active||estate.active||menu.open||wardrobe.active||story.open||playback.active&&story.frozen)return
  simTime+=dt;manual-=dt;notice-=dt
  if(notice<=0){if(lines.length)showLine();else $('dialog').textContent=''}
  if(key('ArrowLeft')||key('ArrowRight')){yaw+=dt*2.14*(key('ArrowLeft')-key('ArrowRight'));manual=2}
  let f=key('KeyW')-key('KeyS'),s=key('KeyD')-key('KeyA')
  const input=!playback.active&&pad.input
  if(input){
   f=clamp(f+(riding?input.gas-input.reverse:-input.y),-1,1)
   s=clamp(s+input.x,-1,1)
   if(input.rx||input.ry){
    const scale=dt*prefs.sensitivity/100
    yaw-=input.rx*scale*2.65*(1-.51*guns.zoom)
    pitch=clamp(pitch+input.ry*scale*1.85*(prefs.flip?-1:1),guns.active?-1.38:-.39,guns.active?1.38:.94)
    manual=2.25
   }
  }
  if(story.active)vehicles.tick(dt)
  commuters.tick(dt,simTime,p,riding,wet,story.state?.mode==='solo'&&story.book?.racing||touring.closed,life.day.minute)
  if(!story.frozen){
   if((climb.pose||climb.height)&&(!climb.valid||riding||inHouse()||playback.active))climb.reset()
   if(bout.active&&!ready())bout.cancel()
   bout.tick(dt,yaw+PI)
   if(riding)drive(dt,f,s);else walk(dt,f,s)
   if(f||s){
    const door=atCounter()
    if(door&&Math.abs((p.x-door.bx)*door.forward-(p.z-door.bz)*door.side)<.58&&
       (p.x-door.bx)*door.side+(p.z-door.bz)*door.forward<1.16&&
       vel.x*door.side+vel.z*door.forward<-.35)return visit(door)
   }
   touring.tick(dt)
  }
  if(transition.active){
   if(!riding&&manual<=0&&!playback.active&&transition.phase<.72){
    yaw+=angle(yaw,car.rotation.y+transition.side*1.04)*(1-Math.exp(-6*dt))
   }
   if(!riding&&(vel.length()>.3||air>0))transition.clear(false)
   else transition.update(dt,simTime,riding,cockpit)
  }
  cameraStep(dt)
}
function frame(now){
 if(frames>=2)pad.poll(now)
 if(interfaceUI.visible&&frames>=5){last=now;requestAnimationFrame(frame);return}
 const elapsed=clamp((now-last)/1000,.0001,.15)
 // Adapt only while the world is on show, before anything draws this frame.
 if(prefs.steady&&frames>30&&!shopFloor&&!document.hidden&&!touring.active&&!estate.active&&!wardrobe.active&&!story.busy&&pace.sample(now-last))resize()
 last=now
 const rate=playback?.rate??1
 sound(riding?car.cabin.drive:null,wet,!rate||!!shopFloor||interfaceUI.visible||touring.active||estate.active||menu.open||story.open||wardrobe.active||document.hidden,cockpit,story.book?.nearRival||commuters.nearby,life.audio)
 if(wardrobe.active)wardrobe.frame(elapsed,now/1000)
 if(shopFloor){
  story.tick(now/1000)
  homeSocket?.sync()
  shopFloor?.frame(elapsed)
  frames++
  requestAnimationFrame(frame)
  return
 }
 if(!touring.active&&!menu.open&&!wardrobe.active&&!story.open||room||story.active||playback.active){
  // Playback spends more fixed physics ticks per render, never longer strides.
  const before=simTime
  if(playback.active){
   accumulator+=elapsed*rate
   while(accumulator>=1/60&&playback.active&&playback.rate){simulate(1/60);accumulator-=1/60}
  }else{
   accumulator=0
   const dt=min(elapsed,.07),steps=Math.ceil(dt*60)
   for(let i=0;i<steps;i++)simulate(dt/steps)
  }
  const dt=simTime-before
  const day=life.advance(interfaceUI.visible?0:dt,{home:inHouse(),night})
  if(day){night=day.night;wet=day.wet}
  story.tick(now/1000)
  w.detail.keys.visible=!step&&!story.active;w.update(simTime,dt,p,wet,ground,night,day?.minute);map.update(dt,p,wet,night,story.state?.quest.active?.objective.id);network(dt);updateCars(dt)
  street.update(map,simTime,p)
  lightning(dt,camera,{shown:prefs.flashes&&!inHouse(),thunder:clap=>effect('thunder',clap.level*(riding&&cockpit||inHouse()?.45:1))})
  life.draw(dt,simTime,inHouse(),playback.active||interfaceUI.visible)
  commuters.draw(p,w.sky.material.uniforms.night.value,yaw,cockpit,damage,w.sky.material.uniforms.rain.value,canvas.height)
  smoke=trails.draw(dt,map.name,night,canvas.height)
  guns.tick(dt,simTime,vel.length(),ready())
  fx.tick(dt)
  if(frames++%3===0){hud();chainMeter()}
  if(estate.active)estate.draw(now)
  else if(!wardrobe.active){
   const mirrored=rearView(riding&&cockpit?car:null,simTime)
   const pooled=map.name==='Gumnshita'?w.puddles(camera):street.reflect(camera)
   const reflected=mirrored||pooled
   const autoUpdate=scene.matrixWorldAutoUpdate
   touring.beforeRender()
   const viewCamera=touring.lens.active?touring.lens.camera:camera
   const hideSelf=(eyeView||touring.lens.active)&&me.root.visible
   if(hideSelf)me.root.visible=false
   try{
    // The mirror just updated all world matrices for this simulation tick.
    if(reflected)scene.matrixWorldAutoUpdate=false
    w.culling.prepare(viewCamera,true,map.root)
    renderView(scene,viewCamera,w.sky.material.uniforms)
   }finally{
    scene.matrixWorldAutoUpdate=autoUpdate
    w.culling.restore()
   }
   touring.afterRender(canvas)
   if(hideSelf)me.root.visible=true
   story.book?.afterRender(canvas);guns.draw(renderer)
  }
  if(frames===1)interfaceUI.ready()
 }
 requestAnimationFrame(frame)
}
life=neighbourhoodLife({
 scene,map,p,story,career:progress,pose:()=>({camera:yaw,riding}),
 occupied:w.people.occupied
})
touring=createTouring({life,effect,camera,
 map,scene,p,story,career:progress,clear,pause,resize,
 disabled:()=>preview||playback.active||inHouse()||!!story.book?.racing,
 needsKeys:()=>!story.active&&!step&&!social?.keys,
 busy:()=>!!shopFloor||story.busy||story.open||menu.open||estate.active||wardrobe.active,
 scope:()=>story.active?'campaign'+story.state.epoch:'village',
 pose:()=>({x:p.x,z:p.z,camera:yaw,armed:guns.active||bout.active,yaw:car.rotation.y,speed,bumps,slide:car.cabin.drive?.slide||0,height:car.flight?.height||0,walkSpeed:vel.length(),car:riding&&driver?car:null,riding,now:simTime}),
 cars:()=>story.frame?story.frame.vehicles.map(v=>({...v.pose,name:v.id})):
  w.cars.filter(v=>v.visible).map(v=>({x:v.position.x,z:v.position.z,name:v.spec.name})),
 untrackShop(){tracking=-1},
 say(text){$('dialog').textContent=text;notice=4},
 line(line){lines.push(line)}
})
window.ship={me,p,get traffic(){return commuters.flow},cars:w.cars,get car(){return car},scene,camera,renderer,get stats(){return {
 shop:shopFloor?.stats??null,
 altitude:riding?car.flight?.height||0:0,trafficShared:commuters.shared,trafficStop:roadStop,smoke,rpm:car.cabin.drive?.rpm,gear:car.cabin.drive?.gear,slide:car.cabin.drive?.slide,
 social,auto:playback.active,rate:playback.rate, xp:progress.state.xp,level:progress.rank.level,tier:progress.rank.tier,
 life:{...life.day,live:life.live,news:life.news,projects:story.state?.radio?.support?.length||0},tour:touring.stats,radio:story.book?.progress,bumps,completed:(story.state?.quest.completed.length??0)+(story.state?.radio?.chapter??0),finished:playback?.finished,campaign:story.active,district:map.name,objective:story.state?.quest.active?.objective.id,
 epoch:story.state?.epoch,vehicle:story.self?.vehicle??(riding?car.spec.id:null),frames,step,riding,driver,speed,seat,cockpit,eyeView,night,transition:transition.phase,renderScale:pace.scale,style:chain.points,fov:camera.fov,damage:car.cabin.damage,signal:car.cabin.signal,weapon:guns.stats,melee:bout.stats,traversal:climb.pose,platform:climb.height,joints:me.joints,peers:peers.size,simTime,air,yaw,wet}}}
const interfaceUI=gameInterface({progress,resize,story,touring,toggle,preview,step:()=>step,shared:()=>!!room||story.state?.mode==='private',indoor:inHouse})
let padAim=false
function releasePad(){
 if(!padAim)return
 padAim=inspect=false
 guns.aim(false)
 bout.command('release')
}
const pad=controller({
 title:()=>interfaceUI.visible,
 auto:()=>playback.active,takeOver:()=>playback.manual(),
 release:releasePad,
 shop:input=>shopFloor?.control(input),
 play(input){
  const {pressed,down}=input
  if(pressed.has('options'))return toggle()
  if(playback.active){
   if(pressed.has('square'))return $('pauseRun').click()
   if(pressed.has('left')||pressed.has('right')){
    const rate=$('playback').querySelector('select')
    if(!rate.disabled)rate.selectedIndex=clamp(rate.selectedIndex+(pressed.has('right')?1:-1),0,rate.options.length-1)
    return
   }
   if(pressed.size||Math.hypot(input.x,input.y)>.22||input.gas>.15||input.reverse>.15)playback.manual()
   return
  }
  if(story.open||story.busy||wardrobe.active||estate.active||menu.open||touring.active)return
  if(touring.lens.active){
   if(pressed.has('down'))touring.tick(0,true)
   else if(pressed.has('circle'))touring.lens.close()
   else if(pressed.has('left')||pressed.has('right'))touring.lens.key(pressed.has('left')?'ArrowLeft':'ArrowRight')
   return
  }
  if(pressed.has('create')||pressed.has('touch'))return touring.world()
  if(!down.has('l2')||!ready())releasePad()
  else if(!padAim){
   padAim=true
   if(bout.active)bout.command('block')
   else if(guns.active)guns.aim(true)
   else if(eyeView){inspect=true;focusAngle=inspectionFov}
  }
  if(!pressed.size)return
  const codes=commands(input,{riding,flight:!!car.flight,weapon:guns.active,melee:bout.active,context:life.context()})
  for(const code of codes){
   const event={code,target:document.body}
   if(!touring.key(event))command(event)
   if(shopFloor||estate.active||wardrobe.active||story.open||menu.open)break
  }
 }
})
cameraStep(0)
await firstFrame(renderer,scene,camera,renderView.target)
// Behind the travel cover, build the next district's shaders under its own
// lights and upload its geometry. The current district stays on screen.
const district=o=>['Gumnshita','Prishtina','Gjlian'].includes(o.name)
map.warm=async(group,from)=>{
 street.ready(group)
 const enter=()=>{
  const was=[from.visible,group.visible]
  from.visible=false;group.visible=true
  return ()=>{[from.visible,group.visible]=was}
 }
 if(await warm(renderer,scene,camera,renderView.target,scene,{enter,skip:o=>o!==group&&o.parent===scene&&(o===from||district(o))})&&!low){
  const leave=enter()
  try{prime(renderer,scene,camera,{x:220})}finally{leave()}
 }
}
last=performance.now()
frame(last+16)
// The title screen is idle time. Cars, people and the far side of the
// village get their shaders now, not when the player first turns around.
warm(renderer,scene,camera,renderView.target,scene,{skip:o=>o.parent===scene&&!o.visible&&district(o),slice:4}).then(()=>{
 if(!low&&interfaceUI.visible&&!document.hidden&&map.name==='Gumnshita')prime(renderer,scene,camera,{span:260,z:-50})
}).catch(()=>{})

function send(obj){room?.send(obj)}
function notifyHome(text){
 if(estate.active)estate.notice(text)
 else{$('dialog').textContent=text;notice=5}
}
function socialAction(op,to){
 if(op==='account')return openAccount()
 if(op==='rejoin'&&!room&&storage.wallet?.room){
  url.hash=storage.wallet.room
  history.replaceState(null,'',url)
  resetFleet(false);home(true);connect(storage.wallet.room)
  return
 }
 if(op==='share')return $('share').onclick()
 if(op==='quit'){location.href=location.pathname+location.search;return}
 if(op==='session'){estate.close();return $('campaignMenu').click()}
 if((op==='enter'||op==='accept')&&(story.frozen||map.name!=='Gumnshita'||riding))return notifyHome('Return to Gumnshita on foot.')
 homeSocket?.send({action:'home',op,to})
}
function clearVisit(){
 touring?.clear()
 if(driver)progress.save()
 progress.resetTrip()
 clearTimeout(lobbyTimer)
 clearPeers()
 clearDialog()
 keys.clear()
 transition.clear(false)
 riding=driver=cockpit=exiting=false
 seat=-1;air=vy=manual=0;vel.setScalar(0)
 equip(0)
 syncPool()
 selectVehicle(0)
 for(const v of w.cars){
  damage.restore(v)
  Object.assign(v.cabin,{lights:false,open:false,revision:0,braking:false,speed:0,steer:0})
  v.cabin.indicate(0)
  v.visible=true
 }
 vehicles.cars.van.model.visible=false
 for(const v of Object.values(vehicles.cars))v.cargo.visible=false
 $('cargo').textContent=''
}
function setNight(value){
 night=value
 $('time').textContent=night?'22:16':'18:42'
}
function updateProperty(next){
 const before=social
 const changed=(before?.visit??0)!==(next?.visit??0)
 const guest=visiting()
 social=next
 if(visiting()){
  if(!guest)ownNight=night
  setNight(next.house.night)
 }else if(guest)setNight(ownNight)
 if(next&&next.own.bays.some((id,i)=>progress.state.bays[i]!==id)){
  progress.state.bays=next.own.bays.slice()
  progress.save()
 }
 const count=next?.roster.filter(q=>q.incoming).length
 if(count)$('levelHud').dataset.invites=count
 else delete $('levelHud').dataset.invites
 document.body.classList.toggle('inHouse',inHouse())
 if(changed){
  clearVisit()
  if(estate.active&&!(hosting()&&estate.tab==='Friends'))estate.close()
  if(menu.open)menu.close()
 }
 applyHome()
 if(estate.active)estate.refresh(changed?'':$('estate').querySelector('output')?.textContent)
 return changed
}
function syncDamage(v,pose,scope){
 const c=v.cabin
 if(c.damageScope!==scope){
  if(c.damage)damage.restore(v)
  c.revision=0;c.damageScope=scope
 }
 if((pose.revision||0)===(c.revision||0))return
 const previous=c.revision||0,hits=pose.impacts||[]
 const append=previous===pose.revision-1&&hits.length>1
 if(!append||!hits.length)damage.restore(v)
 for(const h of (append?hits.slice(-1):hits)){
  damage.hit(v,h.x,h.z,h.force,(!!previous||riding&&v===car)&&v.position.distanceTo(p)<34)
 }
 c.revision=pose.revision
}
function readTraffic(frame){
 if(!frame||frame.city!==map.name)return
 if(frame.damage&&frame.key!==map.name+'/'+story.state?.epoch)return
 commuters.receive(frame)
 if(frame.damage){
  for(const [id,pose] of Object.entries(frame.damage)){
   const model=vehicles.cars[id]?.model
   if(model)syncDamage(model,pose,frame.key)
  }
 }
 const stop=frame.stop
 if(!stop||stop.id<=roadStop)return
 roadStop=stop.id
 if(!driver||hypot(car.position.x-stop.x,car.position.z-stop.z)>8)return
 car.position.x=stop.x;car.position.z=stop.z;car.rotation.y=stop.yaw
 speed=stop.speed
 if(car.cabin.drive)Object.assign(car.cabin.drive,{speed,lat:0,yawRate:0})
 p.copy(car.position)
}
function connect(code,name,cousin){
 roadStop=0;lastRoadPose=-1
 commuters.disconnect()
 campaignRoom=name!==undefined
 let stamp='',initial=true
 const player={
  look:()=>me.look,
  registration:()=>({cousin,name:name??profiles.profiles[profiles.active].name,bays:progress.state.bays,
   keys:!!(Number(storage.gumnshitaStep)||progress.state.credits.village.includes(0))}),
  profile:()=>({ledger:storage.wallet?.revision,xp:progress.state.xp,spawn:progress.state.spawn,color:progress.state.color,night:visiting()?ownNight:night})
 }
 homeSocket=session(code,campaignRoom,player,(state,id)=>{
  myId=id
  if(state.notice)return notifyHome(state.notice)
  if(state.keys){
   progress.progress('village',1)
   if(!Number(storage.gumnshitaStep))storage.gumnshitaStep=1
   return
  }
  if(!campaignRoom&&storage.wallet)storage.wallet.room=code
  shoppers=state.shoppers||[]
  const key=JSON.stringify(state.social)
  const moved=stamp!==key&&updateProperty(state.social)
  stamp=key
  if(moved){shopFloor?.leave();commuters.disconnect()}
  readTraffic(state.traffic)
  if(campaignRoom&&!inHouse()){
   if(moved){
    room=null
    step=Number(storage.gumnshitaStep)||0
    previousStory=story.state
    story.resumeHome()
    story.wear(me.look)
   }
   return
  }
  room=homeSocket
  $('crew').textContent=state.players.length+' / 4'
  if(inHouse())step=social.keys||visiting()?1:0
  else if(moved||initial)step=state.step
  else if(step!==state.step)advance(state.step)
  initial=false
  const mine=state.players.find(v=>v.id===id)
  if(!mine)return
  if(moved){
   p.set(mine.x,ground(mine.x,mine.z),mine.z)
   yaw=mine.yaw-PI;pitch=.16
   me.root.rotation.y=mine.yaw
   camTarget.copy(p);camTarget.y+=1.42
   lastPose=-1
  }
  syncPool(state.cars)
  if(!w.cars[selected]||!riding&&w.cars[selected]!==car)selectVehicle(0)
  state.cars.forEach((pose,i)=>{
   if(!pose)return
   const v=w.cars[i]
   syncDamage(v,pose,'village/'+social.space)
   if(pose.lights!==undefined){
    v.cabin.lights=pose.lights;v.cabin.open=pose.open;v.cabin.indicate(pose.signal||0)
   }
   if(driver&&selected===i)return
   Object.assign(v.cabin,{speed:pose.speed,steer:pose.steer||0,braking:!!pose.braking})
   const travel=hypot(v.position.x-pose.x,v.position.z-pose.z)
   placeCar(v,pose)
   roll(v,Math.sign(pose.speed)*travel)
   if(riding&&selected===i)speed=pose.speed
  })
  if(mine.seat<0)exiting=false
  if(!exiting&&mine.seat!==seat&&mine.seat>=0){
   selectVehicle(mine.vehicle)
   board(mine.seat)
   if(moved){
    yaw=car.rotation.y
    transition.clear(true)
    camTarget.copy(p);camTarget.y+=1.42
   }
  }
  for(let [id,a] of peers)if(!state.players.some(v=>v.id===id)){a.dispose();peers.delete(id)}
  for(let v of state.players){
   if(v.id===myId)continue
   if(!peers.has(v.id))peers.set(v.id,actor(v.look))
   const peer=peers.get(v.id)
   if(peer.goal && peer.goal.revision!==v.revision)peer.wear(v.look)
   peer.goal=v
  }
 },text=>{
  const away=inHouse()
  shoppers=[]
  shopFloor?.leave()
  commuters.disconnect()
  homeSocket=room=null
  updateProperty(null)
  if(campaignRoom){
   if(away)story.resumeHome()
  }else{
   if(!away)clearVisit()
   $('crew').textContent='SOLO'
   $('restart').textContent='Replay story'
   step=Number(storage.gumnshitaStep)||0
   resetFleet();home()
  }
  notifyHome(text)
 })
 if(!campaignRoom){room=homeSocket;$('restart').textContent='Leave room'}
}
function network(dt){
 homeSocket?.sync()
 if(!dt||!room&&!story.active)return
 if(campaignRoom&&homeSocket&&!room&&story.frame&&simTime-lastRoadPose>.047){
  const cars=story.frame.vehicles.map(({id,pose})=>({id,x:pose.x,z:pose.z,yaw:pose.yaw,speed:pose.speed||0,lift:pose.lift}))
  homeSocket.send({action:'roadPose',minute:life.day.minute,city:map.name,epoch:story.state.epoch,stop:roadStop,cars,
   driver:driver?campaignCar(car):null,foot:!riding,x:p.x,z:p.z,yaw:car.rotation.y,speed,lift:car.flight?.height})
  lastRoadPose=simTime
 }
 if(room&&simTime-lastPose>.047){
  send({action:'move',minute:life.day.minute,stop:roadStop,lift:car.flight?.height,nose:car.rotation.x,bank:car.rotation.z,traversal:climb.pose,platform:climb.height,combat:bout.pose,weapon:guns.active,zoom:guns.zoom,loading:guns.loading,pitch,steer,braking:car.cabin.braking,x:p.x,z:p.z,yaw:riding?car.rotation.y:guns.active?yaw+PI:me.root.rotation.y,speed:riding?speed:vel.length(),air:climb.pose?p.y-ground(p.x,p.z):air})
  lastPose=simTime
 }
 for(const a of peers.values()){
  const g=a.goal
  const target=g.seat>=0?(vehicles.cars[g.vehicle]?.model||w.cars[g.vehicle]):null
  if(target!==a.vehicle||a.place!==g.seat){
   if(!a.passage)a.passage=passage(a,true)
   if(target&&a.place<0&&target.position.distanceTo(a.root.position)<4.5)a.passage.start(target,g.seat,a.root.position,true)
   else if(!target&&a.vehicle&&a.vehicle.visible)a.passage.start(a.vehicle,a.place,new V(g.x,ground(g.x,g.z),g.z),false)
   else a.passage.clear(!!target)
   a.vehicle=target;a.place=g.seat
  }
  a.passage?.update(dt,simTime,!!target,false)
  a.root.visible=g.seat<0&&!shoppers.some(q=>(campaignRoom?q.cousin:q.id)===g.id)&&!(campaignRoom&&!inHouse()&&social?.roster.some(q=>q.cousin===g.id&&q.space))
  a.root.position.lerp(new V(g.x,ground(g.x,g.z)+g.air+(g.platform||0),g.z),g.traversal?1:1-Math.exp(-dt*16))
  const headingError=angle(a.root.rotation.y,g.yaw)
  const turnRate=headingError*(1-Math.exp(-dt*14))/dt
  a.root.rotation.y+=turnRate*dt
  if(target||a.passage?.active){a.weaponRig?.(null);a.gesture=null;continue}
  guns.move(a,dt,simTime,{speed:g.speed,traversal:g.traversal,combat:g.combat,turnRate,headingError,airborne:!g.traversal&&g.air>0,clearance:Math.max(0,a.root.position.y-ground(a.root.position.x,a.root.position.z)),floor:ground},0,g)
 }
}
$('share').onclick=async()=>{
 if(!room){
  const code=Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('')
  url.hash=code;history.replaceState(null,'',url);resetFleet(false);home(true);connect(code)
 }
 $('invite').textContent='Share this room link on the same server. '+url.href
 try{await navigator.clipboard.writeText(url.href);$('share').textContent='Link copied';notifyHome('Room link copied')}catch{notifyHome('Select and copy your room link.')}
}
if(preview){
 $('share').hidden=true
 $('invite').textContent='Temporary preview · Use P to switch controls. Progress lasts until you exit.'
}else{
 if(url.searchParams.has('wardrobe'))customize()
 if(/^#[a-f0-9]{24}$/.test(url.hash))connect(url.hash.slice(1))
 else story.init()
}
