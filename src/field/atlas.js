// Survey points are in the active district's metre space. The three briefs
// use the same insect motion as free roam, including takeoff and landing.
export const species=[
 {name:'Painted lady',color:'#ec8342',accent:'#fce5a8',mark:'#4076aa'},
 {name:'Common blue',color:'#507cda',accent:'#c7eaff',mark:'#ed8e30'},
 {name:'Swallowtail',color:'#f4d356',accent:'#fff4bc',mark:'#2b80bd'}
]
export const briefs=['Photograph a landing','Catch open wings','Freeze a flight']
export const fieldSites=[
 ['Gumnshita','Pear blossom',-7.3,5.8,0,0],
 ['Gumnshita','Pasture blue',19,7,1,1],
 ['Gumnshita','Spring meadow',-6,34,2,2],
 ['Prishtina','Kurrizi garden',-2.5,11,1,0],
 ['Prishtina','Linden court',34,18,2,1],
 ['Prishtina','North passage',2,-18,0,2],
 ['Gjlian','Market flowers',-10,-7,2,0],
 ['Gjlian','Orchard edge',-113,-99,0,1],
 ['Gjlian','Hall garden',-58,49,1,2]
].map(([city,title,x,z,kind,mode],i)=>{
 const label=briefs[mode]
 return {id:'wings'+i,city,type:'field',title,kind,mode,x,z,label,stops:[{x,z,label}],
  detail:species[kind].name+' · '+label+'. Approach on foot and press Y for the macro lens.'}
})
export const folioId=city=>(city==='Gjlian'?'J':city[0])+'folio'
export const countShots=(shots,city)=>fieldSites.filter(s=>(!city||s.city===city)&&shots?.[s.id]).length
export function flight(t,kind){
 const cycle=8.5+kind*.7
 const u=t%cycle/cycle
 const a=Math.PI*Math.min(1,u/.46)
 const lift=Math.sin(a)**2
 const airborne=lift>.05
 const opening=airborne?.5+.5*Math.cos(51*t):.5+.5*Math.cos(2.9*t)
 return {x:.083*Math.sin(2*a)*lift,y:.059*lift,z:.036*Math.sin(3*a)*lift,
  bank:lift*Math.cos(2*a)*.43,opening,airborne,landing:u>=.46&&u<.72}
}
export function assess(mode,pose,error){
 const ready=[pose.landing,pose.opening>.74&&!pose.airborne,pose.airborne&&pose.y>.018][mode]
 const focus=Math.max(0,1-Math.abs(error)/.028)
 const pass=ready&&focus>.32
 const score=pass?Math.round(45+40*focus+15*pose.opening):0
 return {score,ready,focus,pass}
}
