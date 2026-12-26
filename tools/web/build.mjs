import {pack} from './pack.mjs'
import {createHash} from 'node:crypto'
// Build only the public client. Local game files and private art stay untouched.
import {cpSync,readdirSync,statSync,readFileSync,writeFileSync,mkdirSync,existsSync,renameSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {basename,dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../../', import.meta.url)))
const out = resolve('dist')
const temp = resolve('dist/.build-'+process.pid)
const dest = path => temp+'/'+path
const write = (path,source) => {
  mkdirSync(dirname(dest(path)),{recursive:true})
  writeFileSync(dest(path),source)
}
for (const path of ['assets','vendor','src','style.css','index.html','districts/gjlian','districts/prishtina']) {
  cpSync(path,dest(path),{recursive:true,filter(file){
    const name = basename(file)
    // Keep internal development notes and generation job IDs out of the public client.
    if (file.startsWith('src/') && name.endsWith('.md') || file==='assets/wardrobe/README.md' || /^districts\/.*\/README\.md$/.test(file) && !file.includes('/people/')) return false
    if (name.startsWith('.') || ['openape','source','stills','ws','node_modules','dist'].includes(name)) return false
    return !/\.(blend\d*|mp4|ts|py|cjs|log)$/.test(file) && !(file.startsWith("districts/") && /\/(preview[^/]*|verify.mjs|walk.js|tour.js|index.html)$/.test(file))
  }})
}
function edit(path,...changes) {
  let s = readFileSync(dest(path),'utf8')
  for (const [pattern,replacement] of changes) {
    const result=s.replace(pattern,replacement)
    if(result===s)throw Error('Check web build for '+path+' '+pattern)
    s=result
  }
  write(path,s)
}
// Keep the player, wardrobe and default appearance identical to the full game.
// Copy only the two files needed by the player. Other OpenApe art stays private.
for(const file of ['ape.glb','rig.js']){
  const path='assets/openape/art/hero/'+file
  write(path,readFileSync(path))
}
edit('src/collection.js', [',razz,sage',''], [/^  model\('razz'.+$/m,''], [',Razz:razz,Sage:sage',''])
edit('src/characters/residents.js', [/^import \{Rig\}.*$/m,''],
  [/if\(name==='Razz'\)\{[^]*?\}else motion=residentMotion/,'motion=residentMotion'],
  ['const looks={',"const looks={\n  Razz:['Dren',{hat:1,top:2,topColor:3}],Sage:['Hana',{top:3,cut:5,glasses:1}],"])
edit('src/phase4/campaign.js', [/^ +if\(!\(await fetch\(base.+$/m,''])
edit('src/phase4/panel.js', [/^ +if\(!preview\)\s*button\('Host private session'.*$/m,''],
  [/const match=\/\^#campaign=.*$/m,'const match=null'],['Campaign & co-op','Solo campaign'],['solo or host up to three cousins','solo'])
write('src/home/account.js',readFileSync('tools/web/guest.js'))
edit('src/home/social.js', [/export function friends\(game,button\)\{[^]*$/,"export function friends(){return '<section><h2>Solo edition</h2><p>Campaign progress and home upgrades are saved in this browser. Private rooms require the local edition.</p></section>'}\n"])
edit('src/game.js', [/ if\(\/\^#\[a-f0-9\].*\n else story.init\(\)/," story.init()"])
edit('index.html', [/<div id="invite">.*?<\/div>/,'<div id="invite">Solo edition · Saves on this device</div>'],
  ['<button id="share"','<button id="share" style="display:none"'],['Campaign &amp; co-op','Solo campaign'])
for (const module of ['world','village','campaign','radio-world','radio','protocol','series','rivals']) {
  const source = readFileSync('services/campaign/src/'+module+'.ts','utf8')
  write('radio/adapter/'+module+'.js',stripTypeScriptTypes(source).replaceAll(".ts'",".js'"))
}
write('radio/adapter/client.js',readFileSync('tools/web/solo.js'))
pack({dest,write,edit})
// Compare the actual delivered files across the shared checkout, release
// worktree and host, even when a contributor still has uncommitted changes.
const digest=createHash('sha256')
for(const path of readdirSync(temp,{recursive:true}).sort()){
  if(!statSync(dest(path)).isFile())continue
  if(path.startsWith('assets/openape/')&&path!=='assets/openape/art/hero/rig.js')throw Error('Unexpected OpenApe file')
  digest.update(path+'\0').update(createHash('sha256').update(readFileSync(dest(path))).digest())
}
const build=digest.digest('hex').slice(0,20)
write('build.json',JSON.stringify({build})+'\n')
console.log('ShipAuto web build',build)
const output=out+'/web'
if(existsSync(output))renameSync(output,out+'/.prior-'+Date.now())
renameSync(temp,output)
