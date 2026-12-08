//! Installation-time bounded throughput probes. Never runs during background checks.
use super::{sources, UpdateInfo};
use std::time::Duration;

const SAMPLE_BYTES: u64 = 256 * 1024;
const MIN_SAMPLE_BYTES: u64 = 32 * 1024;
const SELECT_WAIT: Duration = Duration::from_secs(6);
#[derive(Clone, Copy, Debug)]
pub(super) struct Sample {
    pub bytes: u64,
    pub elapsed: Duration,
}
impl Sample {
    fn rate(self) -> u128 {
        self.bytes as u128 * 1_000_000 / self.elapsed.as_micros().max(1)
    }
    fn usable(self) -> bool {
        self.bytes >= MIN_SAMPLE_BYTES && self.bytes <= SAMPLE_BYTES && !self.elapsed.is_zero()
    }
}
pub(super) fn faster(a: Option<Sample>, b: Option<Sample>) -> bool {
    match (a.filter(|s| s.usable()), b.filter(|s| s.usable())) {
        (Some(a), Some(b)) => b.rate() > a.rate(),
        (None, Some(_)) => true,
        _ => false,
    }
}
#[cfg(windows)]
fn probe(info: &UpdateInfo) -> Result<Sample, String> {
    let url = info.download_url.as_deref().ok_or("测速地址缺失")?;
    if !sources::trusted_windows_asset(info.asset_name.as_deref().unwrap_or(""), url) {
        return Err("测速来源无效".into());
    }
    let start = std::time::Instant::now();
    let mut bytes = 0;
    let mut signature = Vec::new();
    super::winhttp_client::get_sample(url, &super::user_agent_value(), SAMPLE_BYTES, |chunk| {
        if start.elapsed() > SELECT_WAIT {
            return Err("测速超时".into());
        }
        for byte in chunk.iter().take(2 - signature.len()) {
            signature.push(*byte);
        }
        bytes += chunk.len() as u64;
        Ok(())
    })?;
    let sample = Sample {
        bytes,
        elapsed: start.elapsed(),
    };
    if signature != b"MZ" || !sample.usable() {
        return Err("测速响应不是可用安装包样本".into());
    }
    Ok(sample)
}

#[cfg(windows)]
pub(super) struct Selection {
    pub primary: UpdateInfo,
    pub fallback: Option<UpdateInfo>,
}
#[cfg(windows)]
pub(super) fn select(info: &UpdateInfo) -> Selection {
    let (tx, rx) = std::sync::mpsc::channel();
    let original = info.clone();
    let first = tx.clone();
    std::thread::spawn(move || {
        let score = probe(&original).ok();
        let _ = first.send((false, original, score));
    });
    let original = info.clone();
    std::thread::spawn(move || {
        if let Ok(mirror) = super::feeds::mirror(&original) {
            let score = probe(&mirror).ok();
            let _ = tx.send((true, mirror, score));
        }
    });
    let deadline = std::time::Instant::now() + SELECT_WAIT;
    let mut primary = None;
    let mut alternate = None;
    for _ in 0..2 {
        let Some(wait) = deadline.checked_duration_since(std::time::Instant::now()) else {
            break;
        };
        match rx.recv_timeout(wait) {
            Ok((true, mirror, score)) if sources::same_payload(info, &mirror) => {
                alternate = Some((mirror, score))
            }
            Ok((false, _, score)) => primary = score,
            Ok(_) => {}
            Err(_) => break,
        }
    }
    if let Some((mirror, score)) = alternate {
        if faster(primary, score) {
            return Selection {
                primary: mirror,
                fallback: Some(info.clone()),
            };
        }
        return Selection {
            primary: info.clone(),
            fallback: Some(mirror),
        };
    }
    Selection {
        primary: info.clone(),
        fallback: None,
    }
}

/// Only abort a sustained slow transfer when a byte-identical fallback is available.
pub(super) fn too_slow(bytes: u64, elapsed: Duration, expected: u64) -> bool {
    elapsed >= Duration::from_secs(15)
        && bytes < expected
        && (bytes as u128) < (16 * 1024u128) * elapsed.as_secs() as u128
}

#[derive(Default)]
pub(super) struct DownloadPace {
    since: Duration,
    bytes: u64,
}
impl DownloadPace {
    pub fn observe(&mut self, bytes: u64, elapsed: Duration, expected: u64) -> bool {
        let window = elapsed.saturating_sub(self.since);
        if window < Duration::from_secs(15) {
            return false;
        }
        let slow = too_slow(
            bytes.saturating_sub(self.bytes),
            window,
            expected.saturating_sub(self.bytes),
        );
        self.since = elapsed;
        self.bytes = bytes;
        slow
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn sample(bytes: u64, ms: u64) -> Sample {
        Sample {
            bytes,
            elapsed: Duration::from_millis(ms),
        }
    }
    #[test]
    fn picks_effective_throughput_including_connect_time() {
        assert!(faster(
            Some(sample(SAMPLE_BYTES, 2400)),
            Some(sample(SAMPLE_BYTES, 400))
        ));
        assert!(!faster(
            Some(sample(SAMPLE_BYTES, 300)),
            Some(sample(SAMPLE_BYTES, 600))
        ));
        assert!(!faster(None, None));
        assert!(faster(None, Some(sample(SAMPLE_BYTES, 500))));
        assert!(!faster(
            Some(sample(SAMPLE_BYTES, 400)),
            Some(sample(100, 1))
        ));
        assert!(!faster(None, Some(sample(SAMPLE_BYTES + 1, 100))));
        assert!(!faster(
            Some(sample(SAMPLE_BYTES, 400)),
            Some(sample(SAMPLE_BYTES, 400))
        ));
    }
    #[test]
    fn slow_guard_has_grace_and_does_not_abort_complete_files() {
        assert!(!too_slow(1, Duration::from_secs(14), 1_000_000));
        assert!(too_slow(16 * 1024, Duration::from_secs(15), 1_000_000));
        assert!(!too_slow(256 * 1024, Duration::from_secs(15), 1_000_000));
        assert!(!too_slow(100, Duration::from_secs(100), 100));
        let mut pace = DownloadPace::default();
        assert!(!pace.observe(1_000_000, Duration::from_secs(15), 5_000_000));
        assert!(pace.observe(1_001_000, Duration::from_secs(30), 5_000_000));
    }
    #[cfg(windows)]
    #[test]
    #[ignore = "Explicit bounded public network probe; never installs software"]
    fn live_compare_public_routes() {
        let info = super::super::feeds::check_both().unwrap();
        let selected = select(&info);
        assert!(sources::same_payload(&info, &selected.primary));
        println!(
            "Selected public host: {:?}",
            sources::Source::for_download(selected.primary.download_url.as_deref().unwrap())
        );
        let result = probe(&selected.primary).unwrap();
        assert!(result.bytes <= SAMPLE_BYTES);
        println!(
            "Probe: {} bytes / {} ms",
            result.bytes,
            result.elapsed.as_millis()
        );
    }
}
