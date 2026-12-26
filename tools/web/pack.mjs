import {readFileSync,readdirSync,unlinkSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync,gunzipSync} from 'node:zlib'
import {encodeWardrobe} from './characters.mjs'
import {meshColumns} from './mesh.js'

const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
function gzip(bytes){
  const packed=gzipSync(bytes,{level:9})
  packed[9]=3 // identical gzip header on macOS and Linux
  return packed
}
export function pack({dest,write,edit}){
  const files={},sizes={},columnar=[]
  let before=0,after=0
  function output(id,bytes,ext='bin'){
    const path='packs/'+id.replaceAll('/','-')+'.'+hash(bytes).slice(0,20)+'.'+ext
    write(path,bytes)
    after+=bytes.length
    if(ext==='bin'){files[id]=path;sizes[id]=bytes.length}
    return path
  }
  function take(path){
    const input=readFileSync(dest(path))
    before+=input.length
    unlinkSync(dest(path))
    return input
  }
  // The route book still loads gumnshita-pass.png on demand.
  const title=output('title',take('assets/title.webp'),'webp')
  const encoded=take('assets/people/geometry.js').toString().match(/export default '([^']+)'/)[1]
  const people=JSON.parse(gunzipSync(Buffer.from(encoded,'base64')))
  output('people',gzip(encodeWardrobe(people)))
  output('reflection',readFileSync('tools/web/baked/village.rgb.gz'))
  const models=['village','stock','openape/art/hero/ape','grove','mahalla','wildlife']
  for(const name of readdirSync('assets/collection').sort()){
    if(name.endsWith('.glb'))models.push('collection/'+name.slice(0,-4))
  }
  for(const id of models){
    const bytes=take('assets/'+id+'.glb')
    const plain=gzip(bytes)
    if(!id.startsWith('openape/')){
      const copy=Uint8Array.from(bytes).buffer
      const packed=gzip(new Uint8Array(meshColumns(copy,true)))
      if(packed.length<plain.length*.97){
        if(!bytes.equals(new Uint8Array(meshColumns(copy,false))))throw Error('Mesh round trip failed for '+id)
        columnar.push(id)
        output(id,packed)
        continue
      }
    }
    output(id,plain)
  }
  // Preserve full source art. Ignore stale derivatives when a scan changes.
  const scans={},baked=JSON.parse(readFileSync('tools/web/baked/sources.json'))
  for(const name of readdirSync('assets/scans').sort()){
    if(!name.endsWith('.webp'))continue
    const id=name.slice(0,-5),src=take('assets/scans/'+name)
    const data=hash(src)===baked[id]?readFileSync('tools/web/baked/'+name):src
    scans[id]=output('scan-'+id,data,'webp')
  }
  console.log('Title, characters, models and scans (bytes):',before,'->',after)
  write('src/packs.js','const files='+JSON.stringify(files,null,2)+'\nconst {scans,sizes,columnar}='+
    JSON.stringify({scans,sizes,columnar})+'\n'+['mesh','wardrobe','reflection','packs'].map(name=>readFileSync('tools/web/'+name+'.js','utf8')).join('\n'))
  edit('src/characters/body.js',[/import encoded[^]*?await new Response\(stream\).json\(\)/,
    "import {characterData} from '../packs.js'\nconst {base,joints,weights,targets,parts,eye}=await characterData"])
  for(const [path,loader,id] of [
    ['src/world.js','gltf','id'], ['src/collection.js','loader',"folder+'/'+id"]
  ])edit(path,[/^import/,"import {loadModel,scans,reflection,stage} from './packs.js'\nimport"],
    [loader+".loadAsync('assets/'+"+id+"+'.glb')",'loadModel('+loader+','+id+')'])
  edit('src/world.js',["loader.loadAsync('assets/scans/'+id+'.webp')","loader.loadAsync(scans[id])"],
    [' mineral.wrapS='," await stage('Building the village…',92)\n mineral.wrapS="],
    ['reflectVillage(renderer,scene,cars)','reflectVillage(renderer,scene,cars,await reflection)'])
  edit('src/collection.js',[/export function reflectVillage\([^]*?^\}/m,"export function reflectVillage(renderer,scene,cars,pixels){\n"+
    "  if(!pixels)return\n  const env=villageProbe(T,new Uint8Array(pixels))\n"+
    "  for(const car of cars)car.traverse(o=>{\n    if(!o.material?.isMeshStandardMaterial)return\n"+
    "    o.material.envMap=env\n    o.material.envMapIntensity=.85\n  })\n}\n"],
    ['import {loadModel,scans,reflection,stage}',"import {loadModel,villageProbe}"])
  // Show the same menu icons immediately, even on a slow cold start.
  const icons=readFileSync('src/ui/interface.js','utf8')
  for(const id of ['play','people','house','film','gear']){
    const icon=icons.match(new RegExp(" +"+id+":'([^']+)'"))
    if(icon)edit('index.html',['data-icon="'+id+'">','data-icon="'+id+'"><svg class="uiIcon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+icon[1]+'"/></svg>'])
  }
  edit('src/game.js',["const applyProperty=","const {stage}=await import('./packs.js')\nawait stage('Setting up traffic…',96)\nconst applyProperty="],
    ['window.ship={',"await stage('Preparing the first frame…',99)\nwindow.ship={"])
  const preload=['src/packs.js','src/game.js','src/world.js','vendor/three.module.js','vendor/three.core.js','vendor/loaders/GLTFLoader.js']
  // Flatten the critical module waterfall. Leave travel, interiors and
  // on-demand districts out of the preload list.
  for(const path of preload){
    if(!path.startsWith('src/'))continue
    const code=readFileSync(dest(path),'utf8')
    for(const match of code.matchAll(/^import [^'"]*?from ['"](\.[^'"]+\.js)['"]/gm)){
      const dep=new URL(match[1],'https://game.invalid/'+path).pathname.slice(1)
      if(dep.startsWith('src/')&&!preload.includes(dep))preload.push(dep)
    }
  }
  edit('index.html',['assets/title.webp',title],
    ['</head>',preload.map(path=>'<link rel="modulepreload" href="'+path+'">').join('\n')+'</head>'],
    ['<script id="gameModule" type="module" src="src/game.js"></script>','<script>'+readFileSync('tools/web/start.js','utf8')+'</script>'])
  edit('src/ui/flow.css',['../../assets/title.webp','../../'+title])
  edit('src/ui/landing.css',['../../assets/title.webp','../../'+title],
    [/$/,'\n'+readFileSync('tools/web/start.css','utf8')])
}
