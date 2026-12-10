import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, move } from '../src/campaign.js';
import { routeCost } from '../src/chapters.js';

const act = (s, type, fields) => move(s, { type, ...fields });
const fix = s => act(act(s, 'device', { id: s.layout.brokenId }), 'address', { address: s.layout.fixed });
const answer = (s, id) => act(s, 'answer', { id });
const correctArea = s => s.layout.area.choices.find(c => c.detail === s.layout.area.target);
const sortedRoutes = s => [...s.layout.routes].sort((a,b) => routeCost(a) - routeCost(b));

test('subnet repair clears chapter one but cannot skip the campaign', () => {
  const start = begin(24);
  assert.equal(act(start, 'next'), start);
  const repair = act(start, 'device', { id: start.layout.brokenId });
  const duplicate = start.layout.devices.find(d => d.id === 'host').address;
  const wrong = act(repair, 'address', { address: duplicate });
  assert.match(wrong.feedback, /already in use/);
  assert.equal(wrong.fuses, 2);
  const cleared = act(wrong, 'address', { address: start.layout.fixed });
  assert.equal(cleared.phase, 'cleared');
  assert.equal(cleared.score, undefined);
  assert.equal(act(cleared, 'next').level, 1);
  assert.equal(act(cleared, 'next').fuses, 2);
});

test('the linked routers need matching area IDs', () => {
  const start = act(fix(begin(81)), 'next');
  const other = start.layout.area.choices.find(c => c !== correctArea(start));
  const wrong = answer(start, other.id);
  assert.equal(wrong.phase, 'question');
  assert.equal(wrong.fuses, 2);
  assert.match(wrong.feedback, /match/i);
  assert.equal(act(wrong, 'next'), wrong);
  assert.equal(answer(wrong, correctArea(wrong).id).phase, 'cleared');
});

test('the finale selects minimum cumulative cost, not the fewest hops', () => {
  let start = begin(0);
  for (let seed = 1; seed < 100 && sortedRoutes(start)[0].id === 'direct'; seed++) start = begin(seed);
  assert.notEqual(sortedRoutes(start)[0].id, 'direct');
  const area = act(fix(start), 'next');
  const final = act(answer(area, correctArea(area).id), 'next');
  assert.equal(answer(final, 'unknown'), final);
  const wrong = answer(final, 'direct');
  assert.match(wrong.feedback, /cost \d+/i);
  assert.equal(wrong.fuses, 2);
  const solved = answer(wrong, sortedRoutes(final)[0].id);
  assert.equal(solved.phase, 'finished');
  assert.equal(solved.score, 100);
  assert.equal(act(solved, 'next'), solved);
});

test('hints cost 25 chapter points once per chapter; replay resets the run', () => {
  const hinted = act(act(begin(13), 'hint'), 'hint');
  const area = act(fix(hinted), 'next');
  assert.equal(area.hinted, false);
  const helped = act(act(area, 'hint'), 'hint');
  assert.match(helped.feedback, /area ID/i);
  const final = act(answer(helped, correctArea(helped).id), 'next');
  const solved = answer(final, sortedRoutes(final)[0].id);
  assert.deepEqual(solved.results, [75, 75, 100]);
  assert.equal(solved.score, 83);
  assert.equal(act(solved, 'hint'), solved);
  assert.deepEqual(act(solved, 'replay'), begin(14));
});
