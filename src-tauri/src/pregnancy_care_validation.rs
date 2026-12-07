//! V3 local lifestyle facts; deliberately no inference from external input or medical diagnosis.
use crate::pregnancy_validation::{date, integer, text, time};
use serde_json::Value;
use std::collections::HashSet;

pub(crate) fn validate(care: &Value) -> Result<(), String> {
    let invalid = || "孕期生活记录格式无效。".to_string();
    if !care.as_object().is_some_and(|object| object.len() == 13) {
        return Err(invalid());
    }
    for key in [
        "enabled",
        "waterEnabled",
        "nutsEnabled",
        "weeklyEnabled",
        "familyEnabled",
        "stageEnabled",
    ] {
        if !care[key].is_boolean() {
            return Err(invalid());
        }
    }
    if !text(&care["breakfastPreference"], 160) || !text(&care["avoidFoods"], 160) {
        return Err(invalid());
    }
    let times = care["waterTimes"].as_array().ok_or_else(invalid)?;
    let mut ids = HashSet::new();
    if !(3..=5).contains(&times.len())
        || times
            .iter()
            .any(|value| time(value).is_none() || !ids.insert(value.as_str()))
    {
        return Err(invalid());
    }
    let days = care["days"].as_array().ok_or_else(invalid)?;
    if days.len() > 90 {
        return Err(invalid());
    }
    ids.clear();
    for day in days {
        let base = match day.get("waterBase") {
            Some(value) if integer(value, 0, 1000) && day.get("waterEntries").is_some() => {
                value.as_u64().unwrap()
            }
            Some(_) => return Err(invalid()),
            None => 0,
        };
        if let Some(entries) = day.get("waterEntries") {
            let entries = entries.as_array().ok_or_else(invalid)?;
            let mut tokens = HashSet::new();
            if entries.len() > 1000
                || day["water"].as_u64() != Some(base + entries.len() as u64)
                || entries
                    .iter()
                    .any(|entry| !text(entry, 200) || !tokens.insert(entry.as_str()))
            {
                return Err(invalid());
            }
        }
        if ["breakfastToken", "lunchToken", "dinnerToken", "nutsToken"]
            .iter()
            .any(|key| day.get(*key).is_some_and(|value| !text(value, 200)))
        {
            return Err(invalid());
        }
        if !date(&day["date"], false)
            || !ids.insert(day["date"].as_str())
            || !["breakfast", "lunch", "dinner"].iter().all(|key| {
                matches!(
                    day[*key].as_str(),
                    Some("unrecorded" | "eaten" | "later" | "skip")
                )
            })
            || !integer(&day["water"], 0, 1000)
            || !day["nuts"].is_boolean()
            || day.get("nauseaCount").is_none()
            || !(day["nauseaCount"].is_null() || integer(&day["nauseaCount"], 0, 100))
        {
            return Err(invalid());
        }
    }
    let events = care["events"].as_array().ok_or_else(invalid)?;
    if events.len() > 200 {
        return Err(invalid());
    }
    ids.clear();
    for event in events {
        if !text(&event["id"], 80)
            || event["id"] == ""
            || !ids.insert(event["id"].as_str())
            || !matches!(
                event["ref"].as_str(),
                Some("D1" | "D2" | "D3" | "D4" | "D5" | "E2" | "G3" | "H1" | "H2" | "H3" | "I3")
            )
            || !integer(&event["at"], 0, 9_000_000_000_000)
        {
            return Err(invalid());
        }
    }
    for (key, limit) in [("questions", 100), ("familyTasks", 90)] {
        let items = care[key].as_array().ok_or_else(invalid)?;
        if items.len() > limit {
            return Err(invalid());
        }
        ids.clear();
        for item in items {
            if !text(&item["id"], 80)
                || item["id"] == ""
                || !ids.insert(item["id"].as_str())
                || !text(&item["text"], 240)
                || item["text"].as_str().unwrap().trim().is_empty()
                || !date(&item["date"], false)
                || !item["done"].is_boolean()
                || (key == "questions" && !text(&item["appointmentId"], 80))
            {
                return Err(invalid());
            }
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    fn fixture() -> Value {
        let value: Value = serde_json::from_str(include_str!(
            "../../scripts/fixtures/pregnancy-default.json"
        ))
        .unwrap();
        value["care"].clone()
    }
    #[test]
    fn accepts_default_and_explicit_records() {
        let mut care = fixture();
        assert!(validate(&care).is_ok());
        care["days"] = serde_json::json!([{"date":"2026-12-07","breakfast":"eaten","lunch":"unrecorded","dinner":"skip","water":2,"nuts":false,"nauseaCount":0}]);
        assert!(validate(&care).is_ok());
        care["days"][0]["waterBase"] = serde_json::json!(1);
        care["days"][0]["waterEntries"] = serde_json::json!(["manual-token"]);
        assert!(validate(&care).is_ok());
        care["days"][0]["waterBase"] = serde_json::json!(0);
        assert!(validate(&care).is_err());
        care["days"][0].as_object_mut().unwrap().remove("waterBase");
        care["days"][0]["water"] = serde_json::json!(1);
        assert!(validate(&care).is_ok());
    }
    #[test]
    fn rejects_missing_links_and_duplicate_days() {
        let mut care = fixture();
        care["questions"] =
            serde_json::json!([{"id":"q","text":"My question","date":"2026-12-07","done":false}]);
        assert!(validate(&care).is_err());
        care = fixture();
        care["waterTimes"] = serde_json::json!(["09:30", "09:30", "15:30"]);
        assert!(validate(&care).is_err());
    }
    #[test]
    fn old_record_can_load_without_enabling_new_mechanisms() {
        let mut value: Value = serde_json::from_str(include_str!(
            "../../scripts/fixtures/pregnancy-default.json"
        ))
        .unwrap();
        value.as_object_mut().unwrap().remove("care");
        assert!(crate::pregnancy_validation::validate(&value).is_ok());
    }
}
