import type { AiRacerState } from './aiRacers';
import { getCachedRedBullSprites, getTeamSpriteSet, type NormalizedSprite } from './assetLoader';
import { getThermalLevel, THERMAL_COLORS } from './physics';
import {
  DS,
  HALF_WIDTH,
  N,
  PHYSICS_CONSTANTS,
  SCENERY,
  TRACK,
  TRACK_LEN,
  angleAt,
  heightAt,
  inOpenRange,
  inRange,
  leftWallDist,
  rightWallDist,
} from './trackData';
import type { CarState, GameOptions, GhostSample, SelectedEntry } from './types';

const NEAR = 0.7;
const MAX_DRAW_HIGH = 230;
const MAX_DRAW_LOW = 145;

const COLORS = {
  skyTop: '#2c63b8',
  skyMid: '#6ba9e8',
  skyHorizon: '#cbe4f7',
  hillNear: '#274737',
  cityFar: '#46586e',
  cityNear: '#354558',
  grass: ['#2f6f31', '#28602a'] as const,
  runoff: ['#147564', '#116657'] as const,
  asphalt: ['#333740', '#2b2f38'] as const,
  pitAsphalt: ['#272b32', '#22262c'] as const,
  groove: 'rgba(16, 18, 22, 0.36)',
  edge: '#f1f5f9',
  lake: '#1a5a7a',
};

interface TrackProp {
  seg: number;
  side: number; // +1 left, -1 right
  d: number;
  kind: 'gantry' | 'brake150' | 'brake100' | 'brake50' | 'tree' | 'bush' | 'marshal' | 'billboard';
  variant: number;
  label?: string;
}

const PROPS_BY_SEG: TrackProp[][] = Array.from({ length: N }, () => []);

(function buildTrackProps() {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  PROPS_BY_SEG[0].push({ seg: 0, side: 0, d: 0, kind: 'gantry', variant: 0 });

  // Braking distance boards 150 / 100 / 50m before braking zones
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    if (TRACK.linhaModo[i] !== 2 && TRACK.linhaModo[j] === 2) {
      let k = j;
      let len = 0;
      while (TRACK.linhaModo[k % N] === 2 && len < 200) {
        k++;
        len++;
      }
      if (len < 6) continue;
      let curv = 0;
      for (let m = k; m < k + 20; m++) curv += TRACK.curva[m % N];
      const side = curv > 0 ? -1 : 1;
      for (const [dist, kind] of [
        [150, 'brake150'],
        [100, 'brake100'],
        [50, 'brake50'],
      ] as const) {
        const seg = (j - Math.round(dist / DS) + N * 4) % N;
        const s = seg * DS;
        const d =
          side < 0
            ? -(rightWallDist(s) - 1.0)
            : leftWallDist(s) - 1.0;
        PROPS_BY_SEG[seg].push({ seg, side, d, kind, variant: 0 });
      }
    }
  }

  // Marshal posts
  for (let s = 140; s < TRACK_LEN - 60; s += 200) {
    const seg = Math.floor(s / DS) % N;
    const side = inOpenRange(SCENERY.pitStraight, s) ? -1 : 1;
    const d = side < 0 ? -(rightWallDist(s) + 0.8) : leftWallDist(s) + 0.8;
    PROPS_BY_SEG[seg].push({ seg, side, d, kind: 'marshal', variant: 0 });
  }

  // Trees outside the barriers
  for (let i = 0; i < N; i += 3) {
    const s = i * DS;
    if (s >= 470 && s <= 1300) {
      const dist = HALF_WIDTH + 24 + rnd() * 14;
      PROPS_BY_SEG[i].push({ seg: i, side: 1, d: dist, kind: 'tree', variant: Math.floor(rnd() * 4) });
      if (rnd() < 0.5) {
        PROPS_BY_SEG[i].push({
          seg: i,
          side: 1,
          d: HALF_WIDTH + 38 + rnd() * 18,
          kind: 'tree',
          variant: Math.floor(rnd() * 4),
        });
      }
    } else if (s >= 1660 && s <= 3900 && i % 6 === 0 && rnd() < 0.55) {
      const side = rnd() < 0.5 ? 1 : -1;
      const dist = HALF_WIDTH + 26 + rnd() * 20;
      PROPS_BY_SEG[i].push({ seg: i, side, d: side * dist, kind: 'tree', variant: Math.floor(rnd() * 4) });
    }
  }

  // Original Bored Have Fun trackside billboards outside barriers
  const labels = ['BORED HAVE FUN', 'APEX GP', 'INTERLAGOS', 'TIME TRIAL', 'CLEAN LAP', 'SECTOR BEST'];
  let bIdx = 0;
  for (let s = 480; s < 3900; s += 110) {
    if (s >= 1330 && s <= 1980) continue;
    const seg = Math.floor(s / DS) % N;
    const side = bIdx % 2 === 0 ? 1 : -1;
    const d = side < 0 ? -(rightWallDist(s) + 2.0) : leftWallDist(s) + 2.0;
    PROPS_BY_SEG[seg].push({
      seg,
      side,
      d,
      kind: 'billboard',
      variant: bIdx % 4,
      label: labels[bIdx % labels.length],
    });
    bIdx++;
  }

  // Bushes
  for (let s = 480; s < 3950; s += 35) {
    if (rnd() > 0.7) continue;
    const seg = Math.floor(s / DS) % N;
    const side = rnd() < 0.5 ? 1 : -1;
    const d = side < 0 ? -(rightWallDist(s) + 3 + rnd() * 8) : leftWallDist(s) + 3 + rnd() * 8;
    PROPS_BY_SEG[seg].push({ seg, side, d, kind: 'bush', variant: Math.floor(rnd() * 3) });
  }
})();

interface SmokeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

const SMOKE_POOL: SmokeParticle[] = [];

// Preallocated projection buffers
const BUF_SIZE = 390;
const XR = new Float32Array(BUF_SIZE);
const XC = new Float32Array(BUF_SIZE);
const YC = new Float32Array(BUF_SIZE);
const ZZ = new Float32Array(BUF_SIZE);
const SX = new Float32Array(BUF_SIZE);
const SY = new Float32Array(BUF_SIZE);
const SC = new Float32Array(BUF_SIZE);
const OK = new Uint8Array(BUF_SIZE);

export function renderFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  car: CarState,
  options: GameOptions,
  entry: SelectedEntry,
  ghostSample: GhostSample | null,
  dt: number,
  aiRacers?: AiRacerState[],
  gantryRedLights = 0,
): void {
  ctx.clearRect(0, 0, W, H);
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = false;

  const isHigh = options.graphics === 'high';
  const NMAX = isHigh ? MAX_DRAW_HIGH : MAX_DRAW_LOW;
  const detailLimit = isHigh ? 120 : 70;

  const focal = W * (W > H ? 0.72 : 1.05) * (1 - 0.06 * Math.min(1, Math.max(0, car.v) / 90));
  const horiz = Math.round(H * (W > H ? 0.44 : 0.43));
  const recuo = 6.2;
  const camAlt = Math.max(1.5, Math.min(2.8, ((0.84 * H - horiz) * recuo) / focal));
  const sCam = (car.s - recuo + TRACK_LEN) % TRACK_LEN;

  const i0 = Math.floor(sCam / DS);
  const frac = sCam / DS - i0;

  // Integrate continuous Frenet road centerline starting at exact camera sub-segment
  const kCam = TRACK.curva[i0 % N];
  {
    let x = (kCam * (frac * DS) ** 2) / 2;
    let ang = -kCam * frac * DS;
    for (let n = 0; n <= NMAX + 2; n++) {
      XR[n] = x;
      const kk = TRACK.curva[(i0 + n) % N];
      x += Math.sin(ang + (kk * DS) / 2) * DS;
      ang += kk * DS;
    }
  }

  const fC = recuo / DS + frac;
  const nC = Math.floor(fC);
  const xCar = XR[nC] + (XR[nC + 1] - XR[nC]) * (fC - nC);
  const aim = xCar / recuo;
  const look = car.lookAhead || 0;
  const heading = angleAt(sCam) + car.psi * 0.9 + Math.atan(aim) + look;

  const roll = car.roll || 0;
  if (roll) {
    ctx.save();
    ctx.translate(W / 2, H * 0.84);
    ctx.rotate(-roll);
    ctx.scale(1.08, 1.08);
    ctx.translate(-W / 2, -H * 0.84);
  }

  drawSkyAndHorizon(ctx, W, horiz, heading);

  const camHeight =
    heightAt(sCam) + camAlt + (car.rumble > 0 ? (Math.random() - 0.5) * 0.1 : 0);
  const camSlope = (heightAt(sCam + 12) - heightAt(sCam - 4)) / 16;
  const camX = car.d - Math.sin(car.psi) * recuo;
  const psiTotal = Math.tan(car.psi * 0.9) + aim + look;

  for (let n = 0; n <= NMAX + 1; n++) {
    const k = (i0 + n) % N;
    const z = (n - frac) * DS;
    const x = XR[n];
    if (z > NEAR) {
      const sc = focal / z;
      const X = x - camX - z * psiTotal;
      const Y = TRACK.altura[k] - camHeight;
      XC[n] = x - camX;
      YC[n] = Y;
      ZZ[n] = z;
      SX[n] = W / 2 - X * sc;
      SY[n] = horiz - (Y / z - camSlope) * focal;
      SC[n] = sc;
      OK[n] = 1;
    } else {
      OK[n] = 0;
    }
  }

  // Base grass fill below horizon
  ctx.fillStyle = COLORS.grass[1];
  ctx.fillRect(-30, horiz, W + 60, H - horiz + 30);

  const xo = (n: number, offset: number) => SX[n] - offset * SC[n];
  const yR = Math.round;

  const trap = (
    nA: number,
    nB: number,
    o1n: number,
    o2n: number,
    o1f: number,
    o2f: number,
    color: string,
    yb: number,
  ) => {
    const y1 = SY[nA];
    const y2 = SY[nB];
    const ya = yR(y2);
    const yc = yR(yb);
    if (yc <= ya) return;
    const t = y1 === y2 ? 1 : (yc + 1 - y2) / (y1 - y2);
    const x1f = xo(nB, o1f);
    const x2f = xo(nB, o2f);
    const xa = x1f + (xo(nA, o1n) - x1f) * t;
    const xb = x2f + (xo(nA, o2n) - x2f) * t;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1f, ya);
    ctx.lineTo(x2f, ya);
    ctx.lineTo(xb, yc + 1);
    ctx.lineTo(xa, yc + 1);
    ctx.closePath();
    ctx.fill();
  };

  // Track ground pass front-to-back with hill clipping
  const maxY = new Float32Array(NMAX + 2);
  let currentMaxY = H + 2;
  let first = true;
  const visibleEndBySeg: number[] = [];

  for (let n = 0; n < NMAX; n++) {
    maxY[n] = currentMaxY;
    if (!OK[n] || !OK[n + 1]) continue;
    const y1 = SY[n];
    const y2 = SY[n + 1];
    const yb = first ? Math.max(y1, H + 1) : Math.min(y1, currentMaxY);
    first = false;
    const yT = yR(y2);
    const hF = yR(yb) - yT;
    if (hF < 1) {
      currentMaxY = Math.min(currentMaxY, y2);
      continue;
    }

    visibleEndBySeg.push(n);
    const k = (i0 + n) % N;
    const kF = (i0 + n + 1) % N;
    const s = k * DS;
    const band = (k >> 1) & 1;

    ctx.fillStyle = COLORS.grass[band];
    ctx.fillRect(-30, yT, W + 60, hF + 1);

    // Distant lake on Descida do Lago
    if (inRange(SCENERY.lake, s)) {
      trap(
        n,
        n + 1,
        -(HALF_WIDTH + SCENERY.lake.fromM),
        -(HALF_WIDTH + SCENERY.lake.toM),
        -(HALF_WIDTH + SCENERY.lake.fromM),
        -(HALF_WIDTH + SCENERY.lake.toM),
        COLORS.lake,
        yb,
      );
    }

    // Painted teal runoff strip
    const runW = HALF_WIDTH + PHYSICS_CONSTANTS.curbWidth + PHYSICS_CONSTANTS.runoffPainted;
    trap(n, n + 1, -runW, runW, -runW, runW, COLORS.runoff[band], yb);

    // Pit lane asphalt
    if (inOpenRange(SCENERY.pitLane, s)) {
      trap(
        n,
        n + 1,
        HALF_WIDTH + SCENERY.pitLane.fromM,
        HALF_WIDTH + SCENERY.pitLane.toM,
        HALF_WIDTH + SCENERY.pitLane.fromM,
        HALF_WIDTH + SCENERY.pitLane.toM,
        COLORS.pitAsphalt[band],
        yb,
      );
    }

    // Interlagos curbs
    const cw = PHYSICS_CONSTANTS.curbWidth;
    if (TRACK.zebraE[k]) {
      const cColor = k % 3 === 0 ? '#ffd21f' : k % 3 === 1 ? '#1eb854' : '#f4f4f4';
      trap(n, n + 1, HALF_WIDTH, HALF_WIDTH + cw, HALF_WIDTH, HALF_WIDTH + cw, cColor, yb);
    }
    if (TRACK.zebraD[k]) {
      const cColor = k % 3 === 0 ? '#ffd21f' : k % 3 === 1 ? '#1eb854' : '#f4f4f4';
      trap(n, n + 1, -HALF_WIDTH - cw, -HALF_WIDTH, -HALF_WIDTH - cw, -HALF_WIDTH, cColor, yb);
    }

    // Main asphalt
    trap(n, n + 1, -HALF_WIDTH, HALF_WIDTH, -HALF_WIDTH, HALF_WIDTH, COLORS.asphalt[band], yb);

    if (n <= detailLimit) {
      // Subtle center asphalt seam
      if ((k & 3) === 0) {
        trap(n, n + 1, -0.06, 0.06, -0.06, 0.06, 'rgba(255,255,255,0.06)', yb);
      }

      // Rubbered-in racing groove
      const Lk = TRACK.linha[k];
      const Lk1 = TRACK.linha[kF];
      trap(n, n + 1, Lk - 1.0, Lk + 1.0, Lk1 - 1.0, Lk1 + 1.0, COLORS.groove, yb);

      // White track edge lines
      if (!TRACK.zebraE[k]) trap(n, n + 1, HALF_WIDTH - 0.28, HALF_WIDTH, HALF_WIDTH - 0.28, HALF_WIDTH, COLORS.edge, yb);
      if (!TRACK.zebraD[k]) trap(n, n + 1, -HALF_WIDTH, -HALF_WIDTH + 0.28, -HALF_WIDTH, -HALF_WIDTH + 0.28, COLORS.edge, yb);

      // Staggered starting grid boxes on pit straight
      if (s > TRACK_LEN - 180 && s < TRACK_LEN - 4 && Math.round(s / 8) % 2 === 0) {
        const boxSide = Math.round(s / 8) % 4 === 0 ? 1 : -1;
        const bx = boxSide * HALF_WIDTH * 0.45;
        trap(n, n + 1, bx - 1.05, bx + 1.05, bx - 1.05, bx + 1.05, 'rgba(241, 245, 249, 0.55)', yb);
        trap(n, n + 1, bx - 0.85, bx + 0.85, bx - 0.85, bx + 0.85, COLORS.asphalt[band], yb);
      }

      // Start/finish checkered line
      if (k === 0) {
        const sqW = (2 * HALF_WIDTH) / 16;
        for (let q = 0; q < 16; q++) {
          const x1 = -HALF_WIDTH + q * sqW;
          const x2 = x1 + sqW;
          trap(n, n + 1, x1, x2, x1, x2, (q & 1) === 0 ? '#f6f6f6' : '#141414', yb);
        }
      }

      // Dynamic thermal racing line
      if (options.racingLine) {
        const thermalColor = THERMAL_COLORS[getThermalLevel(k, car.v)];
        trap(n, n + 1, Lk - 0.34, Lk + 0.34, Lk1 - 0.34, Lk1 + 0.34, thermalColor, yb);
      }
    }

    currentMaxY = Math.min(currentMaxY, y2);
  }

  // Back-to-front pass: continuous left & right barriers, 3D grandstands & pit buildings, catch fence, props, ghost car
  const drawStart = visibleEndBySeg.length - 1;
  let ghostDrawn = false;

  for (let idx = drawStart; idx >= 0; idx--) {
    const n = visibleEndBySeg[idx];
    const k = (i0 + n) % N;
    const s = k * DS;
    const sNext = ((k + 1) % N) * DS;
    const clipY = maxY[n];

    if (n <= 130 && OK[n] && OK[n + 1]) {
      const dL1 = leftWallDist(s);
      const dL2 = leftWallDist(sNext);
      const dR1 = -rightWallDist(s);
      const dR2 = -rightWallDist(sNext);

      // True 3D Pit Buildings behind pit lane (left side)
      if (inOpenRange(SCENERY.pitBuildings, s)) {
        const pbD = HALF_WIDTH + SCENERY.pitBuildings.dM;
        draw3DPitBuilding(ctx, xo(n, pbD), SY[n], SC[n], xo(n + 1, pbD), SY[n + 1], SC[n + 1], k, clipY);
      }

      // True 3D Sector A Grandstands behind right wall (right side)
      if (inRange(SCENERY.grandstands[0], s)) {
        const gsD1 = -(rightWallDist(s) + 2.0);
        const gsD2 = -(rightWallDist(sNext) + 2.0);
        draw3DGrandstand(ctx, xo(n, gsD1), SY[n], SC[n], xo(n + 1, gsD2), SY[n + 1], SC[n + 1], k, clipY);
      }

      // Continuous LEFT Barrier
      const leftSpecial = SCENERY.barriers.find((b) => b.side > 0 && inRange(b, s));
      if (inOpenRange(SCENERY.pitWall, s)) {
        drawWallQuad(ctx, xo(n, dL1), SY[n], SC[n], xo(n + 1, dL2), SY[n + 1], SC[n + 1], 1.15, k % 2 === 0 ? '#e2e8f0' : '#dc2626', clipY);
        if (n <= 65) drawCatchFence(ctx, xo(n, dL1), SY[n], SC[n], xo(n + 1, dL2), SY[n + 1], SC[n + 1], 1.15, 2.4, clipY);
      } else if (leftSpecial) {
        const c = leftSpecial.type === 'tecpro' ? (k % 2 === 0 ? '#1d6ce0' : '#f3f4f6') : (k % 2 === 0 ? '#dc2626' : '#f3f4f6');
        drawWallQuad(ctx, xo(n, dL1), SY[n], SC[n], xo(n + 1, dL2), SY[n + 1], SC[n + 1], 1.25, c, clipY);
        if (n <= 60 && leftSpecial.type === 'tecpro') drawCatchFence(ctx, xo(n, dL1), SY[n], SC[n], xo(n + 1, dL2), SY[n + 1], SC[n + 1], 1.25, 2.2, clipY);
      } else {
        drawGuardrailQuad(ctx, xo(n, dL1), SY[n], SC[n], xo(n + 1, dL2), SY[n + 1], SC[n + 1], k, clipY);
      }

      // Continuous RIGHT Barrier
      const rightSpecial = SCENERY.barriers.find((b) => b.side < 0 && inRange(b, s));
      if (rightSpecial) {
        const c = rightSpecial.type === 'tecpro' ? (k % 2 === 0 ? '#1d6ce0' : '#f3f4f6') : (k % 2 === 0 ? '#dc2626' : '#f3f4f6');
        drawWallQuad(ctx, xo(n, dR1), SY[n], SC[n], xo(n + 1, dR2), SY[n + 1], SC[n + 1], 1.25, c, clipY);
        if (n <= 60 && rightSpecial.type === 'tecpro') drawCatchFence(ctx, xo(n, dR1), SY[n], SC[n], xo(n + 1, dR2), SY[n + 1], SC[n + 1], 1.25, 2.2, clipY);
      } else if (inRange(SCENERY.rightWallClose, s)) {
        drawWallQuad(ctx, xo(n, dR1), SY[n], SC[n], xo(n + 1, dR2), SY[n + 1], SC[n + 1], 1.2, k % 2 === 0 ? '#cbd5e1' : '#94a3b8', clipY);
        if (n <= 65) drawCatchFence(ctx, xo(n, dR1), SY[n], SC[n], xo(n + 1, dR2), SY[n + 1], SC[n + 1], 1.2, 2.4, clipY);
      } else {
        drawGuardrailQuad(ctx, xo(n, dR1), SY[n], SC[n], xo(n + 1, dR2), SY[n + 1], SC[n + 1], k, clipY);
      }
    }

    // Trackside point props (near-plane clipped so nothing ever stretches or covers screen)
    const props = PROPS_BY_SEG[k];
    if (props.length > 0 && OK[n] && n >= 2 && ZZ[n] >= 5.0) {
      for (const p of props) {
        drawProp(ctx, p, xo(n, p.d), SY[n], SC[n], clipY, car, gantryRedLights);
      }
    }

    // AI Opponent Cars in this segment (depth-sorted back-to-front)
    if (aiRacers && aiRacers.length > 0 && OK[n] && n >= 1) {
      for (const ai of aiRacers) {
        const aiSeg = Math.floor(ai.s / DS) % N;
        if (aiSeg === k) {
          const ax = xo(n, ai.d);
          const ay = SY[n];
          const aScale = SC[n] * 0.029;
          if (ay <= clipY + 12 && aScale > 0.08 && aScale < 2.6) {
            drawPlayerCar(
              ctx,
              ax,
              ay,
              aScale,
              ai.steer,
              0,
              { team: ai.team, driver: ai.team.drivers[0] },
              false,
            );
            if (aScale > 0.28) {
              ctx.save();
              ctx.font = 'bold 9px monospace';
              ctx.textAlign = 'center';
              ctx.fillStyle = 'rgba(10,14,20,0.75)';
              ctx.fillRect(Math.round(ax - 18), Math.round(ay - 44 * aScale - 12), 36, 11);
              ctx.fillStyle = '#f8fafc';
              ctx.fillText(`#${ai.driverNumber}`, Math.round(ax), Math.round(ay - 44 * aScale - 3));
              ctx.restore();
            }
          }
        }
      }
    }

    // Ghost car
    if (options.ghost && ghostSample && !ghostDrawn && OK[n] && n >= 2) {
      const gSeg = Math.floor(ghostSample.s / DS) % N;
      if (gSeg === k) {
        ghostDrawn = true;
        const gx = xo(n, ghostSample.d);
        const gy = SY[n];
        const gScale = SC[n] * 0.14;
        if (gy <= clipY + 8 && gScale > 0.08 && gScale < 3.0) {
          ctx.save();
          ctx.globalAlpha = 0.42;
          drawPlayerCar(ctx, gx, gy, gScale, ghostSample.psi * 1.5, 0, entry, true);
          ctx.restore();
        }
      }
    }
  }

  // Player car near bottom center with fixed foreground scale (independent of road curvature/speed zoom)
  const carScreenX = W / 2;
  const speedBounce = car.v > 45 ? Math.sin(performance.now() * 0.03) * 0.5 : 0;
  const carScreenY = H * 0.855 + speedBounce + (car.rumble > 0 ? (Math.random() - 0.5) * 1.5 : 0);
  const carScale = Math.max(1.15, Math.min(2.15, (W / 640) * 1.95));

  // Tire smoke / grass dust from rear tires
  if ((car.slip > 0.22 || car.locked || car.surface === 'grass') && car.v > 10) {
    const color =
      car.surface === 'grass' ? 'rgba(92, 130, 62, 0.58)' : 'rgba(226, 232, 240, 0.54)';
    for (const side of [-1, 1]) {
      if (SMOKE_POOL.length < 52 && Math.random() < 0.68) {
        SMOKE_POOL.push({
          x: carScreenX + side * 24 * carScale + (Math.random() - 0.5) * 6,
          y: carScreenY - 2 * carScale,
          vx: (Math.random() - 0.5) * 28 - car.steerSmooth * 20,
          vy: -14 - Math.random() * 20,
          life: 0,
          maxLife: 0.36 + Math.random() * 0.22,
          size: (5 + Math.random() * 5) * carScale,
          color,
        });
      }
    }
  }

  for (let i = SMOKE_POOL.length - 1; i >= 0; i--) {
    const p = SMOKE_POOL[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      SMOKE_POOL.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const alpha = 1 - p.life / p.maxLife;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), Math.round(p.size), Math.round(p.size));
    ctx.restore();
  }

  drawPlayerCar(
    ctx,
    carScreenX,
    carScreenY,
    carScale,
    car.steerSmooth,
    car.brake,
    entry,
    false,
  );

  if (roll) ctx.restore();
}

function drawSkyAndHorizon(
  ctx: CanvasRenderingContext2D,
  W: number,
  horiz: number,
  heading: number,
): void {
  const grad = ctx.createLinearGradient(0, 0, 0, horiz);
  grad.addColorStop(0, COLORS.skyTop);
  grad.addColorStop(0.62, COLORS.skyMid);
  grad.addColorStop(1, COLORS.skyHorizon);
  ctx.fillStyle = grad;
  ctx.fillRect(-30, -30, W + 60, horiz + 34);

  const pan = ((-heading / (Math.PI * 2)) % 1 + 1) % 1;
  const span = W * 1.4;
  const baseOffset = -pan * span;

  ctx.fillStyle = COLORS.cityFar;
  for (let rep = 0; rep < 2; rep++) {
    const ox = baseOffset + rep * span;
    for (let i = 0; i < 28; i++) {
      const bx = ox + (i / 28) * span;
      const bw = Math.max(10, ((i * 19) % 16) + 12);
      const bh = ((i * 31) % 34) + 14;
      ctx.fillRect(Math.round(bx), horiz - bh - 6, bw, bh + 6);
    }
  }

  ctx.fillStyle = COLORS.cityNear;
  for (let rep = 0; rep < 2; rep++) {
    const ox = baseOffset * 1.15 + rep * span;
    for (let i = 0; i < 18; i++) {
      const bx = ox + (i / 18) * span;
      const bw = Math.max(8, ((i * 23) % 14) + 10);
      const bh = ((i * 17) % 22) + 8;
      ctx.fillRect(Math.round(bx), horiz - bh - 3, bw, bh + 3);
    }
  }

  ctx.fillStyle = COLORS.hillNear;
  ctx.beginPath();
  ctx.moveTo(-30, horiz + 2);
  for (let x = -30; x <= W + 50; x += 14) {
    const t = (x / W) * 4.5 + heading * 2.2;
    const hy = horiz - 9 - Math.sin(t) * 6 - Math.cos(t * 1.7) * 4;
    ctx.lineTo(x, hy);
  }
  ctx.lineTo(W + 50, horiz + 2);
  ctx.closePath();
  ctx.fill();
}

function drawWallQuad(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  sc1: number,
  x2: number,
  y2: number,
  sc2: number,
  hMeters: number,
  color: string,
  clipY: number,
): void {
  const top1 = y1 - hMeters * sc1;
  const top2 = y2 - hMeters * sc2;
  if (Math.min(top1, top2) > clipY) return;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, Math.min(y1, clipY));
  ctx.lineTo(x2, Math.min(y2, clipY));
  ctx.lineTo(x2, top2);
  ctx.lineTo(x1, top1);
  ctx.closePath();
  ctx.fill();
}

function drawGuardrailQuad(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  sc1: number,
  x2: number,
  y2: number,
  sc2: number,
  seg: number,
  clipY: number,
): void {
  // Lower dark support band + bright metallic Armco rail
  drawWallQuad(ctx, x1, y1, sc1, x2, y2, sc2, 0.95, seg % 2 === 0 ? '#475569' : '#334155', clipY);
  const rTop1 = y1 - 0.92 * sc1;
  const rBot1 = y1 - 0.45 * sc1;
  const rTop2 = y2 - 0.92 * sc2;
  const rBot2 = y2 - 0.45 * sc2;
  if (Math.min(rTop1, rTop2) > clipY) return;
  ctx.fillStyle = seg % 2 === 0 ? '#cbd5e1' : '#94a3b8';
  ctx.beginPath();
  ctx.moveTo(x1, Math.min(rBot1, clipY));
  ctx.lineTo(x2, Math.min(rBot2, clipY));
  ctx.lineTo(x2, rTop2);
  ctx.lineTo(x1, rTop1);
  ctx.closePath();
  ctx.fill();
}

function draw3DGrandstand(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  sc1: number,
  x2: number,
  y2: number,
  sc2: number,
  seg: number,
  clipY: number,
): void {
  // Concrete base
  drawWallQuad(ctx, x1, y1, sc1, x2, y2, sc2, 5.8, '#334155', clipY);
  // Spectator bands
  const crowdColors = ['#e10600', '#facc15', '#38bdf8', '#f8fafc'];
  const c1 = crowdColors[seg % crowdColors.length];
  const c2 = crowdColors[(seg + 2) % crowdColors.length];
  drawWallQuad(ctx, x1, y1 - 1.6 * sc1, sc1, x2, y2 - 1.6 * sc2, sc2, 1.2, c1, clipY);
  drawWallQuad(ctx, x1, y1 - 3.1 * sc1, sc1, x2, y2 - 3.1 * sc2, sc2, 1.2, c2, clipY);
  // Roof canopy
  drawWallQuad(ctx, x1, y1 - 5.2 * sc1, sc1, x2, y2 - 5.2 * sc2, sc2, 0.8, '#e2e8f0', clipY);
}

function draw3DPitBuilding(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  sc1: number,
  x2: number,
  y2: number,
  sc2: number,
  seg: number,
  clipY: number,
): void {
  drawWallQuad(ctx, x1, y1, sc1, x2, y2, sc2, 5.4, '#1e293b', clipY);
  // Garage doors
  if ((seg & 1) === 0) {
    drawWallQuad(ctx, x1, y1, sc1, x2, y2, sc2, 2.6, '#090d14', clipY);
  }
  // Race control glass strip
  drawWallQuad(ctx, x1, y1 - 3.3 * sc1, sc1, x2, y2 - 3.3 * sc2, sc2, 1.0, '#38bdf8', clipY);
  // Team roof fascia
  const fascia = seg % 3 === 0 ? '#1e41ff' : seg % 3 === 1 ? '#e10600' : '#ff8000';
  drawWallQuad(ctx, x1, y1 - 4.7 * sc1, sc1, x2, y2 - 4.7 * sc2, sc2, 0.7, fascia, clipY);
}

function drawCatchFence(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  sc1: number,
  x2: number,
  y2: number,
  sc2: number,
  baseHm: number,
  fenceHm: number,
  clipY: number,
): void {
  const b1 = Math.min(y1 - baseHm * sc1, clipY);
  const b2 = Math.min(y2 - baseHm * sc2, clipY);
  const t1 = y1 - (baseHm + fenceHm) * sc1;
  const t2 = y2 - (baseHm + fenceHm) * sc2;
  if (Math.min(t1, t2) > clipY) return;

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x1, b1);
  ctx.lineTo(x1, t1);
  ctx.moveTo(x1, t1);
  ctx.lineTo(x2, t2);
  ctx.moveTo(x1, (b1 + t1) * 0.5);
  ctx.lineTo(x2, (b2 + t2) * 0.5);
  ctx.stroke();
}

function drawProp(
  ctx: CanvasRenderingContext2D,
  prop: TrackProp,
  sx: number,
  sy: number,
  rawSc: number,
  clipY: number,
  car: CarState,
  gantryRedLights = 0,
): void {
  const sc = Math.min(rawSc, 65);
  if (sy > clipY + 14 || sc < 0.15) return;
  const x = Math.round(sx);
  const y = Math.round(sy);

  switch (prop.kind) {
    case 'gantry': {
      const halfSpan = Math.round((HALF_WIDTH + 1.6) * sc);
      const h = Math.max(16, Math.round(5.8 * sc));
      const postW = Math.max(3, Math.round(0.8 * sc));
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x - halfSpan - postW, y - h, postW, h);
      ctx.fillRect(x + halfSpan, y - h, postW, h);

      const beamH = Math.max(8, Math.round(1.5 * sc));
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x - halfSpan - postW, y - h, halfSpan * 2 + postW * 2, beamH);
      ctx.fillStyle = '#e10600';
      ctx.fillRect(x - halfSpan, y - h + beamH - 2, halfSpan * 2, 2);

      if (sc > 2.0) {
        const podW = Math.max(3, Math.round(sc * 0.5));
        for (let l = -2; l <= 2; l++) {
          const lightIdx = l + 3; // 1..5
          ctx.fillStyle = '#111827';
          ctx.fillRect(x + l * (podW + 3) - Math.round(podW / 2), y - h + beamH + 1, podW, podW);
          ctx.fillStyle =
            gantryRedLights >= lightIdx
              ? '#ef4444'
              : gantryRedLights === 0 && car.warmup
                ? '#22c55e'
                : '#1f2937';
          ctx.fillRect(
            x + l * (podW + 3) - Math.round(podW / 2) + 1,
            y - h + beamH + 2,
            Math.max(1, podW - 2),
            Math.max(1, podW - 2),
          );
        }
        ctx.fillStyle = '#f8fafc';
        ctx.font = `bold ${Math.max(7, Math.round(beamH * 0.58))}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText('FORMULA APEX · INTERLAGOS', x, y - h + beamH * 0.72);
      }
      break;
    }
    case 'brake150':
    case 'brake100':
    case 'brake50': {
      const bw = Math.max(7, Math.round(2.1 * sc));
      const bh = Math.max(5, Math.round(1.4 * sc));
      const postH = Math.max(3, Math.round(1.2 * sc));
      ctx.fillStyle = '#475569';
      ctx.fillRect(x - 1, y - postH, 2, postH);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(x - Math.round(bw / 2), y - postH - bh, bw, bh);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x - Math.round(bw / 2), y - postH - bh, bw, Math.max(1, Math.round(bh * 0.2)));
      if (sc > 2.2) {
        const txt = prop.kind === 'brake150' ? '150' : prop.kind === 'brake100' ? '100' : '50';
        ctx.fillStyle = '#0f172a';
        ctx.font = `bold ${Math.max(7, Math.round(bh * 0.68))}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(txt, x, y - postH - 2);
      }
      break;
    }
    case 'marshal': {
      const mh = Math.max(6, Math.round(2.2 * sc));
      ctx.fillStyle = '#f97316';
      ctx.fillRect(x - 1, y - mh, Math.max(2, Math.round(0.65 * sc)), mh);
      const flagColor =
        car.checkeredTimer > 0
          ? '#f8fafc'
          : car.alertTimer > 0
            ? '#facc15'
            : '#22c55e';
      ctx.fillStyle = flagColor;
      ctx.fillRect(x + 1, y - mh - 2, Math.max(4, Math.round(1.0 * sc)), Math.max(3, Math.round(0.7 * sc)));
      break;
    }
    case 'billboard': {
      const bw = Math.max(12, Math.round(5.8 * sc));
      const bh = Math.max(6, Math.round(2.3 * sc));
      const leg = Math.max(2, Math.round(1.1 * sc));
      ctx.fillStyle = '#475569';
      ctx.fillRect(x - Math.round(bw * 0.3), y - leg, 2, leg);
      ctx.fillRect(x + Math.round(bw * 0.3), y - leg, 2, leg);
      const bg = prop.variant === 0 ? '#0f172a' : prop.variant === 1 ? '#1e3a8a' : prop.variant === 2 ? '#991b1b' : '#065f46';
      ctx.fillStyle = bg;
      ctx.fillRect(x - Math.round(bw / 2), y - leg - bh, bw, bh);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x - Math.round(bw / 2), y - leg - bh, bw, 1);
      if (sc > 2.2 && prop.label) {
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${Math.max(6, Math.round(bh * 0.48))}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(prop.label, x, y - leg - Math.round(bh * 0.32), bw - 4);
      }
      break;
    }
    case 'tree': {
      const th = Math.max(8, Math.round((4.8 + prop.variant * 0.6) * sc));
      const tw = Math.max(6, Math.round(3.3 * sc));
      ctx.fillStyle = '#4b3621';
      ctx.fillRect(x - Math.max(1, Math.round(0.35 * sc)), y - Math.round(th * 0.45), Math.max(2, Math.round(0.75 * sc)), Math.round(th * 0.45));
      ctx.fillStyle = prop.variant % 2 === 0 ? '#1b5e20' : '#256d29';
      ctx.fillRect(x - Math.round(tw / 2), y - th, tw, Math.round(th * 0.65));
      ctx.fillStyle = '#2e7d32';
      ctx.fillRect(x - Math.round(tw * 0.35), y - th - 1, Math.round(tw * 0.7), Math.round(th * 0.35));
      break;
    }
    case 'bush': {
      const bw = Math.max(5, Math.round(2.2 * sc));
      const bh = Math.max(3, Math.round(1.15 * sc));
      ctx.fillStyle = prop.variant === 0 ? '#1f6424' : '#28752d';
      ctx.fillRect(x - Math.round(bw / 2), y - bh, bw, bh);
      break;
    }
  }
}

export function drawPlayerCar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  steer: number,
  brake: number,
  entry: SelectedEntry,
  isGhost: boolean,
): void {
  const teamSet = getTeamSpriteSet(entry.team.id);
  const absSteer = Math.abs(steer);
  const isLeft = steer >= 0;

  let sprite: NormalizedSprite | null = null;
  if (teamSet?.ready) {
    if (absSteer >= 0.58) {
      sprite = isLeft ? teamSet.turnHardLeft : teamSet.turnHardRight;
    } else if (absSteer >= 0.28) {
      sprite = isLeft ? teamSet.turn30Left : teamSet.turn30Right;
    } else if (absSteer >= 0.08) {
      sprite = isLeft ? teamSet.turn15Left : teamSet.turn15Right;
    } else {
      sprite = teamSet.straight;
    }
  } else {
    const rb = getCachedRedBullSprites();
    if (rb?.ready) {
      if (absSteer >= 0.58) sprite = isLeft ? rb.curvaForteEsq : rb.curvaForteDir;
      else if (absSteer >= 0.28) sprite = isLeft ? rb.curva30Esq : rb.curva30Dir;
      else sprite = isLeft ? rb.curva15Esq : rb.curva15Dir;
    }
  }

  if (!sprite || sprite.img.naturalWidth === 0) return;

  // Normalize visible artwork to a consistent target height regardless of transparent padding
  const drawH = Math.max(10, Math.round(38 * scale));
  const drawW = Math.max(14, Math.round(drawH * (sprite.sw / Math.max(1, sprite.sh))));
  const drawX = Math.round(cx - drawW / 2);
  const drawY = Math.round(cy - drawH + 3 * scale);

  ctx.save();
  ctx.fillStyle = isGhost ? 'rgba(147, 197, 253, 0.18)' : 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2 * scale, drawW * 0.42, 4.0 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.drawImage(
    sprite.img,
    sprite.sx,
    sprite.sy,
    sprite.sw,
    sprite.sh,
    drawX,
    drawY,
    drawW,
    drawH,
  );

  if (!isGhost && brake > 0.15) {
    ctx.fillStyle = 'rgba(255, 36, 36, 0.85)';
    ctx.fillRect(
      Math.round(cx - 2 * scale),
      Math.round(cy - 10 * scale),
      Math.max(2, Math.round(4 * scale)),
      Math.max(2, Math.round(4 * scale)),
    );
  }
  ctx.restore();
}
