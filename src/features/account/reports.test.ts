import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changeText, figureText, numText, plot, series, sourceText, type Figure, type Report } from './reports.ts';

const fig = (label: string, value: string, unit = 'members'): Figure => ({ id: label, label, value, unit, source_url: null, source_note: 'Counted by hand' });
const rep = (week_start: string, ...figures: Figure[]): Report => ({ id: week_start, week_start, status: 'published', summary: 's', next_steps: 'n', published_at: null, figures, corrections: [] });

test('numbers are grouped and keep every decimal', () => {
  assert.equal(numText('1234567.000001'), '1,234,567.000001');
  assert.equal(numText('-1250'), '-1,250');
  assert.equal(figureText({ value: '3.5', unit: '%' }), '3.5%');
  assert.equal(figureText({ value: '999999999999999', unit: 'views' }), '999,999,999,999,999 views');
});
test('the change against the week before, in words, exact', () => {
  const r = [rep('2026-03-16', fig('Members', '1290'), fig('Engagement', '3.6', 'percent'), fig('New', '1'), fig('Same', '5')), rep('2026-03-09', fig('members', '1250'), fig('Engagement', '3.9', 'percent'), fig('Same', '5')), rep('2026-02-09', fig('Members', '1000'))];
  assert.equal(changeText(r, 0, r[0]!.figures[0]!), 'Up 40 (3.2%) since last week');
  assert.equal(changeText(r, 0, r[0]!.figures[1]!), 'Down 0.3 points since last week');
  assert.equal(changeText(r, 0, r[0]!.figures[2]!), 'First week of this figure');
  assert.equal(changeText(r, 0, r[0]!.figures[3]!), 'No change since last week');
  assert.equal(changeText(r, 1, r[1]!.figures[0]!), 'Up 250 (25%) since the week of February 9, 2026');
  assert.equal(changeText([rep('2026-03-16', fig('A', '4')), rep('2026-03-09', fig('A', '0'))], 0, fig('A', '4')), 'Up 4 since last week');
});
test('a line needs the same name and unit, runs oldest first and stays in its box', () => {
  const r = [rep('2026-03-16', fig('Members', '30')), rep('2026-03-09', fig('Members', '10')), rep('2026-03-02', fig('Members', '5', 'percent')), rep('2026-02-23', fig('Members', '20'))];
  const s = series(r, 0, r[0]!.figures[0]!);
  assert.deepEqual(s.map((p) => p.value), ['20', '10', '30']);
  assert.deepEqual(plot(s, 300, 60), [{ x: 0, y: 30 }, { x: 200, y: 60 }, { x: 300, y: 0 }]);
  assert.deepEqual(plot([{ week: '2026-03-16', value: '5' }], 300, 60), [{ x: 150, y: 30 }]);
});
test('a source reads as its note, or the site of its link', () => {
  assert.equal(sourceText({ ...fig('A', '1'), source_note: null, source_url: 'https://www.example.test/a/b?c' }), 'example.test');
});
