import type { MazeGrid, WallRect } from './types';

export const MAZE_COLS = 11;
export const MAZE_ROWS = 7;
export const CELL_SIZE = 76;
export const WALL_THICKNESS = 8;

/**
 * Generates a connected procedural rectangular maze using Recursive Backtracker
 * plus controlled braiding (removing ~28% of dead-end walls) for tactical Tank Trouble loops.
 */
export function generateMaze(
  cols = MAZE_COLS,
  rows = MAZE_ROWS,
  cellSize = CELL_SIZE
): MazeGrid {
  const horizontalWalls: boolean[][] = Array.from({ length: rows + 1 }, () =>
    Array<boolean>(cols).fill(true)
  );
  const verticalWalls: boolean[][] = Array.from({ length: rows }, () =>
    Array<boolean>(cols + 1).fill(true)
  );

  const visited: boolean[][] = Array.from({ length: rows }, () =>
    Array<boolean>(cols).fill(false)
  );

  const stack: [number, number][] = [[0, 0]];
  visited[0][0] = true;

  const dirs = [
    { dr: -1, dc: 0, type: 'top' as const },
    { dr: 1, dc: 0, type: 'bottom' as const },
    { dr: 0, dc: -1, type: 'left' as const },
    { dr: 0, dc: 1, type: 'right' as const },
  ];

  while (stack.length > 0) {
    const [r, c] = stack[stack.length - 1];
    const unvisited = dirs.filter(({ dr, dc }) => {
      const nr = r + dr;
      const nc = c + dc;
      return nr >= 0 && nr < rows && nc >= 0 && nc < cols && !visited[nr][nc];
    });

    if (unvisited.length === 0) {
      stack.pop();
      continue;
    }

    const chosen = unvisited[Math.floor(Math.random() * unvisited.length)];
    const nr = r + chosen.dr;
    const nc = c + chosen.dc;

    if (chosen.type === 'top') horizontalWalls[r][c] = false;
    else if (chosen.type === 'bottom') horizontalWalls[r + 1][c] = false;
    else if (chosen.type === 'left') verticalWalls[r][c] = false;
    else if (chosen.type === 'right') verticalWalls[r][c + 1] = false;

    visited[nr][nc] = true;
    stack.push([nr, nc]);
  }

  // Braiding: remove ~28% of interior dead-end walls to create flanking corridors
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let wallCount = 0;
      if (horizontalWalls[r][c]) wallCount++;
      if (horizontalWalls[r + 1][c]) wallCount++;
      if (verticalWalls[r][c]) wallCount++;
      if (verticalWalls[r][c + 1]) wallCount++;

      if (wallCount >= 3 && Math.random() < 0.34) {
        const candidates: (() => void)[] = [];
        if (r > 0 && horizontalWalls[r][c]) candidates.push(() => (horizontalWalls[r][c] = false));
        if (r < rows - 1 && horizontalWalls[r + 1][c])
          candidates.push(() => (horizontalWalls[r + 1][c] = false));
        if (c > 0 && verticalWalls[r][c]) candidates.push(() => (verticalWalls[r][c] = false));
        if (c < cols - 1 && verticalWalls[r][c + 1])
          candidates.push(() => (verticalWalls[r][c + 1] = false));

        if (candidates.length > 0) {
          candidates[Math.floor(Math.random() * candidates.length)]();
        }
      }
    }
  }

  const walls = buildWallRects(cols, rows, cellSize, horizontalWalls, verticalWalls);

  return {
    cols,
    rows,
    cellSize,
    width: cols * cellSize,
    height: rows * cellSize,
    horizontalWalls,
    verticalWalls,
    walls,
  };
}

export function buildWallRects(
  cols: number,
  rows: number,
  cellSize: number,
  horizontalWalls: boolean[][],
  verticalWalls: boolean[][]
): WallRect[] {
  const half = WALL_THICKNESS / 2;
  const rects: WallRect[] = [];

  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (horizontalWalls[r][c]) {
        rects.push({
          x: c * cellSize - half,
          y: r * cellSize - half,
          w: cellSize + WALL_THICKNESS,
          h: WALL_THICKNESS,
        });
      }
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= cols; c++) {
      if (verticalWalls[r][c]) {
        rects.push({
          x: c * cellSize - half,
          y: r * cellSize - half,
          w: WALL_THICKNESS,
          h: cellSize + WALL_THICKNESS,
        });
      }
    }
  }

  return rects;
}

export function cellCenter(col: number, row: number, cellSize = CELL_SIZE): { x: number; y: number } {
  return {
    x: col * cellSize + cellSize / 2,
    y: row * cellSize + cellSize / 2,
  };
}

/**
 * Finds shortest path of (row, col) cells using BFS from start to goal.
 */
export function findMazePath(
  maze: MazeGrid,
  startRow: number,
  startCol: number,
  goalRow: number,
  goalCol: number
): [number, number][] {
  if (
    startRow < 0 ||
    startRow >= maze.rows ||
    startCol < 0 ||
    startCol >= maze.cols ||
    goalRow < 0 ||
    goalRow >= maze.rows ||
    goalCol < 0 ||
    goalCol >= maze.cols
  ) {
    return [];
  }

  const visited = Array.from({ length: maze.rows }, () => Array<boolean>(maze.cols).fill(false));
  const parent = new Map<string, [number, number] | null>();
  const queue: [number, number][] = [[startRow, startCol]];
  visited[startRow][startCol] = true;
  parent.set(`${startRow},${startCol}`, null);

  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    if (r === goalRow && c === goalCol) {
      const path: [number, number][] = [];
      let cur: [number, number] | null = [r, c];
      while (cur) {
        path.push(cur);
        cur = parent.get(`${cur[0]},${cur[1]}`) ?? null;
      }
      return path.reverse();
    }

    const neighbors: [number, number][] = [];
    if (r > 0 && !maze.horizontalWalls[r][c]) neighbors.push([r - 1, c]);
    if (r < maze.rows - 1 && !maze.horizontalWalls[r + 1][c]) neighbors.push([r + 1, c]);
    if (c > 0 && !maze.verticalWalls[r][c]) neighbors.push([r, c - 1]);
    if (c < maze.cols - 1 && !maze.verticalWalls[r][c + 1]) neighbors.push([r, c + 1]);

    for (const [nr, nc] of neighbors) {
      if (!visited[nr][nc]) {
        visited[nr][nc] = true;
        parent.set(`${nr},${nc}`, [r, c]);
        queue.push([nr, nc]);
      }
    }
  }

  return [];
}

/**
 * Checks if a straight line segment has unobstructed line-of-sight between two points.
 */
export function hasLineOfSight(
  maze: MazeGrid,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): boolean {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.max(4, Math.ceil(dist / 8));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = x1 + (x2 - x1) * t;
    const py = y1 + (y2 - y1) * t;
    for (const w of maze.walls) {
      if (px >= w.x && px <= w.x + w.w && py >= w.y && py <= w.y + w.h) {
        return false;
      }
    }
  }
  return true;
}
