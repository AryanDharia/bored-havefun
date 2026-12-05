export type TankGameMode = 'vs_ai' | 'local_2p';
export type TankAiDifficulty = 'easy' | 'normal' | 'hard';

export interface WallRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MazeGrid {
  cols: number;
  rows: number;
  cellSize: number;
  width: number;
  height: number;
  // horizontalWalls[r][c] = true if wall exists on TOP edge of cell (r, c) (r in 0..rows)
  horizontalWalls: boolean[][];
  // verticalWalls[r][c] = true if wall exists on LEFT edge of cell (r, c) (c in 0..cols)
  verticalWalls: boolean[][];
  walls: WallRect[];
}

export interface TankState {
  id: number;
  name: string;
  x: number;
  y: number;
  angle: number;
  turretAngle: number;
  radius: number;
  hp: number;
  maxHp: number;
  color: string;
  accentColor: string;
  isAi: boolean;
  fireCooldown: number;
  alive: boolean;
  hitFlash: number;
}

export interface BulletState {
  id: number;
  ownerId: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  bouncesLeft: number;
  life: number;
  age: number;
  color: string;
}

export interface TankParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}
