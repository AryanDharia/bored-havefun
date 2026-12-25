import type {
  Bumper,
  CourseDef,
  DecoProp,
  MiniGolfState,
  MovingObstacle,
  SlopeZone,
  SurfaceZone,
  WallSegment,
  Windmill,
} from './types';
import { computeAimPreview } from './physics';

export interface ViewportTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  canvasW: number;
  canvasH: number;
}

/**
 * Computes a clean viewport transform that keeps the entire hole visible whenever
 * possible, and smoothly tracks the ball vertically on extra-tall courses.
 */
export function computeViewportTransform(
  canvasW: number,
  canvasH: number,
  course: CourseDef,
  state: MiniGolfState,
): ViewportTransform {
  const padX = 10;
  const padY = 12;
  const fitW = (canvasW - padX * 2) / course.worldW;
  const fitH = (canvasH - padY * 2) / course.worldH;

  // Keep full hole visible on almost all viewports; allow mild zoom follow if very tall
  const minReadableScale = Math.min(fitW, 0.72);
  const scale = Math.max(fitH, Math.min(fitW, minReadableScale * 1.15));

  const scaledW = course.worldW * scale;
  const scaledH = course.worldH * scale;
  const offsetX = (canvasW - scaledW) * 0.5;

  let offsetY = (canvasH - scaledH) * 0.5;
  if (scaledH > canvasH) {
    const visibleWorldH = canvasH / scale;
    const targetCamY = Math.max(
      0,
      Math.min(course.worldH - visibleWorldH, state.ball.y - visibleWorldH * 0.55),
    );
    state.cameraY += (targetCamY - state.cameraY) * 0.14;
    const clampedCamY = Math.max(0, Math.min(course.worldH - visibleWorldH, state.cameraY));
    offsetY = -clampedCamY * scale;
  } else {
    state.cameraY = 0;
  }

  return { scale, offsetX, offsetY, canvasW, canvasH };
}

export function spawnParticles(
  state: MiniGolfState,
  x: number,
  y: number,
  count: number,
  color: string,
  speed = 130,
  gravity = 0,
): void {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.35 + Math.random() * 0.75);
    const maxLife = 0.25 + Math.random() * 0.4;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      r: 2 + Math.random() * 3,
      color,
      life: maxLife,
      maxLife,
      gravity,
    });
  }
}

export function spawnConfettiBurst(state: MiniGolfState, x: number, y: number): void {
  const palette = ['#f97316', '#facc15', '#22c55e', '#38bdf8', '#f43f5e', '#ffffff'];
  for (let i = 0; i < 36; i++) {
    const a = -Math.PI * 0.9 + Math.random() * Math.PI * 0.8;
    const s = 120 + Math.random() * 240;
    const maxLife = 0.75 + Math.random() * 0.6;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 40,
      r: 3 + Math.random() * 3.5,
      color: palette[i % palette.length],
      life: maxLife,
      maxLife,
      gravity: 310,
    });
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawTurfRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  ctx.save();
  // Soft drop shadow beneath elevated course
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#1b5e38';
  drawRoundedRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.restore();

  // Mowed grass stripes clipped to fairway
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 6);
  ctx.clip();

  ctx.fillStyle = '#2d9d54';
  ctx.fillRect(x, y, w, h);

  const stripeH = 34;
  ctx.fillStyle = '#36ae5f';
  for (let sy = y; sy < y + h; sy += stripeH * 2) {
    ctx.fillRect(x, sy, w, stripeH);
  }

  // Subtle diagonal sheen
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, 'rgba(255,255,255,0.08)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.08)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  ctx.restore();
}

function drawSurface(ctx: CanvasRenderingContext2D, s: SurfaceZone, t: number): void {
  if (s.type === 'water') {
    ctx.save();
    drawRoundedRect(ctx, s.x, s.y, s.w, s.h, 8);
    ctx.clip();

    const g = ctx.createLinearGradient(s.x, s.y, s.x, s.y + s.h);
    g.addColorStop(0, '#0284c7');
    g.addColorStop(0.5, '#0369a1');
    g.addColorStop(1, '#075985');
    ctx.fillStyle = g;
    ctx.fillRect(s.x, s.y, s.w, s.h);

    // Animated shimmer waves
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
    ctx.lineWidth = 2;
    for (let wy = s.y + 14; wy < s.y + s.h - 6; wy += 20) {
      ctx.beginPath();
      for (let wx = s.x; wx <= s.x + s.w; wx += 14) {
        const wave = Math.sin(wx * 0.06 + t * 2.4 + wy * 0.1) * 3;
        if (wx === s.x) ctx.moveTo(wx, wy + wave);
        else ctx.lineTo(wx, wy + wave);
      }
      ctx.stroke();
    }

    // Shoreline foam border
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(s.x + 2, s.y + 2, s.w - 4, s.h - 4);
    ctx.restore();
  } else if (s.type === 'bridge') {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.38)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#92400e';
    drawRoundedRect(ctx, s.x, s.y, s.w, s.h, 4);
    ctx.fill();
    ctx.restore();

    // Wooden planks
    ctx.save();
    drawRoundedRect(ctx, s.x, s.y, s.w, s.h, 4);
    ctx.clip();
    const plankH = 14;
    for (let py = s.y; py < s.y + s.h; py += plankH) {
      ctx.fillStyle = (Math.floor((py - s.y) / plankH) % 2 === 0) ? '#b45309' : '#c26917';
      ctx.fillRect(s.x, py, s.w, plankH - 1.5);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(s.x, py + plankH - 1.5, s.w, 1.5);
    }
    // Subtle wood rails on left & right edge
    ctx.fillStyle = '#78350f';
    ctx.fillRect(s.x, s.y, 5, s.h);
    ctx.fillRect(s.x + s.w - 5, s.y, 5, s.h);
    // Brass bolts
    ctx.fillStyle = '#fde68a';
    for (let py = s.y + 10; py < s.y + s.h - 4; py += 28) {
      ctx.beginPath();
      ctx.arc(s.x + 8, py, 1.8, 0, Math.PI * 2);
      ctx.arc(s.x + s.w - 8, py, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (s.type === 'sand') {
    ctx.save();
    drawRoundedRect(ctx, s.x, s.y, s.w, s.h, 14);
    ctx.fillStyle = '#e5c17d';
    ctx.fill();
    ctx.strokeStyle = '#c29349';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.clip();
    // Sand rake lines
    ctx.strokeStyle = 'rgba(180, 128, 48, 0.25)';
    ctx.lineWidth = 2;
    for (let ry = s.y + 8; ry < s.y + s.h; ry += 10) {
      ctx.beginPath();
      ctx.moveTo(s.x, ry);
      ctx.quadraticCurveTo(s.x + s.w * 0.5, ry + 3, s.x + s.w, ry);
      ctx.stroke();
    }
    // Inner lip shadow
    ctx.strokeStyle = 'rgba(100, 65, 18, 0.22)';
    ctx.lineWidth = 6;
    ctx.strokeRect(s.x, s.y, s.w, s.h);
    ctx.restore();
  } else if (s.type === 'boost') {
    ctx.save();
    drawRoundedRect(ctx, s.x, s.y, s.w, s.h, 8);
    ctx.fillStyle = 'rgba(14, 165, 233, 0.26)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.clip();

    const angle = Math.atan2(s.dirY ?? -1, s.dirX ?? 0);
    ctx.translate(s.x + s.w * 0.5, s.y + s.h * 0.5);
    ctx.rotate(angle + Math.PI * 0.5);

    const pulse = (t * 48) % 24;
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let cy = 28 - pulse; cy >= -40; cy -= 22) {
      ctx.beginPath();
      ctx.moveTo(-14, cy + 7);
      ctx.lineTo(0, cy - 5);
      ctx.lineTo(14, cy + 7);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawTunnelRoof(ctx: CanvasRenderingContext2D, s: SurfaceZone): void {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 6;

  // Stone arch body
  const g = ctx.createLinearGradient(s.x, s.y, s.x + s.w, s.y);
  g.addColorStop(0, '#475569');
  g.addColorStop(0.5, '#64748b');
  g.addColorStop(1, '#334155');
  ctx.fillStyle = g;
  drawRoundedRect(ctx, s.x, s.y, s.w, s.h, 8);
  ctx.fill();
  ctx.restore();

  // Brick/stone texture ribs
  ctx.save();
  drawRoundedRect(ctx, s.x, s.y, s.w, s.h, 8);
  ctx.clip();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 2;
  for (let y = s.y + 18; y < s.y + s.h; y += 22) {
    ctx.beginPath();
    ctx.moveTo(s.x, y);
    ctx.lineTo(s.x + s.w, y);
    ctx.stroke();
  }
  // Entrance/exit warm lantern trims
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(s.x, s.y, s.w, 6);
  ctx.fillRect(s.x, s.y + s.h - 6, s.w, 6);
  // Subtle archway indicator arrows
  ctx.fillStyle = 'rgba(248, 250, 252, 0.35)';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TUNNEL', s.x + s.w * 0.5, s.y + s.h * 0.5);
  ctx.restore();
}

function drawSlope(ctx: CanvasRenderingContext2D, sl: SlopeZone, t: number): void {
  ctx.save();
  drawRoundedRect(ctx, sl.x, sl.y, sl.w, sl.h, 6);
  ctx.clip();

  const isRamp = sl.label === 'ramp';
  ctx.fillStyle = isRamp ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(sl.x, sl.y, sl.w, sl.h);

  const angle = Math.atan2(sl.fy, sl.fx);
  ctx.translate(sl.x + sl.w * 0.5, sl.y + sl.h * 0.5);
  ctx.rotate(angle);

  const drift = (t * 28) % 28;
  ctx.strokeStyle = isRamp ? 'rgba(254, 240, 138, 0.48)' : 'rgba(255, 255, 255, 0.36)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const span = Math.max(sl.w, sl.h) * 0.5;
  for (let x = -span + drift; x <= span; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x - 6, -12);
    ctx.lineTo(x + 6, 0);
    ctx.lineTo(x - 6, 12);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWall(ctx: CanvasRenderingContext2D, w: WallSegment): void {
  ctx.save();
  ctx.lineCap = 'round';

  // Drop shadow
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(w.x1 + 2, w.y1 + 3);
  ctx.lineTo(w.x2 + 2, w.y2 + 3);
  ctx.stroke();

  // Base beam color by material
  let base = '#7c3f1c';
  let top = '#c47a3f';
  if (w.material === 'stone') {
    base = '#475569';
    top = '#94a3b8';
  } else if (w.material === 'bank') {
    base = '#b45309';
    top = '#fbbf24';
  } else if (w.material === 'rail') {
    base = '#5c2d12';
    top = '#d99a5b';
  }

  ctx.strokeStyle = base;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(w.x1, w.y1);
  ctx.lineTo(w.x2, w.y2);
  ctx.stroke();

  ctx.strokeStyle = top;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(w.x1, w.y1 - 1);
  ctx.lineTo(w.x2, w.y2 - 1);
  ctx.stroke();

  ctx.restore();
}

function drawBumper(ctx: CanvasRenderingContext2D, b: Bumper): void {
  const pulse = b.hitTimer && b.hitTimer > 0 ? 1 + b.hitTimer * 0.9 : 1;
  const r = b.r * pulse;
  const color = b.color ?? '#f97316';

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;

  // Outer rubber ring
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Glossy inner dome
  const g = ctx.createRadialGradient(b.x - r * 0.3, b.y - r * 0.3, r * 0.1, b.x, b.y, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.28, color);
  g.addColorStop(1, '#1e293b');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(b.x, b.y, r * 0.78, 0, Math.PI * 2);
  ctx.fill();

  // Bright hit flash ring
  if (b.hitTimer && b.hitTimer > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r + 4, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawMovingObstacle(ctx: CanvasRenderingContext2D, obs: MovingObstacle): void {
  const cx = obs.curX ?? obs.ax;
  const cy = obs.curY ?? obs.ay;
  const x = cx - obs.w * 0.5;
  const y = cy - obs.h * 0.5;

  // Track slot line underneath
  ctx.save();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.32)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(obs.ax, obs.ay);
  ctx.lineTo(obs.bx, obs.by);
  ctx.stroke();

  // Block shadow
  ctx.shadowColor = 'rgba(0,0,0,0.42)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 5;

  // Body
  ctx.fillStyle = '#dc2626';
  drawRoundedRect(ctx, x, y, obs.w, obs.h, 6);
  ctx.fill();
  ctx.restore();

  // Hazard stripes
  ctx.save();
  drawRoundedRect(ctx, x, y, obs.w, obs.h, 6);
  ctx.clip();
  ctx.fillStyle = '#f8fafc';
  for (let sx = x - 10; sx < x + obs.w + 10; sx += 18) {
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.lineTo(sx + 8, y);
    ctx.lineTo(sx + 2, y + obs.h);
    ctx.lineTo(sx - 6, y + obs.h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 2.5;
  drawRoundedRect(ctx, x, y, obs.w, obs.h, 6);
  ctx.stroke();
  ctx.restore();
}

function drawWindmill(ctx: CanvasRenderingContext2D, wm: Windmill): void {
  const step = (Math.PI * 2) / wm.bladeCount;
  const accent = wm.color ?? '#ef4444';

  // Blades
  for (let i = 0; i < wm.bladeCount; i++) {
    const a = wm.angle + i * step;
    ctx.save();
    ctx.translate(wm.x, wm.y);
    ctx.rotate(a);

    ctx.shadowColor = 'rgba(0,0,0,0.38)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 4;

    ctx.fillStyle = i % 2 === 0 ? accent : '#fef3c7';
    drawRoundedRect(
      ctx,
      0,
      -wm.bladeThickness * 0.5,
      wm.bladeLength,
      wm.bladeThickness,
      4,
    );
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(wm.x, wm.y);
    ctx.rotate(a);
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 1.6;
    drawRoundedRect(
      ctx,
      0,
      -wm.bladeThickness * 0.5,
      wm.bladeLength,
      wm.bladeThickness,
      4,
    );
    ctx.stroke();
    ctx.restore();
  }

  // Central hub cap
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(wm.x, wm.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(wm.x, wm.y, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawProp(ctx: CanvasRenderingContext2D, p: DecoProp, t: number): void {
  const sc = p.scale ?? 1;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(sc, sc);

  if (p.type === 'tree') {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(3, 5, 22, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14532d';
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#166534';
    ctx.beginPath();
    ctx.arc(-4, -4, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(-6, -6, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.type === 'bush') {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(2, 4, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.arc(-5, 0, 10, 0, Math.PI * 2);
    ctx.arc(6, 2, 9, 0, Math.PI * 2);
    ctx.arc(0, -6, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(-2, -6, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.type === 'rock') {
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.beginPath();
    ctx.ellipse(2, 3, 12, 9, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 8, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.ellipse(-3, -2, 5, 3, -0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.type === 'flower') {
    const col = p.color ?? '#fbbf24';
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 5.5, Math.sin(a) * 5.5, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.type === 'lantern') {
    // Warm glow halo
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.55)');
    glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.type === 'pond_lily') {
    const bob = Math.sin(t * 1.8 + p.x) * 1.5;
    ctx.translate(0, bob);
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0.25, Math.PI * 2 - 0.25);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f9a8d4';
    ctx.beginPath();
    ctx.arc(1, -2, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawTeeMarker(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(x, y, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Small white tee pegs
  ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
  ctx.beginPath();
  ctx.arc(x - 16, y, 2.5, 0, Math.PI * 2);
  ctx.arc(x + 16, y, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHoleCup(ctx: CanvasRenderingContext2D, course: CourseDef, t: number): void {
  const { x, y } = course.hole;
  const r = course.holeRadius;

  ctx.save();
  // Soft putting cup halo
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.arc(x, y, r + 6, 0, Math.PI * 2);
  ctx.fill();

  // Outer white liner rim
  ctx.fillStyle = '#f1f5f9';
  ctx.beginPath();
  ctx.arc(x, y, r + 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Dark deep cup interior
  const g = ctx.createRadialGradient(x, y + 3, 1, x, y, r);
  g.addColorStop(0, '#020617');
  g.addColorStop(0.75, '#0f172a');
  g.addColorStop(1, '#334155');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r - 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Flagstick (waving pennant)
  ctx.save();
  const poleH = 44;
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + 16, y + 9);
  ctx.stroke();

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y + 2);
  ctx.lineTo(x, y - poleH);
  ctx.stroke();

  const wave = Math.sin(t * 4.2) * 3;
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(x + 1, y - poleH);
  ctx.quadraticCurveTo(x + 16, y - poleH + 6 + wave, x + 28, y - poleH + 9 + wave * 0.7);
  ctx.lineTo(x + 1, y - poleH + 19);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fff';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${course.id}`, x + 9, y - poleH + 9.5 + wave * 0.25);

  // Brass finial
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(x, y - poleH, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAimGuide(ctx: CanvasRenderingContext2D, state: MiniGolfState, course: CourseDef): void {
  const { aim, ball } = state;
  if (state.phase !== 'aiming' || !aim.active || aim.power <= 0.02) return;

  const power = aim.power;
  const color =
    power < 0.38
      ? '#4ade80'
      : power < 0.7
        ? '#facc15'
        : power < 0.9
          ? '#fb923c'
          : '#f43f5e';

  // Power pull-back ring around ball
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.r + 12, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.r + 12, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * power);
  ctx.stroke();

  // Subtle pull line behind ball
  const pullLen = 16 + power * 52;
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ball.x, ball.y);
  ctx.lineTo(ball.x - aim.dx * pullLen, ball.y - aim.dy * pullLen);
  ctx.stroke();

  // Reflection-aware dotted shot preview forward
  const preview = computeAimPreview(
    ball.x,
    ball.y,
    aim.dx,
    aim.dy,
    power,
    course.walls,
  );
  if (preview.length >= 2) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.moveTo(preview[0].x, preview[0].y);
    for (let i = 1; i < preview.length; i++) {
      ctx.lineTo(preview[i].x, preview[i].y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Target dot at end of preview
    const end = preview[preview.length - 1];
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(end.x, end.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Compact power % pill offset away from aiming direction
  const pct = Math.round(power * 100);
  const labelX = ball.x - aim.dx * (pullLen + 22);
  const labelY = ball.y - aim.dy * (pullLen + 22);
  ctx.fillStyle = 'rgba(8, 12, 22, 0.85)';
  drawRoundedRect(ctx, labelX - 22, labelY - 11, 44, 22, 11);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${pct}%`, labelX, labelY + 0.5);
  ctx.restore();
}

function drawGolfBall(ctx: CanvasRenderingContext2D, state: MiniGolfState): void {
  const b = state.ball;
  const scale = b.sunkProgress > 0 ? Math.max(0.08, 1 - b.sunkProgress * 0.9) : 1;

  // Rolling trail
  for (const pt of b.trail) {
    ctx.fillStyle = `rgba(255, 255, 255, ${pt.alpha * 0.45})`;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, b.r * 0.45 * pt.alpha, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.scale(scale, scale);

  // Soft directional drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(3, 5, b.r * 0.95, b.r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle idle halo so ball is unmistakably readable on every device
  if (state.phase === 'aiming') {
    const pulse = 0.25 + Math.sin(state.simTime * 5) * 0.12;
    ctx.strokeStyle = `rgba(255, 255, 255, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, b.r + 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Ball sphere shading
  const g = ctx.createRadialGradient(-b.r * 0.32, -b.r * 0.32, b.r * 0.12, 0, 0, b.r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.7, '#e2e8f0');
  g.addColorStop(1, '#94a3b8');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, b.r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Tiny specular dimple glints
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.arc(-3, -3.5, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function renderMiniGolfFrame(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  course: CourseDef,
  state: MiniGolfState,
): ViewportTransform {
  const tf = computeViewportTransform(canvasW, canvasH, course, state);

  // Rich PlayBreak outdoor evening-park backdrop
  const bg = ctx.createRadialGradient(
    canvasW * 0.5,
    canvasH * 0.35,
    40,
    canvasW * 0.5,
    canvasH * 0.5,
    Math.max(canvasW, canvasH) * 0.8,
  );
  bg.addColorStop(0, '#123026');
  bg.addColorStop(0.65, '#0b1e19');
  bg.addColorStop(1, '#071210');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Subtle decorative background dots
  ctx.fillStyle = 'rgba(74, 222, 128, 0.04)';
  const grid = 44;
  for (let gx = 0; gx < canvasW; gx += grid) {
    for (let gy = 0; gy < canvasH; gy += grid) {
      ctx.beginPath();
      ctx.arc(gx + (gy % (grid * 2) === 0 ? 0 : grid * 0.5), gy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.save();
  const shakeX = state.screenShake > 0 ? (Math.random() * 2 - 1) * state.screenShake * 5 : 0;
  const shakeY = state.screenShake > 0 ? (Math.random() * 2 - 1) * state.screenShake * 5 : 0;
  ctx.translate(tf.offsetX + shakeX, tf.offsetY + shakeY);
  ctx.scale(tf.scale, tf.scale);

  // 1. Fairway turf base rectangles
  for (const rect of course.fairwayRects) {
    drawTurfRect(ctx, rect.x, rect.y, rect.w, rect.h);
  }

  // 2. Water hazards first, then bridges, sand, boost pads
  for (const s of course.surfaces) {
    if (s.type === 'water') drawSurface(ctx, s, state.simTime);
  }
  for (const s of course.surfaces) {
    if (s.type === 'bridge' || s.type === 'sand' || s.type === 'boost') {
      drawSurface(ctx, s, state.simTime);
    }
  }

  // 3. Slopes & ramps
  for (const sl of course.slopes) {
    drawSlope(ctx, sl, state.simTime);
  }

  // 4. Tee marker & Hole cup (flag drawn after ball if desired, but cup stays under ball)
  drawTeeMarker(ctx, course.tee.x, course.tee.y);
  drawHoleCup(ctx, course, state.simTime);

  // 5. Outer & inner static walls
  for (const w of course.walls) {
    drawWall(ctx, w);
  }

  // 6. Arcade bumpers & moving obstacles
  for (const b of state.bumpers) {
    drawBumper(ctx, b);
  }
  for (const obs of state.movingObstacles) {
    drawMovingObstacle(ctx, obs);
  }

  // 7. Decorative scenery props
  for (const p of course.props) {
    drawProp(ctx, p, state.simTime);
  }

  // 8. Aiming guide (under ball shadow slightly or over turf)
  drawAimGuide(ctx, state, course);

  // 9. Golf ball
  drawGolfBall(ctx, state);

  // 10. Rotating windmills (above ball path so blades visibly sweep over)
  for (const wm of state.windmills) {
    drawWindmill(ctx, wm);
  }

  // 11. Tunnel roofs (rendered AFTER ball so ball passes underneath!)
  for (const s of course.surfaces) {
    if (s.type === 'tunnel') drawTunnelRoof(ctx, s);
  }

  // 12. Particles
  for (const p of state.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.restore();
  return tf;
}
