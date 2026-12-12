import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';

const modules = new Map();
function loadSource(name) {
  if (modules.has(name)) return modules.get(name);
  const source = fs.readFileSync(new URL(`../src/${name}.ts`, import.meta.url), 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
    .outputText.replace(/from ['"]\.\/([^'"]+)['"]/g, (_, dependency) => `from '${loadSource(dependency)}'`);
  const url = `data:text/javascript;base64,${Buffer.from(js).toString('base64')}`;
  modules.set(name, url);
  return url;
}
const { CompanionTemper, sweatDrop, SWEAT_DROPS } = await import(loadSource('companionTemper'));
const { CompanionShowcase } = await import(loadSource('companionShowcase'));

const burst = new CompanionShowcase();
burst.reset(0);
for (let i = 0; i < 20; i++) burst.recordInput(65, false, i * 80);
assert.equal(burst.sample(1600).cue, null, 'Short bursts must never jump to the old smoke clip');
assert.equal(burst.sample(1600).smoke, 0);
const slow = new CompanionShowcase();
slow.reset(0);
for (let t = 0; t < 120_000; t += 430) {
  slow.recordInput(65, false, t);
  slow.recordInput(65, true, t + 20);
  slow.recordInput(16, false, t + 40);
}
assert.equal(slow.sample(120_000).tier, 0, 'Slow typing and repeat/modifier events stay calm');

const fast = new CompanionTemper();
fast.reset(0);
const enters = [];
let previous = 0;
for (let t = 0; t <= 32_000; t += 100) {
  fast.recordKey(t);
  const current = fast.sample(t);
  if (current.tier !== previous) {
    enters.push({ tier: current.tier, seconds: t / 1000, expression: current.expression, smoke: current.smoke });
    previous = current.tier;
  }
  if (current.tier < 5) assert.equal(current.impact, 0);
}
assert.deepEqual(enters.map(entry => entry.tier), [1, 2, 3, 4, 5]);
assert.ok(enters[0].seconds >= 2 && enters[4].seconds >= 18);
assert.ok(enters.every((entry, i) => !i || entry.expression > enters[i - 1].expression));
assert.ok(enters[4].smoke > enters[3].smoke && enters[3].smoke > enters[2].smoke);
let slammed = false;
for (let t = 32_000; t <= 33_000; t += 20) {
  fast.advance(t);
  slammed ||= fast.sample(t).impact > .45;
}
assert.ok(slammed, 'Top stage produces visible impact');
const cooled = [];
for (let t = 632_000; t <= 646_000; t += 40) {
  fast.advance(t);
  const frame = fast.sample(t);
  if (cooled.at(-1) !== frame.tier) cooled.push(frame.tier);
}
assert.deepEqual(cooled, [5, 4, 3, 2, 1, 0]);
assert.equal(fast.sample(646_000).expression, 0);

for (const { tier, seconds } of enters) {
  const mood = new CompanionTemper();
  const stop = Math.round(seconds * 1000) + 500;
  for (let t = 0; t <= stop; t += 100) mood.recordKey(t);
  const before = mood.sample(stop);
  const hold = tier * 120_000;
  const resume = stop + hold - 1;
  mood.advance(stop - 10);
  mood.advance(resume);
  assert.equal(mood.sample(resume).heat, before.heat);
  assert.equal(mood.sample(resume).tier, tier);
  assert.equal(mood.sample(resume).rage, 0);
  assert.equal(mood.sample(resume, false).expression, 0);
  assert.equal(mood.isAnimating(resume), false);
  const resting = mood.sample(resume).expression;
  mood.recordKey(resume);
  assert.equal(mood.sample(resume).expression, resting);
  mood.advance(resume + hold);
  assert.equal(mood.sample(resume + hold).tier, tier, 'Resume renews the full hold');
  mood.advance(resume + hold + 15000);
  assert.equal(mood.sample(resume + hold + 15000).tier, 0);
}

const drops = strength => Array.from({ length: SWEAT_DROPS }, (_, i) =>
  sweatDrop(strength, i, .5).opacity).filter(alpha => alpha > 0).length;
assert.deepEqual([.2, .45, .7, 1].map(drops), [1, 2, 3, 4]);
const paused = new CompanionShowcase();
paused.reset(0);
for (let t = 0; t <= 10000; t += 100) paused.recordInput(65, false, t);
paused.setSuspended('exclusive', true, 10001);
paused.setSuspended('exclusive', false, 120000);
assert.equal(paused.sample(120000).tier, 3);
paused.setSuspended('privacy', true, 120001);
paused.setSuspended('privacy', false, 120002);
assert.equal(paused.sample(120002).tier, 0);
console.log('PASS five hold periods, renewal, rest, stale frames, gradual sweat, temporary suspension and privacy');

const preview = new CompanionShowcase();
preview.reset(0);
assert.ok(preview.play('overload', 0, true));
assert.ok(preview.sample(1200).smoke > .4);
assert.equal(preview.sample(1200).rage, 0);
assert.ok(preview.play('rage', 1600, true));
assert.ok(preview.sample(3000).rage > .9);
preview.advance(8000, false);
assert.equal(preview.sample(8000).heat, 0, 'Preview does not feed real typing heat');
preview.setSuspended('privacy', true, 9000);
assert.equal(preview.play('rage', 9000, true), false);
preview.recordInput(65, false, 9100);
preview.setSuspended('privacy', false, 9200);
assert.equal(preview.sample(9200).heat, 0);

console.table(enters);
console.log('PASS short bursts, slow/repeat input, five stages, delayed impact, cooldown, isolated previews and privacy reset');
