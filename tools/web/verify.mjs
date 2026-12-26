// Build fresh in each checkout. Compare delivered bytes, independent of Git
// history, generated timestamps and the local multiplayer configuration.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'

function build(cwd){
  for(const script of ['build','check-starter']){
    execFileSync(process.execPath,['tools/web/'+script+'.mjs'],{cwd,stdio:'inherit'})
  }
  return JSON.parse(readFileSync(resolve(cwd,'dist/web/build.json'))).build
}
const root=fileURLToPath(new URL('../../',import.meta.url))
const local=build(root)
const target=process.argv[2]
if(target){
  let other
  if(target==='--live'){
    const r=await fetch('https://shipauto-dock.vercel.app/build.json',{cache:'no-store',signal:AbortSignal.timeout(15000)})
    if(!r.ok)throw Error('Cannot verify live release. Build ID request returned '+r.status)
    other=(await r.json()).build
  }else{
    other=build(resolve(target))
  }
  if(other!==local)throw Error('Web builds differ. Working copy '+local+', '+target+' '+other)
  console.log('Matching ShipAuto builds',local,target)
}
