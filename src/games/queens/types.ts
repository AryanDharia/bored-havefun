export type CellMark = 'empty' | 'x' | 'queen';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type GameMode = 'daily' | 'random' | 'custom' | 'challenge';

export type ConflictType = 'row' | 'col' | 'region' | 'adjacent';

export interface ConflictDetail {
  type: ConflictType;
  cells: [number, number][];
  message: string;
}

export interface ValidationResult {
  conflicts: Set<string>;
  conflictDetails: ConflictDetail[];
  rowCounts: number[];
  colCounts: number[];
  regionCounts: number[];
  queenCount: number;
  isSolved: boolean;
}

export interface PuzzleBoard {
  id: string;
  size: number;
  regions: number[][];
  solution: number[];
  palette?: number[];
  mode: GameMode;
  difficulty: Difficulty | 'custom';
  seed?: string;
  title?: string;
  creator?: string;
}

export interface ChallengePayload {
  v: 1;
  n: number;
  r: number[];
  p?: number[];
  t: string;
  c: string;
  time?: number;
  m?: number;
}

export interface QueensStats {
  dailyCompletedDates: string[];
  dailyStreak: number;
  lastDailyDate: string | null;
  bestTimes: Partial<Record<Difficulty | 'daily', number>>;
  totalSolved: number;
}

export interface SavedCustomBoard {
  id: string;
  title: string;
  creator: string;
  size: number;
  regions: number[][];
  palette?: number[];
  solution: number[];
  createdAt: string;
  bestTime?: number;
  bestMistakes?: number;
}
