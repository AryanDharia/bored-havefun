import type { ArrowState, HitResult, TargetConfig } from './types';

export const CANVAS_WIDTH = 960;
export const CANVAS_HEIGHT = 540;
export const GROUND_Y = 472;
export const BOW_X = 112;
export const BOW_Y = 344;

export const GRAVITY = 520;
export const MIN_LAUNCH_SPEED = 430;
export const MAX_LAUNCH_SPEED = 1120;

export const MIN_AIM_ANGLE = -Math.PI * 0.44; // ~ -79 deg (steep upward)
export const MAX_AIM_ANGLE = Math.PI * 0.16;  // ~ +29 deg (slightly downward)

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function createTarget(
  baseX: number,
  baseY: number,
  radius: number,
  moveAmpY = 0,
  moveSpeedY = 0,
  moveAmpX = 0,
  moveSpeedX = 0,
  phase = 0
): TargetConfig {
  return {
    baseX,
    baseY,
    x: baseX,
    y: baseY,
    radius,
    moveAmpY,
    moveSpeedY,
    moveAmpX,
    moveSpeedX,
    phase,
  };
}

export function updateTargetPosition(target: TargetConfig, timeSec: number): TargetConfig {
  const x =
    target.moveAmpX > 0
      ? target.baseX + Math.sin(timeSec * target.moveSpeedX + target.phase) * target.moveAmpX
      : target.baseX;
  const y =
    target.moveAmpY > 0
      ? target.baseY + Math.sin(timeSec * target.moveSpeedY + target.phase) * target.moveAmpY
      : target.baseY;
  return { ...target, x, y };
}

export function launchArrow(
  angleRad: number,
  power: number,
  originX = BOW_X,
  originY = BOW_Y
): ArrowState {
  const clampedPower = clamp(power, 0.15, 1.0);
  const clampedAngle = clamp(angleRad, MIN_AIM_ANGLE, MAX_AIM_ANGLE);
  const speed = MIN_LAUNCH_SPEED + clampedPower * (MAX_LAUNCH_SPEED - MIN_LAUNCH_SPEED);
  const vx = Math.cos(clampedAngle) * speed;
  const vy = Math.sin(clampedAngle) * speed;

  return {
    x: originX,
    y: originY,
    prevX: originX,
    prevY: originY,
    vx,
    vy,
    angle: clampedAngle,
    active: true,
  };
}

/**
 * Deterministic physics step for an arrow in flight.
 * Wind acts as horizontal acceleration (positive = tailwind, negative = headwind).
 */
export function stepArrowPhysics(
  arrow: ArrowState,
  windAccel: number,
  dt: number
): ArrowState {
  if (!arrow.active) return arrow;

  const nextVx = arrow.vx + windAccel * dt;
  const nextVy = arrow.vy + GRAVITY * dt;
  const nextX = arrow.x + nextVx * dt;
  const nextY = arrow.y + nextVy * dt;
  const nextAngle = Math.atan2(nextVy, nextVx);

  return {
    x: nextX,
    y: nextY,
    prevX: arrow.x,
    prevY: arrow.y,
    vx: nextVx,
    vy: nextVy,
    angle: nextAngle,
    active: true,
  };
}

/**
 * Predicts trajectory points using the exact same physics step for the aiming guide.
 */
export function predictTrajectory(
  angleRad: number,
  power: number,
  windAccel: number,
  steps = 26,
  stepDt = 0.045
): { x: number; y: number }[] {
  let sim = launchArrow(angleRad, power);
  const pts: { x: number; y: number }[] = [];

  for (let i = 0; i < steps; i++) {
    sim = stepArrowPhysics(sim, windAccel, stepDt);
    if (sim.y > GROUND_Y || sim.x > CANVAS_WIDTH) break;
    pts.push({ x: sim.x, y: sim.y });
  }
  return pts;
}

/**
 * Scores a hit based on normalized radial distance [0..1] from target center.
 */
export function scoreTargetRing(normalizedDist: number): {
  points: number;
  ringName: string;
  isBullseye: boolean;
} {
  if (normalizedDist <= 0.16) {
    return { points: 100, ringName: 'Bullseye', isBullseye: true };
  }
  if (normalizedDist <= 0.36) {
    return { points: 50, ringName: 'Inner Ring', isBullseye: false };
  }
  if (normalizedDist <= 0.58) {
    return { points: 30, ringName: 'Middle Ring', isBullseye: false };
  }
  if (normalizedDist <= 0.8) {
    return { points: 20, ringName: 'Outer Inner', isBullseye: false };
  }
  if (normalizedDist <= 1.0) {
    return { points: 10, ringName: 'Outer Ring', isBullseye: false };
  }
  return { points: 0, ringName: 'Miss', isBullseye: false };
}

/**
 * Swept collision detection against the vertical target plane at target.x.
 */
export function checkArrowTargetHit(
  arrow: ArrowState,
  target: TargetConfig
): HitResult | null {
  if (!arrow.active) return null;

  // Check if arrow crossed target.x from left to right
  if (arrow.prevX <= target.x && arrow.x >= target.x) {
    const dx = arrow.x - arrow.prevX;
    const t = dx !== 0 ? (target.x - arrow.prevX) / dx : 0;
    const hitY = arrow.prevY + t * (arrow.y - arrow.prevY);
    const offsetY = hitY - target.y;
    const radialDist = Math.abs(offsetY);
    const normalizedDist = radialDist / target.radius;

    if (normalizedDist <= 1.0) {
      const scored = scoreTargetRing(normalizedDist);
      return {
        hit: true,
        hitX: target.x,
        hitY,
        offsetY,
        normalizedDist,
        points: scored.points,
        ringName: scored.ringName,
        isBullseye: scored.isBullseye,
      };
    }
  }

  return null;
}

/**
 * Computes aim angle & power from a pointer drag vector relative to bow origin
 * or direct target-pointing aim.
 */
export function computeAimFromPointer(
  pointerX: number,
  pointerY: number,
  bowX = BOW_X,
  bowY = BOW_Y
): number {
  const dx = Math.max(20, pointerX - bowX);
  const dy = pointerY - bowY;
  return clamp(Math.atan2(dy, dx), MIN_AIM_ANGLE, MAX_AIM_ANGLE);
}
