import { invoke } from '@tauri-apps/api/core';
import { getActiveLocale, onLocaleChange, onLocaleLoaded, t } from './i18n';
import { characterLibraryClient as client, type LibraryItem } from './characterLibraryClient';
import { settingsIcon } from './settingsIcons';
import './characterLibrary.css';

const copy = (key:string,values?:Record<string,string|number>) => t(`characterLibrary.${key}`,values);
function errorLabel(error:unknown): string {
  const value = String(error);
  if (value.includes('invalid-code')) return copy('invalidCode');
  if (value.includes('code-not-found')) return copy('notFound');
  if (value.includes('integrity') || value.includes('invalid-png') || value.includes('repair-required')) return copy('integrity');
  if (value.includes('conflict') || value.includes('immutable') || value.includes('downgrade')) return copy('conflict');
  if (value.includes('unsupported')) return copy('unsupported');
  if (value.includes('busy')) return copy('busy');
  if (value.includes('library-full')) return copy('limit');
  console.warn('[character-library]',value);
  return copy('error');
}
export function mountCharacterLibrary(): void {
  const host=document.querySelector<HTMLElement>('[data-tab-panel="appearance"]');
  if (!host || document.getElementById('character-library')) return;
  const card=document.createElement('section');card.id='character-library';card.className='menu-card character-library';
  const header=document.createElement('header'),title=document.createElement('h2');
  header.append(settingsIcon('layers'),title);
  const hint=document.createElement('p');hint.className='library-muted';
  const form=document.createElement('form'),label=document.createElement('label'),labelText=document.createElement('span'),input=document.createElement('input'),submit=document.createElement('button');
  input.type='text';input.name='characterCode';input.placeholder='aecru/lucky';input.maxLength=61;input.required=true;
  input.autocomplete='off';input.spellcheck=false;input.autocapitalize='none';
  submit.type='submit';label.append(labelText,input);form.append(label,submit);
  const status=document.createElement('p');status.className='library-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const progress=document.createElement('progress');progress.max=100;progress.hidden=true;
  const retry=document.createElement('button');retry.type='button';retry.hidden=true;
  const details=document.createElement('details'),summary=document.createElement('summary'),list=document.createElement('div');
  details.className='library-installed';details.append(summary,list);
  const rules=document.createElement('details'),rulesTitle=document.createElement('summary'),rulesText=document.createElement('p');
  rulesText.className='library-muted';rules.append(rulesTitle,rulesText);
  card.append(header,hint,form,status,progress,retry,details,rules);host.querySelector('#breed-card')?.after(card);
  if (!card.isConnected) host.prepend(card);
  let busy=false,activeCode='',message='',failed=false,restoreFocus:HTMLElement|undefined,lastListKey='';
  const run=async(action:'import'|'remove',code:string) => {
    if (busy) return;
    busy=true;activeCode=code;message='';failed=false;restoreFocus=document.activeElement as HTMLElement;
    const old=client.state?.items.find(item=>item.manifest.code===code);
    paint();
    try {
      const state=await client.change(action,code);
      const next=state.items.find(item=>item.manifest.code===code);
      message=copy(action==='remove'?'removed':old&&next&&old.manifest.version===next.manifest.version&&old.generation===next.generation?'current':'done');
      if(action==='import') details.open=true;
    } catch(error) {
      message=errorLabel(error);failed=true;
      if(String(error).includes('conflict')) void client.refresh().catch(()=>{});
    } finally {busy=false;paint();(restoreFocus?.isConnected?restoreFocus:input).focus({preventScroll:true});}
  };
  form.onsubmit=e=>{
    e.preventDefault();const code=input.value.trim().toLowerCase();input.value=code;
    if(!/^[a-z0-9][a-z0-9-]{0,29}\/[a-z0-9][a-z0-9-]{0,29}$/.test(code)){message=copy('invalidCode');failed=true;paint();input.focus();return;}
    void run('import',code);
  };
  retry.onclick=()=>{void client.retry().catch(error=>{message=errorLabel(error);failed=true;paint();});};
  function row(item:LibraryItem):HTMLElement {
    const box=document.createElement('article');box.className='library-item';
    const name=document.createElement('strong');name.textContent=item.manifest.names[getActiveLocale()]||item.manifest.name;
    const meta=document.createElement('p');meta.textContent=`${item.manifest.code} · ${copy('version',{version:item.manifest.version})}`;
    const actions=document.createElement('div');actions.className='library-actions';
    const use=document.createElement('button'),update=document.createElement('button'),remove=document.createElement('button');
    use.type=update.type=remove.type='button';use.textContent=copy('use');update.textContent=copy(item.needsRepair?'retry':'update');remove.textContent=copy('remove');
    use.disabled=update.disabled=remove.disabled=busy||client.error;
    use.disabled ||= item.needsRepair;
    use.onclick=()=>{
      // The native runtime derives this identity; callers never choose a filesystem path.
      void invoke('use_character_package',{code:item.manifest.code}).catch(error=>{message=errorLabel(error);failed=true;paint();});
    };
    update.onclick=()=>{void run('import',item.manifest.code);};
    remove.onclick=()=>{
      if(box.querySelector('.library-confirm'))return;
      const confirm=document.createElement('div');confirm.className='library-confirm';
      const text=document.createElement('p'),yes=document.createElement('button'),no=document.createElement('button');text.textContent=copy(client.state?.baselineIds.includes(item.manifest.builtinId??'')?'confirmRemoveLegacy':'confirmRemove');
      yes.type=no.type='button';yes.textContent=copy('remove');no.textContent=copy('cancel');
      yes.onclick=()=>{void run('remove',item.manifest.code);};no.onclick=()=>{confirm.remove();remove.focus();};
      confirm.append(text,yes,no);box.append(confirm);no.focus();
    };
    actions.append(use,update,remove);box.append(name,meta,actions);return box;
  }
  function paint() {
    title.textContent=copy('title');hint.textContent=copy('hint');labelText.textContent=copy('code');submit.textContent=copy('import');
    const state=client.state;input.disabled=submit.disabled=busy||!state||client.error;
    card.setAttribute('aria-busy',String(busy||(!state&&!client.error)));retry.hidden=!client.error;retry.textContent=copy('retry');
    const p=client.progress?.code===activeCode?client.progress:null;
    status.textContent=client.error?copy('error'):busy?copy(p?.stage==='downloading'?'downloading':p?.stage==='installing'?'installing':'resolving'):message||(!state?copy('loading'):'');
    status.hidden=!status.textContent;status.classList.toggle('is-error',failed||client.error);
    progress.hidden=!busy;
    if(p?.total&&p.stage==='downloading')progress.value=Math.min(100,Math.floor(p.completed/p.total*100));else progress.removeAttribute('value');
    progress.setAttribute('aria-label',status.textContent||copy('resolving'));
    summary.textContent=`${copy('installed')} · ${state?.items.length??0}`;
    const listKey=`${state?.revision}/${busy}/${client.error}/${getActiveLocale()}/${state?.items.map(i=>i.needsRepair).join(',')}`;
    if(listKey!==lastListKey){
      lastListKey=listKey;
      const profile=document.createElement('p');profile.className='library-muted';profile.textContent=copy(state?.legacyDefaults?'profileLegacy':'profileFresh');
      list.replaceChildren(profile);
      if(state?.items.length)for(const item of state.items)list.append(row(item));
      else {const empty=document.createElement('p');empty.className='library-muted';empty.textContent=copy('empty');list.append(empty);}
      list.classList.toggle('library-skeleton',!state&&!client.error);
    }
    rulesTitle.textContent=copy('rules');rulesText.textContent=copy('help');
  }
  const invalidateLocale=()=>{lastListKey='';paint();};
  const off=client.subscribe(paint),offLocale=onLocaleChange(invalidateLocale),offLoaded=onLocaleLoaded(invalidateLocale);
  window.addEventListener('pagehide',()=>{off();offLocale();offLoaded();},{once:true});paint();
}
