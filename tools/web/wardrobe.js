// Only expand garments actually worn. Each getter caches its decoded part.
export function decodeWardrobe(buffer){
  const size=new DataView(buffer).getUint32(0,true)
  const {table,...data}=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,size)))
  const bytes=new Uint8Array(buffer,4+size)
  function expand([offset,count,scale]){
    const out=new Array(count)
    let last=0
    for(let i=0;i<count;i++){
      let u=0,shift=0,b
      do{
        b=bytes[offset++]
        u|=(b&127)<<shift
        shift+=7
      }while(b&128)
      last+=(u>>>1)^-(u&1)
      out[i]=last/scale
    }
    return out
  }
  const parts=data.parts={}
  for(const [key,row] of Object.entries(table)){
    Object.defineProperty(parts,key,{enumerable:true,configurable:true,get(){
      const links=Array.from({length:row.links[0][1]},()=>[])
      for(const column of row.links)expand(column).forEach((n,i)=>links[i].push(n))
      const values=expand(row.skin),skin=[]
      for(let i=0;i<values.length;){
        const length=values[i++]
        skin.push(values.slice(i,i+length))
        i+=length
      }
      const value={...row.info,links,skin,uv:expand(row.uv),tri:expand(row.tri)}
      Object.defineProperty(parts,key,{value,enumerable:true})
      return value
    }})
  }
  return data
}
