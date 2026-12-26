import {accessories,fabrics} from './collections.js'
// Stable wire/save format. Append options to preserve existing item indices.
export const colors = ['#242731','#eee6d3','#bd3e29','#de8329','#e5bb46','#6d7545','#206959','#4472a1','#474071','#996484','#8a583e','#8c9598']
export const dyes = ['Original', ...colors,'#00b9b6','#ff942c','#a662db','#a8e0ff','#ed234c','#23734d']
export const skins = ['#f8cfb2','#eab38f','#d9986c','#b77550','#935634','#70412c','#512e22','#39221e']
export const hairColors = ['#201d22','#422b22','#663e26','#a76a36','#dab474','#d5d0c7','#8b3424','#673651','#304467','#317664']
export const eyes = ['#402619','#7c482a','#ad823e','#667547','#368184','#5684b4','#8a939d']
export const face = {
  origin:['Classic','Sculpted','Soft','Blended'], age:100, skin: skins, jaw: 100, chin:100, chinHeight:100, cheeks: 100, eyeSize: 100, spacing: 100, eyeTilt:100, iris: eyes,
  brows: ['Natural','Straight','Arched','Bold','Fine','Feathered','Wispy','Defined'], browHeight:100, browAngle:100,
  nose: 100, bridge: 100, noseTip:100, nostrils:100,
  lips: 100, lipCurve:100, makeup: ['Natural','Eyeliner','Red lip','Plum lip','Smoky'], detail: ['None','Freckles','Beauty mark','Brow scar','Blush'],
}
export const body = {frame:['Male','Female'], height:100, shoulders:100, waist:100, hips:100, build:100, tattoo:['None','Double band','Chevron','Sleeve']}
export const hair = {
  cut:['Crop','Slick back','Curls','Braid','Bob','Ponytail','Long','Bald','Side sweep','Quiff','Ringlets','Loose layers','Twin braids','Low bun','Blunt fringe','Loose braid','Waves','High fade','Buzz cut','Undercut','Frost fade','Berry braid','Honey waves','Midnight bob'],
  hairColor:hairColors, beard:['Clean shave','Moustache','Goatee','Full beard','Stubble','Scruffy','Boxed beard','Long beard','Walrus','Chin strap','Anchor','Van Dyke','Soul patch','Heavy stubble','Sideburns'],
  beardColor:hairColors, beardDensity:100,
}
const common = {
  hat:['None','Cap','Beanie','Bucket hat','Western hat'], hatColor:dyes,
  glasses:['None','Shades','Clear frames','Round','Visor','Sunset pilots'], lensColor:dyes,
  neck:['None','Gold chain','Silver chain','Bandana','Headphones','Compass chain'], neckColor:dyes,
  pack:['None','Daypack','Rucksack','Radio pack','Courier bag'], packColor:dyes,
  ears:['None','Studs','Gold hoops','Silver hoops'], earColor:dyes,
  wrist:['None','Watch','Sweatbands','Cuffs'], wristColor:dyes,
}
export const clothes = {
  ape:{
    top:['Biker vest','Field vest','Puffer','Track jacket'], topColor:dyes,
    bottom:['Shorts','Cargos','Joggers'], bottomColor:dyes,
    shoes:['Flip-flops','Trainers','Boots'], shoeColor:dyes,
  },
  human:{
    top:['Crew tee','Knit sweater','Utility jacket','Tailored suit','Button-up','Tank top','Long sleeve','Polo','Zip hoodie','Striped tee','Cable knit','Overshirt','Tunic','Lace-up blouse','Nordic knit','Off shoulder'], topColor:dyes,
    bottom:['Jeans','Cargos','Slacks','Shorts','Straight jeans','Chain trousers','Washed denim','Wool pants','Skinny jeans'], bottomColor:dyes,
    shoes:['Trainers','Boots','Hikers','Ankle boots','Flats','Leather shoes'], shoeColor:dyes,
  },
}
for(const [slot,index,,name] of accessories)common[slot][index]=name
clothes.ape.top.push(...fabrics.map(row=>row[2]))
for(const [slot,column] of [['top',3],['top',4],['bottom',5],['shoes',6]])
  clothes.human[slot].push(...fabrics.map(row=>row[column]))
export const gear = common
export const options = {
  ape:{...clothes.ape,...common},
  human:{...body,...face,...hair,...clothes.human,...common},
}
export function initial(model='ape'){
  const result={model}
  for(const [key,choices] of Object.entries(options[model])) result[key]=choices===100?50:0
  return Object.assign(result,model==='ape'?{hat:3}:{skin:2,cut:0,hairColor:1,beardColor:1,top:2,brows:5})
}
export function validLook(value){
  if(!value || !['ape','human'].includes(value.model))return false
  const schema=options[value.model]
  return Object.keys(value).length===Object.keys(schema).length+1 &&
    Object.entries(schema).every(([key,choices])=>{
      const n=value[key]
      return Number.isInteger(n)&&n>=0&&n<=(choices===100?100:choices.length-1)
    })
}
export function outfit(look){
  const data={}
  for(const key of Object.keys({...clothes[look.model],...common}))data[key]=look[key]
  return data
}

// Starting points affect identity only. Clothes and accessories stay equipped.
export const presets={
  Arben:{age:69,cut:17,brows:7,chin:65,browAngle:42,jaw:74,cheeks:63,build:70,shoulders:75,beard:4,iris:1},
  Elira:{frame:1,height:30,shoulders:16,hips:74,waist:15,build:21,jaw:14,eyeSize:79,cut:6,brows:2,makeup:1,skin:1,iris:3},
  Luan:{origin:1,noseTip:44,nostrils:60,height:94,build:88,skin:5,cut:2,hairColor:0,beardColor:0,beard:2,cheeks:82,nose:79,brows:3},
  Nora:{browHeight:60,chinHeight:46,frame:1,origin:3,height:73,shoulders:20,hips:64,waist:27,build:32,skin:4,jaw:21,cut:3,eyeSize:62,lips:73,detail:2,brows:4,makeup:3},
  Dren:{age:39,height:47,build:24,skin:1,cut:0,hairColor:3,iris:5,detail:1,bridge:63,spacing:61,nose:36},
  Hana:{eyeTilt:69,lipCurve:59,frame:1,origin:2,height:46,shoulders:8,waist:23,hips:70,build:25,skin:3,cut:4,hairColor:6,jaw:18,detail:4,eyeSize:69,lips:54,makeup:2},
}
export function applyPreset(look,name){
  const start=initial('human')
  for(const k of Object.keys({...body,...face,...hair}))look[k]=presets[name][k]??start[k]
}
