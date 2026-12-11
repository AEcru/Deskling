import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
Error.stackTraceLimit = 0;

const root = path.resolve(import.meta.dirname, "..");
const urls = new Map();
function moduleUrl(name) {
  const filename = path.resolve(root, name);
  if (urls.has(filename)) return urls.get(filename);
  let code = ts.transpile(fs.readFileSync(filename, "utf8"), {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022,
  });
  code = code.replace(/from ['"](.+?)['"]/g, (all, specifier) => {
    if (!specifier.startsWith(".")) return all;
    return `from '${moduleUrl(path.relative(root, path.resolve(path.dirname(filename), specifier + ".ts")))}'`;
  });
  const url =
    "data:text/javascript;base64," + Buffer.from(code).toString("base64");
  urls.set(filename, url);
  return url;
}
const dates = await import(moduleUrl("src/pregnancyDates.ts"));
const stateModule = await import(moduleUrl("src/pregnancyState.ts"));
const scheduler = await import(moduleUrl("src/pregnancyScheduler.ts"));
const workdayModule = await import(moduleUrl('src/pregnancyWorkday.ts'));
export { moduleUrl, workdayModule };
const { pregnancyCatalog } = await import(moduleUrl("src/pregnancyCatalog.ts"));
const { localDate, pregnancyCalculation, addCalendarDays } = dates;
const { defaultPregnancyState, validatePregnancyState } = stateModule;
const { nextPregnancyReminder, recordReminderShown } = scheduler;
let checks = 0;
function check(name, action) {
  action();
  checks++;
  console.log("PASS", name);
}
function sample() {
  const state = defaultPregnancyState();
  state.enabled = true;
  state.profile = {
    method: "lmp",
    lmp: "2026-11-04",
    cycleDays: 28,
    dueDate: "",
    anchorDate: "2026-12-07",
    weeks: 4,
    days: 5,
  };
  return state;
}
check("LMP / cycle / due-date / known age agree", () => {
  const a = pregnancyCalculation(sample().profile, "2026-12-07");
  assert.equal(a.dueDate, "2027-08-11");
  assert.equal(a.weeks, 4);
  assert.equal(a.days, 5);
  const b = pregnancyCalculation(
    { ...sample().profile, method: "known" },
    "2026-12-07",
  );
  const c = pregnancyCalculation(
    { ...sample().profile, method: "due", dueDate: a.dueDate },
    "2026-12-07",
  );
  assert.deepEqual(a, b);
  assert.deepEqual(a, c);
  assert.equal(
    pregnancyCalculation({ ...sample().profile, cycleDays: 30 }, "2026-12-07")
      .dueDate,
    "2027-08-13",
  );
});
check("Reject invalid dates and cycle values", () => {
  assert.throws(() => dates.dateOrdinal("2026-02-29"));
  assert.throws(() => dates.dateOrdinal("2026-13-01"));
  assert.throws(() => dates.timeMinutes("24:00"));
  assert.throws(() =>
    pregnancyCalculation({ ...sample().profile, cycleDays: 50 }, "2026-12-07"),
  );
  assert.equal(addCalendarDays("2028-02-28", 1), "2028-02-29");
});
for (const timezone of ["Asia/Shanghai", "America/New_York", "Europe/Berlin"]) {
  process.env.TZ = timezone;
  check(`Calendar arithmetic and DST in ${timezone}`, () => {
    assert.equal(
      dates.dateOrdinal("2026-03-09") - dates.dateOrdinal("2026-03-08"),
      1,
    );
    assert.equal(addCalendarDays("2026-12-31", 1), "2027-01-01");
    assert.equal(localDate(new Date(2026, 11, 7, 0, 1)), "2026-12-07");
  });
  check(`Folic priority and daily completion in ${timezone}`, () => {
    const state = sample();
    state.dailyCap = 0;
    const now = new Date(2026, 11, 7, 8, 30);
    assert.equal(
      nextPregnancyReminder(state, new Date(2026, 11, 7, 8, 29)),
      null,
    );
    const reminder = nextPregnancyReminder(state, now);
    assert.equal(reminder.itemId, "folic");
    recordReminderShown(state, reminder, now.getTime());
    assert.equal(
      nextPregnancyReminder(state, new Date(2026, 11, 7, 8, 31)),
      null,
    );
    state.records[0].status = "done";
    assert.equal(nextPregnancyReminder(state, new Date(2026, 11, 7, 9)), null);
    assert.equal(
      nextPregnancyReminder(state, new Date(2026, 11, 8, 8, 30)).itemId,
      "folic",
    );
  });
}
process.env.TZ = "Asia/Shanghai";
check("Breakfast-relative schedule and snooze survive serialization", () => {
  const state = sample();
  state.dailyCap = 0;
  state.breakfastDate = "2026-12-07";
  state.breakfastAt = new Date(2026, 11, 7, 9, 15).getTime();
  assert.equal(
    nextPregnancyReminder(state, new Date(2026, 11, 7, 9, 44)),
    null,
  );
  const reminder = nextPregnancyReminder(state, new Date(2026, 11, 7, 9, 45));
  recordReminderShown(state, reminder, reminder.scheduledAt);
  state.records[0].snoozeUntil = new Date(2026, 11, 7, 9, 55).getTime();
  const restored = validatePregnancyState(JSON.parse(JSON.stringify(state)));
  assert.equal(
    nextPregnancyReminder(restored, new Date(2026, 11, 7, 9, 54)),
    null,
  );
  assert.equal(
    nextPregnancyReminder(restored, new Date(2026, 11, 7, 9, 55)).key,
    reminder.key,
  );
});
check("Breakfast plus delay crossing midnight", () => {
  const state = sample();
  state.dailyCap = 0;
  state.quietStart = state.quietEnd = "00:00";
  state.breakfastEnd = "23:50";
  const reminder = nextPregnancyReminder(state, new Date(2026, 11, 8, 0, 20));
  assert.equal(reminder.itemId, "folic");
  assert.equal(reminder.date, "2026-12-08");
});
check("Quiet hours, daily pause and explicit disabling", () => {
  const state = sample();
  const now = new Date(2026, 11, 7, 8, 30);
  state.quietStart = "08:00";
  state.quietEnd = "09:00";
  assert.equal(nextPregnancyReminder(state, now), null);
  state.quietStart = state.quietEnd = "00:00";
  state.pausedDate = "2026-12-07";
  assert.equal(nextPregnancyReminder(state, now), null);
  state.pausedDate = "";
  state.disabledItems = ["folic"];
  state.dailyCap = 0;
  assert.equal(nextPregnancyReminder(state, now), null);
  state.disabledItems = [];
  state.disabledGroups = ["nutrition"];
  assert.equal(nextPregnancyReminder(state, now), null);
});
check("Appointments take precedence over lifestyle quota", () => {
  const state = sample();
  state.care.enabled = false;
  state.folicEnabled = false;
  state.dailyCap = 0;
  state.appointments.push({
    id: "sample-visit",
    date: "2026-12-08",
    time: "10:00",
    title: "预约",
    preparation: "证件",
  });
  assert.equal(
    nextPregnancyReminder(state, new Date(2026, 11, 7, 18)).itemId,
    "prepare:sample-visit",
  );
  assert.equal(
    nextPregnancyReminder(state, new Date(2026, 11, 8, 9)).itemId,
    "appointment:sample-visit",
  );
  assert.equal(nextPregnancyReminder(state, new Date(2026, 11, 8, 10)), null);
  state.appointments[0].time = "00:30";
  assert.equal(
    nextPregnancyReminder(state, new Date(2026, 11, 7, 23, 40)),
    null,
  ); // quiet hours
  state.quietStart = state.quietEnd = "00:00";
  assert.equal(
    nextPregnancyReminder(state, new Date(2026, 11, 7, 23, 40)).itemId,
    "appointment:sample-visit",
  );
});
check("Lifestyle caps, cooldown and no duplicate show records", () => {
  const state = sample();
  state.folicEnabled = false;
  state.dailyCap = 1;
  const now = new Date(2026, 11, 7, 10, 35);
  const reminder = nextPregnancyReminder(state, now);
  assert.ok(reminder);
  recordReminderShown(state, reminder, now.getTime());
  recordReminderShown(state, reminder, now.getTime());
  assert.equal(state.records.length, 1);
  assert.equal(
    nextPregnancyReminder(state, new Date(2026, 11, 7, 11, 20)),
    null,
  );
});
check("Malformed imports and overlapping slots are rejected", () => {
  const bad = sample();
  bad.slots[1].start = "06:30";
  bad.slots[0].end = "08:00";
  assert.throws(() => validatePregnancyState(bad));
  assert.throws(() => validatePregnancyState({ version: 1 }));
  const infinite = sample();
  infinite.folicDelay = Infinity;
  assert.throws(() => validatePregnancyState(infinite));
});
check(
  "Catalog stable IDs, retired unsafe advice and complete slot bindings",
  () => {
    assert.equal(
      new Set(pregnancyCatalog.map((item) => item.id)).size,
      pregnancyCatalog.length,
    );
    assert.equal(pregnancyCatalog.filter((item) => !item.retired).length, 71);
    for (const id of [
      "S012",
      "S030",
      "S031",
      "S047",
      "S064",
      "S070",
      "S075",
      "S082",
    ])
      assert.ok(pregnancyCatalog.find((item) => item.id === id).retired);
    for (const item of pregnancyCatalog)
      assert.ok(
        item.slots.length &&
          item.slots.every((slot) => sample().slots.some((s) => s.id === slot)),
      );
  },
);
if (process.argv.includes("--write-fixture")) {
  const fixture = path.join(root, "scripts/fixtures/pregnancy-default.json");
  fs.mkdirSync(path.dirname(fixture), { recursive: true });
  const state = defaultPregnancyState();
  state.profile.anchorDate = "2026-12-07";
  fs.writeFileSync(fixture, JSON.stringify(state, null, 2) + "\n");
}
console.log(`${checks} pregnancy checks passed`);

// Run the real client against an isolated IPC adapter, without reading personal files.
globalThis.window = { addEventListener() {} };
let snapshot = { revision: 1, generation: 0, data: sample() },
  beforeSave = null,
  corrupt = false;
let events = [];
globalThis.__pregnancyTest = {
  async invoke(command, args) {
    if (command === "get_pregnancy_state") {
      if (corrupt) throw new Error("corrupt");
      return structuredClone(snapshot);
    }
    if (command === "recover_pregnancy_state") {
      assert.ok(corrupt);
      corrupt = false;
      snapshot = { revision: 1, generation: 1, data: args.data };
      return structuredClone(snapshot);
    }
    assert.equal(command, "save_pregnancy_state");
    if (beforeSave) {
      const action = beforeSave;
      beforeSave = null;
      action();
    }
    if (args.expectedRevision !== snapshot.revision)
      throw new Error("PREGNANCY_CONFLICT");
    snapshot = {
      revision: snapshot.revision + 1,
      generation: snapshot.generation + (args.replace ? 1 : 0),
      data: args.data,
    };
    return structuredClone(snapshot);
  },
  async listen(_event, handler) {
    events.push(handler);
    return () => {
      events = events.filter((item) => item !== handler);
    };
  },
};
let clientCode = ts.transpile(
  fs.readFileSync(path.join(root, "src/pregnancyClient.ts"), "utf8"),
  { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
);
clientCode = clientCode
  .replace(
    /import \{ invoke \} from ['"]@tauri-apps\/api\/core['"];?/,
    "const invoke=(...args)=>globalThis.__pregnancyTest.invoke(...args);",
  )
  .replace(
    /import \{ listen \} from ['"]@tauri-apps\/api\/event['"];?/,
    "const listen=(...args)=>globalThis.__pregnancyTest.listen(...args);",
  )
  .replace(/from ['"](.+?)['"]/g, (all, specifier) =>
    specifier.startsWith(".")
      ? `from '${moduleUrl("src/" + specifier.slice(2) + ".ts")}'`
      : all,
  );
const { PregnancyClient } = await import(
  "data:text/javascript;base64," + Buffer.from(clientCode).toString("base64")
);
const client = new PregnancyClient();
await client.refresh();
beforeSave = () => {
  snapshot = {
    ...snapshot,
    revision: snapshot.revision + 1,
    data: { ...snapshot.data, dailyCap: 3 },
  };
};
await client.update((s) => {
  s.folicDelay = 45;
});
assert.equal(snapshot.data.dailyCap, 3);
assert.equal(snapshot.data.folicDelay, 45);
console.log("PASS Client CAS merges unrelated concurrent edits");
beforeSave = () => {
  snapshot = { revision: snapshot.revision + 1, generation: 1, data: null };
};
await assert.rejects(
  client.update((s) => {
    s.profile.lmp = "2026-11-04";
  }),
  /conflict/,
);
assert.equal(snapshot.data, null);
console.log(
  "PASS Clear generation prevents delayed saves reviving deleted data",
);
client.dispose();
corrupt = true;
const recovery = new PregnancyClient();
await recovery.replace(sample());
assert.equal(snapshot.generation, 1);
assert.equal(snapshot.data.profile.lmp, "2026-11-04");
console.log("PASS Confirmed replacement recovers corrupt storage");
recovery.dispose();
const queued = new PregnancyClient();
await queued.refresh();
beforeSave = () => {
  snapshot = {
    revision: snapshot.revision + 1,
    generation: snapshot.generation + 1,
    data: null,
  };
};
const queuedResults = await Promise.allSettled([
  queued.update((state) => {
    state.folicDelay = 60;
  }),
  queued.update((state) => {
    state.profile.lmp = "2026-11-04";
  }),
]);
assert.ok(queuedResults.every((result) => result.status === "rejected"));
assert.equal(snapshot.data, null);
queued.dispose();
console.log("PASS Every queued old edit is rejected across a clear generation");

const progress = await import(moduleUrl("src/pregnancyProgress.ts"));
check("Disabled dates and sources, and lifestyle-only daily reset", () => {
  const state = sample();
  progress.dismissPregnancyItem(state, "S001", "hud", "2026-12-07");
  validatePregnancyState(state);
  assert.deepEqual(state.disabledMeta, [
    { itemId: "S001", source: "hud", date: "2026-12-07" },
  ]);
  state.records = ["S001", "folic", "appointment:test"].map((id) => ({
    key: id,
    itemId: id,
    date: "2026-12-07",
    group: "body",
    slotId: "daily",
    status: "done",
    shownAt: 1,
    completedAt: 1,
    snoozeUntil: 0,
  }));
  progress.resetPregnancyToday(state, "2026-12-07");
  assert.deepEqual(
    state.records.map((r) => r.itemId),
    ["folic", "appointment:test"],
  );
});
check("Weekly weight has its dedicated channel and does not starve", () => {
  const state = sample();
  state.folicEnabled = false;
  state.dailyCap = 1;
  const now = new Date(2026, 11, 7, 6, 35);
  assert.equal(nextPregnancyReminder(state, now).itemId, "S004");
});
check("Daily wrap-up uses the same reminder pipeline once per day", () => {
  const state = sample();
  state.folicEnabled = false;
  state.dailyCap = 0;
  const now = new Date(2026, 11, 7, 21, 30),
    reminder = nextPregnancyReminder(state, now);
  assert.equal(reminder.itemId, "wrapup");
  recordReminderShown(state, reminder, now.getTime());
  assert.equal(
    nextPregnancyReminder(state, new Date(2026, 11, 7, 21, 31)),
    null,
  );
});
check("Cross-midnight appointment snooze updates the record day", () => {
  const state = sample();
  state.dailyCap = 0;
  state.folicEnabled = false;
  state.quietStart = state.quietEnd = "00:00";
  state.appointments = [
    {
      id: "midnight",
      date: "2026-12-08",
      time: "00:30",
      title: "Test",
      preparation: "",
    },
  ];
  const first = nextPregnancyReminder(state, new Date(2026, 11, 7, 23, 40));
  recordReminderShown(state, first);
  state.records[0].snoozeUntil = new Date(2026, 11, 8, 0, 5).getTime();
  const second = nextPregnancyReminder(state, new Date(2026, 11, 8, 0, 5));
  recordReminderShown(state, second);
  assert.equal(state.records[0].date, "2026-12-08");
  assert.equal(state.records.length, 1);
});
check(
  "Late folic replay uses the requested snooze time, not the original deadline",
  () => {
    const state = sample();
    state.dailyCap = 0;
    const first = nextPregnancyReminder(state, new Date(2026, 11, 7, 8, 30));
    recordReminderShown(state, first);
    state.records[0].snoozeUntil = new Date(2026, 11, 7, 15).getTime();
    const replay = nextPregnancyReminder(state, new Date(2026, 11, 7, 15));
    assert.equal(replay.scheduledAt, state.records[0].snoozeUntil);
  },
);
check("Expired pregnancy profiles do not dispatch direct reminders", () => {
  const state = sample();
  state.profile.method = "due";
  state.profile.dueDate = "2020-01-01";
  assert.equal(
    nextPregnancyReminder(state, new Date(2026, 11, 7, 8, 30)),
    null,
  );
});
check("All seven translated setting catalogs cover every English key", () => {
  const source = ts.createSourceFile(
    "copy",
    fs.readFileSync(path.join(root, "src/pregnancyCopy.ts"), "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  let keys = [];
  for (const statement of source.statements)
    if (ts.isVariableStatement(statement))
      for (const d of statement.declarationList.declarations)
        if (d.name.getText(source) === "en")
          keys = d.initializer.expression.properties.map((p) => p.name.text);
  assert.ok(keys.length >= 97);
  for (const locale of fs.readdirSync(
    path.join(root, "src/pregnancyLocales"),
  )) {
    const copy = JSON.parse(
      fs.readFileSync(path.join(root, "src/pregnancyLocales", locale), "utf8"),
    );
    assert.deepEqual(Object.keys(copy).sort(), keys.slice().sort());
    assert.ok(
      Object.values(copy).every(
        (value) => typeof value === "string" && value.trim(),
      ),
    );
  }
});

const careState = await import(moduleUrl("src/pregnancyCareState.ts"));
const careSchedule = await import(moduleUrl("src/pregnancyCareScheduler.ts"));
const careCatalog = await import(moduleUrl("src/pregnancyCareCatalog.ts"));
check(
  "V3 has all 28 mechanisms and retires every meal-preparation source",
  () => {
    assert.equal(Object.keys(careCatalog.careMessages).length, 28);
    for (const id of careCatalog.RETIRED_MEAL_PREP_IDS)
      assert.ok(pregnancyCatalog.find((item) => item.id === id).retired);
    assert.ok(
      !pregnancyCatalog
        .filter((item) => !item.retired)
        .some((item) =>
          /备菜|带饭|明天一餐|明天的加餐|明天一顿/.test(item.title + item.text),
        ),
    );
  },
);
check("Meal and hydration facts are explicit, separate and undoable", () => {
  const state = sample();
  assert.equal(careState.careDay(state, "2026-12-07").breakfast, "unrecorded");
  careState.completeCareReminder(state, "care:breakfast", "2026-12-07");
  assert.equal(careState.careDay(state, "2026-12-07").breakfast, "eaten");
  assert.equal(state.breakfastAt, 0);
  careState.completeCareReminder(state, "care:water:09:30", "2026-12-07");
  assert.equal(careState.careDay(state, "2026-12-07").water, 1);
  assert.equal(state.records.length, 0);
  assert.equal(progress.completedPregnancyTasks(state, "2026-12-07"), 2);
});
check("Care reminders share total and per-slot budgets", () => {
  const state = sample();
  state.folicEnabled = false;
  state.dailyCap = 0;
  assert.equal(
    nextPregnancyReminder(state, new Date(2026, 11, 7, 9, 30)),
    null,
  );
  state.dailyCap = 1;
  const first = nextPregnancyReminder(state, new Date(2026, 11, 7, 9, 30));
  assert.ok(first.itemId.startsWith("care:"));
  recordReminderShown(state, first, new Date(2026, 11, 7, 9, 30).getTime());
  assert.equal(
    nextPregnancyReminder(state, new Date(2026, 11, 7, 10, 35)),
    null,
  );
});
check("Actual appointment nodes and weekly reports use real data", () => {
  const state = sample();
  state.appointments = [
    {
      id: "visit",
      title: "My clinic",
      date: "2026-12-14",
      time: "14:00",
      preparation: "My note",
    },
  ];
  const candidates = careSchedule.pregnancyCareReminders(
    state,
    new Date(2026, 11, 7, 9),
  );
  const node = candidates.find(
    (item) => item.itemId === "care:appointment:visit:7",
  );
  assert.ok(
    node && node.text.includes("2026-12-14") && node.text.includes("My note"),
  );
  careState.updateCareDay(
    state,
    (day) => {
      day.breakfast = "eaten";
      day.water = 2;
      day.waterBase = 2;
    },
    "2026-12-07",
  );
  const week = careState.careWeek(state, "2026-12-07");
  assert.equal(week.loggedDays, 1);
  assert.equal(week.water, 2);
  assert.equal(week.breakfastDays, 1);
});
check(
  "Private stage reminders do not expose pregnancy weeks and do not replay old stages",
  () => {
    const state = sample();
    state.profile.method = "known";
    state.profile.weeks = 8;
    state.profile.days = 2;
    state.showWeek = false;
    const candidates = careSchedule.pregnancyCareReminders(
      state,
      new Date(2026, 11, 7, 9),
    );
    assert.ok(!candidates.some((item) => item.itemId === "care:B1"));
    const stage = candidates.find((item) => item.itemId === "care:B2");
    assert.ok(stage && !/8周|week 8|8 weeks/.test(stage.title + stage.text));
    recordReminderShown(state, stage, new Date(2026, 11, 7, 9).getTime());
    assert.ok(state.onceShown.includes("care:B2"));
    assert.ok(state.onceShown.includes("care:week:8"));
  },
);
check(
  "Old backups preserve their existing reminder behavior without opting into V3",
  () => {
    const old = sample();
    delete old.care;
    const restored = validatePregnancyState(old);
    assert.equal(restored.care.enabled, false);
    assert.equal(restored.profile.lmp, "2026-11-04");
  },
);
check(
  "Care validation rejects duplicate facts and malformed question links",
  () => {
    const state = sample();
    careState.updateCareDay(
      state,
      (day) => {
        day.nauseaCount = 0;
      },
      "2026-12-07",
    );
    assert.equal(careState.careDay(state, "2026-12-07").nauseaCount, 0);
    validatePregnancyState(state);
    state.care.days.push({ ...state.care.days[0] });
    assert.throws(() => validatePregnancyState(state));
    state.care.days = [];
    state.care.questions = [
      { id: "q", text: "Question", date: "2026-12-07", done: false },
    ];
    assert.throws(() => validatePregnancyState(state));
  },
);
console.log(`${checks + 4} total pregnancy checks passed`);

check(
  "Explicit V3 snooze replays once-only and context tasks beyond original expiry without new quota",
  () => {
    const state = sample();
    state.folicEnabled = false;
    state.dailyCap = 1;
    state.profile = { ...state.profile, method: "known", weeks: 8, days: 0 };
    const now = new Date(2026, 11, 7, 8, 30);
    const first = nextPregnancyReminder(state, now);
    assert.equal(first.itemId, "care:B2");
    recordReminderShown(state, first, now.getTime());
    state.records[0].snoozeUntil = new Date(2026, 11, 7, 8, 40).getTime();
    assert.equal(
      nextPregnancyReminder(state, new Date(2026, 11, 7, 8, 40)).key,
      first.key,
    );
    state.records[0].snoozeUntil = new Date(2026, 11, 7, 15).getTime();
    const late = nextPregnancyReminder(state, new Date(2026, 11, 7, 15));
    assert.equal(late.key, first.key);
    assert.ok(late.expiresAt > late.scheduledAt);
  },
);
check("Multi-line health notes are valid and remain plain text", () => {
  const state = sample();
  state.wellbeing = [
    {
      date: "2026-12-07",
      weight: "",
      sleep: "",
      mood: "",
      note: "第一行\n第二行",
    },
  ];
  validatePregnancyState(state);
  assert.equal(state.wellbeing[0].note.split("\n").length, 2);
});

snapshot = { revision: 1, generation: 0, data: sample() };
const actualToday = localDate();
snapshot.data.profile = {
  ...snapshot.data.profile,
  method: "known",
  anchorDate: actualToday,
  weeks: 8,
  days: 0,
};
const waterReminder = {
  key: actualToday + ":care:water:09:30",
  itemId: "care:water:09:30",
  title: "Water",
  text: "Water",
  group: "water",
  slotId: "TS04",
  date: actualToday,
  scheduledAt: Date.now(),
  priority: 1,
};
recordReminderShown(snapshot.data, waterReminder);
const factClient = new PregnancyClient();
await factClient.refresh();
await factClient.action(waterReminder, "done");
await factClient.action(waterReminder, "done");
assert.equal(careState.careDay(snapshot.data, actualToday).water, 1);
await assert.rejects(factClient.action(waterReminder, "skip"), /expired/);
await factClient.update((state) => careState.recordCareWater(state, -1));
await factClient.update((state) => careState.recordCareWater(state, 1));
await factClient.action(waterReminder, "undo");
assert.equal(careState.careDay(snapshot.data, actualToday).water, 1);
console.log(
  "PASS Client completion is idempotent and old undo preserves later manual water",
);
const breakfastReminder = {
  ...waterReminder,
  key: actualToday + ":care:breakfast",
  itemId: "care:breakfast",
  group: "food",
};
await factClient.update((state) => {
  careState.setCareMeal(state, "breakfast", "eaten");
  recordReminderShown(state, breakfastReminder);
});
await factClient.action(breakfastReminder, "done");
await factClient.action(breakfastReminder, "undo");
assert.equal(careState.careDay(snapshot.data, actualToday).breakfast, "eaten");
console.log("PASS Undo does not erase independently recorded breakfast");
factClient.dispose();
check("Resetting reminder history cannot claim or undo existing water", () => {
  const state = sample(),
    date = "2026-12-07",
    key = date + ":care:water:09:30";
  const fact = careState.completeCareReminder(
    state,
    "care:water:09:30",
    date,
    key,
  );
  assert.ok(fact);
  const second = careState.completeCareReminder(
    state,
    "care:water:09:30",
    date,
    key,
  );
  assert.equal(second, undefined);
  careState.undoCareFact(state, second, date);
  assert.equal(careState.careDay(state, date).water, 1);
});
check("Expired and obsolete-stage care snoozes are not replayed", () => {
  const state = sample();
  state.folicEnabled = false;
  state.profile = { ...state.profile, method: "known", weeks: 8, days: 0 };
  const first = nextPregnancyReminder(state, new Date(2026, 11, 7, 8, 30));
  recordReminderShown(state, first, new Date(2026, 11, 7, 8, 30).getTime());
  state.records[0].snoozeUntil = new Date(2026, 11, 7, 8, 40).getTime();
  const schedulerCare = careSchedule.restoreCareReminder;
  assert.equal(
    schedulerCare(state, state.records[0], new Date(2026, 11, 7, 11)),
    null,
  );
  state.profile.weeks = 13;
  assert.equal(
    schedulerCare(state, state.records[0], new Date(2026, 11, 7, 8, 40)),
    null,
  );
});
check(
  "Legacy maximum water aggregates migrate compactly and undo independently",
  () => {
    const state = sample();
    state.care.days = Array.from({ length: 90 }, (_, i) => ({
      date: addCalendarDays("2026-12-07", -i),
      breakfast: "unrecorded",
      lunch: "unrecorded",
      dinner: "unrecorded",
      water: 1000,
      nuts: false,
      nauseaCount: null,
    }));
    validatePregnancyState(state);
    assert.ok(Buffer.byteLength(JSON.stringify(state)) < 100000);
    assert.equal(state.care.days[0].waterBase, 1000);
    careState.recordCareWater(state, 1, "2026-12-07");
    assert.equal(state.care.days[0].water, 1000);
    careState.recordCareWater(state, -1, "2026-12-07");
    assert.equal(state.care.days[0].waterBase, 999);
    careState.recordCareWater(state, 1, "2026-12-07");
    assert.equal(state.care.days[0].water, 1000);
    careState.recordCareWater(state, -1, "2026-12-07");
    assert.equal(state.care.days[0].waterBase, 999);
    validatePregnancyState(state);
  },
);
check(
  "Midday meal review excludes future dinner while evening includes it",
  () => {
    const state = sample();
    const base = {
      key: "test",
      itemId: "care:meals:13:00",
      date: "2026-12-07",
      group: "food",
      slotId: "TS06",
      title: "",
      text: "",
      priority: 1,
      scheduledAt: 0,
    };
    assert.ok(
      !careSchedule.renderCareReminder(state, base).text.includes("晚餐"),
    );
    assert.ok(
      careSchedule
        .renderCareReminder(state, { ...base, itemId: "care:meals:20:00" })
        .text.includes("晚餐"),
    );
  },
);
check("Care mood shares the existing one-per-day extra budget", () => {
  const state = sample(),
    now = new Date(2026, 11, 7, 10, 35);
  state.folicEnabled = false;
  state.records.push({
    key: "mood",
    itemId: "S026",
    group: "mood",
    slotId: "TS01",
    date: "2026-12-07",
    status: "shown",
    shownAt: new Date(2026, 11, 7, 9).getTime(),
    completedAt: 0,
    snoozeUntil: 0,
  });
  state.care.events.push({ id: "mood-event", ref: "H1", at: now.getTime() });
  assert.notEqual(nextPregnancyReminder(state, now)?.itemId, "care:H1");
});
check(
  "Rescheduled appointments cannot replay an obsolete care countdown",
  () => {
    const state = sample(),
      now = new Date(2026, 11, 7, 9, 30);
    state.appointments = [
      {
        id: "visit",
        title: "Visit",
        date: "2026-12-14",
        time: "10:00",
        preparation: "",
      },
    ];
    const first = careSchedule
      .pregnancyCareReminders(state, now)
      .find((r) => r.itemId === "care:appointment:visit:7");
    assert.ok(first);
    recordReminderShown(state, first, now.getTime());
    state.records[0].snoozeUntil = new Date(2026, 11, 7, 10, 35).getTime();
    state.appointments[0].date = "2026-12-27";
    assert.equal(
      careSchedule.restoreCareReminder(
        state,
        state.records[0],
        new Date(2026, 11, 7, 10, 35),
      ),
      null,
    );
  },
);
check("Asked questions do not suppress the next pre-visit prompt", () => {
  const state = sample(),
    now = new Date(2026, 11, 7, 16, 35);
  state.appointments = [
    {
      id: "visit",
      title: "Visit",
      date: "2026-12-08",
      time: "10:00",
      preparation: "",
    },
  ];
  state.care.questions = [
    {
      id: "q",
      text: "Asked already",
      date: "2026-12-07",
      appointmentId: "visit",
      done: true,
    },
  ];
  const reminder = careSchedule
    .pregnancyCareReminders(state, now)
    .find((r) => r.itemId === "care:questions");
  assert.ok(reminder);
  assert.ok(reminder.text.includes("2026-12-08 10:00"));
});
console.log(`${checks + 6} total pregnancy checks passed`);
