import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { validateManifest,validateCatalog,validCode,validVersion,pngMetadata,sha256 } from './character-package-schema.mjs';
const project=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const catalog=JSON.parse(fs.readFileSync(path.join(project,'characters/index.json'),'utf8'));
validateCatalog(catalog);
const sample=JSON.parse(fs.readFileSync(path.join(project,'characters/aecru/lucky/1.0.0/character.json'),'utf8'));
let count=0;const check=(name,fn)=>{fn();count++;console.log('PASS',name);};
check('catalog unique codes and authored manifest',()=>{validateManifest(sample);assert.ok(catalog.characters.some(e=>e.code===sample.code));});
check('invalid IDs, semantic versions and hostile resource metadata',()=>{
 for(const code of ['../cat','a/../b','A/cat','a/%2f','a\\b','a/b/c'])assert.ok(!validCode(code));
 for(const version of ['1','v1.0.0','01.0.0','1.0.0-beta'])assert.ok(!validVersion(version));
 for(const mutate of [m=>m.appearance.script='no',m=>m.appearance.hands.left.crop=[0,0,999999,1],m=>m.assets[0].name='../escape.png',m=>m.assets[0].width=999999,m=>m.names['en-US']='bad\u0080text']){
  const changed=structuredClone(sample);mutate(changed);assert.throws(()=>validateManifest(changed));
 }
});
check('PNG CRC, compressed stream and image bounds',()=>{
 const bytes=fs.readFileSync(path.join(project,'characters/aecru/lucky/1.0.0/body.png'));
 assert.equal(pngMetadata(bytes).sha256,sample.assets[0].sha256);
 const broken=Buffer.from(bytes);broken[broken.length>>1]^=1;assert.throws(()=>pngMetadata(broken));assert.throws(()=>pngMetadata(bytes.subarray(0,40)));
});
check('nine-language library labels are complete',()=>{
 const dictionaries=fs.readdirSync(path.join(project,'locales')).filter(f=>f.endsWith('.json')).map(file=>JSON.parse(fs.readFileSync(path.join(project,'locales',file),'utf8')).characterLibrary);
 for(const dictionary of dictionaries){assert.deepEqual(Object.keys(dictionary).sort(),Object.keys(dictionaries[0]).sort());assert.ok(Object.values(dictionary).every(v=>typeof v==='string'&&v.trim()));}
});
const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'deskling-package-verify-'));
try{
 check('immutable versions, downgrade prevention and catalog-last publishing',()=>{
  const config={...sample,assets:Object.fromEntries(sample.assets.map(a=>[a.name,path.join(project,'characters/aecru/lucky/1.0.0',a.name)]))};
  const file=path.join(temporary,'config.json'),output=path.join(temporary,'characters');fs.writeFileSync(file,JSON.stringify(config));
  const run=()=>execFileSync(process.execPath,[path.join(project,'scripts/character-pack.mjs'),'build','--config',file,'--output',output],{stdio:'pipe'});
  run();const before=fs.readFileSync(path.join(output,'index.json'));run();assert.deepEqual(fs.readFileSync(path.join(output,'index.json')),before);
  config.name='Same version changed';fs.writeFileSync(file,JSON.stringify(config));assert.throws(run);assert.deepEqual(fs.readFileSync(path.join(output,'index.json')),before);
  config.version='0.9.0';fs.writeFileSync(file,JSON.stringify(config));assert.throws(run);assert.deepEqual(fs.readFileSync(path.join(output,'index.json')),before);
  config.version='1.0.1';fs.writeFileSync(file,JSON.stringify(config));run();
  const after=JSON.parse(fs.readFileSync(path.join(output,'index.json')));assert.equal(after.characters[0].version,'1.0.1');
  const manifestBytes=fs.readFileSync(path.join(temporary,after.characters[0].manifest));assert.equal(sha256(manifestBytes),after.characters[0].sha256);
  assert.ok(!fs.existsSync(output+'.lock'));
  const builtin=JSON.parse(fs.readFileSync(path.join(project,'characters/aecru/black/1.0.0/character.json'),'utf8'));
  fs.writeFileSync(file,JSON.stringify({...builtin,assets:{}}));run();const fixedEngine=fs.readFileSync(path.join(output,'index.json'));
  fs.writeFileSync(file,JSON.stringify({...config,code:builtin.code,version:'2.0.0'}));assert.throws(run);assert.deepEqual(fs.readFileSync(path.join(output,'index.json')),fixedEngine);
 });
}finally{fs.rmSync(temporary,{recursive:true,force:true});}
execFileSync(process.execPath,[path.join(project,'scripts/character-pack.mjs'),'verify'],{stdio:'inherit'});
console.log(`${count} character-library contract groups passed`);
