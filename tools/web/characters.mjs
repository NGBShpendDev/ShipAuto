// Convert the large clothing arrays into independent, lossless delta streams.
// All source positions/weights are fixed decimals. Refuse to round new data.
export function encodeWardrobe({parts,...rest}) {
  const streams=[]
  let offset=0
  function stream(values,scale=1){
    const bytes=Buffer.allocUnsafe(values.length*5)
    let length=0,last=0
    for(const value of values){
      const n=Math.round(value*scale)
      if(n/scale!==value||Math.abs(n)>0x3fffffff)throw Error('Unexpected wardrobe precision '+value)
      const d=n-last
      last=n
      let u=((d<<1)^(d>>31))>>>0
      while(u>=128){bytes[length++]=(u&127)|128;u>>>=7}
      bytes[length++]=u
    }
    streams.push(bytes.subarray(0,length))
    const desc=[offset,values.length,scale]
    offset+=length
    return desc
  }
  const table={}
  for(const [name,{links,skin,uv,tri,...info}] of Object.entries(parts)){
    table[name]={info,uv:stream(uv),tri:stream(tri),skin:stream(skin.flatMap(row=>[row.length,...row])),
      links:Array.from({length:9},(_,i)=>stream(links.map(row=>row[i]),i<3?1:100000))}
  }
  const header=Buffer.from(JSON.stringify({table,...rest}))
  const size=Buffer.alloc(4)
  size.writeUInt32LE(header.length)
  return Buffer.concat([size,header,...streams])
}
