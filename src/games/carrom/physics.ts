import type { CarromBody, CarromDifficulty, CarromMode, CarromState, PlayerTurn, PocketEffect } from './types';

export const BOARD_SIZE = 800;
export const FRAME_WIDTH = 54;
export const INNER_MIN = FRAME_WIDTH;
export const INNER_MAX = BOARD_SIZE - FRAME_WIDTH;
export const INNER_SIZE = INNER_MAX - INNER_MIN; // 692
export const CENTER = BOARD_SIZE / 2; // 400

export const POCKET_OFFSET = 27;
export const POCKET_RADIUS = 26;
export const POCKET_CAPTURE_RADIUS = 24;

export const COIN_RADIUS = 15.5;
export const STRIKER_RADIUS = 21;
export const COIN_MASS = 1.0;
export const STRIKER_MASS = 2.15;

export const BASELINE_P1_Y = INNER_MAX - 106; // 640
export const BASELINE_P2_Y = INNER_MIN + 106; // 160
export const BASELINE_MIN_X = INNER_MIN + 114; // 168
export const BASELINE_MAX_X = INNER_MAX - 114; // 632

export const MAX_PULL_DISTANCE = 155;
export const MIN_PULL_DISTANCE = 14;
export const MAX_SHOT_SPEED = 1650;

export const POCKETS: { x: number; y: number }[] = [
  { x: INNER_MIN + POCKET_OFFSET, y: INNER_MIN + POCKET_OFFSET },
  { x: INNER_MAX - POCKET_OFFSET, y: INNER_MIN + POCKET_OFFSET },
  { x: INNER_MIN + POCKET_OFFSET, y: INNER_MAX - POCKET_OFFSET },
  { x: INNER_MAX - POCKET_OFFSET, y: INNER_MAX - POCKET_OFFSET },
];

export function getBaselineY(turn: PlayerTurn, mode: CarromMode): number {
  if (mode === 'practice') return BASELINE_P1_Y;
  return turn === 'p1' ? BASELINE_P1_Y : BASELINE_P2_Y;
}

export function createInitialRack(): CarromBody[] {
  const coins: CarromBody[] = [];
  const gap = COIN_RADIUS * 2 + 1.2;

  // Center Queen
  coins.push({
    id: 'queen',
    kind: 'queen',
    x: CENTER,
    y: CENTER,
    vx: 0,
    vy: 0,
    radius: COIN_RADIUS,
    mass: COIN_MASS,
    pocketed: false,
  });

  // Ring 1 (6 coins alternating white/black)
  let whiteCount = 0;
  let blackCount = 0;
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3 - Math.PI / 2;
    const kind = i % 2 === 0 ? 'white' : 'black';
    if (kind === 'white') whiteCount++;
    else blackCount++;

    coins.push({
      id: `${kind}_${kind === 'white' ? whiteCount : blackCount}`,
      kind,
      x: CENTER + Math.cos(angle) * gap,
      y: CENTER + Math.sin(angle) * gap,
      vx: 0,
      vy: 0,
      radius: COIN_RADIUS,
      mass: COIN_MASS,
      pocketed: false,
    });
  }

  // Ring 2 (12 coins: 6 corner vertices + 6 edge midpoints forming classic 9-white / 9-black Y-pattern)
  const ring2Kinds: ('white' | 'black')[] = [
    'white', 'black', 'black', 'white', 'white', 'black',
    'black', 'white', 'white', 'black', 'black', 'white',
  ];
  for (let i = 0; i < 12; i++) {
    const isCorner = i % 2 === 0;
    let x: number;
    let y: number;

    if (isCorner) {
      const angle = ((i / 2) * Math.PI) / 3 - Math.PI / 2;
      x = CENTER + Math.cos(angle) * (gap * 2);
      y = CENTER + Math.sin(angle) * (gap * 2);
    } else {
      const idxA = Math.floor(i / 2);
      const idxB = (idxA + 1) % 6;
      const a1 = (idxA * Math.PI) / 3 - Math.PI / 2;
      const a2 = (idxB * Math.PI) / 3 - Math.PI / 2;
      x = CENTER + (Math.cos(a1) + Math.cos(a2)) * gap;
      y = CENTER + (Math.sin(a1) + Math.sin(a2)) * gap;
    }

    const kind = ring2Kinds[i];
    if (kind === 'white') whiteCount++;
    else blackCount++;

    coins.push({
      id: `${kind}_${kind === 'white' ? whiteCount : blackCount}`,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: COIN_RADIUS,
      mass: COIN_MASS,
      pocketed: false,
    });
  }

  return coins;
}

export function createStriker(turn: PlayerTurn, mode: CarromMode, x = CENTER): CarromBody {
  return {
    id: 'striker',
    kind: 'striker',
    x,
    y: getBaselineY(turn, mode),
    vx: 0,
    vy: 0,
    radius: STRIKER_RADIUS,
    mass: STRIKER_MASS,
    pocketed: false,
  };
}

export function createInitialCarromState(
  mode: CarromMode,
  difficulty: CarromDifficulty
): CarromState {
  const coins = createInitialRack();
  const strikerX = findValidStrikerX(CENTER, BASELINE_P1_Y, coins);
  return {
    mode,
    difficulty,
    phase: 'aiming',
    turn: 'p1',
    queenStatus: 'on_board',
    coins,
    striker: createStriker('p1', mode, strikerX),
    strikerX,
    shotsTaken: 0,
    p1Score: 0,
    p2Score: 0,
    p1ReturnedCoins: 0,
    p2ReturnedCoins: 0,
    turnSummary: {
      pocketedWhite: 0,
      pocketedBlack: 0,
      pocketedQueen: false,
      strikerPocketed: false,
    },
    statusMessage:
      mode === 'practice'
        ? 'Practice Mode: Slide striker & drag back to sink all coins!'
        : 'Player 1 (White) — Slide striker on baseline & pull back to shoot.',
    winner: null,
    effects: [],
  };
}

export function isStrikerOverlapping(x: number, y: number, coins: CarromBody[]): boolean {
  for (const c of coins) {
    if (c.pocketed) continue;
    const dx = x - c.x;
    const dy = y - c.y;
    const minDist = STRIKER_RADIUS + c.radius + 1.5;
    if (dx * dx + dy * dy < minDist * minDist) {
      return true;
    }
  }
  return false;
}

export function findValidStrikerX(preferredX: number, y: number, coins: CarromBody[]): number {
  const clamped = Math.max(BASELINE_MIN_X, Math.min(BASELINE_MAX_X, preferredX));
  if (!isStrikerOverlapping(clamped, y, coins)) return clamped;

  for (let offset = 6; offset <= BASELINE_MAX_X - BASELINE_MIN_X; offset += 6) {
    const right = clamped + offset;
    if (right <= BASELINE_MAX_X && !isStrikerOverlapping(right, y, coins)) return right;
    const left = clamped - offset;
    if (left >= BASELINE_MIN_X && !isStrikerOverlapping(left, y, coins)) return left;
  }
  return clamped;
}

export function findFreeCenterSpot(coins: CarromBody[]): { x: number; y: number } {
  if (!isStrikerOverlapping(CENTER, CENTER, coins)) {
    return { x: CENTER, y: CENTER };
  }
  for (let r = 8; r <= 120; r += 8) {
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {
      const cx = CENTER + Math.cos(a) * r;
      const cy = CENTER + Math.sin(a) * r;
      const collides = coins.some((c) => {
        if (c.pocketed) return false;
        const dx = cx - c.x;
        const dy = cy - c.y;
        return dx * dx + dy * dy < (COIN_RADIUS * 2 + 2) ** 2;
      });
      if (!collides) return { x: cx, y: cy };
    }
  }
  return { x: CENTER, y: CENTER };
}

function resolveBodyCollision(a: CarromBody, b: CarromBody, restitution: number): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distSq = dx * dx + dy * dy;
  const minDist = a.radius + b.radius;

  if (distSq >= minDist * minDist || distSq === 0) return false;

  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;

  // Separate overlapping bodies proportionally to inverse mass
  const invMassA = 1 / a.mass;
  const invMassB = 1 / b.mass;
  const totalInvMass = invMassA + invMassB;
  const overlap = minDist - dist;

  a.x -= nx * overlap * (invMassA / totalInvMass);
  a.y -= ny * overlap * (invMassA / totalInvMass);
  b.x += nx * overlap * (invMassB / totalInvMass);
  b.y += ny * overlap * (invMassB / totalInvMass);

  // Relative velocity along normal
  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const velAlongNormal = rvx * nx + rvy * ny;
  if (velAlongNormal > 0) return true;

  const j = (-(1 + restitution) * velAlongNormal) / totalInvMass;
  const impulseX = j * nx;
  const impulseY = j * ny;

  a.vx -= impulseX * invMassA;
  a.vy -= impulseY * invMassA;
  b.vx += impulseX * invMassB;
  b.vy += impulseY * invMassB;

  return true;
}

export interface PhysicsStepResult {
  anyMoving: boolean;
  hadCollision: boolean;
  maxImpactSpeed: number;
  pocketedNow: CarromBody[];
  newEffects: PocketEffect[];
}

export function stepCarromPhysics(state: CarromState, dt: number): PhysicsStepResult {
  const substeps = 8;
  const subDt = dt / substeps;
  const frictionPerStep = Math.pow(0.985, (dt * 60) / substeps);

  const bodies: CarromBody[] = [
    ...state.coins.filter((c) => !c.pocketed),
    ...(state.striker.pocketed ? [] : [state.striker]),
  ];

  let hadCollision = false;
  let maxImpactSpeed = 0;
  const pocketedNow: CarromBody[] = [];
  const newEffects: PocketEffect[] = [];

  for (let step = 0; step < substeps; step++) {
    // 1. Integrate positions & apply friction
    for (const b of bodies) {
      if (b.pocketed) continue;
      b.x += b.vx * subDt;
      b.y += b.vy * subDt;
      b.vx *= frictionPerStep;
      b.vy *= frictionPerStep;
    }

    // 2. Check pocket captures before wall bounce so corner shots drop smoothly
    for (const b of bodies) {
      if (b.pocketed) continue;
      for (const p of POCKETS) {
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        const captureR = b.kind === 'striker' ? POCKET_CAPTURE_RADIUS - 2 : POCKET_CAPTURE_RADIUS;
        if (dx * dx + dy * dy <= captureR * captureR) {
          b.pocketed = true;
          b.vx = 0;
          b.vy = 0;
          pocketedNow.push(b);
          newEffects.push({
            x: p.x,
            y: p.y,
            color:
              b.kind === 'queen'
                ? '#ef4444'
                : b.kind === 'white'
                ? '#fef3c7'
                : b.kind === 'black'
                ? '#38bdf8'
                : '#f97316',
            life: 1,
          });
          break;
        }
      }
    }

    // 3. Wall / cushion collisions
    const wallRestitution = 0.82;
    for (const b of bodies) {
      if (b.pocketed) continue;
      const minBound = INNER_MIN + b.radius;
      const maxBound = INNER_MAX - b.radius;

      if (b.x < minBound) {
        b.x = minBound;
        b.vx = Math.abs(b.vx) * wallRestitution;
        hadCollision = true;
      } else if (b.x > maxBound) {
        b.x = maxBound;
        b.vx = -Math.abs(b.vx) * wallRestitution;
        hadCollision = true;
      }

      if (b.y < minBound) {
        b.y = minBound;
        b.vy = Math.abs(b.vy) * wallRestitution;
        hadCollision = true;
      } else if (b.y > maxBound) {
        b.y = maxBound;
        b.vy = -Math.abs(b.vy) * wallRestitution;
        hadCollision = true;
      }
    }

    // 4. Pairwise body collisions
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      if (a.pocketed) continue;
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        if (b.pocketed) continue;
        const relSpeed = Math.hypot(b.vx - a.vx, b.vy - a.vy);
        const rest = a.kind === 'striker' || b.kind === 'striker' ? 0.9 : 0.88;
        if (resolveBodyCollision(a, b, rest)) {
          hadCollision = true;
          if (relSpeed > maxImpactSpeed) maxImpactSpeed = relSpeed;
        }
      }
    }
  }

  // Stop negligible micro-drift
  let anyMoving = false;
  for (const b of bodies) {
    if (b.pocketed) continue;
    const speedSq = b.vx * b.vx + b.vy * b.vy;
    if (speedSq < 36) {
      b.vx = 0;
      b.vy = 0;
    } else {
      anyMoving = true;
    }
  }

  return { anyMoving, hadCollision, maxImpactSpeed, pocketedNow, newEffects };
}
