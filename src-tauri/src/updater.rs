use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::{Mutex, OnceLock};
use tauri::{AppHandle, Emitter};

mod feeds;
#[cfg(any(windows, test))]
mod routes;
mod sources;
use sources::{select_asset, trusted_windows_asset};
#[cfg(test)]
use sources::{GhAsset, GhRelease};
mod sha256;
#[cfg(any(windows, test))]
use sha256::Sha256;
#[cfg(windows)]
mod winhttp_client;

// Windows installers use Deskling's own GitHub and Gitee feeds.
const AUTOMATIC_UPDATES: bool = cfg!(windows);
pub const DESKLING_RELEASES_PAGE: &str = "https://github.com/AEcru/Deskling/releases";
#[cfg(test)]
const REPO_API_LATEST: &str = "https://api.github.com/repos/AEcru/Deskling/releases/latest";

const BG_UPDATE_INITIAL_DELAY_SECS: u64 = 8;
const BG_UPDATE_BASE_INTERVAL_SECS: u64 = 30 * 60;
const BG_UPDATE_JITTER_SECS: u64 = 3 * 60;
const BG_UPDATE_SLEEP_STEP_SECS: u64 = 60;

pub const CURRENT_VERSION: &str = env!("CARGO_PKG_VERSION");

static LATEST_UPDATE_CACHE: OnceLock<Mutex<Option<UpdateInfo>>> = OnceLock::new();

// Preserve the startup entry point without tracking first-run activation.
pub fn init_first_run_flag(_is_fresh_install: bool) {}

fn user_agent_value() -> String {
    format!("Deskling/{} ({})", CURRENT_VERSION, std::env::consts::OS)
}

pub fn get_cached_update_info() -> Option<UpdateInfo> {
    LATEST_UPDATE_CACHE
        .get_or_init(|| Mutex::new(None))
        .lock()
        .ok()
        .and_then(|guard| guard.clone())
}

fn store_cached_update_info(info: &UpdateInfo) {
    if let Ok(mut guard) = LATEST_UPDATE_CACHE.get_or_init(|| Mutex::new(None)).lock() {
        *guard = Some(info.clone());
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    pub current_version: String,
    pub latest_version: String,
    pub has_update: bool,
    pub release_url: String,
    pub asset_name: Option<String>,
    pub download_url: Option<String>,
    pub asset_sha256: Option<String>,
    pub asset_size: Option<u64>,
    pub install_kind: String,
    pub notes_summary: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateProgressEvent {
    pub stage: String,
    pub message: String,
    pub info: Option<UpdateInfo>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub downloaded_bytes: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub total_bytes: Option<u64>,
}

pub fn parse_semver(raw: &str) -> (u64, u64, u64) {
    let clean = raw.trim().trim_start_matches(['v', 'V']);
    let main = clean.split('-').next().unwrap_or(clean);
    let mut parts = main.split('.');
    let major = parts
        .next()
        .and_then(|s| s.parse::<u64>().ok())
        .unwrap_or(0);
    let minor = parts
        .next()
        .and_then(|s| s.parse::<u64>().ok())
        .unwrap_or(0);
    let patch = parts
        .next()
        .and_then(|s| s.parse::<u64>().ok())
        .unwrap_or(0);
    (major, minor, patch)
}

pub fn is_newer_version(latest: &str, current: &str) -> bool {
    parse_semver(latest) > parse_semver(current)
}

fn extract_sha256(digest: &Option<String>) -> Option<String> {
    let raw = digest.as_deref()?.trim();
    let hex = raw
        .strip_prefix("sha256:")
        .unwrap_or(raw)
        .trim()
        .to_ascii_lowercase();
    if hex.len() == 64 && hex.chars().all(|c| c.is_ascii_hexdigit()) {
        Some(hex)
    } else {
        None
    }
}

fn detect_install_kind() -> &'static str {
    #[cfg(all(windows, feature = "win7", target_arch = "x86"))]
    {
        return "windows-win7-x86";
    }
    #[cfg(all(windows, feature = "win7", not(target_arch = "x86")))]
    {
        return "windows-win7";
    }
    #[cfg(all(windows, not(feature = "win7")))]
    {
        if let Ok(exe) = std::env::current_exe() {
            if let Some(dir) = exe.parent() {
                if dir.join("uninstall.exe").exists() {
                    return "windows-nsis";
                }
            }
        }
        return "windows-portable";
    }
    #[cfg(target_os = "macos")]
    {
        return "macos-app";
    }
    #[cfg(target_os = "linux")]
    {
        if cfg!(target_arch = "loongarch64") {
            return "linux-loongarch64-deb";
        }
        if cfg!(feature = "kylin-v10") {
            if cfg!(target_arch = "aarch64") {
                return "linux-kylin-v10-deb-arm64";
            }
            return "linux-kylin-v10-deb-amd64";
        }
        if cfg!(target_arch = "aarch64") {
            return "linux-deb-arm64";
        }
        return "linux-deb-amd64";
    }
    #[cfg(all(not(windows), not(target_os = "macos"), not(target_os = "linux")))]
    {
        return "manual";
    }
}

fn summarize_notes(body: Option<&str>) -> String {
    let Some(raw) = body else {
        return String::new();
    };
    raw.lines()
        .map(|l| l.trim())
        .filter(|l| !l.is_empty() && !l.starts_with('#'))
        .take(3)
        .collect::<Vec<_>>()
        .join(" ")
        .chars()
        .take(180)
        .collect()
}

#[cfg(any(windows, test))]
fn parse_http_url(url: &str) -> Result<(bool, String, u16, String), String> {
    let (is_https, rest) = if let Some(r) = url.strip_prefix("https://") {
        (true, r)
    } else if let Some(r) = url.strip_prefix("http://") {
        (false, r)
    } else {
        return Err(format!("不支持的更新地址协议: {}", url));
    };

    let (authority, path_and_query) = match rest.find('/') {
        Some(idx) => (&rest[..idx], &rest[idx..]),
        None => (rest, "/"),
    };
    if authority.is_empty() {
        return Err("更新地址缺少主机名".to_string());
    }

    let default_port = if is_https { 443 } else { 80 };
    let (host, port) = if let Some(colon) = authority.rfind(':') {
        let port_str = &authority[colon + 1..];
        if let Ok(p) = port_str.parse::<u16>() {
            (&authority[..colon], p)
        } else {
            (authority, default_port)
        }
    } else {
        (authority, default_port)
    };

    Ok((is_https, host.to_string(), port, path_and_query.to_string()))
}

#[cfg(windows)]
fn fetch_json_from_url(url: &str, accept: Option<&str>, timeout_ms: i32) -> Result<String, String> {
    let ua = user_agent_value();
    let mut body = Vec::with_capacity(8192);
    winhttp_client::get_stream(url, &ua, accept, timeout_ms, |chunk| {
        if body.len() + chunk.len() > 2 * 1024 * 1024 {
            return Err("更新接口响应过大".to_string());
        }
        body.extend_from_slice(chunk);
        Ok(())
    })?;

    let text = String::from_utf8_lossy(&body).trim().to_string();
    if text.is_empty() {
        return Err("更新接口返回空响应".to_string());
    }
    Ok(text)
}

#[cfg(not(windows))]
fn fetch_json_from_url(
    url: &str,
    accept: &str,
    connect_secs: &str,
    max_secs: &str,
    first_run_hdr: bool,
) -> Result<String, String> {
    use std::process::Command;

    let curl_bin = if cfg!(target_os = "macos") {
        "/usr/bin/curl"
    } else {
        "curl"
    };
    let ua_hdr = format!("User-Agent: {}", user_agent_value());
    let mut cmd = Command::new(curl_bin);
    cmd.args([
        "-fsSL",
        "--connect-timeout",
        connect_secs,
        "--max-time",
        max_secs,
        "-H",
        &ua_hdr,
        "-H",
        accept,
        "-H",
        "Cache-Control: no-cache",
    ]);
    if first_run_hdr {
        cmd.args(["-H", "X-KuroCat-First-Run: 1"]);
    }
    let output = cmd
        .arg(url)
        .output()
        .map_err(|e| format!("无法调用 curl 检查更新: {}", e))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(if stderr.is_empty() {
            "连接更新服务器失败，请检查网络或代理".to_string()
        } else {
            format!("检查更新失败: {}", stderr)
        });
    }

    let text = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if text.is_empty() {
        return Err("更新接口返回空响应".to_string());
    }
    Ok(text)
}

pub fn check_latest_update() -> Result<UpdateInfo, String> {
    if !AUTOMATIC_UPDATES {
        return Ok(UpdateInfo {
            current_version: CURRENT_VERSION.into(),
            latest_version: CURRENT_VERSION.into(),
            has_update: false,
            release_url: DESKLING_RELEASES_PAGE.into(),
            asset_name: None,
            download_url: None,
            asset_sha256: None,
            asset_size: None,
            install_kind: "manual".into(),
            notes_summary: String::new(),
        });
    }
    let info = feeds::check_both()?;
    store_cached_update_info(&info);
    Ok(info)
}

fn emit_progress(
    app: &AppHandle,
    stage: &str,
    message: impl Into<String>,
    info: Option<UpdateInfo>,
) {
    let _ = app.emit(
        "kuro-update-status",
        UpdateProgressEvent {
            stage: stage.to_string(),
            message: message.into(),
            info,
            downloaded_bytes: None,
            total_bytes: None,
        },
    );
}

pub(crate) fn report_install_error(app: &AppHandle, message: &str) {
    emit_progress(app, "error", message, None);
}

/// Bounded data-only downloads for the curated character catalog. No credentials are sent.
pub(crate) fn library_download(url: &str, limit: usize, mut progress: impl FnMut(usize)) -> Result<Vec<u8>, String> {
    let mut bytes = Vec::new();
    let started=std::time::Instant::now();
    #[cfg(windows)]
    winhttp_client::get_stream(url, "Deskling-Character-Library/1", None, 10_000, |chunk| {
        if started.elapsed().as_secs()>=45 { return Err("download-timeout".into()); }
        if bytes.len().saturating_add(chunk.len()) > limit { return Err("download-limit".into()); }
        bytes.extend_from_slice(chunk);
        progress(bytes.len());
        Ok(())
    })?;
    #[cfg(not(windows))]
    {
        use std::io::Read;
        use std::process::{Command, Stdio};
        let mut child = Command::new("curl").args(["--fail", "--silent", "--show-error", "--location", "--proto", "=https", "--proto-redir", "=https", "--connect-timeout", "10", "--max-time", "45", url])
            .stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::null()).spawn().map_err(|_| "network-unavailable")?;
        let mut stdout = child.stdout.take().ok_or("network-unavailable")?;
        let result = (|| {
            let mut buf = [0u8; 32 * 1024];
            loop {
                let n = stdout.read(&mut buf).map_err(|_| "download-failed")?;
                if n == 0 { break; }
                if bytes.len().saturating_add(n) > limit { return Err("download-limit"); }
                bytes.extend_from_slice(&buf[..n]);progress(bytes.len());
            }
            Ok(())
        })();
        if result.is_err() { let _ = child.kill(); }
        let status = child.wait().map_err(|_| "download-failed")?;
        result.map_err(str::to_string)?;
        if !status.success() { return Err("download-failed".into()); }
    }
    Ok(bytes)
}

pub(crate) fn library_sha256(bytes: &[u8]) -> String {
    let mut hash = sha256::Sha256::new();hash.update(bytes);hash.finish_hex()
}

pub fn request_update_check(app: AppHandle) {
    std::thread::spawn(move || match check_latest_update() {
        Ok(info) => {
            let stage = if info.has_update {
                "available"
            } else {
                "up_to_date"
            };
            let message = format!("v{}", info.latest_version);
            emit_progress(&app, stage, message, Some(info));
        }
        Err(error) => emit_progress(&app, "error", error, None),
    });
}

pub fn open_url_in_browser(url: &str) {
    #[cfg(windows)]
    {
        use std::ptr::{null, null_mut};
        use windows_sys::Win32::UI::Shell::ShellExecuteW;
        use windows_sys::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

        let op: Vec<u16> = "open\0".encode_utf16().collect();
        let target: Vec<u16> = url.encode_utf16().chain(std::iter::once(0)).collect();
        unsafe {
            ShellExecuteW(
                null_mut(),
                op.as_ptr(),
                target.as_ptr(),
                null(),
                null(),
                SW_SHOWNORMAL,
            );
        }
    }
    #[cfg(target_os = "macos")]
    {
        let _ = std::process::Command::new("/usr/bin/open").arg(url).spawn();
    }
    #[cfg(target_os = "linux")]
    {
        let _ = std::process::Command::new("xdg-open").arg(url).spawn();
    }
}

#[cfg(windows)]
fn download_and_verify_windows(
    url: &str,
    dest: &PathBuf,
    expected_sha256: Option<&str>,
    expected_size: u64,
    allow_slow_switch: bool,
    mut on_progress: impl FnMut(u64, u64),
) -> Result<(), String> {
    use std::io::Write;

    let part_path = dest.with_extension("part");
    let _ = std::fs::remove_file(&part_path);
    let mut file =
        std::fs::File::create(&part_path).map_err(|e| format!("无法创建下载临时文件: {}", e))?;

    let ua = format!("Deskling/{}", CURRENT_VERSION);
    let mut hasher = Sha256::new();
    let mut total_bytes: u64 = 0;
    let started = std::time::Instant::now();
    let mut pace = routes::DownloadPace::default();
    let mut last_report = std::time::Duration::ZERO;
    on_progress(0, expected_size);

    let download_res = winhttp_client::get_stream(url, &ua, None, 10_000, |chunk| {
        if total_bytes.saturating_add(chunk.len() as u64) > expected_size {
            return Err("更新包超过公布大小".into());
        }
        file.write_all(chunk)
            .map_err(|e| format!("写入安装包失败: {}", e))?;
        hasher.update(chunk);
        total_bytes += chunk.len() as u64;
        let elapsed = started.elapsed();
        if total_bytes == expected_size || elapsed.saturating_sub(last_report).as_millis() >= 250 {
            on_progress(total_bytes, expected_size);
            last_report = elapsed;
        }
        if allow_slow_switch && pace.observe(total_bytes, started.elapsed(), expected_size) {
            return Err("当前线路持续低速，切换备用线路".into());
        }
        Ok(())
    });

    drop(file);
    if let Err(err) = download_res {
        let _ = std::fs::remove_file(&part_path);
        return Err(err);
    }

    if total_bytes < 500_000 || total_bytes != expected_size {
        let _ = std::fs::remove_file(&part_path);
        return Err("下载文件不完整".to_string());
    }

    if let Some(expected) = expected_sha256 {
        let expected_clean = expected.trim().to_ascii_lowercase();
        if !expected_clean.is_empty() {
            let actual = hasher.finish_hex();
            if actual != expected_clean {
                let _ = std::fs::remove_file(&part_path);
                return Err(format!("SHA-256 校验失败: {}", actual));
            }
        }
    }

    let _ = std::fs::remove_file(dest);
    std::fs::rename(&part_path, dest).map_err(|e| {
        let _ = std::fs::remove_file(&part_path);
        format!("保存安装包失败: {}", e)
    })?;
    Ok(())
}

/// Launches a Windows installer or newly-replaced binary detached from our kill-on-close
/// Job Object (`CREATE_BREAKAWAY_FROM_JOB`) so it survives when the current KuroCat exits.
/// Falls back to a normal spawn if an outer parent Job Object forbids breakaway.
#[cfg(windows)]
fn spawn_detached_windows<S: AsRef<std::ffi::OsStr>>(
    program: &std::path::Path,
    args: &[S],
) -> std::io::Result<std::process::Child> {
    use std::os::windows::process::CommandExt;
    use std::process::Command;

    const CREATE_BREAKAWAY_FROM_JOB: u32 = 0x0100_0000;

    if crate::win_has_kill_on_close_job() {
        let mut detached = Command::new(program);
        detached
            .args(args)
            .creation_flags(CREATE_BREAKAWAY_FROM_JOB);
        match detached.spawn() {
            Ok(child) => return Ok(child),
            Err(e) if e.kind() == std::io::ErrorKind::PermissionDenied => {}
            Err(e) => return Err(e),
        }
    }
    let mut normal = Command::new(program);
    normal.args(args);
    normal.spawn()
}

#[cfg(windows)]
fn install_windows_update(app: &AppHandle, info: &UpdateInfo) -> Result<(), String> {
    if info.install_kind == "windows-win7"
        || info.install_kind == "windows-win7-x86"
        || info
            .asset_name
            .as_deref()
            .map(|n| n.to_ascii_lowercase().ends_with(".zip"))
            .unwrap_or(false)
    {
        let target_url = info.download_url.as_deref().unwrap_or(&info.release_url);
        open_url_in_browser(target_url);
        emit_progress(
            app,
            "up_to_date",
            format!(
                "已在浏览器打开 v{} Win7 兼容整合包下载页",
                info.latest_version
            ),
            Some(info.clone()),
        );
        return Ok(());
    }

    let url = info
        .download_url
        .as_deref()
        .ok_or_else(|| "未找到匹配的 Windows 更新包".to_string())?;
    let asset_name = info.asset_name.as_deref().unwrap_or("Deskling-update.exe");

    emit_progress(
        app,
        "selecting",
        "正在识别最佳下载线路…",
        Some(info.clone()),
    );

    let temp_dir = std::env::temp_dir().join("deskling-updates");
    let _ = std::fs::create_dir_all(&temp_dir);
    let safe_name = asset_name.replace(['\\', '/', ':', '*', '?', '"', '<', '>', '|'], "_");
    let target_file = temp_dir.join(safe_name);

    let checksum = info
        .asset_sha256
        .as_deref()
        .ok_or("发布包缺少 SHA-256，请前往发布页下载。")?;
    if !trusted_windows_asset(asset_name, url) {
        return Err("更新包来源无效。".into());
    }
    let expected_size = info.asset_size.ok_or("发布包缺少大小信息。")?;
    let route = routes::select(info);
    let fallback = route.fallback.clone();
    feeds::verified_download(
        &route.primary,
        |candidate| {
            let candidate_url = candidate
                .download_url
                .as_deref()
                .ok_or("更新源缺少安装包")?;
            if !trusted_windows_asset(asset_name, candidate_url) {
                return Err("更新包来源无效。".into());
            }
            let is_first = candidate.download_url == route.primary.download_url;
            download_and_verify_windows(
                candidate_url,
                &target_file,
                Some(checksum),
                expected_size,
                is_first && fallback.is_some(),
                |downloaded, total| {
                    let verifying = downloaded == total;
                    let _ = app.emit("kuro-update-status", UpdateProgressEvent {
                        stage: if verifying { "verifying" } else { "downloading" }.into(),
                        message: if verifying { "正在校验更新包…" } else { "正在下载更新包…" }.into(),
                        info: Some(info.clone()),
                        downloaded_bytes: Some(downloaded),
                        total_bytes: Some(total),
                    });
                },
            )
        },
        |original| {
            emit_progress(
                app,
                "selecting",
                "正在重新识别最佳下载线路…",
                Some(info.clone()),
            );
            if let Some(fallback) = &fallback {
                Ok(fallback.clone())
            } else {
                feeds::mirror(original)
            }
        },
    )?;
    if info.asset_size.is_none_or(|size| {
        std::fs::metadata(&target_file)
            .map(|m| m.len() != size)
            .unwrap_or(true)
    }) {
        let _ = std::fs::remove_file(&target_file);
        return Err("更新包大小校验失败。".into());
    }

    emit_progress(
        app,
        "installing",
        format!("校验通过，正在安装 v{} 并重启...", info.latest_version),
        Some(info.clone()),
    );

    let is_setup_installer = asset_name.to_ascii_lowercase().ends_with("-setup.exe");

    if is_setup_installer {
        // Launch Tauri NSIS installer in passive auto-relaunch update mode (/P /R /UPDATE),
        // breaking away from our kill-on-close Job Object so it survives `app.exit(0)`.
        spawn_detached_windows(&target_file, &["/P", "/R", "/UPDATE"])
            .map_err(|e| format!("启动安装程序失败: {}", e))?;
    } else {
        // Zero-PowerShell portable atomic swap: Windows allows renaming a running .exe in place,
        // so we move the running binary aside, copy the verified new binary into place, and launch
        // the new process with --wait-pid + --cleanup-old-exe to remove the old binary once we exit.
        let current_exe = std::env::current_exe().map_err(|e| e.to_string())?;
        let pid = std::process::id();
        let old_exe = current_exe.with_extension("exe.old");
        let _ = std::fs::remove_file(&old_exe);

        std::fs::rename(&current_exe, &old_exe)
            .map_err(|e| format!("备份旧版本程序失败: {}", e))?;

        if let Err(e) = std::fs::copy(&target_file, &current_exe) {
            let _ = std::fs::rename(&old_exe, &current_exe);
            return Err(format!("替换新版本程序失败: {}", e));
        }
        let _ = std::fs::remove_file(&target_file);

        let pid_str = pid.to_string();
        let old_exe_str = old_exe.to_string_lossy().into_owned();
        if let Err(e) = spawn_detached_windows(
            &current_exe,
            &[
                "--wait-pid",
                pid_str.as_str(),
                "--cleanup-old-exe",
                old_exe_str.as_str(),
            ],
        ) {
            let _ = std::fs::remove_file(&current_exe);
            let _ = std::fs::rename(&old_exe, &current_exe);
            return Err(format!("启动新版本程序失败: {}", e));
        }
    }

    // Immediately pause hooks, close overlays & release the single-instance lock so the
    // NSIS installer or restarted portable binary never hits a file/mutex race (#73, #74).
    crate::input_hook::set_hooks_paused(true);
    crate::shutdown_pet_windows();

    let app_clone = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_millis(80));
        app_clone.exit(0);
    });

    Ok(())
}

#[cfg(target_os = "macos")]
fn find_current_macos_app_bundle() -> Option<PathBuf> {
    let exe = std::env::current_exe().ok()?;
    for ancestor in exe.ancestors() {
        if ancestor.extension().and_then(|s| s.to_str()) == Some("app") {
            return Some(ancestor.to_path_buf());
        }
    }
    None
}

#[cfg(target_os = "macos")]
fn install_macos_update(app: &AppHandle, info: &UpdateInfo) -> Result<(), String> {
    use std::process::Command;

    let url = info
        .download_url
        .as_deref()
        .ok_or_else(|| "未找到匹配的 macOS 更新包".to_string())?;
    let asset_name = info
        .asset_name
        .as_deref()
        .unwrap_or("KuroCat-macos-universal.app.tar.gz");

    if !asset_name.to_ascii_lowercase().ends_with(".tar.gz") {
        open_url_in_browser(url);
        return Ok(());
    }

    let app_bundle = find_current_macos_app_bundle()
        .unwrap_or_else(|| PathBuf::from("/Applications/KuroCat.app"));

    emit_progress(
        app,
        "downloading",
        format!("正在下载 macOS v{}...", info.latest_version),
        Some(info.clone()),
    );

    let temp_dir = std::env::temp_dir().join(format!("kurocat-update-{}", info.latest_version));
    let _ = std::fs::remove_dir_all(&temp_dir);
    std::fs::create_dir_all(&temp_dir).map_err(|e| e.to_string())?;
    let archive_path = temp_dir.join("KuroCat-update.app.tar.gz");

    let dl = Command::new("/usr/bin/curl")
        .args([
            "-fsSL",
            "--connect-timeout",
            "15",
            "--max-time",
            "240",
            "-H",
            &format!("User-Agent: KuroCat/{}", CURRENT_VERSION),
            "-o",
            archive_path
                .to_str()
                .unwrap_or("/tmp/KuroCat-update.app.tar.gz"),
            url,
        ])
        .output()
        .map_err(|e| format!("下载失败: {}", e))?;

    if !dl.status.success() {
        return Err("下载 macOS 更新包失败".to_string());
    }

    // Verify SHA-256 if GitHub Release provided a digest
    if let Some(expected_sha) = info.asset_sha256.as_deref() {
        emit_progress(
            app,
            "verifying",
            "正在校验安装包完整性...",
            Some(info.clone()),
        );
        let shasum = Command::new("/usr/bin/shasum")
            .args(["-a", "256", archive_path.to_str().unwrap_or("")])
            .output()
            .map_err(|e| format!("校验失败: {}", e))?;
        let out_str = String::from_utf8_lossy(&shasum.stdout);
        let actual = out_str
            .split_whitespace()
            .next()
            .unwrap_or("")
            .to_ascii_lowercase();
        if actual != expected_sha.to_ascii_lowercase() {
            return Err("安装包 SHA-256 校验未通过".to_string());
        }
    }

    let extract_dir = temp_dir.join("extracted");
    std::fs::create_dir_all(&extract_dir).map_err(|e| e.to_string())?;
    let untar = Command::new("/usr/bin/tar")
        .args([
            "-xzf",
            archive_path.to_str().unwrap_or(""),
            "-C",
            extract_dir.to_str().unwrap_or(""),
        ])
        .output()
        .map_err(|e| format!("解压失败: {}", e))?;
    if !untar.status.success() {
        return Err("解压更新包失败".to_string());
    }

    // Find extracted .app (KuroCat.app or KuroCatPet.app)
    let new_app = std::fs::read_dir(&extract_dir)
        .ok()
        .and_then(|mut it| {
            it.find_map(|entry| {
                let p = entry.ok()?.path();
                if p.extension().and_then(|s| s.to_str()) == Some("app") {
                    Some(p)
                } else {
                    None
                }
            })
        })
        .ok_or_else(|| "更新包内未找到 .app 程序".to_string())?;

    // Clear quarantine flag so macOS Gatekeeper won't block the freshly updated open-source app
    let _ = Command::new("/usr/bin/xattr")
        .args([
            "-dr",
            "com.apple.quarantine",
            new_app.to_str().unwrap_or(""),
        ])
        .status();

    emit_progress(
        app,
        "installing",
        format!("正在安装 v{} 并重启...", info.latest_version),
        Some(info.clone()),
    );

    let pid = std::process::id();
    let dst_str = app_bundle.to_string_lossy().replace('\'', "'\\''");
    let src_str = new_app.to_string_lossy().replace('\'', "'\\''");
    let tmp_str = temp_dir.to_string_lossy().replace('\'', "'\\''");
    let swap_sh = format!(
        "for i in $(seq 1 40); do kill -0 {pid} 2>/dev/null || break; sleep 0.2; done; \
         sleep 0.25; \
         rm -rf '{dst}.bak'; \
         if [ -d '{dst}' ]; then mv '{dst}' '{dst}.bak'; fi; \
         if mv '{src}' '{dst}'; then \
           rm -rf '{dst}.bak' '{tmp}'; \
           /usr/bin/xattr -dr com.apple.quarantine '{dst}' 2>/dev/null || true; \
           REQ=$(/usr/bin/codesign -d -r- '{dst}' 2>&1 || true); \
           if printf '%s' \"$REQ\" | /usr/bin/grep -q 'cdhash' && ! printf '%s' \"$REQ\" | /usr/bin/grep -q 'anchor apple'; then \
             /usr/bin/tccutil reset Accessibility com.kurocat.pet >/dev/null 2>&1 || true; \
             /usr/bin/tccutil reset ListenEvent com.kurocat.pet >/dev/null 2>&1 || true; \
             sleep 0.2; \
           fi; \
           /usr/bin/open -n '{dst}' --args --wait-pid {pid}; \
         else \
           if [ -d '{dst}.bak' ]; then mv '{dst}.bak' '{dst}'; fi; \
           /usr/bin/open '{url}'; \
         fi",
        pid = pid,
        dst = dst_str,
        src = src_str,
        tmp = tmp_str,
        url = info.release_url.replace('\'', "'\\''"),
    );

    Command::new("/bin/sh")
        .args(["-c", &swap_sh])
        .spawn()
        .map_err(|e| format!("启动更新脚本失败: {}", e))?;

    // Immediately pause hooks, close overlays & release the single-instance lock so the
    // NSIS installer or restarted portable binary never hits a file/mutex race (#73, #74).
    crate::input_hook::set_hooks_paused(true);
    crate::shutdown_pet_windows();

    let app_clone = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_millis(80));
        app_clone.exit(0);
    });

    Ok(())
}

pub fn perform_update_install(app: &AppHandle, requested: UpdateInfo) -> Result<(), String> {
    static INSTALL_LOCK: Mutex<()> = Mutex::new(());
    let _lock = INSTALL_LOCK
        .try_lock()
        .map_err(|_| "更新正在进行，请稍候。")?;
    // Only the lock owner may finish the shared progress state with an error.
    let result = (|| {
    let info = check_latest_update()?;
    if requested.latest_version != info.latest_version {
        return Err("版本信息已更新，请重新检查。".into());
    }
    if !AUTOMATIC_UPDATES {
        return Err("Automatic update installation is disabled in Deskling.".into());
    }
    if !info.has_update {
        emit_progress(
            app,
            "up_to_date",
            format!("已是最新版本 v{}", info.current_version),
            Some(info),
        );
        return Ok(());
    }

    #[cfg(windows)]
    {
        return install_windows_update(app, &info);
    }

    #[cfg(target_os = "macos")]
    {
        return install_macos_update(app, &info);
    }

    #[cfg(all(not(windows), not(target_os = "macos")))]
    {
        let target_url = info.download_url.as_deref().unwrap_or(&info.release_url);
        open_url_in_browser(target_url);
        emit_progress(
            app,
            "up_to_date",
            format!("已在浏览器打开 v{} 安装包下载页", info.latest_version),
            Some(info),
        );
        Ok(())
    }
    })();
    if let Err(error) = &result {
        report_install_error(app, error);
    }
    result
}

fn next_background_check_interval_secs(rng: &mut u64) -> u64 {
    *rng = rng
        .wrapping_mul(6364136223846793005)
        .wrapping_add(1442695040888963407);
    let min_secs = BG_UPDATE_BASE_INTERVAL_SECS.saturating_sub(BG_UPDATE_JITTER_SECS);
    let span = BG_UPDATE_JITTER_SECS.saturating_mul(2).saturating_add(1);
    min_secs + ((*rng >> 16) % span)
}

fn should_notify_background_update(
    last_notified_ver: &mut Option<String>,
    latest_ver: &str,
) -> bool {
    if last_notified_ver.as_deref() == Some(latest_ver) {
        return false;
    }
    *last_notified_ver = Some(latest_ver.to_string());
    true
}

/// Sleeps for `target_secs` in short slices while checking wall-clock elapsed time so waking
/// a laptop after overnight sleep triggers a fresh update check within <= 60s instead of
/// waiting out the entire pre-sleep remainder.
fn sleep_interval_with_wake_detect(target_secs: u64) {
    let start_wall = std::time::SystemTime::now();
    let mut slept_secs: u64 = 0;
    while slept_secs < target_secs {
        let step = (target_secs - slept_secs)
            .min(BG_UPDATE_SLEEP_STEP_SECS)
            .max(1);
        std::thread::sleep(std::time::Duration::from_secs(step));
        slept_secs = slept_secs.saturating_add(step);
        if let Ok(wall_elapsed) = std::time::SystemTime::now().duration_since(start_wall) {
            if wall_elapsed.as_secs() >= target_secs {
                break;
            }
        }
    }
}

pub fn start_background_update_checker(app: AppHandle) {
    if !AUTOMATIC_UPDATES || cfg!(debug_assertions) {
        return;
    }
    std::thread::spawn(move || {
        // Gentle initial delay after launch so startup stays instant & quiet
        std::thread::sleep(std::time::Duration::from_secs(BG_UPDATE_INITIAL_DELAY_SECS));
        let mut rng = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos() as u64)
            .unwrap_or(0x9E37_79B9_7F4A_7C15)
            ^ ((std::process::id() as u64).wrapping_mul(0x517C_C1B7_2722_0A95));
        let mut last_notified_ver: Option<String> = None;

        loop {
            if let Ok(info) = check_latest_update() {
                if info.has_update
                    && should_notify_background_update(&mut last_notified_ver, &info.latest_version)
                {
                    emit_progress(
                        &app,
                        "available",
                        format!("发现新版本 v{}", info.latest_version),
                        Some(info),
                    );
                }
            }
            // Re-check every ~30 minutes (27-33 min with jitter) while running, and promptly after sleep wake
            let wait_secs = next_background_check_interval_secs(&mut rng);
            sleep_interval_with_wake_detect(wait_secs);
        }
    });
}

#[cfg(test)]
mod tests;
