export type BaseballMode = 'classic' | 'homerun' | 'practice';

export type BaseballPhase =
  | 'menu'
  | 'ready'
  | 'windup'
  | 'pitching'
  | 'hit_flight'
  | 'result'
  | 'gameover';

export type PitchType = 'fastball' | 'slowball' | 'curveball' | 'changeup';

export type TimingGrade = 'perfect' | 'good' | 'early' | 'late' | 'miss' | 'strike';

export type HitOutcome = 'single' | 'double' | 'triple' | 'homerun' | 'foul' | 'strike' | 'miss';

export type BatterAnimState =
  | 'idle'
  | 'ready'
  | 'load'
  | 'swing'
  | 'contact'
  | 'follow'
  | 'miss'
  | 'celebrate';

export interface PitchSpec {
  type: PitchType;
  label: string;
  speedMph: number;
  /** Seconds from release (z=0) to home plate (z=1) */
  durationSec: number;
  /** Lateral break in normalized plate coords (-1..1) */
  breakX: number;
  /** Vertical arc/drop offset */
  dropY: number;
  /** Color accent for subtle pitch badge */
  color: string;
}

export interface BallFlight {
  active: boolean;
  /** Progress 0..1 from plate to landing */
  t: number;
  durationSec: number;
  /** Spray angle in radians (0 = dead center, <0 left, >0 right) */
  sprayRad: number;
  /** Horizontal landing offset (-1.3..1.3) */
  targetX: number;
  /** Peak apex height in normalized screen height (0..0.75) */
  apexHeight: number;
  /** Estimated real distance in feet */
  distanceFt: number;
  /** Landing depth 0 (infield) .. 1 (outfield wall) .. 1.35 (upper deck) */
  depthNorm: number;
  outcome: HitOutcome;
  isGrounder: boolean;
}

export interface SwingResult {
  grade: TimingGrade;
  outcome: HitOutcome;
  pointsAwarded: number;
  distanceFt: number;
  timingOffsetMs: number;
  exitVelocityMph: number;
  launchAngleDeg: number;
  label: string;
  sublabel: string;
}

export interface PendingSwingOutcome {
  result: SwingResult;
  flight: BallFlight | null;
  contactTriggered: boolean;
}

export interface BaseballGameState {
  mode: BaseballMode;
  phase: BaseballPhase;
  score: number;
  hits: number;
  homeRuns: number;
  streak: number;
  maxStreak: number;
  strikes: number;
  maxStrikes: number;
  pitchesThrown: number;
  bestDistanceFt: number;
  timeRemainingSec: number;
  difficultyLevel: number;
  currentPitch: PitchSpec;
  /** 0 = mound release, 1 = home plate center */
  ballZ: number;
  ballX: number;
  ballY: number;
  pitchElapsedSec: number;
  phaseTimerSec: number;
  swingTriggered: boolean;
  batterState: BatterAnimState;
  batterAnimProgress: number;
  pitcherProgress: number;
  flight: BallFlight | null;
  pendingSwing: PendingSwingOutcome | null;
  contactFlash: number;
  lastResult: SwingResult | null;
  cameraShake: number;
  crowdExcitement: number;
}

export interface BaseballBestRecords {
  classicScore: number;
  homerunScore: number;
  longestHrFt: number;
}
