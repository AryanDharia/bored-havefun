import {
  BOX_COLS,
  BOX_ROWS,
  cloneGrid,
  countMiniSudokuSolutions,
  createEmptyGrid,
  decodeMiniSudokuChallenge,
  DIGITS,
  encodeMiniSudokuChallenge,
  findBoardConflicts,
  generateCompleteMiniSudoku,
  generateMiniSudokuPuzzle,
  getBoxIndex,
  GRID_SIZE,
  isSolvedBoardValid,
  isValidPlacement,
  validateCustomMiniSudoku
} from '../src/games/mini-sudoku/miniSudokuEngine';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`  ✓ ${message}`);
}

console.log('🔢 =========================================================');
console.log('🔢 MINI SUDOKU (6×6 WITH 2×3 BOXES: 2 ROWS × 3 COLS) SUITE');
console.log('🔢 =========================================================\n');

// 1. Structural Dimensions: 6 rows, 6 cols, 36 cells, 2x3 boxes (2 rows x 3 cols), digits 1..6
console.log('--- 1. Structure & Box Orientation ---');
assert(GRID_SIZE === 6, 'Grid size is 6');
assert(BOX_ROWS === 2 && BOX_COLS === 3, 'Subgrid box dimensions are 2 rows HIGH × 3 columns WIDE');
assert(DIGITS.join(',') === '1,2,3,4,5,6', 'Allowed digits are strictly 1–6');
assert(getBoxIndex(0, 0) === 0 && getBoxIndex(1, 2) === 0, 'Top-left 2×3 box covers rows 0..1, cols 0..2');
assert(getBoxIndex(0, 3) === 1 && getBoxIndex(1, 5) === 1, 'Top-right 2×3 box covers rows 0..1, cols 3..5');
assert(getBoxIndex(2, 0) === 2 && getBoxIndex(3, 2) === 2, 'Middle-left 2×3 box covers rows 2..3, cols 0..2');
assert(getBoxIndex(2, 3) === 3 && getBoxIndex(3, 5) === 3, 'Middle-right 2×3 box covers rows 2..3, cols 3..5');
assert(getBoxIndex(4, 0) === 4 && getBoxIndex(5, 2) === 4, 'Bottom-left 2×3 box covers rows 4..5, cols 0..2');
assert(getBoxIndex(4, 3) === 5 && getBoxIndex(5, 5) === 5, 'Bottom-right 2×3 box covers rows 4..5, cols 3..5');

// 2. Known Valid 6x6 Solution Using 2x3 Boxes
console.log('\n--- 2. Known Valid 6×6 Solution (2×3 Boxes) ---');
const knownValidBoard: number[][] = [
  [1, 2, 3, 4, 5, 6],
  [4, 5, 6, 1, 2, 3],
  [2, 3, 1, 5, 6, 4],
  [5, 6, 4, 2, 3, 1],
  [3, 1, 2, 6, 4, 5],
  [6, 4, 5, 3, 1, 2]
];
assert(isSolvedBoardValid(knownValidBoard), 'Known valid 2×3-box 6×6 board passes full validation');

// Verify all 6 rows, 6 cols, and 6 2x3 boxes on generated board
const completed = generateCompleteMiniSudoku();
assert(completed.length === 6 && completed.every((r) => r.length === 6), 'Generated board has 6 rows × 6 cols (36 cells)');
assert(isSolvedBoardValid(completed), 'Generated board satisfies all row, column, and 2×3 box rules');

for (let r = 0; r < 6; r++) {
  const rowSet = new Set(completed[r]);
  assert(rowSet.size === 6 && DIGITS.every((d) => rowSet.has(d)), `Row ${r + 1} contains 1–6 once`);
}
for (let c = 0; c < 6; c++) {
  const colSet = new Set(completed.map((row) => row[c]));
  assert(colSet.size === 6 && DIGITS.every((d) => colSet.has(d)), `Column ${c + 1} contains 1–6 once`);
}
for (let br = 0; br < 3; br++) {
  for (let bc = 0; bc < 2; bc++) {
    const boxDigits: number[] = [];
    for (let r = br * 2; r < br * 2 + 2; r++) {
      for (let c = bc * 3; c < bc * 3 + 3; c++) {
        boxDigits.push(completed[r][c]);
      }
    }
    const boxSet = new Set(boxDigits);
    assert(boxSet.size === 6 && DIGITS.every((d) => boxSet.has(d)), `2×3 Box (${br},${bc}) contains 1–6 once`);
  }
}

// 3. Conflict Detection: Inside 2x3 Box vs Different 2x3 Boxes
console.log('\n--- 3. 2×3 Box Conflict & Non-Conflict Validation ---');
const boxConflictBoard = createEmptyGrid();
boxConflictBoard[0][0] = 4;
// (1,2) is in the SAME top-left 2x3 box (rows 0..1, cols 0..2)
assert(isValidPlacement(boxConflictBoard, 1, 2, 4) === false, 'Duplicate at (1,2) inside same 2×3 box as (0,0) rejected');
boxConflictBoard[1][2] = 4;
assert(findBoardConflicts(boxConflictBoard).length === 2, 'findBoardConflicts flags both cells in 2×3 box duplicate');

// (2,1) is in a DIFFERENT 2x3 box (middle-left: rows 2..3, cols 0..2), different row & col
const crossBoxBoard = createEmptyGrid();
crossBoxBoard[0][0] = 4;
assert(isValidPlacement(crossBoxBoard, 2, 1, 4) === true, 'Same digit at (2,1) in different 2×3 box (and different row/col) is NOT flagged as conflict');
crossBoxBoard[2][1] = 4;
assert(findBoardConflicts(crossBoxBoard).length === 0, 'No false box conflict across different 2×3 boxes');

// Invalid digits
assert(isValidPlacement(crossBoxBoard, 0, 1, 7) === false, 'Digit 7 rejected');
assert(isValidPlacement(crossBoxBoard, 0, 1, 0) === false, 'Digit 0 rejected');

// 4. Difficulty Puzzle Generation & Unique Solution Guarantee
console.log('\n--- 4. Difficulty Generation & Uniqueness Guarantee ---');
for (const diff of ['easy', 'medium', 'hard'] as const) {
  const puzzle = generateMiniSudokuPuzzle(diff);
  assert(puzzle.clues.length === 6 && puzzle.clues.every((r) => r.length === 6), `${diff} puzzle has 6×6 clues (36 cells)`);
  assert(isSolvedBoardValid(puzzle.solution), `${diff} puzzle solution is a valid 2×3-box 6×6 board`);
  const { count } = countMiniSudokuSolutions(puzzle.clues, 2);
  assert(count === 1, `${diff} puzzle verified to have EXACTLY 1 unique solution`);
}

// 5. Custom Puzzle Validation: Zero, One, Multiple, 2x3 Box Conflict
console.log('\n--- 5. Custom Builder Solution Counting (Zero / One / Multiple / 2×3 Conflict) ---');
const emptyCustom = createEmptyGrid();
const multiRes = validateCustomMiniSudoku(emptyCustom);
assert(!multiRes.valid && multiRes.status === 'multiple' && multiRes.solutionCount > 1, 'Empty 6×6 board detected as multiple solutions');

const uniquePuzzle = generateMiniSudokuPuzzle('medium');
const uniqueRes = validateCustomMiniSudoku(uniquePuzzle.clues);
assert(uniqueRes.valid && uniqueRes.status === 'unique' && uniqueRes.solutionCount === 1, 'Valid custom 6×6 clues detected as unique (1 solution)');

const zeroGrid = createEmptyGrid();
// Force (0,0) to have zero candidates using row 0 + col 0
zeroGrid[0][2] = 1;
zeroGrid[0][3] = 2;
zeroGrid[0][4] = 3;
zeroGrid[0][5] = 4;
zeroGrid[3][0] = 5;
zeroGrid[4][0] = 6;
const zeroRes = validateCustomMiniSudoku(zeroGrid);
assert(!zeroRes.valid && zeroRes.status === 'zero' && zeroRes.solutionCount === 0, 'Contradictory 6×6 clues detected as 0 solutions');

const directBoxConflict = createEmptyGrid();
directBoxConflict[0][0] = 3;
directBoxConflict[1][2] = 3; // same 2x3 box!
const confRes = validateCustomMiniSudoku(directBoxConflict);
assert(!confRes.valid && confRes.status === 'conflict' && confRes.conflicts.length === 2, 'Direct 2×3 box conflict detected in custom builder');

// 6. Challenge URL Encoding & Exact Restoration
console.log('\n--- 6. Challenge URL Serialization & Restoration ---');
const encoded = encodeMiniSudokuChallenge('Friend 2x3 Test', 'hard', uniquePuzzle.clues);
assert(encoded.length > 10 && !encoded.includes('+') && !encoded.includes('/'), 'Challenge encoded as URL-safe Base64URL');
const decoded = decodeMiniSudokuChallenge(encoded);
assert(decoded !== null, 'Challenge decoded successfully');
assert(decoded!.title === 'Friend 2x3 Test', 'Challenge title preserved');
assert(JSON.stringify(decoded!.clues) === JSON.stringify(uniquePuzzle.clues), 'Challenge restores exact 6×6 clue arrangement');
assert(isSolvedBoardValid(decoded!.solution), 'Decoded challenge computes valid unique 2×3-box solution');
assert(decodeMiniSudokuChallenge('corrupted_code') === null, 'Invalid code safely returns null');

console.log('\n✅ ALL 6×6 MINI SUDOKU (2×3 BOXES) TESTS PASSED!\n');
