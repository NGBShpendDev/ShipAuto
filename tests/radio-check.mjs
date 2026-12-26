// Run the live browser checks against a fresh game and a throwaway campaign.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
const cwd=fileURLToPath(new URL('..',import.meta.url))
const server=spawn(process.execPath,['server.mjs'],{cwd,env:{...process.env,PUBLIC_ORIGIN:'',RENDER_EXTERNAL_URL:'',PLAYER_DB:':memory:',PORT:'0',HOST:'127.0.0.1',CAMPAIGN_EXTERNAL:'0',CAMPAIGN_DB:':memory:'},stdio:['ignore','pipe','inherit']})
try{
 const port=await new Promise((resolve,reject)=>{
  server.stdout.on('data',chunk=>{
   const match=String(chunk).match(/port:\s*(\d+)/)
   if(match)resolve(match[1])
  })
  server.once('exit',()=>reject(Error('Game server stopped before listen')))
 })
 const scenarios=process.argv.includes('streets')?['streets']:['touring','radio','radio-story','touring-cities','life']
 for(const script of scenarios.filter(s=>process.argv.length===2||process.argv.slice(2).includes(s))){
  const child=spawn(process.execPath,['tests/'+script+'.cjs'],{cwd,env:{...process.env,PORT:port},stdio:'inherit'})
  const [code]=await once(child,'exit')
  if(code!==0)throw Error(script+' failed')
 }
}finally{server.kill('SIGTERM')}
