pub mod model;
pub mod commands;
mod remote;
mod storage;
#[cfg(test)]
mod tests;
use model::*;
use serde::Serialize;
use serde_json::json;
use std::{fs, sync::{Mutex, atomic::{AtomicU64,Ordering}}};
use tauri::{AppHandle, Emitter, Manager};

static OPERATION: Mutex<()> = Mutex::new(());
static NONCE: AtomicU64 = AtomicU64::new(0);
pub use storage::{initialize, legacy_defaults, contains, read_asset};

pub fn snapshot() -> Result<Snapshot,String> { storage::snapshot() }
pub fn refresh() -> Result<Snapshot,String> {
    let _gate = OPERATION.try_lock().map_err(|_| "library-busy")?;
    storage::refresh()
}
pub fn builtin_visible(id: &str) -> bool {
    storage::builtin_visible(id)
}
pub fn default_id() -> &'static str { if legacy_defaults() { "black" } else { "coding-buddy" } }
pub fn selection_healthy(id:&str)->bool {
    if !id.starts_with("pkg-"){return true;}
    let item=snapshot().ok().and_then(|state|state.items.into_iter().find(|i|storage::runtime_id(&i.manifest)==id));
    item.is_none_or(|item|!item.needs_repair&&storage::assets_healthy(&storage::root(),&item))
}
pub fn validate_saved_selection(id:&str)->Result<(),String> {
    if id=="coding-buddy" || storage::retains_builtin(id) || crate::cats::load_custom_cats().iter().any(|cat|cat.id==id){return Ok(());}
    if !id.starts_with("pkg-") && !crate::cats::builtin_cats().iter().any(|cat|cat.id==id){return Ok(());}
    let bytes=storage::bounded_read(&storage::root().join("library.json"),8*1024*1024)?;
    let disk:Snapshot=serde_json::from_slice(&bytes).map_err(|_|"corrupt-library")?;
    if disk.items.iter().any(|item|storage::runtime_id(&item.manifest)==id){Ok(())}else{Err("character-removed".into())}
}
pub fn cats() -> Vec<crate::cats::CatSkinConfig> {
    let Ok(snapshot) = snapshot() else { return vec![] };
    snapshot.items.iter().filter(|i| !i.needs_repair && i.manifest.engine == "layered-2d-v1").map(|item| {
        let m = &item.manifest;
        let assets = m.assets.iter().map(|a| (a.name.clone(),storage::asset_token(item,&a.name))).collect::<std::collections::BTreeMap<_,_>>();
        crate::cats::CatSkinConfig {
            id: storage::runtime_id(m), name:m.name.clone(), builtin:false, emoji:Some("◈".into()),
            fur_color:"#59646c".into(), eye_color_top:"#b5a66e".into(),
            character_pack: Some(json!({"code":m.code,"version":m.version,"digest":item.digest,"generation":item.generation,"name":m.name,"names":m.names,"appearance":m.appearance,"portrait":m.portrait,"assets":assets})),
            ..Default::default()
        }
    }).collect()
}
#[derive(Clone,Serialize)]
#[serde(rename_all="camelCase")]
struct Progress<'a> { code:&'a str, stage:&'a str, completed:usize, total:usize }
fn progress(app:&AppHandle,code:&str,stage:&str,completed:usize,total:usize) {
    let _ = app.emit("deskling-character-progress",Progress{code,stage,completed,total});
}
fn announce(app:&AppHandle) {
    let _ = app.emit("kuro-cats",crate::cats::all_cats());
    let _ = app.emit("deskling-character-library",snapshot().ok());
}
pub fn install(app:&AppHandle,code:String,expected_revision:u64) -> Result<Snapshot,String> {
    let _gate = OPERATION.try_lock().map_err(|_| "library-busy")?;
    let initial = storage::writable_snapshot()?;
    if initial.revision != expected_revision { return Err("library-conflict".into()); }
    progress(app,&code,"resolving",0,0);
    let candidates = remote::resolve(&code)?;
    let entry = &candidates[0].1;
    if let Some(old) = initial.items.iter().find(|i| i.manifest.code == code) {
        let order = version(&entry.version)?.cmp(&version(&old.manifest.version)?);
        if order.is_lt() { return Err("package-downgrade".into()); }
        if order.is_eq() {
            if old.digest != entry.sha256 { return Err("immutable-version".into()); }
            if storage::assets_healthy(&storage::root(),old) {
                progress(app,&code,"current",1,1);
                return Ok(initial);
            }
        }
    } else if initial.items.len() >= MAX_INSTALLED { return Err("library-full".into()); }
    let mut last_error = "download-failed".to_string();
    for (source,entry) in &candidates {
        match download_package(app,*source,entry,&initial) {
            Ok(next) => { announce(app);storage::prune_unreferenced();progress(app,&code,"done",1,1);return Ok(next); }
            Err(error) => last_error = error,
        }
    }
    Err(last_error)
}
fn download_package(app:&AppHandle,source:remote::Source,entry:&Entry,initial:&Snapshot) -> Result<Snapshot,String> {
    let manifest = remote::manifest(source,entry)?;
    if initial.items.iter().any(|old|old.manifest.code==manifest.code&&(old.manifest.engine!=manifest.engine||storage::runtime_id(&old.manifest)!=storage::runtime_id(&manifest))) {return Err("package-engine-change".into());}
    if manifest.engine == "layered-2d-v1" && !initial.items.iter().any(|i| i.manifest.code == manifest.code)
        && initial.items.iter().filter(|i| i.manifest.engine == "layered-2d-v1").count() >= 20 { return Err("library-full".into()); }
    let id = storage::runtime_id(&manifest);
    if initial.items.iter().any(|i| i.manifest.code != manifest.code && storage::runtime_id(&i.manifest) == id)
        || (manifest.engine == "layered-2d-v1" && crate::cats::load_custom_cats().iter().any(|c| c.id == id)) { return Err("character-id-conflict".into()); }
    let staging_parent=storage::root().join("staging");fs::create_dir_all(&staging_parent).map_err(|_|"write-failed")?;
    if !staging_parent.canonicalize().map_err(|_|"write-failed")?.starts_with(storage::root().canonicalize().map_err(|_|"write-failed")?){return Err("invalid-local-file".into());}
    let time=std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_err(|_|"write-failed")?.as_nanos();
    let staging = staging_parent.join(format!("{}-{time}-{}",std::process::id(),NONCE.fetch_add(1,Ordering::Relaxed)));
    fs::create_dir(&staging).map_err(|_| "write-failed")?;
    let result = (|| {
        let total = manifest.assets.iter().map(|a|a.bytes).sum();
        let mut complete = 0;
        let prefix = entry.manifest.strip_suffix("character.json").ok_or("invalid-catalog-path")?;
        for asset in &manifest.assets {
            let mut tick = std::time::Instant::now();
            let bytes = remote::fetch(source,&format!("{prefix}{}",asset.name),asset.bytes, |received| {
                if tick.elapsed().as_millis() >= 200 { progress(app,&manifest.code,"downloading",complete+received,total);tick=std::time::Instant::now(); }
            })?;
            storage::validate_png(&bytes,asset)?;
            fs::write(staging.join(&asset.name),bytes).map_err(|_| "write-failed")?;
            complete += asset.bytes;progress(app,&manifest.code,"downloading",complete,total);
        }
        progress(app,&manifest.code,"installing",complete,total);
        let mut next = initial.clone();next.revision = next.revision.checked_add(1).ok_or("library-full")?;
        next.items.retain(|i| i.manifest.code != manifest.code);
        let assets=manifest.assets.clone();
        next.items.push(Installed{manifest,digest:entry.sha256.clone(),generation:next.revision,needs_repair:false});
        storage::publish_files(&storage::root(),&entry.sha256,&staging,&assets,||storage::commit(next))
    })();
    // Only our own staging directory is removed; a failed update never deletes the old version.
    let _ = fs::remove_dir_all(staging);
    result
}
pub fn remove(app:&AppHandle,code:String,expected_revision:u64) -> Result<Snapshot,String> {
    if !valid_code(&code) { return Err("invalid-code".into()); }
    let _gate = OPERATION.try_lock().map_err(|_| "library-busy")?;
    let mut next = storage::writable_snapshot()?;
    if next.revision != expected_revision { return Err("library-conflict".into()); }
    let old = next.items.iter().find(|i|i.manifest.code==code).cloned().ok_or("code-not-installed")?;
    next.items.retain(|i|i.manifest.code!=code);next.revision=next.revision.checked_add(1).ok_or("library-full")?;
    let removed_id = storage::runtime_id(&old.manifest);
    let still_available=old.manifest.builtin_id.as_deref().is_some_and(storage::retains_builtin)
        || crate::cats::load_custom_cats().iter().any(|cat|cat.id==removed_id);
    let _transaction=crate::profile_lock::acquire()?;
    let state=app.state::<crate::AppState>();
    let mut settings=state.settings.lock().map_err(|_|"settings-lock")?;
    let previous=settings.clone();
    // An independent MCP process may have saved a newer selection than AppState.
    let disk=if crate::config::config_path().exists(){
        serde_json::from_slice::<crate::config::AppSettings>(&storage::bounded_read(&crate::config::config_path(),8*1024*1024)?).map_err(|_|"corrupt-settings")?
    }else{previous.clone()};
    let fallback=!still_available&&(previous.cat_breed==removed_id||disk.cat_breed==removed_id);
    let mut updated=disk.clone();
    if fallback {if updated.cat_breed==removed_id {updated.cat_breed="coding-buddy".into();}crate::config::try_save_settings(&updated).map_err(|_|"write-failed")?;}
    let next=match storage::commit(next){Ok(next)=>next,Err(error)=>{
        if fallback && crate::config::try_save_settings(&disk).is_err(){eprintln!("[character-library] Selection rollback needs recovery");}
        return Err(error);
    }};
    if fallback {*settings=updated.clone();}drop(settings);
    if fallback {let _=app.emit("kuro-settings",updated);}
    announce(app);
    storage::prune_unreferenced();
    Ok(next)
}
pub fn protocol_response(request:tauri::http::Request<Vec<u8>>) -> tauri::http::Response<Vec<u8>> {
    let result = if request.method()=="GET" || request.method()=="HEAD" { read_asset(request.uri().path().trim_start_matches('/')) } else { Err("method".into()) };
    let status=if result.is_ok(){200}else{404};let bytes=result.unwrap_or_default();
    tauri::http::Response::builder().status(status).header("Content-Type","image/png").header("X-Content-Type-Options","nosniff")
        .header("Access-Control-Allow-Origin","*").header("Cache-Control","no-store").header("Content-Length",bytes.len())
        .body(if request.method()=="HEAD" {vec![]} else {bytes}).unwrap()
}
