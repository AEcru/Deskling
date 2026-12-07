//! Private, local-only pregnancy settings. State writes use compare-and-swap across webviews.
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::sync::{Mutex, OnceLock};
use tauri::{Emitter, WebviewWindow};

#[derive(Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PregnancySnapshot {
    revision: u64,
    #[serde(default)]
    generation: u64,
    data: Option<Value>,
}
static STATE: OnceLock<Mutex<Option<PregnancySnapshot>>> = OnceLock::new();
fn state() -> &'static Mutex<Option<PregnancySnapshot>> {
    STATE.get_or_init(|| Mutex::new(None))
}
fn load() -> Result<PregnancySnapshot, String> {
    load_from(&crate::config::app_data_dir().join("pregnancy.json"))
}
fn load_from(path: &std::path::Path) -> Result<PregnancySnapshot, String> {
    if std::fs::metadata(path).is_ok_and(|info| info.len() > 600_000) {
        return Err("孕妈资料超过支持的大小。".into());
    }
    match std::fs::read(path) {
        Ok(bytes) => {
            if bytes.len() > 600_000 {
                return Err("孕妈资料超过支持的大小。".into());
            }
            let snapshot: PregnancySnapshot =
                serde_json::from_slice(&bytes).map_err(|_| "孕妈资料无法读取，请先备份原文件。")?;
            if snapshot.revision >= 9_000_000_000_000_000
                || snapshot.generation >= 9_000_000_000_000_000
            {
                return Err("孕妈资料版本无效。".into());
            }
            if let Some(data) = &snapshot.data {
                crate::pregnancy_validation::validate(data)?;
            }
            Ok(snapshot)
        }
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(PregnancySnapshot::default()),
        Err(_) => Err("孕妈资料读取失败，请稍后重试。".into()),
    }
}
fn allowed(window: &WebviewWindow) -> Result<(), String> {
    if matches!(window.label(), "main" | "menu") {
        Ok(())
    } else {
        Err("此窗口无权访问孕妈资料。".into())
    }
}
#[tauri::command]
pub fn get_pregnancy_state(window: WebviewWindow) -> Result<PregnancySnapshot, String> {
    allowed(&window)?;
    let mut guard = state().lock().map_err(|_| "孕妈资料暂时不可用")?;
    if guard.is_none() {
        *guard = Some(load()?);
    }
    Ok(guard.as_ref().unwrap().clone())
}
#[tauri::command]
pub fn save_pregnancy_state(
    window: WebviewWindow,
    expected_revision: u64,
    data: Option<Value>,
    replace: Option<bool>,
) -> Result<PregnancySnapshot, String> {
    allowed(&window)?;
    if let Some(value) = &data {
        crate::pregnancy_validation::validate(value)?;
    }
    let mut guard = state().lock().map_err(|_| "孕妈资料暂时不可用")?;
    if guard.is_none() {
        *guard = Some(load()?);
    }
    let current = guard.as_ref().unwrap();
    if current.revision != expected_revision {
        return Err("PREGNANCY_CONFLICT".into());
    }
    let next = PregnancySnapshot {
        revision: current
            .revision
            .checked_add(1)
            .ok_or("孕妈资料版本超出范围")?,
        generation: current.generation + u64::from(replace.unwrap_or(false)),
        data,
    };
    persist(&next)?;
    *guard = Some(next.clone());
    drop(guard);
    broadcast(&window, &next);
    Ok(next)
}
// Used only after a confirmed import/clear when the existing file cannot be read.
// A healthy snapshot always wins over recovery, preventing stale recovery overwrites.
#[tauri::command]
pub fn recover_pregnancy_state(
    window: WebviewWindow,
    data: Option<Value>,
) -> Result<PregnancySnapshot, String> {
    allowed(&window)?;
    if let Some(value) = &data {
        crate::pregnancy_validation::validate(value)?;
    }
    let mut guard = state().lock().map_err(|_| "孕妈资料暂时不可用")?;
    if guard.is_some() || load().is_ok() {
        return Err("PREGNANCY_CONFLICT".into());
    }
    let next = PregnancySnapshot {
        revision: 1,
        generation: 1,
        data,
    };
    persist(&next)?;
    *guard = Some(next.clone());
    drop(guard);
    broadcast(&window, &next);
    Ok(next)
}
fn persist(next: &PregnancySnapshot) -> Result<(), String> {
    persist_in(&crate::config::app_data_dir(), next)
}
fn persist_in(dir: &std::path::Path, next: &PregnancySnapshot) -> Result<(), String> {
    std::fs::create_dir_all(&dir).map_err(|_| "无法创建孕妈资料目录")?;
    let temporary = dir.join(format!(".pregnancy-{}.tmp", std::process::id()));
    let bytes = serde_json::to_vec(&next).map_err(|_| "孕妈资料序列化失败")?;
    if std::fs::write(&temporary, bytes)
        .and_then(|_| std::fs::rename(&temporary, dir.join("pregnancy.json")))
        .is_err()
    {
        let _ = std::fs::remove_file(&temporary);
        return Err("孕妈资料保存失败，原记录已保留。".into());
    }
    Ok(())
}
fn broadcast(window: &WebviewWindow, next: &PregnancySnapshot) {
    let _ = window.emit_to("main", "deskling-pregnancy-state", &next);
    let _ = window.emit_to("menu", "deskling-pregnancy-state", &next);
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn atomic_replacement_roundtrip_and_clearing_preserve_revision() {
        let suffix = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!(
            "deskling-pregnancy-test-{}-{suffix}",
            std::process::id()
        ));
        let file = dir.join("pregnancy.json");
        assert_eq!(load_from(&file).unwrap().revision, 0);
        let data: Value = serde_json::from_str(include_str!(
            "../../scripts/fixtures/pregnancy-default.json"
        ))
        .unwrap();
        persist_in(
            &dir,
            &PregnancySnapshot {
                revision: 1,
                generation: 0,
                data: Some(data),
            },
        )
        .unwrap();
        assert!(load_from(&file).unwrap().data.is_some());
        persist_in(
            &dir,
            &PregnancySnapshot {
                revision: 2,
                generation: 1,
                data: None,
            },
        )
        .unwrap();
        let cleared = load_from(&file).unwrap();
        assert_eq!(cleared.revision, 2);
        assert_eq!(cleared.generation, 1);
        assert!(cleared.data.is_none());
        std::fs::write(&file, b"not json").unwrap();
        assert!(load_from(&file).is_err());
        persist_in(
            &dir,
            &PregnancySnapshot {
                revision: 1,
                generation: 1,
                data: None,
            },
        )
        .unwrap();
        assert!(load_from(&file).is_ok());
        std::fs::remove_file(file).unwrap();
        std::fs::remove_dir(dir).unwrap();
    }
}
