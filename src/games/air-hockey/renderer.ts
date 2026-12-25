import {
  CENTER_CIRCLE_RADIUS,
  CORNER_RADIUS,
  CREASE_RADIUS,
  GOAL_DEPTH,
  GOAL_LEFT,
  GOAL_RIGHT,
  RINK_BOTTOM,
  RINK_CENTER_X,
  RINK_CENTER_Y,
  RINK_LEFT,
  RINK_RIGHT,
  RINK_TOP,
  TABLE_HEIGHT,
  TABLE_WIDTH,
  type AirHockeyState,
  type Paddle,
} from './types';

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawPaddle(
  ctx: CanvasRenderingContext2D,
  paddle: Paddle,
  primary: string,
  accent: string,
  glow: string,
): void {
  const { x, y, r, hitFlash } = paddle;

  // Ground shadow
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y + 4, r + 2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fill();

  // Outer rim glow (subtle, stronger on hit)
  ctx.shadowColor = glow;
  ctx.shadowBlur = hitFlash > 0.05 ? 20 + hitFlash * 14 : 11;

  // Outer striker body
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  const rimGrad = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, r * 0.15, x, y, r);
  rimGrad.addColorStop(0, '#1e293b');
  rimGrad.addColorStop(0.7, '#0f172a');
  rimGrad.addColorStop(1, primary);
  ctx.fillStyle = rimGrad;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = hitFlash > 0.2 ? '#ffffff' : primary;
  ctx.stroke();

  ctx.shadowBlur = 0;

  // Inner metallic ring
  ctx.beginPath();
  ctx.arc(x, y, r * 0.64, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = accent;
  ctx.stroke();

  // Center raised grip knob
  const knobGrad = ctx.createRadialGradient(x - r * 0.12, y - r * 0.14, 2, x, y, r * 0.36);
  knobGrad.addColorStop(0, '#f8fafc');
  knobGrad.addColorStop(0.35, accent);
  knobGrad.addColorStop(1, primary);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = knobGrad;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.stroke();

  ctx.restore();
}

export function renderAirHockey(ctx: CanvasRenderingContext2D, state: AirHockeyState): void {
  ctx.save();

  // Camera impact shake
  if (state.shakeIntensity > 0.01) {
    const mag = state.shakeIntensity * 7;
    const sx = (Math.random() - 0.5) * mag * 2;
    const sy = (Math.random() - 0.5) * mag * 2;
    ctx.translate(sx, sy);
  }

  // Outer frame background
  ctx.fillStyle = '#06080d';
  ctx.fillRect(0, 0, TABLE_WIDTH, TABLE_HEIGHT);

  // Outer rail chassis
  drawRoundedRectPath(ctx, 2, 2, TABLE_WIDTH - 4, TABLE_HEIGHT - 4, CORNER_RADIUS + 10);
  const frameGrad = ctx.createLinearGradient(0, 0, TABLE_WIDTH, TABLE_HEIGHT);
  frameGrad.addColorStop(0, '#1e293b');
  frameGrad.addColorStop(0.5, '#0f172a');
  frameGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = frameGrad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.stroke();

  // Inner playable surface
  const rinkW = RINK_RIGHT - RINK_LEFT;
  const rinkH = RINK_BOTTOM - RINK_TOP;
  drawRoundedRectPath(ctx, RINK_LEFT, RINK_TOP, rinkW, rinkH, CORNER_RADIUS);
  const surfaceGrad = ctx.createRadialGradient(
    RINK_CENTER_X,
    RINK_CENTER_Y,
    40,
    RINK_CENTER_X,
    RINK_CENTER_Y,
    520,
  );
  surfaceGrad.addColorStop(0, '#131a29');
  surfaceGrad.addColorStop(0.6, '#0d1320');
  surfaceGrad.addColorStop(1, '#090d16');
  ctx.fillStyle = surfaceGrad;
  ctx.fill();

  // Subtle air-cushion hole matrix clipped to rink
  ctx.save();
  drawRoundedRectPath(ctx, RINK_LEFT, RINK_TOP, rinkW, rinkH, CORNER_RADIUS);
  ctx.clip();

  ctx.fillStyle = 'rgba(148, 163, 184, 0.055)';
  const gridStep = 28;
  for (let gx = RINK_LEFT + 18; gx < RINK_RIGHT; gx += gridStep) {
    for (let gy = RINK_TOP + 18; gy < RINK_BOTTOM; gy += gridStep) {
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }
  }

  // Subtle diagonal glossy reflection sheen
  const sheen = ctx.createLinearGradient(RINK_LEFT, RINK_TOP, RINK_RIGHT, RINK_BOTTOM * 0.6);
  sheen.addColorStop(0, 'rgba(255,255,255,0.035)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(56,189,248,0.02)');
  ctx.fillStyle = sheen;
  ctx.fillRect(RINK_LEFT, RINK_TOP, rinkW, rinkH);

  // Half-table tinted accents near goals
  const topZoneGrad = ctx.createRadialGradient(RINK_CENTER_X, RINK_TOP, 10, RINK_CENTER_X, RINK_TOP, 190);
  topZoneGrad.addColorStop(0, state.mode === 'practice' ? 'rgba(56, 189, 248, 0.18)' : 'rgba(249, 115, 22, 0.18)');
  topZoneGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = topZoneGrad;
  ctx.fillRect(RINK_LEFT, RINK_TOP, rinkW, 200);

  const botZoneGrad = ctx.createRadialGradient(RINK_CENTER_X, RINK_BOTTOM, 10, RINK_CENTER_X, RINK_BOTTOM, 190);
  botZoneGrad.addColorStop(0, 'rgba(56, 189, 248, 0.18)');
  botZoneGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = botZoneGrad;
  ctx.fillRect(RINK_LEFT, RINK_BOTTOM - 200, rinkW, 200);

  // Center line
  ctx.beginPath();
  ctx.moveTo(RINK_LEFT, RINK_CENTER_Y);
  ctx.lineTo(RINK_RIGHT, RINK_CENTER_Y);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.stroke();

  // Center circle & dot
  ctx.beginPath();
  ctx.arc(RINK_CENTER_X, RINK_CENTER_Y, CENTER_CIRCLE_RADIUS, 0, Math.PI * 2);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(RINK_CENTER_X, RINK_CENTER_Y, 10, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(249, 115, 22, 0.35)';
  ctx.fill();

  // Top & Bottom goal creases
  ctx.beginPath();
  ctx.arc(RINK_CENTER_X, RINK_TOP, CREASE_RADIUS, 0, Math.PI);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = state.mode === 'practice' ? 'rgba(56, 189, 248, 0.45)' : 'rgba(249, 115, 22, 0.45)';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(RINK_CENTER_X, RINK_BOTTOM, CREASE_RADIUS, Math.PI, Math.PI * 2);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.stroke();

  // Subtle corner faceoff dots
  const faceoffDots = [
    { x: RINK_LEFT + 92, y: RINK_TOP + 150, c: 'rgba(249,115,22,0.22)' },
    { x: RINK_RIGHT - 92, y: RINK_TOP + 150, c: 'rgba(249,115,22,0.22)' },
    { x: RINK_LEFT + 92, y: RINK_BOTTOM - 150, c: 'rgba(56,189,248,0.22)' },
    { x: RINK_RIGHT - 92, y: RINK_BOTTOM - 150, c: 'rgba(56,189,248,0.22)' },
  ];
  for (const d of faceoffDots) {
    ctx.beginPath();
    ctx.arc(d.x, d.y, 16, 0, Math.PI * 2);
    ctx.strokeStyle = d.c;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(d.x, d.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = d.c;
    ctx.fill();
  }

  ctx.restore(); // end clip

  // Glowing rink perimeter border (with color split: orange top, cyan bottom)
  drawRoundedRectPath(ctx, RINK_LEFT, RINK_TOP, rinkW, rinkH, CORNER_RADIUS);
  const borderGrad = ctx.createLinearGradient(0, RINK_TOP, 0, RINK_BOTTOM);
  borderGrad.addColorStop(0, state.mode === 'practice' ? '#38bdf8' : '#f97316');
  borderGrad.addColorStop(0.5, 'rgba(148, 163, 184, 0.5)');
  borderGrad.addColorStop(1, '#38bdf8');
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = borderGrad;
  ctx.stroke();

  // Top goal pocket cutout & glow
  ctx.save();
  ctx.fillStyle = '#03050a';
  ctx.fillRect(GOAL_LEFT, RINK_TOP - GOAL_DEPTH * 0.55, GOAL_RIGHT - GOAL_LEFT, GOAL_DEPTH * 0.72);
  ctx.shadowColor = state.mode === 'practice' ? '#38bdf8' : '#f97316';
  ctx.shadowBlur = 16;
  ctx.fillStyle = state.mode === 'practice' ? '#38bdf8' : '#f97316';
  ctx.fillRect(GOAL_LEFT, RINK_TOP - 3, GOAL_RIGHT - GOAL_LEFT, 5);
  ctx.restore();

  if (state.mode === 'practice') {
    ctx.save();
    ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(125, 211, 252, 0.85)';
    ctx.fillText('TARGET ZONE', RINK_CENTER_X, RINK_TOP + 22);
    ctx.restore();
  }

  // Bottom goal pocket cutout & glow
  ctx.save();
  ctx.fillStyle = '#03050a';
  ctx.fillRect(GOAL_LEFT, RINK_BOTTOM - 2, GOAL_RIGHT - GOAL_LEFT, GOAL_DEPTH * 0.65);
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(GOAL_LEFT, RINK_BOTTOM - 2, GOAL_RIGHT - GOAL_LEFT, 5);
  ctx.restore();

  // Goal posts (metallic caps)
  const postCoords = [
    { x: GOAL_LEFT, y: RINK_TOP, c: state.mode === 'practice' ? '#38bdf8' : '#fb923c' },
    { x: GOAL_RIGHT, y: RINK_TOP, c: state.mode === 'practice' ? '#38bdf8' : '#fb923c' },
    { x: GOAL_LEFT, y: RINK_BOTTOM, c: '#38bdf8' },
    { x: GOAL_RIGHT, y: RINK_BOTTOM, c: '#38bdf8' },
  ];
  for (const post of postCoords) {
    ctx.beginPath();
    ctx.arc(post.x, post.y, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#e2e8f0';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = post.c;
    ctx.stroke();
  }

  // Puck motion trail at high speed
  const { puck } = state;
  if (puck.trail.length > 1) {
    for (let i = puck.trail.length - 1; i >= 0; i--) {
      const pt = puck.trail[i];
      const alpha = (1 - i / puck.trail.length) * 0.28;
      const radius = puck.r * (1 - i / (puck.trail.length * 1.45));
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
      ctx.fillStyle =
        puck.lastHitBy === 'p2'
          ? `rgba(249, 115, 22, ${alpha})`
          : `rgba(56, 189, 248, ${alpha})`;
      ctx.fill();
    }
  }

  // Puck
  ctx.save();
  ctx.beginPath();
  ctx.arc(puck.x, puck.y + 3, puck.r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fill();

  ctx.shadowColor = '#f8fafc';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(puck.x, puck.y, puck.r, 0, Math.PI * 2);
  const puckGrad = ctx.createRadialGradient(puck.x - 5, puck.y - 6, 2, puck.x, puck.y, puck.r);
  puckGrad.addColorStop(0, '#f8fafc');
  puckGrad.addColorStop(0.55, '#cbd5e1');
  puckGrad.addColorStop(1, '#334155');
  ctx.fillStyle = puckGrad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(puck.x, puck.y, puck.r * 0.48, 0, Math.PI * 2);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = puck.lastHitBy === 'p2' ? '#f97316' : '#0ea5e9';
  ctx.stroke();
  ctx.restore();

  // Paddles
  drawPaddle(ctx, state.p1, '#0ea5e9', '#7dd3fc', '#38bdf8');
  if (state.mode !== 'practice') {
    drawPaddle(ctx, state.p2, '#f97316', '#fdba74', '#fb923c');
  }

  // Particles
  for (const p of state.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * alpha + 1, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Floating callouts
  for (const c of state.callouts) {
    const alpha = Math.max(0, Math.min(1, c.life / (c.maxLife * 0.6)));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '900 22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = c.color;
    ctx.shadowColor = c.color;
    ctx.shadowBlur = 12;
    ctx.fillText(c.text, c.x, c.y);
    ctx.restore();
  }

  // Center table countdown / GOAL overlay
  if (state.phase === 'countdown') {
    const num = Math.max(1, Math.ceil(state.countdownTimer / 0.8));
    const label = state.countdownTimer < 0.35 ? 'GO!' : String(num);
    ctx.save();
    ctx.font = '900 78px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = state.countdownTimer < 0.35 ? '#38bdf8' : '#f8fafc';
    ctx.shadowColor = state.countdownTimer < 0.35 ? '#38bdf8' : '#0f172a';
    ctx.shadowBlur = 24;
    ctx.fillText(label, RINK_CENTER_X, RINK_CENTER_Y);
    ctx.restore();
  } else if (state.phase === 'goal' && state.lastScorer) {
    const color = state.lastScorer === 'p1' ? '#38bdf8' : '#fb923c';
    const text =
      state.mode === 'local'
        ? state.lastScorer === 'p1'
          ? 'P1 SCORES!'
          : 'P2 SCORES!'
        : state.lastScorer === 'p1'
          ? 'GOAL!'
          : 'AI SCORES!';
    ctx.save();
    ctx.font = '900 46px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 22;
    ctx.fillText(text, RINK_CENTER_X, RINK_CENTER_Y);
    ctx.restore();
  }

  ctx.restore();
}
