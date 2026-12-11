import './style.css';
import { begin, move, FUSES, RUSH_MS, isAnswerPhase, answerTimePenalty } from './campaign.js';
import { chapters, routeCost } from './chapters.js';
import { connectLeaderboard } from './leaderboard.js';

const $ = id => document.getElementById(id);
const actions = $('actions');
const form = $('score-form');
const nickname = $('nickname');
const submit = form.querySelector('button');
const scoreStatus = $('score-status');
const scores = $('score-list');
const board = connectLeaderboard(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);
const seed = new URLSearchParams(location.search).get('seed');
let state = begin(/^\d{1,10}$/.test(seed ?? '') && Number(seed) <= 0xffffffff ? Number(seed) : undefined);
let run = 0;
let rushDeadline = 0;
let rushClock;
let answerStarted = 0;
let answerClock;
const answerTimer = $('answer-timer');
function syncAnswerClock() {
  clearInterval(answerClock);
  answerTimer.hidden = !isAnswerPhase(state.phase);
  if (answerTimer.hidden) return;
  answerStarted = performance.now();
  const tick = () => {
    const ms = performance.now() - answerStarted;
    answerTimer.textContent = `ANSWER TIME ${Math.floor(ms / 1000)}s · −${answerTimePenalty(ms)} PTS IF CORRECT NOW`;
  };
  tick();
  answerClock = setInterval(tick, 250);
}

function updateRun() {
  $('run-seed').textContent = `RUN #${state.seed}`;
  $('run-penalty').textContent = `WRONG ANSWER PENALTY: −${state.penalty} PTS`;
  const fuses = `FUSES ${state.fuses} / ${FUSES}`;
  if ($('run-fuses').textContent !== fuses) $('run-fuses').textContent = fuses;
  const url = new URL(location.href);
  if (url.searchParams.get('seed') !== String(state.seed)) {
    url.searchParams.set('seed', state.seed);
    history.replaceState(null, '', url);
  }
}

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
function icon(cls) {
  const element = text('span', '', cls);
  element.setAttribute('aria-hidden', 'true');
  return element;
}
function renderProgress() {
  const items = chapters.map((chapter, index) => {
    const cleared = index < state.results.length;
    const current = index === state.level && state.phase !== 'finished';
    const item = text('li', '', cleared ? 'chapter cleared' : current ? 'chapter current' : 'chapter');
    if (current) item.setAttribute('aria-current', 'step');
    item.append(text('span', `0${index + 1} / ${cleared ? 'Cleared' : current ? 'In play' : 'Locked'}`, 'label'),
      text('strong', chapter.topic));
    return item;
  });
  $('chapters').replaceChildren(...items);
}

function renderLan(cleared) {
  const tiles = state.layout.devices.map(device => {
    const broken = device.id === state.layout.brokenId;
    const tile = state.phase === 'diagnose'
      ? button('', { type: 'device', id: device.id }) : text('div', '');
    tile.className = `device${broken && state.phase === 'repair' ? ' offline selected' : ''}`;
    tile.append(icon('laptop-icon'), text('span', device.name),
      text('span', `${broken && cleared ? state.address : device.address}/${state.layout.cidr}`, 'data'),
      text('span', device.id === 'host' ? 'Hosting' : cleared ? 'Joined' : broken && state.phase === 'repair' ? 'Can’t join' : 'Client', 'device-status'));
    return tile;
  });
  const network = text('div', '', 'devices');
  network.append(...tiles);
  $('scene').append(network);
}

function renderLink(cleared) {
  const area = state.layout.area.target;
  const link = text('div', '', 'router-link');
  function router(name, area) {
    const tile = text('div', '', 'device router');
    tile.append(icon('router-icon'), text('strong', name), text('span', area, 'data'));
    return tile;
  }
  link.append(router('Spare-room router', `Area ID ${area}`),
    text('span', 'Direct link', 'cable label'),
    router('Attic router', cleared ? `Area ID ${area}` : 'Area not set'));
  $('scene').append(link);
}

function routeCard(choice, finished, down = false) {
  const card = finished ? text('div', '') : button('', { type: 'answer', id: choice.id });
  card.className = `route${finished ? ' selected' : ''}${down ? ' link-down' : ''}`;
  const path = text('span', '', 'route-path');
  choice.stops.forEach((stop, index) => {
    if (index) {
      const cost = text('span', '', 'route-cost');
      const value = text('span', String(choice.costs[index - 1]));
      value.setAttribute('aria-hidden', 'true');
      cost.append(text('span', `Cost ${choice.costs[index - 1]}`, 'sr-only'), value);
      path.append(cost);
    }
    path.append(text('span', stop, 'route-stop'));
  });
  card.append(text('strong', `${choice.label}${down ? ' · link down' : ''}`), path);
  if (down || finished) path.append(icon('route-packet'));
  return card;
}

function renderBoss(phase) {
  const { virtualIp, lanIp } = state.layout.boss;
  const window = text('div', '', 'buddy-window');
  window.append(text('div', '●  Virtual LAN  /  summer_world', 'buddy-bar'));
  const peers = text('ul', '', 'buddy-list');
  for (const [name, status, color] of [
    [`Host · virtual IP ${virtualIp}`, 'Direct tunnel', 'direct'],
    ['blockkid_07', phase === 'outage' ? 'Tunnel interrupted' : 'Relayed tunnel', phase === 'outage' ? 'offline' : 'relayed'],
  ]) {
    const row = text('li', '', `buddy-row ${color}`);
    row.append(icon('buddy-dot'), text('strong', name), text('span', status, 'label'));
    peers.append(row);
  }
  const chat = phase === 'ping' ? '[blockkid_07] im in hamachi. can you see the world?'
    : phase === 'join' ? '[blockkid_07] the server list is still empty'
    : '[blockkid_07] you still never put a roof on this—  [connection lost]';
  window.append(peers, text('p', chat, 'buddy-chat'));
  $('scene').append(window);

  if (phase === 'ping') {
    $('step').textContent = '01 / PING IT!';
    $('details').textContent = 'Check whether your friend can reach the host over the virtual LAN.';
    actions.append(button('Send ping', { type: 'ping' }));
  } else if (phase === 'join') {
    $('step').textContent = '02 / JOIN BY IP!';
    $('details').textContent = `The host’s home LAN IP is ${lanIp}. Which IP should your remote friend enter for Direct Connect?`;
    const ping = text('div', '', 'ping-result');
    ping.append(icon('echo-packet'), text('strong', 'Echo reply received'),
      text('span', 'The host is reachable. That doesn’t prove the game port is open or that LAN discovery works.'));
    $('scene').append(ping);
    for (const address of state.layout.boss.options) actions.append(button(address, { type: 'join', address }));
  } else {
    $('step').textContent = '03 / REROUTE!';
    $('details').textContent = 'Direct Connect worked, then the attic link dropped. Pick the lowest-total-cost path that’s still up.';
    const routes = text('div', '', 'routes boss-routes');
    routes.append(...state.layout.routes.map(choice => routeCard(choice, false, choice.id === 'attic')));
    $('scene').append(routes);
    if (!state.rushUsed) actions.append(button('Optional: 15-second rush (timeout burns a fuse)', { type: 'rush' }, true));
    if (state.rushing) {
      const timer = text('p', '', 'rush-timer label');
      timer.id = 'rush-timer';
      timer.setAttribute('role', 'timer');
      timer.setAttribute('aria-live', 'off');
      actions.append(timer);
    }
  }
}

function renderRoom() {
  const { phase, room, layout, memory } = state;
  $('scene-label').textContent = 'BONUS / THE OTHER WING';
  $('signal').textContent = phase === 'room-cleared' ? 'Recovered' : 'Repair needed';
  $('chapter-title').textContent = 'The other wing';
  $('story').textContent = 'You hear someone yell up the stairs: “wait, my old build is still in there.”';
  if (phase === 'room-select') {
    $('step').textContent = 'Which room will you fix?';
    $('details').textContent = 'Recover one piece of the old world this run.';
    actions.append(button('Basement switch · VLANs', { type: 'room', id: 'basement' }),
      button('Spare-room server · DNS', { type: 'room', id: 'server' }));
    return;
  }
  const data = layout.rooms[room];
  if (phase === 'room-cleared') {
    $('step').textContent = `Recovered: ${memory}`;
    $('details').textContent = room === 'basement' ? 'The two access ports are now on the same VLAN. Frames can pass between them.'
      : 'The A record now resolves the old hostname to the host’s IPv4 address.';
    const link = text('div', 'Client → Host · Connection restored', 'ping-result');
    link.append(icon('echo-packet'));
    $('scene').append(link);
    actions.append(button('Continue to chapter 2', { type: 'next' }));
    return;
  }
  const panel = text('div', '', 'buddy-window');
  const clue = text('ul', '', 'buddy-list');
  if (room === 'basement') {
    $('step').textContent = 'Fix the basement VLAN';
    $('details').textContent = 'Both laptops have valid IPs on the same subnet, but their access ports sit on different VLANs. Set the client port to the host port’s VLAN.';
    clue.append(text('li', `Host port 01 · VLAN ${data.target}`, 'buddy-row'), text('li', `Client port 02 · VLAN ${data.oldVlan}`, 'buddy-row'));
  } else {
    $('step').textContent = 'Fix the spare-room DNS record';
    $('details').textContent = 'Joining by IP works, but the old hostname points somewhere else. Set its A record to the host’s reachable address.';
    clue.append(text('li', `Host IPv4 · ${data.target} · reachable`, 'buddy-row'), text('li', `summer.home.arpa · A ${data.oldAddress}`, 'buddy-row'));
  }
  panel.append(text('div', room === 'basement' ? 'SWITCH / ACCESS PORTS' : 'DNS / WORLD DIRECTORY', 'buddy-bar'), clue);
  $('scene').append(panel);
  for (const value of data.options) actions.append(button(room === 'basement' ? `VLAN ${value}` : `A ${value}`, { type: 'room-answer', value }));
}

function renderPhase() {
  const { level, phase, score } = state;
  const chapter = chapters[level];
  const cleared = phase === 'cleared';
  const finished = phase === 'finished';
  const failed = phase === 'failed';
  const inRoom = phase.startsWith('room-');
  renderProgress();
  $('scene-label').textContent = chapter.scene;
  $('signal').textContent = failed ? 'Run lost' : level === 0 ? (cleared ? '3 / 3 connected' : '2 / 3 connected')
    : level === 1 ? (cleared ? 'Neighbors' : 'Link pending') : level === 2 ? (cleared ? 'Route found' : '3 paths found')
    : finished ? 'World online' : phase === 'outage' ? 'Attic link down' : 'Virtual LAN online';
  $('chapter-title').textContent = chapter.title;
  $('story').textContent = chapter.story;
  $('scene').replaceChildren();
  actions.replaceChildren();
  $('message').hidden = !cleared || !chapter.message;
  $('message').textContent = cleared ? chapter.message ?? '' : '';

  if (!failed && !inRoom && level === 0) renderLan(cleared);
  if (!failed && level === 1) renderLink(cleared);
  if (failed) {
    $('step').textContent = 'The network went dark';
    $('details').textContent = 'You used all three fuses. Start a new run for a different network.';
    actions.append(button('Roll a new run', { type: 'replay' }));
  } else if (inRoom) {
    renderRoom();
  } else if (cleared) {
    $('step').textContent = `Chapter cleared · ${state.results[level]} / 100`;
    $('details').textContent = level === 0 ? `The replacement address is unused and on ${state.layout.prefix}.${state.layout.network}/${state.layout.cidr}.`
      : level === 1 ? `Both ends use area ID ${state.layout.area.target}. The routers can now exchange routes.`
      : `Lowest total cost: ${routeCost(state.route)}. The local crew is in. One more friend is trying to join over the virtual LAN.`;
    actions.append(button(level === 0 ? 'Explore the other wing' : level === 2 ? 'Open the buddy list' : `Continue to chapter ${level + 2}`, { type: 'next' }));
  } else if (finished) {
    $('step').textContent = 'World server reached';
    $('details').textContent = `The new path has the lowest cost among working routes: ${state.route.costs.join(' + ')} = ${routeCost(state.route)}. Everyone meets at spawn.`;
    $('scene').append(routeCard(state.route, true));
  } else if (level === 3) {
    renderBoss(phase);
  } else if (phase === 'diagnose') {
    $('step').textContent = 'Pick the laptop to fix';
    $('details').textContent = `Use the host’s /${state.layout.cidr} mask to find which laptop is on a different network.`;
  } else if (phase === 'repair') {
    $('step').textContent = 'Choose a replacement IP';
    $('details').textContent = 'Pick an unused address on the same subnet as your laptop.';
    for (const address of state.layout.options) actions.append(button(address, { type: 'address', address }));
  } else {
    $('step').textContent = chapter.prompt;
    $('details').textContent = chapter.details;
    if (level === 1) {
      for (const { id, label, detail } of state.layout.area.choices) {
        actions.append(button(`${label} · ${detail}`, { type: 'answer', id }));
      }
    } else {
      const routes = text('div', '', 'routes');
      routes.append(...state.layout.routes.map(choice => routeCard(choice, false)));
      $('scene').append(routes);
    }
  }
  if (!inRoom && !cleared && !finished && !failed) {
    const hint = button('', { type: 'hint' }, true);
    hint.id = 'hint';
    actions.append(hint);
  }
  $('ending').hidden = !finished;
  $('postcard-memory').textContent = finished ? `RECOVERED FROM WORLD 001 · ${state.memory}` : '';
  $('score').textContent = finished ? `CAMPAIGN SCORE · ${score} / 100` : '';
  $('chapter-scores').replaceChildren(...(finished ? [
    ...state.results.map((points, index) => text('li', `${chapters[index].topic}: ${points} / 100`)),
    text('li', `Wrong answer penalty: −${state.penalty} points`),
    text('li', `Answer time penalty: −${state.timePenalty} points`),
  ] : []));
  $('leaderboard').hidden = !finished || !board;
}

function renderFeedback() {
  const hint = $('hint');
  if (hint) hint.textContent = state.hinted ? 'Show hint again' : 'Hint (−25 chapter points)';
  if ($('feedback').textContent !== state.feedback) $('feedback').textContent = state.feedback;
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
function syncRushClock(wasRushing) {
  if (state.phase !== 'outage' || !state.rushing) {
    clearInterval(rushClock);
    rushDeadline = 0;
    return;
  }
  if (wasRushing) return;
  rushDeadline = performance.now() + RUSH_MS;
  const tick = () => {
    const seconds = Math.max(0, Math.ceil((rushDeadline - performance.now()) / 1000));
    const timer = $('rush-timer');
    if (timer && timer.textContent !== `${seconds}s left`) timer.textContent = `${seconds}s left`;
    if (seconds === 0) dispatch({ type: 'timeout' });
  };
  rushClock = setInterval(tick, 100);
  tick();
}
function pulse(id, keyframes) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const element = $(id);
  for (const animation of element.getAnimations()) animation.cancel();
  element.animate(keyframes, { duration: 340, easing: 'ease-out' });
}
function dispatch(action) {
  const previous = state.phase;
  const wasRushing = state.rushing;
  const previousFuses = state.fuses;
  const previousTimePenalty = state.timePenalty;
  if (action.type !== 'replay' && rushDeadline && performance.now() >= rushDeadline) action = { type: 'timeout' };
  state = move(state, { ...action, elapsedMs: performance.now() - answerStarted });
  if (previous !== state.phase || action.type === 'replay') syncAnswerClock();
  if (previous !== state.phase || wasRushing !== state.rushing || action.type === 'replay') {
    renderPhase();
    (state.phase === 'finished' ? $('memory-title') : $('step')).focus();
  }
  syncRushClock(wasRushing);
  if (action.type === 'replay') {
    run++;
    form.reset();
    nickname.disabled = submit.disabled = false;
    scores.replaceChildren();
    scoreStatus.textContent = '';
  } else if (previous !== 'finished' && state.phase === 'finished' && board) {
    void openScoreboard(run);
  }
  updateRun();
  renderFeedback();
  if (state.fuses < previousFuses) {
    pulse('run-fuses', [{ transform: 'translateX(0)' }, { transform: 'translateX(-4px)', color: '#f7bd80' },
      { transform: 'translateX(3px)' }, { transform: 'translateX(0)' }]);
    pulse('feedback', [{ opacity: .55, transform: 'translateX(-3px)' }, { opacity: 1, transform: 'translateX(0)' }]);
  } else if (state.timePenalty > previousTimePenalty && !answerTimer.hidden) {
    pulse('answer-timer', [{ color: '#f7bd80' }, { color: 'inherit' }]);
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!board || state.phase !== 'finished' || submit.disabled || !form.reportValidity()) return;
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
const start = $('start-game');
const menuBoard = $('menu-board');
if (board) {
  menuBoard.hidden = false;
  let loading = false;
  menuBoard.addEventListener('toggle', async () => {
    if (!menuBoard.open || loading) return;
    loading = true;
    const status = $('menu-board-status');
    const list = $('menu-score-list');
    list.replaceChildren();
    status.textContent = 'Loading scores…';
    try {
      const rows = await board.list();
      list.replaceChildren(...rows.map(row => text('li', `${row.nickname} · ${row.score}`)));
      status.textContent = rows.length ? '' : 'No scores yet. Finish a run to leave the first one.';
    } catch {
      status.textContent = 'Couldn’t load scores. Close and reopen to try again.';
    } finally {
      loading = false;
    }
  });
}
start.addEventListener('click', () => {
  updateRun();
  renderPhase();
  renderFeedback();
  syncAnswerClock();
  $('start-menu').hidden = true;
  $('campaign').hidden = false;
  $('game-console').hidden = false;
  $('step').focus();
}, { once: true });
start.hidden = false;
