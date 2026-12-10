import { chapters, routeCost } from './chapters.js';
import { makeLayout } from './run-layout.js';

export const FUSES = 3;
export const WRONG_ANSWER_POINTS = 50;
export const RUSH_MS = 15_000;
export function begin(seed = Math.floor(Math.random() * 4294967296)) {
  seed >>>= 0;
  return { seed, layout: makeLayout(seed), fuses: FUSES, level: 0, phase: 'diagnose', results: [], penalty: 0, timePenalty: 0, hinted: false, feedback: '' };
}

const chapterScore = state => state.hinted ? 75 : 100;
const clear = state => ({ ...state, phase: 'cleared', results: [...state.results, chapterScore(state)], feedback: '' });
function mistake(state, feedback, wrongAnswer = true) {
  const fuses = state.fuses - 1;
  const penalty = state.penalty + (wrongAnswer ? WRONG_ANSWER_POINTS : 0);
  return { ...state, fuses, penalty, feedback: wrongAnswer ? `${feedback} −${WRONG_ANSWER_POINTS} points.` : feedback,
    phase: fuses === 0 ? 'failed' : state.phase };
}

export const isAnswerPhase = phase => ['diagnose', 'repair', 'room-puzzle', 'question', 'join', 'outage'].includes(phase);
export function answerTimePenalty(ms) {
  return Number.isFinite(ms) ? Math.min(5, Math.max(0, Math.floor((ms - 5_000) / 5_000))) : 0;
}

export function move(state, action) {
  const next = advance(state, action);
  if (!isAnswerPhase(state.phase) || next.phase === state.phase || next.fuses !== state.fuses || action.type === 'replay') return next;
  const timePenalty = state.timePenalty + answerTimePenalty(action.elapsedMs);
  return next.phase === 'finished' ? { ...next, timePenalty, score: Math.max(0, next.score - timePenalty) } : { ...next, timePenalty };
}

function advance(state, action) {
  if (action.type === 'replay') return begin((state.seed + 1) >>> 0);
  if (state.phase === 'failed' || state.phase === 'finished') return state;
  if (state.phase === 'room-select') {
    if (action.type === 'room' && Object.hasOwn(state.layout.rooms, action.id)) {
      return { ...state, phase: 'room-puzzle', room: action.id, feedback: '' };
    }
    return state;
  }
  if (state.phase === 'room-puzzle') {
    const room = state.layout.rooms[state.room];
    if (action.type !== 'room-answer' || !room.options.includes(action.value)) return state;
    if (action.value !== room.target) return mistake(state, state.room === 'basement'
      ? 'The client port and host port are still in different VLANs.' : 'That A record doesn’t point to the host’s reachable IPv4 address.');
    return { ...state, phase: 'room-cleared', memory: room.memory, feedback: '' };
  }
  if (state.phase === 'cleared' || state.phase === 'room-cleared') {
    if (action.type !== 'next') return state;
    if (state.level === 0 && state.phase === 'cleared') return { ...state, phase: 'room-select', feedback: '' };
    const level = state.level + 1;
    return { ...state, level, phase: level === 3 ? 'ping' : 'question', hinted: false, feedback: '' };
  }
  const { layout, level } = state;
  if (state.phase === 'ping' && action.type === 'ping') {
    return { ...state, phase: 'join', feedback: '' };
  }
  if (state.phase === 'join' && action.type === 'join' && layout.boss.options.includes(action.address)) {
    if (action.address !== layout.boss.virtualIp) return mistake(state, action.address === layout.boss.lanIp
      ? 'That’s the home LAN address. Use the host’s virtual LAN address from the buddy list.'
      : 'That virtual address belongs to your friend, not the host.');
    return { ...state, phase: 'outage', feedback: '' };
  }
  if (state.phase === 'outage') {
    if (action.type === 'rush' && !state.rushUsed) return { ...state, rushing: true, rushUsed: true, feedback: '' };
    if (action.type === 'timeout' && state.rushing) {
      return mistake({ ...state, rushing: false }, 'Time’s up. If you have a fuse left, you can retry without the clock.', false);
    }
    if (action.type === 'answer') {
      const choice = layout.routes.find(item => item.id === action.id);
      if (!choice) return state;
      if (choice.id === 'attic') return mistake(state, 'The attic link is down. Its cost no longer matters.');
      const cost = routeCost(choice);
      const available = layout.routes.filter(item => item.id !== 'attic');
      if (cost !== Math.min(...available.map(routeCost))) return mistake(state, `That live path costs ${cost}. Another live path is cheaper.`);
      const results = [...state.results, chapterScore(state)];
      const score = Math.max(0, Math.round(results.reduce((sum, points) => sum + points, 0) / results.length) - state.penalty);
      return { ...state, phase: 'finished', rushing: false, route: choice, results, score, feedback: '' };
    }
  }
  if (action.type === 'hint') {
    const feedback = level === 0
      ? `A /${layout.cidr} uses blocks of ${layout.blockSize}. The host subnet is ${layout.prefix}.${layout.network}/${layout.cidr}; usable last octets are ${layout.network + 1}–${layout.network + layout.blockSize - 2}.`
      : state.phase === 'ping' ? 'Check whether the host replies before trying to join.'
      : state.phase === 'join' ? 'Use the Host row’s virtual IP, not the address of your friend or the home LAN.' : chapters[level].hint;
    return { ...state, hinted: true, feedback };
  }
  if (state.phase === 'diagnose' && action.type === 'device') {
    if (action.id === layout.brokenId) return { ...state, phase: 'repair', feedback: '' };
    if (layout.devices.some(device => device.id === action.id)) return mistake(state, 'That laptop is already on the host’s subnet.');
  }
  if (state.phase === 'repair' && action.type === 'address' && layout.options.includes(action.address)) {
    if (Math.floor(Number(action.address.split('.').at(-1)) / layout.blockSize) * layout.blockSize !== layout.network) return mistake(state, 'That address is still on a different subnet.');
    if (action.address !== layout.fixed) return mistake(state, 'That address is already in use. Two laptops can’t share it.');
    return { ...clear(state), address: action.address };
  }
  if (state.phase !== 'question' || action.type !== 'answer') return state;
  if (level === 1) {
    const choice = layout.area.choices.find(item => item.id === action.id);
    if (!choice) return state;
    if (choice.detail !== layout.area.target) return mistake(state, 'The area IDs don’t match. Check the spare-room router.');
    return clear(state);
  }
  const choice = layout.routes.find(item => item.id === action.id);
  if (!choice) return state;
  const cost = routeCost(choice);
  if (cost !== Math.min(...layout.routes.map(routeCost))) return mistake(state, `That path has cost ${cost}. Another path has a lower total.`);
  return { ...clear(state), route: choice };
}
