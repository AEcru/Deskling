//! Restore the main pet's alpha surface after Windows loses its DWM region.
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};
use windows_sys::Win32::{
    Foundation::HWND,
    Graphics::{
        Dwm::{DwmEnableBlurBehindWindow, DWM_BB_BLURREGION, DWM_BB_ENABLE, DWM_BLURBEHIND},
        Gdi::{CreateRectRgn, DeleteObject},
    },
};

static PENDING: AtomicBool = AtomicBool::new(true);
// Some compositor resets have no matching broadcast. Reuse the awake hit-test
// loop so the fallback adds no timers or wakeups while the display sleeps.
const CHECK_INTERVAL: Duration = Duration::from_secs(15);
const MIN_INTERVAL: Duration = Duration::from_millis(500);

pub(crate) fn request() {
    PENDING.store(true, Ordering::Release);
}

#[derive(Default)]
pub(crate) struct Recovery {
    last: Option<Instant>,
}

impl Recovery {
    pub(crate) fn tick(&mut self, hwnd: HWND) {
        let elapsed = self.last.map_or(Duration::MAX, |t| t.elapsed());
        if elapsed < MIN_INTERVAL {
            return;
        }
        if !PENDING.swap(false, Ordering::AcqRel) && elapsed < CHECK_INTERVAL {
            return;
        }
        self.last = Some(Instant::now());
        // Match tao's transparent HWND initialization. DWM copies the region
        // during this call. Never change click-through, opacity or z-order.
        unsafe {
            let region = CreateRectRgn(0, 0, -1, -1);
            if region.is_null() {
                return;
            }
            let params = DWM_BLURBEHIND {
                dwFlags: DWM_BB_ENABLE | DWM_BB_BLURREGION,
                fEnable: 1,
                hRgnBlur: region,
                fTransitionOnMaximized: 0,
            };
            let hr = DwmEnableBlurBehindWindow(hwnd, &params);
            DeleteObject(region);
            if hr < 0 {
                eprintln!("[Deskling] DWM transparency restore failed ({hr:#x})");
            }
        }
    }
}
