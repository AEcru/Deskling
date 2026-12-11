import { pregnancyClient } from './pregnancyClient';
import {getActiveLocale,onLocaleChange,onLocaleLoaded} from './i18n';
export function mountPregnancyWorkdayPanel(card:HTMLElement):void {
  const section=document.createElement('details');section.dataset.section='workday';
  section.innerHTML='<summary></summary><form><label><input name="enabled" type="checkbox"><span data-enabled></span></label><div class="pregnancy-grid"><label><span data-start></span><input name="start" type="time" required></label><label><span data-end></span><input name="end" type="time" required></label></div><div class="pregnancy-actions" data-days></div><p class="pregnancy-hint"></p><div class="pregnancy-actions"><button type="submit"></button><button type="button" data-restore></button></div><p role="status"></p></form>';
  card.querySelector('[data-section="profile"]')?.before(section);
  const form=section.querySelector('form')!,field=(name:string)=>form.elements.namedItem(name) as HTMLInputElement;
  let dirty=false,busy=false,error=false;
  for(let day=0;day<7;day++){const label=document.createElement('label'),check=document.createElement('input'),text=document.createElement('span');check.type='checkbox';check.value=String(day);check.dataset.day=String(day);label.append(check,text);section.querySelector('[data-days]')!.append(label);}
  const english=()=>!getActiveLocale().startsWith('zh');
  function paint(){
    const en=english(),state=pregnancyClient.state;
    section.querySelector('summary')!.textContent=en?'Work hours & gentle prompts':'上班时间与温馨提示';
    for(const [selector,text]of [['[data-enabled]',en?'Only remind during work hours':'仅在上班时间提醒'],['[data-start]',en?'Start':'上班时间'],['[data-end]',en?'End':'下班时间'],['button[type=submit]',en?'Save':'保存'],['[data-restore]',en?'Restore gentle prompts':'恢复温馨提示']])section.querySelector(selector)!.textContent=text;
    const days=en?['Sun','Mon','Tue','Wed','Thu','Fri','Sat']:['周日','周一','周二','周三','周四','周五','周六'];
    section.querySelectorAll<HTMLInputElement>('[data-day]').forEach(check=>{check.nextElementSibling!.textContent=days[Number(check.value)];if(!dirty)check.checked=state?.workday.days.includes(Number(check.value))??false;});
    section.querySelector('.pregnancy-hint')!.textContent=en?'Choose the days you work. Outside these hours, all pregnancy reminders stay quiet. Missing-setup prompts appear at most once every three days; you can turn each off.':'按实际排班选择上班日。开启后，所有孕妈提醒仅在工作时间显示，错过的不在下班后补发。未配置项最多每三天温和提醒一次，可单独关闭。';
    if(!dirty&&state){field('enabled').checked=state.workday.enabled;field('start').value=state.workday.start;field('end').value=state.workday.end;}
    section.querySelectorAll<HTMLInputElement|HTMLButtonElement>('input,button').forEach(control=>control.disabled=busy||!state||error);
  }
  form.oninput=()=>{dirty=true;};
  const save=async(restore=false)=>{
    if(busy)return;const selected=[...section.querySelectorAll<HTMLInputElement>('[data-day]:checked')].map(i=>Number(i.value));
    if(!restore&&(!selected.length||field('start').value>=field('end').value)){section.querySelector('[role=status]')!.textContent=english()?'Choose at least one day and an end after the start.':'请选择至少一个上班日，下班时间需晚于上班时间。';return;}
    const work={enabled:field('enabled').checked,configured:true,start:field('start').value,end:field('end').value,days:selected};busy=true;paint();
    try{await pregnancyClient.update(state=>{if(restore){state.disabledItems=state.disabledItems.filter(id=>!id.startsWith('setup:')&&id!=='workday:goodbye');state.disabledMeta=state.disabledMeta.filter(meta=>state.disabledItems.includes(meta.itemId));}else state.workday=work;});if(!restore)dirty=false;section.querySelector('[role=status]')!.textContent=english()?'Saved':'已保存';}catch{section.querySelector('[role=status]')!.textContent=english()?'Could not save. Please retry.':'保存失败，请重试。';}finally{busy=false;paint();}
  };
  form.onsubmit=e=>{e.preventDefault();if(form.reportValidity())void save();};
  section.querySelector<HTMLButtonElement>('[data-restore]')!.onclick=()=>{void save(true);};
  const off=pregnancyClient.subscribe((_,failed)=>{error=Boolean(failed);paint();}),offLocale=onLocaleChange(paint),offLoaded=onLocaleLoaded(paint);
  window.addEventListener('pagehide',()=>{off();offLocale();offLoaded();},{once:true});paint();
}
