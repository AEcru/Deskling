//! Validation at the native persistence boundary. No health data is logged.
use serde_json::Value;
use std::collections::HashSet;

pub(crate) fn text(value: &Value, maximum: usize) -> bool {
    value
        .as_str()
        .is_some_and(|s| s.chars().count() <= maximum && !s.chars().any(char::is_control))
}
fn note_text(value: &Value, maximum: usize) -> bool {
    value.as_str().is_some_and(|s| {
        s.chars().count() <= maximum
            && !s
                .chars()
                .any(|ch| ch.is_control() && !matches!(ch, '\n' | '\r' | '\t'))
    })
}
pub(crate) fn integer(value: &Value, minimum: u64, maximum: u64) -> bool {
    value
        .as_u64()
        .is_some_and(|n| (minimum..=maximum).contains(&n))
}
pub(crate) fn date(value: &Value, optional: bool) -> bool {
    let Some(s) = value.as_str() else {
        return false;
    };
    if optional && s.is_empty() {
        return true;
    }
    if s.len() != 10 || s.as_bytes()[4] != b'-' || s.as_bytes()[7] != b'-' {
        return false;
    }
    if s.bytes()
        .enumerate()
        .any(|(i, b)| i != 4 && i != 7 && !b.is_ascii_digit())
    {
        return false;
    }
    let parts: Vec<_> = s.split('-').map(str::parse::<u32>).collect();
    let [Ok(year), Ok(month), Ok(day)] = parts.as_slice() else {
        return false;
    };
    let leap = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
    let max_day = match month {
        2 if leap => 29,
        2 => 28,
        4 | 6 | 9 | 11 => 30,
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        _ => return false,
    };
    (1900..=2200).contains(year) && *day >= 1 && *day <= max_day
}
pub(crate) fn time(value: &Value) -> Option<u64> {
    let s = value.as_str()?;
    if s.len() != 5 || s.as_bytes()[2] != b':' {
        return None;
    }
    if s.bytes()
        .enumerate()
        .any(|(i, b)| i != 2 && !b.is_ascii_digit())
    {
        return None;
    }
    let h: u64 = s.get(..2)?.parse().ok()?;
    let m: u64 = s.get(3..)?.parse().ok()?;
    (h < 24 && m < 60).then_some(h * 60 + m)
}
fn unique_strings(value: &Value, limit: usize) -> bool {
    let Some(items) = value.as_array() else {
        return false;
    };
    let mut seen = HashSet::new();
    items.len() <= limit
        && items
            .iter()
            .all(|item| text(item, 100) && seen.insert(item.as_str().unwrap()))
}
pub(crate) fn validate(value: &Value) -> Result<(), String> {
    let invalid = || "孕妈资料格式无效，请核对备份或设置。".to_string();
    let Some(object) = value.as_object() else {
        return Err(invalid());
    };
    let fields = [
        "version",
        "enabled",
        "profile",
        "breakfastEnd",
        "breakfastDate",
        "breakfastAt",
        "folicEnabled",
        "folicDelay",
        "snoozeMinutes",
        "dailyCap",
        "slotCap",
        "cooldownMinutes",
        "quietStart",
        "quietEnd",
        "pausedDate",
        "reducedDate",
        "showWeek",
        "gentleFeedback",
        "slots",
        "disabledItems",
        "disabledGroups",
        "records",
        "onceShown",
        "appointments",
        "wellbeing",
        "lastInteractionAt",
        "disabledMeta",
        "celebratedDate",
        "wrapupEnabled",
        "wellbeingExtra",
        "care",
        "workday",
    ];
    if value.to_string().len() > 512_000
        || object.len() != fields.len() - usize::from(!object.contains_key("care")) - usize::from(!object.contains_key("workday"))
        || fields
            .iter()
            .any(|key| !["care","workday"].contains(key) && !object.contains_key(*key))
        || value["version"] != 1
    {
        return Err(invalid());
    }
    if let Some(care) = object.get("care") {
        crate::pregnancy_care_validation::validate(care)?;
    }
    if let Some(work)=object.get("workday") {
        let valid=work.as_object().is_some_and(|o|o.len()==5)&&work["enabled"].is_boolean()&&work["configured"].is_boolean()
            && time(&work["start"]).zip(time(&work["end"])).is_some_and(|(a,b)|a<b)
            && work["days"].as_array().is_some_and(|days|!days.is_empty()&&days.len()<=7&&days.iter().all(|d|integer(d,0,6))&&days.iter().map(|d|d.as_i64().unwrap()).collect::<HashSet<_>>().len()==days.len());
        if !valid{return Err(invalid());}
    }
    if [
        "enabled",
        "folicEnabled",
        "showWeek",
        "gentleFeedback",
        "wrapupEnabled",
        "wellbeingExtra",
    ]
    .iter()
    .any(|key| !value[*key].is_boolean())
    {
        return Err(invalid());
    }
    for (key, min, max) in [
        ("folicDelay", 0, 180),
        ("snoozeMinutes", 1, 120),
        ("dailyCap", 0, 10),
        ("slotCap", 1, 5),
        ("cooldownMinutes", 5, 180),
        ("breakfastAt", 0, 9_000_000_000_000),
        ("lastInteractionAt", 0, 9_000_000_000_000),
    ] {
        if !integer(&value[key], min, max) {
            return Err(invalid());
        }
    }
    if ["breakfastEnd", "quietStart", "quietEnd"]
        .iter()
        .any(|key| time(&value[*key]).is_none())
    {
        return Err(invalid());
    }
    if [
        "breakfastDate",
        "pausedDate",
        "reducedDate",
        "celebratedDate",
    ]
    .iter()
    .any(|key| !date(&value[*key], true))
    {
        return Err(invalid());
    }
    let profile = &value["profile"];
    if !matches!(profile["method"].as_str(), Some("lmp" | "due" | "known"))
        || !integer(&profile["cycleDays"], 21, 45)
        || !integer(&profile["weeks"], 0, 42)
        || !integer(&profile["days"], 0, 6)
        || ["lmp", "dueDate", "anchorDate"]
            .iter()
            .any(|key| !date(&profile[*key], true))
    {
        return Err(invalid());
    }
    let slots = value["slots"].as_array().ok_or_else(invalid)?;
    if slots.len() != 13 {
        return Err(invalid());
    }
    let mut slot_ids = HashSet::new();
    for slot in slots {
        let Some(id) = slot["id"].as_str() else {
            return Err(invalid());
        };
        if !(1..=13).any(|n| id == format!("TS{n:02}"))
            || !slot_ids.insert(id)
            || !text(&slot["name"], 24)
            || !slot["enabled"].is_boolean()
        {
            return Err(invalid());
        }
        let start = time(&slot["start"]).ok_or_else(invalid)?;
        let end = time(&slot["end"]).ok_or_else(invalid)?;
        if end <= start {
            return Err(invalid());
        }
    }
    for (index, a) in slots
        .iter()
        .enumerate()
        .filter(|(_, s)| s["enabled"] == true)
    {
        for b in slots
            .iter()
            .skip(index + 1)
            .filter(|s| s["enabled"] == true)
        {
            let start = time(&a["start"]).unwrap().max(time(&b["start"]).unwrap());
            let end = time(&a["end"]).unwrap().min(time(&b["end"]).unwrap());
            if end.saturating_sub(start) > 30 {
                return Err(invalid());
            }
        }
    }
    for key in ["disabledItems", "disabledGroups", "onceShown"] {
        if !unique_strings(&value[key], 200) {
            return Err(invalid());
        }
    }
    if value["disabledGroups"]
        .as_array()
        .unwrap()
        .iter()
        .any(|group| {
            !matches!(
                group.as_str(),
                Some(
                    "water"
                        | "food"
                        | "nutrition"
                        | "body"
                        | "mood"
                        | "weight"
                        | "checkup"
                        | "safety"
                        | "sleep"
                        | "skin"
                        | "work"
                        | "fetal"
                )
            )
        })
    {
        return Err(invalid());
    }
    let dismissals = value["disabledMeta"].as_array().ok_or_else(invalid)?;
    if dismissals.len() > 200 {
        return Err(invalid());
    }
    let mut dismissed_ids = HashSet::new();
    for item in dismissals {
        if !text(&item["itemId"], 100)
            || !dismissed_ids.insert(item["itemId"].as_str())
            || !value["disabledItems"]
                .as_array()
                .unwrap()
                .contains(&item["itemId"])
            || !date(&item["date"], false)
            || !matches!(item["source"].as_str(), Some("hud" | "settings"))
        {
            return Err(invalid());
        }
    }
    let records = value["records"].as_array().ok_or_else(invalid)?;
    if records.len() > 2000 {
        return Err(invalid());
    }
    let mut keys = HashSet::new();
    for record in records {
        if record.get("title").is_some_and(|title| !text(title, 240)) {
            return Err(invalid());
        }
        if record.get("text").is_some_and(|value| !text(value, 1200))
            || ["scheduledAt", "expiresAt"].iter().any(|key| {
                record
                    .get(*key)
                    .is_some_and(|value| !integer(value, 0, 9_000_000_000_000))
            })
            || record.get("once").is_some_and(|value| !value.is_boolean())
        {
            return Err(invalid());
        }
        if let Some(fact) = record.get("fact") {
            if !matches!(fact["kind"].as_str(), Some("water" | "breakfast" | "nuts"))
                || !text(&fact["token"], 200)
                || (fact["kind"] == "breakfast"
                    && !matches!(
                        fact["previous"].as_str(),
                        Some("unrecorded" | "eaten" | "later" | "skip")
                    ))
            {
                return Err(invalid());
            }
        }
        if !text(&record["key"], 160)
            || !keys.insert(record["key"].as_str())
            || !date(&record["date"], false)
            || !text(&record["itemId"], 100)
            || !text(&record["group"], 24)
            || !text(&record["slotId"], 24)
            || !matches!(
                record["status"].as_str(),
                Some("shown" | "done" | "skipped")
            )
            || ["shownAt", "completedAt", "snoozeUntil"]
                .iter()
                .any(|key| !integer(&record[*key], 0, 9_000_000_000_000))
        {
            return Err(invalid());
        }
    }
    let appointments = value["appointments"].as_array().ok_or_else(invalid)?;
    if appointments.len() > 100 {
        return Err(invalid());
    }
    keys.clear();
    for appointment in appointments {
        if !text(&appointment["id"], 80)
            || appointment["id"] == ""
            || !keys.insert(appointment["id"].as_str())
            || !text(&appointment["title"], 40)
            || appointment["title"].as_str().unwrap().trim().is_empty()
            || !text(&appointment["preparation"], 160)
            || !date(&appointment["date"], false)
            || time(&appointment["time"]).is_none()
        {
            return Err(invalid());
        }
    }
    let logs = value["wellbeing"].as_array().ok_or_else(invalid)?;
    if logs.len() > 366 {
        return Err(invalid());
    }
    keys.clear();
    for log in logs {
        if !date(&log["date"], false)
            || !keys.insert(log["date"].as_str())
            || !matches!(
                log["mood"].as_str(),
                Some("" | "good" | "calm" | "low" | "anxious")
            )
            || !note_text(&log["note"], 160)
        {
            return Err(invalid());
        }
        for (key, min, max) in [("weight", 20.0, 350.0), ("sleep", 0.0, 24.0)] {
            if !text(&log[key], 8) {
                return Err(invalid());
            }
            let s = log[key].as_str().unwrap();
            if !s.is_empty()
                && !s
                    .parse::<f64>()
                    .ok()
                    .is_some_and(|n| n.is_finite() && (min..=max).contains(&n))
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
        serde_json::from_str(include_str!(
            "../../scripts/fixtures/pregnancy-default.json"
        ))
        .unwrap()
    }
    #[test]
    fn accepts_default_and_enabled_profile() {
        let mut data = fixture();
        assert!(validate(&data).is_ok());
        data["enabled"] = true.into();
        data["profile"]["lmp"] = "2026-11-04".into();
        assert!(validate(&data).is_ok());
    }
    #[test]
    fn accepts_unconfigured_mode_and_validates_optional_workday() {
        let mut data=fixture();data["enabled"]=true.into();assert!(validate(&data).is_ok());
        data["workday"]=serde_json::json!({"enabled":true,"configured":true,"start":"09:00","end":"18:00","days":[1,2,3,4,5]});assert!(validate(&data).is_ok());
        data["workday"]["days"]=serde_json::json!([1,1]);assert!(validate(&data).is_err());
        data["workday"]["days"]=serde_json::json!([1]);data["workday"]["end"]="08:00".into();assert!(validate(&data).is_err());
    }
    #[test]
    fn rejects_invalid_dates_duplicates_and_overlap() {
        let mut data = fixture();
        data["profile"]["lmp"] = "2026-02-29".into();
        assert!(validate(&data).is_err());
        data = fixture();
        data["slots"][1]["id"] = "TS01".into();
        assert!(validate(&data).is_err());
        data = fixture();
        data["slots"][0]["end"] = "08:00".into();
        assert!(validate(&data).is_err());
    }
    #[test]
    fn rejects_unknown_fields_groups_and_unsafe_numbers() {
        let mut data = fixture();
        data["unknown"] = true.into();
        assert!(validate(&data).is_err());
        data = fixture();
        data["disabledGroups"] = serde_json::json!(["unknown"]);
        assert!(validate(&data).is_err());
        data = fixture();
        data["breakfastAt"] = 0.5.into();
        assert!(validate(&data).is_err());
        data = fixture();
        data["dailyCap"] = 100.into();
        assert!(validate(&data).is_err());
    }
}
