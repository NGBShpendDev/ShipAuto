import {readFileSync, readdirSync, unlinkSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'

export function pack({dest,write,edit}) {
  const files={}
  let before=0,after=0
  function emit(id,path,data,ext='bin'){
    const bytes=readFileSync(path)
    const packed=data||gzipSync(bytes,{level:9})
    // Match the host's Unix gzip OS byte on macOS as well. Otherwise equal
    // models generate different cache URLs and build IDs on each platform.
    if(!data)packed[9]=3
    const hash=createHash('sha256').update(packed).digest('hex').slice(0,20)
    const name='packs/'+id.replaceAll('/','-')+'.'+hash+'.'+ext
    write(name,packed)
    unlinkSync(dest(path))
    before+=bytes.length
    after+=packed.length
    return name
  }
  const title=emit('title','assets/gumnshita-pass.png',readFileSync('tools/web/title.webp'),'webp')
  const geometry='assets/people/geometry.js'
  const encoded=readFileSync(geometry,'utf8').match(/export default '([^']+)'/)[1]
  files.people=emit('people',geometry,Buffer.from(encoded,'base64'))
  const models=['village','stock','openape/art/hero/ape','grove','mahalla','wildlife']
  for(const name of readdirSync('assets/collection').sort()){
    if(name.endsWith('.glb'))models.push('collection/'+name.slice(0,-4))
  }
  for(const id of models)files[id]=emit(id,'assets/'+id+'.glb')
  console.log('Title, characters and models (raw bytes):',before,'->',after)
  write('src/packs.js','const files='+JSON.stringify(files,null,2)+'\n'+readFileSync('tools/web/packs.js','utf8'))
  edit('src/characters/body.js',[/import encoded[^]*?await new Response\(stream\).json\(\)/,
    "import {characterData} from '../packs.js'\nconst {base,joints,weights,targets,parts,eye}=await characterData"])
  for(const [path,loader,id] of [
    ['src/world.js','gltf','id'], ['src/collection.js','loader',"folder+'/'+id"]
  ])edit(path,[/^import/,"import {loadModel} from './packs.js'\nimport"],
    [loader+".loadAsync('assets/'+"+id+"+'.glb')",'loadModel('+loader+','+id+')'])
  const preload=['src/packs.js','src/game.js','src/world.js','vendor/three.module.js','vendor/three.core.js','vendor/loaders/GLTFLoader.js']
  edit('index.html',['assets/gumnshita-pass.png',title],
    ['</head>',preload.map(path=>'<link rel="modulepreload" href="'+path+'">').join('\n')+'</head>'],
    ['<script type="module" src="src/game.js"></script>','<script>'+readFileSync('tools/web/start.js','utf8')+'</script>'])
  edit('src/ui/interface.css',['../../assets/gumnshita-pass.png','../../'+title],
    [/$/,'\n'+readFileSync('tools/web/start.css','utf8')])
}
