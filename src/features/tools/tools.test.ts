import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarFile } from '../../lib/ics.ts';
import { QUESTIONS, readAnswers, readiness, unanswered, type Answer } from './readiness.ts';
import { SCOPE, readScope, timeline, timelineText, type Scope, type Timeline } from './timeline.ts';
import { EXAMPLE, MAX_GROUPS, readGroups, unlock, unlockCsv, type Unlock } from './unlock.ts';
import { TOOLS, planFrom, sendPath, toParams } from './plan.ts';

const all = (a: Answer, over: Record<string, Answer> = {}) => ({ ...Object.fromEntries(QUESTIONS.map((q) => [q.id, a])), ...over });
const query = (a: Record<string, string>) => new URLSearchParams(a).toString();

test('readiness: 15 questions, a score only when all are answered', () => {
  assert.equal(QUESTIONS.length, 15);
  assert.equal(new Set(QUESTIONS.map((q) => q.id)).size, 15);
  assert.equal(readiness({ product: 'yes' }), null);
  assert.equal(unanswered({ product: 'yes' }).length, 14);
  assert.deepEqual(readAnswers(new URLSearchParams('product=yes&audit=maybe&x=no')), { product: 'yes' });
  const best = readiness(all('yes'))!;
  assert.equal(best.score, 100); assert.equal(best.gaps.length, 0); assert.equal(best.longest, 0);
  assert.equal(readiness(all('no'))!.score, 0);
  assert.equal(readiness(all('partly'))!.score, 50);
});
test('readiness: the heaviest gaps come first, then the longest; partly costs half the time', () => {
  const r = readiness(all('yes', { roadmap: 'no', audit: 'no', keys: 'no', product: 'partly', clear: 'no' }))!;
  assert.deepEqual(r.gaps.map((g) => g.id), ['audit', 'keys', 'clear', 'product', 'roadmap']);
  assert.equal(r.gaps.find((g) => g.id === 'product')!.weeks, 4);
  assert.equal(r.longest, 6); assert.equal(r.total, 6 + 1 + 1 + 4 + 1);
  assert.match(r.verdict, /Do not announce/);
  assert.match(readiness(all('yes', { roadmap: 'no' }))!.verdict, /Nearly ready/);
  assert.ok(readiness(all('yes', { roadmap: 'partly' }))!.score < 100, 'an open gap never shows 100');
});

const ALL = SCOPE.map(([id]) => id) as Scope[];
const plan = (d: string, s: Scope[], t: string) => timeline(d, s, t) as Timeline;
test('timeline: steps count back from the launch, in date order, only for the work in scope', () => {
  const t = plan('2027-06-30', ALL, '2026-12-24');
  assert.equal(t.late, 0);
  assert.deepEqual([...t.steps].map((s) => s.start), [...t.steps].map((s) => s.start).sort());
  assert.equal(t.steps.find((s) => s.title === 'Launch day')!.start, '2027-06-30');
  assert.equal(t.first, '2027-03-24');
  const core = plan('2027-06-30', [], '2026-12-24');
  assert.ok(core.steps.length < t.steps.length && !core.steps.some((s) => /audit|lawyer|creators/i.test(s.title)));
  assert.match(timelineText(t), /June 30, 2027: Launch day/);
});
test('timeline: a close date warns and names the first date that fits; that date has no late step', () => {
  const t = plan('2027-01-20', ALL, '2026-12-24');
  assert.ok(t.late > 5);
  assert.equal(plan(t.earliest, ALL, '2026-12-24').late, 0);
  assert.ok(plan('2027-03-31', ALL, '2026-12-24').late > 0, 'one day earlier than the first date that fits is late');
});
test('timeline: a bad, past or far date is refused in plain words', () => {
  for (const d of ['', '2027-02-30', 'soon', '2026-12-23', '2031-01-01']) assert.ok('problem' in timeline(d, [], '2026-12-24'), d);
  assert.ok(!('problem' in timeline('2026-12-24', [], '2026-12-24')), 'today is allowed');
  assert.deepEqual(readScope(new URLSearchParams('scope=audit&scope=nope&scope=token,legal')), ['token', 'legal', 'audit']);
});
test('calendar file: one all-day event a step, the end is the day after, long lines are folded', () => {
  const t = plan('2027-06-30', ALL, '2026-12-24');
  const f = calendarFile('Launch, timeline', t.steps.map((s, i) => ({ uid: `step-${i}`, start: s.start, end: s.end, title: s.title })), new Date('2026-12-24T10:00:00Z'));
  assert.equal(f.match(/BEGIN:VEVENT/g)!.length, t.steps.length);
  assert.ok(f.includes('SUMMARY:Launch day') && f.includes('DTSTART;VALUE=DATE:20270630\r\nDTEND;VALUE=DATE:20270701') && f.includes('X-WR-CALNAME:Launch\\, timeline'));
  assert.ok(f.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75));
});

const ex = () => { const q = new URLSearchParams(EXAMPLE); return unlock(q.get('supply')!, readGroups(q)) as Unlock; };
test('unlock: the months add up to the supply exactly, and never fall', () => {
  const u = ex();
  assert.equal(u.rows[0]!.total, 40_000_000n, '10 percent of the 40 percent at the start');
  assert.equal(u.last, 54); assert.equal(u.rows.length, 55);
  assert.equal(u.rows.at(-1)!.total, u.supply);
  assert.equal(u.rows.reduce((n, r) => n + r.added, 0n), u.supply);
  assert.ok(u.rows.every((r) => r.added >= 0n));
  assert.equal(u.rows[12]!.byGroup[1], 0n, 'nothing for the team during the cliff');
  assert.equal(u.rows[13]!.byGroup[1], 200_000_000n / 36n, 'the first part one month after it');
  const odd = unlock('1000001', [{ name: 'A', percent: '33.33', start: '', cliff: '', months: '7' }, { name: 'B', percent: '66.67', start: '5', cliff: '3', months: '0' }]) as Unlock;
  assert.equal(odd.rows.at(-1)!.total, 1000001n); assert.equal(odd.rows[3]!.byGroup[1], odd.groups[1]!.tokens);
});
test('unlock: percents that do not add up to 100 are refused with the difference', () => {
  const g = (p: string) => ({ name: 'A', percent: p, start: '0', cliff: '0', months: '12' });
  const bad = (l: string[], s = '1000') => (unlock(s, l.map(g)) as { problems: string[] }).problems;
  assert.match(bad(['60', '30'])[0]!, /add up to 90 percent.*10 percent is missing/);
  assert.match(bad(['60', '50.5'])[0]!, /add up to 110.5 percent.*take off 10.5 percent/);
  assert.match(bad(['100'], '0')[0]!, /total supply/);
  assert.match(bad(['x'])[0]!, /percent of the supply/);
  assert.match(bad([])[0]!, /at least one group/);
  assert.ok(!('problems' in unlock('1,000 000', [g('100')])), 'commas and spaces in the supply are fine');
  assert.match(bad(['100'], '12,50')[0]!, /total supply/, 'a decimal comma is never read as a bigger supply');
  assert.ok('problems' in unlock('1000', [{ ...g('100'), cliff: '121' }]) && 'problems' in unlock('1000', [{ ...g('100'), months: '-1' }]));
});
test('unlock: the CSV has a row a month and no cell a spreadsheet runs as a formula', () => {
  const q = new URLSearchParams('supply=100&n1==HYPERLINK("x")&p1=100&m1=2');
  const csv = unlockCsv(unlock('100', readGroups(q)) as Unlock).trim().split('\r\n');
  assert.equal(csv.length, 4); assert.ok(csv[0]!.includes(`"'=HYPERLINK(""x"") in all"`));
  assert.equal(csv[3], '2,50,100,100,100');
});

test('a plan is worked out from its inputs only; bad inputs make none; unknown inputs are dropped', () => {
  const day = '2026-12-24';
  const r = planFrom('launch-readiness', `${query(all('yes', { audit: 'no' }))}&evil=1`, day)!;
  assert.match(r.title, /^Launch readiness check: \d+ of 100$/); assert.ok(!r.query.includes('evil')); assert.ok(r.lines.some((l) => l.includes('outside audit')));
  const t = planFrom('launch-timeline', 'date=2027-06-30&scope=audit&scope=legal', day)!;
  assert.equal(t.query, 'date=2027-06-30&scope=legal&scope=audit'); assert.ok(t.lines.length > 5);
  const u = planFrom('unlock-schedule', EXAMPLE, day)!;
  assert.ok(u.title.includes('1,000,000,000 tokens over 54 months') && u.lines.some((l) => l === 'Month 54: 100% of the supply unlocked'));
  for (const [a, b] of [['nope', EXAMPLE], ['unlock-schedule', 'supply=1'], ['launch-timeline', ''], ['launch-readiness', null], ['unlock-schedule', 'x'.repeat(3001)]]) assert.equal(planFrom(a, b, day), null);
  for (const p of [r, t, u]) { assert.deepEqual(planFrom(p.tool, p.query, day), p, 'the kept query gives the same plan'); const s = new URL(sendPath(p), 'https://x.test'); assert.equal(s.searchParams.get('inputs'), p.query); }
});
test('the largest plan of each tool fits the limits the database keeps (40 lines of 240 characters, 8,000 bytes)', () => {
  const big = new URLSearchParams({ supply: '999999999999999' });
  for (let i = 1; i <= MAX_GROUPS; i++) for (const [k, v] of [['n', 'x'.repeat(40)], ['p', '10'], ['u', '0'], ['c', '120'], ['m', '120']]) big.set(`${k}${i}`, v!);
  const plans = [planFrom('launch-readiness', query(all('no'))), planFrom('launch-timeline', `date=${new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10)}&scope=${ALL.join(',')}`), planFrom('unlock-schedule', big.toString())];
  assert.equal(plans.length, TOOLS.length);
  for (const p of plans) { assert.ok(p); assert.ok(p.lines.length <= 40 && p.lines.every((l) => l.length <= 240) && p.title.length <= 160 && p.query.length <= 3000 && JSON.stringify(p).length < 8000, p.title); }
});
test('the address is read with limits', () => { assert.equal(toParams({ a: 'x'.repeat(500), b: ['1', '2'], c: undefined }).toString(), `a=${'x'.repeat(200)}&b=1&b=2`); });
test('no tool speaks of a price, a value or a return', () => {
  const text = JSON.stringify([QUESTIONS, SCOPE, TOOLS, planFrom('unlock-schedule', EXAMPLE), planFrom('launch-timeline', 'date=2027-06-30', '2026-12-24')]);
  assert.ok(!/\b(price|worth|profit|returns?|listing|market cap)\b/i.test(text));
});
