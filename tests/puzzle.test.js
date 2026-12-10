import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, move } from '../src/puzzle.js';

const diagnose = () => move(begin(), { type: 'device', id: 'cousin' });
const fix = (state, address = '192.168.1.12') => move(state, { type: 'address', address });

test('selecting a connected laptop stays on step one', () => {
  const state = move(begin(), { type: 'device', id: 'host' });
  assert.equal(state.phase, 'diagnose');
  assert.match(state.feedback, /already/i);
});

test('an address on the wrong subnet allows a retry', () => {
  const wrong = fix(diagnose(), '192.168.2.20');
  assert.equal(wrong.phase, 'repair');
  assert.match(wrong.feedback, /different subnet/i);
  assert.equal(fix(wrong).score, 100);
});

test('a valid fix reconnects the cousin and awards points', () => {
  const solved = fix(diagnose());
  assert.equal(solved.phase, 'joined');
  assert.equal(solved.score, 100);
  assert.equal(solved.address, '192.168.1.12');
});

test('the hint lowers the score; replay clears state', () => {
  const helped = move(begin(), { type: 'hint' });
  const picked = move(helped, { type: 'device', id: 'cousin' });
  const solved = fix(picked);
  assert.equal(solved.score, 75);
  assert.equal(move(solved, { type: 'hint' }), solved);
  assert.deepEqual(move(solved, { type: 'replay' }), begin());
});

test('a correct address cannot bypass diagnosis', () => {
  const start = begin();
  assert.equal(fix(start), start);
});
