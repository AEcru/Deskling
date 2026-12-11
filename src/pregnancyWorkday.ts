import { localDate, localTimestamp, pregnancyCalculation, timeMinutes } from './pregnancyDates';
import type { PregnancyReminder, PregnancyState } from './pregnancyTypes';

export const defaultPregnancyWorkday = () => ({enabled:false,configured:false,start:'09:00',end:'18:00',days:[1,2,3,4,5]});
export function inPregnancyWorkday(state:PregnancyState,now:Date):boolean {
  const work=state.workday;
  const minute=now.getHours()*60+now.getMinutes();
  return work.days.includes(now.getDay())&&minute>=timeMinutes(work.start)&&minute<timeMinutes(work.end);
}
const labels:Record<string,[string,string]>={
  'setup:profile':['完善孕周档案','Set up your pregnancy profile'],
  'setup:workday':['设置上班提醒时间','Set your work hours'],
  'workday:goodbye':['今天工作辛苦了','Time to wind down'],
};
export function workdayItemName(id:string,english:boolean):string|undefined{return labels[id]?.[english?1:0];}
export function nextWorkdayCare(state:PregnancyState,now:Date,english:boolean):PregnancyReminder|null {
  if(!inPregnancyWorkday(state,now)||state.dailyCap===0)return null;
  const today=localDate(now),stamp=now.getTime();
  const profileDate=state.profile.method==='lmp'?state.profile.lmp:state.profile.method==='due'?state.profile.dueDate:state.profile.anchorDate;
  if(profileDate){try{const c=pregnancyCalculation(state.profile,today);if(c.gestationDays<0||c.gestationDays>300)return null;}catch{return null;}}
  const shown=state.records.filter(r=>r.date===today);
  if(state.disabledGroups.includes('work'))return null;
  const ids=[...(!profileDate?['setup:profile']:[]),...(!state.workday.configured?['setup:workday']:[]),...(state.wrapupEnabled&&state.workday.enabled&&stamp>=localTimestamp(today,state.workday.end)-30*60_000?['workday:goodbye']:[])];
  const id=ids.find(id=>{if(state.disabledItems.includes(id))return false;const record=state.records.filter(r=>r.itemId===id).sort((a,b)=>b.shownAt-a.shownAt)[0];return !record||record.date===today&&record.status==='shown'&&record.snoozeUntil>0&&record.snoozeUntil<=stamp||record.date!==today&&(!id.startsWith('setup:')||stamp-record.shownAt>=3*86400_000);});
  if(!id)return null;
  const previous=state.records.filter(r=>r.itemId===id).sort((a,b)=>b.shownAt-a.shownAt)[0];
  const replay=previous?.date===today&&previous.status==='shown'&&previous.snoozeUntil>0&&previous.snoozeUntil<=stamp;
  if(!replay){
    if(id.startsWith('setup:')&&shown.some(r=>r.itemId.startsWith('setup:')))return null;
    if(shown.length>=Math.min(state.dailyCap,state.reducedDate===today?1:state.dailyCap)||shown.some(r=>stamp-r.shownAt<Math.max(30,state.cooldownMinutes)*60_000))return null;
    if(previous&&(previous.date===today||id.startsWith('setup:')&&stamp-previous.shownAt<3*86400_000))return null;
  }
  const text=id==='setup:profile'?(english?'Add your dates when convenient. Week-specific tips stay off until then.':'方便时填写孕周或预产期。未填写前不会猜测孕周，也不会推送孕周相关建议。'):id==='setup:workday'?(english?'Choose the days and hours you work. Reminders can stay quiet outside those hours.':'设置上班日和工作时间，让提醒在需要时陪伴你，下班后安静休息。'):(english?'If you are wrapping up, save your work and take a comfortable break. You can pause today’s reminders if staying late.':'傍晚好，准备收工时记得保存工作，给自己一点休息时间。若还在加班，可到设置调整工作时间；下班后不补发今天的提示。');
  return {key:`${today}:${id}`,date:today,itemId:id,group:'work',slotId:'workday',title:workdayItemName(id,english)!,text,scheduledAt:replay?previous!.snoozeUntil:stamp,expiresAt:localTimestamp(today,state.workday.end),priority:5};
}
