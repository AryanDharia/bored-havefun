import {
  checkSelectionMatch,
  decodeChallengePayload,
  DIRECTION_DELTAS,
  encodeChallengePayload,
  generateWordSearchPuzzle,
  getAllowedDirections,
  getLineCells,
  snapToStraightLine,
  validateCustomPuzzleInput
} from '../src/games/word-search/wordSearchEngine';
import { DIFFICULTY_PRESETS, pickRandomWordsForDifficulty } from '../src/games/word-search/wordBank';
import type { WordDirection } from '../src/games/word-search/types';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`  ✓ ${message}`);
}

console.log('🔍 =========================================================');
console.log('🔍 WORD SEARCH ENGINE, CUSTOM BUILDER & CHALLENGE TEST SUITE');
console.log('🔍 =========================================================\n');

// -----------------------------------------------------------------------------
// 1. Direction Configuration & All 8 Directions
// -----------------------------------------------------------------------------
console.log('--- 1. Word-Placement Directions ---');
assert(getAllowedDirections(false, false).join(',') === 'E,S', 'Easy allows E,S only');
assert(getAllowedDirections(true, false).join(',') === 'E,S,SE,SW', 'Medium allows E,S,SE,SW');
assert(getAllowedDirections(false, true).join(',') === 'E,S,W,N', 'Horizontal/Vertical + Backward allows E,S,W,N');
assert(getAllowedDirections(true, true).length === 8, 'All 8 directions enabled when Diagonal + Backward are ON');

const allDirs: WordDirection[] = ['E', 'W', 'S', 'N', 'SE', 'NW', 'SW', 'NE'];
for (const dir of allDirs) {
  const { dr, dc } = DIRECTION_DELTAS[dir];
  assert(Math.abs(dr) <= 1 && Math.abs(dc) <= 1 && (dr !== 0 || dc !== 0), `Direction ${dir} has valid unit delta (${dr},${dc})`);
}

// -----------------------------------------------------------------------------
// 2. Standard Difficulty Puzzle Generation
// -----------------------------------------------------------------------------
console.log('\n--- 2. Difficulty Presets & Grid Generation ---');
for (const diff of ['easy', 'medium', 'hard', 'expert'] as const) {
  const preset = DIFFICULTY_PRESETS[diff];
  const { themeName, words } = pickRandomWordsForDifficulty(diff);
  const res = generateWordSearchPuzzle({
    title: themeName,
    gridSize: preset.gridSize,
    difficulty: diff,
    allowDiagonal: preset.allowDiagonal,
    allowBackward: preset.allowBackward,
    words
  });

  assert(res.ok && Boolean(res.puzzle), `${preset.label} puzzle generated (${preset.gridSize}×${preset.gridSize})`);
  const p = res.puzzle!;
  assert(p.grid.length === preset.gridSize && p.grid.every((r) => r.length === preset.gridSize), `${preset.label} grid dimensions are ${preset.gridSize}×${preset.gridSize}`);
  assert(p.placements.length === words.length, `${preset.label} placed all ${words.length} words without omission`);

  // Verify every placed word's letters actually match grid cells
  for (const placed of p.placements) {
    const spelled = placed.cells.map((c) => p.grid[c.row][c.col]).join('');
    assert(spelled === placed.word, `${preset.label}: '${placed.word}' verified in grid along ${placed.direction}`);
  }
}

// -----------------------------------------------------------------------------
// 3. Forward, Backward, Drag & Snap Selection + Invalid Selections
// -----------------------------------------------------------------------------
console.log('\n--- 3. Selection Math (Forward, Backward, Snap, Invalid) ---');
const customRes = generateWordSearchPuzzle({
  title: 'Direction Test',
  gridSize: 10,
  difficulty: 'hard',
  allowDiagonal: true,
  allowBackward: true,
  words: ['GALAXY', 'ORBIT', 'COMET', 'PULSAR'],
  isCustom: true
});
assert(customRes.ok && Boolean(customRes.puzzle), 'Test puzzle generated for selection checks');
const tp = customRes.puzzle!;
const foundSet = new Set<string>();

// Forward selection of GALAXY
const galaxyPlaced = tp.placements.find((p) => p.word === 'GALAXY')!;
const forwardLine = getLineCells(galaxyPlaced.start, galaxyPlaced.end);
assert(forwardLine.length === 6, 'getLineCells returns exact 6 cells for GALAXY');
const forwardMatch = checkSelectionMatch(forwardLine, tp.grid, tp.placements, foundSet);
assert(forwardMatch?.word === 'GALAXY', 'Forward drag selection matches GALAXY');

// Backward selection of GALAXY (dragging from end -> start)
const backwardLine = getLineCells(galaxyPlaced.end, galaxyPlaced.start);
const backwardMatch = checkSelectionMatch(backwardLine, tp.grid, tp.placements, foundSet);
assert(backwardMatch?.word === 'GALAXY', 'Backward drag selection (end -> start) also matches GALAXY');

// Mark GALAXY found and ensure duplicate selection does not re-match
foundSet.add('GALAXY');
const repeatMatch = checkSelectionMatch(forwardLine, tp.grid, tp.placements, foundSet);
assert(repeatMatch === null, 'Already-found word is not matched twice');

// Invalid single-cell selection
const singleCellMatch = checkSelectionMatch([galaxyPlaced.start], tp.grid, tp.placements, foundSet);
assert(singleCellMatch === null, 'Single cell click does not match a word');

// Invalid non-straight line
const crookedLine = getLineCells({ row: 0, col: 0 }, { row: 2, col: 1 });
assert(crookedLine.length === 0, 'Non-axis / non-45-deg coordinates return empty line');

// Snap-to-straight-line for touchscreen finger jitter
const snappedDiag = snapToStraightLine({ row: 2, col: 2 }, { row: 5, col: 4 }, 10);
assert(snappedDiag.length >= 3, 'snapToStraightLine cleanly snaps slightly off-axis touch drag onto valid ray');

// Simulate full puzzle completion
for (const pl of tp.placements) {
  if (!foundSet.has(pl.word)) {
    const line = getLineCells(pl.start, pl.end);
    const m = checkSelectionMatch(line, tp.grid, tp.placements, foundSet);
    assert(m?.word === pl.word, `Completed finding '${pl.word}'`);
    foundSet.add(pl.word);
  }
}
assert(foundSet.size === tp.placements.length, 'All puzzle words found -> puzzle complete');

// -----------------------------------------------------------------------------
// 4. Custom Word Validation & Impossible Grid Handling
// -----------------------------------------------------------------------------
console.log('\n--- 4. Custom Builder Validation & Impossible Word Lists ---');
const emptyVal = validateCustomPuzzleInput(['', '   '], 10);
assert(!emptyVal.valid && emptyVal.errors.length > 0, 'Empty word list rejected');

const dupVal = validateCustomPuzzleInput(['ALPHA', 'alpha', 'BETA'], 10);
assert(!dupVal.valid && dupVal.errors.some((e) => e.toLowerCase().includes('duplicate')), 'Duplicate words rejected');

const tooLongVal = validateCustomPuzzleInput(['SUPERNOVA', 'STAR'], 6);
assert(!tooLongVal.valid && (tooLongVal.recommendedGridSize ?? 0) >= 9, 'Word longer than 6×6 grid rejected with larger recommended grid size');

const tooManyVal = validateCustomPuzzleInput(
  ['AAAAAA', 'BBBBBB', 'CCCCCC', 'DDDDDD', 'EEEEEE', 'FFFFFF', 'GGGGGG'],
  6
);
assert(!tooManyVal.valid && (tooManyVal.recommendedGridSize ?? 0) > 6, 'Too many words for 6×6 grid rejected with larger recommended grid size');

// -----------------------------------------------------------------------------
// 5. Challenge URL Encoding & Exact Restoration
// -----------------------------------------------------------------------------
console.log('\n--- 5. Challenge URL Serialization & Restoration ---');
const encoded = encodeChallengePayload(tp);
assert(encoded.length > 20 && !encoded.includes('+') && !encoded.includes('/'), 'Challenge payload encoded as URL-safe Base64URL');

const decoded = decodeChallengePayload(encoded);
assert(decoded !== null, 'Challenge payload decoded successfully');
assert(decoded!.title === tp.title, 'Challenge title restored accurately');
assert(decoded!.gridSize === tp.gridSize, 'Challenge gridSize restored accurately');
assert(
  JSON.stringify(decoded!.grid) === JSON.stringify(tp.grid),
  'Challenge restores the EXACT same letter grid'
);
assert(
  decoded!.placements.map((p) => p.word).join(',') === tp.placements.map((p) => p.word).join(','),
  'Challenge restores the EXACT same word list'
);

assert(decodeChallengePayload('invalid_corrupt_payload') === null, 'Corrupted challenge payload safely returns null');

console.log('\n✅ ALL WORD SEARCH ENGINE & CHALLENGE TESTS PASSED!\n');
