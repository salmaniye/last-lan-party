import { chapters } from './chapters.js';

export function makeLayout(seed) {
  let cursor = seed >>> 0;
  const pick = n => {
    cursor = (cursor + 0x6D2B79F5) >>> 0;
    let t = Math.imul(cursor ^ (cursor >>> 15), 1 | cursor);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return Math.floor(((t ^ (t >>> 14)) >>> 0) / 4294967296 * n);
  };
  const shuffle = items => {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = pick(i + 1);
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };

  const segment = seed % 250 + 1;
  const wrongSegment = (segment + pick(249)) % 250 + 1;
  const prefix = `192.168.${segment}`;
  const wrongPrefix = `192.168.${wrongSegment}`;
  const [hostOctet, friendOctet, cousinOctet, fixOctet] = shuffle(Array.from({ length: 20 }, (_, i) => i + 10));
  const brokenId = pick(2) === 0 ? 'friend' : 'cousin';
  const fixed = `${prefix}.${fixOctet}`;
  const targetArea = pick(8);
  const choices = shuffle([targetArea, (targetArea + 1) % 8, (targetArea + 3) % 8])
    .map(n => ({ id: `area-${n}`, label: `Area ${n}`, detail: `0.0.0.${n}` }));
  const winner = pick(3);
  const cheapest = 8 + pick(9);
  const otherTotals = shuffle([cheapest + 3 + pick(8), cheapest + 12 + pick(10)]);
  const routes = shuffle(chapters[2].choices.map((route, i) => {
    const total = i === winner ? cheapest : otherTotals.pop();
    const first = i === 0 ? total : 2 + pick(total - 3);
    return { ...route, costs: i === 0 ? [total] : [first, total - first] };
  }));
  const vlan = (segment % 8 + 1) * 10;
  const oldVlan = vlan + 10;
  const oldAddress = `${prefix}.99`;
  const rooms = {
    basement: { target: vlan, oldVlan, options: shuffle([vlan, oldVlan, vlan + 20]), memory: 'The half-built roller coaster' },
    server: { target: `${prefix}.${hostOctet}`, oldAddress, options: shuffle([`${prefix}.${hostOctet}`, oldAddress, `${prefix}.${friendOctet}`]), memory: 'The sign nobody will admit they wrote' },
  };
  return {
    rooms, prefix, brokenId, fixed,
    devices: shuffle([
      { id: 'host', name: 'Your laptop', address: `${prefix}.${hostOctet}` },
      { id: 'friend', name: 'Friend’s laptop', address: `${brokenId === 'friend' ? wrongPrefix : prefix}.${friendOctet}` },
      { id: 'cousin', name: 'Cousin’s laptop', address: `${brokenId === 'cousin' ? wrongPrefix : prefix}.${cousinOctet}` },
    ]),
    options: shuffle([fixed, `${wrongPrefix}.${fixOctet}`, `${prefix}.${hostOctet}`]),
    area: { target: `0.0.0.${targetArea}`, choices },
    routes,
    boss: {
      virtualIp: `198.18.${segment}.${hostOctet}`,
      lanIp: `${prefix}.${hostOctet}`,
      options: shuffle([`198.18.${segment}.${hostOctet}`, `${prefix}.${hostOctet}`, `198.18.${segment}.${friendOctet}`]),
    },
  };
}
