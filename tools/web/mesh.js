// Separate interleaved vertex bytes into columns before gzip. Indices use
// first differences. The GLB header, textures and alignment remain untouched.
export function meshColumns(buffer,encode){
  const bytes=new Uint8Array(buffer)
  const length=new DataView(buffer).getUint32(12,true)
  const doc=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+length)))
  for(const view of doc.bufferViews){
    const stride=view.byteStride||(view.target===34963?2:0)
    if(!stride||view.byteLength<512||view.byteLength%stride)continue
    const start=28+length+(view.byteOffset||0)
    const data=bytes.subarray(start,start+view.byteLength)
    const src=data.slice(),count=data.length/stride
    const indices=view.target===34963
    for(let k=0;k<stride;k++){
      let prev=0
      for(let i=k,j=k*count;i<data.length;i+=stride,j++){
        if(encode){
          data[j]=src[i]-prev
          if(indices)prev=src[i]
        }else{
          data[i]=src[j]+prev
          if(indices)prev=data[i]
        }
      }
    }
  }
  return buffer
}
