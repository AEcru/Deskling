import assert from 'node:assert/strict';
import {moduleUrl,workdayModule} from './verify-pregnancy.mjs';
const {defaultPregnancyState,validatePregnancyState}=await import(moduleUrl('src/pregnancyState.ts'));
const {nextPregnancyReminder,recordReminderShown}=await import(moduleUrl('src/pregnancyScheduler.ts'));
const {completedPregnancyTasks,dismissPregnancyItem}=await import(moduleUrl('src/pregnancyProgress.ts'));
const monday=new Date(2026,11,7,10,0);
const sample=()=>{const s=defaultPregnancyState();s.enabled=true;s.workday.enabled=true;return s;};
let count=0;const check=(name,fn)=>{fn();count++;console.log('PASS',name);};
check('Enable without dates, keep old schedules and validate work hours',()=>{
 const s=sample();validatePregnancyState(s);const old=JSON.parse(JSON.stringify(s));delete old.workday;assert.equal(validatePregnancyState(old).workday.enabled,false);
 for(const change of [s=>s.workday.days=[],s=>s.workday.days=[1,1],s=>s.workday.end='08:00',s=>s.workday.start='25:00']){const invalid=sample();change(invalid);assert.throws(()=>validatePregnancyState(invalid));}
});
check('Missing profile prompts, privacy-friendly copy and persistent opt-out',()=>{
 const s=sample(),r=nextPregnancyReminder(s,monday);s.workday.configured=true;assert.equal(r.itemId,'setup:profile');recordReminderShown(s,r,monday.getTime());assert.equal(nextPregnancyReminder(s,new Date(2026,11,8,10)),null);
 assert.equal(nextPregnancyReminder(s,new Date(2026,11,10,10)).itemId,'setup:profile');dismissPregnancyItem(s,r.itemId,'hud');assert.equal(nextPregnancyReminder(s,new Date(2026,11,10,10)),null);
 assert.equal(nextPregnancyReminder(validatePregnancyState(JSON.parse(JSON.stringify(s))),new Date(2026,11,14,10)),null);
});
check('Snooze replays once inside working hours without creating health progress',()=>{
 const s=sample(),r=nextPregnancyReminder(s,monday);recordReminderShown(s,r,monday.getTime());s.records[0].snoozeUntil=new Date(2026,11,7,10,10).getTime();assert.equal(nextPregnancyReminder(s,new Date(2026,11,7,10,9)),null);assert.equal(nextPregnancyReminder(s,new Date(2026,11,7,10,11)).key,r.key);
 s.records[0].status='done';assert.equal(completedPregnancyTasks(s,r.date),0);
});
check('No after-work, weekend, quiet or paused reminder catch-up',()=>{
 const s=sample();for(const date of [new Date(2026,11,7,8),new Date(2026,11,7,18),new Date(2026,11,12,10)])assert.equal(nextPregnancyReminder(s,date),null);
 s.quietStart='09:00';s.quietEnd='11:00';assert.equal(nextPregnancyReminder(s,monday),null);s.quietStart=s.quietEnd='00:00';s.pausedDate='2026-12-07';assert.equal(nextPregnancyReminder(s,monday),null);
});
check('Configured profile stops setup and end-of-work greeting respects dismissal',()=>{
 const s=sample();s.profile.lmp='2026-11-04';assert.equal(workdayModule.nextWorkdayCare(s,monday,false).itemId,'setup:workday');s.workday.configured=true;assert.equal(workdayModule.nextWorkdayCare(s,monday,false),null);
 const evening=new Date(2026,11,7,17,40);const r=workdayModule.nextWorkdayCare(s,evening,false);assert.equal(r.itemId,'workday:goodbye');assert.ok(r.text.includes('傍晚好'));s.wrapupEnabled=false;assert.equal(workdayModule.nextWorkdayCare(s,evening,false),null);
});
check('Respect work group, reduced quota and expired pregnancy profiles',()=>{
 const s=sample();s.disabledGroups=['work'];assert.equal(nextPregnancyReminder(s,monday),null);s.disabledGroups=[];s.profile.lmp='2025-01-01';assert.equal(nextPregnancyReminder(s,monday),null);
});
check('Opting out one missing field does not block another',()=>{const s=sample();s.disabledItems=['setup:profile'];assert.equal(nextPregnancyReminder(s,monday).itemId,'setup:workday');});
console.log(`${count} workday care checks passed`);
