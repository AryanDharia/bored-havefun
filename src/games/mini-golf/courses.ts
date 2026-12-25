import type { CourseDef, DecoProp, WallSegment } from './types';
import { DEFAULT_HOLE_RADIUS } from './physics';

function wall(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  material: WallSegment['material'] = 'wood',
  restitution?: number,
): WallSegment {
  return { x1, y1, x2, y2, material, restitution };
}

function rectWalls(
  x: number,
  y: number,
  w: number,
  h: number,
  material: WallSegment['material'] = 'wood',
): WallSegment[] {
  return [
    wall(x, y, x + w, y, material),
    wall(x + w, y, x + w, y + h, material),
    wall(x + w, y + h, x, y + h, material),
    wall(x, y + h, x, y, material),
  ];
}

function cornerBevel(
  cx: number,
  cy: number,
  size: number,
  corner: 'tl' | 'tr' | 'bl' | 'br',
): WallSegment {
  if (corner === 'tl') return wall(cx, cy + size, cx + size, cy, 'bank', 0.85);
  if (corner === 'tr') return wall(cx - size, cy, cx, cy + size, 'bank', 0.85);
  if (corner === 'bl') return wall(cx, cy - size, cx + size, cy, 'bank', 0.85);
  return wall(cx - size, cy, cx, cy - size, 'bank', 0.85);
}

const COMMON_BORDER_TREES = (worldW: number, worldH: number, leftX: number, rightX: number): DecoProp[] => [
  { x: leftX * 0.45, y: 120, type: 'tree', scale: 1.0 },
  { x: rightX + (worldW - rightX) * 0.55, y: 160, type: 'tree', scale: 0.95 },
  { x: leftX * 0.5, y: worldH - 140, type: 'bush', scale: 1.1 },
  { x: rightX + (worldW - rightX) * 0.52, y: worldH - 170, type: 'tree', scale: 1.05 },
  { x: leftX * 0.55, y: worldH * 0.48, type: 'flower', scale: 0.9, color: '#fbbf24' },
  { x: rightX + (worldW - rightX) * 0.45, y: worldH * 0.52, type: 'flower', scale: 0.85, color: '#fb7185' },
];

/**
 * 9 Original PlayBreak Mini Golf Arcade courses with escalating difficulty.
 * Designed in portrait-friendly virtual coordinates so full holes read clearly on
 * both desktop and mobile screens (360×800 through 412×915).
 */
export const COURSES: CourseDef[] = [
  // =========================================================
  // HOLE 1: Starter Green (Par 2) — Clean straight putting lane
  // =========================================================
  {
    id: 1,
    name: 'Starter Green',
    subtitle: 'Straight putting lane with beveled corners',
    par: 2,
    worldW: 460,
    worldH: 740,
    tee: { x: 230, y: 615 },
    hole: { x: 230, y: 145 },
    holeRadius: DEFAULT_HOLE_RADIUS,
    fairwayRects: [{ x: 110, y: 75, w: 240, h: 595 }],
    walls: [
      ...rectWalls(110, 75, 240, 595, 'wood'),
      cornerBevel(110, 75, 42, 'tl'),
      cornerBevel(350, 75, 42, 'tr'),
      cornerBevel(110, 670, 28, 'bl'),
      cornerBevel(350, 670, 28, 'br'),
      // Gentle center divider curb to invite straight or bank shots
      wall(195, 390, 265, 390, 'stone', 0.8),
    ],
    bumpers: [],
    slopes: [],
    surfaces: [],
    movingObstacles: [],
    windmills: [],
    props: [
      ...COMMON_BORDER_TREES(460, 740, 110, 350),
      { x: 64, y: 310, type: 'lantern', scale: 0.9 },
      { x: 396, y: 310, type: 'lantern', scale: 0.9 },
      { x: 52, y: 495, type: 'rock', scale: 0.9 },
      { x: 405, y: 455, type: 'bush', scale: 0.95 },
    ],
  },

  // =========================================================
  // HOLE 2: Pinball Alley (Par 3) — Arcade bumpers & side banks
  // =========================================================
  {
    id: 2,
    name: 'Pinball Alley',
    subtitle: 'Bank off glowing bumpers into the cup',
    par: 3,
    worldW: 460,
    worldH: 760,
    tee: { x: 230, y: 650 },
    hole: { x: 230, y: 128 },
    holeRadius: DEFAULT_HOLE_RADIUS,
    fairwayRects: [{ x: 80, y: 65, w: 300, h: 640 }],
    walls: [
      ...rectWalls(80, 65, 300, 640, 'wood'),
      cornerBevel(80, 65, 62, 'tl'),
      cornerBevel(380, 65, 62, 'tr'),
      cornerBevel(80, 705, 34, 'bl'),
      cornerBevel(380, 705, 34, 'br'),
      // Angled mid-lane deflectors
      wall(80, 340, 140, 385, 'bank', 0.92),
      wall(380, 340, 320, 385, 'bank', 0.92),
    ],
    bumpers: [
      { x: 170, y: 465, r: 21, bounce: 1.15, color: '#f97316' },
      { x: 290, y: 465, r: 21, bounce: 1.15, color: '#f97316' },
      { x: 230, y: 270, r: 24, bounce: 1.2, color: '#f59e0b' },
    ],
    slopes: [],
    surfaces: [
      { x: 195, y: 365, w: 70, h: 55, type: 'boost', dirX: 0, dirY: -1, strength: 420 },
    ],
    movingObstacles: [],
    windmills: [],
    props: [
      { x: 38, y: 110, type: 'tree', scale: 0.85 },
      { x: 422, y: 120, type: 'tree', scale: 0.85 },
      { x: 35, y: 430, type: 'lantern', scale: 0.9 },
      { x: 425, y: 430, type: 'lantern', scale: 0.9 },
      { x: 40, y: 635, type: 'bush', scale: 0.9 },
      { x: 420, y: 620, type: 'rock', scale: 0.85 },
    ],
  },

  // =========================================================
  // HOLE 3: The Dogleg (Par 3) — Banked L-turn & corner bunker
  // =========================================================
  {
    id: 3,
    name: 'The Dogleg',
    subtitle: 'Carve around the banked bend and sand trap',
    par: 3,
    worldW: 480,
    worldH: 760,
    tee: { x: 145, y: 645 },
    hole: { x: 350, y: 135 },
    holeRadius: DEFAULT_HOLE_RADIUS,
    fairwayRects: [
      { x: 75, y: 380, w: 150, h: 320 },
      { x: 75, y: 260, w: 345, h: 170 },
      { x: 270, y: 70, w: 150, h: 240 },
    ],
    walls: [
      // Outer continuous perimeter
      wall(75, 700, 225, 700, 'wood'),
      wall(225, 700, 225, 430, 'wood'),
      wall(225, 430, 420, 430, 'wood'),
      wall(420, 430, 420, 70, 'wood'),
      wall(420, 70, 270, 70, 'wood'),
      wall(270, 70, 270, 260, 'wood'),
      wall(270, 260, 75, 260, 'wood'),
      wall(75, 260, 75, 700, 'wood'),
      // Banked outer corners for satisfying bank shots
      wall(75, 345, 160, 260, 'bank', 0.88),
      wall(335, 430, 420, 345, 'bank', 0.88),
      wall(270, 110, 310, 70, 'bank', 0.85),
      wall(380, 70, 420, 110, 'bank', 0.85),
    ],
    bumpers: [{ x: 345, y: 295, r: 17, bounce: 1.08, color: '#0ea5e9' }],
    slopes: [
      { x: 95, y: 300, w: 130, h: 90, fx: 130, fy: -40, label: 'bank' },
    ],
    surfaces: [
      { x: 225, y: 365, w: 95, h: 55, type: 'sand' },
    ],
    movingObstacles: [],
    windmills: [],
    props: [
      { x: 155, y: 150, type: 'tree', scale: 1.15 },
      { x: 215, y: 195, type: 'bush', scale: 1.0 },
      { x: 95, y: 110, type: 'flower', scale: 0.95, color: '#fbbf24' },
      { x: 335, y: 545, type: 'tree', scale: 1.2 },
      { x: 390, y: 615, type: 'rock', scale: 1.1 },
      { x: 290, y: 625, type: 'bush', scale: 1.0 },
      { x: 35, y: 495, type: 'lantern', scale: 0.9 },
    ],
  },

  // =========================================================
  // HOLE 4: Twin Bridges (Par 3) — Water hazard & risk/reward bridges
  // =========================================================
  {
    id: 4,
    name: 'Twin Bridges',
    subtitle: 'Safe wide bridge or narrow direct shot',
    par: 3,
    worldW: 480,
    worldH: 780,
    tee: { x: 240, y: 665 },
    hole: { x: 315, y: 130 },
    holeRadius: DEFAULT_HOLE_RADIUS,
    fairwayRects: [
      { x: 75, y: 65, w: 330, h: 655 },
    ],
    walls: [
      ...rectWalls(75, 65, 330, 655, 'wood'),
      cornerBevel(75, 65, 45, 'tl'),
      cornerBevel(405, 65, 45, 'tr'),
      cornerBevel(75, 720, 32, 'bl'),
      cornerBevel(405, 720, 32, 'br'),
      // Small bridge curb posts so players read the safe lanes
      wall(190, 320, 190, 445, 'rail', 0.8),
      wall(275, 320, 275, 445, 'rail', 0.8),
      wall(355, 320, 355, 445, 'rail', 0.8),
    ],
    bumpers: [{ x: 185, y: 215, r: 18, bounce: 1.12, color: '#06b6d4' }],
    slopes: [],
    surfaces: [
      // Lagoon across the middle
      { x: 75, y: 320, w: 330, h: 125, type: 'water' },
      // Wide safe left bridge
      { x: 105, y: 315, w: 85, h: 135, type: 'bridge' },
      // Narrow risk-reward right bridge aligned toward cup
      { x: 275, y: 315, w: 80, h: 135, type: 'bridge' },
      // Small decorative bunker behind hole
      { x: 240, y: 78, w: 125, h: 28, type: 'sand' },
    ],
    movingObstacles: [],
    windmills: [],
    props: [
      { x: 35, y: 150, type: 'tree', scale: 0.9 },
      { x: 445, y: 170, type: 'tree', scale: 0.9 },
      { x: 230, y: 380, type: 'pond_lily', scale: 0.95 },
      { x: 380, y: 365, type: 'pond_lily', scale: 0.75 },
      { x: 35, y: 580, type: 'bush', scale: 0.95 },
      { x: 445, y: 590, type: 'flower', scale: 0.9, color: '#38bdf8' },
    ],
  },

  // =========================================================
  // HOLE 5: Slope & Roll (Par 3) — Ramps, side slope & bunker
  // =========================================================
  {
    id: 5,
    name: 'Slope & Roll',
    subtitle: 'Fight the uphill ramp and play the right break',
    par: 3,
    worldW: 460,
    worldH: 790,
    tee: { x: 165, y: 685 },
    hole: { x: 295, y: 130 },
    holeRadius: DEFAULT_HOLE_RADIUS,
    fairwayRects: [{ x: 80, y: 65, w: 300, h: 670 }],
    walls: [
      ...rectWalls(80, 65, 300, 670, 'wood'),
      cornerBevel(80, 65, 48, 'tl'),
      cornerBevel(380, 65, 48, 'tr'),
      wall(205, 510, 205, 625, 'stone', 0.82),
      wall(255, 290, 380, 290, 'stone', 0.82),
    ],
    bumpers: [],
    slopes: [
      // Uphill ramp (pushes ball back toward tee)
      { x: 88, y: 385, w: 284, h: 115, fx: 0, fy: 230, label: 'ramp' },
      // Downhill accelerator near the left corridor
      { x: 88, y: 205, w: 155, h: 115, fx: 105, fy: -150, label: 'slope' },
      // Subtle green break toward the hole
      { x: 215, y: 80, w: 155, h: 160, fx: 70, fy: 45, label: 'bank' },
    ],
    surfaces: [
      { x: 255, y: 495, w: 115, h: 120, type: 'sand' },
      { x: 100, y: 95, w: 80, h: 65, type: 'sand' },
    ],
    movingObstacles: [],
    windmills: [],
    props: [
      { x: 40, y: 135, type: 'tree', scale: 0.9 },
      { x: 420, y: 140, type: 'tree', scale: 0.85 },
      { x: 38, y: 430, type: 'lantern', scale: 0.9 },
      { x: 422, y: 430, type: 'lantern', scale: 0.9 },
      { x: 35, y: 660, type: 'rock', scale: 0.95 },
      { x: 425, y: 655, type: 'bush', scale: 0.95 },
    ],
  },

  // =========================================================
  // HOLE 6: Windmill Ridge (Par 4) — Rotating windmill gate
  // =========================================================
  {
    id: 6,
    name: 'Windmill Ridge',
    subtitle: 'Time your putt through the spinning windmill blades',
    par: 4,
    worldW: 480,
    worldH: 810,
    tee: { x: 240, y: 700 },
    hole: { x: 240, y: 125 },
    holeRadius: DEFAULT_HOLE_RADIUS,
    fairwayRects: [
      { x: 90, y: 65, w: 300, h: 690 },
    ],
    walls: [
      ...rectWalls(90, 65, 300, 690, 'wood'),
      cornerBevel(90, 65, 56, 'tl'),
      cornerBevel(390, 65, 56, 'tr'),
      // Narrow archway forcing shot through windmill zone
      wall(90, 390, 178, 390, 'stone', 0.82),
      wall(302, 390, 390, 390, 'stone', 0.82),
      // Side guide curbs
      wall(90, 560, 130, 520, 'bank', 0.86),
      wall(390, 560, 350, 520, 'bank', 0.86),
    ],
    bumpers: [
      { x: 155, y: 235, r: 17, bounce: 1.12, color: '#f97316' },
      { x: 325, y: 235, r: 17, bounce: 1.12, color: '#f97316' },
    ],
    slopes: [
      { x: 185, y: 285, w: 110, h: 70, fx: 0, fy: -90, label: 'slope' },
    ],
    surfaces: [
      { x: 100, y: 115, w: 72, h: 68, type: 'sand' },
      { x: 308, y: 115, w: 72, h: 68, type: 'sand' },
    ],
    movingObstacles: [],
    windmills: [
      {
        id: 'wm-6-main',
        x: 240,
        y: 390,
        bladeLength: 62,
        bladeThickness: 12,
        bladeCount: 4,
        speed: 1.55,
        angle: 0.4,
        color: '#ef4444',
      },
    ],
    props: [
      { x: 42, y: 130, type: 'tree', scale: 1.0 },
      { x: 438, y: 150, type: 'tree', scale: 0.95 },
      { x: 42, y: 390, type: 'lantern', scale: 1.0 },
      { x: 438, y: 390, type: 'lantern', scale: 1.0 },
      { x: 44, y: 620, type: 'bush', scale: 1.0 },
      { x: 436, y: 640, type: 'flower', scale: 0.9, color: '#f472b6' },
    ],
  },

  // =========================================================
  // HOLE 7: Gatekeeper's Canyon (Par 4) — Dual moving blockers
  // =========================================================
  {
    id: 7,
    name: "Gatekeeper's Canyon",
    subtitle: 'Thread past two sliding canyon blockers',
    par: 4,
    worldW: 480,
    worldH: 850,
    tee: { x: 240, y: 745 },
    hole: { x: 240, y: 125 },
    holeRadius: DEFAULT_HOLE_RADIUS,
    fairwayRects: [{ x: 80, y: 65, w: 320, h: 735 }],
    walls: [
      ...rectWalls(80, 65, 320, 735, 'wood'),
      cornerBevel(80, 65, 58, 'tl'),
      cornerBevel(400, 65, 58, 'tr'),
      cornerBevel(80, 800, 32, 'bl'),
      cornerBevel(400, 800, 32, 'br'),
      // Narrow canyon ledges
      wall(80, 440, 145, 440, 'stone', 0.8),
      wall(335, 440, 400, 440, 'stone', 0.8),
    ],
    bumpers: [{ x: 240, y: 245, r: 20, bounce: 1.15, color: '#a855f7' }],
    slopes: [],
    surfaces: [
      // Water coves along the mid-canyon
      { x: 80, y: 315, w: 72, h: 125, type: 'water' },
      { x: 328, y: 315, w: 72, h: 125, type: 'water' },
      { x: 195, y: 625, w: 90, h: 42, type: 'boost', dirX: 0, dirY: -1, strength: 450 },
    ],
    movingObstacles: [
      {
        id: 'mv-7-1',
        w: 88,
        h: 22,
        ax: 145,
        ay: 545,
        bx: 335,
        by: 545,
        speed: 1.35,
        phase: 0,
      },
      {
        id: 'mv-7-2',
        w: 84,
        h: 22,
        ax: 335,
        ay: 315,
        bx: 145,
        by: 315,
        speed: 1.65,
        phase: Math.PI,
      },
    ],
    windmills: [],
    props: [
      { x: 36, y: 120, type: 'tree', scale: 0.9 },
      { x: 444, y: 135, type: 'tree', scale: 0.95 },
      { x: 34, y: 375, type: 'rock', scale: 1.0 },
      { x: 446, y: 375, type: 'rock', scale: 1.0 },
      { x: 36, y: 670, type: 'lantern', scale: 0.9 },
      { x: 444, y: 670, type: 'lantern', scale: 0.9 },
    ],
  },

  // =========================================================
  // HOLE 8: Tunnel Express (Par 4) — Stone tunnel over lagoon
  // =========================================================
  {
    id: 8,
    name: 'Tunnel Express',
    subtitle: 'Launch through the dark archway onto the island green',
    par: 4,
    worldW: 480,
    worldH: 880,
    tee: { x: 155, y: 765 },
    hole: { x: 240, y: 135 },
    holeRadius: DEFAULT_HOLE_RADIUS,
    fairwayRects: [
      { x: 80, y: 540, w: 320, h: 280 },
      { x: 175, y: 300, w: 130, h: 260 },
      { x: 80, y: 65, w: 320, h: 255 },
    ],
    walls: [
      // Bottom tee area
      wall(80, 820, 400, 820, 'wood'),
      wall(80, 820, 80, 540, 'wood'),
      wall(400, 820, 400, 540, 'wood'),
      wall(80, 540, 175, 540, 'wood'),
      wall(400, 540, 305, 540, 'wood'),
      // Bevels funneling into the tunnel
      wall(130, 540, 175, 495, 'bank', 0.88),
      wall(350, 540, 305, 495, 'bank', 0.88),
      // Tunnel inner walls
      wall(175, 540, 175, 320, 'stone', 0.84),
      wall(305, 540, 305, 320, 'stone', 0.84),
      // Top island green
      wall(175, 320, 80, 320, 'wood'),
      wall(305, 320, 400, 320, 'wood'),
      wall(80, 320, 80, 65, 'wood'),
      wall(400, 320, 400, 65, 'wood'),
      wall(80, 65, 400, 65, 'wood'),
      cornerBevel(80, 65, 52, 'tl'),
      cornerBevel(400, 65, 52, 'tr'),
    ],
    bumpers: [
      { x: 165, y: 205, r: 19, bounce: 1.15, color: '#22c55e' },
      { x: 315, y: 205, r: 19, bounce: 1.15, color: '#22c55e' },
    ],
    slopes: [
      { x: 90, y: 80, w: 300, h: 90, fx: 0, fy: 90, label: 'slope' },
    ],
    surfaces: [
      // Scenic water pond framing the tunnel sides
      { x: 10, y: 335, w: 160, h: 190, type: 'water' },
      { x: 310, y: 335, w: 160, h: 190, type: 'water' },
      // Boost strip entering the tunnel
      { x: 200, y: 470, w: 80, h: 60, type: 'boost', dirX: 0, dirY: -1, strength: 600 },
      // Decorative stone/wood tunnel roof drawn above ball
      { x: 168, y: 345, w: 144, h: 135, type: 'tunnel', orientation: 'vertical' },
      // Sand bunker on bottom-right
      { x: 285, y: 660, w: 100, h: 95, type: 'sand' },
    ],
    movingObstacles: [],
    windmills: [],
    props: [
      { x: 40, y: 120, type: 'tree', scale: 0.9 },
      { x: 440, y: 120, type: 'tree', scale: 0.9 },
      { x: 65, y: 410, type: 'pond_lily', scale: 1.0 },
      { x: 415, y: 440, type: 'pond_lily', scale: 0.9 },
      { x: 38, y: 685, type: 'lantern', scale: 0.95 },
      { x: 442, y: 685, type: 'lantern', scale: 0.95 },
    ],
  },

  // =========================================================
  // HOLE 9: Grand Arcade Finale (Par 5) — All mechanics combined!
  // =========================================================
  {
    id: 9,
    name: 'Grand Arcade Finale',
    subtitle: 'Windmill, lagoon bridge, moving guard & bumpers',
    par: 5,
    worldW: 480,
    worldH: 960,
    tee: { x: 145, y: 855 },
    hole: { x: 240, y: 120 },
    holeRadius: DEFAULT_HOLE_RADIUS,
    fairwayRects: [{ x: 75, y: 60, w: 330, h: 855 }],
    walls: [
      ...rectWalls(75, 60, 330, 855, 'wood'),
      cornerBevel(75, 60, 62, 'tl'),
      cornerBevel(405, 60, 62, 'tr'),
      cornerBevel(75, 915, 34, 'bl'),
      cornerBevel(405, 915, 34, 'br'),
      // Opening chicane divider
      wall(75, 725, 225, 725, 'stone', 0.84),
      // Windmill narrows
      wall(75, 515, 172, 515, 'stone', 0.82),
      wall(308, 515, 405, 515, 'stone', 0.82),
      // Bridge side rails
      wall(185, 325, 185, 425, 'rail', 0.82),
      wall(295, 325, 295, 425, 'rail', 0.82),
    ],
    bumpers: [
      { x: 335, y: 785, r: 19, bounce: 1.15, color: '#f97316' },
      { x: 160, y: 205, r: 18, bounce: 1.18, color: '#f59e0b' },
      { x: 320, y: 205, r: 18, bounce: 1.18, color: '#f59e0b' },
    ],
    slopes: [
      { x: 90, y: 585, w: 300, h: 85, fx: -75, fy: -85, label: 'bank' },
    ],
    surfaces: [
      { x: 90, y: 615, w: 92, h: 65, type: 'sand' },
      // Lagoon & central bridge
      { x: 75, y: 330, w: 330, h: 90, type: 'water' },
      { x: 185, y: 325, w: 110, h: 100, type: 'bridge' },
      // Turbo pad leading up to championship green
      { x: 205, y: 255, w: 70, h: 52, type: 'boost', dirX: 0, dirY: -1, strength: 480 },
      // Flanking green bunkers
      { x: 85, y: 120, w: 58, h: 52, type: 'sand' },
      { x: 337, y: 120, w: 58, h: 52, type: 'sand' },
    ],
    movingObstacles: [
      {
        id: 'mv-9-guard',
        w: 82,
        h: 20,
        ax: 150,
        ay: 245,
        bx: 330,
        by: 245,
        speed: 1.45,
        phase: 0.7,
      },
    ],
    windmills: [
      {
        id: 'wm-9-gate',
        x: 240,
        y: 515,
        bladeLength: 60,
        bladeThickness: 12,
        bladeCount: 4,
        speed: 1.75,
        angle: 0,
        color: '#f97316',
      },
    ],
    props: [
      { x: 36, y: 110, type: 'tree', scale: 0.95 },
      { x: 444, y: 110, type: 'tree', scale: 0.95 },
      { x: 34, y: 375, type: 'lantern', scale: 0.95 },
      { x: 446, y: 375, type: 'lantern', scale: 0.95 },
      { x: 128, y: 372, type: 'pond_lily', scale: 0.85 },
      { x: 352, y: 378, type: 'pond_lily', scale: 0.85 },
      { x: 36, y: 650, type: 'bush', scale: 1.0 },
      { x: 444, y: 650, type: 'tree', scale: 0.9 },
      { x: 36, y: 840, type: 'flower', scale: 0.95, color: '#fbbf24' },
      { x: 444, y: 830, type: 'rock', scale: 0.95 },
    ],
  },
];
