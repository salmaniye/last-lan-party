import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, move } from '../src/campaign.js';
import { routeCost } from '../src/chapters.js';

const act = (s, type, fields) => move(s, { type, ...fields });
const fix = s => act(act(s, 'device', { id: s.layout.brokenId }), 'address', { address: s.layout.fixed });
const answer = (s, id) => act(s, 'answer', { id });
const correctArea = s => s.layout.area.choices.find(c => c.detail === s.layout.area.target);
const sortedRoutes = s => [...s.layout.routes].sort((a,b) => routeCost(a) - routeCost(b));
const openBoss = s => act(answer(s, sortedRoutes(s)[0].id), 'next');
const enterReroute = s => act(act(s, 'ping'), 'join', { address: s.layout.boss.virtualIp });
const availableRoute = s => sortedRoutes(s).find(route => route.id !== 'attic');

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

test('the routing chapter selects minimum cumulative cost, not the fewest hops', () => {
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
  assert.equal(solved.phase, 'cleared');
  assert.equal(solved.score, undefined);
  assert.equal(act(solved, 'next').phase, 'ping');
});

test('the boss requires a ping before the virtual IP joins the friend', () => {
  const area = act(fix(begin(42)), 'next');
  const boss = openBoss(act(answer(area, correctArea(area).id), 'next'));
  const { virtualIp, lanIp } = boss.layout.boss;
  assert.equal(act(boss, 'join', { address: virtualIp }), boss);
  const pinged = act(boss, 'ping');
  assert.equal(pinged.phase, 'join');
  assert.equal(pinged.fuses, 3);
  const wrong = act(pinged, 'join', { address: lanIp });
  assert.equal(wrong.phase, 'join');
  assert.equal(wrong.fuses, 2);
  assert.equal(act(wrong, 'join', { address: virtualIp }).phase, 'outage');
});

test('the attic outage excludes a down path even when it was the cheapest', () => {
  let start = begin(0);
  for (let seed = 1; seed < 100 && sortedRoutes(start)[0].id !== 'attic'; seed++) start = begin(seed);
  assert.equal(sortedRoutes(start)[0].id, 'attic');
  const area = act(fix(start), 'next');
  const outage = enterReroute(openBoss(act(answer(area, correctArea(area).id), 'next')));
  const wrong = answer(outage, 'attic');
  assert.equal(wrong.fuses, 2);
  assert.match(wrong.feedback, /down/i);
  const won = answer(wrong, availableRoute(wrong).id);
  assert.equal(won.phase, 'finished');
  assert.equal(won.route.id, availableRoute(wrong).id);
  assert.equal(won.score, 100);
});

test('an optional rush can time out once and leaves an untimed retry', () => {
  const area = act(fix(begin(42)), 'next');
  const outage = enterReroute(openBoss(act(answer(area, correctArea(area).id), 'next')));
  assert.equal(act(outage, 'timeout'), outage);
  const rush = act(outage, 'rush');
  assert.equal(rush.rushing, true);
  const retry = act(rush, 'timeout');
  assert.equal(retry.fuses, 2);
  assert.equal(retry.rushing, false);
  assert.equal(act(retry, 'timeout'), retry);
  assert.equal(act(retry, 'rush'), retry);
  assert.equal(answer(retry, availableRoute(retry).id).phase, 'finished');
});

test('hints cost 25 chapter points once per chapter; replay resets the run', () => {
  const hinted = act(act(begin(13), 'hint'), 'hint');
  const area = act(fix(hinted), 'next');
  assert.equal(area.hinted, false);
  const helped = act(act(area, 'hint'), 'hint');
  assert.match(helped.feedback, /area ID/i);
  const final = act(answer(helped, correctArea(helped).id), 'next');
  const outage = enterReroute(openBoss(final));
  const solved = answer(outage, availableRoute(outage).id);
  assert.deepEqual(solved.results, [75, 75, 100, 100]);
  assert.equal(solved.score, 88);
  assert.equal(act(solved, 'hint'), solved);
  assert.deepEqual(act(solved, 'replay'), begin(14));
});
