// Run after verify.mjs. Exercise the shipped decoders against the source art.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,readdirSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {meshColumns} from './mesh.js'
import {decodeWardrobe} from './wardrobe.js'
import {villageProbe} from './reflection.js'
import * as T from '../../vendor/three.module.js'
process.chdir(fileURLToPath(new URL('../../',import.meta.url)))
const read=path=>readFileSync('dist/web/'+path)
for(const [,css] of read('index.html').toString().matchAll(/href="([^"]+\.css)"/g)){
  assert.ok(existsSync(resolve('dist/web',css)),'Missing stylesheet '+css)
}
for(const name of readdirSync('dist/web/src/ui').filter(name=>name.endsWith('.css'))){
  const path='src/ui/'+name
  for(const [,url] of read(path).toString().matchAll(/url\(["']?(\.\.?\/[^"')]+)["']?\)/g)){
    assert.ok(existsSync(resolve('dist/web',dirname(path),url)),path+' references missing '+url)
  }
}
const text=read('src/packs.js').toString()
const files=JSON.parse(text.split('const files=')[1].split('\nconst {scans')[0])
const {scans,columnar}=JSON.parse(text.split('const {scans,sizes,columnar}=')[1].split('\n')[0])
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
for(const path of [...Object.values(scans),...Object.values(files)]){
  assert.ok(path.includes(hash(read(path)).slice(0,20)),path)
}
const unpack=id=>Uint8Array.from(gunzipSync(read(files[id]))).buffer
const data=decodeWardrobe(unpack('people'))
const encoded=readFileSync('assets/people/geometry.js','utf8').match(/export default '([^']+)'/)[1]
assert.deepEqual(data,JSON.parse(gunzipSync(Buffer.from(encoded,'base64'))))
for(const id of Object.keys(files)){
  if(['people','reflection'].includes(id))continue
  const input=unpack(id)
  const bytes=columnar.includes(id)?meshColumns(input,false):input
  assert.equal(hash(Buffer.from(bytes)),hash(readFileSync('assets/'+id+'.glb')),id)
}
const probe=villageProbe(T,new Uint8Array(unpack('reflection')))
assert.equal(probe.image.length,6)
for(const face of probe.image){
  assert.deepEqual(face.mipmaps.map(m=>m.width),[256,128,64,32,16,8])
  assert.ok(face.mipmaps.every(m=>m.data.some((v,i)=>i%4!==3&&v>0)))
}
console.log('Verified UI assets, model bytes, wardrobe data, reflection faces, mip levels and scan hashes.')
