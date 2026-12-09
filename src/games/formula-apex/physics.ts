import {
  DS,
  HALF_WIDTH,
  N,
  PHYSICS_CONSTANTS,
  SCENERY,
  TRACK,
  TRACK_LEN,
  curvatureAt,
  heightAt,
  leftWallDist,
  rightWallDist,
} from './trackData';
import type {
  CarState,
  ControlInput,
  GameOptions,
  GhostSample,
  LapTimerState,
  LeaderboardEntry,
} from './types';

export const STORAGE_KEYS = {
  records: 'playbreak-formula-apex-records-v2',
  ghost: 'playbreak-formula-apex-ghost-v2',
  options: 'playbreak-formula-apex-options-v2',
  entry: 'playbreak-formula-apex-entry-v2',
  leaderboard: 'playbreak-formula-apex-leaderboard-v2',
  tutorialSeen: 'playbreak-formula-apex-tutorial-v2',
};

export const THERMAL_COLORS = ['#2ee05a', '#ffd21f', '#ff3030'] as const;

const THERMAL = {
  brakeFrac: PHYSICS_CONSTANTS.lineBrakeFrac,
  cornerUsageThreshold: 0.7,
  brakeInCorner: 0.4,
  cornerDisplayScale: 0.97,
  warningSeconds: 0.8,
  yellowCornerFrac: 0.96,
  redCornerFrac: 1.03,
  redCornerOffsetMs: 1.1,
  noLimitMs: 200,
};

const WARNING_STEP_M = 20;
const WARNING_COUNT = 6;

export const ENVELOPE = new Float32Array(N);
export const WARNINGS: Float32Array[] = Array.from({ length: WARNING_COUNT }, () => new Float32Array(N));
export const IS_LIMIT_CORNER = new Uint8Array(N);

export const gripLat = (v: number, mu = 1) =>
  mu * (PHYSICS_CONSTANTS.gripA + PHYSICS_CONSTANTS.gripB * v * v);

export const maxBrake = (v: number) => 14 + 0.004 * v * v;

export function engineAccel(v: number, throttle: number): number {
  const motor = Math.min(13, 940 / Math.max(v, 1)) * throttle;
  return motor - 0.0012 * v * v;
}

// Precompute thermal braking envelope for the entire closed circuit
(function initThermalEnvelope() {
  const LN = TRACK.linha;
  const K = TRACK.curva;
  const VL = TRACK.linhaVel;
  const MODE = TRACK.linhaModo;
  const ALT = TRACK.altura;

  const PS = new Float32Array(N);
  const kl = new Float32Array(N);
  const KL = new Float32Array(N);

  for (let k = 0; k < N; k++) {
    const a = (k - 1 + N) % N;
    const b = (k + 1) % N;
    PS[k] = Math.atan((LN[b] - LN[a]) / (2 * DS) / Math.max(0.2, 1 - K[k] * LN[k]));
  }
  for (let k = 0; k < N; k++) {
    const a = (k - 1 + N) % N;
    const b = (k + 1) % N;
    kl[k] = ((PS[b] - PS[a]) / (2 * DS) + K[k]) * Math.cos(PS[k]) / Math.max(0.2, 1 - K[k] * LN[k]);
  }
  for (let k = 0; k < N; k++) {
    let sum = 0;
    for (let i = -2; i <= 2; i++) sum += kl[(k + i + N) % N];
    KL[k] = sum / 5;
  }

  for (let k = 0; k < N; k++) {
    ENVELOPE[k] = MODE[k] === 1 ? VL[k] * THERMAL.cornerDisplayScale : THERMAL.noLimitMs;
    IS_LIMIT_CORNER[k] = MODE[k] === 1 ? 1 : 0;
  }
  for (let k = 0; k < N; k++) {
    const j = (k + 1) % N;
    if (MODE[k] === 2 && MODE[j] !== 2) {
      ENVELOPE[j] = Math.min(ENVELOPE[j], VL[j] * THERMAL.cornerDisplayScale);
    }
  }

  for (let pass = 0; pass < 2; pass++) {
    for (let k = N - 1; k >= 0; k--) {
      const j = (k + 1) % N;
      const vj = ENVELOPE[j];
      const slope = 9.81 * (ALT[j] - ALT[k]) / DS;
      const turning = Math.abs(KL[k]) * vj * vj > THERMAL.cornerUsageThreshold * gripLat(vj);
      const decel = maxBrake(vj) * THERMAL.brakeFrac * (turning ? THERMAL.brakeInCorner : 1) + slope;
      ENVELOPE[k] = Math.min(
        ENVELOPE[k],
        THERMAL.noLimitMs,
        Math.sqrt(Math.max(0, vj * vj + 2 * decel * DS)),
      );
    }
  }

  for (let b = 0; b < WARNING_COUNT; b++) {
    const nLookahead = Math.max(1, Math.round((WARNING_STEP_M * (b + 1)) / DS));
    const arr = WARNINGS[b];
    for (let k = 0; k < N; k++) {
      let minV = ENVELOPE[k];
      for (let i = 1; i <= nLookahead; i++) {
        minV = Math.min(minV, ENVELOPE[(k + i) % N]);
      }
      arr[k] = minV;
    }
  }
})();

export function getThermalLevel(k: number, v: number): 0 | 1 | 2 {
  const env = ENVELOPE[k];
  if (IS_LIMIT_CORNER[k]) {
    if (v > env * THERMAL.redCornerFrac + THERMAL.redCornerOffsetMs) return 2;
    if (v > env * THERMAL.yellowCornerFrac) return 1;
  } else if (v > env) {
    return 2;
  }
  const b = Math.min(WARNING_COUNT - 1, Math.max(0, Math.round((v * THERMAL.warningSeconds) / WARNING_STEP_M) - 1));
  return v > WARNINGS[b][k] ? 1 : 0;
}

const STEER_FILTER = {
  fillRate: 2.8,
  returnRate: 2.6,
  invertRate: 3.5,
  accel: 36,
  brake: 72,
  tau: 0.08,
  limitScale: 1.25,
};

function stepSteering(car: CarState, target: number, dt: number): void {
  const u = car.steerPos;
  const err = target - u;
  const cap =
    target === 0
      ? STEER_FILTER.returnRate
      : Math.sign(target) !== Math.sign(u)
        ? STEER_FILTER.invertRate
        : STEER_FILTER.fillRate;

  const desiredVel =
    Math.abs(err) < 1e-6
      ? 0
      : Math.sign(err) * Math.min(cap, Math.sqrt(2 * STEER_FILTER.brake * Math.abs(err)));

  let w = car.steerVel;
  const lim = (desiredVel - w) * w < 0 ? STEER_FILTER.brake : STEER_FILTER.accel;
  w += Math.max(-lim * dt, Math.min(lim * dt, desiredVel - w));

  let nextU = u + w * dt;
  if (Math.abs(err) < 1e-6 || (err > 0 && w > 0 && nextU >= target) || (err < 0 && w < 0 && nextU <= target)) {
    nextU = target;
    w = 0;
  }
  if (nextU > 1) {
    nextU = 1;
    if (w > 0) w = 0;
  } else if (nextU < -1) {
    nextU = -1;
    if (w < 0) w = 0;
  }

  car.steerPos = nextU;
  car.steerVel = w;
  car.steerSmooth += (nextU - car.steerSmooth) * (1 - Math.exp(-dt / STEER_FILTER.tau));
}

const SURFACE_MU = {
  asphalt: 1,
  curb: 0.92,
  runoff: 0.85,
  grass: 0.5,
} as const;

const GEAR_THRESHOLDS_KMH = [0, 78, 124, 168, 212, 254, 294];

export function computeGear(vMs: number): number {
  const kmh = vMs * 3.6;
  if (kmh < 2) return 0;
  for (let g = GEAR_THRESHOLDS_KMH.length - 1; g >= 1; g--) {
    if (kmh >= GEAR_THRESHOLDS_KMH[g]) return g + 1;
  }
  return 1;
}

export function computeRpm(vMs: number, gear: number): number {
  if (gear <= 0) return 0.25;
  const kmh = vMs * 3.6;
  const low = gear === 1 ? 0 : GEAR_THRESHOLDS_KMH[gear - 1] * 0.72;
  const high = gear === 7 ? 335 : GEAR_THRESHOLDS_KMH[gear] * 1.03;
  return Math.max(0.32, Math.min(1, (kmh - low) / Math.max(20, high - low)));
}

export function createInitialCarState(): CarState {
  const startS = SCENERY.restartS;
  const idx = Math.round(startS / DS) % N;
  return {
    s: startS,
    d: TRACK.linha[idx],
    psi: 0,
    v: 62,
    steerPos: 0,
    steerVel: 0,
    steerSmooth: 0,
    throttle: 0,
    brake: 0,
    rumble: 0,
    curbTime: 0,
    slip: 0,
    locked: false,
    oversteer: 0,
    prevThrottle: 0,
    onLine: false,
    surface: 'asphalt',
    roll: 0,
    lookAhead: 0,
    alertTimer: 0,
    checkeredTimer: 0,
    warmup: true,
    notice: '',
    noticeGood: false,
    noticeTimer: 0,
    gear: computeGear(62),
    rpm: computeRpm(62, computeGear(62)),
  };
}

export function createInitialTimer(saved?: Partial<LapTimerState>): LapTimerState {
  const bestSectors: [number | null, number | null, number | null] = saved?.bestSectors
    ? [saved.bestSectors[0] ?? null, saved.bestSectors[1] ?? null, saved.bestSectors[2] ?? null]
    : [null, null, null];
  const overallBestSectors: [number | null, number | null, number | null] = saved?.overallBestSectors
    ? [saved.overallBestSectors[0] ?? null, saved.overallBestSectors[1] ?? null, saved.overallBestSectors[2] ?? null]
    : [...bestSectors];

  const ideal =
    bestSectors[0] != null && bestSectors[1] != null && bestSectors[2] != null
      ? bestSectors[0] + bestSectors[1] + bestSectors[2]
      : null;

  return {
    active: false,
    elapsed: 0,
    sectors: [],
    lapCount: 0,
    lastLap: null,
    offTrackTime: 0,
    bestLap: saved?.bestLap ?? null,
    bestSectors,
    overallBestSectors,
    idealLap: ideal,
  };
}

export interface PhysicsStepEvents {
  hitWall: boolean;
  sectorCompleted: number | null;
  lapCompleted: number | null;
  newBestLap: boolean;
}

const hasCurbAt = (s: number, d: number): boolean => {
  const idx = Math.floor((((s % TRACK_LEN) + TRACK_LEN) % TRACK_LEN) / DS) % N;
  return (d >= 0 ? TRACK.zebraE[idx] : TRACK.zebraD[idx]) === 1;
};

const crossedMark = (before: number, after: number, mark: number): boolean =>
  (before < mark && after >= mark) || (mark === 0 && before > TRACK_LEN - 60 && after < 60);

export class GhostRecorder {
  samples: GhostSample[] = [];
  bestGhost: GhostSample[] = [];

  constructor(initialBest: GhostSample[] = []) {
    this.bestGhost = initialBest;
  }

  recordAtTime(elapsed: number, s: number, d: number, psi: number): void {
    const idx = Math.floor(elapsed * 10);
    if (idx >= this.samples.length && idx < 2400) {
      this.samples.push({
        s: Math.round(s * 100) / 100,
        d: Math.round(d * 100) / 100,
        psi: Math.round(psi * 1000) / 1000,
      });
    }
  }

  commitBest(): GhostSample[] {
    this.bestGhost = this.samples.slice();
    return this.bestGhost;
  }

  resetCurrent(): void {
    this.samples = [];
  }

  sampleAt(elapsed: number): GhostSample | null {
    if (this.bestGhost.length < 2) return null;
    const f = elapsed * 10;
    const i = Math.floor(f);
    if (i < 0 || i >= this.bestGhost.length - 1) return null;
    const t = f - i;
    const a = this.bestGhost[i];
    const b = this.bestGhost[i + 1];
    let ds = b.s - a.s;
    if (ds < -TRACK_LEN / 2) ds += TRACK_LEN;
    if (ds > TRACK_LEN / 2) ds -= TRACK_LEN;
    return {
      s: ((a.s + ds * t) % TRACK_LEN + TRACK_LEN) % TRACK_LEN,
      d: a.d + (b.d - a.d) * t,
      psi: a.psi + (b.psi - a.psi) * t,
    };
  }
}

export function stepPhysics(
  car: CarState,
  input: ControlInput,
  options: GameOptions,
  timer: LapTimerState,
  ghost: GhostRecorder,
  dt: number,
): PhysicsStepEvents {
  const events: PhysicsStepEvents = {
    hitWall: false,
    sectorCompleted: null,
    lapCompleted: null,
    newBestLap: false,
  };

  const targetSteer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  stepSteering(car, targetSteer, dt);

  car.brake = input.brake ? Math.min(1, car.brake + dt * 8) : 0;
  car.throttle =
    car.brake > 0
      ? 0
      : input.throttle
        ? Math.min(1, car.throttle + dt * 6)
        : Math.max(0, car.throttle - dt * 8);

  const absD = Math.abs(car.d);
  const w = HALF_WIDTH;
  const curbHere = hasCurbAt(car.s, car.d);
  const onCurb = absD > w && absD <= w + PHYSICS_CONSTANTS.curbWidth && curbHere;
  const onRunoff = absD <= w + PHYSICS_CONSTANTS.curbWidth + PHYSICS_CONSTANTS.runoffPainted;

  car.surface = absD <= w ? 'asphalt' : onCurb ? 'curb' : onRunoff ? 'runoff' : 'grass';
  const mu = SURFACE_MU[car.surface];

  const touchingCurb =
    onCurb || (curbHere && absD > w - 0.9 && absD <= w + PHYSICS_CONSTANTS.curbWidth + 0.9);
  car.curbTime = touchingCurb ? car.curbTime + dt : Math.max(0, car.curbTime - dt * 2);
  car.rumble = touchingCurb ? 1 : 0;

  const v = Math.max(car.v, 0.5);
  const k = curvatureAt(car.s);
  const assistFrac = options.assist ? 0.1 : 0;
  const noAssistGripScale = options.assist ? 1 : 1.02;

  const grip = gripLat(v, mu) * noAssistGripScale * (1 - 0.3 * car.brake);
  const cGrip = grip / (v * v);
  const cMax = Math.min(1 / 7, (STEER_FILTER.limitScale * gripLat(v) * noAssistGripScale) / (v * v));

  let c = Math.max(-cMax, Math.min(cMax, car.steerSmooth * cMax + assistFrac * k));
  let scrub = 0;

  const latUsage = Math.abs(c) / Math.max(1e-7, gripLat(v, mu) * noAssistGripScale / (v * v));
  if (!car.locked && car.brake > 0.9 && car.v > 8 && (latUsage > 0.85 || mu < 0.9)) {
    car.locked = true;
    if (!car.notice) {
      car.notice = 'Wheels Locked!';
      car.noticeGood = false;
      car.noticeTimer = 1.1;
    }
  }
  if (car.locked && (car.brake < 0.5 || car.v < 3)) {
    car.locked = false;
  }
  if (car.locked) c *= 0.2;

  if (Math.abs(c) > cGrip) {
    const excess = (Math.abs(c) - cGrip) / cGrip;
    c = Math.sign(c) * cGrip;
    scrub = Math.min(1, excess) * 14;
    car.slip = Math.min(1, excess);
  } else {
    car.slip = Math.max(0, car.slip - dt * 3);
  }

  // Rear snap / lift-off oversteer
  const load = Math.abs(c) / Math.max(1e-6, gripLat(v, mu) * noAssistGripScale / (v * v));
  const provoked = car.brake > 0.5 || (car.prevThrottle > 0.6 && car.throttle < 0.2);
  const counterSteer =
    Math.sign(car.steerSmooth) !== 0 &&
    Math.sign(car.steerSmooth) !== Math.sign(k) &&
    Math.abs(k) > 1 / 300;
  if (load > 0.8 && provoked && car.v > 25 && Math.abs(k) > 1 / 300) {
    car.oversteer = Math.min(1, car.oversteer + dt * 3);
  } else {
    car.oversteer = Math.max(0, car.oversteer - dt * (counterSteer ? 4 : 2));
  }
  if (car.oversteer > 0) {
    car.psi += Math.sign(k) * car.oversteer * 0.5 * dt;
    scrub += car.oversteer * 4;
  }
  car.prevThrottle += (car.throttle - car.prevThrottle) * Math.min(1, dt / 0.3);

  const lineHere = TRACK.linha[Math.floor(car.s / DS) % N];
  car.onLine =
    Math.abs(k) > 1 / 300 &&
    Math.abs(car.d - lineHere) < 1 &&
    car.slip < 0.15 &&
    car.oversteer < 0.1;

  // Prevent corner-cutting distance advantage on inside grass
  const dProgress =
    k * car.d > 0
      ? Math.sign(car.d) * Math.min(Math.abs(car.d), w + PHYSICS_CONSTANTS.curbWidth)
      : car.d;
  const sDot = (car.v * Math.cos(car.psi)) / Math.max(0.3, 1 - k * dProgress);

  car.psi += (v * c - k * sDot) * dt;
  car.psi = Math.max(-1.2, Math.min(1.2, car.psi));
  car.d += v * Math.sin(car.psi) * dt;

  // Longitudinal dynamics
  const slope = (heightAt(car.s + 2) - heightAt(car.s - 2)) / 4;
  let accel = engineAccel(car.v, car.throttle) * (car.surface === 'grass' ? 0.6 : 1);
  if (!options.assist) {
    accel += 0.0012 * car.v * car.v * (1 - 1 / Math.pow(1.02, 3));
  }
  accel -= car.brake * maxBrake(car.v) * mu * (car.locked ? 0.8 : 1);
  accel -= 9.81 * slope + scrub;
  if (car.surface === 'grass') accel -= 5 + 0.006 * car.v * car.v;
  if (car.surface === 'runoff') accel -= 2 + 0.002 * car.v * car.v;
  if (touchingCurb) accel -= 0.6 + (car.curbTime > 0.35 ? 4 : 0);
  car.v = Math.max(0, car.v + accel * dt);

  // Camera roll and look-ahead smoothing
  const targetRoll =
    options.cameraMode === 'fixed'
      ? 0
      : Math.max(-0.06, Math.min(0.06, c * car.v * car.v * (options.cameraMode === 'tilt' ? 0.0016 : 0.0008)));
  car.roll += (targetRoll - car.roll) * Math.min(1, dt * 8);

  const aheadK = curvatureAt(car.s + 40);
  const targetLookAhead =
    options.cameraMode === 'look-ahead' ? Math.max(-0.14, Math.min(0.14, aheadK * 14)) : 0;
  car.lookAhead += (targetLookAhead - car.lookAhead) * Math.min(1, dt * 5);

  car.gear = computeGear(car.v);
  car.rpm = computeRpm(car.v, car.gear);

  // Wall & pit wall collision (matches visible continuous leftWallDist / rightWallDist)
  const wallLimit =
    car.d < 0 ? rightWallDist(car.s) - 0.9 : leftWallDist(car.s) - 0.9;

  if (Math.abs(car.d) > wallLimit) {
    car.d = Math.sign(car.d) * wallLimit;
    car.v *= 0.45;
    car.psi *= -0.3;
    car.notice = 'Hit the Wall!';
    car.noticeGood = false;
    car.noticeTimer = 2.0;
    car.alertTimer = 6;
    events.hitWall = true;
  }

  // Advance track coordinate & update lap/sector timers
  const prevS = car.s;
  car.s = (car.s + sDot * dt + TRACK_LEN) % TRACK_LEN;

  if (timer.active) {
    timer.elapsed += dt;
    if (car.surface === 'grass') timer.offTrackTime += dt;
    ghost.recordAtTime(timer.elapsed, car.s, car.d, car.psi);
  }
  if (car.surface === 'grass') car.alertTimer = Math.max(car.alertTimer, 4);
  if (car.alertTimer > 0) car.alertTimer = Math.max(0, car.alertTimer - dt);
  if (car.checkeredTimer > 0) car.checkeredTimer = Math.max(0, car.checkeredTimer - dt);
  if (car.noticeTimer > 0) {
    car.noticeTimer = Math.max(0, car.noticeTimer - dt);
    if (car.noticeTimer === 0) car.notice = '';
  }

  for (let q = 0; q < 2; q++) {
    if (timer.active && timer.sectors.length === q && crossedMark(prevS, car.s, TRACK.sectors[q])) {
      const prevSum = timer.sectors.reduce((sum, x) => sum + x, 0);
      const secTime = timer.elapsed - prevSum;
      timer.sectors.push(secTime);
      events.sectorCompleted = q;
      const curBest = timer.bestSectors[q];
      if (curBest == null || secTime < curBest) {
        timer.bestSectors[q] = secTime;
      }
      const ovBest = timer.overallBestSectors[q];
      if (ovBest == null || secTime < ovBest) {
        timer.overallBestSectors[q] = secTime;
      }
    }
  }

  if (crossedMark(prevS, car.s, 0)) {
    const validLap = timer.active && timer.sectors.length === 2;
    if (validLap) {
      const s12 = timer.sectors[0] + timer.sectors[1];
      const sec3 = timer.elapsed - s12;
      timer.sectors.push(sec3);
      if (timer.bestSectors[2] == null || sec3 < timer.bestSectors[2]) {
        timer.bestSectors[2] = sec3;
      }
      if (timer.overallBestSectors[2] == null || sec3 < timer.overallBestSectors[2]) {
        timer.overallBestSectors[2] = sec3;
      }

      const lapTime = timer.elapsed;
      timer.lapCount += 1;
      timer.lastLap = lapTime;
      events.lapCompleted = lapTime;

      if (timer.bestLap == null || lapTime < timer.bestLap) {
        timer.bestLap = lapTime;
        events.newBestLap = true;
        ghost.commitBest();
        car.notice = `New Best Lap: ${formatLapTime(lapTime)}!`;
        car.noticeGood = true;
        car.noticeTimer = 3.0;
      } else {
        car.notice = `Lap ${timer.lapCount}: ${formatLapTime(lapTime)}`;
        car.noticeGood = true;
        car.noticeTimer = 2.4;
      }

      if (
        timer.bestSectors[0] != null &&
        timer.bestSectors[1] != null &&
        timer.bestSectors[2] != null
      ) {
        timer.idealLap = timer.bestSectors[0] + timer.bestSectors[1] + timer.bestSectors[2];
      }
      car.checkeredTimer = 4;
    }

    car.warmup = false;
    timer.active = true;
    timer.elapsed = 0;
    timer.sectors = [];
    timer.offTrackTime = 0;
    ghost.resetCurrent();
  }

  return events;
}

export function formatLapTime(sec: number | null | undefined): string {
  if (sec == null || !Number.isFinite(sec)) return '-:--.---';
  const m = Math.floor(sec / 60);
  const rem = sec - m * 60;
  return `${m}:${rem.toFixed(3).padStart(6, '0')}`;
}

export function loadSavedRecords(): Partial<LapTimerState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.records);
    return raw ? (JSON.parse(raw) as Partial<LapTimerState>) : {};
  } catch {
    return {};
  }
}

export function saveRecords(timer: LapTimerState): void {
  try {
    localStorage.setItem(
      STORAGE_KEYS.records,
      JSON.stringify({
        bestLap: timer.bestLap,
        bestSectors: timer.bestSectors,
        overallBestSectors: timer.overallBestSectors,
      }),
    );
  } catch {
    // ignore storage quota errors
  }
}

export function loadSavedGhost(): GhostSample[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ghost);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as GhostSample[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGhost(samples: GhostSample[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.ghost, JSON.stringify(samples));
  } catch {
    // ignore storage quota errors
  }
}

export function loadLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.leaderboard);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LeaderboardEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addLeaderboardEntry(entry: LeaderboardEntry): LeaderboardEntry[] {
  const list = loadLeaderboard();
  list.push(entry);
  list.sort((a, b) => a.lapTime - b.lapTime);
  const trimmed = list.slice(0, 25);
  try {
    localStorage.setItem(STORAGE_KEYS.leaderboard, JSON.stringify(trimmed));
  } catch {
    // ignore
  }
  return trimmed;
}
