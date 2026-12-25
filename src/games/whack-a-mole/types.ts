export type GameMode = 'classic' | 'survival' | 'practice';

export type GamePhase = 'menu' | 'countdown' | 'playing' | 'paused' | 'gameover';

export type MoleType = 'normal' | 'golden' | 'fast' | 'bomb';

export type MoleAnimPhase = 'up' | 'hit' | 'hiding';

export interface ActiveMole {
  id: number;
  type: MoleType;
  spawnedAt: number;
  durationMs: number;
  animPhase: MoleAnimPhase;
  hitProcessed: boolean;
  timeoutProcessed: boolean;
  /** Used to clear hit/hiding visual shortly after disappearing */
  clearAt: number | null;
}

export interface FloatingFeedback {
  id: number;
  holeIndex: number;
  label: string;
  tone: 'normal' | 'golden' | 'fast' | 'bomb' | 'miss';
  createdAt: number;
}

export interface HoleState {
  index: number;
  mole: ActiveMole | null;
  missFlashAt: number | null;
  hitFlashAt: number | null;
}

export interface DifficultyConfig {
  level: number;
  spawnIntervalMs: number;
  minVisibleMs: number;
  maxVisibleMs: number;
  maxConcurrent: number;
  weights: {
    normal: number;
    golden: number;
    fast: number;
    bomb: number;
  };
}

export interface WhackGameState {
  mode: GameMode;
  phase: GamePhase;
  holes: HoleState[];
  score: number;
  hits: number;
  misses: number;
  emptyClicks: number;
  bombsHit: number;
  goldenHits: number;
  fastHits: number;
  combo: number;
  maxCombo: number;
  lives: number;
  maxLives: number;
  timeRemainingMs: number;
  elapsedMs: number;
  difficultyLevel: number;
  lastSpawnedHole: number;
  nextMoleId: number;
  nextFeedbackId: number;
  reactionTimesMs: number[];
  feedbacks: FloatingFeedback[];
  lastSpawnAt: number;
  nextSpawnDelayMs: number;
}

export interface ClickOutcome {
  outcome: 'hit' | 'golden' | 'fast' | 'bomb' | 'empty' | 'ignored';
  pointsDelta: number;
  livesDelta: number;
  combo: number;
  multiplier: number;
  reactionMs: number | null;
  comboMilestone: boolean;
  gameOver: boolean;
}

export interface ExpiredOutcome {
  missedCount: number;
  livesLost: number;
  missedHoles: number[];
  gameOver: boolean;
}

export interface ModeBestScores {
  classic: number;
  survival: number;
  practice: number;
}
