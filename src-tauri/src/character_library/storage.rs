use super::model::*;
use std::{fs, io::{Read,Write}, path::{Path, PathBuf}, sync::{OnceLock, RwLock,atomic::{AtomicU64,Ordering}}};

static STATE: OnceLock<RwLock<Result<Snapshot, String>>> = OnceLock::new();
static PROFILE: OnceLock<Profile> = OnceLock::new();
static FILE_ID: AtomicU64 = AtomicU64::new(0);
#[derive(Clone,PartialEq,Eq,serde::Serialize,serde::Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
struct Profile { schema_version:u32, legacy_defaults:bool, baseline_ids:Vec<String> }
pub fn root() -> PathBuf { crate::config::app_data_dir().join("character-library") }
pub fn digest(bytes: &[u8]) -> String { crate::updater::library_sha256(bytes) }
pub fn runtime_id(m: &Manifest) -> String {
    m.builtin_id.clone().unwrap_or_else(|| format!("pkg-{}", &digest(m.code.as_bytes())[..32]))
}
pub fn bounded_read(path: &Path, cap: usize) -> Result<Vec<u8>, String> {
    let metadata = fs::symlink_metadata(path).map_err(|_| "missing-local-file")?;
    if !metadata.is_file() || metadata.file_type().is_symlink() || metadata.len() > cap as u64 { return Err("invalid-local-file".into()); }
    let mut bytes = Vec::new();
    fs::File::open(path).map_err(|_| "missing-local-file")?.take(cap as u64 + 1).read_to_end(&mut bytes).map_err(|_| "read-failed")?;
    if bytes.len() > cap { return Err("invalid-local-file".into()); }
    Ok(bytes)
}
pub fn validate_png(bytes: &[u8], asset: &Asset) -> Result<(), String> {
    if bytes.len() != asset.bytes || digest(bytes) != asset.sha256 || bytes.len() < 33
        || &bytes[..8] != b"\x89PNG\r\n\x1a\n" || &bytes[12..16] != b"IHDR"
        || u32::from_be_bytes(bytes[16..20].try_into().unwrap()) != asset.width
        || u32::from_be_bytes(bytes[20..24].try_into().unwrap()) != asset.height { return Err("asset-integrity".into()); }
    // Decode after limits have been validated, rather than trusting a forged PNG header.
    let image = tauri::image::Image::from_bytes(bytes).map_err(|_| "invalid-png")?;
    if image.width() != asset.width || image.height() != asset.height { return Err("invalid-png".into()); }
    Ok(())
}
fn read_snapshot() -> Result<Snapshot, String> {
    let detected=crate::config::config_path().exists() || crate::cats::cats_path().exists();
    let directory=root();let allow_create=!directory.join("profile.json").exists();
    let profile=profile_at(&directory,detected)?;
    if PROFILE.get().is_some_and(|old|*old!=profile){return Err("profile-changed".into());}
    let _=PROFILE.set(profile.clone());
    load_index_at(&directory,profile,allow_create)
}
// A complete temporary file is linked into place with create-if-absent semantics.
// Concurrent first starts cannot overwrite the first migration decision or index.
fn create_once(path:&Path,bytes:&[u8]) -> Result<(),String> {
    let parent=path.parent().ok_or("write-failed")?;fs::create_dir_all(parent).map_err(|_|"write-failed")?;
    let tmp=parent.join(format!("initial-{}-{}.tmp",std::process::id(),FILE_ID.fetch_add(1,Ordering::Relaxed)));
    let result=(||{
        let mut file=fs::OpenOptions::new().write(true).create_new(true).open(&tmp).map_err(|_|"write-failed")?;
        file.write_all(bytes).map_err(|_|"write-failed")?;file.sync_all().map_err(|_|"write-failed")?;drop(file);
        match fs::hard_link(&tmp,path) {Ok(())=>Ok(()),Err(e) if e.kind()==std::io::ErrorKind::AlreadyExists=>Ok(()),Err(_)=>Err("write-failed".into())}
    })();let _=fs::remove_file(tmp);result
}
fn profile_at(directory:&Path,detected:bool)->Result<Profile,String>{
    let path=directory.join("profile.json");
    if !path.exists(){
        let old=directory.join("library.json");
        let legacy=if old.exists(){serde_json::from_slice::<serde_json::Value>(&bounded_read(&old,8*1024*1024)?).map_err(|_|"corrupt-library")?["legacyDefaults"].as_bool().unwrap_or(true)}else{detected};
        let baseline_ids=if legacy {crate::cats::builtin_cats().into_iter().map(|cat|cat.id).collect()}else{vec!["coding-buddy".into()]};
        create_once(&path,&serde_json::to_vec(&Profile{schema_version:1,legacy_defaults:legacy,baseline_ids}).map_err(|_|"write-failed")?)?;
    }
    let profile:Profile=serde_json::from_slice(&bounded_read(&path,4096)?).map_err(|_|"corrupt-profile")?;
    let unique:std::collections::HashSet<_>=profile.baseline_ids.iter().collect();
    if profile.schema_version!=1||profile.baseline_ids.len()>128||unique.len()!=profile.baseline_ids.len()
        ||!profile.baseline_ids.iter().any(|id|id=="coding-buddy")
        ||profile.baseline_ids.iter().any(|id|id.is_empty()||id.len()>36||!id.bytes().all(|b|b.is_ascii_lowercase()||b.is_ascii_digit()||b==b'-'||b==b'_'))
        ||!profile.legacy_defaults&&profile.baseline_ids!=["coding-buddy"] {return Err("corrupt-profile".into());}Ok(profile)
}
pub(super) fn load_at(directory: &Path, legacy_profile: bool) -> Result<Snapshot, String> {
    let allow_create=!directory.join("profile.json").exists();
    let profile=profile_at(directory,legacy_profile)?;
    load_index_at(directory,profile,allow_create)
}
fn load_index_at(directory:&Path,profile:Profile,allow_create:bool)->Result<Snapshot,String>{
    let legacy_profile=profile.legacy_defaults;
    let index = directory.join("library.json");
    if !index.exists() {
        if !allow_create {
            // Another first-start process may be finishing its create-once transaction.
            for _ in 0..20 {if index.exists(){break;}std::thread::sleep(std::time::Duration::from_millis(10));}
            if !index.exists(){return Err("missing-library".into());}
        }
    }
    if !index.exists() {
        // Persist this decision before loading/saving default settings on a fresh profile.
        let snapshot = Snapshot { revision: 1,
            legacy_defaults: legacy_profile, baseline_ids:profile.baseline_ids.clone(),items: vec![] };
        create_once(&index,&serde_json::to_vec_pretty(&snapshot).map_err(|_|"write-failed")?)?;
    }
    let bytes = bounded_read(&index, 8 * 1024 * 1024)?;
    let mut snapshot: Snapshot = serde_json::from_slice(&bytes).map_err(|_| "corrupt-library")?;
    snapshot.baseline_ids=profile.baseline_ids;
    if snapshot.items.len() > MAX_INSTALLED || snapshot.items.iter().filter(|i|i.manifest.engine=="layered-2d-v1").count()>20 || snapshot.legacy_defaults!=legacy_profile { return Err("corrupt-library".into()); }
    let mut codes = std::collections::HashSet::new();
    let mut ids = std::collections::HashSet::new();
    for item in &mut snapshot.items {
        validate_manifest(&item.manifest)?;
        if !valid_hash(&item.digest) || !codes.insert(&item.manifest.code) || !ids.insert(runtime_id(&item.manifest)) { return Err("corrupt-library".into()); }
        item.needs_repair=!assets_healthy(directory,item);
    }
    Ok(snapshot)
}
pub(super) fn assets_healthy(directory:&Path,item:&Installed)->bool {
    item.manifest.assets.iter().all(|asset|bounded_read(&directory.join("versions").join(&item.digest).join(&asset.name),MAX_ASSET)
        .is_ok_and(|bytes|bytes.len()==asset.bytes&&digest(&bytes)==asset.sha256))
}
pub(super) fn publish_files<T>(directory:&Path,hash:&str,staging:&Path,assets:&[Asset],commit:impl FnOnce()->Result<T,String>)->Result<T,String> {
    if !valid_hash(hash) {return Err("invalid-assets".into());}
    let versions=directory.join("versions");fs::create_dir_all(&versions).map_err(|_|"write-failed")?;
    let canonical=directory.canonicalize().map_err(|_|"write-failed")?;
    if !versions.canonicalize().map_err(|_|"write-failed")?.starts_with(&canonical)||!staging.canonicalize().map_err(|_|"write-failed")?.starts_with(&canonical){return Err("invalid-local-file".into());}
    let destination=versions.join(hash);
    let healthy=destination.exists()&&assets.iter().all(|asset|bounded_read(&destination.join(&asset.name),MAX_ASSET).is_ok_and(|bytes|bytes.len()==asset.bytes&&digest(&bytes)==asset.sha256));
    let backup=directory.join("staging").join(format!("previous-{}-{}",std::process::id(),FILE_ID.fetch_add(1,Ordering::Relaxed)));
    let previous=destination.exists()&&!healthy;
    if previous {fs::rename(&destination,&backup).map_err(|_|"write-failed")?;}
    if !healthy&&fs::rename(staging,&destination).is_err(){
        if previous {let _=fs::rename(&backup,&destination);}return Err("write-failed".into());
    }
    let result=commit();
    if result.is_err()&&!healthy {
        let _=fs::remove_dir_all(&destination);
        if previous&&fs::rename(&backup,&destination).is_err(){eprintln!("[character-library] Asset rollback needs recovery");}
    } else if previous {let _=fs::remove_dir_all(backup);}
    result
}
fn state() -> &'static RwLock<Result<Snapshot, String>> { STATE.get_or_init(|| RwLock::new(read_snapshot())) }
pub fn initialize() -> Result<(), String> { snapshot().map(|_| ()) }
pub fn snapshot() -> Result<Snapshot, String> { state().read().map_err(|_| "library-lock")?.clone() }
// Rendering may keep its last good cache; mutations must re-check the durable index.
pub fn writable_snapshot() -> Result<Snapshot,String> {
    let current=snapshot()?;
    checked_disk_at(&root(),current.revision)?;
    let disk=read_snapshot()?;
    if disk.revision!=current.revision{return Err("library-conflict".into());}Ok(disk)
}
pub fn refresh() -> Result<Snapshot, String> {
    let next = read_snapshot();
    if next.is_ok() { *state().write().map_err(|_| "library-lock")? = next.clone(); }
    next
}
pub fn legacy_defaults() -> bool { let _=state();PROFILE.get().is_some_and(|p|p.legacy_defaults) }
pub fn retains_builtin(id:&str)->bool {let _=state();PROFILE.get().is_some_and(|p|p.baseline_ids.iter().any(|item|item==id))}
pub fn contains(id: &str) -> bool {
    if !id.starts_with("pkg-") { return false; }
    state().read().ok().and_then(|s| s.as_ref().ok().map(|s| s.items.iter().any(|i| !i.needs_repair && runtime_id(&i.manifest) == id))).unwrap_or(false)
}
pub fn builtin_visible(id: &str) -> bool {
    if id=="coding-buddy" || retains_builtin(id) {return true;}
    state().read().ok().and_then(|s|s.as_ref().ok().map(|s|s.items.iter().any(|i|i.manifest.builtin_id.as_deref()==Some(id)))).unwrap_or(false)
}
fn write_snapshot(snapshot: &Snapshot) -> Result<(), String> {
    write_at(&root(),snapshot)
}
pub(super) fn write_at(directory: &Path,snapshot: &Snapshot) -> Result<(), String> {
    fs::create_dir_all(directory).map_err(|_| "write-failed")?;
    let bytes = serde_json::to_vec_pretty(snapshot).map_err(|_| "write-failed")?;
    let temporary = directory.join(format!("library-{}.tmp", std::process::id()));
    let mut file=fs::File::create(&temporary).map_err(|_|"write-failed")?;
    file.write_all(&bytes).map_err(|_|"write-failed")?;file.sync_all().map_err(|_|"write-failed")?;drop(file);
    let result = fs::rename(&temporary, directory.join("library.json")).map_err(|_| "write-failed".to_string());
    if result.is_err() { let _ = fs::remove_file(temporary); }
    result
}
pub fn commit(snapshot: Snapshot) -> Result<Snapshot, String> {
    let _transaction=crate::profile_lock::acquire()?;
    let mut current = state().write().map_err(|_| "library-lock")?;
    let expected=current.as_ref().map_err(|error|error.clone())?.revision;
    checked_disk_at(&root(),expected)?;
    let disk=read_snapshot()?;
    if disk.revision!=expected{return Err("library-conflict".into());}
    write_snapshot(&snapshot)?;
    *current = Ok(snapshot.clone());
    Ok(snapshot)
}
pub(super) fn checked_disk_at(directory:&Path,expected:u64)->Result<(),String> {
    // Missing/corrupt files are not permission to recreate the index from stale memory.
    let bytes=bounded_read(&directory.join("library.json"),8*1024*1024)?;
    let disk:Snapshot=serde_json::from_slice(&bytes).map_err(|_|"corrupt-library")?;
    if disk.revision!=expected{return Err("library-conflict".into());}Ok(())
}
pub fn asset_token(item: &Installed, name: &str) -> String { format!("{}~{}", item.digest, name) }
pub fn read_asset(token: &str) -> Result<Vec<u8>, String> {
    read_asset_at(&root(),&snapshot()?,token)
}
pub fn prune_unreferenced() {
    let Ok(snapshot)=snapshot() else {return};
    let retained:std::collections::HashSet<_>=snapshot.items.iter().map(|i|i.digest.as_str()).collect();
    let directory=root();let Ok(canonical_root)=directory.canonicalize() else{return};
    let versions=directory.join("versions");let Ok(canonical)=versions.canonicalize() else{return};
    if !canonical.starts_with(&canonical_root)||fs::symlink_metadata(&versions).is_ok_and(|m|m.file_type().is_symlink()){return;}
    let Ok(entries)=fs::read_dir(&versions) else{return};
    for entry in entries.flatten() {
        let name=entry.file_name().to_string_lossy().to_string();
        if valid_hash(&name)&&!retained.contains(name.as_str())&&entry.file_type().is_ok_and(|t|t.is_dir()&&!t.is_symlink())
            && entry.path().canonicalize().is_ok_and(|p|p.starts_with(&canonical)) {
            if fs::remove_dir_all(entry.path()).is_err(){eprintln!("[character-library] Unused version cleanup deferred");}
        }
    }
}
pub(super) fn read_asset_at(directory: &Path,snapshot: &Snapshot,token: &str) -> Result<Vec<u8>, String> {
    let (hash, name) = token.split_once('~').ok_or("invalid-asset-token")?;
    if !valid_hash(hash) || !file_name(name) { return Err("invalid-asset-token".into()); }
    let asset = snapshot.items.iter().filter(|i| i.digest == hash).flat_map(|i| i.manifest.assets.iter()).find(|a| a.name == name).ok_or("unknown-asset")?;
    let file = directory.join("versions").join(hash).join(name);
    let canonical_root = directory.canonicalize().map_err(|_| "missing-local-file")?;
    if !file.canonicalize().map_err(|_| "missing-local-file")?.starts_with(&canonical_root) { return Err("invalid-local-file".into()); }
    let bytes = bounded_read(&file, MAX_ASSET)?;
    if bytes.len() != asset.bytes || digest(&bytes) != asset.sha256 { return Err("asset-integrity".into()); }
    Ok(bytes)
}
