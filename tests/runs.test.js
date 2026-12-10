import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, move } from '../src/campaign.js';
import { routeCost } from '../src/chapters.js';

const act = (s, type, extra) => move(s, { type, ...extra });
const net = (address, cidr) => {
  const octets = address.split('.').map(Number);
  return [...octets.slice(0, 3), Math.floor(octets[3] / 2 ** (32 - cidr))].join('.');
};

test('seeds reproduce the whole run; replay generates a different run', () => {
  const a = begin(1234);
  assert.equal(a.seed, 1234);
  assert.deepEqual(a, begin(1234));
  const b = act(a, 'replay');
  assert.notEqual(a.seed, b.seed);
  assert.notDeepEqual(a.layout.devices, b.layout.devices);
  assert.deepEqual(b.results, []);
});

test('generated subnet, area and route puzzles have exactly one valid choice', () => {
  const brokenPositions = new Set();
  const cheapestRoutes = new Set();
  const masks = new Set();
  for (let seed = 0; seed < 512; seed++) {
    const s = begin(seed);
    const { devices, options, area, routes, cidr } = s.layout;
    assert.ok([26, 27, 28].includes(cidr));
    masks.add(cidr);
    const host = devices.find(d => d.id === 'host');
    const broken = devices.filter(d => net(d.address, cidr) !== net(host.address, cidr));
    assert.equal(broken.length, 1, `seed ${seed}`);
    brokenPositions.add(devices.indexOf(broken[0]));
    assert.equal(net(broken[0].address, 24), net(host.address, 24));
    assert.equal(options.filter(ip => net(ip, cidr) === net(host.address, cidr) && !devices.some(d => d.address === ip)).length, 1);
    assert.equal(area.choices.filter(choice => choice.detail === area.target).length, 1);
    const cheapest = Math.min(...routes.map(routeCost));
    const winners = routes.filter(route => routeCost(route) === cheapest);
    assert.equal(winners.length, 1);
    cheapestRoutes.add(winners[0].id);
  }
  assert.ok(brokenPositions.size > 1);
  assert.ok(cheapestRoutes.size > 1);
  assert.equal(masks.size, 3);
});

test('wrong answers blow fuses, hints do not, and a failed run locks until replay', () => {
  const start = begin(42);
  const hint = act(start, 'hint');
  assert.equal(hint.fuses, 3);
  let s = hint;
  for (let i = 0; i < 3; i++) s = act(s, 'device', { id: 'host' });
  assert.equal(s.fuses, 0);
  assert.equal(s.phase, 'failed');
  assert.equal(act(s, 'next'), s);
  assert.equal(act(s, 'replay').fuses, 3);
});
