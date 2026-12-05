export type WordSearchDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

export type WordDirection = 'E' | 'W' | 'S' | 'N' | 'SE' | 'NW' | 'SW' | 'NE';

export interface GridCoord {
  row: number;
  col: number;
}

export interface PlacedWord {
  word: string;
  start: GridCoord;
  end: GridCoord;
  cells: GridCoord[];
  direction: WordDirection;
  colorIndex: number;
}

export interface PuzzleConfig {
  title: string;
  gridSize: number;
  difficulty: WordSearchDifficulty;
  allowDiagonal: boolean;
  allowBackward: boolean;
  words: string[];
  isCustom?: boolean;
  categoryLabel?: string;
}

export interface GeneratedPuzzle {
  id: string;
  title: string;
  gridSize: number;
  difficulty: WordSearchDifficulty;
  allowDiagonal: boolean;
  allowBackward: boolean;
  grid: string[][];
  placements: PlacedWord[];
  isCustom: boolean;
  categoryLabel?: string;
  createdAt: number;
}

export interface ValidationResult {
  valid: boolean;
  cleanedWords: string[];
  errors: string[];
  recommendedGridSize?: number;
}

export interface GeneratePuzzleResult {
  ok: boolean;
  puzzle?: GeneratedPuzzle;
  error?: string;
  recommendedGridSize?: number;
}

export interface SavedCustomPuzzle {
  id: string;
  title: string;
  gridSize: number;
  difficulty: WordSearchDifficulty;
  allowDiagonal: boolean;
  allowBackward: boolean;
  words: string[];
  encoded: string;
  createdAt: number;
}
