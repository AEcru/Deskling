use serde::Deserialize;
use std::sync::Mutex;
use tauri::WebviewWindow;

#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ViewportBounds {
    pub left: f64,
    pub top: f64,
    pub right: f64,
    pub bottom: f64,
}

impl ViewportBounds {
    pub(crate) fn valid(self) -> bool {
        [self.left, self.top, self.right, self.bottom].iter().all(|n| n.is_finite())
            && self.left >= 0.0 && self.top >= 0.0
            && self.right <= 1_000_000.0 && self.bottom <= 1_000_000.0
            && self.right > self.left && self.bottom > self.top
            && self.right - self.left <= 512.0 && self.bottom - self.top <= 512.0
    }

    pub(crate) fn contains(self, x: f64, y: f64) -> bool {
        x >= self.left && x <= self.right && y >= self.top && y <= self.bottom
    }
}

type HudBounds = ViewportBounds;

static BOUNDS: Mutex<Option<HudBounds>> = Mutex::new(None);

#[tauri::command]
pub(crate) fn set_growth_hud_bounds(window: WebviewWindow, bounds: Option<HudBounds>) -> Result<(), String> {
    if window.label() != "main" { return Err("Only the pet window may register its HUD".into()); }
    if bounds.is_some_and(|b| !b.valid()) { return Err("Invalid HUD bounds".into()); }
    *BOUNDS.lock().map_err(|_| "HUD bounds lock unavailable")? = bounds;
    Ok(())
}

pub(crate) fn current() -> Option<HudBounds> {
    BOUNDS.lock().ok().and_then(|b| *b)
}

pub(crate) fn contains_point(x: f64, y: f64) -> bool {
    current().is_some_and(|b| b.contains(x, y))
}

#[cfg(test)]
mod tests {
    use super::HudBounds;

    #[test]
    fn validates_small_finite_viewport_rectangles() {
        let valid = HudBounds { left: 250.0, top: 20.0, right: 316.0, bottom: 96.0 };
        assert!(valid.valid());
        assert!(!HudBounds { left: -1.0, ..valid }.valid());
        assert!(!HudBounds { right: f64::NAN, ..valid }.valid());
        assert!(!HudBounds { right: valid.left, ..valid }.valid());
        assert!(!HudBounds { bottom: 900.0, ..valid }.valid());
        assert!(!HudBounds { left: 1e12, right: 1e12 + 66.0, ..valid }.valid());
    }

    #[test]
    fn hud_hit_test_uses_full_viewport_not_pet_stage() {
        let hud = HudBounds { left: 250.0, top: 20.0, right: 316.0, bottom: 96.0 };
        assert!(hud.contains(280.0, 50.0));
        assert!(!hud.contains(249.0, 50.0));
        assert!(!hud.contains(280.0, 97.0));
        assert!(!hud.contains(f64::NAN, 50.0));
    }
}
