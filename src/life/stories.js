// Personal recordings travel with the player's passport. Airing a finished
// recording at a district desk is a separate decision shared by the room.
import {road,angle} from '../layout.js'
const foot=(x,z,label,kind='collect',goal=0)=>({x,z,label,kind,goal})
const drive=(x,z,label,kind='stop')=>({...foot(x,z,label,kind),motor:true})
const ridge=(z,label,kind)=>drive(road(z),z,label,kind)
function story(id,city,host,title,detail,lead,stops,en,sq){
 return {id,type:'street',city,host,title,detail,lead,stops,en,sq,motor:stops.some(s=>s.motor)}
}
export const stories=[
 story('iron','Gumnshita','Hava','Three knocks','Follow the iron bell from the oven to the spring. Keep the beat when you get back.','The first listeners',[
  foot(-16,6,'Borrow the bread iron'),foot(-10,32,'Record the spring','listen',2),
  foot(-16,6,'Strike the iron three times','beat',3)],
  'Two knocks for bread. On the third, the whole yard went quiet to hear the news.',
  'Dy trokitje për bukë. Në të tretën, krejt oborri heshti për të dëgjuar lajmet.'),
 story('relayKit','Gumnshita','Fadil','Power on the pass','Charge a spare transmitter on the way uphill. Keep moving between 18 and 50 km/h to feed the battery.','The storm route',[
  ridge(-8,'Load the generator'),ridge(-65,'Charge past Pine Bend','charge'),ridge(-117,'Drop the charged battery')],
  'The light came back on above the pass. The first call was a shepherd asking for the forecast.',
  'Drita u ndez përsëri mbi qafë. I pari telefonoi një bari për të pyetur për motin.'),
 story('window','Prishtina','Besa','Voices upstairs','Trace two open windows along Kurrizi. Turn the camera until each voice comes into focus.','Names behind the numbers',[
  foot(-4,16,'Collect the café microphone'),foot(0,5,'Face the west balcony','aim',Math.PI/2),
  foot(0,-11,'Face the east balcony','aim',-Math.PI/2)],
  'The women upstairs recognised each other by their laughs. They had lived across the passage for twelve years.',
  'Gratë lart e njohën njëra-tjetrën nga e qeshura. Kishin dymbëdhjetë vjet që banonin përballë.'),
 story('nightCab','Prishtina','Luan','One more fare','Pick up the night crew and stop at both corners. A smooth ride keeps the passenger interview clear.','Last bus to Prishtina',[
  drive(12,43,'Pick up the crew'),drive(49,20,'Let the projectionist out'),drive(20,-43,'Drop the last passenger')],
  'The night crew drew us a map of every doorway with a light still on.',
  'Punëtorët e natës na vizatuan një hartë të çdo hyrjeje ku ende kishte dritë.'),
 story('crates','Gjlian','Sage','Market exchange','Carry a seed envelope through the market on foot. Running shakes the seeds loose.','Names behind the numbers',[
  foot(-19.6,-24,'Pick up the seed envelope'),foot(-8,-8,'Exchange labels by the clock'),foot(-19,-9.05,'Seal the packet at the desk')],
  'The growers left seeds for the school garden. Every envelope has a different family name.',
  'Kultivuesit lanë fara për kopshtin e shkollës. Çdo zarf mban një mbiemër tjetër.'),
 story('soundtruck','Gjlian','Teuta','Open-air soundcheck','Take speakers down the western arcade. Park near the hall and walk over to set the microphone level.','Permission to play',[
  drive(-30,-52,'Load the speakers'),drive(-64,0,'Collect the leads'),drive(-54,52,'Unload at the hall'),
  foot(-57.6,47.3,'Catch two sound peaks','beat',2)],
  'A boy on the back row whispered into the spare microphone. Everyone in the square heard his hello.',
  'Një djalë në rreshtin e fundit pëshpëriti në mikrofonin rezervë. E gjithë sheshi e dëgjoi përshëndetjen.')
]
export const recording=id=>stories.find(s=>s.id===id)
export function assignment(e,radio,day){
 const stops=e.stops.slice()
 // Decisions alter the actual fieldwork on subsequent visits, even on replay.
 if(e.id==='window'&&radio?.choices[0]===1)stops.splice(1,0,foot(4,15,'Record the café regulars','listen',2))
 if(e.id==='crates'&&radio?.choices[0]===0)stops.splice(1,0,foot(-13,-20.47,'Get the grower’s initials'))
 if(e.id==='soundtruck'&&radio?.choices[1]===1)stops.push(foot(-58,52,'Record the live audience','listen',2))
 if(e.id==='iron'&&radio?.choices[2]===0)stops.splice(2,0,foot(18,35,'Ask the school for its bell'))
 if(e.id==='nightCab'&&day.night)stops.splice(2,0,drive(49,-24,'Pick up a stranded cook'))
 if(e.id==='relayKit'&&day.wet)stops.splice(2,0,ridge(-90,'Shelter the battery from the rain'))
 return {...e,stops}
}

export function streetRun(event){
 let index=0,score=100,timer=0,beats=0,charge=0,car,prior,miss=0
 const {stops,id}=event
 const run={event,get index(){return index},get target(){return stops[index]},meter:null,advance}
 function advance(p,dt,press=false){
  const q=stops[index],d=Math.hypot(p.x-q.x,p.z-q.z)
  let sound
  const hint=text=>({hint:text,sound})
  run.meter=null
  if(q.motor){
   if(car&&car!==p.car)return {cancel:'Report paused · restart in one vehicle'}
   if(!p.car)return hint('F  ·  Take the driver’s seat')
   if(p.car.flight?.height)return index?{cancel:'Stay on the road · restart at the pickup'}:hint('Land before starting a street job')
  }else if(p.riding){
   timer=0
   if(index&&id==='crates')return {cancel:'Envelope returned · carry it on foot'}
   return hint('F  ·  Continue on foot')
  }
  if(index&&prior){
   const speed=Math.abs(p.speed)
   const moved=Math.hypot(p.x-prior.x,p.z-prior.z)
   if(moved>Math.max(6,dt*80))return {cancel:'Route interrupted · start again at the pickup'}
   if(q.motor&&p.bumps>prior.bumps)score-=12
   if(id==='nightCab'&&dt>0)score-=Math.max(0,Math.abs(speed-prior.speed)-dt*6)*.9
   if(id==='crates'&&moved>dt*3.5)score-=moved*1.4
   if(q.kind==='charge'&&speed>=5&&speed<=14)charge=Math.min(100,charge+moved*2.5)
  }
  prior={x:p.x,z:p.z,speed:Math.abs(p.speed),bumps:p.bumps}
  const quality=id==='crates'?'Seeds':id==='nightCab'?'Clarity':null
  const label=quality&&index?quality+' '+Math.max(0,Math.ceil(score))+'%  ·  ':''
  if(score<=0)return {cancel:'Recording lost · retry from the first stop'}
  if(q.kind==='charge'&&charge<100){
   run.meter={value:charge/100}
   return hint('Charge '+Math.floor(charge)+'%  ·  Hold 18–50 km/h')
  }
  if(d>(q.motor?5:2.7)){timer=beats=0;return hint(label+q.label)}
  if(q.motor&&Math.abs(p.speed)>.8)return hint('Brake  ·  '+q.label)
  if(q.kind==='beat'){
   timer+=dt;miss=Math.max(0,miss-dt)
   const value=.5-.5*Math.cos(timer*3.5)
   run.meter={value,pulse:true,miss:miss>0}
   if(press){
    if(value>=.72&&miss===0){beats++;timer=0;sound=id==='iron'?'steel':'tick'}
    else{score=Math.max(10,score-5);miss=.28}
   }
   if(beats<q.goal)return hint((miss?'Missed  ·  ':'')+'Y in gold  ·  '+beats+' / '+q.goal)
  }else if(q.kind==='listen'||q.kind==='aim'){
   const turn=angle(p.camera,q.goal)
   const facing=q.kind==='listen'||Math.abs(turn)<.24
   timer=facing&&p.walkSpeed<.2?timer+dt:0
   const duration=q.kind==='listen'?q.goal:1.4
   run.meter={value:timer/duration}
   if(timer<duration)return hint(!facing?(turn>0?'← Turn left':'Turn right →')+'  ·  '+q.label:
    'Stand still  ·  '+Math.floor(timer/duration*100)+'%')
  }else if(!press)return hint(label+'Y  ·  '+q.label)
  sound??=q.motor?'latch':'tick'
  if(q.motor)car=p.car
  timer=beats=0
  run.meter=null
  if(++index===stops.length)return {done:true,sound,score:Math.max(1,Math.round(score)),splits:[]}
  return {sound,line:event.host+'  ·  '+stops[index].label}
 }
 return run
}
