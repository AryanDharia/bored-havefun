import type {
  BallFlight,
  BaseballGameState,
  BaseballMode,
  HitOutcome,
  PitchSpec,
  PitchType,
  SwingResult,
  TimingGrade,
} from './types';

export const CLASSIC_MAX_STRIKES = 3;
export const HOMERUN_DURATION_SEC = 60;
export const PLATE_TARGET_Z = 1.0;

const BASE_PITCHES: Record<PitchType, Omit<PitchSpec, 'type'>> = {
  fastball: {
    label: 'Fastball',
    speedMph: 94,
    durationSec: 0.72,
    breakX: 0.02,
    dropY: 0.02,
    color: '#ef4444',
  },
  slowball: {
    label: 'Slowball',
    speedMph: 66,
    durationSec: 1.08,
    breakX: -0.02,
    dropY: 0.06,
    color: '#22c55e',
  },
  curveball: {
    label: 'Curveball',
    speedMph: 78,
    durationSec: 0.90,
    breakX: 0.24,
    dropY: 0.14,
    color: '#38bdf8',
  },
  changeup: {
    label: 'Changeup',
    speedMph: 81,
    durationSec: 0.87,
    breakX: -0.14,
    dropY: 0.11,
    color: '#f59e0b',
  },
};

export function getDifficultyLevel(pitchesThrown: number, hits: number): number {
  const progress = Math.floor((pitchesThrown + hits * 0.5) / 5);
  return Math.max(1, Math.min(6, 1 + progress));
}

export function createPitchSpec(
  level: number,
  forcedType?: PitchType,
  rng: () => number = Math.random,
): PitchSpec {
  let type: PitchType;
  if (forcedType) {
    type = forcedType;
  } else {
    const roll = rng();
    if (level === 1) {
      type = roll < 0.55 ? 'slowball' : 'fastball';
    } else if (level === 2) {
      type = roll < 0.35 ? 'fastball' : roll < 0.7 ? 'slowball' : 'changeup';
    } else {
      type =
        roll < 0.32
          ? 'fastball'
          : roll < 0.52
            ? 'slowball'
            : roll < 0.78
              ? 'curveball'
              : 'changeup';
    }
  }

  const base = BASE_PITCHES[type];
  const speedScale = 1 + (level - 1) * 0.045;
  const breakFlip = type === 'curveball' && rng() < 0.5 ? -1 : 1;

  return {
    type,
    label: base.label,
    speedMph: Math.round(base.speedMph * (1 + (level - 1) * 0.025)),
    durationSec: Math.max(0.54, base.durationSec / speedScale),
    breakX: base.breakX * breakFlip,
    dropY: base.dropY,
    color: base.color,
  };
}

export function createInitialBaseballState(mode: BaseballMode): BaseballGameState {
  const firstPitch = createPitchSpec(1, 'slowball');
  return {
    mode,
    phase: 'menu',
    score: 0,
    hits: 0,
    homeRuns: 0,
    streak: 0,
    maxStreak: 0,
    strikes: 0,
    maxStrikes: mode === 'classic' ? CLASSIC_MAX_STRIKES : 0,
    pitchesThrown: 0,
    bestDistanceFt: 0,
    timeRemainingSec: mode === 'homerun' ? HOMERUN_DURATION_SEC : 0,
    difficultyLevel: 1,
    currentPitch: firstPitch,
    ballZ: 0,
    ballX: 0,
    ballY: 0,
    pitchElapsedSec: 0,
    phaseTimerSec: 0,
    swingTriggered: false,
    batterState: 'idle',
    batterAnimProgress: 0,
    pitcherProgress: 0,
    flight: null,
    pendingSwing: null,
    contactFlash: 0,
    lastResult: null,
    cameraShake: 0,
    crowdExcitement: 0,
  };
}

export function computeBallPosition(
  pitch: PitchSpec,
  zRaw: number,
): { z: number; x: number; y: number } {
  const z = Math.max(0, Math.min(1.35, zRaw));
  const lateFactor = z * z;
  const x = pitch.breakX * lateFactor;
  // Subtle parabolic drop + gentle upward arc on slowballs
  const arc = pitch.type === 'slowball' ? -Math.sin(Math.min(1, z) * Math.PI) * 0.14 : 0;
  const y = arc + pitch.dropY * lateFactor;
  return { z, x, y };
}

export function evaluateSwingTiming(
  ballZ: number,
  pitch: PitchSpec,
  mode: BaseballMode,
  currentStreak: number,
): { result: SwingResult; flight: BallFlight | null } {
  // Negative = early (ball hasn't reached plate z=1.0), Positive = late (ball passed plate)
  const diffZ = ballZ - PLATE_TARGET_Z;
  const timingOffsetMs = Math.round(diffZ * pitch.durationSec * 1000);
  const absDiff = Math.abs(diffZ);

  // Miss window
  if (absDiff > 0.21) {
    return {
      result: {
        grade: 'miss',
        outcome: 'miss',
        pointsAwarded: 0,
        distanceFt: 0,
        timingOffsetMs,
        exitVelocityMph: 0,
        launchAngleDeg: 0,
        label: 'MISS!',
        sublabel: diffZ < 0 ? 'Too early' : 'Too late',
      },
      flight: null,
    };
  }

  let grade: TimingGrade;
  let outcome: HitOutcome;
  let exitVelocityMph: number;
  let launchAngleDeg: number;
  let sprayRad: number;
  let distanceFt: number;
  let isGrounder = false;

  if (absDiff <= 0.05) {
    grade = 'perfect';
    exitVelocityMph = Math.round(108 + (pitch.speedMph - 65) * 0.25);
    launchAngleDeg = 27;
    sprayRad = diffZ * 1.4;
    distanceFt = Math.round(415 + (0.05 - absDiff) * 1100);
    outcome = 'homerun';
  } else if (absDiff <= 0.105) {
    grade = 'good';
    exitVelocityMph = Math.round(92 + (pitch.speedMph - 65) * 0.22);
    launchAngleDeg = diffZ < 0 ? 22 : 17;
    sprayRad = diffZ * 2.8;
    distanceFt = Math.round(285 + (0.105 - absDiff) * 1900);
    outcome = distanceFt >= 380 ? 'homerun' : distanceFt >= 320 ? 'triple' : 'double';
  } else if (absDiff <= 0.155) {
    grade = diffZ < 0 ? 'early' : 'late';
    exitVelocityMph = 76;
    launchAngleDeg = diffZ < 0 ? 11 : 14;
    sprayRad = diffZ < 0 ? -0.52 : 0.52;
    distanceFt = Math.round(150 + (0.155 - absDiff) * 1500);
    outcome = distanceFt >= 205 ? 'double' : 'single';
    isGrounder = launchAngleDeg < 13;
  } else {
    // Very early or very late: foul ball
    grade = diffZ < 0 ? 'early' : 'late';
    exitVelocityMph = 68;
    launchAngleDeg = 32;
    sprayRad = diffZ < 0 ? -0.98 : 0.98;
    distanceFt = 115;
    outcome = 'foul';
  }

  const nextStreak = outcome === 'foul' ? currentStreak : currentStreak + 1;
  const comboMult = Math.min(4, 1 + Math.floor(nextStreak / 3));

  let basePts = 0;
  let label = '';
  if (outcome === 'homerun') {
    basePts = grade === 'perfect' ? 250 : 200;
    label = grade === 'perfect' ? 'PERFECT! HOME RUN!' : 'HOME RUN!';
  } else if (outcome === 'triple') {
    basePts = 120;
    label = grade === 'good' ? 'GOOD HIT! TRIPLE!' : 'TRIPLE!';
  } else if (outcome === 'double') {
    basePts = 75;
    label = grade === 'good' ? 'GOOD HIT! DOUBLE!' : grade === 'early' ? 'EARLY! DOUBLE!' : 'LATE! DOUBLE!';
  } else if (outcome === 'single') {
    basePts = 40;
    label = grade === 'early' ? 'EARLY! SINGLE!' : 'LATE! SINGLE!';
  } else {
    basePts = 0;
    label = 'FOUL!';
  }

  const pointsAwarded =
    mode === 'practice'
      ? 0
      : mode === 'homerun'
        ? outcome === 'homerun'
          ? basePts
          : 0
        : basePts * comboMult;

  const depthNorm = Math.min(1.38, distanceFt / 390);
  const targetX = Math.max(-1.25, Math.min(1.25, Math.sin(sprayRad) * depthNorm * 1.15));
  const apexHeight =
    outcome === 'homerun'
      ? 0.56
      : isGrounder
        ? 0.08
        : outcome === 'foul'
          ? 0.36
          : 0.32;

  const flight: BallFlight = {
    active: true,
    t: 0,
    durationSec: outcome === 'homerun' ? 2.1 : isGrounder ? 1.15 : 1.5,
    sprayRad,
    targetX,
    apexHeight,
    distanceFt,
    depthNorm,
    outcome,
    isGrounder,
  };

  return {
    result: {
      grade,
      outcome,
      pointsAwarded,
      distanceFt,
      timingOffsetMs,
      exitVelocityMph,
      launchAngleDeg,
      label,
      sublabel:
        outcome === 'foul'
          ? diffZ < 0
            ? 'Pulled foul left'
            : 'Pushed foul right'
          : `${distanceFt} ft · ${exitVelocityMph} mph`,
    },
    flight,
  };
}

export function createCalledStrikeResult(): SwingResult {
  return {
    grade: 'strike',
    outcome: 'strike',
    pointsAwarded: 0,
    distanceFt: 0,
    timingOffsetMs: 0,
    exitVelocityMph: 0,
    launchAngleDeg: 0,
    label: 'STRIKE!',
    sublabel: 'Called strike looking',
  };
}

export function applySwingResultToState(
  state: BaseballGameState,
  result: SwingResult,
  flight: BallFlight | null,
): void {
  state.lastResult = result;
  state.flight = flight;

  if (result.outcome === 'strike' || result.outcome === 'miss') {
    state.streak = 0;
    state.phase = 'result';
    state.phaseTimerSec = 1.05;
    if (state.mode === 'classic') {
      state.strikes += 1;
      if (state.strikes >= state.maxStrikes) {
        state.phase = 'gameover';
      }
    }
    return;
  }

  if (result.outcome === 'foul') {
    state.phase = 'hit_flight';
    return;
  }

  // Valid fair hit
  state.hits += 1;
  state.streak += 1;
  if (state.streak > state.maxStreak) state.maxStreak = state.streak;
  if (result.distanceFt > state.bestDistanceFt) state.bestDistanceFt = result.distanceFt;
  state.score += result.pointsAwarded;

  if (result.outcome === 'homerun') {
    state.homeRuns += 1;
    state.cameraShake = 1.0;
    state.crowdExcitement = 1.0;
  } else {
    state.cameraShake = result.grade === 'perfect' ? 0.65 : 0.35;
    state.crowdExcitement = 0.65;
  }
  state.phase = 'hit_flight';
}
