export const {sin,cos,abs,min,max,hypot,PI}=Math
export const clamp=(x,a,b)=>min(b,max(a,x)), smooth=x=>(x=clamp(x,0,1),x*x*(3-2*x))
export const mix=(a,b,t)=>a+(b-a)*t, damp=(a,b,k,dt)=>mix(a,b,1-Math.exp(-k*dt))
export const angle=(a,b)=>Math.atan2(sin(b-a),cos(b-a))
export const road=z=>10+smooth((-z-20)/60)*(sin((z+20)*.043)*16+sin(z*.017)*25)+smooth((z-18)/70)*22*sin(z*.039)
export function ground(x,z){
 const d=max(0,abs(x-road(z))-5)
 return smooth((abs(z)-29)/95)*(4*sin(z*.026)+2.3*cos(z*.055))+smooth(max((abs(z)-34)/60,(abs(x)-33)/35))*smooth(d/44)*(4.1+3.9*cos(.06*x+.035*z)+1.45*sin(x*.12-z*.051)+.47*sin(x*.29+z*.17))
}
export const buildings=[['Kulla',-4,-10,0],['Garazhi',-14,0,1],['Dyqan',24,-12,0],
 ['Shtepia',23,21,3],['Shtepia',-11,24,1],['Shtepia',-26,-16,1],['Shtepia',23,-32,3],
 ['Shtepia',-10,-32,1],['Shtepia',-25,9,1],['Kulla',-24,-34,1]]
export const walls=[],boxes=[]
export function block(x,z,w,d,h=4){boxes.push([x-w/2,z-d/2,x+w/2,z+d/2,h])}
for(const [name,x,z,r] of buildings){
 const [w,d,g]={Kulla:[10,8,1.64],Garazhi:[7,6,5.04],Dyqan:[9,7,2.24],Shtepia:[11,8,0]}[name]
 if(!g){block(x,z,d,w,7);block(x+(r===1?4.9:-4.9),z,1.8,w-1,6);continue}
 function rect(a,b,c,f,h){r?block(x+b,z-a,f,c,h):block(x+a,z+b,c,f,h)}
 rect(0,-d/2+.2,w,.4)
 for(const s of [-1,1]){
  rect(s*(w/2-.21),0,.48,d)
  rect(s*(w+g)/4,d/2-.19,(w-g)/2,.5)
  if(name==='Kulla'){
   rect(3.88*s,0,1.56,5.25,1.2)
   for(let i=1;i<=3;i++)rect(s*i*1.53,5.58,.22,.22)
  }
 }
 if(name==='Kulla')rect(0,.51,2.23,2.23,.49)
 if(name==='Garazhi')rect(0,-2.28,3,.96,1)
 if(name==='Dyqan')rect(0,-.85,6,.79,1.2)
}
for(let a of [[-3,9,17,.44,1.05],[5.4,6.4,.43,5.2,1.1],[5.4,-10.1,.43,12.8,1.1],[-8,-16,27,.46,1.35],[15,-12,.45,12,1],[25,-3,12,.4,.85],[-12,14,25,.41,.85]]){
 walls.push(a);block(...a)
}
export function blocked(x,z,r=.33,y=.1){
 if(abs(x)>116||z>140||z< -235)return true
 for(const b of boxes)if(y<b[4]&&x>b[0]-r&&x<b[2]+r&&z>b[1]-r&&z<b[3]+r)return true
 return false
}
export const carSpawn={x:2.24,z:.2,yaw:-PI/2}
export const jobs=[
 ['Kthimi','Take the keys from the table in the tower house (kulla)',-4,-8.06,'Hava','Mirë se erdhe! Çelësat i ke mbi sofër.','Welcome home! Take the keys. Your cousin’s been waiting.'],
 ['Te Fadili','Meet Fadil at the arms shop',24,-11.4,'Fadil','O kushëri, sot po ruaj delet!','Cousin, guess who’s on sheep duty today? Find my dog down by the pasture.'],
 ['Në kullotë','Check on the dog by the sheep',22,5,'Fadil','Qeni në vend. Po ti, a din me vozitë?','The dog’s where he should be. Now let’s see if you can drive. Take a car to the ridge.'],
 ['Rruga e gjatë','Drive a car to the ridge',road(-117),-117,'Hava','Mos e harro rrugën për në shtëpi!','Remember the way home! Bring it back to our garage.'],
 ['Rruga e gjatë','Park inside the family garage',-13.28,0,'Fadil','Hajde për kafe!','Come for coffee. I’ll tell everyone you only stalled twice.']
]
export const plan={Prishtina:35,Gjlian:10,countryside:55}
