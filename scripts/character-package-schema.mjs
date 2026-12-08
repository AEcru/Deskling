import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { inflateSync } from 'node:zlib';

export const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
export const validCode = code => typeof code === 'string' && /^[a-z0-9][a-z0-9-]{0,29}\/[a-z0-9][a-z0-9-]{0,29}$/.test(code);
export const validVersion = version => typeof version === 'string' && /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/.test(version);
export const validFile = name => typeof name === 'string' && name.length <= 48 && /^[a-z0-9-]+\.png$/.test(name);
const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (s,max) => typeof s === 'string' && s.trim() && [...s].length <= max && !/[\x00-\x1f\x7f-\x9f]/.test(s);
const finite = (v,min,max) => Number.isFinite(v) && v >= min && v <= max;
export function pngMetadata(bytes) {
  assert.ok(bytes.length >= 33 && bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) && bytes.subarray(12,16).toString()==='IHDR','Not a PNG');
  const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
  assert.ok(bytes.length<=12*1024*1024&&width>0&&height>0&&width<=4096&&height<=4096&&width*height<=8e6,'PNG bounds');
  const table=Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
  const idat=[];let offset=8,ended=false;
  while(offset<bytes.length){
    assert.ok(offset+12<=bytes.length);const size=bytes.readUInt32BE(offset),end=offset+12+size;
    assert.ok(end<=bytes.length);let crc=0xffffffff;
    for(const byte of bytes.subarray(offset+4,end-4))crc=table[(crc^byte)&255]^(crc>>>8);
    assert.equal((crc^0xffffffff)>>>0,bytes.readUInt32BE(end-4),'PNG CRC');
    const type=bytes.subarray(offset+4,offset+8).toString();
    if(type==='IDAT')idat.push(bytes.subarray(offset+8,end-4));
    if(type==='IEND'){assert.equal(size,0);assert.equal(end,bytes.length);ended=true;}
    offset=end;
  }
  assert.ok(ended&&idat.length);inflateSync(Buffer.concat(idat),{maxOutputLength:128*1024*1024});
  return {bytes:bytes.length,sha256:sha256(bytes),width,height};
}
export function validateEntry(entry) {
  assert.ok(record(entry) && validCode(entry.code) && validVersion(entry.version));
  assert.equal(entry.manifest,`characters/${entry.code}/${entry.version}/character.json`);
  assert.ok(Number.isInteger(entry.bytes) && entry.bytes>0 && entry.bytes<=65536 && hash(entry.sha256));
  assert.deepEqual(Object.keys(entry).sort(),['code','version','manifest','bytes','sha256'].sort());
}
export function validateCatalog(catalog) {
  assert.equal(catalog.schemaVersion,1);assert.ok(Array.isArray(catalog.characters) && catalog.characters.length<=500);
  assert.deepEqual(Object.keys(catalog).sort(),['schemaVersion','characters'].sort());
  const codes=new Set();for(const entry of catalog.characters){validateEntry(entry);assert.ok(!codes.has(entry.code),'Duplicate code');codes.add(entry.code);}
}
export function validateManifest(m) {
  assert.ok(record(m));
  const keys=['schemaVersion','code','version','engine','builtinId','name','names','author','license','portrait','assets','appearance'];
  assert.ok(Object.keys(m).every(k=>keys.includes(k)));
  assert.equal(m.schemaVersion,1);assert.ok(validCode(m.code)&&validVersion(m.version));
  assert.ok(text(m.name,60)&&text(m.author,80)&&text(m.license,160));
  assert.ok(record(m.names)&&Object.keys(m.names).length<=9);
  for(const [locale,label]of Object.entries(m.names)){assert.ok(['zh-CN','zh-TW','en-US','ja-JP','ko-KR','es-ES','pt-BR','ru-RU','de-DE'].includes(locale)&&text(label,60));}
  if(m.engine==='builtin-v1'){
    assert.ok(['black','ragdoll','orange-tabby','calico','tuxedo','siamese','dafeiyu','lucky-tabby','baibai-white','fantuan-golden','real-tabby','cocoa-puppy'].includes(m.builtinId));
    assert.equal(m.code,'aecru/'+m.builtinId);assert.deepEqual(m.assets,[]);assert.equal(m.portrait,'');assert.equal(m.appearance,null);return;
  }
  assert.equal(m.engine,'layered-2d-v1');assert.ok(m.builtinId==null);
  assert.ok(Array.isArray(m.assets)&&m.assets.length>=1&&m.assets.length<=8);
  const assets=new Map();let total=0;
  for(const asset of m.assets){
    assert.deepEqual(Object.keys(asset).sort(),['name','bytes','sha256','width','height'].sort());
    assert.ok(validFile(asset.name)&&!assets.has(asset.name)&&hash(asset.sha256));
    assert.ok(Number.isInteger(asset.bytes)&&asset.bytes>=64&&asset.bytes<=12*1024*1024);
    assert.ok(Number.isInteger(asset.width)&&Number.isInteger(asset.height)&&asset.width>0&&asset.height>0&&asset.width<=4096&&asset.height<=4096&&asset.width*asset.height<=8e6);
    total+=asset.bytes;assets.set(asset.name,asset);
  }
  assert.ok(total<=40*1024*1024);assert.ok(assets.has(m.portrait));
  const a=m.appearance;assert.ok(record(a));
  const allowed=['body','aspect','photographic','hands','forearms','armProfile','limbFallbackColor','handWidth','handHeight','shoulders','eyes','nose','mouth','chin','head','bodyZone','headPivot','blink'];
  assert.ok(Object.keys(a).every(k=>allowed.includes(k)));
  const body=assets.get(a.body);assert.ok(body&&finite(a.aspect,.2,3)&&Math.abs(a.aspect-body.width/body.height)<=.01);
  assert.equal(typeof a.photographic,'boolean');assert.ok(finite(a.handWidth,8,100)&&finite(a.handHeight,8,100));
  const point=(value,radii=false)=>{
    const fields=radii?['x','y','rx','ry']:['x','y'];assert.ok(record(value));assert.deepEqual(Object.keys(value).sort(),fields.sort());
    for(const [key,number]of Object.entries(value))assert.ok(finite(number,key==='rx'||key==='ry'?.005:0,1));
  };
  for(const group of ['hands','forearms']){
    if(group==='forearms'&&a[group]===undefined)continue;
    assert.ok(record(a[group]));assert.deepEqual(Object.keys(a[group]).sort(),['left','right']);
    for(const sprite of Object.values(a[group])){
      assert.ok(record(sprite)&&Object.keys(sprite).every(k=>['url','crop'].includes(k)));const asset=assets.get(sprite.url);assert.ok(asset);
      if(sprite.crop!==undefined){const c=sprite.crop;assert.ok(Array.isArray(c)&&c.length===4&&c.every(Number.isSafeInteger)&&c[0]>=0&&c[1]>=0&&c[2]>0&&c[3]>0&&c[0]+c[2]<=asset.width&&c[1]+c[3]<=asset.height);}
    }
  }
  for(const name of ['shoulders','eyes']){assert.ok(record(a[name]));assert.deepEqual(Object.keys(a[name]).sort(),['left','right']);Object.values(a[name]).forEach(v=>point(v));}
  for(const name of ['nose','mouth','chin','headPivot'])point(a[name]);
  for(const name of ['head','bodyZone'])point(a[name],true);
  if(a.armProfile!==undefined){const p=a.armProfile;assert.ok(record(p)&&Object.keys(p).every(k=>['shoulderWidth','wristWidth','roundRoot'].includes(k))&&finite(p.shoulderWidth,8,100)&&finite(p.wristWidth,8,100)&&(p.roundRoot===undefined||typeof p.roundRoot==='boolean'));}
  if(a.limbFallbackColor!==undefined)assert.match(a.limbFallbackColor,/^#[0-9a-fA-F]{6}$/);
  if(a.blink!==undefined){assert.ok(record(a.blink));assert.deepEqual(Object.keys(a.blink).sort(),['h','w','y']);Object.values(a.blink).forEach(v=>assert.ok(finite(v,.001,.2)));}
}
