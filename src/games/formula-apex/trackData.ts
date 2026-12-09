import { AUTHORIZED_ASSETS } from './assetLoader';
import { INTERLAGOS_TRACK } from './pistaMitData';
import type { MinimapData, TeamProfile } from './types';

export const TRACK = INTERLAGOS_TRACK;
export const N = TRACK.n;
export const DS = TRACK.ds;
export const TRACK_LEN = TRACK.length;
export const HALF_WIDTH = TRACK.halfWidth;

export const PHYSICS_CONSTANTS = {
  vMax: 92, // ~331 km/h
  gripA: 20, // base lateral grip (m/s^2)
  gripB: 0.0042, // aero downforce gain per v^2
  halfWidth: 6.5, // asphalt half-width (m)
  curbWidth: 1.3, // curb width outside asphalt (m)
  runoffTotal: 14, // painted runoff + grass to outer barrier (m)
  runoffPainted: 4, // green/teal painted runoff strip width (m)
  lineBrakeFrac: 0.9, // thermal racing line braking reference
};

export interface TrackRange {
  ini: number;
  fim: number;
}

export const SCENERY = {
  pitStraight: { ini: 3990, fim: 230 },
  rightWallClose: { ini: 3990, fim: 230, rampM: 40, dM: 6 },
  pitWall: { ini: 3990, fim: 230, side: 1, dM: 3, heightM: 1.1 },
  pitLane: { ini: 3990, fim: 230, side: 1, fromM: 3.5, toM: 15 },
  pitBuildings: { ini: 3990, fim: 230, side: 1, dM: 15.5, moduleM: 60 },
  grandstands: [{ name: 'Sector A Grandstand', ini: 3990, fim: 300, side: -1, dM: 7.5, moduleM: 17.4 }],
  grid: { lineS: 0, firstM: 4, stepM: 8, slots: 22 },
  gantry: { s: 0 },
  guardRails: [{ ini: 1660, fim: 3150, side: 0 }],
  barriers: [
    { type: 'tecpro' as const, ini: 240, fim: 420, side: -1 },
    { type: 'tecpro' as const, ini: 1320, fim: 1500, side: -1 },
    { type: 'tecpro' as const, ini: 3160, fim: 3290, side: -1 },
    { type: 'tecpro' as const, ini: 2540, fim: 2700, side: 1 },
    { type: 'tires' as const, ini: 1940, fim: 2150, side: 1 },
    { type: 'tires' as const, ini: 2360, fim: 2500, side: -1 },
    { type: 'tires' as const, ini: 2840, fim: 3000, side: -1 },
  ],
  lake: { ini: 1300, fim: 1660, side: -1, fromM: 17.3, toM: 105.3 },
  cornerNoticeM: 220,
  restartS: 4100, // rolling start 209 m before finish line
};

export const TEAMS: TeamProfile[] = [
  {
    id: 'red-bull-racing',
    shortName: 'RBR',
    name: 'Red Bull Racing',
    primary: '#1e41ff',
    secondary: '#ffd200',
    accent: '#e10600',
    spriteFolder: 'Navy_blue',
    emblemUrl: AUTHORIZED_ASSETS.emblemRedBullUrl,
    sideCarUrl: AUTHORIZED_ASSETS.redBullSideCarUrl,
    drivers: [
      {
        id: 'max-verstappen',
        name: 'Max Verstappen',
        callsign: 'Max',
        number: 1,
        country: 'NL',
        helmetPrimary: '#ffffff',
        helmetSecondary: '#dc2626',
        helmetVisor: '#1d4ed8',
        portraitUrl: AUTHORIZED_ASSETS.maxVerstappenUrl,
      },
      {
        id: 'liam-hart',
        name: 'Liam Hart',
        callsign: 'Liam',
        number: 30,
        country: 'NZ',
        helmetPrimary: '#1e3a8a',
        helmetSecondary: '#facc15',
        helmetVisor: '#111827',
      },
    ],
  },
  {
    id: 'apex-scuderia',
    shortName: 'APX',
    name: 'Scuderia Apex',
    primary: '#e10600',
    secondary: '#ffd200',
    accent: '#ffffff',
    spriteFolder: 'Red',
    drivers: [
      {
        id: 'lucas-verne',
        name: 'Lucas Verne',
        callsign: 'Lucas',
        number: 16,
        country: 'MC',
        helmetPrimary: '#e10600',
        helmetSecondary: '#ffffff',
        helmetVisor: '#111827',
      },
      {
        id: 'marcus-vale',
        name: 'Marcus Vale',
        callsign: 'Marcus',
        number: 44,
        country: 'GB',
        helmetPrimary: '#facc15',
        helmetSecondary: '#7e22ce',
        helmetVisor: '#111827',
      },
    ],
  },
  {
    id: 'silver-arrow-pb',
    shortName: 'SLV',
    name: 'Silverline Works',
    primary: '#00d2be',
    secondary: '#94a3b8',
    accent: '#0f172a',
    spriteFolder: 'Silver_black',
    drivers: [
      {
        id: 'oliver-grant',
        name: 'Oliver Grant',
        callsign: 'Oliver',
        number: 63,
        country: 'GB',
        helmetPrimary: '#00d2be',
        helmetSecondary: '#0f172a',
        helmetVisor: '#38bdf8',
      },
      {
        id: 'nico-bellini',
        name: 'Nico Bellini',
        callsign: 'Nico',
        number: 12,
        country: 'IT',
        helmetPrimary: '#38bdf8',
        helmetSecondary: '#ffffff',
        helmetVisor: '#0f172a',
      },
    ],
  },
  {
    id: 'velocity-bull',
    shortName: 'VBR',
    name: 'Velocity Racing',
    primary: '#1e3a8a',
    secondary: '#ef4444',
    accent: '#facc15',
    spriteFolder: 'White n Blue',
    drivers: [
      {
        id: 'max-keller',
        name: 'Max Keller',
        callsign: 'Max',
        number: 1,
        country: 'NL',
        helmetPrimary: '#ffffff',
        helmetSecondary: '#dc2626',
        helmetVisor: '#1d4ed8',
      },
      {
        id: 'liam-hart',
        name: 'Liam Hart',
        callsign: 'Liam',
        number: 6,
        country: 'FR',
        helmetPrimary: '#2563eb',
        helmetSecondary: '#facc15',
        helmetVisor: '#111827',
      },
    ],
  },
  {
    id: 'papaya-gt',
    shortName: 'PYA',
    name: 'Papaya Motorsport',
    primary: '#ff8000',
    secondary: '#1e293b',
    accent: '#38bdf8',
    spriteFolder: 'Orange',
    drivers: [
      {
        id: 'ethan-brooks',
        name: 'Ethan Brooks',
        callsign: 'Ethan',
        number: 4,
        country: 'GB',
        helmetPrimary: '#bef264',
        helmetSecondary: '#111827',
        helmetVisor: '#0284c7',
      },
      {
        id: 'noah-reyes',
        name: 'Noah Reyes',
        callsign: 'Noah',
        number: 81,
        country: 'AU',
        helmetPrimary: '#ff8000',
        helmetSecondary: '#0f172a',
        helmetVisor: '#38bdf8',
      },
    ],
  },
  {
    id: 'emerald-gp',
    shortName: 'EMR',
    name: 'Emerald GP',
    primary: '#006f62',
    secondary: '#bef264',
    accent: '#ffffff',
    spriteFolder: 'Peacock_Green',
    drivers: [
      {
        id: 'mateo-silva',
        name: 'Mateo Silva',
        callsign: 'Mateo',
        number: 14,
        country: 'ES',
        helmetPrimary: '#2563eb',
        helmetSecondary: '#facc15',
        helmetVisor: '#111827',
      },
      {
        id: 'ryan-clarke',
        name: 'Ryan Clarke',
        callsign: 'Ryan',
        number: 18,
        country: 'CA',
        helmetPrimary: '#059669',
        helmetSecondary: '#ffffff',
        helmetVisor: '#0f172a',
      },
    ],
  },
  {
    id: 'cobalt-williams',
    shortName: 'CBL',
    name: 'Cobalt Heritage',
    primary: '#005aff',
    secondary: '#f97316',
    accent: '#ffffff',
    spriteFolder: 'Blue',
    drivers: [
      {
        id: 'alex-mercer',
        name: 'Alex Mercer',
        callsign: 'Alex',
        number: 23,
        country: 'TH',
        helmetPrimary: '#1d4ed8',
        helmetSecondary: '#f97316',
        helmetVisor: '#111827',
      },
      {
        id: 'carlos-vega',
        name: 'Carlos Vega',
        callsign: 'Carlos',
        number: 55,
        country: 'ES',
        helmetPrimary: '#dc2626',
        helmetSecondary: '#facc15',
        helmetVisor: '#0f172a',
      },
    ],
  },
  {
    id: 'alpine-azure',
    shortName: 'AZR',
    name: 'Azure Motorsport',
    primary: '#0090ff',
    secondary: '#ec4899',
    accent: '#ffffff',
    spriteFolder: 'Pink_blue',
    drivers: [
      {
        id: 'julien-morel',
        name: 'Julien Morel',
        callsign: 'Julien',
        number: 10,
        country: 'FR',
        helmetPrimary: '#0284c7',
        helmetSecondary: '#ec4899',
        helmetVisor: '#111827',
      },
      {
        id: 'diego-santos',
        name: 'Diego Santos',
        callsign: 'Diego',
        number: 43,
        country: 'AR',
        helmetPrimary: '#38bdf8',
        helmetSecondary: '#facc15',
        helmetVisor: '#0f172a',
      },
    ],
  },
  {
    id: 'nova-american',
    shortName: 'NVA',
    name: 'Nova Racing',
    primary: '#b91c1c',
    secondary: '#f8fafc',
    accent: '#1f2937',
    spriteFolder: 'Black n white',
    drivers: [
      {
        id: 'rafael-costa',
        name: 'Rafael Costa',
        callsign: 'Rafa',
        number: 51,
        country: 'BR',
        helmetPrimary: '#16a34a',
        helmetSecondary: '#facc15',
        helmetVisor: '#1d4ed8',
      },
      {
        id: 'theo-bennett',
        name: 'Theo Bennett',
        callsign: 'Theo',
        number: 87,
        country: 'GB',
        helmetPrimary: '#dc2626',
        helmetSecondary: '#ffffff',
        helmetVisor: '#111827',
      },
    ],
  },
];

// Precomputed 2D centerline coordinates & tangent angles (m, rad)
export const PX = new Float32Array(N);
export const PY = new Float32Array(N);
export const ANG = new Float32Array(N);
for (let i = 0; i < N; i++) {
  PX[i] = TRACK.mapa[2 * i];
  PY[i] = TRACK.mapa[2 * i + 1];
}
for (let i = 0; i < N; i++) {
  const j = (i + 1) % N;
  ANG[i] = Math.atan2(PY[j] - PY[i], PX[j] - PX[i]);
}

export function inRange(range: TrackRange, s: number): boolean {
  const w = ((s % TRACK_LEN) + TRACK_LEN) % TRACK_LEN;
  return range.ini <= range.fim
    ? w >= range.ini && w <= range.fim
    : w >= range.ini || w <= range.fim;
}

export function inOpenRange(range: TrackRange, s: number): boolean {
  const w = ((s % TRACK_LEN) + TRACK_LEN) % TRACK_LEN;
  return range.ini <= range.fim
    ? w >= range.ini && w < range.fim
    : w >= range.ini || w < range.fim;
}

const smoothstep = (t: number) => t * t * (3 - 2 * t);

export function leftWallDist(s: number): number {
  const w = ((s % TRACK_LEN) + TRACK_LEN) % TRACK_LEN;
  if (inOpenRange(SCENERY.pitWall, w)) {
    return HALF_WIDTH + SCENERY.pitWall.dM;
  }
  return HALF_WIDTH + PHYSICS_CONSTANTS.curbWidth + PHYSICS_CONSTANTS.runoffTotal;
}

export function rightWallDist(s: number): number {
  const w = ((s % TRACK_LEN) + TRACK_LEN) % TRACK_LEN;
  const normal = HALF_WIDTH + PHYSICS_CONSTANTS.curbWidth + PHYSICS_CONSTANTS.runoffTotal;
  const rwc = SCENERY.rightWallClose;
  const close = HALF_WIDTH + rwc.dM;
  if (w >= rwc.ini || w <= rwc.fim) return close;
  const e0 = rwc.ini - rwc.rampM;
  const e1 = rwc.fim + rwc.rampM;
  if (w > e0 && w < rwc.ini) {
    return normal + (close - normal) * smoothstep((w - e0) / rwc.rampM);
  }
  if (w > rwc.fim && w < e1) {
    return close + (normal - close) * smoothstep((w - rwc.fim) / rwc.rampM);
  }
  return normal;
}

export function angleAt(s: number): number {
  const w = ((s % TRACK_LEN) + TRACK_LEN) % TRACK_LEN;
  const f = w / DS;
  const i = Math.floor(f) % N;
  const t = f - Math.floor(f);
  const a = ANG[i];
  const b = ANG[(i + 1) % N];
  let d = b - a;
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return a + d * t;
}

export function heightAt(s: number): number {
  const w = ((s % TRACK_LEN) + TRACK_LEN) % TRACK_LEN;
  const f = w / DS;
  const i = Math.floor(f) % N;
  const t = f - Math.floor(f);
  return TRACK.altura[i] * (1 - t) + TRACK.altura[(i + 1) % N] * t;
}

export function curvatureAt(s: number): number {
  const w = ((s % TRACK_LEN) + TRACK_LEN) % TRACK_LEN;
  const f = w / DS;
  const i = Math.floor(f) % N;
  const t = f - Math.floor(f);
  return TRACK.curva[i] * (1 - t) + TRACK.curva[(i + 1) % N] * t;
}

export function worldPointAt(s: number, d: number): { x: number; y: number } {
  const w = ((s % TRACK_LEN) + TRACK_LEN) % TRACK_LEN;
  const f = w / DS;
  const i = Math.floor(f) % N;
  const j = (i + 1) % N;
  const t = f - Math.floor(f);
  const x = PX[i] + (PX[j] - PX[i]) * t;
  const y = PY[i] + (PY[j] - PY[i]) * t;
  const a = angleAt(w);
  return { x: x - Math.sin(a) * d, y: y + Math.cos(a) * d };
}

export function getCornerNameAt(s: number): string {
  const w = ((s % TRACK_LEN) + TRACK_LEN) % TRACK_LEN;
  for (const c of TRACK.corners) {
    if (w >= c.a && w <= c.b) return c.name;
  }
  return '';
}

export function buildMinimapData(): MinimapData {
  const points: { x: number; y: number }[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < N; i++) {
    const x = PX[i];
    const y = PY[i];
    points.push({ x, y });
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { points, minX, maxX, minY, maxY, startIndex: 0 };
}
