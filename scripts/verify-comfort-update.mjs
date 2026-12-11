import assert from 'node:assert/strict';
import fs from 'node:fs';
import {moduleUrl} from './verify-pregnancy.mjs';
const {pregnancyComfortTips,isPregnancyComfortTip}=await import(moduleUrl('src/pregnancyComfortTips.ts'));
const {defaultPregnancyState}=await import(moduleUrl('src/pregnancyState.ts'));
const {nextPregnancyReminder,recordReminderShown}=await import(moduleUrl('src/pregnancyScheduler.ts'));
const {footerUpdateState}=await import(moduleUrl('src/updateFooterState.ts'));
let checks=0;const check=(name,fn)=>{fn();checks++;console.log('PASS',name);};
check('Twelve stable bilingual tips with bounded stage and work slots',()=>{
 assert.equal(pregnancyComfortTips.length,12);assert.equal(new Set(pregnancyComfortTips.map(t=>t.id)).size,12);
 for(const t of pregnancyComfortTips){assert.match(t.id,/^S\d{3}$/);assert.ok(t.text&&t.enText&&t.priority<90&&t.weekStart<=t.weekEnd);assert.ok(t.slots.every(s=>['TS03','TS04','TS05','TS07','TS08','TS09','TS10'].includes(s)));}
});
check('One automatic comfort tip per day and persistent per-item opt-out',()=>{
 const s=defaultPregnancyState();s.enabled=true;s.care.enabled=false;s.profile.lmp='2026-11-04';s.folicEnabled=false;s.wrapupEnabled=false;
 s.disabledItems=['setup:workday'];const now=new Date(2026,11,7,10,35);const r=nextPregnancyReminder(s,now);assert.ok(isPregnancyComfortTip(r.itemId));
 recordReminderShown(s,r,now.getTime());const next=nextPregnancyReminder(s,new Date(2026,11,7,14,5));assert.ok(!next||!isPregnancyComfortTip(next.itemId));
 const fresh=defaultPregnancyState();Object.assign(fresh,{enabled:true,folicEnabled:false,wrapupEnabled:false});fresh.care.enabled=false;fresh.profile.lmp='2026-11-04';fresh.disabledItems=[r.itemId,'setup:workday'];assert.notEqual(nextPregnancyReminder(fresh,now)?.itemId,r.itemId);
});
check('Comfort suggestions keep workday, quiet and profile gates',()=>{
 const s=defaultPregnancyState();s.enabled=true;s.workday.enabled=true;s.workday.configured=true;s.profile.lmp='2026-11-04';assert.equal(nextPregnancyReminder(s,new Date(2026,11,7,20)),null);
 s.profile.lmp='';const r=nextPregnancyReminder(s,new Date(2026,11,7,10));assert.ok(!r||!isPregnancyComfortTip(r.itemId));
});
check('Unknown, latest and available footer states are distinct',()=>{
 assert.equal(footerUpdateState(null,'5.2.2').key,'menu.check_update');
 const latest=footerUpdateState({hasUpdate:false,currentVersion:'5.2.2',latestVersion:'5.2.2'},'5.2.2');assert.equal(latest.key,'toast.up_to_date');assert.equal(latest.ready,false);
 const newer=footerUpdateState({hasUpdate:true,currentVersion:'5.2.2',latestVersion:'5.2.3'},'5.2.2');assert.equal(newer.ready,true);assert.equal(newer.version,'5.2.3');
 for(const file of fs.readdirSync('locales').filter(n=>n.endsWith('.json')))assert.ok(JSON.parse(fs.readFileSync('locales/'+file,'utf8')).toast.up_to_date);
});
console.log(`${checks} comfort/update checks passed`);
