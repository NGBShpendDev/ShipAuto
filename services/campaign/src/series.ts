import type { District, Pose } from './campaign.ts'

// The grid is point zero. Heights are metres above local terrain, including
// the final touchdown. Air races start and finish in flight.
import type {Field} from './rivals.ts'
export * as racing from './rivals.ts'
export const specials = {
  flaka:  {name:'Flaka R', x:-2.5, z:21.3, yaw:Math.PI},
  deti:   {name:'Deti GT', x:1.05, z:21.3, yaw:Math.PI},
  rrufe:  {name:'Rrufe S', x:4.6, z:21.3, yaw:Math.PI},
  bora:   {name:'Bora 4', x:23.1, z:-21.45, yaw:-Math.PI/2},
  shqipe: {name:'Shqipë X', x:30.7, z:-21.45, yaw:-Math.PI/2}
}
export type Special = keyof typeof specials
export type Gate = [x:number,z:number,height?:number]
export interface Course {
  id:string
  district:District
  title:string
  brief:string
  car:Special
  target:number
  airRace?:boolean
  gates:Gate[]
}
export interface Attempt {
  id:string
  next:number
  serial:number
  field?:Field
  start?:number
  split?:number
}
export interface Series {
  serial:number
  drivers:Record<string,Attempt>
  records:Record<string,{best:number,by:string,wins:number,place?:number,proWins?:number}>
  results:Record<string,{id:string,time:number,place?:number}>
}

const block:Gate[] = [[-24,43],[14,43],[46,41],[49,12],[49,-16],[46,-40],[15,-43],[-17,-43],
  [-46,-40],[-49,-10],[-49,18],[-46,40]]
export const courses:Course[] = [
  {id:'summit',district:'Gumnshita',title:'Ridge rush',car:'flaka',target:32,
    brief:'Outrun the pack up the ridge. Lift before the pine hairpin, then open up past the mast.',
    gates:[[-5.13,100],[10.46,80],[20.24,60],[15.15,40],[10,15],[10,-15],[2.78,-40],[-17.5,-60],[-24,-75],
      [-17.08,-90],[-3.24,-110],[5.93,-130],[6.28,-150],[1.12,-170],[-1.48,-190]]},
  {id:'boulevard',district:'Prishtina',title:'Boulevard double',car:'deti',target:72,
    brief:'Two laps of the outer boulevard. Brake before each corner and carry speed onto the straights.',
    gates:[...block,...block,block[0]!]},
  {id:'bridges',district:'Gjlian',title:'Twin bridges',car:'rrufe',target:68,
    brief:'Race out of town, across the river and around the mill. Watch the bend beyond the east relay.',
    gates:[[82,0],[108,0],[146,10],[180,42],[220,48],[260,48],[324,48],[416,48],[490,48],[560,48],[636,48],[636,-18],
      [636,-78],[614,-114],[582,-132],[520,-132],[464,-132],[392,-132],[356,-118],[332,-94],[324,-64],[324,0],[324,48]]},
  {id:'relay',district:'Gumnshita',title:'Pine relay',car:'bora',target:62,
    brief:'Lift straight up to link the village transmitter. Sweep the ridge and return to the east pad for a soft landing.',
    gates:[[23.1,-21.45],[23.1,-21.45,22],[38,-88,28],[14,-162,36],[-45,-180,31],
      [-64,-112,24],[-33,-58,28],[23.1,-21.45,24],[23.1,-21.45,0]]},
  {id:'roofs',district:'Prishtina',title:'Skyline survey',car:'shqipe',target:58,
    brief:'Scan the apartment roofs above Kurrizi. Slow down over each corner and return to the southeast apron.',
    gates:[[62,44],[62,44,44],[48,-36,46],[0,-41,50],[-48,-35,45],[-48,29,43],
      [0,39,49],[62,44,43],[62,44,0]]},
  {id:'airmail',district:'Gjlian',title:'Valley air mail',car:'shqipe',target:75,
    brief:'Carry the mail from the market to the east bank. Dive over the bridges and touch down on the post road.',
    gates:[[64,-52],[64,-52,26],[176,-90,36],[338,-107,46],[436,-130,29],[526,-132,18],
      [620,-80,38],[635,47,44],[526,118,23],[464,80,18],[464,80,0]]},
  {id:'knife',district:'Gumnshita',title:'Razor ridge',car:'shqipe',airRace:true,target:34,
    brief:'Dive down the pine corridor. Bank left at the mast, then race back over the west fields.',
    gates:[[30.7,-21.45,38],[48,-92,32],[47,-158,29],[20,-198,35],[-28,-204,39],
      [-66,-163,37],[-77,-99,29],[-64,-20,26],[-47,44,34],[-24,103,40]]},
  {id:'orbit',district:'Prishtina',title:'Capital orbit',car:'bora',airRace:true,target:45,
    brief:'Two laps above Kurrizi. Hold a tight line around the towers and accelerate across the roofline.',
    gates:[[67,38,46],[18,34,48],[-27,31,50],[-51,1,48],[-39,-35,45],[5,-43,46],[44,-31,49],[54,2,48],[33,33,46],
      [-6,40,46],[-44,30,49],[-56,-8,51],[-27,-40,48],[12,-45,45],[49,-25,47],[54,12,49],[24,36,47]]},
  {id:'afterburn',district:'Gjlian',title:'River thunder',car:'shqipe',airRace:true,target:55,
    brief:'Open the throttle over the valley. Skim the north bridge, climb into the far turn and sprint home along the river.',
    gates:[[64,-52,39],[170,-104,37],[295,-131,31],[425,-132,24],[526,-132,20],[605,-114,27],
      [651,-52,40],[650,28,46],[608,97,38],[526,118,25],[414,118,24],[302,92,34],[176,56,42],[64,52,39]]}
]
export const aircraft=(id:string)=>id==='bora'||id==='shqipe'
export function grid(course:Course):Pose {
  const [[x,z],[a,b]]= [course.gates[0]!,course.gates[aircraft(course.car)&&!course.airRace?2:1]!] as const
  return {district:course.district,x,z,yaw:Math.atan2(x-a,z-b),...(course.airRace?{lift:course.gates[0]![2]}:{})}
}

// Sweep between consecutive network samples so fast crossings still count.
export function crossed(from:Pose,to:Pose,gate:Gate){
  const [x,z,h]=gate
  if(h===0)return !to.lift && Math.abs(to.speed??0)<1.2 && Math.hypot(to.x-x,to.z-z)<5
  const dx=to.x-from.x,dz=to.z-from.z,dy=(to.lift??0)-(from.lift??0)
  const t=Math.max(0,Math.min(1,((x-from.x)*dx+(z-from.z)*dz+((h??0)-(from.lift??0))*dy)/(dx*dx+dz*dz+dy*dy||1)))
  return Math.hypot(from.x+dx*t-x,from.z+dz*t-z,(from.lift??0)+dy*t-(h??0)) <= (h?8:6)
}
