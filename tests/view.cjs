const {chromium}=require('playwright')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-angle=metal']})
try{
const page=await b.newPage({viewport:{width:1280,height:800}})
page.on('pageerror',e=>console.error(e.stack));page.on('console',m=>console.log(m.text().slice(0,950)))
await page.goto('http://127.0.0.1:'+(process.env.PORT||4178)+'/'+(process.argv[2]||''))
await page.waitForFunction(()=>window.ship?.stats.frames>4,null,{timeout:24000})
console.log(await page.evaluate(()=>({stats:ship.stats,render:ship.renderer.info.render,renderer:ship.renderer.getContext().getParameter(ship.renderer.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)})))
await page.screenshot({path:'/tmp/ship.jpg',quality:94})
await page.waitForTimeout(1100)
console.log(await page.evaluate(()=>ship.stats))
if(process.argv[3])await require('./'+process.argv[3]+'.cjs')(page)
}finally{await b.close()}
})()
