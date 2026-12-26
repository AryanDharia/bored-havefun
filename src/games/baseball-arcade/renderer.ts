import type { BaseballGameState } from './types';

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

const CONFETTI: ConfettiParticle[] = [];

export function spawnHomeRunBurst(W: number, H: number): void {
  const colors = ['#facc15', '#ef4444', '#38bdf8', '#22c55e', '#f8fafc', '#fb923c'];
  for (let i = 0; i < 42; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 70 + Math.random() * 190;
    CONFETTI.push({
      x: W * (0.28 + Math.random() * 0.44),
      y: H * (0.24 + Math.random() * 0.2),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 90,
      size: 4 + Math.random() * 4,
      color: colors[i % colors.length],
      life: 0,
      maxLife: 1.4 + Math.random() * 0.6,
    });
  }
}

export function renderBaseballFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  state: BaseballGameState,
  timeSec: number,
  dt: number,
): void {
  ctx.clearRect(0, 0, W, H);
  ctx.save();

  // Subtle camera impact shake on powerful contact
  if (state.cameraShake > 0.01) {
    const amp = state.cameraShake * 7;
    ctx.translate((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp);
  }

  const horizY = H * 0.36;
  const cx = W * 0.5;
  const plateY = H * 0.805;
  const moundY = H * 0.495;
  const wallTopY = H * 0.315;
  const wallBotY = H * 0.385;

  // 1. Sky gradient (warm afternoon ballpark)
  const sky = ctx.createLinearGradient(0, 0, 0, horizY);
  sky.addColorStop(0, '#1d4ed8');
  sky.addColorStop(0.55, '#60a5fa');
  sky.addColorStop(1, '#dbeafe');
  ctx.fillStyle = sky;
  ctx.fillRect(-16, -16, W + 32, horizY + 24);

  // Moving clouds
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 4; i++) {
    const cloudX = ((i * W * 0.32 + timeSec * (10 + i * 2)) % (W + 160)) - 80;
    const cloudY = H * (0.08 + (i % 2) * 0.055);
    drawCloud(ctx, cloudX, cloudY, 0.75 + (i % 3) * 0.14);
  }

  // Stadium floodlight towers
  drawFloodlightTower(ctx, W * 0.12, horizY - 8, H * 0.23);
  drawFloodlightTower(ctx, W * 0.88, horizY - 8, H * 0.23);

  // Stadium seating & bouncing crowd silhouettes
  drawStadiumDeck(ctx, W, H, wallTopY, state.crowdExcitement, timeSec);

  // Centerfield electronic scoreboard
  drawScoreboard(ctx, cx, wallTopY - H * 0.11, Math.min(180, W * 0.28), H * 0.105, state);

  // 2. Outfield wall with yellow home-run cap & distance signs
  ctx.fillStyle = '#0f4c35';
  ctx.fillRect(-16, wallTopY, W + 32, wallBotY - wallTopY);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(-16, wallTopY, W + 32, 4);
  ctx.fillStyle = '#fef08a';
  ctx.font = `bold ${Math.max(10, Math.round(W * 0.016))}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText('330', W * 0.13, wallTopY + (wallBotY - wallTopY) * 0.58);
  ctx.fillText('400 FT', cx, wallTopY + (wallBotY - wallTopY) * 0.58);
  ctx.fillText('330', W * 0.87, wallTopY + (wallBotY - wallTopY) * 0.58);

  // 3. Outfield grass & mowed stripes
  const fieldGrad = ctx.createLinearGradient(0, wallBotY, 0, H);
  fieldGrad.addColorStop(0, '#16a34a');
  fieldGrad.addColorStop(0.55, '#15803d');
  fieldGrad.addColorStop(1, '#14532d');
  ctx.fillStyle = fieldGrad;
  ctx.fillRect(-16, wallBotY, W + 32, H - wallBotY + 20);

  // Warning track dirt band below wall
  ctx.fillStyle = '#9a5b32';
  ctx.fillRect(-16, wallBotY, W + 32, H * 0.025);

  // Perspective mowed grass stripes
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = -5; i <= 5; i += 2) {
    ctx.beginPath();
    ctx.moveTo(cx + i * W * 0.07, wallBotY);
    ctx.lineTo(cx + (i + 1) * W * 0.07, wallBotY);
    ctx.lineTo(cx + (i + 1) * W * 0.19, H + 10);
    ctx.lineTo(cx + i * W * 0.19, H + 10);
    ctx.closePath();
    ctx.fill();
  }

  // 4. Infield dirt diamond
  const base1X = cx + W * 0.34;
  const base3X = cx - W * 0.34;
  const baseY = H * 0.59;
  ctx.fillStyle = '#b97745';
  ctx.beginPath();
  ctx.moveTo(cx, plateY + H * 0.12);
  ctx.lineTo(W + 30, baseY + H * 0.04);
  ctx.lineTo(cx, H * 0.435);
  ctx.lineTo(-30, baseY + H * 0.04);
  ctx.closePath();
  ctx.fill();

  // Inner grass circle behind mound
  ctx.fillStyle = '#15803d';
  ctx.beginPath();
  ctx.ellipse(cx, H * 0.525, W * 0.25, H * 0.075, 0, 0, Math.PI * 2);
  ctx.fill();

  // Foul lines (chalk)
  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, plateY);
  ctx.lineTo(W * 0.02, wallBotY);
  ctx.moveTo(cx, plateY);
  ctx.lineTo(W * 0.98, wallBotY);
  ctx.stroke();

  // Bases (1B, 2B, 3B)
  drawBase(ctx, base1X, baseY, 13);
  drawBase(ctx, base3X, baseY, 13);
  drawBase(ctx, cx, H * 0.455, 9);

  // Pitcher's mound & rubber
  ctx.fillStyle = '#a16236';
  ctx.beginPath();
  ctx.ellipse(cx, moundY + 4, W * 0.085, H * 0.025, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(cx - 14, moundY - 1, 28, 4);

  // Home plate & batter's boxes
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(cx - W * 0.14, plateY - H * 0.055, W * 0.09, H * 0.13);
  ctx.strokeRect(cx + W * 0.05, plateY - H * 0.055, W * 0.09, H * 0.13);

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(cx - 18, plateY - 6);
  ctx.lineTo(cx + 18, plateY - 6);
  ctx.lineTo(cx + 22, plateY + 4);
  ctx.lineTo(cx, plateY + 15);
  ctx.lineTo(cx - 22, plateY + 4);
  ctx.closePath();
  ctx.fill();

  // 5. Animated Human Pitcher on mound
  drawPitcher(ctx, cx, moundY + 1, Math.max(0.7, W / 720), state);

  // 6. Subtle timing target zone at home plate during pitch
  if (state.phase === 'pitching') {
    const closeness = Math.max(0, 1 - Math.abs(1.0 - state.ballZ) * 2.5);
    const ringRadius = 24 + (1 - Math.min(1, state.ballZ)) * 18;
    ctx.save();
    ctx.strokeStyle =
      Math.abs(1 - state.ballZ) <= 0.09
        ? `rgba(250, 204, 21, ${0.45 + closeness * 0.5})`
        : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx, plateY - H * 0.06, ringRadius, ringRadius * 0.52, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 7. Incoming pitch OR outgoing hit flight ball
  if (state.phase === 'pitching' || state.phase === 'windup') {
    const z = state.phase === 'windup' ? 0 : state.ballZ;
    const persp = 0.25 + z * 0.95;
    const ballScreenX = cx + state.ballX * W * 0.22 * z;
    const ballScreenY =
      (moundY - H * 0.055) * (1 - z) +
      (plateY - H * 0.065) * z +
      state.ballY * H * 0.14;
    const ballRadius = Math.max(3.5, 11.5 * persp);

    // Ground shadow
    const shadowY = moundY * (1 - z) + plateY * z;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(ballScreenX, shadowY, ballRadius * 0.9, ballRadius * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();

    drawBaseball(ctx, ballScreenX, ballScreenY, ballRadius, timeSec * 16);
  } else if (state.flight && state.flight.active) {
    const fl = state.flight;
    const t = Math.max(0, Math.min(1, fl.t));
    const endX = cx + fl.targetX * W * 0.42;
    const endY = plateY + (wallTopY - plateY) * Math.min(1.06, fl.depthNorm);
    const groundX = cx + (endX - cx) * t;
    const groundY = plateY - H * 0.06 + (endY - (plateY - H * 0.06)) * t;
    const arcLift = Math.sin(t * Math.PI) * H * fl.apexHeight;
    const ballY = groundY - arcLift;
    const ballR = Math.max(2.6, 11 * (1 - t * 0.72));

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.beginPath();
    ctx.ellipse(groundX, groundY, ballR * 1.1, ballR * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glowing trail on home runs & big hits
    if (fl.outcome === 'homerun' || fl.outcome === 'triple') {
      ctx.save();
      ctx.strokeStyle = fl.outcome === 'homerun' ? 'rgba(250,204,21,0.55)' : 'rgba(56,189,248,0.45)';
      ctx.lineWidth = Math.max(2, ballR * 0.75);
      ctx.beginPath();
      ctx.moveTo(cx, plateY - H * 0.06);
      ctx.quadraticCurveTo(
        cx + (groundX - cx) * 0.5,
        groundY - arcLift * 1.25,
        groundX,
        ballY,
      );
      ctx.stroke();
      ctx.restore();
    }

    drawBaseball(ctx, groundX, ballY, ballR, timeSec * 22);
  }

  // 8. Human Boy Batter (foreground, left-handed/right-handed behind-the-batter stance)
  const batterScale = Math.max(0.82, Math.min(1.38, Math.min(W / 620, H / 470)));
  drawHumanBoyBatter(ctx, cx - W * 0.14, plateY + H * 0.065, batterScale, state, timeSec);

  // 9. Confetti / Fireworks particles on Home Run
  for (let i = CONFETTI.length - 1; i >= 0; i--) {
    const p = CONFETTI[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      CONFETTI.splice(i, 1);
      continue;
    }
    p.vy += 190 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    ctx.save();
    ctx.globalAlpha = 1 - p.life / p.maxLife;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    ctx.restore();
  }

  ctx.restore();
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.arc(20, -6, 22, 0, Math.PI * 2);
  ctx.arc(42, 0, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFloodlightTower(ctx: CanvasRenderingContext2D, x: number, baseY: number, h: number): void {
  ctx.fillStyle = '#334155';
  ctx.fillRect(x - 4, baseY - h, 8, h);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x - 24, baseY - h - 18, 48, 22);
  ctx.fillStyle = '#fef9c3';
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      ctx.fillRect(x - 19 + c * 11, baseY - h - 14 + r * 9, 7, 5);
    }
  }
}

function drawStadiumDeck(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  wallTopY: number,
  excitement: number,
  timeSec: number,
): void {
  const deckH = H * 0.11;
  const deckY = wallTopY - deckH;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-16, deckY, W + 32, deckH + 2);

  // Crowd silhouettes (gentle bounce on excitement/HR)
  const palette = ['#ef4444', '#38bdf8', '#facc15', '#e2e8f0', '#fb923c', '#a78bfa'];
  const count = Math.floor(W / 14);
  for (let row = 0; row < 3; row++) {
    const ry = deckY + deckH * (0.28 + row * 0.25);
    for (let i = 0; i < count; i++) {
      const bx = i * 14 + (row % 2) * 7;
      const bounce =
        excitement > 0.05
          ? Math.abs(Math.sin(timeSec * 12 + i * 0.9 + row)) * 6 * excitement
          : 0;
      ctx.fillStyle = palette[(i + row * 2) % palette.length];
      ctx.beginPath();
      ctx.arc(bx, ry - bounce, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(bx - 4, ry + 3 - bounce, 8, 9);
    }
  }
}

function drawScoreboard(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  w: number,
  h: number,
  state: BaseballGameState,
): void {
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 3;
  ctx.fillRect(cx - w / 2, y, w, h);
  ctx.strokeRect(cx - w / 2, y, w, h);

  ctx.fillStyle = '#facc15';
  ctx.font = `bold ${Math.max(10, Math.round(h * 0.26))}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText('BORED HAVE FUN FIELD', cx, y + h * 0.34, w - 12);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = `bold ${Math.max(10, Math.round(h * 0.24))}px monospace`;
  ctx.fillText(`SCORE ${state.score}   HR ${state.homeRuns}`, cx, y + h * 0.72);
}

function drawBase(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.fillRect(-size / 2, -size / 2, size, size);
  ctx.strokeRect(-size / 2, -size / 2, size, size);
  ctx.restore();
}

function drawBaseball(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  spin: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = Math.max(1, r * 0.14);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Spinning red seams
  ctx.rotate(spin);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = Math.max(1, r * 0.18);
  ctx.beginPath();
  ctx.arc(-r * 0.55, 0, r * 0.7, -0.7, 0.7);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(r * 0.55, 0, r * 0.7, Math.PI - 0.7, Math.PI + 0.7);
  ctx.stroke();
  ctx.restore();
}

function drawPitcher(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  state: BaseballGameState,
): void {
  const isWindup = state.phase === 'windup';
  const kick = isWindup ? Math.sin(state.pitcherProgress * Math.PI) * 10 : 0;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(-8, -24, 6, 22);
  ctx.fillRect(2, -24 - kick * 0.7, 6, 22 - kick * 0.3);
  // Shoes
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-10, -4, 9, 5);
  ctx.fillRect(1, -4 - kick * 0.7, 9, 5);

  // Torso (blue jersey)
  ctx.fillStyle = '#1d4ed8';
  ctx.beginPath();
  ctx.roundRect(-11, -50, 22, 28, 6);
  ctx.fill();

  // Throwing arm
  ctx.strokeStyle = '#1d4ed8';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(9, -44);
  if (isWindup) {
    ctx.lineTo(18, -56 - kick * 0.6);
  } else {
    ctx.lineTo(16, -34);
  }
  ctx.stroke();

  // Head & cap
  ctx.fillStyle = '#f1c27d';
  ctx.beginPath();
  ctx.arc(0, -59, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e3a8a';
  ctx.beginPath();
  ctx.arc(0, -61, 9.5, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(-10, -62, 20, 3);

  ctx.restore();
}

/**
 * Charming original cartoon HUMAN BOY batter (behind-the-batter back/side view).
 * Consistent proportions across idle, ready, load, swing, contact, follow, miss, and celebrate.
 */
function drawHumanBoyBatter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  state: BaseballGameState,
  timeSec: number,
): void {
  const bState = state.batterState;
  const p = state.batterAnimProgress;

  // Bat angle in radians (relative to shoulder pivot), torso rotation, front-foot stride, and arm reach
  let batAngle = -1.95; // upright resting over back shoulder
  let torsoTwist = 0;
  let headTilt = 0;
  let bounceY = 0;
  let frontStrideX = 0;
  let swingArcAlpha = 0;

  if (bState === 'idle') {
    bounceY = Math.sin(timeSec * 3.5) * 2.2;
  } else if (bState === 'ready') {
    batAngle = -1.72;
    bounceY = Math.sin(timeSec * 6) * 2;
  } else if (bState === 'load') {
    // Coiled backswing preparation
    batAngle = -2.38;
    torsoTwist = -0.22;
    frontStrideX = -3;
  } else if (bState === 'swing' || bState === 'contact') {
    // Smooth eased whip from backswing (-2.38) through hitting zone (+0.15) to follow-through (+1.32)
    const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    batAngle = -2.38 + eased * 3.7;
    torsoTwist = -0.22 + eased * 0.56;
    frontStrideX = -3 + Math.min(1, p * 2.1) * 11;
    swingArcAlpha = p > 0.12 && p < 0.92 ? Math.sin(((p - 0.12) / 0.8) * Math.PI) * 0.65 : 0;
  } else if (bState === 'follow') {
    batAngle = 1.32;
    torsoTwist = 0.34;
    frontStrideX = 8;
  } else if (bState === 'miss') {
    batAngle = 1.42;
    torsoTwist = 0.24;
    headTilt = 0.18;
    frontStrideX = 7;
  } else if (bState === 'celebrate') {
    batAngle = -1.35 + Math.sin(timeSec * 12) * 0.25;
    bounceY = Math.abs(Math.sin(timeSec * 10)) * -10;
  }

  ctx.save();
  ctx.translate(x, y + bounceY);
  ctx.scale(scale, scale);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(2 + frontStrideX * 0.4, 4, 40, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs & white baseball trousers (front leg strides toward pitcher during swing)
  ctx.fillStyle = '#e5e7eb';
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 2.5;
  // Back (left) leg
  ctx.beginPath();
  ctx.roundRect(-24, -56, 20, 52, 8);
  ctx.fill();
  ctx.stroke();
  // Front (right) leg with stride
  ctx.beginPath();
  ctx.roundRect(4 + frontStrideX, -56, 20, 52, 8);
  ctx.fill();
  ctx.stroke();

  // Navy socks stripe
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(-23, -18, 18, 10);
  ctx.fillRect(5 + frontStrideX, -18, 18, 10);

  // Cleats / shoes
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.roundRect(-27, -10, 27, 13, 6);
  ctx.roundRect(2 + frontStrideX, -10, 28, 13, 6);
  ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(-22, -4, 16, 3);
  ctx.fillRect(7 + frontStrideX, -4, 16, 3);

  // Belt
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(-25, -58, 50, 8);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(-5, -58, 10, 8);

  // Upper body group (with subtle swing twist)
  ctx.save();
  ctx.translate(0, -58);
  ctx.rotate(torsoTwist);

  // Cream/Red baseball jersey (back view)
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-28, -56, 56, 58, 14);
  ctx.fill();
  ctx.stroke();

  // Red raglan shoulders
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.roundRect(-28, -56, 56, 16, [14, 14, 4, 4]);
  ctx.fill();
  ctx.stroke();

  // Player jersey number #7
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '900 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('7', 0, -16);

  // Swing Motion-Blur Swoosh Trail + Both Arms + Wooden Bat
  const gripDist = 26;
  const handWorldX = 16 + Math.cos(batAngle) * gripDist;
  const handWorldY = -42 + Math.sin(batAngle) * gripDist;

  if (swingArcAlpha > 0.02) {
    ctx.save();
    ctx.translate(16, -42);
    ctx.strokeStyle = `rgba(250, 204, 21, ${swingArcAlpha})`;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 88, Math.max(-2.38, batAngle - 1.05), batAngle);
    ctx.stroke();
    ctx.restore();
  }

  // Lead (left) arm reaching from left shoulder (-20, -42) to bat grip
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-20, -42);
  ctx.lineTo(handWorldX - 2, handWorldY + 1);
  ctx.stroke();

  // Back (right) arm reaching from right shoulder (18, -42) to bat grip
  ctx.beginPath();
  ctx.moveTo(18, -42);
  ctx.lineTo(handWorldX, handWorldY);
  ctx.stroke();

  // Hands + Wooden Baseball Bat pivoted at hand grip
  ctx.save();
  ctx.translate(handWorldX, handWorldY);
  ctx.rotate(batAngle);

  // Wooden ash bat
  const batGrad = ctx.createLinearGradient(0, -6, 94, 6);
  batGrad.addColorStop(0, '#92400e');
  batGrad.addColorStop(0.35, '#d97706');
  batGrad.addColorStop(1, '#f59e0b');
  ctx.fillStyle = batGrad;
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-6, -3.5);
  ctx.lineTo(82, -7.5);
  ctx.quadraticCurveTo(90, 0, 82, 7.5);
  ctx.lineTo(-6, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Knob & grip tape
  ctx.fillStyle = '#111827';
  ctx.fillRect(-8, -4, 18, 8);

  // Two batting-gloved hands gripping handle
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-1, 0, 6.5, 0, Math.PI * 2);
  ctx.arc(8, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();

  // Bat-ball contact flash burst over plate
  if (state.contactFlash > 0.02) {
    ctx.save();
    ctx.translate(handWorldX + Math.cos(batAngle) * 68, handWorldY + Math.sin(batAngle) * 68);
    ctx.globalAlpha = state.contactFlash;
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 12 + (1 - state.contactFlash) * 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Head (human boy neck, brown hair, ears, navy batting helmet)
  ctx.save();
  ctx.translate(0, -68);
  ctx.rotate(headTilt);

  // Neck
  ctx.fillStyle = '#f1c27d';
  ctx.fillRect(-8, 2, 16, 12);

  // Ears
  ctx.fillStyle = '#f1c27d';
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-19, -8, 5, 0, Math.PI * 2);
  ctx.arc(19, -8, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head shape
  ctx.fillStyle = '#f1c27d';
  ctx.beginPath();
  ctx.arc(0, -10, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Brown hair peeking out back of helmet
  ctx.fillStyle = '#5c3a21';
  ctx.beginPath();
  ctx.roundRect(-16, -6, 32, 11, 5);
  ctx.fill();

  // Navy batting helmet
  ctx.fillStyle = '#1e3a8a';
  ctx.beginPath();
  ctx.arc(0, -14, 21, Math.PI * 0.92, Math.PI * 0.08);
  ctx.lineTo(22, -4);
  ctx.lineTo(-22, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Helmet stripe & highlight
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(-3, -34, 6, 20);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.ellipse(-9, -22, 6, 3.5, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
  ctx.restore();
}
