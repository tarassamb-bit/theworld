// THE MAP OF DRANLANDIA. Change places, names and paths here.
// Units are metres. x grows east, z grows south, (0, 0) is the middle of the island.

export const ISLAND = { rx: 1000, rz: 850 };          // half-length and half-width
export const BAY = { x: 60, z: 330, rx: 260, rz: 190 }; // the hidden bay
export const CHANNEL = { x: 80, z: 480, slope: 0.2, half: 30 }; // the only way in by sea
export const LAKE = { x: -360, z: -60, r: 88, level: 46 };
export const DESERT = { x: 600, z: -290, r: 230, level: 42 };
export const FOREST = { x: -610, z: 20, r: 300 };
export const GROTTO = { z: -60, level: 34 };

export const MOUNTAINS = [
  { x: -120, z: -420, r: 430, h: 350 },   // Mount Dran
  { x: -470, z: -400, r: 300, h: 170 },
  { x: 230, z: -590, r: 260, h: 130 },
  { x: -700, z: 330, r: 240, h: 60 },
];

// Levelled ground for buildings
export const PADS = [
  { x: 60, z: 35, r: 125, h: 7, blend: 70, tilt: 0.05 },   // main village
  { x: 245, z: 10, r: 48, h: 12, blend: 45 },              // Aurelio Clips
  { x: -520, z: 300, r: 85, h: 92, blend: 70 },            // hill village
  { x: 430, z: 130, r: 125, h: 16, blend: 80 },            // farms
  { x: 330, z: 610, r: 42, h: 90, blend: 45 },             // villa
  { x: 48, z: 738, r: 34, h: 62, blend: 30 },              // gate, west side
  { x: 218, z: 738, r: 30, h: 62, blend: 30 },             // gate, east side
  { x: 500, z: -185, r: 45, h: 41, blend: 40 },            // solar field
];

export const RIVER = [[-300, 5], [-262, 90], [-215, 170], [-190, 245], [-150, 300]];
export const STREAM = { points: [[-215, -330], [-262, -262], [-318, -178]], top: 185, lip: 128 };

// Narrow village paths. There are no city roads.
export const PATHS = [
  { pts: [[60, 118], [60, 78], [60, 40]] },
  { pts: [[60, -38], [5, -22], [-20, 35], [0, 90], [60, 112], [122, 90], [140, 35], [115, -20], [60, -38]] },
  { pts: [[60, 40], [60, -38]] },
  { pts: [[-20, 35], [60, 40], [140, 35]] },
  { pts: [[-20, 35], [-110, 65], [-190, 95], [-258, 100], [-330, 165], [-420, 250], [-480, 290], [-520, 300]] },
  { pts: [[-110, 65], [-175, 10], [-250, -45]] },
  { pts: [[-520, 300], [-560, 330], [-540, 400], [-440, 520], [-290, 630], [-130, 705], [48, 738]] },
  { pts: [[-520, 300], [-600, 215], [-650, 60], [-600, -70], [-465, -85]] },
  { pts: [[-650, 60], [-760, 10], [-850, -30]] },
  { pts: [[140, 35], [200, 38], [245, 42], [340, 70], [420, 130], [490, 230], [480, 400], [420, 530], [330, 580]] },
  { pts: [[330, 580], [290, 670], [218, 738]] },
  { pts: [[245, 42], [320, -40], [410, -130], [500, -185], [580, -270]] },
  { pts: [[60, -38], [75, -130], [62, -205]] },
  { pts: [[75, -130], [165, -230], [150, -370], [40, -510], [-110, -550], [-225, -470], [-185, -385], [-118, -405]] },
];

// Places shown on the map; clicking one travels there.
export const PLACES = [
  { id: 'village', name: 'Dran Village', x: 60, z: 62, r: 150, look: 0, note: 'Home of the first Dranlandians' },
  { id: 'aurelio', name: 'Aurelio Clips', x: 245, z: 48, r: 55, look: 0, note: 'Your company' },
  { id: 'harbor', name: 'Harbor', x: 60, z: 140, r: 50, look: 180, note: 'Fishing boats and the bay ferry' },
  { id: 'villa', name: 'Your Villa', x: 330, z: 585, r: 60, look: 180, note: 'The ruler lives here' },
  { id: 'gate', name: 'The Sea Gate', x: 90, z: 735, r: 100, look: 90, note: 'The only way in by sea' },
  { id: 'hill', name: 'Cloudrest', x: -500, z: 300, r: 110, look: 90, note: 'The hill village' },
  { id: 'lake', name: 'Mirror Lake', x: -262, z: -40, r: 130, look: 60, note: 'All the fresh water comes from here' },
  { id: 'forest', name: 'Old Forest', x: -640, z: 60, r: 180, look: 30, note: 'Wood for the whole country' },
  { id: 'farms', name: 'The Farms', x: 400, z: 118, r: 140, look: -90, note: 'Food for the whole country' },
  { id: 'desert', name: 'Amber Desert', x: 560, z: -250, r: 220, look: -45, note: 'Sun power is collected here' },
  { id: 'mine', name: 'Crystal Mine', x: 62, z: -195, r: 55, look: 0, note: 'Metal, stone and crystals' },
  { id: 'peak', name: 'Mount Dran', x: -118, z: -405, r: 90, look: 200, note: 'The top of the country' },
  { id: 'grotto', name: 'Blue Grotto', x: -1000, z: -60, r: 90, look: -90, note: 'A sea cave you can swim into' },
];
