export type AirHockeyMode = 'ai' | 'local' | 'practice';
export type AiDifficulty = 'easy' | 'normal' | 'hard';
export type MatchPhase = 'menu' | 'countdown' | 'playing' | 'goal' | 'paused' | 'gameover';
export type PlayerSide = 'p1' | 'p2';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Puck {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  trail: Vec2[];
  lastHitBy: PlayerSide | null;
}

export interface Paddle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  targetX: number;
  targetY: number;
  hitFlash: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface FloatingCallout {
  text: string;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface AirHockeyRecords {
  aiWins: number;
  aiLosses: number;
  localMatches: number;
  fastestPuckKmh: number;
  longestRally: number;
  practiceGoals: number;
}

export interface MatchStats {
  p1Shots: number;
  p2Shots: number;
  p1Saves: number;
  p2Saves: number;
  currentRally: number;
  longestRally: number;
  fastestPuckPx: number;
  practiceGoals: number;
}

export interface PhysicsEvent {
  type: 'paddle_hit' | 'wall_hit' | 'goal' | 'target_hit';
  side?: PlayerSide;
  speed: number;
  x: number;
  y: number;
}

export interface AirHockeyState {
  mode: AirHockeyMode;
  difficulty: AiDifficulty;
  targetScore: number;
  phase: MatchPhase;
  scoreP1: number;
  scoreP2: number;
  lastScorer: PlayerSide | null;
  winner: PlayerSide | null;
  countdownTimer: number;
  goalTimer: number;
  matchElapsedSec: number;
  puck: Puck;
  p1: Paddle;
  p2: Paddle;
  stats: MatchStats;
  particles: Particle[];
  callouts: FloatingCallout[];
  shakeIntensity: number;
  pendingEvents: PhysicsEvent[];
}

export interface AiMemory {
  reactionTimer: number;
  targetX: number;
  targetY: number;
  attackBias: number;
  aimError: number;
}

// Canonical virtual table geometry (portrait orientation for great mobile & desktop framing)
export const TABLE_WIDTH = 520;
export const TABLE_HEIGHT = 820;
export const WALL_THICKNESS = 14;
export const RINK_LEFT = WALL_THICKNESS;
export const RINK_RIGHT = TABLE_WIDTH - WALL_THICKNESS;
export const RINK_TOP = WALL_THICKNESS;
export const RINK_BOTTOM = TABLE_HEIGHT - WALL_THICKNESS;
export const RINK_CENTER_X = TABLE_WIDTH / 2;
export const RINK_CENTER_Y = TABLE_HEIGHT / 2;
export const GOAL_WIDTH = 176;
export const GOAL_LEFT = RINK_CENTER_X - GOAL_WIDTH / 2;
export const GOAL_RIGHT = RINK_CENTER_X + GOAL_WIDTH / 2;
export const GOAL_DEPTH = 26;
export const CORNER_RADIUS = 56;
export const CENTER_CIRCLE_RADIUS = 72;
export const CREASE_RADIUS = 96;
export const PUCK_RADIUS = 20;
export const PADDLE_RADIUS = 32;
export const MAX_PUCK_SPEED = 1180;
export const MIN_WALL_BOUNCE_SPEED = 85;
export const PADDLE_MAX_SPEED = 920;
export const WALL_RESTITUTION = 0.90;
export const PADDLE_RESTITUTION = 0.86;
export const PADDLE_VELOCITY_TRANSFER = 0.68;
export const PUCK_FRICTION_PER_60HZ = 0.9965;
export const GOAL_PAUSE_SEC = 1.35;
export const COUNTDOWN_SEC = 2.4;
export const WINNING_SCORE_OPTIONS = [5, 7, 10] as const;

export function pxPerSecToKmh(speedPx: number): number {
  return Math.round(speedPx * 0.145);
}
