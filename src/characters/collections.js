// Append-only. Each fabric corresponds to a square in fabrics.jpg, left to right.
export const districts={
  Gumnshita:{label:'Trail Supply',color:'#ff994d',palette:['#425139','#c05430','#263b54','#d29c55','#7e8764','#343333','#8d191f']},
  Prishtina:{label:'Atelier',color:'#ebc581',palette:['#231f24','#ba9777','#7d2635','#f7eddb','#49505c','#191c20','#af8446']},
  Gjlian:{label:'Pit Lane',color:'#6acfff',palette:['#154399','#ea5718','#19a8ad','#e3edf5','#1d2331','#f0b920','#c43325']}
}
// ID, look, ape outerwear, human top, alternate top, trousers, footwear, fitted mesh IDs.
export const fabrics=[
  ['woodland','Ranger','Patrol vest','Camo shell','Recon tank','Field cargos','Patrol hikers',2,5,1,2],
  ['timber','Woodsmoke','Flannel jacket','Lumber overshirt','Plaid blouse','Flannel cargos','Trail boots',11,13,1,1],
  ['raw','Indigo ridge','Denim gilet','Raw denim jacket','Denim shirt','Selvedge jeans','Denim lows',2,4,4,0],
  ['damask','Opera','Brocade vest','Damask blazer','Silk tunic','Damask slacks','Opera shoes',3,12,2,5],
  ['check','Gallery','Check jacket','Houndstooth coat','Check knit','Check trousers','Check flats',3,1,7,4],
  ['oxblood','Vintage red','Quilted gilet','Wine biker','Quilted blouse','Leather skinnies','Wine ankle boots',2,15,8,3],
  ['apex','Slipstream','Racing jacket','Apex hoodie','Circuit jersey','Pit cargos','Apex runners',8,6,1,0],
  ['tiger','Wild card','Tiger puffer','Tiger tank','Tiger hoodie','Tiger denim','Tiger highs',5,8,4,1],
  ['loom','Crossroads','Loom jacket','Kilim knit','Kilim polo','Festival jeans','Woven lows',1,7,5,0]
]
export const bases={ape:{top:4},human:{top:16,bottom:9,shoes:6}}
export function fabricIndex(a,key){
  const n=a[key]-bases[a.model][key]
  return n>=0?n%fabrics.length:-1
}
export function fitted(a,key){
  const i=fabricIndex(a,key)
  if(i<0)return a[key]
  return fabrics[i][key==='top'?(a.top>=25?8:7):key==='bottom'?9:10]
}
// Slot, wire value, permanent receipt, label, description, price, original trim dye.
// These are shared across both characters on one profile.
export const accessories=[
  ['hat',5,'summit','Summit trapper','Fleece lining · ear flaps',72,6],
  ['hat',6,'guide','Guide boonie','Canvas brim · utility band',68,11],
  ['glasses',6,'snowline','Snowline goggles','Ice lens · padded frame',88,1],
  ['neck',6,'alpine','Alpine scarf','Ribbed wool · fringe',62,3],
  ['pack',5,'trek','Expedition 38','Ripstop · alpine harness',145,0],
  ['wrist',4,'field','Field timer','Steel dial · webbing strap',72,6],
  ['ears',4,'trail','Trail drops','Silver · turquoise',38,12],
  ['hat',7,'opera-hat','Opera fedora','Pinched crown · satin band',98,1],
  ['hat',8,'riviera','Riviera','Wide brim · ribbon bow',93,2],
  ['glasses',7,'gala','Gala frames','Smoked glass · gold hinges',112,5],
  ['neck',7,'pearl','Pearl collar','Double strand · ruby clasp',128,2],
  ['pack',6,'valet','Velvet saddle','Leather satchel · brass clasp',150,11],
  ['wrist',5,'heirloom','Heirloom','Gold links · black dial',115,5],
  ['ears',5,'solitaire','Solitaire drops','Gold · cut crystal',82,5],
  ['hat',9,'grid','Grid cap','Flat peak · racing stripe',75,8],
  ['hat',10,'lane','Pit crew','Headset · boom microphone',115,3],
  ['glasses',8,'pole','Pole position','Wraparound · mirrored fire',98,1],
  ['neck',8,'podium','Podium chain','Heavy links · race flag',116,5],
  ['pack',7,'sling','Sprint rig','Chest pouch · safety tape',110,1],
  ['wrist',6,'apex-watch','Lap timer','Digital split · twin straps',67,8],
  ['ears',6,'checker','Signal studs','Black enamel · lightning',49,4]
]
