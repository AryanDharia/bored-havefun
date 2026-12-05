export interface SolverResult {
  count: number;
  solutions: number[][];
}

export interface CustomBoardValidation {
  valid: boolean;
  reason?: string;
  unpaintedCount: number;
  missingRegions: number[];
  disconnectedRegions: number[];
  solutionCount: number;
  solution: number[] | null;
}

/**
 * Constraint-based Queens solver using MRV (Minimum Remaining Values),
 * row/col/region bitmasks, adjacency constraints, and region-domain pruning.
 * Stops as soon as `maxSolutions` solutions are found (default 2 for uniqueness).
 */
export function solveQueens(regions: number[][], maxSolutions = 2): SolverResult {
  const n = regions.length;
  if (n === 0) return { count: 0, solutions: [] };

  // Quick structural sanity check: every cell must have a valid region in 0..n-1
  let regionMaskCheck = 0;
  for (let r = 0; r < n; r++) {
    if (!regions[r] || regions[r].length !== n) return { count: 0, solutions: [] };
    for (let c = 0; c < n; c++) {
      const reg = regions[r][c];
      if (reg < 0 || reg >= n) return { count: 0, solutions: [] };
      regionMaskCheck |= 1 << reg;
    }
  }
  const fullMask = (1 << n) - 1;
  if (regionMaskCheck !== fullMask) {
    return { count: 0, solutions: [] };
  }

  const assignment = new Int8Array(n).fill(-1);
  const solutions: number[][] = [];

  // Reusable per-depth scratch arrays are avoided or small since n <= 10
  function search(assignedCount: number, usedCols: number, usedRegions: number): void {
    if (solutions.length >= maxSolutions) return;

    if (assignedCount === n) {
      solutions.push(Array.from(assignment));
      return;
    }

    let bestRow = -1;
    let bestMask = 0;
    let bestCount = n + 1;

    // Track which unassigned regions still have at least one valid candidate cell
    let reachableRegions = 0;
    const regionCounts = new Int8Array(n);
    const regionLastRow = new Int8Array(n);
    const regionLastCol = new Int8Array(n);

    for (let r = 0; r < n; r++) {
      if (assignment[r] !== -1) continue;

      let rowMask = (~usedCols) & fullMask;

      // Adjacency constraint with already-assigned neighbor rows
      if (r > 0 && assignment[r - 1] !== -1) {
        const pc = assignment[r - 1];
        rowMask &= ~(1 << pc);
        if (pc > 0) rowMask &= ~(1 << (pc - 1));
        if (pc + 1 < n) rowMask &= ~(1 << (pc + 1));
      }
      if (r + 1 < n && assignment[r + 1] !== -1) {
        const nc = assignment[r + 1];
        rowMask &= ~(1 << nc);
        if (nc > 0) rowMask &= ~(1 << (nc - 1));
        if (nc + 1 < n) rowMask &= ~(1 << (nc + 1));
      }

      // Filter by unused regions
      let validMask = 0;
      let count = 0;
      let m = rowMask;
      while (m !== 0) {
        const lsb = m & -m;
        const c = Math.clz32(lsb) ^ 31; // bit index for 32-bit int
        m ^= lsb;

        const reg = regions[r][c];
        if (((usedRegions >> reg) & 1) === 0) {
          validMask |= lsb;
          count++;
          reachableRegions |= 1 << reg;
          regionCounts[reg]++;
          regionLastRow[reg] = r;
          regionLastCol[reg] = c;
        }
      }

      if (count === 0) return; // Row has 0 valid positions -> prune

      if (count < bestCount) {
        bestCount = count;
        bestRow = r;
        bestMask = validMask;
      }
    }

    // Every unassigned region must have at least 1 valid cell
    const requiredRegions = (~usedRegions) & fullMask;
    if ((reachableRegions & requiredRegions) !== requiredRegions) {
      return; // Some unassigned region has 0 valid placements -> prune
    }

    // If any unassigned region has only 1 possible cell, force that placement directly
    if (bestCount > 1) {
      let remReg = requiredRegions;
      while (remReg !== 0) {
        const lsb = remReg & -remReg;
        const reg = Math.clz32(lsb) ^ 31;
        remReg ^= lsb;
        if (regionCounts[reg] === 1) {
          const r = regionLastRow[reg];
          const c = regionLastCol[reg];
          assignment[r] = c;
          search(assignedCount + 1, usedCols | (1 << c), usedRegions | (1 << reg));
          assignment[r] = -1;
          return;
        }
      }
    }

    // Branch on MRV row
    let m = bestMask;
    while (m !== 0) {
      if (solutions.length >= maxSolutions) return;
      const lsb = m & -m;
      const c = Math.clz32(lsb) ^ 31;
      m ^= lsb;

      const reg = regions[bestRow][c];
      assignment[bestRow] = c;
      search(assignedCount + 1, usedCols | (1 << c), usedRegions | (1 << reg));
      assignment[bestRow] = -1;
    }
  }

  search(0, 0, 0);
  return { count: solutions.length, solutions };
}

/**
 * Checks if a given region ID forms a single orthogonally (4-way) connected component.
 */
export function isRegionConnected(regions: number[][], regionId: number): boolean {
  const n = regions.length;
  const cells: [number, number][] = [];

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (regions[r][c] === regionId) {
        cells.push([r, c]);
      }
    }
  }

  if (cells.length === 0) return false;
  if (cells.length === 1) return true;

  const visited = new Set<string>();
  const queue: [number, number][] = [cells[0]];
  visited.add(`${cells[0][0]},${cells[0][1]}`);

  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < n && nc >= 0 && nc < n && regions[nr][nc] === regionId) {
        const k = `${nr},${nc}`;
        if (!visited.has(k)) {
          visited.add(k);
          queue.push([nr, nc]);
        }
      }
    }
  }

  return visited.size === cells.length;
}

/**
 * Fully validates a custom N×N Queens board:
 * 1. Valid size (5..10)
 * 2. All cells painted
 * 3. All N regions present
 * 4. Every region is orthogonally connected
 * 5. Exactly 1 unique solution exists
 */
export function validateCustomRegions(regions: number[][]): CustomBoardValidation {
  const n = regions.length;
  if (n < 5 || n > 10) {
    return {
      valid: false,
      reason: 'Board size must be between 5×5 and 10×10.',
      unpaintedCount: 0,
      missingRegions: [],
      disconnectedRegions: [],
      solutionCount: 0,
      solution: null,
    };
  }

  let unpaintedCount = 0;
  const present = new Set<number>();

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const reg = regions[r]?.[c] ?? -1;
      if (reg < 0 || reg >= n) {
        unpaintedCount++;
      } else {
        present.add(reg);
      }
    }
  }

  if (unpaintedCount > 0) {
    return {
      valid: false,
      reason: `${unpaintedCount} cell${unpaintedCount === 1 ? ' is' : 's are'} still unpainted. Paint every cell with a region color.`,
      unpaintedCount,
      missingRegions: [],
      disconnectedRegions: [],
      solutionCount: 0,
      solution: null,
    };
  }

  const missingRegions: number[] = [];
  for (let reg = 0; reg < n; reg++) {
    if (!present.has(reg)) missingRegions.push(reg);
  }

  if (missingRegions.length > 0) {
    return {
      valid: false,
      reason: `You need ${n} distinct regions (Region ${missingRegions.map((r) => r + 1).join(', ')} ${missingRegions.length === 1 ? 'has' : 'have'} no cells).`,
      unpaintedCount: 0,
      missingRegions,
      disconnectedRegions: [],
      solutionCount: 0,
      solution: null,
    };
  }

  const disconnectedRegions: number[] = [];
  for (let reg = 0; reg < n; reg++) {
    if (!isRegionConnected(regions, reg)) {
      disconnectedRegions.push(reg);
    }
  }

  if (disconnectedRegions.length > 0) {
    return {
      valid: false,
      reason: `Region${disconnectedRegions.length > 1 ? 's' : ''} ${disconnectedRegions.map((r) => r + 1).join(', ')} ${disconnectedRegions.length > 1 ? 'are' : 'is'} disconnected. Each color must form one connected shape.`,
      unpaintedCount: 0,
      missingRegions: [],
      disconnectedRegions,
      solutionCount: 0,
      solution: null,
    };
  }

  const result = solveQueens(regions, 2);
  if (result.count === 0) {
    return {
      valid: false,
      reason: 'No valid Queens placement exists for this region layout.',
      unpaintedCount: 0,
      missingRegions: [],
      disconnectedRegions: [],
      solutionCount: 0,
      solution: null,
    };
  }

  if (result.count > 1) {
    return {
      valid: false,
      reason: 'Multiple solutions exist! Adjust region boundaries so there is exactly 1 unique solution.',
      unpaintedCount: 0,
      missingRegions: [],
      disconnectedRegions: [],
      solutionCount: result.count,
      solution: null,
    };
  }

  return {
    valid: true,
    unpaintedCount: 0,
    missingRegions: [],
    disconnectedRegions: [],
    solutionCount: 1,
    solution: result.solutions[0],
  };
}
