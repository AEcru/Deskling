use super::{model::*, storage::digest};
use std::sync::mpsc;

#[derive(Clone, Copy, Debug)]
pub enum Source { Github, Gitee }
impl Source {
    pub fn url(self, path: &str) -> String {
        let base = match self {
            Self::Github => "https://raw.githubusercontent.com/AEcru/Deskling/main/",
            Self::Gitee => "https://gitee.com/aecru/deskling/raw/main/",
        };
        format!("{base}{path}")
    }
}
pub fn fetch(source: Source, path: &str, cap: usize, progress: impl FnMut(usize)) -> Result<Vec<u8>, String> {
    crate::updater::library_download(&source.url(path), cap, progress)
}
fn entry(source: Source, code: &str) -> Result<Entry, String> {
    let bytes = fetch(source,"characters/index.json",512*1024, |_| {})?;
    let catalog: Catalog = serde_json::from_slice(&bytes).map_err(|_| "invalid-catalog")?;
    if catalog.schema_version != 1 || catalog.characters.len() > 500 { return Err("unsupported-catalog".into()); }
    let mut ids = std::collections::HashSet::new();
    for item in &catalog.characters {
        validate_entry(item)?;
        if !ids.insert(&item.code) { return Err("duplicate-code".into()); }
    }
    catalog.characters.into_iter().find(|e| e.code == code).ok_or_else(|| "code-not-found".into())
}
pub fn resolve(code: &str) -> Result<Vec<(Source, Entry)>, String> {
    if !valid_code(code) { return Err("invalid-code".into()); }
    let (tx, rx) = mpsc::channel();
    for source in [Source::Github,Source::Gitee] {
        let tx = tx.clone();let code = code.to_owned();
        std::thread::spawn(move || { let _ = tx.send((source,entry(source,&code))); });
    }
    drop(tx);
    let deadline=std::time::Instant::now()+std::time::Duration::from_secs(15);
    let mut results=vec![];
    while results.len()<2 {
        match rx.recv_timeout(deadline.saturating_duration_since(std::time::Instant::now())) {
            Ok(result)=>results.push(result),Err(_)=>break,
        }
    }
    let mut candidates: Vec<_> = results.iter().filter_map(|(source,result)| result.as_ref().ok().map(|e| (*source,e.clone()))).collect();
    candidates.sort_by_key(|(_,e)| std::cmp::Reverse(version(&e.version).unwrap()));
    let Some((_,winner)) = candidates.first() else {
        return Err(if results.iter().any(|(_,r)| r.as_ref().is_err_and(|e| e == "code-not-found")) { "code-not-found" } else { "catalog-unavailable" }.into());
    };
    let winner = winner.clone();
    if candidates.iter().any(|(_,e)| e.version == winner.version && (e.sha256 != winner.sha256 || e.bytes != winner.bytes)) { return Err("catalog-conflict".into()); }
    candidates.retain(|(_,e)| e.version == winner.version && e.sha256 == winner.sha256 && e.bytes == winner.bytes);
    Ok(candidates)
}
pub fn manifest(source: Source, entry: &Entry) -> Result<Manifest, String> {
    let bytes = fetch(source,&entry.manifest,entry.bytes, |_| {})?;
    if bytes.len() != entry.bytes || digest(&bytes) != entry.sha256 { return Err("manifest-integrity".into()); }
    let manifest: Manifest = serde_json::from_slice(&bytes).map_err(|_| "invalid-manifest")?;
    validate_manifest(&manifest)?;
    if manifest.code != entry.code || manifest.version != entry.version { return Err("manifest-mismatch".into()); }
    Ok(manifest)
}
