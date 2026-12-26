// Mount the same campaign API on the same origin as the game. Browser adapter
// modules come from the same source revision as the SQLite command handler.
import {createCampaignServer} from './src/server.ts'
import {readFile} from 'node:fs/promises'
import {mkdirSync} from 'node:fs'
import {homedir} from 'node:os'
import {resolve,dirname} from 'node:path'
import {stripTypeScriptTypes} from 'node:module'

let api
export async function localCampaign(req,res,server,origins,backup) {
  if(!origins.some(origin=>new URL(origin).host===req.headers.host) || (req.headers.origin&&!origins.includes(req.headers.origin))){
    res.writeHead(403);res.end();return
  }
  req.url=req.url.slice('/radio'.length)
  const asset=/^\/adapter\/(client|campaign|protocol|village|radio)\.js$/.exec(req.url)
  if(req.method==='GET'&&asset) {
    const source=await readFile(new URL('./src/'+asset[1]+'.ts',import.meta.url),'utf8')
    const js=stripTypeScriptTypes(source).replaceAll(".ts'",".js'")
    res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'})
    res.end(js)
    return
  }
  if(!api){
    const file=process.env.CAMPAIGN_DB || resolve(homedir(),'.shipauto','campaign.sqlite')
    if(file!==':memory:')mkdirSync(dirname(file),{recursive:true,mode:0o700})
    api=createCampaignServer({file,origins,checkpoint:backup?.flush})
    server.once('close',()=>api.close())
  }
  api.emit('request',req,res)
}
