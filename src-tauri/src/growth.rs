//! Aggregate-only, local companion progression. No input text or per-key history is stored.
use serde::{Deserialize, Serialize};
use std::fs;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};

const MILESTONE: u64 = 5_000;
const FEED_COST: u64 = 200;
const MILESTONE_BONUS: u64 = 200;
const ENERGY_MS: u64 = 6 * 60 * 60 * 1_000;
const MAX_SAFE: u64 = 9_000_000_000_000;
static STORE: OnceLock<Store> = OnceLock::new();
static STARTED: AtomicBool = AtomicBool::new(false);
static FILE_NONCE: AtomicU64 = AtomicU64::new(0);
static EFFECT_NONCE: AtomicU64 = AtomicU64::new(0);

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DailyReminder {
    enabled: bool,
    minute: u16,
    label: String,
    deadline: u64,
    fired_at: u64,
}
impl Default for DailyReminder {
    fn default() -> Self {
        Self { enabled: true, minute: 18 * 60, label: "growth.workday".into(), deadline: 0, fired_at: 0 }
    }
}

#[derive(Clone, Default, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Snapshot {
    revision: u64,
    total_keys: u64,
    session_keys: u64,
    points: u64,
    rewarded_milestones: u64,
    energy_until: u64,
    feed_count: u64,
    counting_enabled: bool,
    hud_visible: bool,
    countdown_at: u64,
    countdown_fired_at: u64,
    countdown_label: String,
    daily_reminder: Option<DailyReminder>,
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
struct Stored {
    snapshot: Snapshot,
    requests: Vec<String>,
}
impl Default for Stored {
    fn default() -> Self {
        Self { snapshot: Snapshot { counting_enabled: true, hud_visible: true, daily_reminder: Some(DailyReminder::default()), ..Default::default() }, requests: vec![] }
    }
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct View {
    #[serde(flatten)]
    snapshot: Snapshot,
    milestone_every: u64,
    milestone_bonus: u64,
    feed_cost: u64,
    energy_duration_ms: u64,
    focus_pending: bool,
}
impl From<&Stored> for View {
    fn from(s: &Stored) -> Self {
        let mut snapshot = s.snapshot.clone();
        if let Some(daily) = &s.snapshot.daily_reminder {
            let focus_pending = snapshot.countdown_at > 0 && snapshot.countdown_fired_at != snapshot.countdown_at;
            if daily.enabled && daily.deadline > 0 && (!focus_pending || daily.deadline < snapshot.countdown_at) {
                snapshot.countdown_at = daily.deadline;
                snapshot.countdown_fired_at = daily.fired_at;
                snapshot.countdown_label = daily.label.clone();
            }
        }
        let focus_pending = s.snapshot.countdown_at > 0 && s.snapshot.countdown_fired_at != s.snapshot.countdown_at;
        Self { snapshot, focus_pending, milestone_every: MILESTONE,
            milestone_bonus: MILESTONE_BONUS, feed_cost: FEED_COST, energy_duration_ms: ENERGY_MS }
    }
}

struct Store {
    data: Mutex<Stored>,
    pending: AtomicU64,
    enabled: AtomicBool,
    dirty: AtomicBool,
    load_error: Option<String>,
    last_milestone: AtomicU64,
}

fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_millis() as u64
}

fn store() -> &'static Store {
    STORE.get_or_init(|| {
        let path = crate::config::app_data_dir().join("growth.json");
        let loaded = match fs::read(&path) {
            Ok(bytes) => serde_json::from_slice::<Stored>(&bytes).map_err(|e| format!("成长数据格式有误：{e}")),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(Stored::default()),
            Err(e) => Err(format!("成长数据读取失败：{e}")),
        };
        let (mut data, load_error) = match loaded {
            Ok(s) => (s, None),
            Err(e) => { eprintln!("[growth] {e}"); (Stored::default(), Some(e)) },
        };
        data.snapshot.session_keys = 0;
        data.snapshot.revision = data.snapshot.revision.saturating_add(1);
        data.snapshot.total_keys = data.snapshot.total_keys.min(MAX_SAFE);
        data.snapshot.points = data.snapshot.points.min(MAX_SAFE);
        data.requests.truncate(64);
        let enabled = load_error.is_none() && data.snapshot.counting_enabled;
        let last_milestone = AtomicU64::new(data.snapshot.rewarded_milestones);
        Store { data: Mutex::new(data), pending: AtomicU64::new(0),
            enabled: AtomicBool::new(enabled), dirty: AtomicBool::new(false), load_error, last_milestone }
    })
}

fn save(data: &Stored) -> Result<(), String> {
    let directory = crate::config::app_data_dir();
    fs::create_dir_all(&directory).map_err(|e| format!("无法创建成长数据目录：{e}"))?;
    let tmp = directory.join(format!(".growth-{}-{}.tmp", std::process::id(), FILE_NONCE.fetch_add(1, Ordering::Relaxed)));
    let bytes = serde_json::to_vec(data).map_err(|e| e.to_string())?;
    let result = fs::write(&tmp, bytes).and_then(|_| fs::rename(&tmp, directory.join("growth.json")));
    if let Err(e) = result {
        let _ = fs::remove_file(&tmp);
        return Err(format!("成长数据保存失败：{e}"));
    }
    Ok(())
}

fn apply_keys(s: &mut Snapshot, count: u64) -> bool {
    if count == 0 { return false; }
    s.total_keys = s.total_keys.saturating_add(count).min(MAX_SAFE);
    s.session_keys = s.session_keys.saturating_add(count).min(MAX_SAFE);
    s.points = s.points.saturating_add(count).min(MAX_SAFE);
    let milestone = s.total_keys / MILESTONE;
    let reached = milestone > s.rewarded_milestones;
    if reached {
        let bonus = (milestone - s.rewarded_milestones).saturating_mul(MILESTONE_BONUS);
        s.points = s.points.saturating_add(bonus).min(MAX_SAFE);
        s.rewarded_milestones = milestone;
    }
    s.revision = s.revision.saturating_add(1);
    reached
}

fn drain(data: &mut Stored) -> bool {
    let count = store().pending.swap(0, Ordering::AcqRel);
    if count == 0 { return false; }
    let milestone = apply_keys(&mut data.snapshot, count);
    store().dirty.store(true, Ordering::Release);
    milestone
}

pub fn is_countable(vk: u32) -> bool {
    matches!(vk, 8 | 9 | 13 | 32 | 46 | 48..=90 | 96..=111 | 186..=226)
}

/// Called only after native privacy/dedup filters. Never locks or performs I/O on the input path.
pub fn record_key(vk: u32) {
    if !is_countable(vk) { return; }
    if let Some(s) = STORE.get() {
        if s.enabled.load(Ordering::Relaxed) { s.pending.fetch_add(1, Ordering::Relaxed); }
    }
}

#[derive(Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Cue { Enter, Erase, Space, Idle3, Idle6, Idle10, Milestone, Feed, Countdown, Overload, Rage }

#[derive(Deserialize)]
#[serde(tag = "action", rename_all = "kebab-case")]
pub enum Action {
    Feed,
    SetCounting { enabled: bool },
    SetHud { visible: bool },
    SetCountdown { deadline: u64, label: String },
    ClearCountdown,
    SetDailyReminder { enabled: bool, minute: u16, label: String, deadline: u64, #[serde(default)] only_if_missing: bool },
    SyncDailyReminder { expected_deadline: u64, deadline: u64 },
    Preview { cue: Cue },
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Request {
    request_id: String,
    #[serde(flatten)]
    action: Action,
}

fn feed(s: &mut Snapshot, now: u64) -> Result<(), String> {
    if s.energy_until > now { return Err("伙伴能量充足，暂时不需要补充。".into()); }
    if s.points < FEED_COST { return Err(format!("需要 {FEED_COST} 成长点，继续打字即可积累。")); }
    s.points -= FEED_COST;
    s.energy_until = now.saturating_add(ENERGY_MS);
    s.feed_count = s.feed_count.saturating_add(1);
    Ok(())
}

fn effect(app: &AppHandle, cue: Cue) {
    let serial = EFFECT_NONCE.fetch_add(1, Ordering::Relaxed) + 1;
    let _ = app.emit("kuro-growth-effect", serde_json::json!({ "cue": cue, "serial": serial }));
}

fn complete_countdown(s: &mut Snapshot, now: u64) -> bool {
    if s.countdown_at == 0 || now < s.countdown_at || s.countdown_fired_at == s.countdown_at { return false; }
    s.countdown_fired_at = s.countdown_at;
    s.revision = s.revision.saturating_add(1);
    true
}

// Mark completion even after a long sleep, but do not replay yesterday's notification.
fn complete_daily(s: &mut Snapshot, now: u64) -> (bool, bool) {
    let Some(daily) = s.daily_reminder.as_mut() else { return (false, false); };
    if !daily.enabled || daily.deadline == 0 || now < daily.deadline || daily.fired_at == daily.deadline {
        return (false, false);
    }
    daily.fired_at = daily.deadline;
    let notify = now - daily.deadline <= 5 * 60 * 1_000;
    s.revision = s.revision.saturating_add(1);
    (true, notify)
}

fn validate_deadline(deadline: u64, now: u64) -> Result<(), String> {
    if deadline <= now || deadline - now > 2 * 24 * 60 * 60 * 1_000 {
        return Err("每日提醒时间无效，请重新保存。".into());
    }
    Ok(())
}

#[tauri::command]
pub fn get_growth_state() -> Result<View, String> {
    let s = store();
    if let Some(e) = &s.load_error { return Err(e.clone()); }
    let data = s.data.lock().map_err(|_| "成长数据暂时不可用")?;
    Ok(View::from(&*data))
}

#[tauri::command]
pub fn growth_command(app: AppHandle, request: Request) -> Result<View, String> {
    let s = store();
    if let Some(e) = &s.load_error { return Err(e.clone()); }
    if request.request_id.len() < 8 || request.request_id.len() > 80 || !request.request_id.is_ascii() {
        return Err("请求标识无效，请重试。".into());
    }
    let mut data = s.data.lock().map_err(|_| "成长数据暂时不可用")?;
    if data.requests.contains(&request.request_id) { return Ok(View::from(&*data)); }
    drain(&mut data);
    let mut next = data.clone();
    let cue = match request.action {
        Action::Feed => { feed(&mut next.snapshot, now_ms())?; Some(Cue::Feed) },
        Action::SetCounting { enabled } => { next.snapshot.counting_enabled = enabled; None },
        Action::SetHud { visible } => { next.snapshot.hud_visible = visible; None },
        Action::SetCountdown { deadline, label } => {
            let now = now_ms();
            if deadline <= now || deadline - now > 366 * 24 * 60 * 60 * 1_000 {
                return Err("请选择未来一年以内的时间。".into());
            }
            let clean = label.trim();
            if clean.is_empty() || clean.chars().count() > 24 || clean.chars().any(char::is_control) {
                return Err("倒计时名称需要 1–24 个字符。".into());
            }
            next.snapshot.countdown_at = deadline;
            next.snapshot.countdown_label = clean.to_string();
            next.snapshot.countdown_fired_at = 0;
            None
        },
        Action::SetDailyReminder { enabled, minute, label, deadline, only_if_missing } => {
            if only_if_missing && next.snapshot.daily_reminder.is_some() { return Ok(View::from(&*data)); }
            if minute >= 24 * 60 { return Err("每日提醒时间无效。".into()); }
            let clean = label.trim();
            if clean.is_empty() || clean.chars().count() > 24 || clean.chars().any(char::is_control) {
                return Err("提醒名称需要 1–24 个字符。".into());
            }
            if enabled { validate_deadline(deadline, now_ms())?; }
            // Older versions used the shared countdown for both work and focus.
            if next.snapshot.daily_reminder.is_none() && next.snapshot.countdown_label != "growth.focusName" {
                next.snapshot.countdown_at = 0;
                next.snapshot.countdown_fired_at = 0;
            }
            next.snapshot.daily_reminder = Some(DailyReminder {
                enabled, minute, label: clean.into(), deadline: if enabled { deadline } else { 0 }, fired_at: 0,
            });
            None
        },
        Action::SyncDailyReminder { expected_deadline, deadline } => {
            validate_deadline(deadline, now_ms())?;
            let Some(daily) = next.snapshot.daily_reminder.as_mut() else { return Ok(View::from(&*data)); };
            // Other windows or a user edit may already have replaced this schedule.
            if !daily.enabled || daily.deadline != expected_deadline || daily.deadline == deadline {
                return Ok(View::from(&*data));
            }
            if daily.deadline > 0 && daily.deadline <= now_ms() && daily.fired_at != daily.deadline {
                return Ok(View::from(&*data)); // Let the worker persist completion before rearming.
            }
            daily.deadline = deadline;
            daily.fired_at = 0;
            None
        },
        Action::ClearCountdown => { next.snapshot.countdown_at = 0; next.snapshot.countdown_fired_at = 0; None },
        Action::Preview { cue } => {
            drop(data); effect(&app, cue); return get_growth_state();
        },
    };
    next.snapshot.revision = next.snapshot.revision.saturating_add(1);
    next.requests.push(request.request_id);
    if next.requests.len() > 64 { next.requests.remove(0); }
    save(&next)?;
    *data = next;
    s.enabled.store(data.snapshot.counting_enabled, Ordering::Release);
    s.dirty.store(false, Ordering::Release);
    let view = View::from(&*data);
    drop(data);
    let _ = app.emit("kuro-growth-state", &view);
    if let Some(cue) = cue { effect(&app, cue); }
    Ok(view)
}

pub fn start(app: AppHandle) {
    let s = store();
    if s.load_error.is_some() || STARTED.swap(true, Ordering::AcqRel) { return; }
    let started = std::thread::Builder::new().name("companion-growth".into()).spawn(move || {
        let mut last_save = std::time::Instant::now();
        let mut last_emitted_revision = 0;
        loop {
            std::thread::sleep(Duration::from_secs(1));
            let Ok(mut data) = s.data.lock() else { continue; };
            drain(&mut data);
            let now = now_ms();
            let mut completed = data.snapshot.clone();
            let countdown = complete_countdown(&mut completed, now);
            let (daily_changed, daily_notify) = complete_daily(&mut completed, now);
            if countdown || daily_changed {
                // Persist the completion marker before emitting, so restarting cannot duplicate it.
                let mut next = data.clone();
                next.snapshot = completed;
                match save(&next) {
                    Ok(()) => { *data = next; s.dirty.store(false, Ordering::Release); },
                    Err(e) => { eprintln!("[growth] {e}"); continue; },
                }
            }
            let milestone = data.snapshot.rewarded_milestones > s.last_milestone.load(Ordering::Acquire);
            if s.dirty.load(Ordering::Acquire) && (milestone || last_save.elapsed() >= Duration::from_secs(3)) {
                match save(&data) {
                    Ok(()) => { s.dirty.store(false, Ordering::Release); last_save = std::time::Instant::now(); },
                    Err(e) => eprintln!("[growth] {e}"),
                }
            }
            let view = View::from(&*data);
            let revision = data.snapshot.revision;
            let notify_milestone = milestone && !s.dirty.load(Ordering::Acquire);
            if notify_milestone {
                s.last_milestone.store(data.snapshot.rewarded_milestones, Ordering::Release);
            }
            drop(data);
            if revision != last_emitted_revision {
                let _ = app.emit("kuro-growth-state", &view);
                last_emitted_revision = revision;
            }
            if notify_milestone { effect(&app, Cue::Milestone); }
            if countdown || daily_notify { effect(&app, Cue::Countdown); }
        }
    });
    if let Err(e) = started {
        STARTED.store(false, Ordering::Release);
        eprintln!("[growth] Could not start background worker: {e}");
    }
}

pub fn flush() {
    if let Some(s) = STORE.get() {
        if s.load_error.is_some() { return; }
        if let Ok(mut data) = s.data.lock() {
            drain(&mut data);
            if s.dirty.load(Ordering::Acquire) {
                if let Err(e) = save(&data) { eprintln!("[growth] Exit save failed: {e}"); }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rage_preview_uses_the_shared_command_contract() {
        let request: Request = serde_json::from_value(serde_json::json!({
            "requestId": "preview-rage", "action": "preview", "cue": "rage"
        })).unwrap();
        assert!(matches!(request.action, Action::Preview { cue: Cue::Rage }));
        assert_eq!(serde_json::to_string(&Cue::Rage).unwrap(), "\"rage\"");
    }

    #[test]
    fn milestones_award_once_and_never_replay_on_zero_input() {
        let mut state = Snapshot::default();
        assert!(!apply_keys(&mut state, 4_999));
        assert!(apply_keys(&mut state, 1));
        assert_eq!(state.points, 5_200);
        assert_eq!(state.rewarded_milestones, 1);
        assert!(!apply_keys(&mut state, 0));
        assert_eq!(state.points, 5_200);
        assert!(apply_keys(&mut state, 10_000));
        assert_eq!(state.rewarded_milestones, 3);
        assert_eq!(state.points, 15_600);
    }

    #[test]
    fn feeding_is_atomic_on_insufficient_points_and_while_energized() {
        let mut state = Snapshot { points: 199, ..Default::default() };
        assert!(feed(&mut state, 1_000).is_err());
        assert_eq!(state.points, 199);
        state.points = 200;
        assert!(feed(&mut state, 1_000).is_ok());
        assert_eq!(state.points, 0);
        assert_eq!(state.energy_until, 1_000 + ENERGY_MS);
        state.points = 200;
        assert!(feed(&mut state, 1_001).is_err());
        assert_eq!(state.points, 200);
        assert!(feed(&mut state, 1_000 + ENERGY_MS).is_ok());
    }

    #[test]
    fn modifiers_and_navigation_do_not_count_as_typed_keys() {
        for vk in [0x10, 0x11, 0x12, 0x5B, 0x5C, 0x70, 0x25, 0x26] { assert!(!is_countable(vk)); }
        for vk in [65, 48, 13, 8, 32, 46, 0xBA, 0x60] { assert!(is_countable(vk)); }
    }

    #[test]
    fn countdown_completion_is_once_even_after_serialization() {
        let mut state = Snapshot { countdown_at: 2_000, ..Default::default() };
        assert!(!complete_countdown(&mut state, 1_999));
        assert!(complete_countdown(&mut state, 2_000));
        let bytes = serde_json::to_vec(&state).unwrap();
        let mut loaded: Snapshot = serde_json::from_slice(&bytes).unwrap();
        assert!(!complete_countdown(&mut loaded, 10_000));
        loaded.countdown_at = 11_000;
        assert!(complete_countdown(&mut loaded, 11_001));
    }

    #[test]
    fn frontend_command_contract_and_request_ids_survive_storage() {
        let request: Request = serde_json::from_value(serde_json::json!({
            "requestId": "safe-request-1", "action": "set-countdown", "deadline": 1234, "label": "休息"
        })).unwrap();
        assert_eq!(request.request_id, "safe-request-1");
        assert!(matches!(request.action, Action::SetCountdown { deadline: 1234, .. }));
        let stored = Stored { requests: vec!["safe-request-1".into()], ..Default::default() };
        let loaded: Stored = serde_json::from_slice(&serde_json::to_vec(&stored).unwrap()).unwrap();
        assert!(loaded.requests.contains(&"safe-request-1".to_string()));
    }
    #[test]
    fn daily_settings_default_on_and_preserve_an_explicit_off_across_storage() {
        let mut stored = Stored::default();
        let daily = stored.snapshot.daily_reminder.as_mut().unwrap();
        assert!(daily.enabled);
        assert_eq!(daily.minute, 18 * 60);
        daily.enabled = false;
        daily.minute = 18 * 60 + 30;
        let restored: Stored = serde_json::from_slice(&serde_json::to_vec(&stored).unwrap()).unwrap();
        let daily = restored.snapshot.daily_reminder.unwrap();
        assert!(!daily.enabled);
        assert_eq!(daily.minute, 1110);
        let legacy: Stored = serde_json::from_str("{\"snapshot\":{\"countdownAt\":1234}}").unwrap();
        assert!(legacy.snapshot.daily_reminder.is_none());
    }

    #[test]
    fn daily_reminder_is_once_and_skips_stale_notifications_after_sleep() {
        let mut s = Snapshot { daily_reminder: Some(DailyReminder { deadline: 10_000, ..Default::default() }), ..Default::default() };
        assert_eq!(complete_daily(&mut s, 9_999), (false, false));
        assert_eq!(complete_daily(&mut s, 10_000), (true, true));
        let mut restored: Snapshot = serde_json::from_slice(&serde_json::to_vec(&s).unwrap()).unwrap();
        assert_eq!(complete_daily(&mut restored, 10_001), (false, false));
        restored.daily_reminder.as_mut().unwrap().deadline = 20_000;
        assert_eq!(complete_daily(&mut restored, 20_000 + 6 * 60_000), (true, false));
    }

    #[test]
    fn focus_projection_does_not_overwrite_the_daily_settings() {
        let stored = Stored { snapshot: Snapshot {
            countdown_at: 100, countdown_label: "growth.focusName".into(),
            daily_reminder: Some(DailyReminder { deadline: 200, minute: 1110, ..Default::default() }), ..Default::default()
        }, ..Default::default() };
        let view = View::from(&stored);
        assert_eq!(view.snapshot.countdown_at, 100);
        assert!(view.focus_pending);
        assert_eq!(view.snapshot.daily_reminder.unwrap().minute, 1110);
    }

}
