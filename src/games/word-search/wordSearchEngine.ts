import type {
  GeneratedPuzzle,
  GeneratePuzzleResult,
  GridCoord,
  PlacedWord,
  PuzzleConfig,
  SavedCustomPuzzle,
  ValidationResult,
  WordDirection,
  WordSearchDifficulty
} from './types';

export const CUSTOM_STORAGE_KEY = 'playbreak_word_search_custom_v1';

export const DIRECTION_DELTAS: Record<WordDirection, { dr: number; dc: number }> = {
  E: { dr: 0, dc: 1 },
  W: { dr: 0, dc: -1 },
  S: { dr: 1, dc: 0 },
  N: { dr: -1, dc: 0 },
  SE: { dr: 1, dc: 1 },
  NW: { dr: -1, dc: -1 },
  SW: { dr: 1, dc: -1 },
  NE: { dr: -1, dc: 1 }
};

export const FOUND_WORD_COLORS = [
  { bg: 'bg-emerald-500/25', border: 'border-emerald-400/70', text: 'text-emerald-200', badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  { bg: 'bg-sky-500/25', border: 'border-sky-400/70', text: 'text-sky-200', badge: 'bg-sky-500/20 text-sky-300 border-sky-500/40' },
  { bg: 'bg-amber-500/25', border: 'border-amber-400/70', text: 'text-amber-200', badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  { bg: 'bg-violet-500/25', border: 'border-violet-400/70', text: 'text-violet-200', badge: 'bg-violet-500/20 text-violet-300 border-violet-500/40' },
  { bg: 'bg-rose-500/25', border: 'border-rose-400/70', text: 'text-rose-200', badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
  { bg: 'bg-cyan-500/25', border: 'border-cyan-400/70', text: 'text-cyan-200', badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' },
  { bg: 'bg-lime-500/25', border: 'border-lime-400/70', text: 'text-lime-200', badge: 'bg-lime-500/20 text-lime-300 border-lime-500/40' },
  { bg: 'bg-fuchsia-500/25', border: 'border-fuchsia-400/70', text: 'text-fuchsia-200', badge: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40' }
];

export function getAllowedDirections(allowDiagonal: boolean, allowBackward: boolean): WordDirection[] {
  const dirs: WordDirection[] = ['E', 'S'];
  if (allowBackward) {
    dirs.push('W', 'N');
  }
  if (allowDiagonal) {
    dirs.push('SE', 'SW');
    if (allowBackward) {
      dirs.push('NW', 'NE');
    }
  }
  return dirs;
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Validates custom word search inputs before puzzle generation.
 */
export function validateCustomPuzzleInput(
  rawWords: string[],
  gridSize: number
): ValidationResult {
  const errors: string[] = [];
  const seen = new Set<string>();
  const cleanedWords: string[] = [];

  if (gridSize < 6 || gridSize > 16) {
    errors.push('Grid size must be between 6×6 and 16×16.');
  }

  let emptyCount = 0;
  let longestWordLen = 0;
  const duplicates: string[] = [];
  const tooLongWords: string[] = [];
  const invalidCharWords: string[] = [];
  const tooShortWords: string[] = [];

  for (const raw of rawWords) {
    const trimmed = raw.trim().toUpperCase();
    if (!trimmed) {
      emptyCount++;
      continue;
    }
    if (!/^[A-Z]+$/.test(trimmed)) {
      invalidCharWords.push(raw.trim());
      continue;
    }
    if (trimmed.length < 2) {
      tooShortWords.push(trimmed);
      continue;
    }
    if (seen.has(trimmed)) {
      duplicates.push(trimmed);
      continue;
    }
    seen.add(trimmed);
    cleanedWords.push(trimmed);
    if (trimmed.length > longestWordLen) {
      longestWordLen = trimmed.length;
    }
    if (trimmed.length > gridSize) {
      tooLongWords.push(trimmed);
    }
  }

  if (emptyCount > 0 && cleanedWords.length === 0) {
    errors.push('Please enter at least 2 non-empty words.');
  } else if (emptyCount > 0) {
    errors.push('Remove or fill empty word entries.');
  }

  if (invalidCharWords.length > 0) {
    errors.push(`Only letters A–Z are allowed (invalid: ${invalidCharWords.slice(0, 3).join(', ')}).`);
  }
  if (tooShortWords.length > 0) {
    errors.push(`Words must be at least 2 letters long (${tooShortWords.join(', ')}).`);
  }
  if (duplicates.length > 0) {
    errors.push(`Duplicate words found: ${duplicates.join(', ')}.`);
  }
  if (tooLongWords.length > 0) {
    errors.push(
      `Words longer than the ${gridSize}×${gridSize} grid: ${tooLongWords.join(', ')}.`
    );
  }
  if (cleanedWords.length < 2 && errors.length === 0) {
    errors.push('Add at least 2 words to generate a puzzle.');
  }

  const totalCells = gridSize * gridSize;
  const totalLetters = cleanedWords.reduce((sum, w) => sum + w.length, 0);
  // Theoretical hard limit + practical packing headroom check
  const maxRecommendedLetters = Math.floor(totalCells * 0.85);
  let recommendedGridSize: number | undefined;

  if (tooLongWords.length > 0) {
    recommendedGridSize = Math.min(16, Math.max(gridSize + 2, longestWordLen));
  }

  if (totalLetters > maxRecommendedLetters || cleanedWords.length > gridSize * 2) {
    const minSideForLetters = Math.ceil(Math.sqrt(totalLetters / 0.72));
    const rec = Math.min(16, Math.max(gridSize + 2, longestWordLen, minSideForLetters));
    recommendedGridSize = rec;
    errors.push(
      `Too many words (${cleanedWords.length} words, ${totalLetters} letters) for a ${gridSize}×${gridSize} grid. Try a ${rec}×${rec} grid or fewer words.`
    );
  }

  return {
    valid: errors.length === 0,
    cleanedWords,
    errors,
    recommendedGridSize
  };
}

/**
 * Attempts to place all words onto an N×N grid without ever silently omitting a word.
 */
export function generateWordSearchPuzzle(config: PuzzleConfig): GeneratePuzzleResult {
  const validation = validateCustomPuzzleInput(config.words, config.gridSize);
  if (!validation.valid) {
    return {
      ok: false,
      error: validation.errors[0] || 'Invalid puzzle configuration.',
      recommendedGridSize: validation.recommendedGridSize
    };
  }

  const N = config.gridSize;
  const wordsToPlace = [...validation.cleanedWords].sort((a, b) => b.length - a.length);
  const allowedDirs = getAllowedDirections(config.allowDiagonal, config.allowBackward);

  const MAX_ATTEMPTS = 50;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const grid: (string | null)[][] = Array.from({ length: N }, () => Array(N).fill(null));
    const placements: PlacedWord[] = [];
    let allPlaced = true;

    for (let wIdx = 0; wIdx < wordsToPlace.length; wIdx++) {
      const word = wordsToPlace[wIdx];
      const candidates: Array<{
        row: number;
        col: number;
        dir: WordDirection;
        cells: GridCoord[];
        intersections: number;
      }> = [];

      for (const dir of allowedDirs) {
        const { dr, dc } = DIRECTION_DELTAS[dir];
        for (let r = 0; r < N; r++) {
          const endR = r + dr * (word.length - 1);
          if (endR < 0 || endR >= N) continue;

          for (let c = 0; c < N; c++) {
            const endC = c + dc * (word.length - 1);
            if (endC < 0 || endC >= N) continue;

            let fits = true;
            let intersections = 0;
            const cells: GridCoord[] = [];

            for (let i = 0; i < word.length; i++) {
              const nr = r + dr * i;
              const nc = c + dc * i;
              const existing = grid[nr][nc];
              if (existing !== null && existing !== word[i]) {
                fits = false;
                break;
              }
              if (existing === word[i]) {
                intersections++;
              }
              cells.push({ row: nr, col: nc });
            }

            if (fits) {
              candidates.push({ row: r, col: c, dir, cells, intersections });
            }
          }
        }
      }

      if (candidates.length === 0) {
        allPlaced = false;
        break;
      }

      // Prefer placements that intersect existing letters (within top randomized candidates)
      const shuffled = shuffleArray(candidates);
      shuffled.sort((a, b) => b.intersections - a.intersections);
      const topPoolSize = Math.min(shuffled.length, shuffled[0].intersections > 0 ? 4 : 12);
      const chosen = shuffled[Math.floor(Math.random() * topPoolSize)];

      for (let i = 0; i < word.length; i++) {
        const { row, col } = chosen.cells[i];
        grid[row][col] = word[i];
      }

      placements.push({
        word,
        start: chosen.cells[0],
        end: chosen.cells[chosen.cells.length - 1],
        cells: chosen.cells,
        direction: chosen.dir,
        colorIndex: wIdx % FOUND_WORD_COLORS.length
      });
    }

    if (allPlaced) {
      // Fill empty cells with random letters (Expert uses decoy letters from the word bank 45% of the time)
      const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const decoyPool = wordsToPlace.join('');
      const finalGrid: string[][] = grid.map((row) =>
        row.map((cell) => {
          if (cell !== null) return cell;
          if (config.difficulty === 'expert' && decoyPool.length > 0 && Math.random() < 0.45) {
            return decoyPool[Math.floor(Math.random() * decoyPool.length)];
          }
          return alphabet[Math.floor(Math.random() * alphabet.length)];
        })
      );

      // Sort placements back to original submitted order for clean word list display
      const orderMap = new Map(validation.cleanedWords.map((w, idx) => [w, idx]));
      placements.sort((a, b) => (orderMap.get(a.word) ?? 0) - (orderMap.get(b.word) ?? 0));

      return {
        ok: true,
        puzzle: {
          id: `ws-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          title: config.title.trim() || 'Word Search',
          gridSize: N,
          difficulty: config.difficulty,
          allowDiagonal: config.allowDiagonal,
          allowBackward: config.allowBackward,
          grid: finalGrid,
          placements,
          isCustom: Boolean(config.isCustom),
          categoryLabel: config.categoryLabel,
          createdAt: Date.now()
        }
      };
    }
  }

  const longest = Math.max(...wordsToPlace.map((w) => w.length));
  const recSize = Math.min(16, Math.max(N + 2, longest + 2));
  return {
    ok: false,
    error: `Could not fit all ${wordsToPlace.length} words into a ${N}×${N} grid without overlap conflicts. Try a ${recSize}×${recSize} grid or enable diagonals.`,
    recommendedGridSize: recSize
  };
}

/**
 * Returns the exact straight-line cell coordinates between start and end
 * if they lie horizontally, vertically, or on a 45-degree diagonal.
 */
export function getLineCells(start: GridCoord, end: GridCoord): GridCoord[] {
  const dr = end.row - start.row;
  const dc = end.col - start.col;

  if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) {
    return [];
  }

  const steps = Math.max(Math.abs(dr), Math.abs(dc));
  const stepR = dr === 0 ? 0 : dr / Math.abs(dr);
  const stepC = dc === 0 ? 0 : dc / Math.abs(dc);

  const cells: GridCoord[] = [];
  for (let i = 0; i <= steps; i++) {
    cells.push({
      row: start.row + stepR * i,
      col: start.col + stepC * i
    });
  }
  return cells;
}

/**
 * Snaps an arbitrary drag endpoint to the nearest valid 8-direction ray from start,
 * making touchscreen and mouse diagonal dragging forgiving and accurate.
 */
export function snapToStraightLine(
  start: GridCoord,
  current: GridCoord,
  gridSize: number
): GridCoord[] {
  const dr = current.row - start.row;
  const dc = current.col - start.col;
  if (dr === 0 && dc === 0) return [start];

  const angle = Math.atan2(dr, dc);
  const octant = Math.round(angle / (Math.PI / 4));
  const snappedAngle = octant * (Math.PI / 4);

  const stepR = Math.round(Math.sin(snappedAngle));
  const stepC = Math.round(Math.cos(snappedAngle));
  const distance = Math.max(Math.abs(dr), Math.abs(dc));

  const cells: GridCoord[] = [];
  for (let i = 0; i <= distance; i++) {
    const r = start.row + stepR * i;
    const c = start.col + stepC * i;
    if (r < 0 || r >= gridSize || c < 0 || c >= gridSize) break;
    cells.push({ row: r, col: c });
  }
  return cells;
}

/**
 * Checks if a dragged sequence of cells matches any unfound placed word (forward or backward).
 */
export function checkSelectionMatch(
  cells: GridCoord[],
  grid: string[][],
  placements: PlacedWord[],
  foundWords: Set<string>
): PlacedWord | null {
  if (cells.length < 2) return null;

  const forwardText = cells.map((c) => grid[c.row]?.[c.col] ?? '').join('');
  const backwardText = forwardText.split('').reverse().join('');

  for (const placed of placements) {
    if (foundWords.has(placed.word)) continue;
    if (placed.word !== forwardText && placed.word !== backwardText) continue;

    // Verify exact cell path matches forward or reversed placement, OR same sequence of letters in straight line
    const sameForward =
      cells.length === placed.cells.length &&
      cells.every((c, idx) => c.row === placed.cells[idx].row && c.col === placed.cells[idx].col);

    const sameBackward =
      cells.length === placed.cells.length &&
      cells.every((c, idx) => {
        const rev = placed.cells[placed.cells.length - 1 - idx];
        return c.row === rev.row && c.col === rev.col;
      });

    if (sameForward || sameBackward || placed.word === forwardText || placed.word === backwardText) {
      return placed;
    }
  }

  return null;
}

// -----------------------------------------------------------------------------
// Self-Contained Challenge URL Encoding / Decoding (UTF-8 Safe Base64URL)
// -----------------------------------------------------------------------------
interface CompactChallengePayload {
  v: 1;
  t: string;
  s: number;
  d: WordSearchDifficulty;
  dg: 0 | 1;
  bw: 0 | 1;
  g: string;
  p: Array<[string, number, number, WordDirection]>;
  c?: 0 | 1;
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

export function encodeChallengePayload(puzzle: GeneratedPuzzle): string {
  const payload: CompactChallengePayload = {
    v: 1,
    t: puzzle.title,
    s: puzzle.gridSize,
    d: puzzle.difficulty,
    dg: puzzle.allowDiagonal ? 1 : 0,
    bw: puzzle.allowBackward ? 1 : 0,
    g: puzzle.grid.map((r) => r.join('')).join(''),
    p: puzzle.placements.map((pl) => [pl.word, pl.start.row, pl.start.col, pl.direction]),
    c: puzzle.isCustom ? 1 : 0
  };
  return toBase64Url(JSON.stringify(payload));
}

export function decodeChallengePayload(encoded: string): GeneratedPuzzle | null {
  try {
    if (!encoded || encoded.length < 8) return null;
    const json = fromBase64Url(encoded.trim());
    const data = JSON.parse(json) as CompactChallengePayload;

    if (
      data.v !== 1 ||
      typeof data.s !== 'number' ||
      data.s < 6 ||
      data.s > 16 ||
      typeof data.g !== 'string' ||
      data.g.length !== data.s * data.s ||
      !Array.isArray(data.p) ||
      data.p.length === 0
    ) {
      return null;
    }

    const grid: string[][] = [];
    for (let r = 0; r < data.s; r++) {
      grid.push(data.g.slice(r * data.s, (r + 1) * data.s).split(''));
    }

    const placements: PlacedWord[] = [];
    for (let i = 0; i < data.p.length; i++) {
      const [word, startR, startC, dir] = data.p[i];
      const delta = DIRECTION_DELTAS[dir];
      if (!delta || typeof word !== 'string' || word.length < 2) return null;

      const cells: GridCoord[] = [];
      for (let k = 0; k < word.length; k++) {
        const r = startR + delta.dr * k;
        const c = startC + delta.dc * k;
        if (r < 0 || r >= data.s || c < 0 || c >= data.s) return null;
        if (grid[r][c] !== word[k]) return null;
        cells.push({ row: r, col: c });
      }

      placements.push({
        word,
        start: cells[0],
        end: cells[cells.length - 1],
        cells,
        direction: dir,
        colorIndex: i % FOUND_WORD_COLORS.length
      });
    }

    return {
      id: `challenge-${encoded.slice(0, 10)}`,
      title: data.t || 'Friend Challenge',
      gridSize: data.s,
      difficulty: data.d || 'medium',
      allowDiagonal: data.dg === 1,
      allowBackward: data.bw === 1,
      grid,
      placements,
      isCustom: data.c === 1,
      categoryLabel: 'Challenge Link',
      createdAt: Date.now()
    };
  } catch {
    return null;
  }
}

export function buildChallengeShareUrl(puzzle: GeneratedPuzzle): string {
  const encoded = encodeChallengePayload(puzzle);
  if (typeof window === 'undefined') {
    return `/#/games/word-search?c=${encoded}`;
  }
  return `${window.location.origin}/#/games/word-search?c=${encoded}`;
}

export function extractChallengeParamFromLocation(): string | null {
  if (typeof window === 'undefined') return null;

  // 1. Check hash query string: #/games/word-search?c=...
  const hash = window.location.hash;
  const hashQIdx = hash.indexOf('?');
  if (hashQIdx !== -1) {
    const params = new URLSearchParams(hash.slice(hashQIdx + 1));
    const c = params.get('c');
    if (c) return c;
  }

  // 2. Fallback to standard search params: ?c=...
  if (window.location.search) {
    const params = new URLSearchParams(window.location.search);
    const c = params.get('c');
    if (c) return c;
  }

  return null;
}

// -----------------------------------------------------------------------------
// Local Storage for Saved Custom Puzzles
// -----------------------------------------------------------------------------
export function loadSavedCustomPuzzles(): SavedCustomPuzzle[] {
  try {
    const raw = localStorage.getItem(CUSTOM_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomPuzzleToStorage(puzzle: GeneratedPuzzle): SavedCustomPuzzle[] {
  const entry: SavedCustomPuzzle = {
    id: puzzle.id,
    title: puzzle.title,
    gridSize: puzzle.gridSize,
    difficulty: puzzle.difficulty,
    allowDiagonal: puzzle.allowDiagonal,
    allowBackward: puzzle.allowBackward,
    words: puzzle.placements.map((p) => p.word),
    encoded: encodeChallengePayload(puzzle),
    createdAt: puzzle.createdAt
  };
  const existing = loadSavedCustomPuzzles().filter((p) => p.encoded !== entry.encoded);
  const next = [entry, ...existing].slice(0, 15);
  try {
    localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // storage quota fallback
  }
  return next;
}

export function deleteSavedCustomPuzzle(id: string): SavedCustomPuzzle[] {
  const next = loadSavedCustomPuzzles().filter((p) => p.id !== id);
  try {
    localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // storage quota fallback
  }
  return next;
}
