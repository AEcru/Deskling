use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{BTreeMap, HashSet};

pub const MAX_ASSET: usize = 12 * 1024 * 1024;
pub const MAX_PACKAGE: usize = 40 * 1024 * 1024;
pub const MAX_MANIFEST: usize = 64 * 1024;
pub const MAX_INSTALLED: usize = 64;

#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Asset {
    pub name: String,
    pub bytes: usize,
    pub sha256: String,
    pub width: u32,
    pub height: u32,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Manifest {
    pub schema_version: u32,
    pub code: String,
    pub version: String,
    pub engine: String,
    #[serde(default)]
    pub builtin_id: Option<String>,
    pub name: String,
    pub names: BTreeMap<String, String>,
    pub author: String,
    pub license: String,
    pub portrait: String,
    pub assets: Vec<Asset>,
    pub appearance: Value,
}
#[derive(Clone, Deserialize, Serialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Entry {
    pub code: String,
    pub version: String,
    pub manifest: String,
    pub bytes: usize,
    pub sha256: String,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Catalog { pub schema_version: u32, pub characters: Vec<Entry> }
#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Installed {
    pub manifest: Manifest,
    pub digest: String,
    #[serde(default)]
    pub generation: u64,
    #[serde(default)]
    pub needs_repair: bool,
}
#[derive(Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Snapshot {
    pub revision: u64,
    #[serde(default = "old_profile")]
    pub legacy_defaults: bool,
    #[serde(default)]
    pub baseline_ids: Vec<String>,
    pub items: Vec<Installed>,
}
fn old_profile() -> bool { true }

pub fn valid_code(code: &str) -> bool {
    let parts: Vec<_> = code.split('/').collect();
    parts.len() == 2 && parts.iter().all(|p| !p.is_empty() && p.len() <= 30
        && p.as_bytes()[0].is_ascii_alphanumeric()
        && p.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-'))
}
pub fn valid_hash(s: &str) -> bool { s.len() == 64 && s.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b)) }
pub fn version(s: &str) -> Result<(u32, u32, u32), String> {
    let parts: Vec<_> = s.split('.').collect();
    if parts.len() != 3 || parts.iter().any(|p| p.is_empty() || p.len() > 6 || (p.len() > 1 && p.starts_with('0')) || !p.bytes().all(|b| b.is_ascii_digit())) { return Err("invalid-version".into()); }
    Ok((parts[0].parse().map_err(|_| "invalid-version")?, parts[1].parse().map_err(|_| "invalid-version")?, parts[2].parse().map_err(|_| "invalid-version")?))
}
pub fn file_name(s: &str) -> bool {
    s.len() <= 48 && s.ends_with(".png") && s.len() > 4
        && s[..s.len()-4].bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}
pub fn validate_entry(entry: &Entry) -> Result<(), String> {
    if !valid_code(&entry.code) || !valid_hash(&entry.sha256) || !(1..=MAX_MANIFEST).contains(&entry.bytes) { return Err("invalid-catalog".into()); }
    version(&entry.version)?;
    if entry.manifest != format!("characters/{}/{}/character.json", entry.code, entry.version) { return Err("invalid-catalog-path".into()); }
    Ok(())
}
fn text(s: &str, max: usize) -> bool { !s.trim().is_empty() && s.chars().count() <= max && !s.chars().any(char::is_control) }
fn number(v: &Value, min: f64, max: f64) -> bool { v.as_f64().is_some_and(|n| n.is_finite() && n >= min && n <= max) }
fn point(v: &Value, radii: bool) -> bool {
    let Some(o) = v.as_object() else { return false };
    let keys: &[&str] = if radii { &["x", "y", "rx", "ry"] } else { &["x", "y"] };
    o.len() == keys.len() && keys.iter().all(|k| o.get(*k).is_some_and(|v| number(v, if *k == "rx" || *k == "ry" { 0.005 } else { 0.0 }, 1.0)))
}
fn sprite(v: &Value, assets: &[Asset]) -> bool {
    let Some(o) = v.as_object() else { return false };
    if o.keys().any(|k| k != "url" && k != "crop") { return false; }
    let Some(asset) = v["url"].as_str().and_then(|name| assets.iter().find(|a| a.name == name)) else { return false };
    match o.get("crop") {
        None => true,
        Some(Value::Array(c)) if c.len() == 4 => {
            let Some(p) = c.iter().map(Value::as_u64).collect::<Option<Vec<_>>>() else { return false };
            p[2] > 0 && p[3] > 0 && p[0].saturating_add(p[2]) <= asset.width as u64 && p[1].saturating_add(p[3]) <= asset.height as u64
        }
        _ => false,
    }
}
pub fn validate_manifest(m: &Manifest) -> Result<(), String> {
    if m.schema_version != 1 || !valid_code(&m.code) || !["layered-2d-v1", "builtin-v1"].contains(&m.engine.as_str()) { return Err("unsupported-package".into()); }
    version(&m.version)?;
    if !text(&m.name, 60) || !text(&m.author, 80) || !text(&m.license, 160) || m.names.len() > 9
        || m.names.iter().any(|(k,v)| !["zh-CN","zh-TW","en-US","ja-JP","ko-KR","es-ES","pt-BR","ru-RU","de-DE"].contains(&k.as_str()) || !text(v,60)) { return Err("invalid-package-text".into()); }
    if m.engine == "builtin-v1" {
        if !m.assets.is_empty() || !m.portrait.is_empty() || !m.appearance.is_null()
            || !m.builtin_id.as_ref().is_some_and(|id| id != "coding-buddy" && m.code == format!("aecru/{id}") && crate::cats::builtin_cats().iter().any(|cat| cat.id == *id)) { return Err("invalid-builtin-package".into()); }
        return Ok(());
    }
    if m.builtin_id.is_some() { return Err("invalid-builtin-package".into()); }
    let mut names = HashSet::new();
    if !(1..=8).contains(&m.assets.len()) || m.assets.iter().any(|a| !file_name(&a.name) || !names.insert(&a.name) || !valid_hash(&a.sha256)
        || !(64..=MAX_ASSET).contains(&a.bytes) || a.width == 0 || a.height == 0 || a.width > 4096 || a.height > 4096 || u64::from(a.width)*u64::from(a.height) > 8_000_000)
        || m.assets.iter().map(|a| a.bytes).sum::<usize>() > MAX_PACKAGE { return Err("invalid-assets".into()); }
    let a = &m.appearance;
    let Some(o) = a.as_object() else { return Err("invalid-appearance".into()) };
    let allowed = ["body","aspect","photographic","hands","forearms","armProfile","limbFallbackColor","handWidth","handHeight","shoulders","eyes","nose","mouth","chin","head","bodyZone","headPivot","blink"];
    if o.keys().any(|k| !allowed.contains(&k.as_str())) { return Err("unknown-appearance-field".into()); }
    let body = a["body"].as_str().and_then(|name| m.assets.iter().find(|asset| asset.name == name)).ok_or("invalid-body")?;
    if !m.assets.iter().any(|asset| asset.name == m.portrait) || !number(&a["aspect"],0.2,3.0)
        || (a["aspect"].as_f64().unwrap_or(0.0)-f64::from(body.width)/f64::from(body.height)).abs() > 0.01
        || !a["photographic"].is_boolean() || !number(&a["handWidth"],8.0,100.0) || !number(&a["handHeight"],8.0,100.0) { return Err("invalid-body-geometry".into()); }
    for name in ["hands", "forearms"] {
        if name == "forearms" && a.get(name).is_none() { continue; }
        if a[name].as_object().is_none_or(|v| v.len()!=2) || !["left","right"].iter().all(|side| sprite(&a[name][*side],&m.assets)) { return Err("invalid-limb".into()); }
    }
    for name in ["shoulders", "eyes"] {
        if a[name].as_object().is_none_or(|v| v.len()!=2) || !["left","right"].iter().all(|side| point(&a[name][*side],false)) { return Err("invalid-anchor".into()); }
    }
    for name in ["nose", "mouth", "chin", "headPivot"] { if !point(&a[name],false) { return Err("invalid-anchor".into()); } }
    for name in ["head", "bodyZone"] { if !point(&a[name],true) { return Err("invalid-bounds".into()); } }
    if let Some(color) = a.get("limbFallbackColor") {
        if !color.as_str().is_some_and(|c| c.len()==7 && c.starts_with('#') && c[1..].bytes().all(|b| b.is_ascii_hexdigit())) { return Err("invalid-color".into()); }
    }
    if let Some(profile) = a.get("armProfile") {
        if profile.as_object().is_none_or(|v| v.keys().any(|k| !["shoulderWidth","wristWidth","roundRoot"].contains(&k.as_str())))
            || !number(&profile["shoulderWidth"],8.0,100.0) || !number(&profile["wristWidth"],8.0,100.0)
            || profile.get("roundRoot").is_some_and(|v| !v.is_boolean()) { return Err("invalid-arm-profile".into()); }
    }
    if let Some(blink) = a.get("blink") {
        if blink.as_object().is_none_or(|v| v.len()!=3) || !["w","h","y"].iter().all(|k| number(&blink[*k],0.001,0.2)) { return Err("invalid-blink".into()); }
    }
    Ok(())
}
