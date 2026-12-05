import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  GROUND_Y,
  getBowPosition,
  stepCombatArrow,
  createCombatArrow,
} from './combatEngine';
import type {
  ArcherEntity,
  CombatArrow,
  CombatParticle,
  CombatPopup,
} from './types';

export function renderArchersCombatScene(params: {
  ctx: CanvasRenderingContext2D;
  timeSec: number;
  player: ArcherEntity;
  enemies: ArcherEntity[];
  arrows: CombatArrow[];
  particles: CombatParticle[];
  popups: CombatPopup[];
  showGuide: boolean;
}): void {
  const { ctx, timeSec, player, enemies, arrows, particles, popups, showGuide } = params;

  ctx.save();

  // 1. Atmospheric Sunset/Dusk Battle Sky
  const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  skyGrad.addColorStop(0, '#090d1a');
  skyGrad.addColorStop(0.55, '#1e1b4b');
  skyGrad.addColorStop(1, '#7c2d12');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, ARENA_WIDTH, GROUND_Y);

  // Moon / Sun glow
  const glow = ctx.createRadialGradient(740, 110, 12, 740, 110, 130);
  glow.addColorStop(0, 'rgba(253, 186, 116, 0.7)');
  glow.addColorStop(0.45, 'rgba(249, 115, 22, 0.2)');
  glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(740, 110, 130, 0, Math.PI * 2);
  ctx.fill();

  // Distant Mountain Silhouettes
  ctx.fillStyle = '#13162b';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.lineTo(0, 345);
  ctx.lineTo(170, 260);
  ctx.lineTo(360, 340);
  ctx.lineTo(540, 240);
  ctx.lineTo(730, 325);
  ctx.lineTo(960, 265);
  ctx.lineTo(960, GROUND_Y);
  ctx.closePath();
  ctx.fill();

  // Ground Battlefield
  const groundGrad = ctx.createLinearGradient(0, GROUND_Y, 0, ARENA_HEIGHT);
  groundGrad.addColorStop(0, '#1e293b');
  groundGrad.addColorStop(1, '#090b12');
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, GROUND_Y, ARENA_WIDTH, ARENA_HEIGHT - GROUND_Y);

  ctx.fillStyle = '#f97316';
  ctx.fillRect(0, GROUND_Y, ARENA_WIDTH, 3);

  // 2. Elevated Platforms under airborne enemies
  for (const enemy of enemies) {
    if (enemy.hp <= 0) continue;
    if (enemy.y < GROUND_Y - 5) {
      drawPlatform(ctx, enemy.x, enemy.y);
    }
  }

  // 3. Beginner Short Trajectory Preview when Player is Drawing
  if (showGuide && player.hp > 0) {
    const previewPower = player.isDrawing ? player.drawPower : 0.65;
    let sim = createCombatArrow(-1, player, player.aimAngle, previewPower, 0);
    for (let i = 0; i < 12; i++) {
      sim = stepCombatArrow(sim, 0.042);
      if (sim.y > GROUND_Y) break;
      ctx.fillStyle = `rgba(253, 224, 71, ${0.75 - i * 0.055})`;
      ctx.beginPath();
      ctx.arc(sim.x, sim.y, Math.max(1.8, 3.6 - i * 0.14), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 4. Draw Player & Enemies
  if (player.hp > 0) {
    drawArcher(ctx, player, timeSec);
  }
  for (const enemy of enemies) {
    if (enemy.hp > 0) {
      drawArcher(ctx, enemy, timeSec);
    }
  }

  // 5. Flying Arrows
  for (const arrow of arrows) {
    if (!arrow.active) continue;
    drawCombatArrow(ctx, arrow);
  }

  // 6. Particles
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 7. Floating Damage / Headshot Popups
  for (const pop of popups) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pop.alpha);
    ctx.font = '900 16px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.lineWidth = 4;
    ctx.strokeText(pop.text, pop.x, pop.y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }

  ctx.restore();
}

function drawPlatform(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  // Support pillar
  ctx.fillStyle = '#334155';
  ctx.fillRect(x - 6, y + 6, 12, GROUND_Y - y - 6);
  // Platform deck
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x - 30, y, 60, 10, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawArcher(ctx: CanvasRenderingContext2D, a: ArcherEntity, timeSec: number): void {
  ctx.save();

  const flash = a.hitFlash > 0;
  const bodyColor = flash ? '#ffffff' : a.color;
  const breathe = Math.sin(timeSec * 3 + a.id) * 1.2;

  // Legs
  ctx.strokeStyle = flash ? '#ffffff' : '#cbd5e1';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y - 22);
  ctx.lineTo(a.x - 8, a.y);
  ctx.moveTo(a.x, a.y - 22);
  ctx.lineTo(a.x + 8, a.y);
  ctx.stroke();

  // Torso / Tunic
  ctx.strokeStyle = bodyColor;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y - 48 + breathe);
  ctx.lineTo(a.x, a.y - 22);
  ctx.stroke();

  // Head
  ctx.fillStyle = flash ? '#ffffff' : '#f8fafc';
  ctx.strokeStyle = bodyColor;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(a.x, a.y - 59 + breathe, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Guardian helmet crest
  if (!a.isPlayer && a.archetype === 'guardian') {
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(a.x - 7, a.y - 71 + breathe, 14, 5);
  }

  // Bow & Aiming Arms
  const bowPos = getBowPosition(a);
  ctx.save();
  ctx.translate(bowPos.x, bowPos.y + breathe);
  ctx.rotate(a.aimAngle);

  const drawPull = a.isDrawing ? 8 + a.drawPower * 14 : 6;

  // Bow arm (extends toward bow grip) & Draw arm (pulls bowstring)
  ctx.strokeStyle = flash ? '#ffffff' : '#cbd5e1';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(13, 0);
  ctx.moveTo(0, 0);
  ctx.lineTo(4 - drawPull, 0);
  ctx.stroke();

  // Bow limbs
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(4, -22);
  ctx.quadraticCurveTo(15, 0, 4, 22);
  ctx.stroke();

  // Bowstring
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(4, -22);
  ctx.lineTo(4 - drawPull, 0);
  ctx.lineTo(4, 22);
  ctx.stroke();

  // Nocked Arrow when drawing
  if (a.isDrawing) {
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(4 - drawPull, 0);
    ctx.lineTo(24 - drawPull, 0);
    ctx.stroke();
  }

  ctx.restore();

  // Health Bar above Archer
  const barW = 40;
  const barH = 5;
  const bx = a.x - barW / 2;
  const by = a.y - 82;
  const hpFrac = Math.max(0, Math.min(1, a.hp / a.maxHp));

  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
  ctx.fillStyle = a.isPlayer ? '#22c55e' : '#ef4444';
  ctx.fillRect(bx, by, barW * hpFrac, barH);

  ctx.restore();
}

function drawCombatArrow(ctx: CanvasRenderingContext2D, arrow: CombatArrow): void {
  ctx.save();
  ctx.translate(arrow.x, arrow.y);
  ctx.rotate(arrow.angle);

  // Subtle motion trail
  const grad = ctx.createLinearGradient(-44, 0, -10, 0);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(1, arrow.owner === 'player' ? 'rgba(251, 191, 36, 0.5)' : 'rgba(248, 113, 113, 0.5)');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-44, 0);
  ctx.lineTo(-10, 0);
  ctx.stroke();

  // Shaft
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.lineTo(-2, 0);
  ctx.stroke();

  // Tip
  ctx.fillStyle = arrow.owner === 'player' ? '#fbbf24' : '#f87171';
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.lineTo(-6, -3);
  ctx.lineTo(-6, 3);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}
