import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { validCode,validateManifest,validateCatalog,pngMetadata,sha256 } from './character-package-schema.mjs';

const project=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const command=process.argv[2],options={};
for(let i=3;i<process.argv.length;i+=2){if(!process.argv[i]?.startsWith('--')||!process.argv[i+1])throw Error('Use --option value');options[process.argv[i].slice(2)]=process.argv[i+1];}
const output=path.resolve(options.output||path.join(project,'characters'));
const root=path.dirname(output);
fs.mkdirSync(output,{recursive:true});
let lock;
const lockPath=output+'.lock';
if(command!=='verify')lock=fs.openSync(lockPath,'wx');
process.on('exit',()=>{if(lock!==undefined){fs.closeSync(lock);fs.unlinkSync(lockPath);}});
assert.equal(path.basename(output),'characters','Output must be a characters directory');
const indexPath=path.join(output,'index.json');
const catalog=fs.existsSync(indexPath)?JSON.parse(fs.readFileSync(indexPath,'utf8')):{schemaVersion:1,characters:[]};
validateCatalog(catalog);
const writeAtomic=(file,bytes)=>{fs.mkdirSync(path.dirname(file),{recursive:true});const temp=file+'.'+process.pid+'.tmp';let created=false;try{fs.writeFileSync(temp,bytes,{flag:'wx'});created=true;fs.renameSync(temp,file);}catch(error){if(created&&fs.existsSync(temp))fs.unlinkSync(temp);throw error;}};
const uri=text=>'data:text/javascript;base64,'+Buffer.from(text).toString('base64');
async function loadBuiltins(){
  const ts=await import('typescript');
  const compile=text=>ts.transpileModule(text,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ES2020}}).outputText;
  const capabilities=compile(fs.readFileSync(path.join(project,'src/characterCapabilities.ts'),'utf8')).replace(/import \{ importedCharacter \} from '.\/importedCharacterRegistry';/,'const importedCharacter=()=>undefined;');
  let source=compile(fs.readFileSync(path.join(project,'src/illustratedCharacters.ts'),'utf8'));
  source=source.replace(/import (\w+) from '(\.\/assets\/[^']+)';/g,(_,name,file)=>`const ${name}=${JSON.stringify(path.join(project,'src',file))};`)
    .replace(/import \{ importedCharacter \} from '.\/importedCharacterRegistry';/,'const importedCharacter=()=>undefined;')
    .replace("'./characterCapabilities'",JSON.stringify(uri(capabilities)));
  const definitions=await import(uri(source));
  const skins=await import(uri(compile(fs.readFileSync(path.join(project,'src/builtinCats.ts'),'utf8'))));
  return {definitions,skins};
}
async function configForBuiltin(layered){
  const {definitions,skins}=await loadBuiltins();
  const skin=Object.values(skins).find(value=>Array.isArray(value))?.find(s=>s.id===options.builtin);assert.ok(skin,'Unknown builtin');
  const code=options.code||'aecru/'+skin.id;
  const names={};for(const file of fs.readdirSync(path.join(project,'locales')).filter(f=>f.endsWith('.json'))){const locale=file.slice(0,-5);names[locale]=JSON.parse(fs.readFileSync(path.join(project,'locales',file),'utf8')).breeds[skin.id]||skin.name;}
  const config={schemaVersion:1,code,version:options.version||'1.0.0',engine:layered?'layered-2d-v1':'builtin-v1',builtinId:layered?null:skin.id,
    name:skin.name,names,author:'AEcru',license:'See repository LICENSE and character asset provenance',portrait:'',assets:{},appearance:null};
  if(!layered)return config;
  const definition=structuredClone(definitions.illustratedCharacter(skin.id));assert.equal(definition.id,skin.id,'Not a layered builtin');delete definition.id;
  const sources=new Map();
  function resource(file){if(!sources.has(file)){const name=sources.size===0?'body.png':`limb-${sources.size}.png`;sources.set(file,name);config.assets[name]=file;}return sources.get(file);}
  definition.body=resource(definition.body);config.portrait=definition.body;
  for(const group of ['hands','forearms'])if(definition[group])for(const sprite of Object.values(definition[group]))sprite.url=resource(sprite.url);
  config.appearance=definition;return config;
}
function build(config,baseDirectory){
  assert.ok(validCode(config.code),'Invalid code');
  const buffers=new Map();const m={...config,assets:[]};
  for(const [name,file]of Object.entries(config.assets||{})){const bytes=fs.readFileSync(path.resolve(baseDirectory,file));buffers.set(name,bytes);m.assets.push({name,...pngMetadata(bytes)});}
  validateManifest(m);
  const manifestBytes=Buffer.from(JSON.stringify(m,null,2)+'\n');assert.ok(manifestBytes.length<=65536);
  const relative=`characters/${m.code}/${m.version}/character.json`,destination=path.join(root,relative),digest=sha256(manifestBytes);
  const existing=catalog.characters.find(e=>e.code===m.code);
  if(existing){
    const previousBytes=fs.readFileSync(path.join(root,existing.manifest));assert.equal(previousBytes.length,existing.bytes);assert.equal(sha256(previousBytes),existing.sha256);
    const previous=JSON.parse(previousBytes);validateManifest(previous);
    assert.equal(previous.engine,m.engine,'A character code cannot change engine');assert.equal(previous.builtinId??null,m.builtinId??null,'A character code cannot change builtin ID');
    const compare=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);return x[0]-y[0]||x[1]-y[1]||x[2]-y[2];};
    assert.ok(compare(m.version,existing.version)>=0,'Refuse downgrade');
    if(m.version===existing.version)assert.equal(digest,existing.sha256,'Same version is immutable');
  }
  for(const [name,bytes]of buffers){const file=path.join(path.dirname(destination),name);if(fs.existsSync(file))assert.equal(sha256(fs.readFileSync(file)),sha256(bytes),'Existing asset differs');else writeAtomic(file,bytes);}
  if(fs.existsSync(destination))assert.equal(sha256(fs.readFileSync(destination)),digest,'Existing manifest differs');else writeAtomic(destination,manifestBytes);
  const entry={code:m.code,version:m.version,manifest:relative,bytes:manifestBytes.length,sha256:digest};
  catalog.characters=catalog.characters.filter(e=>e.code!==m.code);catalog.characters.push(entry);catalog.characters.sort((a,b)=>a.code.localeCompare(b.code));validateCatalog(catalog);
  writeAtomic(indexPath,JSON.stringify(catalog,null,2)+'\n');console.log(`Built ${m.code}@${m.version}`);
}
function verify(){
  for(const entry of catalog.characters){
    const bytes=fs.readFileSync(path.join(root,entry.manifest));assert.equal(bytes.length,entry.bytes);assert.equal(sha256(bytes),entry.sha256);
    const m=JSON.parse(bytes);validateManifest(m);assert.equal(m.code,entry.code);assert.equal(m.version,entry.version);
    for(const asset of m.assets){const data=fs.readFileSync(path.join(path.dirname(path.join(root,entry.manifest)),asset.name));assert.deepEqual({name:asset.name,...pngMetadata(data)},asset);}
  }
  console.log(`Verified ${catalog.characters.length} unique character codes and every manifest/PNG`);
}
if(command==='verify')verify();
else if(command==='build'){assert.ok(options.config,'--config is required');const file=path.resolve(options.config);build(JSON.parse(fs.readFileSync(file,'utf8')),path.dirname(file));}
else if(command==='export'||command==='builtin'){assert.ok(options.builtin,'--builtin is required');build(await configForBuiltin(command==='export'),project);}
else throw Error('Commands: build --config file; export --builtin id --code owner/slug; builtin --builtin id; verify. Optional --output characters --version 1.0.0');
