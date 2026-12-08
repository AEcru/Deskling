//! Local custom reminders; serialized mutations preserve data across menu recreation.
use serde::{Deserialize, Serialize};
use std::sync::{Mutex, OnceLock};
use tauri::{Emitter, Manager, WebviewWindow};

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Notice {
    id: String,
    title: String,
    content: String,
    date: String,
    time: String,
    repeat: String,
    enabled: bool,
    last_occurrence: String,
}
#[derive(Clone, Default, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct State {
    revision: u64,
    items: Vec<Notice>,
}
static STATE: OnceLock<Mutex<Option<State>>> = OnceLock::new();
fn allowed(window: &WebviewWindow) -> Result<(), String> {
    if matches!(window.label(), "main" | "menu") {
        Ok(())
    } else {
        Err("无权访问提醒资料".into())
    }
}
fn valid_date(value: &str) -> bool {
    let b = value.as_bytes();
    if b.len() != 10
        || b[4] != b'-'
        || b[7] != b'-'
        || b.iter()
            .enumerate()
            .any(|(i, c)| i != 4 && i != 7 && !c.is_ascii_digit())
    {
        return false;
    }
    let y = value[..4].parse::<u32>().unwrap();
    let m = value[5..7].parse::<u32>().unwrap();
    let d = value[8..].parse::<u32>().unwrap();
    let max = match m {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 => {
            if y % 4 == 0 && (y % 100 != 0 || y % 400 == 0) {
                29
            } else {
                28
            }
        }
        _ => 0,
    };
    (2000..=2200).contains(&y) && d > 0 && d <= max
}
fn valid_time(value: &str) -> bool {
    let b = value.as_bytes();
    b.len() == 5
        && b[2] == b':'
        && b.iter()
            .enumerate()
            .all(|(i, c)| i == 2 || c.is_ascii_digit())
        && value[..2].parse::<u8>().unwrap() < 24
        && value[3..].parse::<u8>().unwrap() < 60
}
fn valid(item: &Notice) -> bool {
    let text = |value: &str, max| {
        !value.trim().is_empty()
            && value.chars().count() <= max
            && !value
                .chars()
                .any(|c| c.is_control() && !matches!(c, '\n' | '\r' | '\t'))
    };
    !item.id.is_empty()
        && item.id.len() <= 80
        && item
            .id
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || c == b'-' || c == b'_')
        && text(&item.title, 60)
        && text(&item.content, 500)
        && valid_date(&item.date)
        && valid_time(&item.time)
        && matches!(
            item.repeat.as_str(),
            "once" | "daily" | "weekly" | "monthly" | "yearly"
        )
        && (item.last_occurrence.is_empty() || valid_key(&item.last_occurrence))
}
fn valid_key(key: &str) -> bool {
    key.is_ascii()
        && key.len() == 16
        && key.as_bytes()[10] == b'T'
        && valid_date(&key[..10])
        && valid_time(&key[11..])
}
fn load() -> Result<State, String> {
    let path = crate::config::app_data_dir().join("notices.json");
    if std::fs::metadata(&path).is_ok_and(|info| info.len() > 500_000) {
        return Err("提醒资料过大".into());
    }
    match std::fs::read(path) {
        Ok(bytes) => {
            if bytes.len() > 500_000 {
                return Err("提醒资料过大".into());
            }
            let s: State =
                serde_json::from_slice(&bytes).map_err(|_| "提醒资料损坏，请先备份notices.json")?;
            let mut ids = std::collections::HashSet::new();
            if s.revision >= 9_000_000_000_000_000
                || s.items.len() > 100
                || s.items.iter().any(|i| !valid(i) || !ids.insert(&i.id))
            {
                return Err("提醒资料格式无效".into());
            }
            Ok(s)
        }
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(State::default()),
        Err(_) => Err("无法读取提醒资料".into()),
    }
}
fn persist(state: &State) -> Result<(), String> {
    use std::io::Write;
    let dir = crate::config::app_data_dir();
    std::fs::create_dir_all(&dir).map_err(|_| "无法创建资料目录")?;
    let temp = dir.join("notices.json.tmp");
    let target = dir.join("notices.json");
    let mut file = std::fs::File::create(&temp).map_err(|_| "无法保存提醒")?;
    file.write_all(&serde_json::to_vec(state).map_err(|_| "无法编码提醒")?)
        .and_then(|_| file.sync_all())
        .map_err(|_| "无法写入提醒")?;
    drop(file);
    std::fs::rename(temp, target).map_err(|_| "无法替换提醒资料".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn validates_dates_times_and_payload_bounds() {
        assert!(valid_date("2028-02-29"));
        assert!(!valid_date("2026-02-29"));
        assert!(!valid_date("2026-04-31"));
        assert!(!valid_date("2026-1a-01"));
        assert!(!valid_time("24:00"));
        assert!(!valid_time("+1:00"));
        assert!(valid_time("00:00"));
        assert!(!valid_key("中文中文中文xx"));
        assert!(valid_key("2026-12-08T09:00"));
        let mut item = Notice {
            id: "example".into(),
            title: "Title".into(),
            content: "Line1\nLine2".into(),
            date: "2026-12-08".into(),
            time: "09:00".into(),
            repeat: "monthly".into(),
            enabled: true,
            last_occurrence: String::new(),
        };
        assert!(valid(&item));
        item.repeat = "hourly".into();
        assert!(!valid(&item));
        item.repeat = "daily".into();
        item.content = "\0bad".into();
        assert!(!valid(&item));
    }
}
#[tauri::command]
pub fn get_notices(window: WebviewWindow) -> Result<State, String> {
    allowed(&window)?;
    let mut guard = STATE
        .get_or_init(|| Mutex::new(None))
        .lock()
        .map_err(|_| "提醒忙碌")?;
    if guard.is_none() {
        *guard = Some(load()?)
    }
    Ok(guard.as_ref().unwrap().clone())
}
#[tauri::command]
pub fn change_notice(
    window: WebviewWindow,
    action: String,
    item: Notice,
    key: String,
    expected_revision: u64,
) -> Result<Option<State>, String> {
    allowed(&window)?;
    if !valid(&item) {
        return Err("请检查通知内容与日期时间".into());
    }
    let mut guard = STATE
        .get_or_init(|| Mutex::new(None))
        .lock()
        .map_err(|_| "提醒忙碌")?;
    if guard.is_none() {
        *guard = Some(load()?)
    }
    let current = guard.as_ref().unwrap();
    if current.revision != expected_revision {
        return Ok(None);
    }
    let mut next = current.clone();
    let index = next.items.iter().position(|i| i.id == item.id);
    match action.as_str() {
        "save" => {
            let mut saved = item;
            if let Some(i) = index {
                saved.last_occurrence = next.items[i].last_occurrence.clone();
                next.items[i] = saved
            } else {
                if next.items.len() >= 100 {
                    return Err("最多保存100条通知".into());
                }
                saved.last_occurrence.clear();
                next.items.push(saved)
            }
        }
        "remove" => {
            next.items.retain(|i| i.id != item.id);
        }
        "claim" => {
            if window.label() != "main" || !valid_key(&key) {
                return Err("提醒展示无效".into());
            }
            let Some(i) = index else { return Ok(None) };
            if !next.items[i].enabled || next.items[i].last_occurrence == key {
                return Ok(None);
            }
            next.items[i].last_occurrence = key;
        }
        _ => return Err("提醒操作无效".into()),
    }
    next.revision = next
        .revision
        .checked_add(1)
        .filter(|r| *r < 9_000_000_000_000_000)
        .ok_or("提醒版本超限")?;
    persist(&next)?;
    *guard = Some(next.clone());
    drop(guard);
    for label in ["main", "menu"] {
        let _ = window
            .app_handle()
            .emit_to(label, "deskling-notices", &next);
    }
    Ok(Some(next))
}
