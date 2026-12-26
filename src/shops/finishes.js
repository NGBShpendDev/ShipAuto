import * as T from 'three'
import {paths} from '../characters/icons.js'

export function artwork(w,h,paint){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const c=canvas.getContext('2d')
  let seed=6175
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  function text(value,x,y,size,color,tracking=0,face='system-ui',weight=800){
    c.textAlign='center'
    c.fillStyle=color
    c.font=weight+' '+size+'px '+face
    c.letterSpacing=tracking+'px'
    c.fillText(value,x+tracking*.5,y,w*.94)
  }
  paint(c,text,random)
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=4
  return texture
}
export function flooring(barber){
  const tex=artwork(1024,1024,(c,text,r)=>{
    c.fillStyle=barber?'#847f72':'#382319'
    c.fillRect(0,0,1024,1024)
    if(barber){
      for(let j=0;j<8;j++)for(let i=0;i<8;i++){
        c.fillStyle=(i+j)%2?'#e6d9bb':'#244041'
        c.fillRect(i*128+1,j*128+1,126,126)
        c.strokeStyle='#ffffff2b';c.strokeRect(i*128+2,j*128+2,124,124)
      }
    }else{
      for(let j=0;j<16;j++){
        const x=(j*130)%512
        for(let i=-1;i<2;i++){
          c.fillStyle=['#a87047','#b68255','#996641','#c18d5f','#b17a53'][Math.floor(r()*5)]
          c.fillRect(x+i*512+1,j*64+1,510,62)
        }
        for(let i=0;i<460;i++){
          c.fillStyle=i%2?'#32160016':'#fff3cf14'
          c.fillRect(r()*1024,j*64+r()*64,6+r()*180,.3+r()*1.4)
        }
      }
    }
    for(let i=0;i<90000;i++){
      c.fillStyle=i%2?'#fff6e01a':'#2717111a'
      c.fillRect(r()*1024,r()*1024,1+r()*2,1+r()*2)
    }
  })
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.repeat.set(3,3)
  return tex
}
export function brand(s,barber){
  return artwork(1536,650,(c,txt)=>{
    const accent=barber?'#efca88':s.color
    c.fillStyle=barber?'#113b39':'#181e24';c.fillRect(0,0,1536,650)
    c.strokeStyle=accent;c.lineWidth=5
    if(barber){
      c.strokeRect(25,25,1486,600)
      c.lineWidth=2;c.strokeRect(40,40,1456,570)
    }
    for(const dx of [224,960]){
      c.fillStyle=accent;c.fillRect(dx,146,352,5)
    }
    c.save();c.translate(696,78);c.scale(6,6);c.lineWidth=1.7;c.lineCap=c.lineJoin='round'
    c.stroke(new Path2D(paths[s.icon]));c.restore()
    txt(s.title,768,442,barber?254:270,'#fff2d5',barber?50:25,barber?'Georgia':'system-ui',barber?700:1000)
    txt(s.city.toUpperCase()+'   /   '+(barber?'KOSOVË':s.label.toUpperCase()),768,555,46,accent,barber?13:8)
  })
}
export function poster(s,variant){
  return artwork(640,896,(c,txt,r)=>{
    const colors=variant?['#ffc566','#cc5229','#8b3431','#202636']:['#ebcb98','#86ada4','#2a6569','#172c35']
    c.fillStyle='#f5e9cf';c.fillRect(0,0,640,896)
    c.fillStyle=colors[0];c.fillRect(30,30,580,836)
    c.fillStyle='#fff1ce';c.beginPath();c.arc(382,286,151,0,Math.PI*2);c.fill()
    for(let i=1;i<4;i++){
      c.fillStyle=colors[i];c.beginPath();c.moveTo(30,866)
      for(let x=30;x<=610;x+=5)c.lineTo(x,252+108*i+Math.sin(x*.013+i*3)*67+Math.sin(x*.032+i)*20-8*r())
      c.lineTo(610,866);c.fill()
    }
    txt(['SHARRI','RUGOVA','KARADAK'][['Gumnshita','Prishtina','Gjlian'].indexOf(s.city)],320,136,68,'#172c35',6)
    txt('K O S O V Ë',320,796,32,'#f7e6c8',9)
  })
}
export function lettering(label,accent){
  return artwork(768,142,(c,txt)=>{
    c.fillStyle='#111e20';c.fillRect(0,0,768,142)
    c.fillStyle=accent;c.fillRect(0,135,768,7)
    txt(label,384,94,62,'#ffedcf',8)
  })
}
export function rug(barber){
  return artwork(768,1024,(c,txt)=>{
    c.fillStyle=barber?'#512326':'#22262a';c.fillRect(0,0,768,1024)
    for(const i of [16,26,75]){
      c.strokeStyle=i===26?'#edc892':'#b7734c';c.lineWidth=i===26?3:7
      c.strokeRect(i,i,768-2*i,1024-2*i)
    }
    for(let i=0;i<16;i++)for(const s of [50,718]){
      c.save();c.translate(s,62+i*60);c.rotate(Math.PI/4);c.fillStyle=i%2?'#dcab70':'#ac4d36';c.fillRect(-11,-11,22,22);c.restore()
    }
    txt(barber?'TEHU':'FIJE',384,580,190,'#eccba4',15,barber?'Georgia':'system-ui')
    for(let i=0;i<1024;i+=3){c.fillStyle='#0002';c.fillRect(0,i,768,1)}
  })
}
