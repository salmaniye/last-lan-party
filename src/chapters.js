export const chapters = [
  {
    title: 'Room for one more',
    topic: 'IPv4 subnet',
    scene: '01 / THE SPARE ROOM',
    story: 'The world save boots. One laptop can’t see it. Compare the addresses on the spare-room LAN to find out which one.',
    message: '“I’m in the lobby. Can we get the world back onto the old attic network?”',
  },
  {
    title: 'Across the landing',
    topic: 'OSPF areas',
    scene: '02 / THE STAIRWELL',
    story: 'One cable runs from the spare room to the attic. The routers on either end need to become OSPF neighbors before they can exchange routes.',
    prompt: 'Set the attic router’s area',
    details: 'OSPF lets routers share what they know about the network. Both ends of this link must use the same area ID. In this simulation, the other neighbor settings already match.',
    hint: 'Look at the spare-room end of the cable. Copy its area ID to the attic end.',

    message: '“I can see the world again. Which path gets us there?”',
  },
  {
    title: 'The way back',
    topic: 'OSPF path cost',
    scene: '03 / THE WORLD SERVER',
    story: 'The routers have shared their maps. Three paths lead to the old server. Don’t assume the most direct one is cheapest.',
    prompt: 'Choose the lowest-cost route',
    details: 'In this single-area map, OSPF adds the costs along each path to the server. The path with the lowest total wins, even if it has more hops.',
    hint: 'Add the numbers on each row, then compare the three totals. Don’t count the hops.',
    choices: [
      { id: 'direct', label: 'Direct cable', stops: ['Spare room', 'World server'], costs: [30] },
      { id: 'basement', label: 'Via basement', stops: ['Spare room', 'Basement', 'World server'], costs: [8, 12] },
      { id: 'attic', label: 'Via attic', stops: ['Spare room', 'Attic', 'World server'], costs: [4, 6] },
    ],
  },
  {
    title: 'CAN YOU SEE THE SERVER?',
    topic: 'Tunnel boss',
    scene: '04 / ONE LAST CONNECTION',
    story: 'Your friend from across town is in the old virtual LAN. Their game’s server list is still empty.',
    hint: 'Ignore the down link. Add the hop costs on each of the two working routes.',
  },
];

export const routeCost = ({ costs }) => costs.reduce((total, cost) => total + cost, 0);
