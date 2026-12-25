import {
  CORNER_RADIUS,
  COUNTDOWN_SEC,
  GOAL_DEPTH,
  GOAL_LEFT,
  GOAL_PAUSE_SEC,
  GOAL_RIGHT,
  MAX_PUCK_SPEED,
  PADDLE_MAX_SPEED,
  PADDLE_RADIUS,
  PADDLE_RESTITUTION,
  PADDLE_VELOCITY_TRANSFER,
  PUCK_FRICTION_PER_60HZ,
  PUCK_RADIUS,
  RINK_BOTTOM,
  RINK_CENTER_X,
  RINK_CENTER_Y,
  RINK_LEFT,
  RINK_RIGHT,
  RINK_TOP,
  WALL_RESTITUTION,
  type AirHockeyMode,
  type AirHockeyState,
  type AiDifficulty,
  type Paddle,
  type PhysicsEvent,
  type PlayerSide,
  type Puck,
} from './types';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function getSpeed(vx: number, vy: number): number {
  return Math.hypot(vx, vy);
}

export function createPaddle(side: PlayerSide): Paddle {
  const x = RINK_CENTER_X;
  const y = side === 'p1' ? RINK_BOTTOM - 92 : RINK_TOP + 92;
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    r: PADDLE_RADIUS,
    targetX: x,
    targetY: y,
    hitFlash: 0,
  };
}

export function createPuck(serveTo: PlayerSide | null = null): Puck {
  const offsetY = serveTo === 'p1' ? 110 : serveTo === 'p2' ? -110 : 0;
  return {
    x: RINK_CENTER_X,
    y: RINK_CENTER_Y + offsetY,
    vx: 0,
    vy: 0,
    r: PUCK_RADIUS,
    trail: [],
    lastHitBy: null,
  };
}

export function createInitialAirHockeyState(
  mode: AirHockeyMode = 'ai',
  difficulty: AiDifficulty = 'normal',
  targetScore = 7,
): AirHockeyState {
  return {
    mode,
    difficulty,
    targetScore,
    phase: 'menu',
    scoreP1: 0,
    scoreP2: 0,
    lastScorer: null,
    winner: null,
    countdownTimer: COUNTDOWN_SEC,
    goalTimer: 0,
    matchElapsedSec: 0,
    puck: createPuck(null),
    p1: createPaddle('p1'),
    p2: createPaddle('p2'),
    stats: {
      p1Shots: 0,
      p2Shots: 0,
      p1Saves: 0,
      p2Saves: 0,
      currentRally: 0,
      longestRally: 0,
      fastestPuckPx: 0,
      practiceGoals: 0,
    },
    particles: [],
    callouts: [],
    shakeIntensity: 0,
    pendingEvents: [],
  };
}

export function resetPositions(state: AirHockeyState, serveTo: PlayerSide | null): void {
  state.puck = createPuck(serveTo);
  state.p1 = createPaddle('p1');
  state.p2 = createPaddle('p2');
  state.stats.currentRally = 0;
  state.shakeIntensity = 0;
}

export function clampPaddleToHalf(x: number, y: number, side: PlayerSide, r = PADDLE_RADIUS): { x: number; y: number } {
  const minX = RINK_LEFT + r;
  const maxX = RINK_RIGHT - r;
  let minY: number;
  let maxY: number;
  if (side === 'p1') {
    minY = RINK_CENTER_Y + r + 2;
    maxY = RINK_BOTTOM - r;
  } else {
    minY = RINK_TOP + r;
    maxY = RINK_CENTER_Y - r - 2;
  }

  let cx = clamp(x, minX, maxX);
  let cy = clamp(y, minY, maxY);

  // Keep paddle inside rounded corners of the rink
  const corners = [
    { x: RINK_LEFT + CORNER_RADIUS, y: RINK_TOP + CORNER_RADIUS, dx: -1, dy: -1 },
    { x: RINK_RIGHT - CORNER_RADIUS, y: RINK_TOP + CORNER_RADIUS, dx: 1, dy: -1 },
    { x: RINK_LEFT + CORNER_RADIUS, y: RINK_BOTTOM - CORNER_RADIUS, dx: -1, dy: 1 },
    { x: RINK_RIGHT - CORNER_RADIUS, y: RINK_BOTTOM - CORNER_RADIUS, dx: 1, dy: 1 },
  ];

  const maxCornerDist = CORNER_RADIUS - r;
  for (const c of corners) {
    const inCornerX = c.dx < 0 ? cx < c.x : cx > c.x;
    const inCornerY = c.dy < 0 ? cy < c.y : cy > c.y;
    if (inCornerX && inCornerY) {
      const vx = cx - c.x;
      const vy = cy - c.y;
      const dist = Math.hypot(vx, vy);
      if (dist > maxCornerDist && dist > 0.0001) {
        cx = c.x + (vx / dist) * maxCornerDist;
        cy = c.y + (vy / dist) * maxCornerDist;
      }
    }
  }

  return { x: cx, y: cy };
}

function movePaddleTowardTarget(paddle: Paddle, side: PlayerSide, dt: number, maxSpeed = PADDLE_MAX_SPEED): void {
  const clamped = clampPaddleToHalf(paddle.targetX, paddle.targetY, side, paddle.r);
  const dx = clamped.x - paddle.x;
  const dy = clamped.y - paddle.y;
  const dist = Math.hypot(dx, dy);

  if (dist < 0.01) {
    paddle.vx *= 0.4;
    paddle.vy *= 0.4;
    return;
  }

  const maxStep = maxSpeed * dt;
  const step = Math.min(dist, maxStep);
  const nx = dx / dist;
  const ny = dy / dist;
  const nextPos = clampPaddleToHalf(paddle.x + nx * step, paddle.y + ny * step, side, paddle.r);

  if (dt > 0.0001) {
    paddle.vx = (nextPos.x - paddle.x) / dt;
    paddle.vy = (nextPos.y - paddle.y) / dt;
  }
  paddle.x = nextPos.x;
  paddle.y = nextPos.y;
}

function resolveCircleBumper(puck: Puck, bx: number, by: number, br: number, restitution: number): number | null {
  const dx = puck.x - bx;
  const dy = puck.y - by;
  const dist = Math.hypot(dx, dy);
  const minDist = puck.r + br;
  if (dist >= minDist || dist < 0.0001) return null;

  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = minDist - dist;
  puck.x += nx * overlap;
  puck.y += ny * overlap;

  const vn = puck.vx * nx + puck.vy * ny;
  if (vn < 0) {
    puck.vx -= (1 + restitution) * vn * nx;
    puck.vy -= (1 + restitution) * vn * ny;
    return Math.abs(vn);
  }
  return null;
}

function resolveCornerArcs(puck: Puck): number | null {
  const corners = [
    { cx: RINK_LEFT + CORNER_RADIUS, cy: RINK_TOP + CORNER_RADIUS, dx: -1, dy: -1 },
    { cx: RINK_RIGHT - CORNER_RADIUS, cy: RINK_TOP + CORNER_RADIUS, dx: 1, dy: -1 },
    { cx: RINK_LEFT + CORNER_RADIUS, cy: RINK_BOTTOM - CORNER_RADIUS, dx: -1, dy: 1 },
    { cx: RINK_RIGHT - CORNER_RADIUS, cy: RINK_BOTTOM - CORNER_RADIUS, dx: 1, dy: 1 },
  ];

  const maxDist = CORNER_RADIUS - puck.r;
  let impactSpeed: number | null = null;

  for (const c of corners) {
    const inCornerX = c.dx < 0 ? puck.x < c.cx : puck.x > c.cx;
    const inCornerY = c.dy < 0 ? puck.y < c.cy : puck.y > c.cy;
    if (!inCornerX || !inCornerY) continue;

    const vx = puck.x - c.cx;
    const vy = puck.y - c.cy;
    const dist = Math.hypot(vx, vy);
    if (dist > maxDist && dist > 0.0001) {
      // Normal points INWARD toward corner center
      const nx = -vx / dist;
      const ny = -vy / dist;
      puck.x = c.cx + (vx / dist) * maxDist;
      puck.y = c.cy + (vy / dist) * maxDist;
      const vn = puck.vx * nx + puck.vy * ny;
      if (vn < 0) {
        puck.vx -= (1 + WALL_RESTITUTION) * vn * nx;
        puck.vy -= (1 + WALL_RESTITUTION) * vn * ny;
        impactSpeed = Math.max(impactSpeed ?? 0, Math.abs(vn));
      }
    }
  }

  return impactSpeed;
}

function resolvePaddlePuckCollision(
  state: AirHockeyState,
  paddle: Paddle,
  side: PlayerSide,
  events: PhysicsEvent[],
): boolean {
  const puck = state.puck;
  const dx = puck.x - paddle.x;
  const dy = puck.y - paddle.y;
  const dist = Math.hypot(dx, dy);
  const minDist = puck.r + paddle.r;

  if (dist >= minDist) return false;

  const nx = dist > 0.0001 ? dx / dist : 0;
  const ny = dist > 0.0001 ? dy / dist : side === 'p1' ? -1 : 1;
  const overlap = minDist - dist;

  // Push puck completely outside paddle
  puck.x += nx * (overlap + 0.5);
  puck.y += ny * (overlap + 0.5);

  // Relative velocity along contact normal
  const rvx = puck.vx - paddle.vx;
  const rvy = puck.vy - paddle.vy;
  const velAlongNormal = rvx * nx + rvy * ny;

  if (velAlongNormal < 0) {
    const impulse = -(1 + PADDLE_RESTITUTION) * velAlongNormal;
    puck.vx += impulse * nx + paddle.vx * PADDLE_VELOCITY_TRANSFER * 0.42;
    puck.vy += impulse * ny + paddle.vy * PADDLE_VELOCITY_TRANSFER * 0.42;
  } else {
    // Even if moving away slowly, transfer direct paddle momentum when pushed
    puck.vx += paddle.vx * PADDLE_VELOCITY_TRANSFER * 0.5 + nx * 90;
    puck.vy += paddle.vy * PADDLE_VELOCITY_TRANSFER * 0.5 + ny * 90;
  }

  // Clamp puck speed
  const speed = getSpeed(puck.vx, puck.vy);
  if (speed > MAX_PUCK_SPEED) {
    const scale = MAX_PUCK_SPEED / speed;
    puck.vx *= scale;
    puck.vy *= scale;
  }

  // Keep puck inside rink side walls after impulse separation
  puck.x = clamp(puck.x, RINK_LEFT + puck.r, RINK_RIGHT - puck.r);
  const insideGoalX = puck.x > GOAL_LEFT + puck.r * 0.3 && puck.x < GOAL_RIGHT - puck.r * 0.3;
  if (!insideGoalX) {
    puck.y = clamp(puck.y, RINK_TOP + puck.r, RINK_BOTTOM - puck.r);
  }

  // Update rally, shots, saves
  const prevHit = puck.lastHitBy;
  puck.lastHitBy = side;
  paddle.hitFlash = 1.0;

  if (prevHit !== side) {
    state.stats.currentRally += 1;
    if (state.stats.currentRally > state.stats.longestRally) {
      state.stats.longestRally = state.stats.currentRally;
    }
    if (side === 'p1') {
      if (puck.vy > 180) state.stats.p1Saves += 1;
      state.stats.p1Shots += 1;
    } else {
      if (puck.vy < -180) state.stats.p2Saves += 1;
      state.stats.p2Shots += 1;
    }
  }

  const finalSpeed = getSpeed(puck.vx, puck.vy);
  if (finalSpeed > state.stats.fastestPuckPx) {
    state.stats.fastestPuckPx = finalSpeed;
  }

  events.push({
    type: 'paddle_hit',
    side,
    speed: finalSpeed,
    x: puck.x - nx * puck.r,
    y: puck.y - ny * puck.r,
  });

  return true;
}

function handleGoalScored(state: AirHockeyState, scorer: PlayerSide, events: PhysicsEvent[]): void {
  const puck = state.puck;
  state.lastScorer = scorer;
  state.stats.currentRally = 0;

  if (scorer === 'p1') {
    state.scoreP1 += 1;
  } else {
    state.scoreP2 += 1;
  }

  events.push({
    type: 'goal',
    side: scorer,
    speed: getSpeed(puck.vx, puck.vy),
    x: puck.x,
    y: scorer === 'p1' ? RINK_TOP : RINK_BOTTOM,
  });

  state.shakeIntensity = 1.0;

  if (state.mode !== 'practice' && (state.scoreP1 >= state.targetScore || state.scoreP2 >= state.targetScore)) {
    state.winner = state.scoreP1 >= state.targetScore ? 'p1' : 'p2';
    state.phase = 'gameover';
    return;
  }

  state.phase = 'goal';
  state.goalTimer = GOAL_PAUSE_SEC;
}

export function spawnBurst(
  state: AirHockeyState,
  x: number,
  y: number,
  color: string,
  count: number,
  speedMin = 90,
  speedMax = 380,
): void {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
    const spd = speedMin + Math.random() * (speedMax - speedMin);
    const maxLife = 0.28 + Math.random() * 0.36;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      life: maxLife,
      maxLife,
      size: 2.5 + Math.random() * 4,
      color,
    });
  }
}

export function addCallout(state: AirHockeyState, text: string, x: number, y: number, color: string): void {
  state.callouts.push({
    text,
    x,
    y,
    vy: -42,
    life: 1.05,
    maxLife: 1.05,
    color,
  });
}

export function stepAirHockeyPhysics(
  state: AirHockeyState,
  dtRaw: number,
  p2MaxSpeed = PADDLE_MAX_SPEED,
): PhysicsEvent[] {
  const dt = Math.min(0.05, Math.max(0, dtRaw));
  const events: PhysicsEvent[] = [];

  // Decay visual FX regardless of phase
  state.p1.hitFlash = Math.max(0, state.p1.hitFlash - dt * 5);
  state.p2.hitFlash = Math.max(0, state.p2.hitFlash - dt * 5);
  state.shakeIntensity = Math.max(0, state.shakeIntensity - dt * 2.8);

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.92, dt * 60);
    p.vy *= Math.pow(0.92, dt * 60);
    p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }

  for (let i = state.callouts.length - 1; i >= 0; i--) {
    const c = state.callouts[i];
    c.y += c.vy * dt;
    c.life -= dt;
    if (c.life <= 0) state.callouts.splice(i, 1);
  }

  if (state.phase === 'countdown') {
    state.countdownTimer -= dt;
    if (state.countdownTimer <= 0) {
      state.countdownTimer = 0;
      state.phase = 'playing';
    }
    return events;
  }

  if (state.phase === 'goal') {
    state.goalTimer -= dt;
    if (state.goalTimer <= 0) {
      const serveTo: PlayerSide = state.lastScorer === 'p1' ? 'p2' : 'p1';
      resetPositions(state, serveTo);
      state.phase = 'playing';
    }
    return events;
  }

  if (state.phase !== 'playing') {
    return events;
  }

  state.matchElapsedSec += dt;
  const puck = state.puck;

  // Dynamic substeps to guarantee zero tunneling at high puck or paddle speeds
  const maxTravel = Math.max(
    getSpeed(puck.vx, puck.vy) * dt,
    getSpeed(state.p1.vx, state.p1.vy) * dt,
    state.mode !== 'practice' ? getSpeed(state.p2.vx, state.p2.vy) * dt : 0,
  );
  const substeps = clamp(Math.ceil(maxTravel / (PUCK_RADIUS * 0.35)), 4, 16);
  const subDt = dt / substeps;
  const subFriction = Math.pow(PUCK_FRICTION_PER_60HZ, subDt * 60);

  let scoredSide: PlayerSide | null = null;
  let lastWallSpeed = 0;
  let lastWallPos = { x: puck.x, y: puck.y };
  let lastPaddleHitTime = false;

  for (let s = 0; s < substeps; s++) {
    movePaddleTowardTarget(state.p1, 'p1', subDt, PADDLE_MAX_SPEED);
    if (state.mode !== 'practice') {
      movePaddleTowardTarget(state.p2, 'p2', subDt, p2MaxSpeed);
    }

    puck.x += puck.vx * subDt;
    puck.y += puck.vy * subDt;
    puck.vx *= subFriction;
    puck.vy *= subFriction;

    // Tiny velocity cutoff to stop micro-jitter
    if (Math.abs(puck.vx) < 2 && Math.abs(puck.vy) < 2) {
      puck.vx = 0;
      puck.vy = 0;
    }

    // Clamp max puck speed
    const curSpd = getSpeed(puck.vx, puck.vy);
    if (curSpd > MAX_PUCK_SPEED) {
      const k = MAX_PUCK_SPEED / curSpd;
      puck.vx *= k;
      puck.vy *= k;
    }

    // Paddle collisions
    if (resolvePaddlePuckCollision(state, state.p1, 'p1', events)) {
      lastPaddleHitTime = true;
    }
    if (state.mode !== 'practice' && resolvePaddlePuckCollision(state, state.p2, 'p2', events)) {
      lastPaddleHitTime = true;
    }

    // Side walls
    if (puck.x - puck.r < RINK_LEFT) {
      puck.x = RINK_LEFT + puck.r;
      if (puck.vx < 0) {
        lastWallSpeed = Math.max(lastWallSpeed, Math.abs(puck.vx));
        lastWallPos = { x: RINK_LEFT, y: puck.y };
        puck.vx = -puck.vx * WALL_RESTITUTION;
      }
    } else if (puck.x + puck.r > RINK_RIGHT) {
      puck.x = RINK_RIGHT - puck.r;
      if (puck.vx > 0) {
        lastWallSpeed = Math.max(lastWallSpeed, Math.abs(puck.vx));
        lastWallPos = { x: RINK_RIGHT, y: puck.y };
        puck.vx = -puck.vx * WALL_RESTITUTION;
      }
    }

    // Rounded corner arcs
    const cornerHit = resolveCornerArcs(puck);
    if (cornerHit !== null) {
      lastWallSpeed = Math.max(lastWallSpeed, cornerHit);
      lastWallPos = { x: puck.x, y: puck.y };
    }

    // Goal post circular bumpers
    const postRadius = 7;
    const posts = [
      { x: GOAL_LEFT, y: RINK_TOP },
      { x: GOAL_RIGHT, y: RINK_TOP },
      { x: GOAL_LEFT, y: RINK_BOTTOM },
      { x: GOAL_RIGHT, y: RINK_BOTTOM },
    ];
    for (const post of posts) {
      const ph = resolveCircleBumper(puck, post.x, post.y, postRadius, WALL_RESTITUTION);
      if (ph !== null) {
        lastWallSpeed = Math.max(lastWallSpeed, ph);
        lastWallPos = { x: post.x, y: post.y };
      }
    }

    // Top wall & top goal
    const inGoalSpan = puck.x > GOAL_LEFT + puck.r * 0.15 && puck.x < GOAL_RIGHT - puck.r * 0.15;
    if (!inGoalSpan) {
      if (puck.y - puck.r < RINK_TOP) {
        puck.y = RINK_TOP + puck.r;
        if (puck.vy < 0) {
          lastWallSpeed = Math.max(lastWallSpeed, Math.abs(puck.vy));
          lastWallPos = { x: puck.x, y: RINK_TOP };
          puck.vy = -puck.vy * WALL_RESTITUTION;
        }
      }
    } else if (state.mode === 'practice') {
      // Practice mode: hitting inside the top glowing target zone counts a target hit and rebounds smoothly!
      if (puck.y - puck.r < RINK_TOP) {
        puck.y = RINK_TOP + puck.r;
        if (puck.vy < 0) {
          state.stats.practiceGoals += 1;
          state.scoreP1 += 1;
          events.push({
            type: 'target_hit',
            side: 'p1',
            speed: Math.abs(puck.vy),
            x: puck.x,
            y: RINK_TOP,
          });
          puck.vy = Math.max(320, Math.abs(puck.vy) * 0.92);
        }
      }
    } else if (puck.y < RINK_TOP - puck.r * 0.15) {
      puck.y = Math.max(puck.y, RINK_TOP - GOAL_DEPTH);
      scoredSide = 'p1';
      break;
    }

    // Bottom wall & bottom goal
    if (!inGoalSpan) {
      if (puck.y + puck.r > RINK_BOTTOM) {
        puck.y = RINK_BOTTOM - puck.r;
        if (puck.vy > 0) {
          lastWallSpeed = Math.max(lastWallSpeed, Math.abs(puck.vy));
          lastWallPos = { x: puck.x, y: RINK_BOTTOM };
          puck.vy = -puck.vy * WALL_RESTITUTION;
        }
      }
    } else if (state.mode === 'practice') {
      // Keep bottom goal safe/rebounding in practice mode
      if (puck.y + puck.r > RINK_BOTTOM) {
        puck.y = RINK_BOTTOM - puck.r;
        if (puck.vy > 0) {
          lastWallSpeed = Math.max(lastWallSpeed, Math.abs(puck.vy));
          lastWallPos = { x: puck.x, y: RINK_BOTTOM };
          puck.vy = -puck.vy * WALL_RESTITUTION;
        }
      }
    } else if (puck.y > RINK_BOTTOM + puck.r * 0.15) {
      puck.y = Math.min(puck.y, RINK_BOTTOM + GOAL_DEPTH);
      scoredSide = 'p2';
      break;
    }
  }

  const endSpeed = getSpeed(puck.vx, puck.vy);
  if (endSpeed > state.stats.fastestPuckPx) {
    state.stats.fastestPuckPx = endSpeed;
  }

  // Record puck trail
  if (endSpeed > 180) {
    puck.trail.unshift({ x: puck.x, y: puck.y });
    if (puck.trail.length > 14) puck.trail.pop();
  } else if (puck.trail.length > 0) {
    puck.trail.pop();
  }

  if (lastWallSpeed > 65 && !lastPaddleHitTime) {
    events.push({
      type: 'wall_hit',
      speed: lastWallSpeed,
      x: lastWallPos.x,
      y: lastWallPos.y,
    });
  }

  if (scoredSide) {
    handleGoalScored(state, scoredSide, events);
  }

  return events;
}
