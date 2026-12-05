import { normalizeAngle, type TankInput } from './engine';
import { cellCenter, findMazePath, hasLineOfSight } from './maze';
import type { BulletState, MazeGrid, TankAiDifficulty, TankState } from './types';

/**
 * Computes intelligent maze navigation, bullet evasion, and line-of-sight / bank-shot aiming
 * for an AI-controlled tank.
 */
export function computeTankAiInput(
  ai: TankState,
  target: TankState,
  bullets: BulletState[],
  maze: MazeGrid,
  difficulty: TankAiDifficulty,
  timeSec: number
): TankInput {
  if (!ai.alive || !target.alive) {
    return { forward: 0, turn: 0, shoot: false };
  }

  const aiCol = Math.max(0, Math.min(maze.cols - 1, Math.floor(ai.x / maze.cellSize)));
  const aiRow = Math.max(0, Math.min(maze.rows - 1, Math.floor(ai.y / maze.cellSize)));
  const pCol = Math.max(0, Math.min(maze.cols - 1, Math.floor(target.x / maze.cellSize)));
  const pRow = Math.max(0, Math.min(maze.rows - 1, Math.floor(target.y / maze.cellSize)));

  // 1. Check for nearby incoming projectile threat
  let evadeAngle: number | null = null;
  if (difficulty !== 'easy') {
    for (const b of bullets) {
      if (b.ownerId === ai.id && b.age < 0.25) continue;
      const dx = ai.x - b.x;
      const dy = ai.y - b.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 115) {
        const dot = dx * b.vx + dy * b.vy;
        if (dot > 0) {
          // Bullet moving toward AI: steer perpendicular
          const bAngle = Math.atan2(b.vy, b.vx);
          evadeAngle = normalizeAngle(bAngle + Math.PI / 2);
          break;
        }
      }
    }
  }

  // 2. Check direct line-of-sight to player
  const directSight = hasLineOfSight(maze, ai.x, ai.y, target.x, target.y);
  const angleToPlayer = Math.atan2(target.y - ai.y, target.x - ai.x);

  // Aim tolerance & fire rate by difficulty
  const aimThreshold = difficulty === 'hard' ? 0.14 : difficulty === 'normal' ? 0.24 : 0.36;
  const shootChance = difficulty === 'hard' ? 0.95 : difficulty === 'normal' ? 0.72 : 0.45;

  let desiredAngle = ai.angle;
  let forward = 0.85;
  let shoot = false;

  if (evadeAngle !== null) {
    desiredAngle = evadeAngle;
    forward = 1.0;
  } else if (directSight) {
    desiredAngle = angleToPlayer;
    const dist = Math.hypot(target.x - ai.x, target.y - ai.y);
    forward = dist > 150 ? 0.75 : dist < 85 ? -0.4 : 0.25;

    const angleDiff = Math.abs(normalizeAngle(desiredAngle - ai.angle));
    if (angleDiff < aimThreshold && ai.fireCooldown <= 0 && Math.random() < shootChance) {
      shoot = true;
    }
  } else {
    // 3. Navigate maze via BFS shortest path
    const path = findMazePath(maze, aiRow, aiCol, pRow, pCol);
    if (path.length >= 2) {
      const [nextR, nextC] = path[1];
      const wp = cellCenter(nextC, nextR, maze.cellSize);
      desiredAngle = Math.atan2(wp.y - ai.y, wp.x - ai.x);
      forward = difficulty === 'easy' ? 0.68 : 0.92;
    } else {
      // Gentle patrol if already in same cell
      desiredAngle = angleToPlayer + Math.sin(timeSec * 2) * 0.4;
      forward = 0.6;
    }

    // Opportunistic ricochet shot on Normal/Hard when facing down a corridor
    if (difficulty !== 'easy' && ai.fireCooldown <= 0 && Math.random() < 0.03) {
      shoot = true;
    }
  }

  const diff = normalizeAngle(desiredAngle - ai.angle);
  const turn = Math.abs(diff) < 0.06 ? 0 : Math.max(-1, Math.min(1, diff * 2.5));

  return { forward, turn, shoot };
}
