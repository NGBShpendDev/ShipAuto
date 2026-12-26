// Shared by the server and the in-game route book. Keep route definitions out of motion packets.
import type { District, Point, Ending } from './campaign.ts'

type Kind = 'talk' | 'search' | 'dial' | 'photo' | 'drive' | 'run' | 'courier' | 'choice'
export interface Stop extends Point {
  label: string
  kind: Kind
  line?: [string,string,string]
  choices?: [string,string]
}
export interface Route {
  id: string
  title: string
  brief: string
  stops: Stop[]
  par?: number
  needs?: string[]
}
export interface Run {
  next: number
  wins: number
  best?: number
  start?: number
  car?: string
}
export interface Radio {
  support?:Contribution[]
  runs: Record<string, Run>
  chapter: number
  scene: number
  choices: number[]
  journal: { speaker: string; en: string; sq: string; by: string }[]
}
export const emptyRadio=():Radio=>({runs:{},chapter:0,scene:0,choices:[],journal:[]})
const G='Gumnshita', P='Prishtina', J='Gjlian'
type Pin = [District,number,number,string]
const spots={
  yard:[G,0,2,'Family yard'], oven:[G,-16,6,'Outdoor oven'], sheep:[G,22,5,'Pasture'],
  counter:[G,24,-9.5,'Fadil’s counter'], spring:[G,-10,32,'Village spring'], school:[G,18,35,'Schoolyard'],
  bend:[G,-24,-70,'Pine bend'], ridge:[G,1,-117,'Junction'], mast:[G,.12,-174,'High pass'],
  lookout:[G,9,-216,'North overlook'], road:[G,10,2,'Village road'],
  workshop:[G,-10,0,'Garage doors'],
  square:[P,0,5,'Kurrizi sign'], radio:[P,8,-11,'Radio studio'], cafe:[P,-4,16,'Kafe Rinia'],
  book:[P,-7,3,'Bookshop'], bistro:[P,4,15,'Bistro terrace'], garden:[P,35,16,'Linden walk'],
  bay:[P,-38,26,'Auto Servis'], steps:[P,0,-32,'North bollards'], plaque:[P,30,-11,'East passage'],
  nw:[P,-49,-43,'Northwest corner'], ne:[P,49,-43,'Northeast corner'], sw:[P,-49,43,'Southwest corner'],
  se:[P,49,43,'Southeast corner'], boulevard:[P,15,43,'South boulevard'], west:[P,-49,-8,'West road'],
  market:[J,-19.6,-24,'Pepper stall'], clock:[J,-8,-8,'Clock square'], hall:[J,-58,52,'Community hall'],
  crossing:[J,0,0,'High street'], east:[J,64,0,'Workshop Street'], north:[J,0,-52,'Market Street'],
  depot:[J,64,52,'Garden Street'], arcade:[J,-64,0,'Western arcade'], orchard:[J,-115,-99,'Orchard track'],
  grain:[J,145,-44,'Grain road'], farm:[J,137,99,'South farm'], barn:[J,-154,40,'West barn'],
  corner:[J,-64,-52,'Market corner'], street:[J,64,-52,'Workshop corner'], gardens:[J,0,52,'Garden crossing']
} satisfies Record<string,Pin>
type Spot=keyof typeof spots
function point(key:Spot,kind:Kind):Stop{
  const [district,x,z,label]=spots[key]
  return {district,x,z,label,kind}
}
function route(id:string,title:string,brief:string,kind:Kind,keys:Spot[],par?:number):Route{
  return {id,title,brief,stops:keys.map(k=>point(k,kind)),par}
}
export const routes:Route[]=[
  route('crumbs','A trail of flour','Hava lent out her bread stamp. Follow the flour to the last loaf.','search',['oven','yard','sheep','school']),
  route('dawn','Before the village wakes','Photograph three places Drita remembers from the walk to school.','photo',['spring','sheep','bend']),
  route('relay','Dead air','Find the clean signal on three old radios above the village.','dial',['workshop','bend','mast']),
  route('mail','Letters from the ridge','Carry Luan’s mail down the pass. Stop at each address in the same vehicle.','courier',['mast','ridge','road','school']),
  route('climb','The pine climb','Climb through four bends to the high pass. Drive through each beacon.','drive',['road','bend','ridge','mast','lookout'],39),
  route('foot','Shepherd’s shortcut','Race on foot from the pasture to the spring by way of the yard.','run',['sheep','yard','oven','spring'],19),
  route('print','The missing page','Follow a trail of torn book plates through the passage.','search',['book','square','steps','plaque']),
  route('facades','Above the cafés','Make a photo strip of the bridge, the balconies and the gardens.','photo',['cafe','square','garden']),
  route('static','Through concrete','Find the three receivers that still pick up the underground studio.','dial',['bistro','radio','bay']),
  route('coffee','Six coffees, no lids','Take the morning order around the block. Brake at every stop.','courier',['boulevard','sw','west','nw','ne']),
  route('loop','Dardania circuit','One full lap around the apartments, starting south of Kurrizi.','drive',['boulevard','se','ne','nw','sw','boulevard'],48),
  route('stairs','No shortcuts','Sprint the length of the arcade, then cut east to the trees.','run',['cafe','square','radio','plaque','garden'],19),
  route('seeds','Saved for spring','Rrahman lost his seed envelopes. Check the arcade and the two farms.','search',['market','arcade','barn','orchard']),
  route('film','The last roll','Teuta needs a cover for the hall programme. Find three views of town.','photo',['clock','market','hall']),
  route('bells','Echo test','Tune the market relay and both receivers at the edge of town.','dial',['north','grain','farm']),
  route('produce','Market day','Load the early harvest, then deliver the crates to the market road.','courier',['farm','depot','east','north']),
  route('ring','The outer streets','Take the corners around the market and finish on Garden Street.','drive',['gardens','hall','corner','street','depot','gardens'],56),
  route('dash','Before the bell','Run from the arcade through the market before the hall clock strikes.','run',['arcade','market','clock','crossing'],20),
]
export const radius=(s:Stop)=>s.kind==='drive'?6.5:s.kind==='courier'?5.5:s.kind==='run'?3.3:3.5
export const motor=(s:Stop)=>s.kind==='drive'||s.kind==='courier'
export const timed=(s:Stop)=>s.kind==='drive'||s.kind==='run'
export const frequency=(id:string,index:number)=>880+([...id].reduce((sum,c)=>sum*7%191+c.charCodeAt(0),5)+index*53)%190
export const rating=(radio:Radio,district:District)=>routes.filter(r=>r.stops[0]!.district===district&&radio.runs[r.id]?.wins).length
export const shortcuts:Record<District,Stop>={Gumnshita:point('yard','talk'),Prishtina:point('garden','talk'),Gjlian:point('crossing','talk')}

function scene(key:Spot,kind:Kind,label:string,name:string,en:string,sq:string,choices?:[string,string]):Stop{
  return {...point(key,kind),label,line:[name,en,sq],choices}
}
function chapter(id:string,title:string,brief:string,stops:Stop[],needs?:string[]):Route{
  return {id,title,brief,stops,needs}
}
export function chapters(radio:Radio,ending?:Ending):Route[]{
  const town=radio.choices[0]===1, live=radio.choices[1]===1, publicAir=radio.choices[2]===1
  return communityChapters(radio,[
    chapter('ringback','One more call','A strange voice comes through the open phone line.',[
      scene('yard','talk','Pick up the phone on the windowsill','Drita',ending==='voices'?'Someone heard my old interview and called me by my school nickname.':'Someone heard the village on our tape and called to ask for tomorrow’s programme.',ending==='voices'?'Dikush e dëgjoi intervistën e vjetër dhe më thirri me nofkën e shkollës.':'Dikush e dëgjoi katundin në kasetë e më pyeti për programin e nesërm.'),
      scene('workshop','search','Search the shelves for a receiver','Fadil','Under the spark plugs. The label says Radio Ura. I thought it was a garage.','Nën kandelat. Shkruan Radio Ura. Mendova se ishte servis.'),
      scene('school','dial','Tune the school receiver','Hava','We used to read letters on this frequency every Friday. Someone is still listening.','Çdo të premte lexonim letra në këtë frekuencë. Dikush ende po dëgjon.')
    ]),
    chapter('signatures','The first listeners','Bring the neighbours a village story or a photo strip.',[
      scene('oven','talk','Ask Hava for a programme slot','Hava',radio.runs.crumbs?.wins?'You found my bread stamp. We can print it on the programme. Now find a roof high enough.':'That photo of the spring belongs on our programme. Now find a roof high enough.',radio.runs.crumbs?.wins?'E gjete vulën e bukës. Do ta shtypim në program. Tash gjeni një çati të lartë.':'Fotografia e çezmës e ka vendin në program. Tash gjeni një çati të lartë.'),
      scene('bend','photo','Scout the pine bend','Luan','The trees swallow the signal here. Try the pass above the junction.','Këtu pishat e pengojnë valën. Provoni mbi udhëkryq.'),
      scene('mast','dial','Find the carrier at the high pass','Besa','I can hear you in Prishtina. Can you get to my studio?','Po ju dëgjoj në Prishtinë. A vini në studio?')
    ],['crumbs','dawn']),
    chapter('permit','A room above Kurrizi','A borrowed transmitter comes with one condition.',[
      scene('radio','talk','Meet Besa at the studio','Besa','We can borrow the transmitter until Sunday. Who gets the first hour?','Transmetuesin e kemi deri të dielën. Kujt ia japim orën e parë?'),
      scene('book','search','Check the old programme ledger','Besa','Half the list is farm addresses. The rest are flats without doorbells.','Gjysma janë adresa fermash. Të tjerat janë banesa pa zile.'),
      scene('cafe','choice','Pick the first audience','Drita',town?'The cafés it is. Ask the bookshop about their noticeboard.':'Start with the growers. Teuta still keeps the price lists.',town?'Atëherë kafenetë. Pyet në librari për tabelën.':'Filloni me bujqit. Teuta i ruan listat e çmimeve.',['Farmers','Café regulars'])
    ]),
    chapter('faces','Names behind the numbers','Make a neighbourhood feature for the first transmission.',[
      scene(town?'book':'market','talk',town?'Ask the bookseller for a notice':'Collect Rrahman’s price sheet',town?'Besa':'Rrahman',town?'Every day someone asks for a book in a language we don’t stock. Read the titles aloud.':'Prices change by noon. Read out the names of the people who grow the food instead.',town?'Çdo ditë kërkojnë libra që s’i kemi. Lexoji titujt me zë.':'Çmimet ndërrojnë në drekë. Lexo emrat e atyre që e rrisin ushqimin.'),
      scene(town?'garden':'orchard','photo','Photograph the people’s meeting place','Drita','Leave room in the corner for the station name.','Lëre një qoshe për emrin e radios.'),
      scene('hall','talk','Bring the feature to Teuta','Teuta','That used to be our station. There’s a box of unclaimed letters here.','Dikur ishte radioja jonë. Këtu kam një kuti me letra të pahapura.')
    ],town?['print','facades']:['seeds','film']),
    chapter('cartons','Return to sender','Trace an envelope that never reached its owner.',[
      scene('market','search','Find an envelope with a red stamp','Rrahman','That’s my sister’s writing. She marked the return address with a drawing.','Shkrimi i motrës sime. Adresën e kthimit e ka vizatuar.'),
      scene('barn','photo','Match the drawing to the west barn','Teuta','The door is right. The little window has been bricked up.','Dera është e njëjtë. Dritaren e vogël e kanë mbyllur me tulla.'),
      scene('orchard','search','Check the old orchard postbox','Rrahman','A key! That box under the stage is hers.','Çelës! E saj qenka kutia nën skenë.')
    ]),
    chapter('reel','Permission to play','Help the market crew before they can open the stage.',[
      scene('hall','search','Unlock the box under the stage','Teuta','There are tapes here with people’s names. Did they agree to go on air?','Ka kaseta me emra njerëzish. A kanë pranuar të dalin në radio?'),
      scene('clock','talk','Find Rrahman by the clock','Rrahman','She’d want you to ask every speaker. Or invite them to speak again.','Ajo do të donte t’i pyesni të gjithë. Ose ftojini të flasin sërish.'),
      scene('crossing','choice','Choose the format for the reunion','Drita',live?'Live callers. I’ll keep my phone charged.':'We’ll use only the tapes people approve. I’ll start calling.',live?'Dëgjuesit drejtpërdrejt. Do ta mbush telefonin.':'Vetëm incizimet me leje. Po filloj t’i thërras.',['Approved recordings','Live callers'])
    ],['produce','dash']),
    chapter('wire','The broken link','A fault cuts the market out of the network.',[
      scene('grain','dial','Check the grain road repeater','Besa','The fault is east of the hall. Look for a loose connection.','Defekti është në lindje të sallës. Kërko një lidhje të lirë.'),
      scene('east','search','Collect the spare lead on Workshop Street','Teuta','This one fits. Take it to the south farm.','Ky bën. Çoje te ferma në jug.'),
      scene('farm','dial','Test the repaired link','Hava','I heard the tractor start from here!','Prej këtu e dëgjova traktorin kur u ndez!')
    ]),
    chapter('deadline','Last bus to Prishtina','Help the drivers or get the studio receivers back online.',[
      scene('bay','talk','Pick up a battery at Auto Servis','Besa',radio.runs.coffee?.wins?'The drivers sent this battery with the empty cups. We have an hour.':'You fixed three receivers. Now we have enough power for an hour.',radio.runs.coffee?.wins?'Shoferët dërguan baterinë me gotat e zbrazëta. Kemi një orë.':'I rregullove tre marrës. Tash kemi rrymë për një orë.'),
      scene('steps','photo','Check the northern sightline','Luan','The block hides the roof. Go around the east side.','Ndërtesa e fsheh çatinë. Dil nga lindja.'),
      scene('plaque','dial','Tune in at the east passage','Besa',live?'We have a caller. She’s asking for Rrahman.':'We have permission. His sister wants us to play the recording.',live?'Kemi një dëgjuese. Po kërkon Rrahmanin.':'Kemi leje. Motra e tij do ta lëshojmë incizimin.')
    ],['coffee','static']),
    chapter('sister','A voice at the table','Bring two siblings back to the same table.',[
      scene(live?'radio':'book','talk',live?'Put the caller on speaker':'Collect the signed release','Mira','Tell my brother I still count an extra pepper for the journey.','Thuaji vëllait që ende e numëroj një spec më shumë për rrugë.'),
      scene('market','talk','Take Mira’s message to Rrahman','Rrahman','I’ve set a place for her every summer. This year she can hear us.','Çdo verë ia kam lënë një vend. Sivjet mund të na dëgjojë.'),
      scene('hall','dial','Open the return channel at the hall','Mira','I hear plates, chairs and my brother pretending he isn’t crying.','Po dëgjoj pjata, karrige dhe vëllain që bën sikur nuk qan.')
    ]),
    chapter('storm','The storm route','Test a mountain route before taking the transmitter home.',[
      scene('lookout','photo','Check the northern horizon','Luan','There’s a storm crossing the pass. The school line is down.','Po vjen stuhi nga qafa. Linja e shkollës ka rënë.'),
      scene('ridge','search','Find the emergency cable at the junction','Fadil','This time I really did put it in a biscuit tin.','Kësaj here vërtet e futa në kuti biskotash.'),
      scene('counter','dial','Try Fadil’s backup aerial','Besa','It works! We have time for one more announcement.','Punon! Kemi kohë edhe për një njoftim.')
    ],['climb','relay']),
    chapter('future','Who holds the keys?','Choose where the station will live after Sunday.',[
      scene('spring','talk','Meet Hava at the spring','Hava','A station needs someone to make coffee and someone to say no. I’ll do both.','Radios i duhet dikush për kafe dhe dikush që thotë jo. I bëj të dyja.'),
      scene('school','search','Read the children’s programme ideas','Drita','One page for weather. Six pages for the dog.','Një faqe për motin. Gjashtë për qenin.'),
      scene('yard','choice','Decide who keeps the station keys','Hava',publicAir?'Pass the key from town to town. Make sure everyone gets a turn.':'The children get the school studio. Let them choose the first question.',publicAir?'Çelësi le të kalojë nga qyteti në qytet. Secili e ka radhën.':'Fëmijët e marrin studion e shkollës. Le ta zgjedhin pyetjen e parë.',['School studio','Travelling studio'])
    ]),
    chapter('air','Radio Ura','Bring all three districts onto one frequency.',[
      scene('hall','dial','Bring Gjlian on air','Teuta','The hall is full. Even the caretaker bought a ticket.','Salla është plot. Edhe kujdestari bleu biletë.'),
      scene('radio','dial','Connect the Kurrizi studio','Besa',town?'The bookshop has a new shelf of requests. Ready when you are.':'Three farms are taking orders on the same line. Ready when you are.',town?'Libraria ka një raft me kërkesa. Jemi gati.':'Tri ferma po marrin porosi në një linjë. Jemi gati.'),
      scene(publicAir?'ridge':'school','talk','Give Drita the microphone','Drita',publicAir?'I can hear the bus doors. Next Sunday we broadcast from wherever they open.':'A child just asked what home sounds like. I handed her the recorder.',publicAir?'Po dëgjoj dyert e autobusit. Të dielën tjetër transmetojmë aty ku hapen.':'Një vajzë më pyeti si tingëllon shtëpia. Ia dhashë magnetofonin.')
    ])
  ])
}

export function required(radio:Radio,chapter:Route){
  if(support(radio,sponsor(radio,chapter.id)?.name))return []
  return chapter.needs && !chapter.needs.some(id=>radio.runs[id]?.wins) ? chapter.needs : []
}
export type RadioCommand =
  | {type:'radio'; id:string; step:number; lap:number; input?:number}
  | {type:'restartRoute'; id:string; lap:number}
  | {type:'shuttle'; to:District}
  | {type:'contribute'; host:string; event:string; option:0|1}

// Each contribution is a visit, shared by the room. Touring scores stay in
// the visitor's local passport, just like personal XP and the photo album.
export interface Contribution {
  host:string
  event:string
  option:0|1
  by:string
}
export interface Host extends Point {
  name:string
  location:string
  accepts:string[]
  invitation:[string,string]
  offers:[string,string]
  replies:[[string,string],[string,string]]
}
const notes=['memory0','memory1','memory2','memory3']
const wheels=['freight0','freight1','parking0','parking1','pace0','show']
function host(name:string,district:District,x:number,z:number,location:string,work:string[],invitation:Host['invitation'],offers:Host['offers'],replies:Host['replies']):Host{
  const prefix=district===J?'J':district[0]!
  return {name,district,x,z,location,accepts:work.map(id=>prefix+id),invitation,offers,replies}
}
export const hosts:Host[]=[
 host('Hava',G,-6.17,-9.75,'Kulla table',notes,
  ['Who taught you that story? We have room at the oven for one more table.','Kush ta tregoi atë histori? Te furra kemi vend edhe për një tryezë.'],
  ['Bread exchange','Letter desk'],[
   ['Bring a loaf and take a story. I saved the first slice for Drita.','Sill një bukë e merr një tregim. Fetën e parë ia ruajta Dritës.'],
   ['I left paper by the oven. Even the postman has written us a letter.','Lashë letër te furra. Edhe postieri na ka shkruar një letër.']]),
 host('Fadil',G,24,-13.79,'Shop counter',wheels,
  ['I can lend the school van or the repair kit. Which should go up the pass?','Mund t’ju jap furgonin e shkollës ose veglat. Çfarë të çojmë në qafë?'],
  ['School van','Repair crew'],[
   ['The driver knows every bend. Your cable is under the back seat.','Shoferi e njeh çdo kthesë. Kabllon e ke nën ulësen e pasme.'],
   ['We patched the switchboard. I kept one last length of cable for you.','E ndreqëm centralin. Ta ruajta edhe një copë kabllo.']]),
 host('Besa',P,2.85,18.15,'Kurrizi terrace',notes,
  ['The café owner offered us her window. What should people see there?','Pronarja e kafenesë na dha vitrinën. Çfarë të shohin njerëzit aty?'],
  ['Book swap','Photo wall'],[
   ['Three books went out this morning. Four came back. Keep a list of the missing titles.','Sot në mëngjes dolën tri libra. U kthyen katër. Mbaj shënim titujt që mungojnë.'],
   ['The neighbours put names to every face on that wall. Take the list to Teuta.','Fqinjët i njohën të gjitha fytyrat në mur. Çoja listën Teutës.']]),
 host('Luan',P,-2.65,34.5,'Bus terminal',wheels,
  ['There is an hour before the last bus. What do the night drivers need?','Ka një orë deri te autobusi i fundit. Çfarë u duhet shoferëve të natës?'],
  ['Coffee stop','Charging point'],[
   ['The late shift brought you a full battery in exchange for hot coffee.','Për një kafe të nxehtë, ndërrimi i natës ju solli baterinë plot.'],
   ['The new socket works. We charged the studio battery first.','Priza e re punon. Së pari e mbushëm baterinë e studios.']]),
 host('Sage',J,-23.1,-24.9,'Pepper stall',notes,
  ['Mira remembers this market by smell. What should we put in her parcel?','Mira e mban mend këtë treg nga aroma. Çfarë t’i vëmë në pako?'],
  ['Pepper seeds','Orchard apples'],[
   ['Rrahman wrapped the seeds in yesterday’s price sheet. The names are on the back.','Rrahmani i mbështolli farat me listën e çmimeve të djeshme. Emrat janë prapa.'],
   ['Every grower signed the apple crate. Read out their names tonight.','Çdo pemëtar e nënshkroi arkën me mollë. Lexojini emrat sonte.']]),
 host('Teuta',J,-57.6,47.3,'Community hall',wheels,
  ['The hall is open. Can you move the archive or bring in the chairs?','Salla u hap. A mund ta bartësh arkivin apo t’i sjellësh karriget?'],
  ['Listening room','Outdoor stage'],[
   ['We carried every tape inside. Check the labels before you play them.','I sollëm të gjitha kasetat brenda. Kontrolloji etiketat para se t’i lëshosh.'],
   ['The chairs are out. The people on those tapes can tell us their stories in person.','I nxorëm karriget. Njerëzit në kaseta mund të na tregojnë vetë.']])
]
export function sponsor(radio:Radio,id:string){
 const name:Record<string,string>={signatures:'Hava',faces:radio.choices[0]===1?'Besa':'Sage',reel:'Teuta',deadline:'Luan',storm:'Fadil'}
 return hosts.find(h=>h.name===name[id])
}
export function support(radio:Radio,name?:string){return radio.support?.find(s=>s.host===name)}
export function travelCredit(radio:Radio,city:District){
 return rating(radio,city)+hosts.filter(h=>h.district===city&&support(radio,h.name)).length
}
export function linked(radio:Radio){
 return [G,P,J].every(city=>hosts.some(h=>h.district===city&&support(radio,h.name)))
}
function communityChapters(radio:Radio,base:Route[]):Route[]{
 for(const r of base){
  const h=sponsor(radio,r.id),pledge=support(radio,h?.name)
  if(!h||!pledge)continue
  const stop=r.stops[0]!
  const second=pledge.option===1
  r.brief=h.name+' · '+h.offers[pledge.option]+'. '+r.brief
  // At the handoff, show what changed since the player left the booth.
  if(r.id==='signatures')stop.line=['Hava',
   second?'The letters filled a whole page. We need a high roof to reach everyone.':'Half the village signed up over bread. Find us a roof high enough to reach them.',
   second?'Letrat mbushën një faqe. Na duhet një çati e lartë që të na dëgjojnë të gjithë.':'Gjysma e fshatit u regjistrua te furra. Gjej një çati të lartë që të na dëgjojnë.']
  if(r.id==='deadline')stop.line=['Besa',
   second?'Luan just unplugged this battery at the terminal. We have an hour.':'The night shift left this battery next to the coffee pot. We have an hour.',
   second?'Luani sapo e hoqi baterinë nga priza në stacion. Kemi një orë.':'Ndërrimi i natës la baterinë pranë kafesë. Kemi një orë.']
  if(r.id==='faces')stop.line=h.name==='Besa'
   ?['Besa',second?'Read the names under those photos. They all come here for coffee.':'Read the names in the margins. Every book has had three owners.',
    second?'Lexo emrat nën fotografi. Të gjithë vijnë këtu për kafe.':'Lexo emrat në anë të faqeve. Çdo libër ka pasur tre pronarë.']
   :['Rrahman',second?'Sage put the growers’ names on every crate. Read those out.':'The names on those seed packets go back three generations. Read them out.',
    second?'Sage shënoi emrat e bujqve në çdo arkë. Lexoji në radio.':'Emrat në ato qese farash vijnë nga tri breza. Lexoji në radio.']
  if(r.id==='reel')stop.line=['Teuta',
   second?'We found these tapes under the chairs. Did everyone agree to go on air?':'We listened to the first tape together. Did everyone agree to go on air?',
   second?'I gjetëm kasetat nën karrige. A pranuan të gjithë të dalin në radio?':'E dëgjuam kasetën e parë bashkë. A pranuan të gjithë të dalin në radio?']
  if(r.id==='storm')r.stops[1]!.line=['Fadil',
   second?'The repair crew left cable for you in the biscuit tin.':'The school driver hid the spare cable in that biscuit tin.',
   second?'Ekipi i riparimit la kabllo për ty në kutinë e biskotave.':'Shoferi i shkollës e fshehu kabllon rezervë në kutinë e biskotave.']
 }
 if(!linked(radio))return base
 // The first host in each district owns its invitation, even when another joins later.
 const first=(city:District)=>radio.support!.find(s=>hosts.some(h=>h.district===city&&h.name===s.host))
 const tea=first(J)?.host==='Teuta',books=first(P)?.host==='Besa'
 const bread=first(G)?.host==='Hava'?first(G):undefined
 const open=radio.choices[3]===1,travelling=radio.choices[2]===1
 base.push(
  chapter('sunday','Next Sunday','The people who built the station want the first Sunday slot. Collect their invitations.',[
   scene(bread?'oven':'counter','talk',bread?'Return to Hava’s table':'Meet the school driver',bread?'Hava':'Fadil',
    bread?.option===1?'That first letter was from Mira. She wants to invite the whole street.':bread?'I baked for twelve. Three streets have already called.':'The school van is full. Save me a seat on the radio.',
    bread?.option===1?'Letra e parë ishte nga Mira. Do ta ftojë gjithë rrugën.':bread?'Piqja për dymbëdhjetë. Më telefonuan tri rrugë.':'Furgoni i shkollës u mbush. Ma ruaj një vend në radio.'),
   scene(books?'cafe':'steps','photo',books?'Photograph Besa’s invitation':'Photograph the northern approach',books?'Besa':'Luan',
    books?'Put that on the poster. Leave a corner for anyone who arrives without a ticket.':'People are walking from the terminal. Mark this entrance on the poster.',
    books?'Vëre në afishe. Lër një qoshe për ata që vijnë pa biletë.':'Njerëzit po vijnë në këmbë nga stacioni. Shënoje këtë hyrje në afishe.'),
   scene(tea?'hall':'market','choice','Who opens the Sunday programme?','Drita',
    open?'Open the line. Let the people listening choose the first question.':'Ask Mira to read the letter. Leave the pauses in.',
    open?'Hape linjën. Le ta zgjedhin dëgjuesit pyetjen e parë.':'Thuaji Mirës ta lexojë letrën. Mos i hiq pauzat.',['Mira’s letter','Open microphone'])
  ]),
  chapter('firstlight','A light in every window','Get the Sunday programme on air. Your last choice sets the route home.',[
   scene(open?'clock':'orchard',open?'dial':'search',open?'Connect the callers by the clock':'Find the envelope under the apple tree',open?'Teuta':'Mira',
    open?'Someone has been waiting on line two since dawn. It’s the school cook.':'My brother drew this tree on every envelope. I finally found it.',
    open?'Dikush pret në linjën dy që nga agimi. Është kuzhinierja e shkollës.':'Vëllai im e vizatonte këtë pemë në çdo zarf. Më në fund e gjeta.'),
   scene(open?'radio':'book','dial','Send the programme through Kurrizi','Besa',
    travelling?'The next bus is carrying our transmitter. Meet it on the pass.':'The bell just rang. Take the last question back to school.',
    travelling?'Autobusi tjetër po sjell transmetuesin. Prite në qafë.':'Sapo ra zilja. Ktheje pyetjen e fundit në shkollë.'),
   scene(travelling?'ridge':'school','talk','Hand the station back to the listeners','Drita',
    open?'The cook asked how many places to set. Every line lit up. We’ll need a longer table.':'Mira finished reading. In the quiet I heard her brother pull up a chair.',
    open?'Kuzhinierja pyeti sa vende të shtronte. U ndezën të gjitha linjat. Na duhet një tryezë më e gjatë.':'Mira e mbaroi letrën. Në heshtje dëgjova vëllain e saj duke afruar një karrige.')
  ])
 )
 return base
}
