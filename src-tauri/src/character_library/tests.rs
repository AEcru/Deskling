use super::{model::*,storage};
use std::{fs,path::PathBuf,sync::atomic::{AtomicU64,Ordering}};
fn manifest() -> Manifest { serde_json::from_str(include_str!("../../../characters/aecru/lucky/1.0.0/character.json")).unwrap() }
fn builtin() -> Manifest { serde_json::from_str(include_str!("../../../characters/aecru/black/1.0.0/character.json")).unwrap() }
struct Sandbox(PathBuf);
impl Sandbox {
    fn new() -> Self {
        static SEQ: AtomicU64 = AtomicU64::new(0);
        let path=std::env::temp_dir().join(format!("deskling-library-test-{}-{}",std::process::id(),SEQ.fetch_add(1,Ordering::Relaxed)));
        fs::create_dir_all(&path).unwrap();Self(path)
    }
}
impl Drop for Sandbox { fn drop(&mut self) { let _=fs::remove_dir_all(&self.0); } }

#[test]
fn unique_codes_and_runtime_ids_do_not_use_unsafe_paths() {
    for bad in ["", "../cat", "a/../b", "A/cat", "a//b", "a/b/c", "a/%2e", "a\\cat", "a/cat.exe", "-a/cat"] { assert!(!valid_code(bad),"{bad}"); }
    assert!(valid_code("artist-2/silver-cat"));
    let m=manifest();let id=storage::runtime_id(&m);
    assert_eq!(id.len(),36);assert_eq!(crate::cats::sanitize_cat_id(&id),id);
    assert_eq!(storage::runtime_id(&builtin()),"black");
}
#[test]
fn authored_packages_and_exact_catalog_paths_validate() {
    validate_manifest(&manifest()).unwrap();validate_manifest(&builtin()).unwrap();
    let catalog:Catalog=serde_json::from_str(include_str!("../../../characters/index.json")).unwrap();
    assert_eq!(catalog.schema_version,1);assert!(catalog.characters.len()>=13);
    for mut entry in catalog.characters {validate_entry(&entry).unwrap();entry.manifest="characters/../../settings.json".into();assert!(validate_entry(&entry).is_err());}
}
#[test]
fn package_rejects_scripts_unknown_fields_bounds_and_aliases() {
    let m=manifest();
    let mut bad=m.clone();bad.appearance["script"]=serde_json::json!("alert(1)");assert!(validate_manifest(&bad).is_err());
    let mut bad=m.clone();bad.appearance["hands"]["left"]["crop"]=serde_json::json!([0,0,99999,99999]);assert!(validate_manifest(&bad).is_err());
    let mut bad=m.clone();bad.appearance["shoulders"]["left"]["x"]=serde_json::json!(-1);assert!(validate_manifest(&bad).is_err());
    let mut bad=m.clone();bad.assets[0].width=100000;assert!(validate_manifest(&bad).is_err());
    let mut bad=m.clone();bad.assets[0].name="../settings.png".into();assert!(validate_manifest(&bad).is_err());
    let mut bad=m.clone();bad.assets.push(bad.assets[0].clone());assert!(validate_manifest(&bad).is_err());
    let mut bad=builtin();bad.code="other/black".into();assert!(validate_manifest(&bad).is_err());
    let mut bad=builtin();bad.builtin_id=Some("coding-buddy".into());assert!(validate_manifest(&bad).is_err());
    let mut bad=builtin();bad.appearance=serde_json::json!({"url":"https://example.invalid"});assert!(validate_manifest(&bad).is_err());
    let mut json=serde_json::to_value(m).unwrap();json["script"]=serde_json::json!("no");assert!(serde_json::from_value::<Manifest>(json).is_err());
}
#[test]
fn semantic_versions_are_strict_and_orderable() {
    assert!(version("1.2.10").unwrap()>version("1.2.9").unwrap());
    for bad in ["v1.0.0","1.0","1.0.0-beta","1.01.0","1.2.9999999","1.2.-1"]{assert!(version(bad).is_err());}
}
#[test]
fn fresh_and_upgrade_markers_survive_restart_and_atomic_replacement() {
    let new=Sandbox::new();let state=storage::load_at(&new.0,false).unwrap();assert!(!state.legacy_defaults);assert_eq!(state.baseline_ids,["coding-buddy"]);
    // Saving settings later must never turn a fresh installation into a legacy installation.
    assert!(!storage::load_at(&new.0,true).unwrap().legacy_defaults);
    let old=Sandbox::new();let mut state=storage::load_at(&old.0,true).unwrap();assert!(state.legacy_defaults);assert!(state.baseline_ids.iter().any(|id|id=="lucky-tabby"));
    // The durable profile wins over library JSON and freezes upgrade entitlements.
    let baseline=state.baseline_ids.clone();state.baseline_ids=vec!["made-up-future-role".into()];storage::write_at(&old.0,&state).unwrap();assert_eq!(storage::load_at(&old.0,false).unwrap().baseline_ids,baseline);state.baseline_ids=baseline;
    state.revision+=1;storage::write_at(&old.0,&state).unwrap();assert_eq!(storage::load_at(&old.0,false).unwrap().revision,2);
    let legacy_json=br#"{"revision":1,"items":[]}"#;
    fs::write(old.0.join("library.json"),legacy_json).unwrap();assert!(storage::load_at(&old.0,false).unwrap().legacy_defaults);
}
#[test]
fn corrupt_index_is_never_overwritten_or_reclassified() {
    let dir=Sandbox::new();let path=dir.0.join("library.json");fs::write(&path,b"broken index").unwrap();
    assert!(storage::load_at(&dir.0,false).is_err());assert_eq!(fs::read(path).unwrap(),b"broken index");
}
#[test]
fn cached_snapshot_does_not_authorize_overwriting_a_damaged_or_stale_index() {
    let dir=Sandbox::new();let cached=storage::load_at(&dir.0,false).unwrap();let path=dir.0.join("library.json");
    storage::checked_disk_at(&dir.0,cached.revision).unwrap();
    fs::write(&path,b"damaged after loading").unwrap();assert!(storage::checked_disk_at(&dir.0,cached.revision).is_err());assert_eq!(fs::read(&path).unwrap(),b"damaged after loading");
    let mut newer=cached.clone();newer.revision+=1;storage::write_at(&dir.0,&newer).unwrap();assert!(storage::checked_disk_at(&dir.0,cached.revision).is_err());
    storage::checked_disk_at(&dir.0,newer.revision).unwrap();fs::remove_file(&path).unwrap();assert!(storage::checked_disk_at(&dir.0,newer.revision).is_err());assert!(storage::load_at(&dir.0,false).is_err());assert!(!path.exists());
}
#[test]
fn assets_require_installed_digest_and_never_read_arbitrary_files() {
    let dir=Sandbox::new();let m=manifest();let asset=&m.assets[0];
    let bytes=include_bytes!("../../../characters/aecru/lucky/1.0.0/body.png");
    storage::validate_png(bytes,asset).unwrap();
    let digest="a".repeat(64);let version=dir.0.join("versions").join(&digest);fs::create_dir_all(&version).unwrap();fs::write(version.join(&asset.name),bytes).unwrap();
    let snapshot=Snapshot{revision:2,legacy_defaults:false,baseline_ids:vec!["coding-buddy".into()],items:vec![Installed{manifest:m.clone(),digest:digest.clone(),generation:2,needs_repair:false}]};
    assert_eq!(storage::read_asset_at(&dir.0,&snapshot,&format!("{digest}~{}",asset.name)).unwrap(),bytes);
    for token in [format!("{digest}~../settings.png"),format!("{digest}~body.png/.."),format!("{}~body.png","b".repeat(64)),format!("{digest}~%2e.png")] { assert!(storage::read_asset_at(&dir.0,&snapshot,&token).is_err()); }
    fs::write(version.join(&asset.name),b"corrupted").unwrap();assert!(storage::read_asset_at(&dir.0,&snapshot,&format!("{digest}~{}",asset.name)).is_err());
    assert!(storage::read_asset_at(&dir.0,&Snapshot::default(),&format!("{digest}~{}",asset.name)).is_err());
}
#[test]
fn png_hash_size_and_real_decode_all_must_pass() {
    let m=manifest();let asset=&m.assets[0];let bytes=include_bytes!("../../../characters/aecru/lucky/1.0.0/body.png");
    let mut changed=bytes.to_vec();let middle=changed.len()/2;changed[middle]^=1;assert!(storage::validate_png(&changed,asset).is_err());
    let truncated=&bytes[..40];let mut forged=asset.clone();forged.bytes=truncated.len();forged.sha256=storage::digest(truncated);assert!(storage::validate_png(truncated,&forged).is_err());
}
#[test]
fn normalized_mcp_ids_cannot_modify_package_namespace() {
    let disguised=format!("pkg/{}","a".repeat(32));
    assert!(crate::cats::sanitize_cat_id(&disguised).starts_with("pkg-"));
    assert!(crate::cats::upsert_custom_cat(crate::cats::CatSkinConfig{id:disguised.clone(),..Default::default()}).is_err());
    assert!(crate::cats::delete_custom_cat(&disguised).is_err());
}
#[test]
fn damaged_assets_keep_the_profile_and_can_be_repaired_atomically() {
    let dir=Sandbox::new();let m=manifest();let hash="b".repeat(64);
    storage::load_at(&dir.0,false).unwrap();
    let item=Installed{manifest:m.clone(),digest:hash.clone(),generation:2,needs_repair:false};
    let snapshot=Snapshot{revision:2,legacy_defaults:false,baseline_ids:vec!["coding-buddy".into()],items:vec![item.clone()]};storage::write_at(&dir.0,&snapshot).unwrap();
    let loaded=storage::load_at(&dir.0,true).unwrap();assert!(!loaded.legacy_defaults);assert!(loaded.items[0].needs_repair);
    let version=dir.0.join("versions").join(&hash);fs::create_dir_all(&version).unwrap();fs::write(version.join("body.png"),b"broken").unwrap();
    let staging=dir.0.join("staging").join("qa");fs::create_dir_all(&staging).unwrap();
    let bytes=include_bytes!("../../../characters/aecru/lucky/1.0.0/body.png");fs::write(staging.join("body.png"),bytes).unwrap();
    let result:Result<(),String>=storage::publish_files(&dir.0,&hash,&staging,&m.assets[..1],||Err("simulated-index-failure".into()));
    assert!(result.is_err());assert_eq!(fs::read(version.join("body.png")).unwrap(),b"broken");
    fs::create_dir_all(&staging).unwrap();fs::write(staging.join("body.png"),bytes).unwrap();
    storage::publish_files(&dir.0,&hash,&staging,&m.assets[..1],||Ok(())).unwrap();assert_eq!(fs::read(version.join("body.png")).unwrap(),bytes);
}
#[test]
fn concurrent_initialization_never_reclassifies_an_existing_profile() {
    let dir=Sandbox::new();storage::load_at(&dir.0,false).unwrap();
    let threads:Vec<_>=(0..8).map(|_|{let path=dir.0.clone();std::thread::spawn(move||storage::load_at(&path,true).unwrap())}).collect();
    for thread in threads{assert!(!thread.join().unwrap().legacy_defaults);}
}
