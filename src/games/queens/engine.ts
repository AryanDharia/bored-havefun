import type { CellMark, ConflictDetail, ValidationResult } from './types';

export function createEmptyMarks(size: number): CellMark[][] {
  return Array.from({ length: size }, () => Array<CellMark>(size).fill('empty'));
}

export function cloneMarks(marks: CellMark[][]): CellMark[][] {
  return marks.map((row) => [...row]);
}

export function nextCellMark(current: CellMark): CellMark {
  if (current === 'empty') return 'x';
  if (current === 'x') return 'queen';
  return 'empty';
}

export function keyOf(row: number, col: number): string {
  return `${row},${col}`;
}

/**
 * Checks whether two distinct cells are adjacent (orthogonally or diagonally).
 * Queens may share a long diagonal if they are NOT adjacent (distance > 1).
 */
export function areQueensAdjacent(r1: number, c1: number, r2: number, c2: number): boolean {
  if (r1 === r2 && c1 === c2) return false;
  return Math.abs(r1 - r2) <= 1 && Math.abs(c1 - c2) <= 1;
}

/**
 * Validates the current board state against all 4 Queens rules:
 * 1. Exactly one Queen per row.
 * 2. Exactly one Queen per column.
 * 3. Exactly one Queen per colored region.
 * 4. No two Queens touch, including diagonally adjacent cells.
 *    (Non-adjacent Queens on the same long diagonal are legal.)
 */
export function validateBoardState(
  marks: CellMark[][],
  regions: number[][]
): ValidationResult {
  const n = marks.length;
  const rowQueens: [number, number][][] = Array.from({ length: n }, () => []);
  const colQueens: [number, number][][] = Array.from({ length: n }, () => []);
  const regionQueens: [number, number][][] = Array.from({ length: n }, () => []);
  const allQueens: [number, number][] = [];

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (marks[r][c] === 'queen') {
        allQueens.push([r, c]);
        rowQueens[r].push([r, c]);
        colQueens[c].push([r, c]);
        const reg = regions[r]?.[c];
        if (reg !== undefined && reg >= 0 && reg < n) {
          regionQueens[reg].push([r, c]);
        }
      }
    }
  }

  const conflicts = new Set<string>();
  const conflictDetails: ConflictDetail[] = [];

  // 1. Row conflicts
  for (let r = 0; r < n; r++) {
    if (rowQueens[r].length > 1) {
      rowQueens[r].forEach(([qr, qc]) => conflicts.add(keyOf(qr, qc)));
      conflictDetails.push({
        type: 'row',
        cells: rowQueens[r],
        message: `Row ${r + 1} has ${rowQueens[r].length} Queens (max 1 allowed).`,
      });
    }
  }

  // 2. Column conflicts
  for (let c = 0; c < n; c++) {
    if (colQueens[c].length > 1) {
      colQueens[c].forEach(([qr, qc]) => conflicts.add(keyOf(qr, qc)));
      conflictDetails.push({
        type: 'col',
        cells: colQueens[c],
        message: `Column ${c + 1} has ${colQueens[c].length} Queens (max 1 allowed).`,
      });
    }
  }

  // 3. Region conflicts
  for (let reg = 0; reg < n; reg++) {
    if (regionQueens[reg].length > 1) {
      regionQueens[reg].forEach(([qr, qc]) => conflicts.add(keyOf(qr, qc)));
      conflictDetails.push({
        type: 'region',
        cells: regionQueens[reg],
        message: `Region ${reg + 1} has ${regionQueens[reg].length} Queens (max 1 allowed).`,
      });
    }
  }

  // 4. Adjacency conflicts (orthogonal + diagonal touching only)
  for (let i = 0; i < allQueens.length; i++) {
    for (let j = i + 1; j < allQueens.length; j++) {
      const [r1, c1] = allQueens[i];
      const [r2, c2] = allQueens[j];
      if (areQueensAdjacent(r1, c1, r2, c2)) {
        conflicts.add(keyOf(r1, c1));
        conflicts.add(keyOf(r2, c2));
        conflictDetails.push({
          type: 'adjacent',
          cells: [
            [r1, c1],
            [r2, c2],
          ],
          message: `Queens at (${r1 + 1},${c1 + 1}) and (${r2 + 1},${c2 + 1}) are touching.`,
        });
      }
    }
  }

  const rowCounts = rowQueens.map((q) => q.length);
  const colCounts = colQueens.map((q) => q.length);
  const regionCounts = regionQueens.map((q) => q.length);

  const isSolved =
    allQueens.length === n &&
    conflicts.size === 0 &&
    rowCounts.every((cnt) => cnt === 1) &&
    colCounts.every((cnt) => cnt === 1) &&
    regionCounts.every((cnt) => cnt === 1);

  return {
    conflicts,
    conflictDetails,
    rowCounts,
    colCounts,
    regionCounts,
    queenCount: allQueens.length,
    isSolved,
  };
}

/**
 * Returns a new board with 'x' automatically placed on empty cells
 * eliminated by Queens (same row, same column, same region, or adjacent).
 * Never overwrites existing Queens or existing X marks.
 */
export function applyAutoXMarks(marks: CellMark[][], regions: number[][]): CellMark[][] {
  const n = marks.length;
  const next = cloneMarks(marks);

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (marks[r][c] !== 'queen') continue;
      const reg = regions[r][c];

      for (let rr = 0; rr < n; rr++) {
        for (let cc = 0; cc < n; cc++) {
          if (rr === r && cc === c) continue;
          if (next[rr][cc] !== 'empty') continue;

          const sameRow = rr === r;
          const sameCol = cc === c;
          const sameRegion = regions[rr][cc] === reg;
          const adjacent = Math.abs(rr - r) <= 1 && Math.abs(cc - c) <= 1;

          if (sameRow || sameCol || sameRegion || adjacent) {
            next[rr][cc] = 'x';
          }
        }
      }
    }
  }

  return next;
}

/**
 * Finds a helpful hint for the player:
 * 1. If there is a misplaced Queen (doesn't match unique solution), flag it to remove.
 * 2. Otherwise, pick a row where the Queen hasn't been placed yet and reveal its Queen cell.
 */
export function getPuzzleHint(
  marks: CellMark[][],
  solution: number[]
): { type: 'remove_wrong' | 'place_queen'; row: number; col: number; message: string } | null {
  const n = marks.length;

  // Check for any incorrectly placed queen first
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (marks[r][c] === 'queen' && solution[r] !== c) {
        return {
          type: 'remove_wrong',
          row: r,
          col: c,
          message: `The Queen at Row ${r + 1}, Column ${c + 1} is not part of the unique solution.`,
        };
      }
    }
  }

  // Find a missing queen
  for (let r = 0; r < n; r++) {
    const targetCol = solution[r];
    if (targetCol !== undefined && marks[r][targetCol] !== 'queen') {
      return {
        type: 'place_queen',
        row: r,
        col: targetCol,
        message: `Hint: Place a Queen at Row ${r + 1}, Column ${targetCol + 1}.`,
      };
    }
  }

  return null;
}
