module.exports=async(page)=>{
 const shot=async name=>{await page.waitForTimeout(600);await page.screenshot({path:'/tmp/'+name+'.jpg',quality:92})}
 const place=async(x,z,yaw=0)=>{await page.evaluate(([x,z,yaw])=>{ship.p.set(x,0,z);ship.me.root.rotation.y=Math.PI+yaw;dispatchEvent(new MouseEvent('mousemove',{buttons:1,movementX:0}));},[x,z,yaw])
 for(let i=0;i<9;i++){
 let delta=await page.evaluate(yaw=>yaw-ship.stats.yaw,yaw);if(Math.abs(delta)<.002)break
 await page.evaluate(d=>dispatchEvent(new MouseEvent('mousemove',{buttons:1,movementX:Math.round(-d/.003)})),delta)
 }}
 await place(-4,-7.72);await shot('kulla');await page.keyboard.press('e')
 await place(24,-10.65);await shot('fadil');await page.keyboard.press('e')
 await place(22,7.6);await shot('animals');await page.keyboard.press('e')
 await place(10,7);await shot('road')
 await place(2.23,1.8);await page.keyboard.press('f');await page.waitForTimeout(1750);await shot('car')
 await page.keyboard.down('w');await page.waitForTimeout(1050);await page.keyboard.up('w')
 console.log('drive',await page.evaluate(()=>[ship.stats,ship.p.toArray()]))
 await page.keyboard.press('t');await page.waitForTimeout(1600);await shot('rain')
}
