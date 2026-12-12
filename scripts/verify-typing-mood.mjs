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
const rise = enters.map(({ seconds }, i) => seconds - (enters[i - 1]?.seconds ?? 0));
assert.ok(rise.every((duration, i) => !i || duration < rise[i - 1]));
const cooled = [];
const exitSeconds = [];
const recovery = new Set();
for (let t = 33000; t <= 342000; t += 100) {
  fast.advance(t);
  const frame = fast.sample(t);
  if (cooled.at(-1) !== frame.tier) {
    if (cooled.length) exitSeconds.push((t - 32000) / 1000);
    cooled.push(frame.tier);
  }
  if (frame.relief > .5) recovery.add(frame.easingFrom);
  if (t >= 37000) assert.equal(frame.impact, 0);
  if (t === 92000) assert.equal(frame.tier, 2);
}
assert.deepEqual(cooled, [5, 4, 3, 2, 1, 0]);
assert.deepEqual(exitSeconds.map(Math.round), [9, 19, 39, 75, 123]);
console.log('Time to exit each tier from peak (seconds)', exitSeconds);
assert.deepEqual([...recovery], [5, 4, 3, 2, 1]);
assert.equal(fast.sample(342000).heat, 0);

function simulate(interval, duration) {
  const mood = new CompanionTemper();
  for (let t = 0; t <= duration; t += interval) mood.recordKey(t);
  return mood;
}
const levels = [500, 320, 200, 125, 100].map(ms => simulate(ms, 15000).sample(15000).heat);
assert.equal(levels[0], 0);
assert.ok(levels.every((value, index) => !index || value > levels[index - 1]));
for (const interval of [100, 80, 1000 / 15, 50, 20]) {
  assert.equal(simulate(interval, 30000).sample(30000).heat, 100);
}
const replying = simulate(100, 32000);
for (let t = 42000; t <= 342000; t += 10000) {
  for (let i = 0; i < 4; i++) replying.recordKey(t + i * 100);
}
assert.equal(replying.sample(342300).tier, 0, 'Brief replies cannot indefinitely refresh rage');
const rested = simulate(100, 32000);
rested.advance(31990);
rested.setResting(32000, true);
rested.advance(44000);
const awake = simulate(100, 32000);
awake.advance(44000);
const napHeat = rested.sample(44000).heat;
assert.ok(napHeat < awake.sample(44000).heat && napHeat > 62);
assert.equal(rested.sample(44000, false).expression, 0);
rested.setResting(44000, false);
rested.soothe(44000, 'pet');
rested.soothe(44001, 'pet');
rested.soothe(44500, 'pet');
const petted = rested.sample(44500).heat;
assert.ok(napHeat - petted > 8 && napHeat - petted < 9);
rested.soothe(44500, 'feed');
assert.ok(Math.abs(rested.sample(44500).heat - (petted - 32)) < .01);
for (let t = 44600; t <= 60000; t += 100) rested.recordKey(t);
assert.equal(rested.sample(60000).tier, 5, 'Sustained typing resumes from remaining heat');
const skipped = simulate(100, 32000);
skipped.advance(92000);
const stepped = simulate(100, 32000);
let priorHeat = 100;
let priorDrop = Infinity;
for (let second = 1; second <= 60; second++) {
  const now = 32000 + second * 1000;
  stepped.advance(now);
  const heat = stepped.sample(now).heat;
  const drop = priorHeat - heat;
  if (second >= 4) assert.ok(drop > 0 && drop < priorDrop);
  priorHeat = heat;
  priorDrop = drop;
}
assert.ok(Math.abs(skipped.sample(92000).heat - priorHeat) < .001);

const drops = strength => Array.from({ length: SWEAT_DROPS }, (_, i) =>
  sweatDrop(strength, i, .5).opacity).filter(alpha => alpha > 0).length;
assert.deepEqual([.2, .45, .7, 1].map(drops), [1, 2, 3, 4]);
const paused = new CompanionShowcase();
paused.reset(0);
for (let t = 0; t <= 10000; t += 100) paused.recordInput(65, false, t);
paused.setSuspended('exclusive', true, 10001);
paused.setSuspended('exclusive', false, 16000);
assert.ok(paused.sample(16000).heat > 0);
paused.setSuspended('privacy', true, 120001);
paused.setSuspended('privacy', false, 120002);
assert.equal(paused.sample(120002).tier, 0);
console.log('PASS dynamic cooling, short replies, recovery, petting, feeding, rest, stale frames, gradual sweat, temporary suspension and privacy');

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
