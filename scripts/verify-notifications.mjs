import fs from "node:fs";
import ts from "typescript";
import assert from "node:assert/strict";
const source = fs.readFileSync(
  new URL("../src/notificationSchedule.ts", import.meta.url),
  "utf8",
);
const compiled = ts.transpile(source, {
  module: ts.ModuleKind.ES2022,
  target: ts.ScriptTarget.ES2022,
});
const { occurrence, nextOccurrence, validateNotice } = await import(
  "data:text/javascript;base64," + Buffer.from(compiled).toString("base64")
);
let count = 0;
const check = (name, fn) => {
  fn();
  count++;
  console.log("PASS", name);
};
const sample = (repeat = "once", date = "2026-12-08") => ({
  id: "example",
  title: "Example",
  content: "Only synthetic data",
  date,
  time: "09:00",
  repeat,
  enabled: true,
  lastOccurrence: "",
});
for (const zone of ["Asia/Shanghai", "America/New_York", "Europe/Berlin"]) {
  process.env.TZ = zone;
  check(zone + " once, due, completed, disabled and day boundaries", () => {
    const item = sample();
    validateNotice(item);
    assert.equal(occurrence(item, new Date(2026, 11, 8, 8, 59)), null);
    assert.equal(
      occurrence(item, new Date(2026, 11, 8, 9)),
      "2026-12-08T09:00",
    );
    assert.equal(occurrence(item, new Date(2026, 11, 9, 9)), null);
    item.lastOccurrence = "2026-12-08T09:00";
    assert.equal(occurrence(item, new Date(2026, 11, 8, 23)), null);
    item.enabled = false;
    assert.equal(nextOccurrence(item, new Date(2026, 11, 8)), null);
  });
  check(zone + " daily and weekly start anchor", () => {
    assert.equal(occurrence(sample("daily"), new Date(2026, 11, 7, 10)), null);
    assert.equal(
      occurrence(sample("daily"), new Date(2026, 11, 9, 10)),
      "2026-12-09T09:00",
    );
    assert.equal(
      occurrence(sample("weekly"), new Date(2026, 11, 15, 10)),
      "2026-12-15T09:00",
    );
    assert.equal(
      occurrence(sample("weekly"), new Date(2026, 11, 16, 10)),
      null,
    );
  });
  check(zone + " month end skips and leap-year anniversary", () => {
    const month = sample("monthly", "2026-01-31");
    assert.equal(occurrence(month, new Date(2026, 1, 28, 10)), null);
    assert.equal(
      occurrence(month, new Date(2026, 2, 31, 10)),
      "2026-03-31T09:00",
    );
    const year = sample("yearly", "2024-02-29");
    assert.equal(occurrence(year, new Date(2027, 1, 28, 10)), null);
    assert.equal(
      occurrence(year, new Date(2028, 1, 29, 10)),
      "2028-02-29T09:00",
    );
    assert.equal(
      nextOccurrence(year, new Date(2026, 11, 8)).getFullYear(),
      2028,
    );
  });
}
check("strict inputs reject invalid dates and injection controls", () => {
  for (const change of [
    { date: "2026-02-30" },
    { time: "24:00" },
    { repeat: "hourly" },
    { id: "../escape" },
    { content: "\x00invalid" },
    { title: " " },
    { enabled: 1 },
  ])
    assert.throws(() => validateNotice({ ...sample(), ...change }));
});
process.env.TZ = "America/New_York";
check(
  "DST nonexistent wall-clock skips; repeated hour stays one occurrence",
  () => {
    const item = { ...sample("daily", "2026-03-01"), time: "02:30" };
    assert.equal(occurrence(item, new Date(2026, 2, 8, 4)), null);
    const fall = { ...sample("daily"), date: "2026-10-01", time: "01:30" };
    const key = occurrence(fall, new Date("2026-11-01T01:45:00-04:00"));
    assert.equal(key, "2026-11-01T01:30");
    fall.lastOccurrence = key;
    assert.equal(occurrence(fall, new Date("2026-11-01T01:45:00-05:00")), null);
  },
);
check('Future anchors and century leap-year gaps keep their next date',()=>{
  assert.equal(nextOccurrence(sample('once','2040-01-01'),new Date(2026,11,8)).getFullYear(),2040);
  assert.equal(nextOccurrence(sample('yearly','2024-02-29'),new Date(2097,2,1)).getFullYear(),2104);
});
check('All seven additional languages cover every notification label',()=>{
  const copy=fs.readFileSync(new URL('../src/notificationCopy.ts',import.meta.url),'utf8');
  const ast=ts.createSourceFile('notificationCopy.ts',copy,ts.ScriptTarget.Latest,true);
  let keys=[];
  for(const statement of ast.statements)if(ts.isVariableStatement(statement))for(const declaration of statement.declarationList.declarations)if(declaration.name.getText(ast)==='en')keys=declaration.initializer.properties.map(p=>p.name.getText(ast));
  const locales=JSON.parse(fs.readFileSync(new URL('../src/notificationLocales.json',import.meta.url),'utf8'));
  assert.equal(Object.keys(locales).length,7);
  for(const dictionary of Object.values(locales)){assert.deepEqual(Object.keys(dictionary).sort(),[...keys].sort());for(const value of Object.values(dictionary))assert.ok(value.trim());}
});
console.log(`${count} notification checks passed`);
