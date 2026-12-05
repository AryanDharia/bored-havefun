import {
  BOW_X,
  BOW_Y,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  GROUND_Y,
  predictTrajectory,
} from './physics';
import type {
  ArrowState,
  FloatingPopup,
  HitParticle,
  HitResult,
  StuckArrow,
  TargetConfig,
} from './types';

export interface RenderSceneParams {
  ctx: CanvasRenderingContext2D;
  timeSec: number;
  aimAngle: number;
  power: number;
  isCharging: boolean;
  showGuide: boolean;
  windAccel: number;
  target: TargetConfig;
  arrow: ArrowState | null;
  stuckArrows: StuckArrow[];
  popups: FloatingPopup[];
  particles: HitParticle[];
  lastHit: HitResult | null;
}

export function renderArcheryScene(params: RenderSceneParams): void {
  const {
    ctx,
    timeSec,
    aimAngle,
    power,
    isCharging,
    showGuide,
    windAccel,
    target,
    arrow,
    stuckArrows,
    popups,
    particles,
    lastHit,
  } = params;

  ctx.save();

  // 1. Sky Gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  skyGrad.addColorStop(0, '#0f294a');
  skyGrad.addColorStop(0.55, '#2563a8');
  skyGrad.addColorStop(1, '#7dd3fc');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, CANVAS_WIDTH, GROUND_Y);

  // Sun & subtle glow
  const sunGrad = ctx.createRadialGradient(170, 88, 10, 170, 88, 95);
  sunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
  sunGrad.addColorStop(0.35, 'rgba(253, 224, 71, 0.35)');
  sunGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(170, 88, 95, 0, Math.PI * 2);
  ctx.fill();

  // Drifting clouds
  drawCloud(ctx, ((timeSec * 8 + 140) % (CANVAS_WIDTH + 180)) - 90, 82, 1.0);
  drawCloud(ctx, ((timeSec * 5 + 480) % (CANVAS_WIDTH + 180)) - 90, 128, 0.8);
  drawCloud(ctx, ((timeSec * 10 + 790) % (CANVAS_WIDTH + 180)) - 90, 68, 1.15);

  // 2. Distant Mountains
  ctx.fillStyle = '#1e3a5f';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.lineTo(0, 330);
  ctx.lineTo(140, 250);
  ctx.lineTo(290, 318);
  ctx.lineTo(440, 232);
  ctx.lineTo(610, 312);
  ctx.lineTo(780, 244);
  ctx.lineTo(960, 308);
  ctx.lineTo(960, GROUND_Y);
  ctx.closePath();
  ctx.fill();

  // Midground rolling hills
  ctx.fillStyle = '#14532d';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(180, 368, 380, 412);
  ctx.quadraticCurveTo(580, 446, 760, 392);
  ctx.quadraticCurveTo(880, 366, 960, 405);
  ctx.lineTo(960, GROUND_Y);
  ctx.closePath();
  ctx.fill();

  // Tree silhouettes along the ridge
  ctx.fillStyle = '#0f3f24';
  for (let tx = 35; tx < CANVAS_WIDTH; tx += 52) {
    const h = 24 + ((tx * 17) % 18);
    const baseY = 408 + Math.sin(tx * 0.015) * 14;
    ctx.beginPath();
    ctx.moveTo(tx, baseY - h);
    ctx.lineTo(tx - 11, baseY);
    ctx.lineTo(tx + 11, baseY);
    ctx.closePath();
    ctx.fill();
  }

  // 3. Range Turf & Yardage Markers
  const turfGrad = ctx.createLinearGradient(0, GROUND_Y, 0, CANVAS_HEIGHT);
  turfGrad.addColorStop(0, '#166534');
  turfGrad.addColorStop(0.4, '#15803d');
  turfGrad.addColorStop(1, '#0d4f26');
  ctx.fillStyle = turfGrad;
  ctx.fillRect(0, GROUND_Y, CANVAS_WIDTH, CANVAS_HEIGHT - GROUND_Y);

  // Mowed grass stripes
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  for (let sx = 0; sx < CANVAS_WIDTH; sx += 80) {
    ctx.fillRect(sx, GROUND_Y, 40, CANVAS_HEIGHT - GROUND_Y);
  }

  // Crisp horizon turf edge
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(0, GROUND_Y, CANVAS_WIDTH, 3);

  // Yardage distance signs
  ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  [
    { x: 320, label: '20m' },
    { x: 520, label: '40m' },
    { x: 720, label: '60m' },
    { x: 880, label: '80m' },
  ].forEach((m) => {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.fillRect(m.x - 18, GROUND_Y + 12, 36, 18);
    ctx.fillStyle = '#dcfce7';
    ctx.fillText(m.label, m.x, GROUND_Y + 25);
  });

  // 4. Wind Indicator Flag Pole
  drawWindSock(ctx, 470, GROUND_Y, windAccel, timeSec);

  // 5. Target Stand & Circular/Perspective Target
  drawTarget(ctx, target);

  // 6. Stuck Arrows
  for (const sa of stuckArrows) {
    const drawX = sa.attachedToTarget ? target.x + sa.offsetX : sa.worldX;
    const drawY = sa.attachedToTarget ? target.y + sa.offsetY : sa.worldY;
    drawArrow(ctx, drawX, drawY, sa.angle, false);
  }

  // 7. Aiming Guide (Trajectory Arc)
  if (showGuide && !arrow?.active) {
    const previewPower = isCharging ? power : 0.68;
    const pts = predictTrajectory(aimAngle, previewPower, windAccel, 24, 0.045);
    pts.forEach((pt, idx) => {
      const alpha = Math.max(0.12, 0.78 - idx * 0.028);
      ctx.fillStyle = `rgba(254, 240, 138, ${alpha})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(1.8, 3.8 - idx * 0.08), 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // 8. Bow & Nocked Arrow
  drawBow(ctx, BOW_X, BOW_Y, aimAngle, isCharging ? power : 0.12, !arrow?.active);

  // Power Meter Arc near Bow when charging
  if (isCharging) {
    drawPowerGauge(ctx, BOW_X - 42, BOW_Y - 52, power);
  }

  // 9. Active Arrow in Flight
  if (arrow?.active) {
    drawArrow(ctx, arrow.x, arrow.y, arrow.angle, true);
  }

  // 10. Hit Particles
  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 11. Floating Score Popups
  for (const pop of popups) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pop.alpha);
    ctx.font = '900 18px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.lineWidth = 4;
    ctx.strokeText(pop.text, pop.x, pop.y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }

  // 12. Mini Circular Target Cam (Top-Right) after a hit
  if (lastHit && lastHit.hit) {
    drawMiniTargetCam(ctx, lastHit, target.radius);
  }

  ctx.restore();
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.arc(22, -6, 26, 0, Math.PI * 2);
  ctx.arc(48, 0, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWindSock(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  windAccel: number,
  timeSec: number
): void {
  ctx.save();
  // Wooden pole
  ctx.strokeStyle = '#d6d3d1';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, groundY);
  ctx.lineTo(x, groundY - 62);
  ctx.stroke();

  const dir = windAccel >= 0 ? 1 : -1;
  const strength = Math.min(1, Math.abs(windAccel) / 110);
  const flutter = Math.sin(timeSec * (4 + strength * 8)) * (2 + strength * 4);
  const len = 14 + strength * 26;
  const droop = (1 - strength) * 18;

  if (Math.abs(windAccel) < 3) {
    // Calm wind limp flag
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(x, groundY - 60);
    ctx.lineTo(x + 8, groundY - 40);
    ctx.lineTo(x, groundY - 38);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = windAccel > 0 ? '#34d399' : '#f43f5e';
    ctx.beginPath();
    ctx.moveTo(x, groundY - 60);
    ctx.lineTo(x + dir * len, groundY - 56 + droop + flutter);
    ctx.lineTo(x + dir * len * 0.92, groundY - 46 + droop - flutter * 0.6);
    ctx.lineTo(x, groundY - 48);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawTarget(ctx: CanvasRenderingContext2D, target: TargetConfig): void {
  ctx.save();

  // Wooden tripod stand
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(target.x + 6, target.y);
  ctx.lineTo(target.x - 16, GROUND_Y + 2);
  ctx.moveTo(target.x + 8, target.y);
  ctx.lineTo(target.x + 26, GROUND_Y + 2);
  ctx.stroke();

  // Target backing disc (slightly foreshortened ellipse for depth)
  const rx = Math.max(12, target.radius * 0.36);
  const ry = target.radius;

  // Shadow edge
  ctx.fillStyle = '#451a03';
  ctx.beginPath();
  ctx.ellipse(target.x + 5, target.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // 5 Scoring Rings: White (10), Slate (20), Blue (30), Red (50), Gold (100)
  const rings: { frac: number; color: string }[] = [
    { frac: 1.0, color: '#f8fafc' },
    { frac: 0.8, color: '#1e293b' },
    { frac: 0.58, color: '#0ea5e9' },
    { frac: 0.36, color: '#ef4444' },
    { frac: 0.16, color: '#facc15' },
  ];

  for (const ring of rings) {
    ctx.fillStyle = ring.color;
    ctx.beginPath();
    ctx.ellipse(target.x, target.y, rx * ring.frac, ry * ring.frac, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(target.x, target.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawBow(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  angle: number,
  drawAmount: number,
  showNockedArrow: boolean
): void {
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(angle);

  const pull = 10 + drawAmount * 22;

  // Bow limbs (recurve shape)
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(4 - drawAmount * 4, -36);
  ctx.quadraticCurveTo(18, -14, 14, 0);
  ctx.quadraticCurveTo(18, 14, 4 - drawAmount * 4, 36);
  ctx.stroke();

  // Grip highlight
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(14, -7);
  ctx.lineTo(14, 7);
  ctx.stroke();

  // Bowstring
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(4 - drawAmount * 4, -36);
  ctx.lineTo(4 - pull, 0);
  ctx.lineTo(4 - drawAmount * 4, 36);
  ctx.stroke();

  // Nocked arrow
  if (showNockedArrow) {
    drawArrowLocal(ctx, 4 - pull + 22, 0, false);
  }

  ctx.restore();
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  withTrail: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  drawArrowLocal(ctx, 0, 0, withTrail);
  ctx.restore();
}

function drawArrowLocal(
  ctx: CanvasRenderingContext2D,
  tipX: number,
  tipY: number,
  withTrail: boolean
): void {
  if (withTrail) {
    const grad = ctx.createLinearGradient(tipX - 58, tipY, tipX - 18, tipY);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    grad.addColorStop(1, 'rgba(254, 240, 138, 0.45)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(tipX - 58, tipY);
    ctx.lineTo(tipX - 18, tipY);
    ctx.stroke();
  }

  // Shaft
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(tipX - 36, tipY);
  ctx.lineTo(tipX - 4, tipY);
  ctx.stroke();

  // Fletching feathers
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(tipX - 36, tipY);
  ctx.lineTo(tipX - 42, tipY - 5);
  ctx.lineTo(tipX - 31, tipY);
  ctx.lineTo(tipX - 42, tipY + 5);
  ctx.closePath();
  ctx.fill();

  // Broadhead tip
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(tipX - 8, tipY - 3.5);
  ctx.lineTo(tipX - 8, tipY + 3.5);
  ctx.closePath();
  ctx.fill();
}

function drawPowerGauge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  power: number
): void {
  const w = 12;
  const h = 104;
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.stroke();

  const fillH = Math.max(4, (h - 4) * power);
  const grad = ctx.createLinearGradient(0, y + h, 0, y);
  grad.addColorStop(0, '#22c55e');
  grad.addColorStop(0.6, '#facc15');
  grad.addColorStop(1, '#ef4444');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x + 2, y + h - 2 - fillH, w - 4, fillH, 4);
  ctx.fill();
  ctx.restore();
}

function drawMiniTargetCam(
  ctx: CanvasRenderingContext2D,
  hit: HitResult,
  targetRadius: number
): void {
  const cx = CANVAS_WIDTH - 64;
  const cy = 66;
  const r = 42;

  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(cx - 52, cy - 52, 104, 118, 12);
  ctx.fill();
  ctx.stroke();

  const rings = [
    { frac: 1.0, color: '#f8fafc' },
    { frac: 0.8, color: '#1e293b' },
    { frac: 0.58, color: '#0ea5e9' },
    { frac: 0.36, color: '#ef4444' },
    { frac: 0.16, color: '#facc15' },
  ];
  for (const ring of rings) {
    ctx.fillStyle = ring.color;
    ctx.beginPath();
    ctx.arc(cx, cy, r * ring.frac, 0, Math.PI * 2);
    ctx.fill();
  }

  // Exact hit pip
  const clampedOffset = Math.max(-1, Math.min(1, hit.offsetY / targetRadius));
  const pipY = cy + clampedOffset * r;
  ctx.fillStyle = '#10b981';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, pipY, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = hit.isBullseye ? '#fde047' : '#e2e8f0';
  ctx.font = 'bold 10px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`+${hit.points} ${hit.ringName}`, cx, cy + 56);
  ctx.restore();
}
