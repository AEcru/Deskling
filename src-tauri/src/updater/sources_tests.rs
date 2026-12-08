use super::*;
use crate::updater::{feeds, UpdateInfo};
use serde_json::json;

fn release(source: Source, version: &str) -> serde_json::Value {
    let name = format!("Deskling_{version}_x64-setup.exe");
    let sha = "a".repeat(64);
    json!({"tag_name":format!("v{version}"),"body":format!("Notes\n<!-- deskling-update\n{}\n-->",json!({"version":version,"assets":[{"name":name,"sha256":sha,"size":1234567}]})),"assets":[{"name":name,"size":1234567,"digest":sha,"browser_download_url":format!("{}v{version}/{name}",source.download_prefix())}]})
}
fn parse_gitee(value: serde_json::Value) -> Result<GhRelease, String> {
    parse_release(Source::Gitee, &json!([value]).to_string())
}
fn info(version: &str) -> UpdateInfo {
    UpdateInfo {
        current_version: "5.1.12".into(),
        latest_version: version.into(),
        has_update: crate::updater::is_newer_version(version, "5.1.12"),
        release_url: String::new(),
        asset_name: Some(format!("Deskling_{version}_x64-setup.exe")),
        download_url: Some("url".into()),
        asset_sha256: Some("a".repeat(64)),
        asset_size: Some(1234567),
        install_kind: "windows-nsis".into(),
        notes_summary: String::new(),
    }
}
#[test]
fn public_gitee_metadata_is_independent_and_notes_hide_manifest() {
    let mut value = release(Source::Gitee, "5.1.13");
    value["assets"][0].as_object_mut().unwrap().remove("size");
    value["assets"][0].as_object_mut().unwrap().remove("digest");
    let parsed = parse_gitee(value).unwrap();
    assert_eq!(parsed.assets[0].size, Some(1234567));
    assert_eq!(
        parsed.assets[0].digest.as_deref(),
        Some("a".repeat(64).as_str())
    );
    assert_eq!(parsed.body.as_deref(), Some("Notes"));
}
#[test]
fn untrusted_urls_bad_hash_size_and_version_are_rejected() {
    let name = "Deskling_5.1.13_x64-setup.exe";
    for prefix in [
        "http://gitee.com/aecru/deskling/releases/download/",
        "https://gitee.com/other/deskling/releases/download/",
        "https://gitee.com.evil.test/aecru/deskling/releases/download/",
    ] {
        assert!(!trusted_windows_asset(
            name,
            &format!("{prefix}v5.1.13/{name}")
        ));
    }
    let mut wrong = release(Source::Gitee, "5.1.13");
    wrong["tag_name"] = json!("v5.1.14");
    assert!(parse_gitee(wrong).is_err());
    let mut no_manifest = release(Source::Gitee, "5.1.13");
    no_manifest["body"] = json!("no metadata");
    assert!(parse_gitee(no_manifest).is_err());
    for (field, bad) in [
        ("digest", json!("bad")),
        ("size", json!(0)),
        (
            "browser_download_url",
            json!("https://evil.test/update.exe"),
        ),
    ] {
        let mut value = release(Source::Github, "5.1.13");
        value["assets"][0][field] = bad;
        assert!(parse_release(Source::Github, &value.to_string())
            .unwrap()
            .assets
            .is_empty());
    }
}
#[test]
fn stable_highest_version_and_github_tie_preference() {
    let mut preview = release(Source::Gitee, "5.1.99");
    preview["prerelease"] = json!(true);
    let parsed = parse_release(
        Source::Gitee,
        &json!([
            preview,
            release(Source::Gitee, "5.1.13"),
            release(Source::Gitee, "5.1.10")
        ])
        .to_string(),
    )
    .unwrap();
    assert_eq!(parsed.tag_name, "v5.1.13");
    let newer = feeds::choose(vec![
        (Source::Github, info("5.1.10")),
        (Source::Gitee, info("5.1.13")),
    ])
    .unwrap();
    assert_eq!(newer.latest_version, "5.1.13");
    let mut github = info("5.1.13");
    github.notes_summary = "GitHub".into();
    assert_eq!(
        feeds::choose(vec![
            (Source::Gitee, info("5.1.13")),
            (Source::Github, github)
        ])
        .unwrap()
        .notes_summary,
        "GitHub"
    );
    assert!(feeds::choose(vec![]).is_none());
}
#[test]
fn fallback_requires_identical_version_name_hash_and_size() {
    let original = info("5.1.13");
    assert!(same_payload(&original, &original));
    let mut changed = original.clone();
    changed.latest_version = "5.1.14".into();
    assert!(!same_payload(&original, &changed));
    changed = original.clone();
    changed.asset_sha256 = Some("b".repeat(64));
    assert!(!same_payload(&original, &changed));
    changed = original.clone();
    changed.asset_size = Some(1234568);
    assert!(!same_payload(&original, &changed));
    changed = original.clone();
    changed.asset_name = Some("Other.exe".into());
    assert!(!same_payload(&original, &changed));
}

#[test]
fn failed_primary_uses_identical_mirror_and_stops_on_mismatch() {
    let original = info("5.1.13");
    let mut attempts = 0;
    let result = feeds::verified_download(
        &original,
        |_| {
            attempts += 1;
            if attempts == 1 {
                Err("network timeout".into())
            } else {
                Ok("verified")
            }
        },
        |value| Ok(value.clone()),
    );
    assert_eq!(result.unwrap(), "verified");
    assert_eq!(attempts, 2);
    for mutate in 0..4 {
        attempts = 0;
        let result: Result<(), String> = feeds::verified_download(
            &original,
            |_| {
                attempts += 1;
                Err("failed".into())
            },
            |value| {
                let mut changed = value.clone();
                match mutate {
                    0 => changed.latest_version = "5.1.12".into(),
                    1 => changed.asset_name = Some("Other.exe".into()),
                    2 => changed.asset_sha256 = Some("b".repeat(64)),
                    _ => changed.asset_size = Some(999999),
                };
                Ok(changed)
            },
        );
        assert!(result.is_err());
        assert_eq!(attempts, 1);
    }
    let result = feeds::verified_download(
        &original,
        |_| Ok("primary verified"),
        |_| panic!("Successful primary must not fetch a mirror"),
    );
    assert_eq!(result.unwrap(), "primary verified");
}
#[cfg(windows)]
#[test]
#[ignore = "Explicit public network check; downloads but never runs an installer"]
fn live_gitee_metadata_and_native_download() {
    let info = feeds::fetch(Source::Gitee).unwrap();
    let name = info.asset_name.as_deref().unwrap();
    assert!(trusted_windows_asset(
        name,
        info.download_url.as_deref().unwrap()
    ));
    let file = std::env::temp_dir().join(format!("deskling-update-qa-{}.exe", std::process::id()));
    let result = crate::updater::download_and_verify_windows(
        info.download_url.as_deref().unwrap(),
        &file,
        info.asset_sha256.as_deref(),
        info.asset_size.unwrap(),
        false,
        |_, _| {},
    );
    let _ = std::fs::remove_file(&file);
    result.unwrap();
}
