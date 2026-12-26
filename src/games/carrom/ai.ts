import {
  BASELINE_MAX_X,
  BASELINE_MIN_X,
  BASELINE_P2_Y,
  MAX_SHOT_SPEED,
  POCKETS,
  STRIKER_RADIUS,
  isStrikerOverlapping,
} from './physics';
import type { CarromBody, CarromDifficulty, CarromState } from './types';

export interface AiShotPlan {
  strikerX: number;
  vx: number;
  vy: number;
}

function segmentClear(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  bodies: CarromBody[],
  clearanceRadius: number,
  ignoreIds: Set<string>
): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1) return true;

  for (const body of bodies) {
    if (body.pocketed || ignoreIds.has(body.id)) continue;
    const t = Math.max(0, Math.min(1, ((body.x - ax) * dx + (body.y - ay) * dy) / lenSq));
    const projX = ax + t * dx;
    const projY = ay + t * dy;
    const dist = Math.hypot(body.x - projX, body.y - projY);
    if (dist < body.radius + clearanceRadius - 2) {
      return false;
    }
  }
  return true;
}

export function computeAiCarromShot(state: CarromState, difficulty: CarromDifficulty): AiShotPlan {
  const activeCoins = state.coins.filter((c) => !c.pocketed);
  const blackCoins = activeCoins.filter((c) => c.kind === 'black');
  const queen = activeCoins.find((c) => c.kind === 'queen');

  // Prefer covering Queen if pending_p2; otherwise include Queen when <= 5 black coins remain
  const targets: CarromBody[] = [...blackCoins];
  if (queen && (state.queenStatus === 'pending_p2' || blackCoins.length <= 5)) {
    targets.push(queen);
  }

  let bestScore = -Infinity;
  let bestPlan: AiShotPlan | null = null;

  // Sample candidate striker positions along top baseline
  const candidateXs: number[] = [];
  for (let x = BASELINE_MIN_X; x <= BASELINE_MAX_X; x += 26) {
    if (!isStrikerOverlapping(x, BASELINE_P2_Y, activeCoins)) {
      candidateXs.push(x);
    }
  }
  if (candidateXs.length === 0) {
    candidateXs.push(400);
  }

  for (const target of targets) {
    for (const pocket of POCKETS) {
      const toPocketX = pocket.x - target.x;
      const toPocketY = pocket.y - target.y;
      const toPocketDist = Math.hypot(toPocketX, toPocketY);
      if (toPocketDist < 1) continue;

      const ux = toPocketX / toPocketDist;
      const uy = toPocketY / toPocketDist;

      // Ghost ball position behind target coin along pocket line
      const ghostX = target.x - ux * (STRIKER_RADIUS + target.radius);
      const ghostY = target.y - uy * (STRIKER_RADIUS + target.radius);

      const ignoreSet = new Set<string>([target.id]);
      const pocketPathClear = segmentClear(
        target.x,
        target.y,
        pocket.x,
        pocket.y,
        activeCoins,
        target.radius * 0.9,
        ignoreSet
      );

      for (const sx of candidateXs) {
        const toGhostX = ghostX - sx;
        const toGhostY = ghostY - BASELINE_P2_Y;
        const strikerDist = Math.hypot(toGhostX, toGhostY);
        if (strikerDist < 10) continue;

        const svx = toGhostX / strikerDist;
        const svy = toGhostY / strikerDist;

        // Alignment between striker shot vector and target-to-pocket vector
        const cutDot = svx * ux + svy * uy;
        if (cutDot < 0.28) continue; // Reject extreme back-cuts

        const strikerPathClear = segmentClear(
          sx,
          BASELINE_P2_Y,
          ghostX,
          ghostY,
          activeCoins,
          STRIKER_RADIUS * 0.92,
          ignoreSet
        );

        let score = cutDot * 100 - toPocketDist * 0.08 - strikerDist * 0.03;
        if (pocketPathClear) score += 80;
        if (strikerPathClear) score += 90;
        if (target.kind === 'queen') score += state.queenStatus === 'pending_p2' ? -30 : 25;

        if (score > bestScore) {
          bestScore = score;
          const baseSpeed = Math.min(
            MAX_SHOT_SPEED * 0.88,
            Math.max(760, 560 + (strikerDist + toPocketDist) * 0.82 + (1 - cutDot) * 260)
          );
          bestPlan = {
            strikerX: sx,
            vx: svx * baseSpeed,
            vy: svy * baseSpeed,
          };
        }
      }
    }
  }

  // Fallback: hit closest black coin directly with moderate power
  if (!bestPlan && targets.length > 0) {
    const sx = candidateXs[Math.floor(candidateXs.length / 2)];
    const target = targets[0];
    const angle = Math.atan2(target.y - BASELINE_P2_Y, target.x - sx);
    const speed = 1050;
    bestPlan = {
      strikerX: sx,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
    };
  }

  if (!bestPlan) {
    return { strikerX: 400, vx: 0, vy: 1100 };
  }

  // Apply difficulty-based human-like angular variance
  const spreadRad =
    difficulty === 'easy'
      ? (6.0 * Math.PI) / 180
      : difficulty === 'medium'
      ? (2.4 * Math.PI) / 180
      : (0.65 * Math.PI) / 180;
  const noise = (Math.random() * 2 - 1) * spreadRad;
  const speed = Math.hypot(bestPlan.vx, bestPlan.vy);
  const angle = Math.atan2(bestPlan.vy, bestPlan.vx) + noise;

  return {
    strikerX: bestPlan.strikerX,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
  };
}
