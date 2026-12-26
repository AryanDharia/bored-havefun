import {
  checkImposterWordGuess,
  clampImposterCount,
  createEmptyRoleHistory,
  makePlayerKey,
  selectFairImposters,
  shuffleIndices,
  tallyPlayerVotes,
} from '../src/games/imposter/imposterEngine.ts';

let passed = 0;
let failed = 0;

function assert(cond: boolean, msg: string) {
  if (cond) {
    passed++;
  } else {
    failed++;
    console.error(`FAIL: ${msg}`);
  }
}

// Deterministic seeded PRNG (Mulberry32) for repeatable simulations
function makeRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

console.log('=== IMPOSTER ROLE FAIRNESS & GAME LOGIC TESTS ===');

// 1. Single Imposter across 1000 rounds for 3P, 4P, 5P, 6P, 8P
for (const n of [3, 4, 5, 6, 8]) {
  const names = Array.from({ length: n }, (_, i) => `P${i + 1}`);
  const keys = names.map((nm, i) => makePlayerKey(i, nm));
  const rng = makeRng(1000 + n);
  let history = createEmptyRoleHistory();
  let prev = -1;
  let consecutiveRepeats = 0;
  const dist = new Array(n).fill(0);
  const ROUNDS = 1000;

  for (let r = 0; r < ROUNDS; r++) {
    const res = selectFairImposters(keys, 1, history, rng);
    assert(res.imposterIndices.length === 1, `${n}P round ${r}: expected 1 imposter`);
    const idx = res.imposterIndices[0];
    if (idx === prev) consecutiveRepeats++;
    dist[idx]++;
    prev = idx;
    history = res.nextHistory;
  }

  const expected = ROUNDS / n;
  const maxDev = Math.max(...dist.map((c) => Math.abs(c - expected)));
  console.log(`${n}P / 1 Imp (1000 rounds): dist=[${dist.join(', ')}], expected=${expected.toFixed(1)}, maxDev=${maxDev.toFixed(1)}, repeats=${consecutiveRepeats}`);
  assert(consecutiveRepeats === 0, `${n}P: zero consecutive repeats expected, got ${consecutiveRepeats}`);
  assert(maxDev <= 6, `${n}P: balanced distribution expected (maxDev=${maxDev.toFixed(1)})`);
}

// 2. Multiple Imposters (2 Imposters with 5P and 6P, 3 Imposters with 8P)
for (const [n, impCount] of [[5, 2], [6, 2], [8, 3]] as const) {
  const keys = Array.from({ length: n }, (_, i) => makePlayerKey(i, `P${i + 1}`));
  const rng = makeRng(5000 + n * 10 + impCount);
  let history = createEmptyRoleHistory();
  let prevSet = new Set<number>();
  let overlapCount = 0;
  let dupCount = 0;
  const dist = new Array(n).fill(0);
  const ROUNDS = 600;

  for (let r = 0; r < ROUNDS; r++) {
    const res = selectFairImposters(keys, impCount, history, rng);
    assert(res.imposterIndices.length === impCount, `${n}P/${impCount}I round ${r}: wrong imposter count`);
    const s = new Set(res.imposterIndices);
    if (s.size !== res.imposterIndices.length) dupCount++;
    for (const idx of res.imposterIndices) {
      if (prevSet.has(idx)) overlapCount++;
      dist[idx]++;
    }
    prevSet = s;
    history = res.nextHistory;
  }

  console.log(`${n}P / ${impCount} Imp (600 rounds): dist=[${dist.join(', ')}], prevRoundOverlaps=${overlapCount}, dups=${dupCount}`);
  assert(dupCount === 0, `${n}P/${impCount}I: zero duplicate role assignments`);
  assert(overlapCount === 0, `${n}P/${impCount}I: zero previous-round overlaps when enough fresh players exist`);
}

// 3. Verify randomness (NOT a fixed rotation!)
{
  const keys = ['0:a', '1:b', '2:c', '3:d'];
  const rng = makeRng(42);
  let history = createEmptyRoleHistory();
  const seq: number[] = [];
  for (let r = 0; r < 24; r++) {
    const res = selectFairImposters(keys, 1, history, rng);
    seq.push(res.imposterIndices[0]);
    history = res.nextHistory;
  }
  const diffs = seq.slice(1).map((v, i) => (v - seq[i] + 4) % 4);
  const allSameStep = diffs.every((d) => d === diffs[0]);
  console.log(`4P sequence (first 24 rounds): [${seq.join(', ')}]`);
  assert(!allSameStep, 'Role selection must NOT be a fixed rotation');
}

// 4. Edge cases
{
  // 1 player
  const r1 = selectFairImposters(['0:solo'], 1, createEmptyRoleHistory(), makeRng(1));
  assert(r1.imposterIndices.length === 1 && r1.imposterIndices[0] === 0, '1P edge case returns [0]');

  // 2 players clamped to 1 imposter even if 3 requested
  assert(clampImposterCount(3, 2) === 1, '2P clamped to 1 imposter');

  // Empty players
  const r0 = selectFairImposters([], 1, createEmptyRoleHistory(), makeRng(1));
  assert(r0.imposterIndices.length === 0, '0P edge case returns []');

  // Player joining/leaving mid-session
  let h = createEmptyRoleHistory();
  const k4 = ['0:a', '1:b', '2:c', '3:d'];
  const s1 = selectFairImposters(k4, 1, h, makeRng(7));
  h = s1.nextHistory;
  const k5 = ['0:a', '1:b', '2:c', '3:d', '4:e'];
  const s2 = selectFairImposters(k5, 1, h, makeRng(8));
  assert(s2.imposterIndices[0] !== s1.imposterIndices[0], 'Player join avoids previous imposter');

  // New match reset
  const fresh = createEmptyRoleHistory();
  assert(fresh.roundsPlayed === 0 && fresh.previousImposterKeys.length === 0, 'History resets cleanly');
}

// 5. Voting tally, tie detection, self-vote prevention
{
  const unanimous = tallyPlayerVotes([
    { id: 0, votedForId: 2 },
    { id: 1, votedForId: 2 },
    { id: 2, votedForId: 0 },
    { id: 3, votedForId: 2 },
  ]);
  assert(unanimous.accusedId === 2 && unanimous.tiedIds.length === 0 && unanimous.counts[2] === 3, 'Unanimous/majority tally');

  const tied = tallyPlayerVotes([
    { id: 0, votedForId: 1 },
    { id: 1, votedForId: 0 },
    { id: 2, votedForId: 0 },
    { id: 3, votedForId: 1 },
  ]);
  assert(tied.accusedId === null && tied.tiedIds.length === 2 && tied.tiedIds.includes(0) && tied.tiedIds.includes(1), 'Tie detection works');

  const selfVoteIgnored = tallyPlayerVotes([
    { id: 0, votedForId: 0 },
    { id: 1, votedForId: 2 },
    { id: 2, votedForId: 1 },
  ]);
  assert(selfVoteIgnored.counts[0] === 0, 'Self-votes are ignored');
}

// 6. Shuffle & word guess normalization
{
  const ord = shuffleIndices(6, makeRng(99));
  assert(ord.length === 6 && new Set(ord).size === 6, 'Shuffle returns permutation');
  assert(checkImposterWordGuess('The pizzas', 'Pizza'), 'Plural + article accepted');
  assert(!checkImposterWordGuess('Burger', 'Pizza'), 'Wrong guess rejected');
}

console.log(`\nPASSED: ${passed}, FAILED: ${failed}`);
if (failed > 0) process.exit(1);
