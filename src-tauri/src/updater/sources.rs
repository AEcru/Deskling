use serde::Deserialize;

#[derive(Debug, Deserialize)]
pub(super) struct GhRelease {
    pub(super) tag_name: String,
    pub(super) html_url: Option<String>,
    pub(super) body: Option<String>,
    #[serde(default)]
    pub(super) assets: Vec<GhAsset>,
    #[serde(default)]
    prerelease: bool,
    #[serde(default)]
    draft: bool,
}

#[derive(Debug, Deserialize)]
pub(super) struct GhAsset {
    pub(super) name: String,
    pub(super) browser_download_url: String,
    pub(super) size: Option<u64>,
    pub(super) digest: Option<String>,
}

pub(super) fn select_asset<'a>(assets: &'a [GhAsset], install_kind: &str) -> Option<&'a GhAsset> {
    let want_108 = cfg!(feature = "layout-108");
    match install_kind {
        "windows-nsis" => assets
            .iter()
            .find(|a| {
                let n = a.name.to_ascii_lowercase();
                n.ends_with("-setup.exe") && n.contains("x64") && (n.contains("108key") == want_108)
            })
            .or_else(|| {
                assets.iter().find(|a| {
                    let n = a.name.to_ascii_lowercase();
                    n.ends_with("-setup.exe") && n.contains("x64")
                })
            })
            .or_else(|| {
                assets
                    .iter()
                    .find(|a| a.name.to_ascii_lowercase().ends_with("-windows-x64.exe"))
            }),
        "windows-portable" => assets
            .iter()
            .find(|a| {
                let n = a.name.to_ascii_lowercase();
                n.ends_with("-windows-x64.exe") && (n.contains("108key") == want_108)
            })
            .or_else(|| {
                assets
                    .iter()
                    .find(|a| a.name.to_ascii_lowercase().ends_with("-windows-x64.exe"))
            })
            .or_else(|| {
                assets
                    .iter()
                    .find(|a| a.name.to_ascii_lowercase().ends_with("-setup.exe"))
            }),
        "windows-win7" => assets
            .iter()
            .find(|a| {
                let n = a.name.to_ascii_lowercase();
                n.contains("win7") && n.contains("x64") && n.ends_with(".zip")
            })
            .or_else(|| {
                assets.iter().find(|a| {
                    let n = a.name.to_ascii_lowercase();
                    n.contains("win7") && !n.contains("x86") && n.ends_with(".zip")
                })
            }),
        "windows-win7-x86" => assets.iter().find(|a| {
            let n = a.name.to_ascii_lowercase();
            n.contains("win7") && n.contains("x86") && n.ends_with(".zip")
        }),
        "macos-app" => assets
            .iter()
            .find(|a| {
                a.name
                    .to_ascii_lowercase()
                    .ends_with("-macos-universal.app.tar.gz")
            })
            .or_else(|| {
                assets.iter().find(|a| {
                    a.name
                        .to_ascii_lowercase()
                        .ends_with("-macos-universal.dmg")
                })
            }),
        "linux-loongarch64-deb" => assets
            .iter()
            .find(|a| {
                let n = a.name.to_ascii_lowercase();
                n.ends_with(".deb") && n.contains("loongarch64")
            })
            .or_else(|| {
                assets.iter().find(|a| {
                    let n = a.name.to_ascii_lowercase();
                    n.ends_with(".tar.gz") && n.contains("loongarch64")
                })
            }),
        "linux-kylin-v10-deb-arm64" => assets.iter().find(|a| {
            let n = a.name.to_ascii_lowercase();
            n.ends_with(".deb")
                && n.contains("kylin-v10")
                && (n.contains("arm64") || n.contains("aarch64"))
        }),
        "linux-kylin-v10-deb-amd64" => assets.iter().find(|a| {
            let n = a.name.to_ascii_lowercase();
            n.ends_with(".deb")
                && n.contains("kylin-v10")
                && (n.contains("amd64") || n.contains("x86_64"))
        }),
        "linux-deb-arm64" => assets
            .iter()
            .find(|a| {
                let n = a.name.to_ascii_lowercase();
                n.ends_with(".deb")
                    && !n.contains("kylin-v10")
                    && (n.contains("arm64") || n.contains("aarch64"))
            })
            .or_else(|| {
                assets.iter().find(|a| {
                    let n = a.name.to_ascii_lowercase();
                    n.ends_with(".appimage") && (n.contains("arm64") || n.contains("aarch64"))
                })
            }),
        "linux-deb-amd64" => assets
            .iter()
            .find(|a| {
                let n = a.name.to_ascii_lowercase();
                n.ends_with(".deb")
                    && !n.contains("kylin-v10")
                    && (n.contains("amd64") || n.contains("x86_64"))
            })
            .or_else(|| {
                assets.iter().find(|a| {
                    let n = a.name.to_ascii_lowercase();
                    n.ends_with(".appimage") && (n.contains("amd64") || n.contains("x86_64"))
                })
            }),
        _ => None,
    }
}

pub(super) fn trusted_windows_asset(name: &str, url: &str) -> bool {
    name.starts_with("Deskling_")
        && name.ends_with("_x64-setup.exe")
        && !name.contains(['/', '\\', ':', '?', '#'])
        && [Source::Github, Source::Gitee].iter().any(|source| {
            url.strip_prefix(source.download_prefix())
                .is_some_and(|path| {
                    let parts: Vec<_> = path.split('/').collect();
                    parts.len() == 2 && valid_version(parts[0]).is_some() && parts[1] == name
                })
        })
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(super) enum Source {
    Github,
    Gitee,
}
impl Source {
    pub(super) fn api(self) -> &'static str {
        match self {
            Self::Github => "https://api.github.com/repos/AEcru/Deskling/releases/latest",
            Self::Gitee => "https://gitee.com/api/v5/repos/aecru/deskling/releases?per_page=30",
        }
    }
    pub(super) fn page(self) -> &'static str {
        match self {
            Self::Github => "https://github.com/AEcru/Deskling/releases/latest",
            Self::Gitee => "https://gitee.com/aecru/deskling/releases",
        }
    }
    pub(super) fn download_prefix(self) -> &'static str {
        match self {
            Self::Github => "https://github.com/AEcru/Deskling/releases/download/",
            Self::Gitee => "https://gitee.com/aecru/deskling/releases/download/",
        }
    }
    pub(super) fn other(self) -> Self {
        match self {
            Self::Github => Self::Gitee,
            Self::Gitee => Self::Github,
        }
    }
    pub(super) fn for_download(url: &str) -> Option<Self> {
        [Self::Github, Self::Gitee]
            .into_iter()
            .find(|source| url.starts_with(source.download_prefix()))
    }
}

pub(super) fn valid_version(raw: &str) -> Option<&str> {
    let raw = raw.trim();
    let clean = raw
        .strip_prefix('v')
        .or_else(|| raw.strip_prefix('V'))
        .unwrap_or(raw);
    let parts: Vec<_> = clean.split('.').collect();
    (parts.len() == 3
        && parts.iter().all(|part| {
            !part.is_empty()
                && part.bytes().all(|c| c.is_ascii_digit())
                && part.parse::<u64>().is_ok()
        }))
    .then_some(clean)
}

#[derive(Deserialize)]
struct Manifest {
    version: String,
    assets: Vec<ManifestAsset>,
}
#[derive(Deserialize)]
struct ManifestAsset {
    name: String,
    sha256: String,
    size: u64,
}

pub(super) fn parse_release(source: Source, json: &str) -> Result<GhRelease, String> {
    let mut release = match source {
        Source::Github => {
            serde_json::from_str::<GhRelease>(json).map_err(|_| "GitHub版本信息无效")?
        }
        Source::Gitee => {
            let releases =
                serde_json::from_str::<Vec<GhRelease>>(json).map_err(|_| "Gitee版本信息无效")?;
            releases
                .into_iter()
                .filter(|r| !r.prerelease && !r.draft && valid_version(&r.tag_name).is_some())
                .max_by_key(|r| super::parse_semver(&r.tag_name))
                .ok_or("Gitee暂无可用正式发行版")?
        }
    };
    let version = valid_version(&release.tag_name)
        .ok_or("版本号无效")?
        .to_string();
    if release.prerelease || release.draft {
        return Err("预览版不能用于正式更新".into());
    }
    if source == Source::Gitee {
        let body = release.body.as_deref().unwrap_or("");
        let manifest = body
            .split_once("<!-- deskling-update")
            .and_then(|(_, rest)| rest.split_once("-->").map(|(json, _)| json.trim()))
            .ok_or("Gitee缺少更新校验信息")?;
        let manifest: Manifest =
            serde_json::from_str(manifest).map_err(|_| "Gitee更新校验信息无效")?;
        if manifest.version != version || manifest.assets.len() > 16 {
            return Err("Gitee校验信息版本不一致".into());
        }
        for asset in &mut release.assets {
            let matching: Vec<_> = manifest
                .assets
                .iter()
                .filter(|item| item.name == asset.name)
                .collect();
            if matching.len() == 1 {
                asset.size = Some(matching[0].size);
                asset.digest = Some(matching[0].sha256.clone());
            } else {
                asset.size = None;
                asset.digest = None;
            }
        }
    }
    release.html_url = Some(source.page().into());
    release.assets.retain(|asset| {
        let expected = format!(
            "{}{}/{}",
            source.download_prefix(),
            release.tag_name,
            asset.name
        );
        trusted_windows_asset(&asset.name, &asset.browser_download_url)
            && asset.browser_download_url == expected
            && asset.name.starts_with(&format!("Deskling_{version}_"))
            && asset
                .size
                .is_some_and(|size| (500_000..=512 * 1024 * 1024).contains(&size))
            && super::extract_sha256(&asset.digest).is_some()
    });
    if source == Source::Gitee {
        release.body = release.body.as_deref().map(|body| {
            body.split("<!-- deskling-update")
                .next()
                .unwrap_or("")
                .trim()
                .to_string()
        });
    }
    Ok(release)
}

pub(super) fn same_payload(a: &super::UpdateInfo, b: &super::UpdateInfo) -> bool {
    a.latest_version == b.latest_version
        && a.asset_name.is_some()
        && a.asset_name == b.asset_name
        && a.asset_sha256.is_some()
        && a.asset_sha256 == b.asset_sha256
        && a.asset_size.is_some()
        && a.asset_size == b.asset_size
}

#[cfg(test)]
#[path = "sources_tests.rs"]
mod tests;
