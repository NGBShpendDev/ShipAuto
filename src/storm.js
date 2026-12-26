import * as T from 'three'

// Two soft pulses in a third of a second. Well under three flashes a second.
export const flicker=t=>t<0?0:Math.exp(-t*13)+(t>.17?.75*Math.exp(-(t-.17)*8):0)

// Heavy rain only. Light arrives first and thunder follows at the speed of sound.
export function strikes(random=Math.random){
 let next=5+random()*7,age=9,power=0
 const claps=[]
 return {
  advance(dt,rain){
   let strike=null,thunder=null
   age+=dt
   for(const clap of claps)clap.wait-=dt
   if(claps[0]?.wait<=0)thunder=claps.shift()
   if(rain>.7){
    next-=dt
    if(next<=0){
     const distance=320+random()*2100
     next=11+random()*21;age=0
     power=Math.max(.25,1-distance/2600)
     strike={distance,power}
     claps.push({wait:distance/340,level:power,distance})
     claps.sort((a,b)=>a.wait-b.wait)
    }
   }else next=Math.max(next,4)
   return {strike,thunder,flash:age<1.4?power*flicker(age):0}
  }
 }
}

function bolt(random,out){
 let n=0
 const p=out.position,array=p.array
 function limb(x,y,ground,spread,width,depth){
  let steps=0
  while(y>ground&&n<p.count/6&&steps++<40){
   const drop=7+random()*13,u=x+(random()-.5)*spread,v=Math.max(ground,y-drop)
   const w=width*(.55+.45*random())
   array.set([x-w,y,0,x+w,y,0,u-w,v,0,u-w,v,0,x+w,y,0,u+w,v,0],n++*18)
   if(depth&&random()<.17)limb(u,v,v-28-random()*42,spread*1.5,width*.45,0)
   x=u;y=v
  }
 }
 limb(0,215,-4,17,1.15,1)
 out.setDrawRange(0,n*6);p.needsUpdate=true
}

export function tempest(scene,sky){
 const weather=sky.material.uniforms,sequence=strikes()
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(90*18),3))
 const streak={position:geometry.attributes.position,setDrawRange:(a,b)=>geometry.setDrawRange(a,b)}
 const material=new T.MeshBasicMaterial({color:new T.Color(5,6,8.5),transparent:true,opacity:0,fog:false,depthWrite:false,side:T.DoubleSide})
 const mesh=new T.Mesh(geometry,material)
 mesh.name='Lightning';mesh.frustumCulled=false;mesh.visible=false
 scene.add(mesh)
 const hemi=scene.children.find(o=>o.isHemisphereLight)
 const glare=new T.Color(0xbfd2ff)
 return (dt,camera,{shown=true,thunder=()=>{}})=>{
  const now=sequence.advance(dt,weather.rain.value)
  if(now.thunder)thunder(now.thunder)
  const flash=shown?now.flash:0
  if(now.strike&&shown){
   // Mostly ahead of the player, always beyond the buildings.
   const yaw=Math.atan2(-camera.matrixWorld.elements[8],-camera.matrixWorld.elements[10])+(Math.random()-.5)*1.9
   mesh.userData.offset=new T.Vector3(Math.sin(yaw)*470,0,Math.cos(yaw)*470)
   mesh.rotation.y=yaw+Math.PI
   bolt(Math.random,streak)
  }
  weather.flash.value=flash
  mesh.visible=flash>.05&&!!mesh.userData.offset
  if(mesh.visible){
   mesh.position.copy(camera.position).add(mesh.userData.offset);mesh.position.y=camera.position.y-8
   material.opacity=Math.min(1,flash*1.6)
  }
  if(flash>.004){
   // Reuse the sky light. A new light would force new shader programs.
   hemi.intensity+=flash*2.1
   hemi.color.lerp(glare,Math.min(.7,flash))
   scene.fog.color.lerp(glare,flash*.22)
  }
 }
}
