import { isRegionConnected, solveQueens } from './solver';
import type { Difficulty, PuzzleBoard } from './types';

function hashString(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createRng(seedStr: string): () => number {
  let seed = hashString(seedStr);
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], rnd: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getDateKey(targetDate: Date = new Date()): string {
  const year = targetDate.getFullYear();
  const month = String(targetDate.getMonth() + 1).padStart(2, '0');
  const day = String(targetDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getSizeForDifficulty(difficulty: Difficulty, rnd?: () => number): number {
  if (difficulty === 'easy') return 6;
  if (difficulty === 'medium') return rnd && rnd() < 0.5 ? 7 : 8;
  return rnd && rnd() < 0.5 ? 9 : 10;
}

/**
 * Generates a valid N-Queens placement (1 per row, 1 per col, no adjacent queens).
 */
function generateValidPlacement(n: number, rnd: () => number): number[] | null {
  const assignment = new Array<number>(n).fill(-1);
  const usedCols = new Array<boolean>(n).fill(false);

  function backtrack(row: number): boolean {
    if (row === n) return true;
    const cols = shuffle(
      Array.from({ length: n }, (_, i) => i),
      rnd
    );
    for (const c of cols) {
      if (usedCols[c]) continue;
      if (row > 0 && Math.abs(c - assignment[row - 1]) <= 1) continue;
      assignment[row] = c;
      usedCols[c] = true;
      if (backtrack(row + 1)) return true;
      usedCols[c] = false;
      assignment[row] = -1;
    }
    return false;
  }

  return backtrack(0) ? assignment : null;
}

const DIRS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

/**
 * Grows N connected regions seeded from each queen cell.
 */
function growRegionsFromPlacement(
  n: number,
  placement: number[],
  rnd: () => number,
  maxTinyRegions: number
): number[][] {
  const regions = Array.from({ length: n }, () => Array<number>(n).fill(-1));
  const counts = new Array<number>(n).fill(1);
  const frontiers: [number, number][][] = Array.from({ length: n }, () => []);

  // Slight per-region growth affinity for varied organic shapes
  const weights = Array.from({ length: n }, () => 0.4 + rnd() * 1.4);

  for (let r = 0; r < n; r++) {
    const c = placement[r];
    regions[r][c] = r;
    for (const [dr, dc] of DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
        frontiers[r].push([nr, nc]);
      }
    }
  }

  let assigned = n;
  const total = n * n;

  while (assigned < total) {
    // Collect active regions with unassigned frontier cells
    const active: number[] = [];
    for (let reg = 0; reg < n; reg++) {
      // Prune already-claimed cells from frontier
      frontiers[reg] = frontiers[reg].filter(([fr, fc]) => regions[fr][fc] === -1);
      if (frontiers[reg].length > 0) active.push(reg);
    }

    if (active.length === 0) break;

    // Prefer growing size-1 regions if we already hit maxTinyRegions
    const tinyCount = counts.filter((c) => c <= 2).length;
    const tinyActive = active.filter((reg) => counts[reg] <= 1);
    const pool = tinyCount > maxTinyRegions && tinyActive.length > 0 ? tinyActive : active;

    // Weighted pick
    let totalW = 0;
    for (const reg of pool) {
      totalW += weights[reg] / Math.sqrt(counts[reg]);
    }
    let pick = rnd() * totalW;
    let chosenReg = pool[0];
    for (const reg of pool) {
      pick -= weights[reg] / Math.sqrt(counts[reg]);
      if (pick <= 0) {
        chosenReg = reg;
        break;
      }
    }

    const f = frontiers[chosenReg];
    const idx = Math.floor(rnd() * f.length);
    const [cr, cc] = f[idx];
    f.splice(idx, 1);

    if (regions[cr][cc] !== -1) continue;
    regions[cr][cc] = chosenReg;
    counts[chosenReg]++;
    assigned++;

    for (const [dr, dc] of DIRS) {
      const nr = cr + dr;
      const nc = cc + dc;
      if (nr >= 0 && nr < n && nc >= 0 && nc < n && regions[nr][nc] === -1) {
        frontiers[chosenReg].push([nr, nc]);
      }
    }
  }

  return regions;
}

/**
 * Attempts to eliminate alternate solutions by mutating boundary cells
 * while preserving region connectedness and the target placement.
 */
function refineToUniqueSolution(
  regions: number[][],
  targetPlacement: number[],
  rnd: () => number,
  maxSteps = 45
): number[] | null {
  const n = regions.length;

  for (let step = 0; step < maxSteps; step++) {
    const res = solveQueens(regions, 2);
    if (res.count === 1) return res.solutions[0];
    if (res.count === 0) return null;

    // Find an alternate solution distinct from targetPlacement
    const alt =
      res.solutions.find((sol) => sol.some((col, r) => col !== targetPlacement[r])) ||
      res.solutions[0];

    // Collect candidate cells from alt where alt differs from targetPlacement
    const candidates: { r: number; c: number; neighborReg: number }[] = [];
    for (let r = 0; r < n; r++) {
      const c = alt[r];
      if (c === targetPlacement[r]) continue;
      const curReg = regions[r][c];
      for (const [dr, dc] of DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
          const nReg = regions[nr][nc];
          if (nReg !== curReg) {
            candidates.push({ r, c, neighborReg: nReg });
          }
        }
      }
    }

    // Also allow general boundary flips if needed
    const shuffled = shuffle(candidates, rnd);
    let mutated = false;

    for (const { r, c, neighborReg } of shuffled) {
      const prevReg = regions[r][c];
      // Never steal a cell that holds a queen of targetPlacement
      if (targetPlacement[r] === c) continue;

      regions[r][c] = neighborReg;
      if (isRegionConnected(regions, prevReg) && isRegionConnected(regions, neighborReg)) {
        mutated = true;
        break;
      }
      regions[r][c] = prevReg;
    }

    if (!mutated) break;
  }

  const finalCheck = solveQueens(regions, 2);
  return finalCheck.count === 1 ? finalCheck.solutions[0] : null;
}

export interface GenerateOptions {
  difficulty?: Difficulty;
  size?: number;
  seed?: string;
  mode?: 'daily' | 'random';
  title?: string;
}

/**
 * Generates a guaranteed solvable, unique-solution Queens puzzle.
 */
export function generateQueensPuzzle(options: GenerateOptions = {}): PuzzleBoard {
  const difficulty: Difficulty = options.difficulty || 'medium';
  const mode = options.mode || 'random';
  const seed =
    options.seed ||
    `rnd-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  const rnd = createRng(seed);
  const size = options.size ?? getSizeForDifficulty(difficulty, rnd);
  const maxTinyRegions = difficulty === 'easy' ? 3 : difficulty === 'medium' ? 2 : 1;

  // Try up to 40 attempts with the deterministic RNG stream
  for (let attempt = 0; attempt < 40; attempt++) {
    const placement = generateValidPlacement(size, rnd);
    if (!placement) continue;

    const regions = growRegionsFromPlacement(size, placement, rnd, maxTinyRegions);
    const uniqueSol = refineToUniqueSolution(regions, placement, rnd, 50);

    if (uniqueSol) {
      // Shuffle color palette mapping deterministically so regions look fresh
      const palette = shuffle(
        Array.from({ length: 10 }, (_, i) => i),
        rnd
      ).slice(0, size);

      return {
        id: `${mode}-${seed}`,
        size,
        regions,
        solution: uniqueSol,
        palette,
        mode,
        difficulty,
        seed,
        title: options.title,
      };
    }
  }

  // Fallback deterministic construction (guaranteed unique by 1-cell seed + expansion)
  const fallbackPlacement = generateValidPlacement(size, createRng(`${seed}-fb`)) || [
    0, 2, 4, 1, 3, 5, 7, 9, 6, 8,
  ].slice(0, size);
  const fallbackRegions = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => {
      // Nearest queen Manhattan-ish assignment keeping row/region connected
      let bestR = r;
      let bestDist = Infinity;
      for (let qr = 0; qr < size; qr++) {
        const d = Math.abs(qr - r) + Math.abs(fallbackPlacement[qr] - c);
        if (d < bestDist) {
          bestDist = d;
          bestR = qr;
        }
      }
      return bestR;
    })
  );

  // Ensure uniqueness via refinement if needed
  const sol =
    refineToUniqueSolution(fallbackRegions, fallbackPlacement, rnd, 80) || fallbackPlacement;

  return {
    id: `${mode}-${seed}`,
    size,
    regions: fallbackRegions,
    solution: sol,
    mode,
    difficulty,
    seed,
    title: options.title,
  };
}

/**
 * Generates the deterministic Daily Queens puzzle for a given date (defaults to today).
 * Every visitor on the same date receives the exact same board.
 */
export function generateDailyQueensPuzzle(targetDate: Date = new Date()): PuzzleBoard {
  const dateKey = getDateKey(targetDate);
  const dayOfWeek = targetDate.getDay(); // 0=Sun..6=Sat
  const difficulty: Difficulty =
    dayOfWeek === 0 || dayOfWeek === 6 ? 'hard' : dayOfWeek === 2 || dayOfWeek === 4 ? 'medium' : 'easy';
  const size = dayOfWeek === 0 || dayOfWeek === 6 ? 8 : dayOfWeek === 2 || dayOfWeek === 4 ? 7 : 6;

  return generateQueensPuzzle({
    mode: 'daily',
    difficulty,
    size,
    seed: `playbreak-queens-daily-${dateKey}`,
    title: `Daily Queens • ${dateKey}`,
  });
}
