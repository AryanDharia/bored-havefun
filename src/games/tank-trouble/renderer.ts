import type { BulletState, MazeGrid, TankParticle, TankState } from './types';

export function renderTankArena(params: {
  ctx: CanvasRenderingContext2D;
  maze: MazeGrid;
  tanks: TankState[];
  bullets: BulletState[];
  particles: TankParticle[];
}): void {
  const { ctx, maze, tanks, bullets, particles } = params;

  ctx.save();

  // 1. Arena Floor with subtle tactical grid
  ctx.fillStyle = '#0d111c';
  ctx.fillRect(0, 0, maze.width, maze.height);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
  ctx.lineWidth = 1;
  for (let c = 1; c < maze.cols; c++) {
    const x = c * maze.cellSize;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, maze.height);
    ctx.stroke();
  }
  for (let r = 1; r < maze.rows; r++) {
    const y = r * maze.cellSize;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(maze.width, y);
    ctx.stroke();
  }

  // 2. Crisp Maze Walls
  for (const w of maze.walls) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(w.x, w.y, w.w, w.h);

    ctx.fillStyle = '#64748b';
    ctx.fillRect(w.x + 1, w.y + 1, Math.max(1, w.w - 2), Math.max(1, w.h - 2));
  }

  // 3. Ricochet Bullets
  for (const b of bullets) {
    ctx.save();
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = b.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // 4. Tanks
  for (const tank of tanks) {
    if (!tank.alive) continue;
    drawTank(ctx, tank);
  }

  // 5. Particles (ricochet sparks & explosions)
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawTank(ctx: CanvasRenderingContext2D, tank: TankState): void {
  ctx.save();
  ctx.translate(tank.x, tank.y);

  // Subtle shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.arc(2, 3, tank.radius + 1, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(tank.angle);

  // Treads
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-14, -14, 28, 6);
  ctx.fillRect(-14, 8, 28, 6);

  // Hull
  ctx.fillStyle = tank.hitFlash > 0 ? '#ffffff' : tank.color;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-12, -10, 24, 20, 4);
  ctx.fill();
  ctx.stroke();

  ctx.restore();

  // Rotating Turret & Barrel
  ctx.save();
  ctx.rotate(tank.turretAngle);

  ctx.fillStyle = tank.accentColor;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(2, -3, 18, 6, 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = tank.hitFlash > 0 ? '#ffffff' : tank.accentColor;
  ctx.beginPath();
  ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // HP Pips above tank
  const pipW = 7;
  const gap = 2;
  const totalW = tank.maxHp * pipW + (tank.maxHp - 1) * gap;
  for (let i = 0; i < tank.maxHp; i++) {
    const px = -totalW / 2 + i * (pipW + gap);
    const py = -tank.radius - 10;
    ctx.fillStyle = i < tank.hp ? tank.accentColor : 'rgba(15, 23, 42, 0.75)';
    ctx.fillRect(px, py, pipW, 4);
  }

  ctx.restore();
}
