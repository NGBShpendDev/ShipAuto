// Same six HDR faces and prefiltered roughness levels as the village probe.
// Three's external cube convention mirrors X relative to a render target.
export function villageProbe(T,bytes){
  const lut=Uint16Array.from({length:256},(_,i)=>T.DataUtils.toHalfFloat((2**(i/20)-1)/256))
  const faces=Array.from({length:6},()=>({width:256,height:256,mipmaps:[]}))
  let offset=0
  for(let size=256;size>=8;size>>=1){
    for(const face of faces){
      const data=new Uint16Array(size*size*4)
      for(let i=0;i<data.length;i+=4){
        data[i]=lut[bytes[offset++]]
        data[i+1]=lut[bytes[offset++]]
        data[i+2]=lut[bytes[offset++]]
        data[i+3]=0x3c00
      }
      face.mipmaps.push({width:size,height:size,data})
    }
  }
  if(bytes.length!==offset)throw Error('Incomplete village reflection')
  const env=new T.CompressedCubeTexture(faces,T.RGBAFormat,T.HalfFloatType)
  env.isPMREMTexture=true
  env.minFilter=T.LinearMipmapLinearFilter
  env.magFilter=T.LinearFilter
  env.needsUpdate=true
  return env
}
