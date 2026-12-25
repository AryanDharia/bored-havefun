import type {
  ClickOutcome,
  DifficultyConfig,
  ExpiredOutcome,
  GameMode,
  HoleState,
  MoleType,
  WhackGameState,
} from './types';

export const GRID_SIZE = 9; // 3x3 default grid
export const CLASSIC_DURATION_MS = 60_000;
export const SURVIVAL_INITIAL_LIVES = 5;
export const HIT_ANIM_MS = 260;
export const HIDE_ANIM_MS = 180;
export const FEEDBACK_LIFETIME_MS = 650;

export function createEmptyHoles(): HoleState[] {
  return Array.from({ length: GRID_SIZE }, (_, index) => ({
    index,
    mole: null,
    missFlashAt: null,
    hitFlashAt: null,
  }));
}

export function createInitialGameState(mode: GameMode): WhackGameState {
  return {
    mode,
    phase: 'menu',
    holes: createEmptyHoles(),
    score: 0,
    hits: 0,
    misses: 0,
    emptyClicks: 0,
    bombsHit: 0,
    goldenHits: 0,
    fastHits: 0,
    combo: 0,
    maxCombo: 0,
    lives: mode === 'survival' ? SURVIVAL_INITIAL_LIVES : 0,
    maxLives: mode === 'survival' ? SURVIVAL_INITIAL_LIVES : 0,
    timeRemainingMs: mode === 'classic' ? CLASSIC_DURATION_MS : 0,
    elapsedMs: 0,
    difficultyLevel: 1,
    lastSpawnedHole: -1,
    nextMoleId: 1,
    nextFeedbackId: 1,
    reactionTimesMs: [],
    feedbacks: [],
    lastSpawnAt: 0,
    nextSpawnDelayMs: 600,
  };
}

export function getDifficultyConfig(elapsedMs: number, mode: GameMode): DifficultyConfig {
  const seconds = elapsedMs / 1000;

  if (mode === 'practice') {
    return {
      level: 1,
      spawnIntervalMs: 1100,
      minVisibleMs: 1500,
      maxVisibleMs: 2100,
      maxConcurrent: 2,
      weights: {
        normal: 72,
        golden: 14,
        fast: 14,
        bomb: 0,
      },
    };
  }

  if (seconds < 8) {
    return {
      level: 1,
      spawnIntervalMs: 1050,
      minVisibleMs: 1350,
      maxVisibleMs: 1750,
      maxConcurrent: 1,
      weights: { normal: 92, golden: 8, fast: 0, bomb: 0 },
    };
  }
  if (seconds < 18) {
    return {
      level: 2,
      spawnIntervalMs: 900,
      minVisibleMs: 1150,
      maxVisibleMs: 1500,
      maxConcurrent: 2,
      weights: { normal: 74, golden: 10, fast: 16, bomb: 0 },
    };
  }
  if (seconds < 30) {
    return {
      level: 3,
      spawnIntervalMs: 760,
      minVisibleMs: 980,
      maxVisibleMs: 1320,
      maxConcurrent: 2,
      weights: { normal: 60, golden: 10, fast: 18, bomb: 12 },
    };
  }
  if (seconds < 45) {
    return {
      level: 4,
      spawnIntervalMs: 640,
      minVisibleMs: 840,
      maxVisibleMs: 1180,
      maxConcurrent: 3,
      weights: { normal: 52, golden: 11, fast: 22, bomb: 15 },
    };
  }
  if (seconds < 65) {
    return {
      level: 5,
      spawnIntervalMs: 540,
      minVisibleMs: 740,
      maxVisibleMs: 1040,
      maxConcurrent: 3,
      weights: { normal: 46, golden: 12, fast: 25, bomb: 17 },
    };
  }
  return {
    level: 6,
    spawnIntervalMs: 460,
    minVisibleMs: 640,
    maxVisibleMs: 920,
    maxConcurrent: 3,
    weights: { normal: 40, golden: 12, fast: 28, bomb: 20 },
  };
}

export function getComboMultiplier(combo: number): number {
  if (combo >= 15) return 5;
  if (combo >= 10) return 4;
  if (combo >= 6) return 3;
  if (combo >= 3) return 2;
  return 1;
}

export function calculateAccuracy(hits: number, emptyClicks: number, misses: number): number {
  const total = hits + emptyClicks + misses;
  if (total <= 0) return 0;
  return Math.round((hits / total) * 100);
}

export function getAverageReactionMs(reactionTimesMs: number[]): number {
  if (reactionTimesMs.length === 0) return 0;
  const sum = reactionTimesMs.reduce((acc, v) => acc + v, 0);
  return Math.round(sum / reactionTimesMs.length);
}

export function selectMoleType(
  weights: DifficultyConfig['weights'],
  rng: () => number = Math.random,
): MoleType {
  const total = weights.normal + weights.golden + weights.fast + weights.bomb;
  if (total <= 0) return 'normal';
  let roll = rng() * total;
  if (roll < weights.normal) return 'normal';
  roll -= weights.normal;
  if (roll < weights.golden) return 'golden';
  roll -= weights.golden;
  if (roll < weights.fast) return 'fast';
  return 'bomb';
}

export function pickAvailableHole(
  holes: HoleState[],
  lastSpawnedHole: number,
  rng: () => number = Math.random,
): number {
  const empty = holes.filter((h) => h.mole === null).map((h) => h.index);
  if (empty.length === 0) return -1;
  const preferred = empty.length > 1 ? empty.filter((i) => i !== lastSpawnedHole) : empty;
  return preferred[Math.floor(rng() * preferred.length)];
}

export function countActiveUpMoles(holes: HoleState[]): number {
  let count = 0;
  for (const h of holes) {
    if (h.mole && h.mole.animPhase === 'up' && !h.mole.hitProcessed) count++;
  }
  return count;
}

export function getVisibleDurationForType(
  type: MoleType,
  config: DifficultyConfig,
  rng: () => number = Math.random,
): number {
  const base =
    config.minVisibleMs + rng() * Math.max(0, config.maxVisibleMs - config.minVisibleMs);
  switch (type) {
    case 'fast':
      return Math.round(Math.max(460, base * 0.62));
    case 'golden':
      return Math.round(Math.max(540, base * 0.72));
    case 'bomb':
      return Math.round(base * 0.95);
    default:
      return Math.round(base);
  }
}

export function spawnMole(
  state: WhackGameState,
  holeIndex: number,
  type: MoleType,
  now: number,
  durationMs: number,
): boolean {
  if (state.phase !== 'playing') return false;
  const hole = state.holes[holeIndex];
  if (!hole || hole.mole !== null) return false;

  hole.mole = {
    id: state.nextMoleId++,
    type,
    spawnedAt: now,
    durationMs,
    animPhase: 'up',
    hitProcessed: false,
    timeoutProcessed: false,
    clearAt: null,
  };
  state.lastSpawnedHole = holeIndex;
  return true;
}

function pushFeedback(
  state: WhackGameState,
  holeIndex: number,
  label: string,
  tone: 'normal' | 'golden' | 'fast' | 'bomb' | 'miss',
  now: number,
): void {
  state.feedbacks.push({
    id: state.nextFeedbackId++,
    holeIndex,
    label,
    tone,
    createdAt: now,
  });
  if (state.feedbacks.length > 18) {
    state.feedbacks.splice(0, state.feedbacks.length - 18);
  }
}

export function processHoleClick(
  state: WhackGameState,
  holeIndex: number,
  now: number,
): ClickOutcome {
  if (state.phase !== 'playing') {
    return {
      outcome: 'ignored',
      pointsDelta: 0,
      livesDelta: 0,
      combo: state.combo,
      multiplier: getComboMultiplier(state.combo),
      reactionMs: null,
      comboMilestone: false,
      gameOver: state.phase === 'gameover',
    };
  }

  const hole = state.holes[holeIndex];
  if (!hole) {
    return {
      outcome: 'ignored',
      pointsDelta: 0,
      livesDelta: 0,
      combo: state.combo,
      multiplier: getComboMultiplier(state.combo),
      reactionMs: null,
      comboMilestone: false,
      gameOver: false,
    };
  }

  const mole = hole.mole;

  // Empty hole or already-retracting/hit mole
  if (!mole || mole.hitProcessed || mole.animPhase !== 'up') {
    if (state.mode !== 'practice') {
      state.emptyClicks += 1;
      state.combo = 0;
      hole.missFlashAt = now;
      let livesDelta = 0;
      if (state.mode === 'survival') {
        state.lives = Math.max(0, state.lives - 1);
        livesDelta = -1;
        pushFeedback(state, holeIndex, '-1 LIFE', 'miss', now);
        if (state.lives === 0) {
          state.phase = 'gameover';
        }
      } else {
        pushFeedback(state, holeIndex, 'MISS', 'miss', now);
      }
      return {
        outcome: 'empty',
        pointsDelta: 0,
        livesDelta,
        combo: state.combo,
        multiplier: 1,
        reactionMs: null,
        comboMilestone: false,
        gameOver: state.phase === 'gameover',
      };
    }

    hole.missFlashAt = now;
    pushFeedback(state, holeIndex, 'EMPTY', 'miss', now);
    return {
      outcome: 'empty',
      pointsDelta: 0,
      livesDelta: 0,
      combo: state.combo,
      multiplier: 1,
      reactionMs: null,
      comboMilestone: false,
      gameOver: false,
    };
  }

  // Mark mole hit immediately to prevent duplicate clicks/touches
  mole.hitProcessed = true;
  mole.animPhase = 'hit';
  mole.clearAt = now + HIT_ANIM_MS;
  hole.hitFlashAt = now;

  const reactionMs = Math.max(40, Math.round(now - mole.spawnedAt));

  if (mole.type === 'bomb') {
    state.bombsHit += 1;
    state.combo = 0;
    let pointsDelta = 0;
    let livesDelta = 0;

    if (state.mode === 'classic') {
      const nextScore = Math.max(0, state.score - 30);
      pointsDelta = nextScore - state.score;
      state.score = nextScore;
      pushFeedback(state, holeIndex, '-30 BOOM', 'bomb', now);
    } else if (state.mode === 'survival') {
      state.lives = Math.max(0, state.lives - 1);
      livesDelta = -1;
      pushFeedback(state, holeIndex, 'BOOM! -1♥', 'bomb', now);
      if (state.lives === 0) {
        state.phase = 'gameover';
      }
    } else {
      pushFeedback(state, holeIndex, 'BOOM', 'bomb', now);
    }

    return {
      outcome: 'bomb',
      pointsDelta,
      livesDelta,
      combo: state.combo,
      multiplier: 1,
      reactionMs,
      comboMilestone: false,
      gameOver: state.phase === 'gameover',
    };
  }

  // Valid friendly mole hit (normal, golden, fast)
  state.hits += 1;
  state.combo += 1;
  if (state.combo > state.maxCombo) state.maxCombo = state.combo;
  state.reactionTimesMs.push(reactionMs);
  if (state.reactionTimesMs.length > 200) state.reactionTimesMs.shift();

  const multiplier = getComboMultiplier(state.combo);
  let basePts = 10;
  let outcome: 'hit' | 'golden' | 'fast' = 'hit';
  let tone: 'normal' | 'golden' | 'fast' = 'normal';

  if (mole.type === 'golden') {
    basePts = 50;
    outcome = 'golden';
    tone = 'golden';
    state.goldenHits += 1;
  } else if (mole.type === 'fast') {
    basePts = 25;
    outcome = 'fast';
    tone = 'fast';
    state.fastHits += 1;
  }

  const pointsDelta = basePts * multiplier;
  state.score += pointsDelta;

  const comboMilestone = state.combo > 0 && state.combo % 5 === 0;
  const label =
    mole.type === 'golden'
      ? `+${pointsDelta} GOLD!`
      : mole.type === 'fast'
        ? `+${pointsDelta} ZAP!`
        : `+${pointsDelta}`;
  pushFeedback(state, holeIndex, label, tone, now);

  return {
    outcome,
    pointsDelta,
    livesDelta: 0,
    combo: state.combo,
    multiplier,
    reactionMs,
    comboMilestone,
    gameOver: false,
  };
}

export function processExpiredMoles(state: WhackGameState, now: number): ExpiredOutcome {
  let missedCount = 0;
  let livesLost = 0;
  const missedHoles: number[] = [];

  for (const hole of state.holes) {
    const mole = hole.mole;
    if (!mole) continue;

    // Clean up moles whose hit/hide animation finished
    if (mole.clearAt !== null && now >= mole.clearAt) {
      hole.mole = null;
      continue;
    }

    // Expire moles that stayed up past their visible duration
    if (
      state.phase === 'playing' &&
      mole.animPhase === 'up' &&
      !mole.hitProcessed &&
      !mole.timeoutProcessed &&
      now >= mole.spawnedAt + mole.durationMs
    ) {
      mole.timeoutProcessed = true;
      mole.animPhase = 'hiding';
      mole.clearAt = now + HIDE_ANIM_MS;

      if (mole.type !== 'bomb') {
        missedCount += 1;
        missedHoles.push(hole.index);
        if (state.mode !== 'practice') {
          state.misses += 1;
          state.combo = 0;
          hole.missFlashAt = now;
          if (state.mode === 'survival') {
            state.lives = Math.max(0, state.lives - 1);
            livesLost += 1;
            pushFeedback(state, hole.index, 'ESCAPED -1♥', 'miss', now);
            if (state.lives === 0) {
              state.phase = 'gameover';
            }
          } else {
            pushFeedback(state, hole.index, 'MISSED', 'miss', now);
          }
        }
      }
    }
  }

  // Prune old floating popups and flashes
  state.feedbacks = state.feedbacks.filter((f) => now - f.createdAt < FEEDBACK_LIFETIME_MS);
  for (const hole of state.holes) {
    if (hole.missFlashAt !== null && now - hole.missFlashAt > 360) hole.missFlashAt = null;
    if (hole.hitFlashAt !== null && now - hole.hitFlashAt > 260) hole.hitFlashAt = null;
  }

  return {
    missedCount,
    livesLost,
    missedHoles,
    gameOver: state.phase === 'gameover',
  };
}

export function stepGameTimer(state: WhackGameState, dtMs: number): boolean {
  if (state.phase !== 'playing') return false;
  state.elapsedMs += dtMs;
  const config = getDifficultyConfig(state.elapsedMs, state.mode);
  state.difficultyLevel = config.level;

  if (state.mode === 'classic') {
    state.timeRemainingMs = Math.max(0, state.timeRemainingMs - dtMs);
    if (state.timeRemainingMs <= 0) {
      state.phase = 'gameover';
      return true;
    }
  }
  return false;
}
