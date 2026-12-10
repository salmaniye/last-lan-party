import './style.css';
import { begin, devices, move, options } from './puzzle.js';
import { connectLeaderboard } from './leaderboard.js';

const $ = id => document.getElementById(id);
const actions = $('actions');
const form = $('score-form');
const nickname = $('nickname');
const submit = form.querySelector('button');
const scoreStatus = $('score-status');
const scores = $('score-list');
const board = connectLeaderboard(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);
let state = begin();
let run = 0;

function text(tag, value, cls) {
  const element = document.createElement(tag);
  element.textContent = value;
  if (cls) element.className = cls;
  return element;
}
function button(label, action, secondary = false) {
  const element = text('button', label, secondary ? 'button secondary' : 'button');
  element.type = 'button';
  element.addEventListener('click', () => dispatch(action));
  return element;
}
function renderPhase() {
  const { phase, address, score } = state;
  const joined = phase === 'joined';
  $('signal').textContent = joined ? '3 / 3 CONNECTED' : '2 / 3 CONNECTED';
  $('devices').replaceChildren(...devices.map(device => {
    const cousin = device.id === 'cousin';
    const clickable = phase === 'diagnose';
    const tile = document.createElement(clickable ? 'button' : 'div');
    tile.className = `device${cousin && !joined ? ' offline' : ''}${cousin && phase === 'repair' ? ' selected' : ''}`;
    if (clickable) {
      tile.type = 'button';
      tile.addEventListener('click', () => dispatch({ type: 'device', id: device.id }));
    }
    tile.append(text('span', device.name, 'device-name'),
      text('span', `${cousin && joined ? address : device.address}/24`, 'device-address'),
      text('span', cousin && joined ? 'Joined' : device.status, 'device-status'));
    return tile;
  }));
  actions.replaceChildren();
  if (phase === 'diagnose') {
    $('step').textContent = '01 / Pick the laptop to fix';
    $('details').textContent = 'Compare the three addresses with the host’s address.';
  } else if (phase === 'repair') {
    $('step').textContent = '02 / Choose a replacement IP';
    $('details').textContent = 'Pick an unused address on the same subnet as your laptop.';
    for (const option of options) actions.append(button(option, { type: 'address', address: option }));
  } else {
    $('step').textContent = 'All players joined';
    $('details').textContent = 'Your cousin’s new address is on the same subnet as the host: 192.168.1.0/24.';
  }
  if (!joined) actions.append(button('Hint (−25 points)', { type: 'hint' }, true));
  $('ending').hidden = !joined;
  $('score').textContent = joined ? `SCORE · ${score} / 100` : '';
  $('leaderboard').hidden = !joined || !board;
}

async function refreshScores(forRun) {
  const rows = await board.list();
  if (forRun === run) scores.replaceChildren(...rows.map(row => text('li', `${row.nickname} · ${row.score}`)));
}
async function openScoreboard(forRun) {
  scoreStatus.textContent = 'Loading scores…';
  try {
    await refreshScores(forRun);
    if (forRun === run && scoreStatus.textContent === 'Loading scores…') scoreStatus.textContent = '';
  } catch {
    if (forRun === run && scoreStatus.textContent === 'Loading scores…') scoreStatus.textContent = 'Couldn’t load the shared scores.';
  }
}
function dispatch(action) {
  const previous = state.phase;
  state = move(state, action);
  if (previous !== state.phase) {
    renderPhase();
    (state.phase === 'joined' ? $('memory-title') : $('step')).focus();
  }
  if (action.type === 'replay') {
    run++;
    form.reset();
    nickname.disabled = submit.disabled = false;
    scores.replaceChildren();
    scoreStatus.textContent = '';
  } else if (previous !== 'joined' && state.phase === 'joined' && board) {
    void openScoreboard(run);
  }
  $('feedback').textContent = state.feedback;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!board || state.phase !== 'joined' || submit.disabled || !form.reportValidity()) return;
  const forRun = run;
  nickname.disabled = submit.disabled = true;
  scoreStatus.textContent = 'Saving…';
  try {
    await board.submit(nickname.value, state.score);
  } catch {
    if (forRun === run) {
      nickname.disabled = submit.disabled = false;
      scoreStatus.textContent = 'Couldn’t confirm the score was saved.';
    }
    return;
  }
  if (forRun !== run) return;
  scoreStatus.textContent = 'Score saved.';
  try {
    await refreshScores(forRun);
  } catch {
    if (forRun === run) scoreStatus.textContent = 'Score saved. Couldn’t refresh the list.';
  }
});
$('replay').addEventListener('click', () => dispatch({ type: 'replay' }));
renderPhase();
