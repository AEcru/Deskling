use crate::growth_hud_bounds::ViewportBounds;
use std::sync::Mutex;
use tauri::WebviewWindow;

const MAX_RECTS: usize = 12;
static BOUNDS: Mutex<Vec<ViewportBounds>> = Mutex::new(Vec::new());

#[tauri::command]
pub(crate) fn set_companion_drag_bounds(window: WebviewWindow, rects: Vec<ViewportBounds>) -> Result<(), String> {
    if window.label() != "main" {
        return Err("Only the pet window may register its drag bounds".into());
    }
    if rects.len() > MAX_RECTS || rects.iter().any(|rect| !rect.valid()) {
        return Err("Invalid illustrated companion drag bounds".into());
    }
    *BOUNDS.lock().map_err(|_| "Companion drag bounds unavailable")? = rects;
    Ok(())
}

pub(crate) fn contains_point(x: f64, y: f64) -> bool {
    BOUNDS.lock().is_ok_and(|bounds| bounds.iter().any(|rect| rect.contains(x, y)))
}

#[cfg(target_os = "linux")]
pub(crate) fn logical_rects() -> Vec<(i32, i32, i32, i32)> {
    BOUNDS.lock().map(|bounds| bounds.iter().map(|rect| {
        let (left, top) = (rect.left.floor(), rect.top.floor());
        (left as i32, top as i32, (rect.right.ceil() - left) as i32, (rect.bottom.ceil() - top) as i32)
    }).collect()).unwrap_or_default()
}
