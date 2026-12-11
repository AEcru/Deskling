import { invoke } from '@tauri-apps/api/core';
const key='deskling-pregnancy-settings-target';
export async function openPregnancySettings(section:'profile'|'workday'):Promise<void>{
  localStorage.setItem(key,section);
  try{await invoke('open_context_menu');}catch(error){localStorage.removeItem(key);throw error;}
}
export function focusPendingPregnancySettings():void{
  const section=localStorage.getItem(key);
  if(section!=='profile'&&section!=='workday')return;
  const target=document.querySelector<HTMLElement>(`#pregnancy-card [data-section="${section}"]`);
  if(!target)return;
  document.querySelector<HTMLButtonElement>('[data-tab="notifications"]')?.click();
  for(let parent:HTMLElement|null=target;parent;parent=parent.parentElement)if(parent instanceof HTMLDetailsElement)parent.open=true;
  target.scrollIntoView({block:'nearest'});target.querySelector<HTMLElement>('input:not(:disabled),select:not(:disabled)')?.focus({preventScroll:true});
  localStorage.removeItem(key);
}
