use super::*;

#[test]
fn semver_comparison_works() {
    assert!(is_newer_version("4.4.0", "4.3.0"));
    assert!(is_newer_version("v4.10.0", "4.4.0"));
    assert!(is_newer_version("5.0.0", "4.9.9"));
    assert!(!is_newer_version("4.4.0", "4.4.0"));
    assert!(!is_newer_version("v4.3.9", "4.4.0"));
}

#[test]
fn sha256_extraction_validates_hex() {
    let valid =
        Some("sha256:05c1be2c444f5303770f6d59e216bc0ed7b69321fc44368e4ec231405570f950".to_string());
    assert_eq!(
        extract_sha256(&valid).as_deref(),
        Some("05c1be2c444f5303770f6d59e216bc0ed7b69321fc44368e4ec231405570f950")
    );
    assert_eq!(extract_sha256(&Some("sha256:short".to_string())), None);
}

#[test]
fn qianyi_mirror_latest_json_parses_assets_and_digest() {
    let sample = r#"{
        "tag_name": "v9.9.9",
        "html_url": "https://qianyi.one/kurocat/",
        "body": "Performance & UX update",
        "assets": [
            {
                "name": "KuroCat-9.9.9-x64-setup.exe",
                "browser_download_url": "https://qianyi.one/kurocat/releases/v9.9.9/KuroCat-9.9.9-x64-setup.exe",
                "size": 2250000,
                "digest": "sha256:05c1be2c444f5303770f6d59e216bc0ed7b69321fc44368e4ec231405570f950"
            },
            {
                "name": "KuroCat-9.9.9-macos-universal.app.tar.gz",
                "browser_download_url": "https://qianyi.one/kurocat/releases/v9.9.9/KuroCat-9.9.9-macos-universal.app.tar.gz",
                "size": 3100000,
                "digest": "sha256:05c1be2c444f5303770f6d59e216bc0ed7b69321fc44368e4ec231405570f950"
            }
        ]
    }"#;
    let rel: GhRelease = serde_json::from_str(sample).expect("parse mirror json");
    assert!(is_newer_version(&rel.tag_name, CURRENT_VERSION));
    let win_asset = select_asset(&rel.assets, "windows-nsis").expect("select win nsis");
    assert!(win_asset
        .browser_download_url
        .starts_with("https://qianyi.one/"));
    assert_eq!(
        extract_sha256(&win_asset.digest).as_deref(),
        Some("05c1be2c444f5303770f6d59e216bc0ed7b69321fc44368e4ec231405570f950")
    );
    let mac_asset = select_asset(&rel.assets, "macos-app").expect("select mac tar.gz");
    assert!(mac_asset.name.ends_with(".app.tar.gz"));
}

#[test]
fn select_asset_distinguishes_linux_standard_and_kylin_v10() {
    let assets = vec![
        GhAsset {
            name: "KuroCat-v5.1.7-kylin-v10-arm64.deb".to_string(),
            browser_download_url:
                "https://kurocat.org/releases/v5.1.7/KuroCat-v5.1.7-kylin-v10-arm64.deb".to_string(),
            size: Some(3200000),
            digest: None,
        },
        GhAsset {
            name: "KuroCat-v5.1.7-kylin-v10-amd64.deb".to_string(),
            browser_download_url:
                "https://kurocat.org/releases/v5.1.7/KuroCat-v5.1.7-kylin-v10-amd64.deb".to_string(),
            size: Some(3200000),
            digest: None,
        },
        GhAsset {
            name: "KuroCat-v5.1.7-linux-arm64.deb".to_string(),
            browser_download_url:
                "https://kurocat.org/releases/v5.1.7/KuroCat-v5.1.7-linux-arm64.deb".to_string(),
            size: Some(3500000),
            digest: None,
        },
        GhAsset {
            name: "KuroCat-v5.1.7-linux-amd64.deb".to_string(),
            browser_download_url:
                "https://kurocat.org/releases/v5.1.7/KuroCat-v5.1.7-linux-amd64.deb".to_string(),
            size: Some(3500000),
            digest: None,
        },
        GhAsset {
            name: "KuroCat-v5.1.7-uos20-kylin-loongarch64.deb".to_string(),
            browser_download_url:
                "https://kurocat.org/releases/v5.1.7/KuroCat-v5.1.7-uos20-kylin-loongarch64.deb"
                    .to_string(),
            size: Some(3300000),
            digest: None,
        },
    ];
    assert_eq!(
        select_asset(&assets, "linux-loongarch64-deb").map(|a| a.name.as_str()),
        Some("KuroCat-v5.1.7-uos20-kylin-loongarch64.deb")
    );
    assert_eq!(
        select_asset(&assets, "linux-kylin-v10-deb-arm64").map(|a| a.name.as_str()),
        Some("KuroCat-v5.1.7-kylin-v10-arm64.deb")
    );
    assert_eq!(
        select_asset(&assets, "linux-kylin-v10-deb-amd64").map(|a| a.name.as_str()),
        Some("KuroCat-v5.1.7-kylin-v10-amd64.deb")
    );
    assert_eq!(
        select_asset(&assets, "linux-deb-arm64").map(|a| a.name.as_str()),
        Some("KuroCat-v5.1.7-linux-arm64.deb")
    );
    assert_eq!(
        select_asset(&assets, "linux-deb-amd64").map(|a| a.name.as_str()),
        Some("KuroCat-v5.1.7-linux-amd64.deb")
    );
}

#[test]
fn select_asset_distinguishes_win7_x64_and_x86() {
    let assets = vec![
        GhAsset {
            name: "KuroCat-v5.1.3-win7-x64-portable.zip".to_string(),
            browser_download_url:
                "https://kurocat.org/releases/v5.1.3/KuroCat-v5.1.3-win7-x64-portable.zip"
                    .to_string(),
            size: Some(187971195),
            digest: None,
        },
        GhAsset {
            name: "KuroCat-v5.1.3-win7-x86-portable.zip".to_string(),
            browser_download_url:
                "https://kurocat.org/releases/v5.1.3/KuroCat-v5.1.3-win7-x86-portable.zip"
                    .to_string(),
            size: Some(170000000),
            digest: None,
        },
    ];
    assert_eq!(
        select_asset(&assets, "windows-win7").map(|a| a.name.as_str()),
        Some("KuroCat-v5.1.3-win7-x64-portable.zip")
    );
    assert_eq!(
        select_asset(&assets, "windows-win7-x86").map(|a| a.name.as_str()),
        Some("KuroCat-v5.1.3-win7-x86-portable.zip")
    );
}

#[test]
fn pure_rust_sha256_matches_nist_vectors() {
    let h_empty = Sha256::new();
    assert_eq!(
        h_empty.finish_hex(),
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    );
    let mut h_abc = Sha256::new();
    h_abc.update(b"abc");
    assert_eq!(
        h_abc.finish_hex(),
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
    let mut h_long = Sha256::new();
    h_long.update(b"abcdbcdecdefdefgefghfghighijhijk");
    h_long.update(b"ijkljklmklmnlmnomnopnopq");
    assert_eq!(
        h_long.finish_hex(),
        "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1"
    );
}

#[test]
fn http_url_parser_handles_github_endpoints() {
    let (https, host, port, path) =
        parse_http_url("https://api.github.com/repos/qianyiai/KuroCat/releases/latest").unwrap();
    assert!(https);
    assert_eq!(host, "api.github.com");
    assert_eq!(port, 443);
    assert_eq!(path, "/repos/qianyiai/KuroCat/releases/latest");

    let (https2, host2, port2, path2) = parse_http_url("http://127.0.0.1:8080/dl?v=1").unwrap();
    assert!(!https2);
    assert_eq!(host2, "127.0.0.1");
    assert_eq!(port2, 8080);
    assert_eq!(path2, "/dl?v=1");
}

#[test]
fn background_check_interval_stays_within_jitter_bounds() {
    let mut seed: u64 = 0x1234_5678_9ABC_DEF0;
    let min_secs = BG_UPDATE_BASE_INTERVAL_SECS - BG_UPDATE_JITTER_SECS;
    let max_secs = BG_UPDATE_BASE_INTERVAL_SECS + BG_UPDATE_JITTER_SECS;
    let mut seen_distinct = std::collections::HashSet::new();
    for _ in 0..64 {
        let secs = next_background_check_interval_secs(&mut seed);
        assert!(
            (min_secs..=max_secs).contains(&secs),
            "interval {}s out of [{}s, {}s]",
            secs,
            min_secs,
            max_secs
        );
        seen_distinct.insert(secs);
    }
    assert!(
        seen_distinct.len() > 16,
        "jitter should spread across range"
    );
}

#[test]
fn background_update_notification_dedupes_same_version() {
    let mut last = None;
    assert!(should_notify_background_update(&mut last, "5.2.0"));
    assert!(!should_notify_background_update(&mut last, "5.2.0"));
    assert!(should_notify_background_update(&mut last, "5.2.1"));
    assert!(!should_notify_background_update(&mut last, "5.2.1"));
}

#[test]
fn update_feed_and_user_agent_belong_to_deskling() {
    assert!(user_agent_value().starts_with(&format!("Deskling/{} (", CURRENT_VERSION)));
    assert_eq!(
        REPO_API_LATEST,
        "https://api.github.com/repos/AEcru/Deskling/releases/latest"
    );
}

#[test]
fn windows_updates_only_accept_deskling_release_installers() {
    let name = "Deskling_5.1.10_x64-setup.exe";
    assert!(trusted_windows_asset(
        name,
        &format!("https://github.com/AEcru/Deskling/releases/download/v5.1.10/{name}")
    ));
    assert!(!trusted_windows_asset(
        name,
        &format!("https://github.com/qianyiai/KuroCat/releases/download/v5.1.10/{name}")
    ));
    assert!(!trusted_windows_asset(
        name,
        "https://example.com/Deskling_5.1.10_x64-setup.exe"
    ));
    assert!(!trusted_windows_asset("../Deskling_5.1.10_x64-setup.exe", "https://github.com/AEcru/Deskling/releases/download/v5.1.10/../Deskling_5.1.10_x64-setup.exe"));
}
