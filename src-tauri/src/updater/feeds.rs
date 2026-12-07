//! Independently readable public release feeds. No client-side credentials.
use super::sources::{parse_release, Source};
use super::*;

pub(super) fn fetch(source: Source) -> Result<UpdateInfo, String> {
    load(source, source.api(), false)
}

fn load(source: Source, url: &str, single: bool) -> Result<UpdateInfo, String> {
    #[cfg(windows)]
    let json = fetch_json_from_url(url, Some("Accept: application/json\r\n"), 6_000)?;
    #[cfg(not(windows))]
    let json = fetch_json_from_url(url, "Accept: application/json", "6", "8", false)?;
    let json = if single && source == Source::Gitee {
        format!("[{json}]")
    } else {
        json
    };
    let release = parse_release(source, &json)?;
    let latest = sources::valid_version(&release.tag_name)
        .ok_or("版本号无效")?
        .to_string();
    let install_kind = detect_install_kind();
    let asset = select_asset(&release.assets, install_kind);
    Ok(UpdateInfo {
        current_version: CURRENT_VERSION.into(),
        has_update: is_newer_version(&latest, CURRENT_VERSION),
        latest_version: latest,
        release_url: source.page().into(),
        asset_name: asset.map(|a| a.name.clone()),
        download_url: asset.map(|a| a.browser_download_url.clone()),
        asset_sha256: asset.and_then(|a| extract_sha256(&a.digest)),
        asset_size: asset.and_then(|a| a.size),
        install_kind: install_kind.into(),
        notes_summary: summarize_notes(release.body.as_deref()),
    })
}

pub(super) fn choose(mut infos: Vec<(Source, UpdateInfo)>) -> Option<UpdateInfo> {
    if infos
        .iter()
        .any(|(_, info)| info.has_update && info.download_url.is_some())
    {
        infos.retain(|(_, info)| info.has_update && info.download_url.is_some());
    }
    infos.sort_by(|(source_a, a), (source_b, b)| {
        parse_semver(&b.latest_version)
            .cmp(&parse_semver(&a.latest_version))
            .then_with(|| (*source_b == Source::Github).cmp(&(*source_a == Source::Github)))
    });
    infos.into_iter().next().map(|(_, info)| info)
}

pub(super) fn check_both() -> Result<UpdateInfo, String> {
    let (tx, rx) = std::sync::mpsc::channel();
    for source in [Source::Github, Source::Gitee] {
        let tx = tx.clone();
        std::thread::spawn(move || {
            let _ = tx.send((source, fetch(source)));
        });
    }
    drop(tx);
    let deadline = std::time::Instant::now() + std::time::Duration::from_secs(10);
    let mut infos = Vec::new();
    for _ in 0..2 {
        let Some(remaining) = deadline.checked_duration_since(std::time::Instant::now()) else {
            break;
        };
        match rx.recv_timeout(remaining) {
            Ok((source, Ok(info))) => infos.push((source, info)),
            Ok((_, Err(_))) => {}
            Err(_) => break,
        }
    }
    choose(infos).ok_or_else(|| "GitHub和Gitee均暂时不可用，请稍后重试。".into())
}

#[cfg(windows)]
pub(super) fn mirror(info: &UpdateInfo) -> Result<UpdateInfo, String> {
    let original = info
        .download_url
        .as_deref()
        .and_then(Source::for_download)
        .ok_or("更新来源无效")?;
    let other = original.other();
    let api = format!(
        "{}/tags/v{}",
        other
            .api()
            .split('?')
            .next()
            .unwrap_or(other.api())
            .trim_end_matches("/latest"),
        info.latest_version
    );
    let mirror = load(other, &api, true)?;
    if !sources::same_payload(info, &mirror) {
        return Err("备用源的版本或校验信息不一致，请重新检查更新。".into());
    }
    Ok(mirror)
}

#[cfg(any(windows, test))]
pub(super) fn verified_download<T>(
    info: &UpdateInfo,
    mut download: impl FnMut(&UpdateInfo) -> Result<T, String>,
    mirror: impl FnOnce(&UpdateInfo) -> Result<UpdateInfo, String>,
) -> Result<T, String> {
    match download(info) {
        Ok(value) => Ok(value),
        Err(primary_error) => {
            let fallback =
                mirror(info).map_err(|error| format!("下载失败：{primary_error}；{error}"))?;
            if !sources::same_payload(info, &fallback) {
                return Err("备用包与已确认版本不一致。".into());
            }
            download(&fallback)
        }
    }
}
