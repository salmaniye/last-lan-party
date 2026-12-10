export const devices = [
  { id: 'host', name: 'Your laptop', address: '192.168.1.10', status: 'Hosting' },
  { id: 'friend', name: 'Friend’s laptop', address: '192.168.1.11', status: 'Joined' },
  { id: 'cousin', name: 'Cousin’s laptop', address: '192.168.2.12', status: 'Can’t join' },
];
export const options = ['192.168.2.20', '192.168.1.12'];
export const hint = 'On this /24 LAN, the first three numbers should match the host’s.';
const subnet = address => address.split('.').slice(0, 3).join('.');

export const begin = () => ({ phase: 'diagnose', hinted: false, feedback: '' });
export function move(state, action) {
  if (action.type === 'replay') return begin();
  if (state.phase === 'joined') return state;
  if (action.type === 'hint') return { ...state, hinted: true, feedback: hint };
  if (state.phase === 'diagnose' && action.type === 'device') {
    if (action.id === 'cousin') return { ...state, phase: 'repair', feedback: '' };
    if (devices.some(device => device.id === action.id)) {
      return { ...state, feedback: 'That laptop is already on the network. Try another.' };
    }
  }
  if (state.phase === 'repair' && action.type === 'address' && options.includes(action.address)) {
    if (subnet(action.address) !== subnet(devices[0].address)) {
      return { ...state, feedback: 'That address is still on a different subnet. Try the other address.' };
    }
    return { ...state, phase: 'joined', address: action.address, score: state.hinted ? 75 : 100, feedback: '' };
  }
  return state;
}
