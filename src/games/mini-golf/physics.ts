import type {
  BallState,
  CourseDef,
  GameMode,
  MiniGolfState,
  MovingObstacle,
  PhysicsEvent,
  ScorecardEntry,
  Vec2,
  WallSegment,
  Windmill,
} from './types';

export const BALL_RADIUS = 10;
export const DEFAULT_HOLE_RADIUS = 17;
export const MAX_SHOT_SPEED = 780;
export const MIN_SHOT_SPEED = 45;
export const MAX_DRAG_DIST = 140;
export const MIN_DRAG_DIST = 10;
export const STOP_SPEED_THRESHOLD = 9;
export const GREEN_DRAG_LINEAR = 1.65;
export const GREEN_DRAG_FLAT = 36;
export const SAND_DRAG_LINEAR = 5.4;
export const SAND_DRAG_FLAT = 145;
export const WALL_DEFAULT_RESTITUTION = 0.78;
export const MAX_BALL_SPEED = 940;
export const HOLE_MAX_SINK_SPEED = 360;
export const HOLE_CAPTURE_PULL = 480;

export function getGolfScoreLabel(strokes: number, par: number): string {
  if (strokes === 1) return 'Hole-in-One!';
  const diff = strokes - par;
  if (diff <= -3) return 'Albatross!';
  if (diff === -2) return 'Eagle!';
  if (diff === -1) return 'Birdie!';
  if (diff === 0) return 'Par';
  if (diff === 1) return 'Bogey';
  if (diff === 2) return 'Double Bogey';
  return `+${diff}`;
}

export function formatScoreDiff(diff: number): string {
  if (diff === 0) return 'E';
  return diff > 0 ? `+${diff}` : `${diff}`;
}

export function createInitialBall(course: CourseDef): BallState {
  return {
    x: course.tee.x,
    y: course.tee.y,
    vx: 0,
    vy: 0,
    r: BALL_RADIUS,
    safeX: course.tee.x,
    safeY: course.tee.y,
    inSand: false,
    inTunnel: false,
    sunkProgress: 0,
    trail: [],
  };
}

export function cloneMovingObstacles(course: CourseDef): MovingObstacle[] {
  return course.movingObstacles.map((o) => {
    const t = (Math.sin(o.phase) + 1) * 0.5;
    return {
      ...o,
      curX: o.ax + (o.bx - o.ax) * t,
      curY: o.ay + (o.by - o.ay) * t,
      vx: 0,
      vy: 0,
    };
  });
}

export function cloneWindmills(course: CourseDef): Windmill[] {
  return course.windmills.map((w) => ({ ...w }));
}

export function createMiniGolfState(
  course: CourseDef,
  mode: GameMode,
  courseIndex: number,
  existingScorecard: ScorecardEntry[] = [],
): MiniGolfState {
  return {
    mode,
    phase: 'aiming',
    courseIndex,
    strokes: 0,
    penaltyStrokes: 0,
    scorecard: existingScorecard,
    ball: createInitialBall(course),
    aim: {
      active: false,
      anchorX: course.tee.x,
      anchorY: course.tee.y,
      currentX: course.tee.x,
      currentY: course.tee.y,
      dx: 0,
      dy: -1,
      power: 0,
    },
    movingObstacles: cloneMovingObstacles(course),
    windmills: cloneWindmills(course),
    bumpers: course.bumpers.map((b) => ({ ...b, hitTimer: 0 })),
    simTime: 0,
    rollTime: 0,
    sunkTimer: 0,
    hazardMessage: null,
    hazardTimer: 0,
    particles: [],
    screenShake: 0,
    lastScoreLabel: null,
    cameraY: Math.max(0, course.tee.y - 400),
  };
}

export function clampBallSpeed(ball: BallState): void {
  const spd = Math.hypot(ball.vx, ball.vy);
  if (spd > MAX_BALL_SPEED) {
    const k = MAX_BALL_SPEED / spd;
    ball.vx *= k;
    ball.vy *= k;
  }
}

export function launchBall(state: MiniGolfState, dx: number, dy: number, power: number): PhysicsEvent | null {
  if (state.phase !== 'aiming') return null;
  const clampedPower = Math.max(0, Math.min(1, power));
  if (clampedPower <= 0.01) return null;
  const len = Math.hypot(dx, dy);
  if (len < 1e-4) return null;

  const nx = dx / len;
  const ny = dy / len;
  const speed = MIN_SHOT_SPEED + (MAX_SHOT_SPEED - MIN_SHOT_SPEED) * clampedPower;

  state.ball.safeX = state.ball.x;
  state.ball.safeY = state.ball.y;
  state.ball.vx = nx * speed;
  state.ball.vy = ny * speed;
  state.ball.trail = [];
  state.strokes += 1;
  state.phase = 'rolling';
  state.rollTime = 0;
  state.aim.active = false;
  state.aim.power = 0;

  return {
    type: 'hit',
    x: state.ball.x,
    y: state.ball.y,
    intensity: clampedPower,
  };
}

function pointInRect(px: number, py: number, x: number, y: number, w: number, h: number): boolean {
  return px >= x && px <= x + w && py >= y && py <= y + h;
}

function closestPointOnSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): { x: number; y: number; distSq: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) {
    const ex = px - x1;
    const ey = py - y1;
    return { x: x1, y: y1, distSq: ex * ex + ey * ey };
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  const ex = px - cx;
  const ey = py - cy;
  return { x: cx, y: cy, distSq: ex * ex + ey * ey };
}

function resolveSegmentCollision(
  ball: BallState,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  halfThickness: number,
  restitution: number,
  extraVx = 0,
  extraVy = 0,
): { hit: boolean; intensity: number; hx: number; hy: number } {
  const cp = closestPointOnSegment(ball.x, ball.y, x1, y1, x2, y2);
  const minDist = ball.r + halfThickness;
  if (cp.distSq >= minDist * minDist) {
    return { hit: false, intensity: 0, hx: 0, hy: 0 };
  }

  const dist = Math.sqrt(cp.distSq);
  let nx = 0;
  let ny = -1;
  if (dist > 1e-5) {
    nx = (ball.x - cp.x) / dist;
    ny = (ball.y - cp.y) / dist;
  } else {
    // Ball center directly on segment: choose perpendicular normal
    const sdx = x2 - x1;
    const sdy = y2 - y1;
    const sl = Math.hypot(sdx, sdy) || 1;
    nx = -sdy / sl;
    ny = sdx / sl;
  }

  const overlap = minDist - dist;
  ball.x += nx * (overlap + 0.05);
  ball.y += ny * (overlap + 0.05);

  const relVx = ball.vx - extraVx;
  const relVy = ball.vy - extraVy;
  const vn = relVx * nx + relVy * ny;

  if (vn < 0) {
    const impulse = -(1 + restitution) * vn;
    ball.vx += impulse * nx;
    ball.vy += impulse * ny;
    // Slight tangential transfer from moving blades
    if (extraVx !== 0 || extraVy !== 0) {
      ball.vx += extraVx * 0.28;
      ball.vy += extraVy * 0.28;
    }
    clampBallSpeed(ball);
    return { hit: true, intensity: Math.min(1, Math.abs(vn) / 520), hx: cp.x, hy: cp.y };
  }
  return { hit: false, intensity: 0, hx: cp.x, hy: cp.y };
}

function resolveCircleBoxCollision(
  ball: BallState,
  cx: number,
  cy: number,
  w: number,
  h: number,
  restitution: number,
  boxVx = 0,
  boxVy = 0,
): { hit: boolean; intensity: number; hx: number; hy: number } {
  const halfW = w * 0.5;
  const halfH = h * 0.5;
  const closestX = Math.max(cx - halfW, Math.min(ball.x, cx + halfW));
  const closestY = Math.max(cy - halfH, Math.min(ball.y, cy + halfH));

  const dx = ball.x - closestX;
  const dy = ball.y - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= ball.r * ball.r) {
    return { hit: false, intensity: 0, hx: 0, hy: 0 };
  }

  let nx = 0;
  let ny = 0;
  let overlap = 0;
  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    nx = dx / dist;
    ny = dy / dist;
    overlap = ball.r - dist;
  } else {
    // Ball center inside box: push out along shallowest axis
    const penL = Math.abs(ball.x - (cx - halfW));
    const penR = Math.abs(cx + halfW - ball.x);
    const penT = Math.abs(ball.y - (cy - halfH));
    const penB = Math.abs(cy + halfH - ball.y);
    const minP = Math.min(penL, penR, penT, penB);
    if (minP === penL) nx = -1;
    else if (minP === penR) nx = 1;
    else if (minP === penT) ny = -1;
    else ny = 1;
    overlap = minP + ball.r;
  }

  ball.x += nx * (overlap + 0.1);
  ball.y += ny * (overlap + 0.1);

  const relVx = ball.vx - boxVx;
  const relVy = ball.vy - boxVy;
  const vn = relVx * nx + relVy * ny;
  if (vn < 0) {
    const impulse = -(1 + restitution) * vn;
    ball.vx += impulse * nx;
    ball.vy += impulse * ny;
    if (boxVx !== 0 || boxVy !== 0) {
      ball.vx += boxVx * 0.35;
      ball.vy += boxVy * 0.35;
    }
    clampBallSpeed(ball);
    return { hit: true, intensity: Math.min(1, Math.abs(vn) / 480), hx: closestX, hy: closestY };
  }
  return { hit: false, intensity: 0, hx: closestX, hy: closestY };
}

export function updateObstacles(state: MiniGolfState, dt: number): void {
  state.simTime += dt;
  for (const obs of state.movingObstacles) {
    const prevX = obs.curX ?? obs.ax;
    const prevY = obs.curY ?? obs.ay;
    const t = (Math.sin(state.simTime * obs.speed + obs.phase) + 1) * 0.5;
    const nx = obs.ax + (obs.bx - obs.ax) * t;
    const ny = obs.ay + (obs.by - obs.ay) * t;
    obs.curX = nx;
    obs.curY = ny;
    obs.vx = dt > 1e-5 ? (nx - prevX) / dt : 0;
    obs.vy = dt > 1e-5 ? (ny - prevY) / dt : 0;
  }

  for (const wm of state.windmills) {
    wm.angle += wm.speed * dt;
  }

  for (const b of state.bumpers) {
    if (b.hitTimer && b.hitTimer > 0) {
      b.hitTimer = Math.max(0, b.hitTimer - dt);
    }
  }
}

export function stepMiniGolfPhysics(
  state: MiniGolfState,
  course: CourseDef,
  rawDt: number,
): PhysicsEvent[] {
  const dt = Math.min(0.05, Math.max(0, rawDt));
  const events: PhysicsEvent[] = [];

  // Always animate hazard banner & particles
  if (state.hazardTimer > 0) {
    state.hazardTimer = Math.max(0, state.hazardTimer - dt);
    if (state.hazardTimer <= 0) state.hazardMessage = null;
  }
  if (state.screenShake > 0) {
    state.screenShake = Math.max(0, state.screenShake - dt * 6);
  }

  // Update particles
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      state.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.gravity) p.vy += p.gravity * dt;
    p.vx *= Math.pow(0.92, dt * 60);
  }

  if (state.phase === 'sunk') {
    state.ball.sunkProgress = Math.min(1, state.ball.sunkProgress + dt * 3.4);
    state.ball.x += (course.hole.x - state.ball.x) * Math.min(1, dt * 12);
    state.ball.y += (course.hole.y - state.ball.y) * Math.min(1, dt * 12);
    state.sunkTimer += dt;
    updateObstacles(state, dt);
    if (state.sunkTimer >= 0.72) {
      const label = getGolfScoreLabel(state.strokes, course.par);
      state.lastScoreLabel = label;
      const entry: ScorecardEntry = {
        holeId: course.id,
        name: course.name,
        par: course.par,
        strokes: state.strokes,
        diff: state.strokes - course.par,
        label,
      };
      const existingIdx = state.scorecard.findIndex((e) => e.holeId === course.id);
      if (existingIdx >= 0) {
        state.scorecard[existingIdx] = entry;
      } else {
        state.scorecard.push(entry);
      }
      state.phase = 'hole_complete';
    }
    return events;
  }

  // Animate obstacles even while aiming so the course feels alive
  if (state.phase !== 'rolling') {
    updateObstacles(state, dt);
    return events;
  }

  const ball = state.ball;
  state.rollTime += dt;

  const speed = Math.hypot(ball.vx, ball.vy);
  const maxStepDist = ball.r * 0.35;
  const substeps = Math.max(4, Math.min(20, Math.ceil((speed * dt) / maxStepDist)));
  const subDt = dt / substeps;

  let hitSandThisFrame = false;
  let boostCooldown = false;

  for (let s = 0; s < substeps; s++) {
    updateObstacles(state, subDt);

    // Check surface zones
    let inSand = false;
    let inWater = false;
    let onBridge = false;
    let inTunnel = false;

    for (const surf of course.surfaces) {
      if (!pointInRect(ball.x, ball.y, surf.x, surf.y, surf.w, surf.h)) continue;
      if (surf.type === 'sand') inSand = true;
      else if (surf.type === 'water') inWater = true;
      else if (surf.type === 'bridge') onBridge = true;
      else if (surf.type === 'tunnel') inTunnel = true;
      else if (surf.type === 'boost') {
        const str = surf.strength ?? 520;
        const bx = surf.dirX ?? 0;
        const by = surf.dirY ?? -1;
        const bl = Math.hypot(bx, by) || 1;
        ball.vx += (bx / bl) * str * subDt;
        ball.vy += (by / bl) * str * subDt;
        clampBallSpeed(ball);
        if (!boostCooldown) {
          events.push({ type: 'boost', x: ball.x, y: ball.y, intensity: 0.7 });
          boostCooldown = true;
        }
      }
    }

    ball.inSand = inSand;
    ball.inTunnel = inTunnel;

    if (inSand && !hitSandThisFrame && Math.hypot(ball.vx, ball.vy) > 60) {
      hitSandThisFrame = true;
      events.push({ type: 'sand', x: ball.x, y: ball.y, intensity: Math.min(1, Math.hypot(ball.vx, ball.vy) / 380) });
    }

    // Water hazard check (bridges override water!)
    if (inWater && !onBridge) {
      events.push({ type: 'water', x: ball.x, y: ball.y, intensity: 1 });
      ball.x = ball.safeX;
      ball.y = ball.safeY;
      ball.vx = 0;
      ball.vy = 0;
      ball.trail = [];
      if (state.mode !== 'practice') {
        state.strokes += 1;
        state.penaltyStrokes += 1;
        state.hazardMessage = 'Splash! +1 Penalty Stroke';
      } else {
        state.hazardMessage = 'Splash! Reset to tee';
      }
      state.hazardTimer = 1.6;
      state.screenShake = 0.65;
      state.phase = 'aiming';
      return events;
    }

    // Apply slope forces
    for (const slope of course.slopes) {
      if (pointInRect(ball.x, ball.y, slope.x, slope.y, slope.w, slope.h)) {
        ball.vx += slope.fx * subDt;
        ball.vy += slope.fy * subDt;
      }
    }

    // Apply rolling friction
    const curSpd = Math.hypot(ball.vx, ball.vy);
    if (curSpd > 0.01) {
      const linDrag = inSand ? SAND_DRAG_LINEAR : GREEN_DRAG_LINEAR;
      const flatDrag = inSand ? SAND_DRAG_FLAT : GREEN_DRAG_FLAT;
      const expFactor = Math.exp(-linDrag * subDt);
      let newSpd = curSpd * expFactor - flatDrag * subDt;
      if (newSpd < 0) newSpd = 0;
      const ratio = newSpd / curSpd;
      ball.vx *= ratio;
      ball.vy *= ratio;
    }

    // Integrate position
    ball.x += ball.vx * subDt;
    ball.y += ball.vy * subDt;

    // Collide with static walls
    for (const w of course.walls) {
      const res = resolveSegmentCollision(
        ball,
        w.x1,
        w.y1,
        w.x2,
        w.y2,
        0,
        w.restitution ?? WALL_DEFAULT_RESTITUTION,
      );
      if (res.hit && res.intensity > 0.08) {
        events.push({ type: 'wall', x: res.hx, y: res.hy, intensity: res.intensity });
        if (res.intensity > 0.55) state.screenShake = Math.max(state.screenShake, res.intensity * 0.25);
      }
    }

    // Collide with arcade bumpers
    for (const b of state.bumpers) {
      const dx = ball.x - b.x;
      const dy = ball.y - b.y;
      const minDist = ball.r + b.r;
      const distSq = dx * dx + dy * dy;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq) || 0.001;
        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = b.x + nx * (minDist + 0.1);
        ball.y = b.y + ny * (minDist + 0.1);
        const vn = ball.vx * nx + ball.vy * ny;
        if (vn < 0) {
          const bounceSpeed = Math.max(220, Math.abs(vn) * b.bounce);
          ball.vx -= vn * nx;
          ball.vy -= vn * ny;
          ball.vx += nx * bounceSpeed;
          ball.vy += ny * bounceSpeed;
          clampBallSpeed(ball);
          b.hitTimer = 0.22;
          state.screenShake = Math.max(state.screenShake, 0.35);
          events.push({ type: 'bumper', x: b.x + nx * b.r, y: b.y + ny * b.r, intensity: Math.min(1, bounceSpeed / 500) });
        }
      }
    }

    // Collide with moving obstacles
    for (const obs of state.movingObstacles) {
      const cx = obs.curX ?? obs.ax;
      const cy = obs.curY ?? obs.ay;
      const res = resolveCircleBoxCollision(
        ball,
        cx,
        cy,
        obs.w,
        obs.h,
        0.78,
        obs.vx ?? 0,
        obs.vy ?? 0,
      );
      if (res.hit && res.intensity > 0.06) {
        events.push({ type: 'moving', x: res.hx, y: res.hy, intensity: res.intensity });
      }
    }

    // Collide with rotating windmill blades
    for (const wm of state.windmills) {
      const stepAngle = (Math.PI * 2) / wm.bladeCount;
      for (let i = 0; i < wm.bladeCount; i++) {
        const a = wm.angle + i * stepAngle;
        const bx2 = wm.x + Math.cos(a) * wm.bladeLength;
        const by2 = wm.y + Math.sin(a) * wm.bladeLength;
        const cp = closestPointOnSegment(ball.x, ball.y, wm.x, wm.y, bx2, by2);
        const rAlong = Math.hypot(cp.x - wm.x, cp.y - wm.y);
        // Tangential blade velocity at contact point
        const tangX = -Math.sin(a) * wm.speed * rAlong;
        const tangY = Math.cos(a) * wm.speed * rAlong;
        const res = resolveSegmentCollision(
          ball,
          wm.x,
          wm.y,
          bx2,
          by2,
          wm.bladeThickness * 0.5,
          0.74,
          tangX,
          tangY,
        );
        if (res.hit && res.intensity > 0.08) {
          events.push({ type: 'windmill', x: res.hx, y: res.hy, intensity: res.intensity });
        }
      }
    }

    // Out-of-bounds safety fallback
    if (
      ball.x < -ball.r ||
      ball.x > course.worldW + ball.r ||
      ball.y < -ball.r ||
      ball.y > course.worldH + ball.r
    ) {
      events.push({ type: 'oob', x: ball.x, y: ball.y, intensity: 1 });
      ball.x = ball.safeX;
      ball.y = ball.safeY;
      ball.vx = 0;
      ball.vy = 0;
      ball.trail = [];
      if (state.mode !== 'practice') {
        state.strokes += 1;
        state.penaltyStrokes += 1;
        state.hazardMessage = 'Out of Bounds! +1 Penalty';
      } else {
        state.hazardMessage = 'Out of Bounds! Reset';
      }
      state.hazardTimer = 1.6;
      state.phase = 'aiming';
      return events;
    }

    // Hole detection
    const hdx = course.hole.x - ball.x;
    const hdy = course.hole.y - ball.y;
    const hDist = Math.hypot(hdx, hdy);
    const holeR = course.holeRadius || DEFAULT_HOLE_RADIUS;
    const bSpd = Math.hypot(ball.vx, ball.vy);

    if (hDist < holeR) {
      if (bSpd < HOLE_MAX_SINK_SPEED) {
        // Gentle cup lip gravity pull
        const nx = hdx / (hDist || 1);
        const ny = hdy / (hDist || 1);
        ball.vx += nx * HOLE_CAPTURE_PULL * subDt;
        ball.vy += ny * HOLE_CAPTURE_PULL * subDt;
        if (hDist < holeR * 0.58 || (hDist < holeR * 0.85 && bSpd < 150)) {
          ball.vx = 0;
          ball.vy = 0;
          ball.sunkProgress = 0.05;
          state.sunkTimer = 0;
          state.phase = 'sunk';
          events.push({ type: 'hole', x: course.hole.x, y: course.hole.y, intensity: 1 });
          return events;
        }
      } else if (hDist < holeR * 0.85) {
        // Too fast: realistic lip-out deflection
        ball.vx *= 0.82;
        ball.vy *= 0.82;
        const angle = (Math.random() > 0.5 ? 1 : -1) * 0.14;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const vx = ball.vx;
        const vy = ball.vy;
        ball.vx = vx * cos - vy * sin;
        ball.vy = vx * sin + vy * cos;
        events.push({ type: 'lip', x: ball.x, y: ball.y, intensity: 0.6 });
      }
    }
  }

  // Record smooth rolling trail
  if (Math.hypot(ball.vx, ball.vy) > 35) {
    ball.trail.push({ x: ball.x, y: ball.y, alpha: 0.55 });
    if (ball.trail.length > 18) ball.trail.shift();
  }
  for (let i = ball.trail.length - 1; i >= 0; i--) {
    ball.trail[i].alpha -= dt * 1.8;
    if (ball.trail[i].alpha <= 0) ball.trail.splice(i, 1);
  }

  // Stop check
  const finalSpd = Math.hypot(ball.vx, ball.vy);
  const inSlope = course.slopes.some((sl) => pointInRect(ball.x, ball.y, sl.x, sl.y, sl.w, sl.h));
  if (finalSpd < STOP_SPEED_THRESHOLD && (!inSlope || state.rollTime > 4.5)) {
    ball.vx = 0;
    ball.vy = 0;
    ball.safeX = ball.x;
    ball.safeY = ball.y;
    state.phase = 'aiming';
  }

  // Safety timeout if ball somehow oscillates infinitely on a slope
  if (state.rollTime > 12) {
    ball.vx = 0;
    ball.vy = 0;
    ball.safeX = ball.x;
    ball.safeY = ball.y;
    state.phase = 'aiming';
  }

  return events;
}

/**
 * Computes a short aiming preview polyline including one wall reflection.
 */
export function computeAimPreview(
  ballX: number,
  ballY: number,
  dx: number,
  dy: number,
  power: number,
  walls: WallSegment[],
  maxLength?: number,
): Vec2[] {
  const pts: Vec2[] = [{ x: ballX, y: ballY }];
  const len = Math.hypot(dx, dy);
  if (len < 1e-4 || power <= 0.01) return pts;

  let rdx = dx / len;
  let rdy = dy / len;
  let remain = maxLength ?? 95 + power * 185;
  let ox = ballX;
  let oy = ballY;

  for (let bounce = 0; bounce < 2 && remain > 10; bounce++) {
    let bestT = remain;
    let bestNx = 0;
    let bestNy = 0;
    let hitWall = false;

    for (const w of walls) {
      const sdx = w.x2 - w.x1;
      const sdy = w.y2 - w.y1;
      const denom = rdx * sdy - rdy * sdx;
      if (Math.abs(denom) < 1e-6) continue;
      const qpx = w.x1 - ox;
      const qpy = w.y1 - oy;
      const t = (qpx * sdy - qpy * sdx) / denom;
      const u = (qpx * rdy - qpy * rdx) / denom;
      if (t > 4 && t < bestT && u >= 0 && u <= 1) {
        bestT = t;
        hitWall = true;
        const sl = Math.hypot(sdx, sdy) || 1;
        let nx = -sdy / sl;
        let ny = sdx / sl;
        if (nx * rdx + ny * rdy > 0) {
          nx = -nx;
          ny = -ny;
        }
        bestNx = nx;
        bestNy = ny;
      }
    }

    const ex = ox + rdx * (bestT - (hitWall ? BALL_RADIUS * 0.65 : 0));
    const ey = oy + rdy * (bestT - (hitWall ? BALL_RADIUS * 0.65 : 0));
    pts.push({ x: ex, y: ey });

    if (!hitWall) break;
    const dot = rdx * bestNx + rdy * bestNy;
    rdx = rdx - 2 * dot * bestNx;
    rdy = rdy - 2 * dot * bestNy;
    ox = ex;
    oy = ey;
    remain = (remain - bestT) * 0.65;
  }

  return pts;
}
