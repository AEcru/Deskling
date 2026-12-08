use super::model::Snapshot;
use tauri::{AppHandle, WebviewWindow, Manager, Emitter};
fn editable(window: &WebviewWindow) -> Result<(), String> {
    if ["main", "menu"].contains(&window.label()) { Ok(()) } else { Err("window-not-allowed".into()) }
}
#[tauri::command]
pub fn get_character_library(window: WebviewWindow) -> Result<Snapshot, String> {
    editable(&window)?;
    super::refresh()
}
#[tauri::command]
pub async fn import_character_package(app: AppHandle, window: WebviewWindow, code: String, expected_revision: u64) -> Result<Snapshot, String> {
    editable(&window)?;
    tauri::async_runtime::spawn_blocking(move || super::install(&app,code,expected_revision)).await.map_err(|_| "library-task-failed")?
}
#[tauri::command]
pub async fn remove_character_package(app: AppHandle, window: WebviewWindow, code: String, expected_revision: u64) -> Result<Snapshot, String> {
    editable(&window)?;
    tauri::async_runtime::spawn_blocking(move || super::remove(&app,code,expected_revision)).await.map_err(|_| "library-task-failed")?
}
#[tauri::command]
pub async fn use_character_package(app: AppHandle, window: WebviewWindow, code: String) -> Result<(), String> {
    editable(&window)?;
    tauri::async_runtime::spawn_blocking(move || {
    let _gate = super::OPERATION.try_lock().map_err(|_| "library-busy")?;
    let state = super::storage::writable_snapshot()?;
    let item = state.items.iter().find(|item| item.manifest.code == code).ok_or("code-not-installed")?;
    if !super::storage::assets_healthy(&super::storage::root(),item) { return Err("repair-required".into()); }
    let selected=super::storage::runtime_id(&item.manifest);
    let settings=app.state::<crate::AppState>();
    let updated={
        let mut current=settings.settings.lock().map_err(|_|"settings-lock")?;
        let mut next=current.clone();next.cat_breed=selected;
        crate::config::try_save_settings(&next).map_err(|_|"write-failed")?;
        *current=next.clone();next
    };
    crate::handover_stage::cancel(&app);
    let _=app.emit("kuro-settings",updated);
    Ok(())
    }).await.map_err(|_| "library-task-failed")?
}
