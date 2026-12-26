import {
  BASELINE_MAX_X,
  BASELINE_MIN_X,
  BASELINE_P1_Y,
  BASELINE_P2_Y,
  BOARD_SIZE,
  CENTER,
  FRAME_WIDTH,
  INNER_MAX,
  INNER_MIN,
  INNER_SIZE,
  MAX_PULL_DISTANCE,
  MIN_PULL_DISTANCE,
  POCKETS,
  POCKET_RADIUS,
  isStrikerOverlapping,
} from './physics';
import type { CarromBody, CarromState } from './types';

export interface AimVisual {
  active: boolean;
  pullX: number;
  pullY: number;
}

function drawCoin(ctx: CanvasRenderingContext2D, body: CarromBody, isInvalidStriker = false) {
  if (body.pocketed) return;
  const { x, y, radius, kind } = body;

  ctx.save();
  // Drop shadow
  ctx.beginPath();
  ctx.arc(x + 2, y + 3, radius, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fill();

  // Base disc gradient
  const grad = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.3, radius * 0.15, x, y, radius);
  if (kind === 'white') {
    grad.addColorStop(0, '#fffbeb');
    grad.addColorStop(0.75, '#f5e1b9');
    grad.addColorStop(1, '#d6b680');
  } else if (kind === 'black') {
    grad.addColorStop(0, '#475569');
    grad.addColorStop(0.65, '#1e293b');
    grad.addColorStop(1, '#090d16');
  } else if (kind === 'queen') {
    grad.addColorStop(0, '#fb7185');
    grad.addColorStop(0.65, '#e11d48');
    grad.addColorStop(1, '#881337');
  } else {
    // Striker
    grad.addColorStop(0, isInvalidStriker ? '#fca5a5' : '#38bdf8');
    grad.addColorStop(0.7, isInvalidStriker ? '#ef4444' : '#0284c7');
    grad.addColorStop(1, isInvalidStriker ? '#991b1b' : '#0c4a6e');
  }

  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Outer rim
  ctx.lineWidth = kind === 'striker' ? 2.4 : 1.5;
  ctx.strokeStyle =
    kind === 'white'
      ? '#b48a50'
      : kind === 'black'
      ? '#020617'
      : kind === 'queen'
      ? '#fecdd3'
      : isInvalidStriker
      ? '#fecaca'
      : '#bae6fd';
  ctx.stroke();

  // Concentric Carrom rings
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.65, 0, Math.PI * 2);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle =
    kind === 'white'
      ? 'rgba(180, 138, 80, 0.55)'
      : kind === 'black'
      ? 'rgba(148, 163, 184, 0.35)'
      : kind === 'queen'
      ? 'rgba(255, 228, 230, 0.7)'
      : 'rgba(255, 255, 255, 0.65)';
  ctx.stroke();

  if (kind === 'queen' || kind === 'striker') {
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = kind === 'queen' ? '#fde047' : '#f8fafc';
    ctx.fill();
  }

  ctx.restore();
}

function drawBaseline(ctx: CanvasRenderingContext2D, y: number, active: boolean) {
  const lineSpread = 17;
  ctx.save();
  ctx.strokeStyle = active ? 'rgba(120, 53, 15, 0.85)' : 'rgba(120, 53, 15, 0.45)';
  ctx.lineWidth = 1.8;

  // Top & bottom parallel baseline rails
  ctx.beginPath();
  ctx.moveTo(BASELINE_MIN_X, y - lineSpread);
  ctx.lineTo(BASELINE_MAX_X, y - lineSpread);
  ctx.moveTo(BASELINE_MIN_X, y + lineSpread);
  ctx.lineTo(BASELINE_MAX_X, y + lineSpread);
  ctx.stroke();

  // End circles
  for (const cx of [BASELINE_MIN_X, BASELINE_MAX_X]) {
    ctx.beginPath();
    ctx.arc(cx, y, lineSpread, 0, Math.PI * 2);
    ctx.fillStyle = active ? '#dc2626' : 'rgba(185, 28, 28, 0.55)';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#451a03';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, y, lineSpread * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = '#fde68a';
    ctx.fill();
  }
  ctx.restore();
}

export function renderCarromBoard(
  ctx: CanvasRenderingContext2D,
  state: CarromState,
  aim: AimVisual
) {
  ctx.clearRect(0, 0, BOARD_SIZE, BOARD_SIZE);

  // 1. Outer Rosewood Frame
  const frameGrad = ctx.createLinearGradient(0, 0, BOARD_SIZE, BOARD_SIZE);
  frameGrad.addColorStop(0, '#3e1f0d');
  frameGrad.addColorStop(0.5, '#592c14');
  frameGrad.addColorStop(1, '#2d1508');
  ctx.fillStyle = frameGrad;
  ctx.beginPath();
  ctx.roundRect(0, 0, BOARD_SIZE, BOARD_SIZE, 26);
  ctx.fill();

  // Inner frame bevel
  ctx.strokeStyle = '#7c3f1d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(4, 4, BOARD_SIZE - 8, BOARD_SIZE - 8, 22);
  ctx.stroke();

  // 2. Inner Maple Playing Surface
  const woodGrad = ctx.createRadialGradient(CENTER, CENTER, 40, CENTER, CENTER, INNER_SIZE * 0.75);
  woodGrad.addColorStop(0, '#f5deb3');
  woodGrad.addColorStop(0.7, '#ecd09c');
  woodGrad.addColorStop(1, '#dec085');
  ctx.fillStyle = woodGrad;
  ctx.beginPath();
  ctx.roundRect(INNER_MIN, INNER_MIN, INNER_SIZE, INNER_SIZE, 14);
  ctx.fill();

  // Subtle wood grain lines
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(INNER_MIN, INNER_MIN, INNER_SIZE, INNER_SIZE, 14);
  ctx.clip();
  ctx.strokeStyle = 'rgba(139, 90, 43, 0.05)';
  ctx.lineWidth = 1;
  for (let y = INNER_MIN; y < INNER_MAX; y += 14) {
    ctx.beginPath();
    ctx.moveTo(INNER_MIN, y);
    ctx.bezierCurveTo(
      INNER_MIN + 220,
      y + (y % 28 === 0 ? 4 : -4),
      INNER_MAX - 220,
      y + (y % 28 === 0 ? -4 : 4),
      INNER_MAX,
      y
    );
    ctx.stroke();
  }
  ctx.restore();

  // Inner border shadow
  ctx.strokeStyle = '#4a2511';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(INNER_MIN, INNER_MIN, INNER_SIZE, INNER_SIZE, 14);
  ctx.stroke();

  // 3. Center Carrom Rose / Circles
  ctx.save();
  ctx.strokeStyle = 'rgba(120, 53, 15, 0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(CENTER, CENTER, 86, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(CENTER, CENTER, 78, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(185, 28, 28, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 8-point center star
  ctx.fillStyle = 'rgba(185, 28, 28, 0.28)';
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(CENTER, CENTER);
    ctx.lineTo(CENTER + Math.cos(a - 0.14) * 32, CENTER + Math.sin(a - 0.14) * 32);
    ctx.lineTo(CENTER + Math.cos(a) * 68, CENTER + Math.sin(a) * 68);
    ctx.lineTo(CENTER + Math.cos(a + 0.14) * 32, CENTER + Math.sin(a + 0.14) * 32);
    ctx.closePath();
    ctx.fill();
  }

  ctx.beginPath();
  ctx.arc(CENTER, CENTER, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#b91c1c';
  ctx.fill();
  ctx.restore();

  // 4. Diagonal Foul / Break Arrows toward the 4 Pockets
  ctx.save();
  ctx.strokeStyle = 'rgba(120, 53, 15, 0.5)';
  ctx.lineWidth = 1.8;
  for (const p of POCKETS) {
    const dx = p.x - CENTER;
    const dy = p.y - CENTER;
    const dist = Math.hypot(dx, dy);
    const ux = dx / dist;
    const uy = dy / dist;
    const sx = CENTER + ux * 118;
    const sy = CENTER + uy * 118;
    const ex = p.x - ux * 68;
    const ey = p.y - uy * 68;

    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Decorative curved arc near pocket
    const arcAngle = Math.atan2(uy, ux);
    ctx.beginPath();
    ctx.arc(ex - ux * 14, ey - uy * 14, 20, arcAngle + 0.6, arcAngle + Math.PI * 2 - 0.6);
    ctx.stroke();
  }
  ctx.restore();

  // 5. Baselines (Left/Right passive lines + Active Top/Bottom baselines)
  drawBaseline(ctx, BASELINE_P1_Y, state.turn === 'p1' || state.mode === 'practice');
  if (state.mode !== 'practice') {
    drawBaseline(ctx, BASELINE_P2_Y, state.turn === 'p2');
  }

  // 6. Corner Pockets
  for (const p of POCKETS) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, POCKET_RADIUS + 4, 0, Math.PI * 2);
    ctx.fillStyle = '#78350f';
    ctx.fill();

    const pGrad = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, POCKET_RADIUS);
    pGrad.addColorStop(0, '#020617');
    pGrad.addColorStop(0.8, '#0f172a');
    pGrad.addColorStop(1, '#1e293b');
    ctx.beginPath();
    ctx.arc(p.x, p.y, POCKET_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = pGrad;
    ctx.fill();
    ctx.restore();
  }

  // 7. Pocket Burst Effects
  for (const eff of state.effects) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, eff.life);
    ctx.strokeStyle = eff.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(eff.x, eff.y, POCKET_RADIUS + (1 - eff.life) * 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 8. Coins
  for (const coin of state.coins) {
    drawCoin(ctx, coin);
  }

  // 9. Aiming Guide (when dragging striker back)
  const isAimingPhase = state.phase === 'aiming';
  const strikerInvalid =
    isAimingPhase && isStrikerOverlapping(state.striker.x, state.striker.y, state.coins);

  if (isAimingPhase && aim.active) {
    const dx = state.striker.x - aim.pullX;
    const dy = state.striker.y - aim.pullY;
    const pullDist = Math.min(MAX_PULL_DISTANCE, Math.hypot(dx, dy));

    if (pullDist >= MIN_PULL_DISTANCE) {
      const ux = dx / Math.hypot(dx, dy);
      const uy = dy / Math.hypot(dx, dy);
      const powerRatio = pullDist / MAX_PULL_DISTANCE;

      // Power ring around striker
      ctx.save();
      ctx.beginPath();
      ctx.arc(state.striker.x, state.striker.y, 26 + powerRatio * 28, 0, Math.PI * 2);
      ctx.strokeStyle =
        powerRatio > 0.78 ? 'rgba(239, 68, 68, 0.75)' : powerRatio > 0.45 ? 'rgba(249, 115, 22, 0.75)' : 'rgba(52, 211, 153, 0.75)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Pull-back handle indicator
      const pullHandleX = state.striker.x - ux * pullDist;
      const pullHandleY = state.striker.y - uy * pullDist;
      ctx.beginPath();
      ctx.moveTo(state.striker.x, state.striker.y);
      ctx.lineTo(pullHandleX, pullHandleY);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Forward dashed shooting guide
      const guideLen = 140 + powerRatio * 220;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(state.striker.x, state.striker.y);
      ctx.lineTo(state.striker.x + ux * guideLen, state.striker.y + uy * guideLen);
      ctx.strokeStyle = strikerInvalid ? 'rgba(239, 68, 68, 0.85)' : 'rgba(255, 107, 0, 0.9)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
  }

  // 10. Striker
  drawCoin(ctx, state.striker, strikerInvalid);

  // Subtle frame corner bolts
  ctx.save();
  ctx.fillStyle = '#d97706';
  const inset = FRAME_WIDTH * 0.45;
  for (const [cx, cy] of [
    [inset, inset],
    [BOARD_SIZE - inset, inset],
    [inset, BOARD_SIZE - inset],
    [BOARD_SIZE - inset, BOARD_SIZE - inset],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
