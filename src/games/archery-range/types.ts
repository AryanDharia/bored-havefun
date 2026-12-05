export type ArcheryMode = 'classic' | 'distance' | 'moving' | 'challenges' | 'pass_and_play';

export interface ArrowState {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  angle: number;
  active: boolean;
}

export interface TargetConfig {
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  radius: number;
  moveAmpY: number;
  moveSpeedY: number;
  moveAmpX: number;
  moveSpeedX: number;
  phase: number;
}

export interface StuckArrow {
  offsetX: number;
  offsetY: number;
  angle: number;
  points: number;
  ringName: string;
  attachedToTarget: boolean;
  worldX: number;
  worldY: number;
}

export interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
  vy: number;
}

export interface HitParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface HitResult {
  hit: boolean;
  hitX: number;
  hitY: number;
  offsetY: number;
  normalizedDist: number;
  points: number;
  ringName: string;
  isBullseye: boolean;
}

export interface ChallengeDef {
  id: number;
  title: string;
  description: string;
  arrows: number;
  targetScore: number;
  targetRadius: number;
  distanceX: number;
  targetY: number;
  moveAmpY: number;
  moveSpeedY: number;
  moveAmpX: number;
  moveSpeedX: number;
  windMin: number;
  windMax: number;
  minBullseyes?: number;
}

export interface ArcheryStats {
  bestScores: Record<'classic' | 'distance' | 'moving', number>;
  bestAccuracy: number;
  longestBullseyeStreak: number;
  unlockedChallenge: number;
  challengeBestScores: Record<number, number>;
  totalArrowsShot: number;
  totalHits: number;
}

export interface ShotRecord {
  arrowNumber: number;
  playerIndex: number;
  points: number;
  ringName: string;
  isBullseye: boolean;
}
