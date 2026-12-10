import { chapters, routeCost } from './chapters.js';
import { makeLayout } from './run-layout.js';

export const FUSES = 3;
export function begin(seed = Math.floor(Math.random() * 4294967296)) {
  seed >>>= 0;
  return { seed, layout: makeLayout(seed), fuses: FUSES, level: 0, phase: 'diagnose', results: [], hinted: false, feedback: '' };
}

const chapterScore = state => state.hinted ? 75 : 100;
const clear = state => ({ ...state, phase: 'cleared', results: [...state.results, chapterScore(state)], feedback: '' });
function mistake(state, feedback) {
  const fuses = state.fuses - 1;
  return { ...state, fuses, feedback, phase: fuses === 0 ? 'failed' : state.phase };
}

export function move(state, action) {
  if (action.type === 'replay') return begin((state.seed + 1) >>> 0);
  if (state.phase === 'failed' || state.phase === 'finished') return state;
  if (state.phase === 'cleared') {
    if (action.type !== 'next') return state;
    return { ...state, level: state.level + 1, phase: 'question', hinted: false, feedback: '' };
  }
  const { layout, level } = state;
  if (action.type === 'hint') {
    const feedback = level === 0
      ? `On this /24 LAN the first three numbers must match ${layout.prefix}. The last number can’t already be in use.`
      : chapters[level].hint;
    return { ...state, hinted: true, feedback };
  }
  if (state.phase === 'diagnose' && action.type === 'device') {
    if (action.id === layout.brokenId) return { ...state, phase: 'repair', feedback: '' };
    if (layout.devices.some(device => device.id === action.id)) return mistake(state, 'That laptop is already on the host’s subnet.');
  }
  if (state.phase === 'repair' && action.type === 'address' && layout.options.includes(action.address)) {
    if (!action.address.startsWith(`${layout.prefix}.`)) return mistake(state, 'That address is still on a different subnet.');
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
  const results = [...state.results, chapterScore(state)];
  const score = Math.round(results.reduce((sum, points) => sum + points, 0) / chapters.length);
  return { ...state, phase: 'finished', route: choice, results, score, feedback: '' };
}
