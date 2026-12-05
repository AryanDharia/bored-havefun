export type CombatDifficulty = 'easy' | 'normal' | 'hard';

export type EnemyArchetype = 'scout' | 'marksman' | 'guardian';

export interface CombatArrow {
  id: number;
  owner: 'player' | 'enemy';
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  angle: number;
  damage: number;
  active: boolean;
}

export interface ArcherEntity {
  id: number;
  isPlayer: boolean;
  x: number;
  y: number; // feet Y on ground or platform
  hp: number;
  maxHp: number;
  aimAngle: number;
  drawPower: number;
  isDrawing: boolean;
  hitFlash: number;
  color: string;
  archetype?: EnemyArchetype;
  // AI-specific state
  aiState?: 'cooldown' | 'drawing';
  aiTimer?: number;
  aiAttackInterval?: number;
  aiDrawDuration?: number;
  aiTargetAngle?: number;
  aiTargetPower?: number;
  aiShotSpread?: number;
  aiPowerJitter?: number;
}

export interface CombatParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface CombatPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
  vy: number;
}

export interface CombatStats {
  bestScore: number;
  bestWave: number;
  totalDefeated: number;
}
