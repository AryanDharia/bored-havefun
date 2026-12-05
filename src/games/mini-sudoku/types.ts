export type MiniSudokuDifficulty = 'easy' | 'medium' | 'hard';

export type SolutionStatus = 'zero' | 'unique' | 'multiple' | 'conflict';

export interface MiniSudokuPuzzle {
  id: string;
  title: string;
  difficulty: MiniSudokuDifficulty;
  clues: number[][]; // 6x6 grid (0 = empty, 1..6 = clue)
  solution: number[][]; // 6x6 solved grid
  isCustom: boolean;
  createdAt: number;
}

export interface CustomValidationResult {
  valid: boolean;
  status: SolutionStatus;
  solutionCount: number; // 0, 1, or 2 (meaning 2+)
  conflicts: Array<{ row: number; col: number }>;
  message: string;
  solution?: number[][];
}

export interface SavedMiniSudoku {
  id: string;
  title: string;
  difficulty: MiniSudokuDifficulty;
  clues: number[][];
  encoded: string;
  createdAt: number;
}

export interface HistorySnapshot {
  grid: number[][];
  notes: number[][][];
}
