export interface ImposterRoleHistory {
  /** Normalized keys of players who were Imposters in the immediately preceding round */
  previousImposterKeys: string[];
  /** Cumulative count of Imposter assignments per player key during the current match */
  counts: Record<string, number>;
  /** Total rounds played in the current match */
  roundsPlayed: number;
}

export interface FairSelectionResult {
  imposterIndices: number[];
  nextHistory: ImposterRoleHistory;
}

export interface VoteCandidate {
  id: number;
  votedForId?: number;
}

export interface VoteTallyResult {
  counts: Record<number, number>;
  maxVotes: number;
  tiedIds: number[];
  accusedId: number | null;
}

export function createEmptyRoleHistory(): ImposterRoleHistory {
  return {
    previousImposterKeys: [],
    counts: {},
    roundsPlayed: 0,
  };
}

/**
 * Normalize a player key using slot index and trimmed lowercase name so player identity
 * stays stable across consecutive rounds of the same group.
 */
export function makePlayerKey(index: number, name: string): string {
  const clean = name.trim().toLowerCase() || `player-${index + 1}`;
  return `${index}:${clean}`;
}

/**
 * Clamp requested imposter count safely for the current player count.
 * For 1 player, returns 1; for >=2 players, keeps at least 1 citizen and caps at 3.
 */
export function clampImposterCount(requested: number, playerCount: number): number {
  if (playerCount <= 1) return Math.max(0, Math.min(1, requested));
  const maxByGroup =
    playerCount >= 7 ? 3 : playerCount >= 5 ? 2 : 1;
  return Math.max(1, Math.min(maxByGroup, playerCount - 1, Math.floor(requested)));
}

/**
 * Returns the list of allowed imposter counts for the setup selector.
 */
export function getAllowedImposterCounts(playerCount: number): number[] {
  const maxAllowed = clampImposterCount(3, playerCount);
  const options: number[] = [];
  for (let i = 1; i <= maxAllowed; i++) options.push(i);
  return options;
}

/**
 * Cryptographically strong uniform float in [0, 1) with fallback to Math.random.
 */
export function defaultSecureRandom(): number {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    const buf = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buf);
    return buf[0] / 0x100000000;
  }
  return Math.random();
}

/**
 * Select `imposterCount` unique Imposter indices fairly and unpredictably:
 * 1. Never repeats the previous round's Imposter(s) when enough other eligible players exist.
 * 2. Softly weights selection toward players with fewer Imposter rounds in the current match
 *    so no single player hogs the role, WITHOUT using a predictable fixed rotation.
 */
export function selectFairImposters(
  playerKeys: string[],
  requestedImposterCount: number,
  history: ImposterRoleHistory,
  rng: () => number = defaultSecureRandom,
): FairSelectionResult {
  const n = playerKeys.length;
  if (n === 0) {
    return {
      imposterIndices: [],
      nextHistory: { ...history, previousImposterKeys: [] },
    };
  }

  const targetCount = clampImposterCount(requestedImposterCount, n);
  const prevSet = new Set(history.previousImposterKeys);

  // Start by excluding previous round's imposters if we have enough fresh players
  const freshIndices: number[] = [];
  const repeatIndices: number[] = [];
  for (let i = 0; i < n; i++) {
    if (prevSet.has(playerKeys[i])) {
      repeatIndices.push(i);
    } else {
      freshIndices.push(i);
    }
  }

  const selected: number[] = [];
  const selectedSet = new Set<number>();

  const pickWeightedOne = (pool: number[]): number => {
    // Compute minimum imposter count within this pool
    let minCount = Infinity;
    for (const idx of pool) {
      const c = history.counts[playerKeys[idx]] ?? 0;
      if (c < minCount) minCount = c;
    }

    // Smooth inverse exponential weighting:
    // Players at minCount get weight 1.0, +1 gets 0.25, +2 gets 0.0625, etc.
    // This keeps selection genuinely random while preventing repeated skew.
    const weights = pool.map((idx) => {
      const diff = (history.counts[playerKeys[idx]] ?? 0) - minCount;
      return Math.pow(0.25, diff);
    });

    const totalWeight = weights.reduce((acc, w) => acc + w, 0);
    let r = Math.max(0, Math.min(0.999999999, rng())) * totalWeight;
    for (let i = 0; i < pool.length; i++) {
      r -= weights[i];
      if (r <= 0) return pool[i];
    }
    return pool[pool.length - 1];
  };

  // Fill from fresh (non-previous-round) players first
  const availFresh = [...freshIndices];
  while (selected.length < targetCount && availFresh.length > 0) {
    const chosen = pickWeightedOne(availFresh);
    selected.push(chosen);
    selectedSet.add(chosen);
    const removeAt = availFresh.indexOf(chosen);
    if (removeAt !== -1) availFresh.splice(removeAt, 1);
  }

  // Only fall back to previous-round imposters if there aren't enough fresh players
  const availRepeat = [...repeatIndices];
  while (selected.length < targetCount && availRepeat.length > 0) {
    const chosen = pickWeightedOne(availRepeat);
    if (!selectedSet.has(chosen)) {
      selected.push(chosen);
      selectedSet.add(chosen);
    }
    const removeAt = availRepeat.indexOf(chosen);
    if (removeAt !== -1) availRepeat.splice(removeAt, 1);
  }

  selected.sort((a, b) => a - b);

  // Build next immutable history (keeping counts only for active players so leaving players don't distort)
  const nextCounts: Record<string, number> = { ...history.counts };
  for (const key of playerKeys) {
    if (typeof nextCounts[key] !== 'number') {
      nextCounts[key] = 0;
    }
  }
  const previousImposterKeys = selected.map((idx) => {
    const key = playerKeys[idx];
    nextCounts[key] = (nextCounts[key] ?? 0) + 1;
    return key;
  });

  return {
    imposterIndices: selected,
    nextHistory: {
      previousImposterKeys,
      counts: nextCounts,
      roundsPlayed: history.roundsPlayed + 1,
    },
  };
}

/**
 * Generate a randomized speaking order of player indices (Fisher-Yates).
 */
export function shuffleIndices(count: number, rng: () => number = defaultSecureRandom): number[] {
  const arr = Array.from({ length: count }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Tally votes cleanly, preventing invalid/out-of-range targets and detecting ties.
 */
export function tallyPlayerVotes(players: VoteCandidate[]): VoteTallyResult {
  const validIds = new Set(players.map((p) => p.id));
  const counts: Record<number, number> = {};
  for (const p of players) counts[p.id] = 0;

  for (const p of players) {
    if (p.votedForId !== undefined && validIds.has(p.votedForId) && p.votedForId !== p.id) {
      counts[p.votedForId] = (counts[p.votedForId] || 0) + 1;
    }
  }

  let maxVotes = -1;
  let leaders: number[] = [];
  for (const p of players) {
    const v = counts[p.id] || 0;
    if (v > maxVotes) {
      maxVotes = v;
      leaders = [p.id];
    } else if (v === maxVotes) {
      leaders.push(p.id);
    }
  }

  if (leaders.length > 1) {
    return { counts, maxVotes, tiedIds: leaders, accusedId: null };
  }
  return { counts, maxVotes, tiedIds: [], accusedId: leaders[0] ?? null };
}

/**
 * Check whether the caught Imposter's secret word guess matches (ignoring case, articles, simple plurals).
 */
export function checkImposterWordGuess(guess: string, secretWord: string): boolean {
  const norm = (s: string) =>
    s
      .trim()
      .toLowerCase()
      .replace(/^the\s+/, '')
      .replace(/\s+/g, ' ');
  const g = norm(guess);
  const w = norm(secretWord);
  if (!g || !w) return false;
  return g === w || `${g}s` === w || g === `${w}s`;
}
