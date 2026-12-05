import type {
  CustomValidationResult,
  MiniSudokuDifficulty,
  MiniSudokuPuzzle,
  SavedMiniSudoku
} from './types';

export const GRID_SIZE = 6;
export const BOX_ROWS = 2; // 2 vertical rows per subgrid
export const BOX_COLS = 3; // 3 horizontal columns per subgrid
export const DIGITS = [1, 2, 3, 4, 5, 6] as const;
export const CUSTOM_MINI_SUDOKU_KEY = 'playbreak_mini_sudoku_custom_v1';

export function createEmptyGrid(): number[][] {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
}

export function createEmptyNotes(): number[][][] {
  return Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => [])
  );
}

export function cloneGrid(grid: number[][]): number[][] {
  return grid.map((r) => [...r]);
}

export function cloneNotes(notes: number[][][]): number[][][] {
  return notes.map((r) => r.map((cell) => [...cell]));
}

export function getBoxIndex(row: number, col: number): number {
  return Math.floor(row / BOX_ROWS) * (GRID_SIZE / BOX_COLS) + Math.floor(col / BOX_COLS);
}

/**
 * Checks whether placing `num` (1..6) at (row, col) is valid according to
 * 6x6 Mini Sudoku rules (row, column, and 3x2 box).
 */
export function isValidPlacement(
  board: number[][],
  row: number,
  col: number,
  num: number
): boolean {
  if (num < 1 || num > 6) return false;

  // Row & Column check
  for (let i = 0; i < GRID_SIZE; i++) {
    if (i !== col && board[row][i] === num) return false;
    if (i !== row && board[i][col] === num) return false;
  }

  // 3x2 Box check (3 rows x 2 cols)
  const startRow = Math.floor(row / BOX_ROWS) * BOX_ROWS;
  const startCol = Math.floor(col / BOX_COLS) * BOX_COLS;
  for (let r = 0; r < BOX_ROWS; r++) {
    for (let c = 0; c < BOX_COLS; c++) {
      const nr = startRow + r;
      const nc = startCol + c;
      if ((nr !== row || nc !== col) && board[nr][nc] === num) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Finds all cells currently violating row, column, or 3x2 box uniqueness.
 */
export function findBoardConflicts(board: number[][]): Array<{ row: number; col: number }> {
  const conflicts: Array<{ row: number; col: number }> = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const val = board[r][c];
      if (val !== 0 && !isValidPlacement(board, r, c, val)) {
        conflicts.push({ row: r, col: c });
      }
    }
  }
  return conflicts;
}

/**
 * Validates that a completed 6x6 board satisfies all 6x6 Sudoku rules.
 */
export function isSolvedBoardValid(board: number[][]): boolean {
  if (board.length !== GRID_SIZE || board.some((r) => r.length !== GRID_SIZE)) {
    return false;
  }
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const val = board[r][c];
      if (val < 1 || val > 6 || !isValidPlacement(board, r, c, val)) {
        return false;
      }
    }
  }
  return true;
}

function shuffleDigits(): number[] {
  const arr = [1, 2, 3, 4, 5, 6];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Generates a randomized valid completed 6x6 Sudoku board with 3x2 boxes.
 */
export function generateCompleteMiniSudoku(): number[][] {
  const board = createEmptyGrid();

  function fill(): boolean {
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (board[r][c] === 0) {
          const candidates = shuffleDigits();
          for (const num of candidates) {
            if (isValidPlacement(board, r, c, num)) {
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

/**
 * Counts solutions up to `limit` (default 2) using MRV (minimum remaining values)
 * backtracking for fast, exact uniqueness verification.
 */
export function countMiniSudokuSolutions(
  board: number[][],
  limit: number = 2
): { count: number; firstSolution?: number[][] } {
  const work = cloneGrid(board);
  if (findBoardConflicts(work).length > 0) {
    return { count: 0 };
  }

  let count = 0;
  let firstSolution: number[][] | undefined;

  function solve(): void {
    if (count >= limit) return;

    // Pick empty cell with fewest valid candidates (MRV heuristic)
    let bestR = -1;
    let bestC = -1;
    let bestCandidates: number[] = [];

    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (work[r][c] === 0) {
          const cands: number[] = [];
          for (const num of DIGITS) {
            if (isValidPlacement(work, r, c, num)) {
              cands.push(num);
            }
          }
          if (cands.length === 0) return; // dead end
          if (bestR === -1 || cands.length < bestCandidates.length) {
            bestR = r;
            bestC = c;
            bestCandidates = cands;
            if (cands.length === 1) break;
          }
        }
      }
      if (bestR !== -1 && bestCandidates.length === 1) break;
    }

    if (bestR === -1) {
      count++;
      if (!firstSolution) {
        firstSolution = cloneGrid(work);
      }
      return;
    }

    for (const num of bestCandidates) {
      work[bestR][bestC] = num;
      solve();
      work[bestR][bestC] = 0;
      if (count >= limit) return;
    }
  }

  solve();
  return { count, firstSolution };
}

/**
 * Generates a unique-solution 6x6 Mini Sudoku puzzle by removing clues from
 * a completed board while verifying uniqueness after every removal.
 */
export function generateMiniSudokuPuzzle(
  difficulty: MiniSudokuDifficulty
): MiniSudokuPuzzle {
  const solution = generateCompleteMiniSudoku();
  const clues = cloneGrid(solution);

  // Target remaining clues: Easy 18-20, Medium 14-16, Hard 10-12
  const targetClues =
    difficulty === 'easy' ? 19 : difficulty === 'medium' ? 15 : 11;

  // Shuffle all 36 cell coordinates
  const coords: Array<{ r: number; c: number }> = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      coords.push({ r, c });
    }
  }
  for (let i = coords.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [coords[i], coords[j]] = [coords[j], coords[i]];
  }

  let currentClues = 36;
  for (const { r, c } of coords) {
    if (currentClues <= targetClues) break;
    const backup = clues[r][c];
    clues[r][c] = 0;

    const { count } = countMiniSudokuSolutions(clues, 2);
    if (count !== 1) {
      clues[r][c] = backup; // Restore clue to preserve unique solution
    } else {
      currentClues--;
    }
  }

  return {
    id: `ms-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: `Mini Sudoku (${difficulty.toUpperCase()})`,
    difficulty,
    clues,
    solution,
    isCustom: false,
    createdAt: Date.now()
  };
}

/**
 * Validates a user-created 6x6 puzzle for conflicts and solution count (0, 1, or 2+).
 */
export function validateCustomMiniSudoku(board: number[][]): CustomValidationResult {
  if (board.length !== GRID_SIZE || board.some((r) => r.length !== GRID_SIZE)) {
    return {
      valid: false,
      status: 'zero',
      solutionCount: 0,
      conflicts: [],
      message: 'Board must be a 6×6 grid (36 cells).'
    };
  }

  const conflicts = findBoardConflicts(board);
  if (conflicts.length > 0) {
    return {
      valid: false,
      status: 'conflict',
      solutionCount: 0,
      conflicts,
      message: `Found ${conflicts.length} conflicting cell(s) in a row, column, or 3×2 box.`
    };
  }

  const { count, firstSolution } = countMiniSudokuSolutions(board, 2);
  if (count === 0) {
    return {
      valid: false,
      status: 'zero',
      solutionCount: 0,
      conflicts: [],
      message: 'Zero solutions: these clues contradict each other. Adjust or remove a clue.'
    };
  }

  if (count > 1) {
    return {
      valid: false,
      status: 'multiple',
      solutionCount: count,
      conflicts: [],
      message: 'Multiple solutions exist. Add a few more clues until there is exactly 1 unique solution.'
    };
  }

  return {
    valid: true,
    status: 'unique',
    solutionCount: 1,
    conflicts: [],
    message: 'Valid puzzle with 1 unique solution!',
    solution: firstSolution
  };
}

// -----------------------------------------------------------------------------
// Challenge URL & Puzzle Code Encoding / Decoding
// -----------------------------------------------------------------------------
interface CompactMiniSudokuPayload {
  v: 1;
  t: string;
  d: MiniSudokuDifficulty;
  c: string; // 36-char string of '0'..'6'
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeMiniSudokuChallenge(
  title: string,
  difficulty: MiniSudokuDifficulty,
  clues: number[][]
): string {
  const flat = clues.map((r) => r.join('')).join('');
  const payload: CompactMiniSudokuPayload = {
    v: 1,
    t: title.trim() || 'Custom 6×6 Sudoku',
    d: difficulty,
    c: flat
  };
  return toBase64Url(JSON.stringify(payload));
}

export function decodeMiniSudokuChallenge(encoded: string): MiniSudokuPuzzle | null {
  try {
    if (!encoded || encoded.length < 8) return null;
    const raw = encoded.trim();
    const json = fromBase64Url(raw);
    const data = JSON.parse(json) as CompactMiniSudokuPayload;

    if (
      data.v !== 1 ||
      typeof data.c !== 'string' ||
      data.c.length !== 36 ||
      !/^[0-6]{36}$/.test(data.c)
    ) {
      return null;
    }

    const clues: number[][] = [];
    for (let r = 0; r < GRID_SIZE; r++) {
      clues.push(
        data.c
          .slice(r * GRID_SIZE, (r + 1) * GRID_SIZE)
          .split('')
          .map((ch) => Number(ch))
      );
    }

    const validation = validateCustomMiniSudoku(clues);
    if (!validation.valid || !validation.solution) return null;

    return {
      id: `ms-challenge-${raw.slice(0, 10)}`,
      title: data.t || 'Shared 6×6 Sudoku',
      difficulty: data.d || 'medium',
      clues,
      solution: validation.solution,
      isCustom: true,
      createdAt: Date.now()
    };
  } catch {
    return null;
  }
}

export function buildMiniSudokuShareUrl(
  title: string,
  difficulty: MiniSudokuDifficulty,
  clues: number[][]
): { url: string; code: string } {
  const code = encodeMiniSudokuChallenge(title, difficulty, clues);
  const url =
    typeof window === 'undefined'
      ? `/#/games/mini-sudoku?c=${code}`
      : `${window.location.origin}/#/games/mini-sudoku?c=${code}`;
  return { url, code };
}

export function extractMiniSudokuChallengeParam(): string | null {
  if (typeof window === 'undefined') return null;

  const hash = window.location.hash;
  const qIdx = hash.indexOf('?');
  if (qIdx !== -1) {
    const params = new URLSearchParams(hash.slice(qIdx + 1));
    const c = params.get('c');
    if (c) return c;
  }

  if (window.location.search) {
    const params = new URLSearchParams(window.location.search);
    const c = params.get('c');
    if (c) return c;
  }

  return null;
}

export function loadSavedMiniSudokus(): SavedMiniSudoku[] {
  try {
    const raw = localStorage.getItem(CUSTOM_MINI_SUDOKU_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveMiniSudokuToStorage(puzzle: MiniSudokuPuzzle): SavedMiniSudoku[] {
  const encoded = encodeMiniSudokuChallenge(puzzle.title, puzzle.difficulty, puzzle.clues);
  const entry: SavedMiniSudoku = {
    id: puzzle.id,
    title: puzzle.title,
    difficulty: puzzle.difficulty,
    clues: puzzle.clues,
    encoded,
    createdAt: puzzle.createdAt
  };
  const existing = loadSavedMiniSudokus().filter((p) => p.encoded !== encoded);
  const next = [entry, ...existing].slice(0, 15);
  try {
    localStorage.setItem(CUSTOM_MINI_SUDOKU_KEY, JSON.stringify(next));
  } catch {
    // storage quota fallback
  }
  return next;
}

export function deleteSavedMiniSudoku(id: string): SavedMiniSudoku[] {
  const next = loadSavedMiniSudokus().filter((p) => p.id !== id);
  try {
    localStorage.setItem(CUSTOM_MINI_SUDOKU_KEY, JSON.stringify(next));
  } catch {
    // storage quota fallback
  }
  return next;
}
