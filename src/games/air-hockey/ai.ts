import { clampPaddleToHalf } from './physics';
import {
  GOAL_LEFT,
  GOAL_RIGHT,
  PADDLE_RADIUS,
  PUCK_RADIUS,
  RINK_CENTER_X,
  RINK_CENTER_Y,
  RINK_LEFT,
  RINK_RIGHT,
  RINK_TOP,
  type AirHockeyState,
  type AiDifficulty,
  type AiMemory,
} from './types';

export interface AiConfig {
  maxSpeed: number;
  reactionInterval: number;
  predictionHorizon: number;
  aimError: number;
  aggression: number; // 0..1 likelihood to step up and attack
}

export const AI_CONFIGS: Record<AiDifficulty, AiConfig> = {
  easy: {
    maxSpeed: 390,
    reactionInterval: 0.14,
    predictionHorizon: 0.25,
    aimError: 54,
    aggression: 0.42,
  },
  normal: {
    maxSpeed: 620,
    reactionInterval: 0.065,
    predictionHorizon: 0.55,
    aimError: 26,
    aggression: 0.72,
  },
  hard: {
    maxSpeed: 840,
    reactionInterval: 0.025,
    predictionHorizon: 0.85,
    aimError: 8,
    aggression: 0.92,
  },
};

export function createAiMemory(): AiMemory {
  return {
    reactionTimer: 0,
    targetX: RINK_CENTER_X,
    targetY: RINK_TOP + 84,
    attackBias: 0,
    aimError: 0,
  };
}

/**
 * Predicts puck X coordinate when it reaches targetY, accounting for left/right wall banks.
 */
export function predictPuckXAtY(
  px: number,
  py: number,
  vx: number,
  vy: number,
  targetY: number,
  maxTime = 1.0,
): number | null {
  if (Math.abs(vy) < 12) return null;
  const t = (targetY - py) / vy;
  if (t <= 0 || t > maxTime) return null;

  let x = px + vx * t;
  const left = RINK_LEFT + PUCK_RADIUS;
  const right = RINK_RIGHT - PUCK_RADIUS;
  const width = right - left;
  if (width <= 0) return RINK_CENTER_X;

  // Reflect across walls cleanly
  let rel = x - left;
  const period = width * 2;
  rel = ((rel % period) + period) % period;
  if (rel > width) {
    rel = period - rel;
  }
  x = left + rel;
  return x;
}

export function updateAiTarget(
  state: AirHockeyState,
  memory: AiMemory,
  dt: number,
  rng: () => number = Math.random,
): { maxSpeed: number } {
  const cfg = AI_CONFIGS[state.difficulty];
  memory.reactionTimer -= dt;

  if (memory.reactionTimer <= 0) {
    memory.reactionTimer = cfg.reactionInterval * (0.75 + rng() * 0.5);
    memory.aimError = (rng() * 2 - 1) * cfg.aimError;
    // Periodically vary aim toward left corner, center, or right corner of P1 goal
    const cornerRoll = rng();
    if (cornerRoll < 0.38) memory.attackBias = -1;
    else if (cornerRoll > 0.62) memory.attackBias = 1;
    else memory.attackBias = 0;
  }

  const puck = state.puck;
  const ai = state.p2;
  const defenseLineY = RINK_TOP + 76;
  const puckInAiHalf = puck.y < RINK_CENTER_Y + 6;
  const puckApproaching = puck.vy < -35;
  const puckVerySlow = Math.hypot(puck.vx, puck.vy) < 95;

  let desiredX = RINK_CENTER_X;
  let desiredY = defenseLineY;

  if (puckInAiHalf) {
    const behindPuck = ai.y > puck.y + 4;
    if (behindPuck && puck.y < RINK_TOP + 135) {
      // Circle around the puck to avoid own-goaling!
      const goRight = puck.x < RINK_CENTER_X;
      desiredX = puck.x + (goRight ? 62 : -62);
      desiredY = Math.max(RINK_TOP + PADDLE_RADIUS + 4, puck.y - 44);
    } else if (puckApproaching && !puckVerySlow) {
      // Intercept incoming puck with predictive bank tracking
      const interceptY = Math.max(defenseLineY, Math.min(RINK_CENTER_Y - 56, puck.y - 36));
      const predX = predictPuckXAtY(
        puck.x,
        puck.y,
        puck.vx,
        puck.vy,
        interceptY,
        cfg.predictionHorizon,
      );
      desiredX = (predX ?? puck.x) + memory.aimError;
      desiredY = interceptY;
    } else {
      // Attacking shot: position slightly behind puck, angled toward chosen corner of P1 goal
      const goalTargetX =
        memory.attackBias === -1
          ? GOAL_LEFT + 34
          : memory.attackBias === 1
            ? GOAL_RIGHT - 34
            : RINK_CENTER_X;
      const toGoalX = goalTargetX - puck.x;
      const toGoalY = 806 - puck.y;
      const toGoalLen = Math.hypot(toGoalX, toGoalY) || 1;
      const unitX = toGoalX / toGoalLen;
      const unitY = toGoalY / toGoalLen;

      // Strike through the puck toward the target corner
      const aiAlignedBehind =
        ai.y < puck.y - 8 && Math.abs(ai.x - (puck.x - unitX * 26)) < 48;

      if (aiAlignedBehind && cfg.aggression > 0.3) {
        desiredX = puck.x + unitX * 48 + memory.aimError * 0.4;
        desiredY = puck.y + unitY * 56;
      } else {
        desiredX = puck.x - unitX * (PADDLE_RADIUS + PUCK_RADIUS - 4) + memory.aimError * 0.5;
        desiredY = puck.y - unitY * (PADDLE_RADIUS + PUCK_RADIUS - 2);
      }
    }
  } else {
    // Puck is in player's half: recover to smart defensive position
    const predDefenseX = puck.vy < -20
      ? predictPuckXAtY(puck.x, puck.y, puck.vx, puck.vy, defenseLineY, cfg.predictionHorizon)
      : null;

    if (predDefenseX !== null) {
      desiredX = Math.max(GOAL_LEFT - 18, Math.min(GOAL_RIGHT + 18, predDefenseX + memory.aimError * 0.6));
      desiredY = defenseLineY + (cfg.aggression > 0.7 ? 16 : 0);
    } else {
      // Shade gently toward puck X while guarding center of goal
      const shade = (puck.x - RINK_CENTER_X) * (0.28 + cfg.aggression * 0.18);
      desiredX = RINK_CENTER_X + shade;
      desiredY = defenseLineY + (puck.y < RINK_CENTER_Y + 120 ? 34 : 0);
    }
  }

  // Smooth target transition to prevent robotic twitching
  const clamped = clampPaddleToHalf(desiredX, desiredY, 'p2', PADDLE_RADIUS);
  const lerp = state.difficulty === 'hard' ? 0.55 : state.difficulty === 'normal' ? 0.38 : 0.24;
  memory.targetX += (clamped.x - memory.targetX) * lerp;
  memory.targetY += (clamped.y - memory.targetY) * lerp;

  state.p2.targetX = memory.targetX;
  state.p2.targetY = memory.targetY;

  return { maxSpeed: cfg.maxSpeed };
}
