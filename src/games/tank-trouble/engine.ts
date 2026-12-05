import type { BulletState, MazeGrid, TankState, WallRect } from './types';

export const TANK_SPEED = 148;
export const TANK_ROTATE_SPEED = 3.4; // rad/s
export const TANK_RADIUS = 15;
export const BULLET_SPEED = 320;
export const BULLET_RADIUS = 4.5;
export const MAX_BULLETS_PER_TANK = 5;
export const BULLET_MAX_LIFE = 5.5;
export const BULLET_MAX_BOUNCES = 7;
export const FIRE_COOLDOWN = 0.28;

export interface TankInput {
  forward: number; // -1..1
  turn: number;    // -1..1
  shoot: boolean;
}

export function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Resolves a circle against a list of axis-aligned wall rectangles so tanks
 * slide smoothly along maze corridors and never pass through walls.
 */
export function resolveCircleWalls(
  x: number,
  y: number,
  radius: number,
  walls: WallRect[],
  arenaW: number,
  arenaH: number
): { x: number; y: number } {
  let cx = Math.max(radius + 4, Math.min(arenaW - radius - 4, x));
  let cy = Math.max(radius + 4, Math.min(arenaH - radius - 4, y));

  // Two passes stabilize corner collisions
  for (let pass = 0; pass < 2; pass++) {
    for (const w of walls) {
      const closestX = Math.max(w.x, Math.min(cx, w.x + w.w));
      const closestY = Math.max(w.y, Math.min(cy, w.y + w.h));
      const dx = cx - closestX;
      const dy = cy - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const overlap = radius - dist;
          cx += (dx / dist) * overlap;
          cy += (dy / dist) * overlap;
        } else {
          // Center inside wall rect: push out along shallowest axis
          const leftPen = cx - w.x;
          const rightPen = w.x + w.w - cx;
          const topPen = cy - w.y;
          const bottomPen = w.y + w.h - cy;
          const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
          if (minPen === leftPen) cx = w.x - radius;
          else if (minPen === rightPen) cx = w.x + w.w + radius;
          else if (minPen === topPen) cy = w.y - radius;
          else cy = w.y + w.h + radius;
        }
      }
    }
  }

  return { x: cx, y: cy };
}

export function stepTank(
  tank: TankState,
  input: TankInput,
  maze: MazeGrid,
  dt: number
): TankState {
  if (!tank.alive) return tank;

  const nextAngle = normalizeAngle(tank.angle + input.turn * TANK_ROTATE_SPEED * dt);
  const nextTurret = nextAngle; // Turret tracks tank facing for crisp classic Tank Trouble control

  const moveDist = input.forward * TANK_SPEED * dt;
  const rawX = tank.x + Math.cos(nextAngle) * moveDist;
  const rawY = tank.y + Math.sin(nextAngle) * moveDist;

  const resolved = resolveCircleWalls(rawX, rawY, tank.radius, maze.walls, maze.width, maze.height);

  return {
    ...tank,
    x: resolved.x,
    y: resolved.y,
    angle: nextAngle,
    turretAngle: nextTurret,
    fireCooldown: Math.max(0, tank.fireCooldown - dt),
    hitFlash: Math.max(0, tank.hitFlash - dt),
  };
}

export function createBulletFromTank(
  tank: TankState,
  nextId: number,
  maze: MazeGrid
): BulletState | null {
  if (!tank.alive || tank.fireCooldown > 0) return null;

  const barrelLen = tank.radius + 7;
  const spawnX = tank.x + Math.cos(tank.turretAngle) * barrelLen;
  const spawnY = tank.y + Math.sin(tank.turretAngle) * barrelLen;

  // Ensure barrel tip isn't inside a wall; if it is, spawn slightly closer to tank center
  let bx = spawnX;
  let by = spawnY;
  for (const w of maze.walls) {
    if (bx >= w.x && bx <= w.x + w.w && by >= w.y && by <= w.y + w.h) {
      bx = tank.x + Math.cos(tank.turretAngle) * (tank.radius * 0.5);
      by = tank.y + Math.sin(tank.turretAngle) * (tank.radius * 0.5);
      break;
    }
  }

  return {
    id: nextId,
    ownerId: tank.id,
    x: bx,
    y: by,
    vx: Math.cos(tank.turretAngle) * BULLET_SPEED,
    vy: Math.sin(tank.turretAngle) * BULLET_SPEED,
    radius: BULLET_RADIUS,
    bouncesLeft: BULLET_MAX_BOUNCES,
    life: BULLET_MAX_LIFE,
    age: 0,
    color: tank.accentColor,
  };
}

/**
 * Sub-stepped bullet movement & ricochet against maze walls.
 * Prevents tunneling through thin walls even at high frame deltas.
 */
export function stepBullet(
  bullet: BulletState,
  maze: MazeGrid,
  dt: number
): { bullet: BulletState | null; bounced: boolean } {
  const totalLife = bullet.life - dt;
  if (totalLife <= 0) return { bullet: null, bounced: false };

  const subSteps = 4;
  const subDt = dt / subSteps;
  let x = bullet.x;
  let y = bullet.y;
  let vx = bullet.vx;
  let vy = bullet.vy;
  let bouncesLeft = bullet.bouncesLeft;
  let bounced = false;

  for (let s = 0; s < subSteps; s++) {
    const nextX = x + vx * subDt;
    const nextY = y + vy * subDt;

    // Try X movement first
    let hitX = false;
    for (const w of maze.walls) {
      if (circleIntersectsRect(nextX, y, bullet.radius, w)) {
        hitX = true;
        break;
      }
    }
    if (hitX) {
      vx = -vx;
      bouncesLeft--;
      bounced = true;
      if (bouncesLeft < 0) return { bullet: null, bounced: true };
    } else {
      x = nextX;
    }

    // Try Y movement second
    let hitY = false;
    for (const w of maze.walls) {
      if (circleIntersectsRect(x, nextY, bullet.radius, w)) {
        hitY = true;
        break;
      }
    }
    if (hitY) {
      vy = -vy;
      bouncesLeft--;
      bounced = true;
      if (bouncesLeft < 0) return { bullet: null, bounced: true };
    } else {
      y = nextY;
    }
  }

  return {
    bullet: {
      ...bullet,
      x,
      y,
      vx,
      vy,
      bouncesLeft,
      life: totalLife,
      age: bullet.age + dt,
    },
    bounced,
  };
}

export function circleIntersectsRect(
  cx: number,
  cy: number,
  r: number,
  rect: WallRect
): boolean {
  const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < r * r;
}

export function checkBulletTankHit(bullet: BulletState, tank: TankState): boolean {
  if (!tank.alive) return false;
  // Brief grace period for owner's own bullet leaving the barrel
  if (bullet.ownerId === tank.id && bullet.age < 0.14) return false;
  const dx = bullet.x - tank.x;
  const dy = bullet.y - tank.y;
  const hitR = bullet.radius + tank.radius;
  return dx * dx + dy * dy <= hitR * hitR;
}
