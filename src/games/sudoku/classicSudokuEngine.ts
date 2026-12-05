export type ClassicDifficulty = 'easy' | 'medium' | 'hard';

export const CLASSIC_SIZE = 9;
export const CLASSIC_BOX = 3;
export const CLASSIC_DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export interface ClassicSudokuPuzzle {
  id: string;
  difficulty: ClassicDifficulty | 'custom';
  clues: number[][];
  solution: number[][];
}

export interface ClassicCustomValidation {
  valid: boolean;
  reason?: string;
  solutionCount: number;
  solution: number[][] | null;
}

export function createEmptyClassicGrid(): number[][] {
  return Array.from({ length: CLASSIC_SIZE }, () => Array(CLASSIC_SIZE).fill(0));
}

export function createEmptyClassicNotes(): number[][][] {
  return Array.from({ length: CLASSIC_SIZE }, () =>
    Array.from({ length: CLASSIC_SIZE }, () => [])
  );
}

export function cloneClassicGrid(grid: number[][]): number[][] {
  return grid.map((r) => [...r]);
}

export function cloneClassicNotes(notes: number[][][]): number[][][] {
  return notes.map((r) => r.map((cell) => [...cell]));
}

export function isValidClassicPlacement(
  board: number[][],
  row: number,
  col: number,
  num: number
): boolean {
  if (num < 1 || num > 9) return false;

  for (let i = 0; i < CLASSIC_SIZE; i++) {
    if (i !== col && board[row][i] === num) return false;
    if (i !== row && board[i][col] === num) return false;
  }

  const startRow = Math.floor(row / CLASSIC_BOX) * CLASSIC_BOX;
  const startCol = Math.floor(col / CLASSIC_BOX) * CLASSIC_BOX;
  for (let r = 0; r < CLASSIC_BOX; r++) {
    for (let c = 0; c < CLASSIC_BOX; c++) {
      const nr = startRow + r;
      const nc = startCol + c;
      if ((nr !== row || nc !== col) && board[nr][nc] === num) {
        return false;
      }
    }
  }

  return true;
}

export function findClassicConflicts(board: number[][]): Array<{ row: number; col: number }> {
  const conflicts: Array<{ row: number; col: number }> = [];
  for (let r = 0; r < CLASSIC_SIZE; r++) {
    for (let c = 0; c < CLASSIC_SIZE; c++) {
      const val = board[r][c];
      if (val !== 0 && !isValidClassicPlacement(board, r, c, val)) {
        conflicts.push({ row: r, col: c });
      }
    }
  }
  return conflicts;
}

export function isClassicBoardSolvedValid(board: number[][]): boolean {
  if (board.length !== CLASSIC_SIZE || board.some((r) => r.length !== CLASSIC_SIZE)) {
    return false;
  }
  for (let r = 0; r < CLASSIC_SIZE; r++) {
    for (let c = 0; c < CLASSIC_SIZE; c++) {
      const val = board[r][c];
      if (val < 1 || val > 9 || !isValidClassicPlacement(board, r, c, val)) {
        return false;
      }
    }
  }
  return true;
}

function shuffleDigits(): number[] {
  const arr = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function solveClassicSudoku(
  board: number[][],
  maxSolutions = 2
): { count: number; solutions: number[][][] } {
  const work = cloneClassicGrid(board);
  const solutions: number[][][] = [];

  function findBestCell(): [number, number, number[]] | null {
    let best: [number, number, number[]] | null = null;
    for (let r = 0; r < CLASSIC_SIZE; r++) {
      for (let c = 0; c < CLASSIC_SIZE; c++) {
        if (work[r][c] === 0) {
          const candidates: number[] = [];
          for (let n = 1; n <= 9; n++) {
            if (isValidClassicPlacement(work, r, c, n)) candidates.push(n);
          }
          if (candidates.length === 0) return [r, c, []];
          if (!best || candidates.length < best[2].length) {
            best = [r, c, candidates];
            if (candidates.length === 1) return best;
          }
        }
      }
    }
    return best;
  }

  function backtrack(): void {
    if (solutions.length >= maxSolutions) return;
    const cell = findBestCell();
    if (!cell) {
      solutions.push(cloneClassicGrid(work));
      return;
    }
    const [r, c, candidates] = cell;
    for (const num of candidates) {
      work[r][c] = num;
      backtrack();
      work[r][c] = 0;
      if (solutions.length >= maxSolutions) return;
    }
  }

  backtrack();
  return { count: solutions.length, solutions };
}

export function generateCompleteClassicSudoku(): number[][] {
  const board = createEmptyClassicGrid();

  function fill(): boolean {
    for (let r = 0; r < CLASSIC_SIZE; r++) {
      for (let c = 0; c < CLASSIC_SIZE; c++) {
        if (board[r][c] === 0) {
          for (const num of shuffleDigits()) {
            if (isValidClassicPlacement(board, r, c, num)) {
              board[r][c] = num;
              if (fill()) return true;
              board[r][c] = 0;
            }
          }
          return false;
        }
      }
    }
    return true;
  }

  fill();
  return board;
}

export function generateClassicSudokuPuzzle(
  difficulty: ClassicDifficulty = 'easy'
): ClassicSudokuPuzzle {
  const solution = generateCompleteClassicSudoku();
  const clues = cloneClassicGrid(solution);

  // Target clues: Easy ~44, Medium ~35, Hard ~27
  const targetClues = difficulty === 'easy' ? 44 : difficulty === 'medium' ? 35 : 27;
  const positions: [number, number][] = [];
  for (let r = 0; r < CLASSIC_SIZE; r++) {
    for (let c = 0; c < CLASSIC_SIZE; c++) {
      positions.push([r, c]);
    }
  }
  for (let i = positions.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [positions[i], positions[j]] = [positions[j], positions[i]];
  }

  let currentClues = 81;
  for (const [r, c] of positions) {
    if (currentClues <= targetClues) break;
    const backup = clues[r][c];
    clues[r][c] = 0;
    const check = solveClassicSudoku(clues, 2);
    if (check.count === 1) {
      currentClues--;
    } else {
      clues[r][c] = backup;
    }
  }

  return {
    id: `classic-${difficulty}-${Date.now().toString(36)}`,
    difficulty,
    clues,
    solution,
  };
}

export function validateCustomClassicSudoku(clues: number[][]): ClassicCustomValidation {
  const conflicts = findClassicConflicts(clues);
  if (conflicts.length > 0) {
    return {
      valid: false,
      reason: 'Board has conflicting numbers in the same row, column, or 3×3 box.',
      solutionCount: 0,
      solution: null,
    };
  }

  let clueCount = 0;
  for (let r = 0; r < CLASSIC_SIZE; r++) {
    for (let c = 0; c < CLASSIC_SIZE; c++) {
      if (clues[r][c] > 0) clueCount++;
    }
  }
  if (clueCount < 17) {
    return {
      valid: false,
      reason: `Please place at least 17 clues for a valid 9×9 puzzle (currently ${clueCount}).`,
      solutionCount: 0,
      solution: null,
    };
  }

  const solved = solveClassicSudoku(clues, 2);
  if (solved.count === 0) {
    return {
      valid: false,
      reason: 'No valid solution exists for these clues.',
      solutionCount: 0,
      solution: null,
    };
  }
  if (solved.count > 1) {
    return {
      valid: false,
      reason: 'Multiple solutions exist! Add a few more clues until there is 1 unique solution.',
      solutionCount: solved.count,
      solution: null,
    };
  }

  return {
    valid: true,
    solutionCount: 1,
    solution: solved.solutions[0],
  };
}
