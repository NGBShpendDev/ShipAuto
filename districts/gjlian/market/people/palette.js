import * as T from '../../vendor/three.module.min.js'
import atlas from './maps.js'
export function palette(){
 const textures=new Map(), loading=[]
 function texture(id){
   if(!atlas[id])throw Error('Missing market texture '+id)
   if(typeof document==='undefined')return null
   if(!textures.has(id)){
     const t=new T.Texture()
     t.anisotropy=4
     if(!id.endsWith('N'))t.colorSpace=T.SRGBColorSpace
     const img=new Image()
     img.src=atlas[id]
     loading.push(img.decode().then(()=>{t.image=img;t.needsUpdate=true}))
     textures.set(id,t)
   }
   return textures.get(id)
 }
 return {texture,ready:()=>Promise.all(loading)}
}
