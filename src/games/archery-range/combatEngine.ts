import { getStorageItem, setStorageItem } from '../../lib/storage';
import type {
  ArcherEntity,
  CombatArrow,
  CombatDifficulty,
  CombatStats,
  EnemyArchetype,
} from './types';

export const ARENA_WIDTH = 960;
export const ARENA_HEIGHT = 540;
export const GROUND_Y = 472;
export const GRAVITY = 540;

export const PLAYER_X = 116;
export const PLAYER_Y = GROUND_Y;
export const PLAYER_MAX_HP = 100;

export const MIN_LAUNCH_SPEED = 390;
export const MAX_LAUNCH_SPEED = 980;

const STATS_KEY = 'archers_combat_stats_v1';

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function getBowPosition(archer: ArcherEntity): { x: number; y: number } {
  return {
    x: archer.x + (archer.isPlayer ? 10 : -10),
    y: archer.y - 42,
  };
}

/**
 * Solves a realistic gravity-compensated ballistic aim angle and power
 * in Canvas coordinates (+X right, +Y down, +GRAVITY down)
 * from (fromX, fromY) to (targetX, targetY).
 */
export function solveBallisticShot(
  fromX: number,
  fromY: number,
  targetX: number,
  targetY: number,
  inaccuracyRad = 0,
  powerJitter = 0
): { angle: number; power: number } {
  const dx = targetX - fromX;
  const dy = targetY - fromY; // +dy means target is BELOW shooter in Canvas coords
  const absDx = Math.abs(dx);

  if (absDx < 2) {
    const verticalAngle = dy >= 0 ? Math.PI / 2 : -Math.PI / 2;
    return {
      angle: normalizeAngle(verticalAngle + inaccuracyRad),
      power: 0.6,
    };
  }

  let power = clamp(0.46 + (absDx / 900) * 0.42 + powerJitter, 0.38, 0.96);
  const g = GRAVITY;

  const computeTheta = (p: number): number | null => {
    const speed = MIN_LAUNCH_SPEED + p * (MAX_LAUNCH_SPEED - MIN_LAUNCH_SPEED);
    const v2 = speed * speed;
    const v4 = v2 * v2;
    // Canvas Y is downward: y(t) = y0 + vy*t + 0.5*g*t^2
    const disc = v4 - g * (g * absDx * absDx - 2 * dy * v2);
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    // theta > 0 means elevation ABOVE horizontal
    return Math.atan((v2 - root) / (g * absDx));
  };

  let theta = computeTheta(power);
  if (theta === null) {
    // Boost power if target is out of low-arc range at initial power
    power = 0.98;
    theta = computeTheta(power);
  }
  if (theta === null) {
    // Optimal 45-deg elevation fallback
    theta = Math.PI / 4;
  }

  // Convert elevation above horizontal (theta > 0 = UP) to Canvas angle (+Y down):
  // Rightward: -theta (negative = UP); Leftward: -PI + theta (sin(-PI+theta) = -sin(theta) < 0 = UP)
  const baseAngle = dx >= 0 ? -theta : -Math.PI + theta;

  return {
    angle: normalizeAngle(baseAngle + inaccuracyRad),
    power,
  };
}

export function createPlayerArcher(): ArcherEntity {
  return {
    id: 0,
    isPlayer: true,
    x: PLAYER_X,
    y: PLAYER_Y,
    hp: PLAYER_MAX_HP,
    maxHp: PLAYER_MAX_HP,
    aimAngle: -0.35,
    drawPower: 0,
    isDrawing: false,
    hitFlash: 0,
    color: '#f97316',
  };
}

export function spawnWaveEnemies(
  wave: number,
  difficulty: CombatDifficulty,
  nextIdStart: number
): ArcherEntity[] {
  const count = Math.min(4, 1 + Math.floor(wave / 2));
  const enemies: ArcherEntity[] = [];

  const spreadBase = difficulty === 'hard' ? 0.045 : difficulty === 'normal' ? 0.095 : 0.16;
  const intervalBase = difficulty === 'hard' ? 1.8 : difficulty === 'normal' ? 2.5 : 3.3;

  // Divide right-side arena into non-overlapping horizontal slots
  const minX = 480;
  const maxX = 885;
  const slotWidth = (maxX - minX) / count;

  for (let i = 0; i < count; i++) {
    const x = minX + slotWidth * i + slotWidth * (0.25 + Math.random() * 0.5);
    // Some enemies spawn on elevated stone/wood perches in wave 2+
    const elevated = wave >= 2 && Math.random() < 0.45;
    const y = elevated ? GROUND_Y - (55 + Math.floor(Math.random() * 125)) : GROUND_Y;

    const roll = Math.random();
    const archetype: EnemyArchetype =
      wave >= 3 && roll < 0.25 ? 'guardian' : roll < 0.6 ? 'scout' : 'marksman';

    const maxHp =
      archetype === 'guardian' ? 75 + wave * 5 : archetype === 'scout' ? 35 : 50 + wave * 3;
    const color =
      archetype === 'guardian' ? '#a855f7' : archetype === 'scout' ? '#ef4444' : '#38bdf8';

    // Stagger initial reaction timers so enemies never all fire simultaneously
    const initialDelay = 0.7 + i * 0.85 + Math.random() * 0.9;
    const attackInterval = Math.max(1.2, intervalBase - wave * 0.06 + (Math.random() - 0.5) * 0.7);
    const drawDuration = difficulty === 'hard' ? 0.65 : difficulty === 'normal' ? 0.9 : 1.15;

    const spread = (Math.random() * 2 - 1) * spreadBase;
    const initialAim = solveBallisticShot(x - 10, y - 42, PLAYER_X, PLAYER_Y - 36, spread);

    enemies.push({
      id: nextIdStart + i,
      isPlayer: false,
      x,
      y,
      hp: maxHp,
      maxHp,
      aimAngle: initialAim.angle,
      drawPower: 0,
      isDrawing: false,
      hitFlash: 0,
      color,
      archetype,
      aiState: 'cooldown',
      aiTimer: initialDelay,
      aiAttackInterval: attackInterval,
      aiDrawDuration: drawDuration,
      aiTargetAngle: initialAim.angle,
      aiTargetPower: initialAim.power,
    });
  }

  return enemies;
}

export function createCombatArrow(
  id: number,
  archer: ArcherEntity,
  angle: number,
  power: number,
  damage: number
): CombatArrow {
  const bow = getBowPosition(archer);
  const clampedP = clamp(power, 0.2, 1.0);
  const speed = MIN_LAUNCH_SPEED + clampedP * (MAX_LAUNCH_SPEED - MIN_LAUNCH_SPEED);

  return {
    id,
    owner: archer.isPlayer ? 'player' : 'enemy',
    x: bow.x,
    y: bow.y,
    prevX: bow.x,
    prevY: bow.y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    angle,
    damage,
    active: true,
  };
}

export function stepCombatArrow(arrow: CombatArrow, dt: number): CombatArrow {
  if (!arrow.active) return arrow;
  const nextVy = arrow.vy + GRAVITY * dt;
  const nextX = arrow.x + arrow.vx * dt;
  const nextY = arrow.y + nextVy * dt;
  return {
    ...arrow,
    prevX: arrow.x,
    prevY: arrow.y,
    x: nextX,
    y: nextY,
    vy: nextVy,
    angle: Math.atan2(nextVy, arrow.vx),
  };
}

/**
 * Checks whether an arrow segment hits an archer's head or body hitbox.
 */
export function checkArrowHitArcher(
  arrow: CombatArrow,
  archer: ArcherEntity
): { hit: boolean; headshot: boolean; damage: number } | null {
  if (!arrow.active || archer.hp <= 0) return null;
  if (arrow.owner === 'player' && archer.isPlayer) return null;
  if (arrow.owner === 'enemy' && !archer.isPlayer) return null;

  // Sample 3 points along segment to prevent tunneling
  for (let i = 0; i <= 3; i++) {
    const t = i / 3;
    const px = arrow.prevX + (arrow.x - arrow.prevX) * t;
    const py = arrow.prevY + (arrow.y - arrow.prevY) * t;

    // Head circle center at (archer.x, archer.y - 60), radius 10
    const headDist = Math.hypot(px - archer.x, py - (archer.y - 60));
    if (headDist <= 11) {
      return { hit: true, headshot: true, damage: Math.round(arrow.damage * 1.8) };
    }

    // Body capsule: x in [x-12, x+12], y in [y-50, y]
    if (
      px >= archer.x - 13 &&
      px <= archer.x + 13 &&
      py >= archer.y - 50 &&
      py <= archer.y
    ) {
      return { hit: true, headshot: false, damage: arrow.damage };
    }
  }

  return null;
}

/**
 * Advances an AI enemy archer's state machine independently.
 * Returns a newly fired arrow if the AI finished drawing and released.
 */
export function stepEnemyAi(
  enemy: ArcherEntity,
  player: ArcherEntity,
  difficulty: CombatDifficulty,
  dt: number,
  nextArrowId: number
): { enemy: ArcherEntity; firedArrow: CombatArrow | null } {
  if (enemy.hp <= 0 || player.hp <= 0) {
    return { enemy, firedArrow: null };
  }

  const spreadBase = difficulty === 'hard' ? 0.035 : difficulty === 'normal' ? 0.075 : 0.14;
  const powerJitterBase = difficulty === 'hard' ? 0.025 : difficulty === 'normal' ? 0.05 : 0.08;
  const enemyDmg = difficulty === 'hard' ? 20 : difficulty === 'normal' ? 15 : 11;

  let timer = (enemy.aiTimer ?? 1.5) - dt;
  let state = enemy.aiState ?? 'cooldown';
  let drawPower = enemy.drawPower;
  let aimAngle = enemy.aimAngle;
  let targetAngle = enemy.aiTargetAngle ?? enemy.aimAngle;
  let targetPower = enemy.aiTargetPower ?? 0.7;
  let shotSpread = enemy.aiShotSpread ?? 0;
  let powerJitter = enemy.aiPowerJitter ?? 0;
  let firedArrow: CombatArrow | null = null;

  const bow = getBowPosition(enemy);

  if (state === 'cooldown') {
    drawPower = 0;
    // Continuously track player's current position during cooldown so bow points naturally at player
    const trackSolved = solveBallisticShot(bow.x, bow.y, player.x, player.y - 36, 0, 0);
    targetAngle = trackSolved.angle;
    const angleDiff = normalizeAngle(targetAngle - aimAngle);
    aimAngle = normalizeAngle(aimAngle + angleDiff * Math.min(1, dt * 6));

    if (timer <= 0) {
      // Pick fresh randomized accuracy offset & power jitter for this shot
      shotSpread = (Math.random() * 2 - 1) * spreadBase;
      powerJitter = (Math.random() * 2 - 1) * powerJitterBase;
      const solved = solveBallisticShot(
        bow.x,
        bow.y,
        player.x,
        player.y - 36,
        shotSpread,
        powerJitter
      );
      targetAngle = solved.angle;
      targetPower = solved.power;
      state = 'drawing';
      timer = enemy.aiDrawDuration ?? 0.9;
    }
  } else if (state === 'drawing') {
    const dur = enemy.aiDrawDuration ?? 0.9;
    const progress = clamp(1 - timer / dur, 0, 1);
    drawPower = progress * targetPower;

    // Continuously update aim if player moves while AI is drawing
    const solved = solveBallisticShot(
      bow.x,
      bow.y,
      player.x,
      player.y - 36,
      shotSpread,
      powerJitter
    );
    targetAngle = solved.angle;
    targetPower = solved.power;

    // Smoothly rotate bow toward targetAngle using shortest angular path
    const angleDiff = normalizeAngle(targetAngle - aimAngle);
    aimAngle = normalizeAngle(aimAngle + angleDiff * Math.min(1, dt * 10));

    if (timer <= 0) {
      // Fire arrow along the bow's actual direction (aimAngle)
      firedArrow = createCombatArrow(nextArrowId, enemy, aimAngle, targetPower, enemyDmg);
      state = 'cooldown';
      drawPower = 0;
      const baseInterval = enemy.aiAttackInterval ?? 2.4;
      timer = baseInterval * (0.75 + Math.random() * 0.5);
    }
  }

  return {
    enemy: {
      ...enemy,
      aiState: state,
      aiTimer: timer,
      aimAngle,
      drawPower,
      isDrawing: state === 'drawing',
      aiTargetAngle: targetAngle,
      aiTargetPower: targetPower,
      aiShotSpread: shotSpread,
      aiPowerJitter: powerJitter,
      hitFlash: Math.max(0, enemy.hitFlash - dt),
    },
    firedArrow,
  };
}

export function getCombatStats(): CombatStats {
  return getStorageItem<CombatStats>(STATS_KEY, {
    bestScore: 0,
    bestWave: 1,
    totalDefeated: 0,
  });
}

export function saveCombatStats(
  score: number,
  wave: number,
  defeatedCount: number
): { stats: CombatStats; isNewBest: boolean } {
  const cur = getCombatStats();
  const isNewBest = score > cur.bestScore;
  const next: CombatStats = {
    bestScore: Math.max(cur.bestScore, score),
    bestWave: Math.max(cur.bestWave, wave),
    totalDefeated: cur.totalDefeated + defeatedCount,
  };
  setStorageItem(STATS_KEY, next);
  return { stats: next, isNewBest };
}
