// Live interaction checks. Only the inspection stills use a separate lens.
const {chromium}=require('playwright'),fs=require('node:fs')
const assert=require('node:assert/strict')
const out=process.env.FRAMES||'previews/wildlife'
fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--use-angle=metal']})
 try{
  const page=await browser.newPage({viewport:{width:1600,height:900}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-500))})
  await page.goto('http://127.0.0.1:'+(process.env.PORT||4269)+'/')
  await page.waitForFunction(()=>window.ship?.stats.frames>=4,null,{timeout:120000})
  await page.keyboard.press('w')
  await page.waitForFunction(()=>ship.stats.frames>35)
  await page.evaluate(async()=>{
   const {cameraPass}=await import('/src/optics.js')
   const {renderer,scene,camera}=ship,render=cameraPass(renderer,false)
   const c=camera.clone()
   window.critter=id=>scene.getObjectByName(id)
   window.portrait=(id,x,y,z,h,fov)=>{
    const a=critter(id),p=a.position
    c.position.set(p.x+x,p.y+y,p.z+z)
    c.fov=fov;c.updateProjectionMatrix();c.lookAt(p.x,p.y+h,p.z)
    render(scene,c)
    return renderer.domElement.toDataURL('image/jpeg',.97).split(',')[1]
   }
  })
  async function capture(name,...args){
   const frame=await page.evaluate(a=>portrait(...a),args)
   fs.writeFileSync(out+'/'+name+'.jpg',Buffer.from(frame,'base64'))
  }
  const wait=(id,action)=>page.waitForFunction(([id,action])=>critter(id).userData.action===action,[id,action],{timeout:12000})
  await page.waitForFunction(()=>Math.abs(critter('Dove 0').children.find(o=>o.name==='DoveHead').rotation.y)<.24&&critter('Dove 0').userData.action==='rest')
  await capture('Dove','Dove 0',.36,.204,-.538,.118,30)
  await page.keyboard.down('w')
  await wait('Dove 0','flight')
  await page.waitForFunction(()=>critter('Dove 0').position.y>1.5)
  await page.keyboard.up('w')
  await page.screenshot({path:out+'/Takeoff.jpg',quality:95})
  await capture('Wing','Dove 0',.78,.28,-.66,.115,38)
  await wait('Dove 0','rest')
  const landing=await page.evaluate(()=>critter('Dove 0').position.toArray())
  console.log('Landing',landing)
  assert(Math.abs(landing[1]-2.41)<.01)
  await page.evaluate(()=>ship.p.set(14.5,0,-.8))
  await page.waitForTimeout(550)
  await capture('Hare','Hare 0',1.14,.36,.05,.244,32)
  await page.evaluate(()=>ship.p.set(16.64,0,-.68))
  await wait('Hare 0','bound')
  await page.waitForFunction(()=>critter('Hare 0').position.y>.2)
  await capture('Bound','Hare 0',.54,.18,1.36,.215,33)
  await page.waitForFunction(()=>critter('Hare 0').position.x>27.8&&critter('Hare 0').userData.action!=='bound')
  console.log('Hare',await page.evaluate(()=>critter('Hare 0').position.toArray()))
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})()
