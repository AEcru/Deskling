export interface FooterUpdateInfo { hasUpdate:boolean; currentVersion:string; latestVersion:string }
/** A failed/unknown check must never be presented as confirmed up to date. */
export function footerUpdateState(info:FooterUpdateInfo|null,version:string):{key:string;version:string;ready:boolean}{
  if(info?.hasUpdate)return {key:'menu.update_ready',version:info.latestVersion,ready:true};
  if(info)return {key:'toast.up_to_date',version:info.currentVersion||version,ready:false};
  return {key:'menu.check_update',version,ready:false};
}
