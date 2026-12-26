import * as T from 'three'
import {atBooth} from '../life/calendar.js'
import {human} from '../characters/human.js'
import {initial} from '../characters/catalog.js'
import * as shapes from '../characters/shapes.js'
import {addShops} from '../shops/fronts.js'
import {hitsShop} from '../shops/locations.js'
import {ground as villageFloor, blocked as villageBlocked, road, buildings,walls} from '../layout.js'

// Preserve the village's light rig, sky, weather and actors across scene changes.
export function districts(scene, world) {
  const village = new T.Group()
  village.name = 'Gumnshita'
  for (const node of [...scene.children]) {
    if (node === world.people.group || node === world.sky || node === world.car || node.isPoints ||
        node.isDirectionalLight || node.isHemisphereLight ||
        scene.children.some(light => light.target === node)) continue
    village.add(node)
  }
  const doors=new WeakMap()
  doors.set(village,addShops(village,'Gumnshita'))
  scene.add(village)
  let name = 'Gumnshita', root = village, map
  const cache = new Map()

  async function load(city) {
    if (city === 'Gumnshita') return { group: village }
    const data = city === 'Prishtina' ? await import('../../districts/prishtina/index.js')
                                        : await import('../../districts/gjlian/market/index.js')
    // The district owns paths, dialogue and props. Layer the same fitted
    // human controller over its performances during a close encounter.
    const patrons=[]
    function patron(body,...args){
      const person=human(body,...args),actor=body.parent
      actor.marketActor=true
      patrons.push(actor)
      const motion=person.motion
      person.motion=(dt,t,state)=>motion(dt,t,actor.combat?{...state,combat:actor.combat,speed:0}:state)
      return person
    }
    const group = city==='Gjlian'?data.createDistrict(T,{human:patron,initial,shapes,occupied:world.people.occupied}):data.createDistrict(T)
    group.patrons=patrons
    try { await group.ready }
    catch (error) { group.dispose(); throw error }
    if(city==='Gjlian'){
      group.traverse(node=>{
        if(node.isGroup&&node.name.startsWith('Pedestrians '))node.visible=false
      })
      group.marketWeather=marketWeather(group.getObjectByName('Gjlian market'))
    }
    doors.set(group,addShops(group,city))
    group.visible = false
    scene.add(group)
    return { group, data }
  }

  async function show(city) {
    if (city === name) return
    if (!cache.has(city)) cache.set(city, load(city).catch(error => {cache.delete(city); throw error}))
    const {group, data} = await cache.get(city)
    if(api.warm)await api.warm(group,root).catch(()=>{})
    root.visible = false
    name = city
    map = data
    root = group
    root.visible = true
    world.people.enter(city,ground)
  }

  function ground(x,z) {
    if (!map) return villageFloor(x,z)
    if (map.canStand) return .04
    if (Math.abs(x) < 100 && Math.abs(z) < 80) {
      const ax = Math.abs(x), az = Math.abs(z)
      return ax > 5 && Math.abs(ax-64) > 4 && az > 6 && Math.abs(az-52) > 4 ? .14 : .024
    }
    return Math.max(.024,map.terrain(x,z))
  }

  function blocked(x,z,r=.33,feet=.1,shot=false) {
    if(feet<1.35&&atBooth(name,{x,z},r))return true
    if(feet<3.66 && hitsShop(name,x,z,r)) return true
    if (!shot && world.people.blocked(x,z,r)) return true
    if (!shot&&r>.15&&feet<1.85&&root.pedestrianBlocked?.(x,z,r))return true
    if (!map) return villageBlocked(x,z,r,feet)
    if (map.canStand) return !map.canStand(x,z,r,1.85,feet)
    const {min:lo,max:hi}=map.plan.tile
    if (x-r<lo[0]||x+r>hi[0]||z-r<lo[1]||z+r>hi[1]) return true
    for (const {min,max} of root.userData.collisions) {
      if (x>min[0]-r && x<max[0]+r && z>min[2]-r && z<max[2]+r) {
        const y=ground(x,z)+feet
        if (y<max[1] && y+1.85>min[1]) return true
      }
    }
    return false
  }

  function radar(ctx,atlas=false) {
    function path(points,width) {
      ctx.beginPath()
      ctx.lineWidth=width
      for (const [x,z] of points) ctx.lineTo(x,z)
      ctx.stroke()
    }
    ctx.strokeStyle=atlas?'#607c80':'#a8a694'
    ctx.fillStyle=atlas?'#3c565c':'#796f5f'
    if (!map) {
      ctx.beginPath(); ctx.lineWidth=6.6
      for (let z=-235;z<=140;z+=2) ctx.lineTo(road(z),z)
      ctx.stroke()
      if(atlas){
        ctx.save()
        ctx.lineWidth=.23;ctx.strokeStyle='#b7d0c6';ctx.setLineDash([2.5,3.5]);ctx.stroke()
        ctx.setLineDash([])
        for(const [x,z,w,d] of walls)ctx.fillRect(x-w/2,z-d/2,w,d)
        for(const [kind,x,z,r] of buildings){
          const [a,b]={Kulla:[10,8],Shtepia:[11,8],Dyqan:[9,7],Garazhi:[7,6]}[kind]
          const w=r%2?b:a,d=r%2?a:b
          ctx.fillRect(x-w/2,z-d/2,w,d)
          ctx.strokeStyle='#7b9e9c';ctx.strokeRect(x-w/2,z-d/2,w,d)
        }
        ctx.restore()
      }else for (const [,x,z] of buildings) ctx.fillRect(x-4,z-4,8,8)
    } else {
      if(map.river){
        ctx.save()
        const {left,right}=map.river
        ctx.fillStyle='#418caa'
        ctx.fillRect(left,-200,right-left,400)
        ctx.restore()
      }
      for (const {points,width} of map.roads ?? []) path(points,width)
      for (const route of map.routes ?? []) path(route.map(([x,,z])=>[x,z]),5)
      for (const {min,max} of root.userData.collisions) {
        if (min[1]>-2 && min[1]<2 && max[0]-min[0]>3 && max[2]-min[2]>3)
          ctx.fillRect(min[0],min[2],max[0]-min[0],max[2]-min[2])
      }
    }
  }
  let previousObjective
  function update(dt,focus,wet,night,objective){
    doors.get(root)(focus,dt)
    const answer=previousObjective==='peppers'&&objective==='promise'
    previousObjective=objective
    if(name!=='Gjlian')return
    if(answer)root.respond()
    for(const actor of root.patrons)if(actor.combat)actor.combatYaw=actor.rotation.y
    root.update(dt,focus)
    for(const actor of root.patrons)if(actor.combat)actor.rotation.y=actor.combatYaw
    root.marketWeather(wet,night)
  }
  const api={show, ground, blocked, radar, update, walkers:new Set(),animals:world.stock.animals,
    get bounds(){return map?.footprint??map?.plan.tile??{min:[-116,-235],max:[116,140]}},
    get root(){return root}, get name(){return name}}
  return api
}

// Local shop reflections, wet stone and stall lights follow the game's weather.
function marketWeather(market){
  const probe=new T.TextureLoader().load(new URL('../../districts/gjlian/market/reflections.jpg',import.meta.url).href)
  probe.mapping=T.EquirectangularReflectionMapping
  probe.colorSpace=T.SRGBColorSpace
  const stone=new Set(),bulbs=new Set(),glass=new Set()
  market.traverse(({material:m})=>{
    if(!m)return
    if(m.name==='granite'||m.name==='setts')stone.add(m)
    if(m.name==='bulbs')bulbs.add(m)
    if(m.name==='glass'){m.roughness=.105;m.opacity=.38;glass.add(m)}
    if(m.name==='glass'||m.name==='water')m.envMap=probe
  })
  const stall=new T.PointLight(0xffdfbb,1.3,5),cafe=new T.PointLight(0xffbc7f,5,10)
  stall.position.set(-19.6,2.58,-27.15)
  cafe.position.set(-52.4,2.78,-25)
  market.add(stall,cafe)
  let previous
  return (wet,night)=>{
    const mode=Number(wet)+2*Number(night)
    if(previous===mode)return
    previous=mode
    for(const m of stone){
      m.roughness=wet?.26:1
      m.metalness=wet?.15:0
      m.color.set(wet?0x9fa7b3:0xffffff)
    }
    for(const m of bulbs)m.emissiveIntensity=night?5:wet?2.2:1.2
    for(const m of glass){
      m.emissive.set(night?0x231506:wet?0x070604:0)
      m.envMapIntensity=night?.17:wet?.68:1.25
    }
    stall.intensity=night?5:wet?2.7:1.3
    cafe.intensity=night?32:5
  }
}
