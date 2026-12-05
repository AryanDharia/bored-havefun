import { getStorageItem, setStorageItem } from '../../lib/storage';
import { getDateKey } from './generator';
import type { Difficulty, QueensStats, SavedCustomBoard } from './types';

const STATS_KEY = 'queens_stats_v1';
const CUSTOM_BOARDS_KEY = 'queens_custom_boards_v1';

const DEFAULT_STATS: QueensStats = {
  dailyCompletedDates: [],
  dailyStreak: 0,
  lastDailyDate: null,
  bestTimes: {},
  totalSolved: 0,
};

export function getQueensStats(): QueensStats {
  return getStorageItem<QueensStats>(STATS_KEY, DEFAULT_STATS);
}

function isYesterday(prevDateKey: string, todayKey: string): boolean {
  const prev = new Date(`${prevDateKey}T00:00:00`);
  const today = new Date(`${todayKey}T00:00:00`);
  const diffDays = Math.round((today.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays === 1;
}

export function recordQueensCompletion(
  mode: 'daily' | 'random' | 'custom' | 'challenge',
  difficulty: Difficulty | 'custom',
  elapsedSeconds: number,
  targetDateKey: string = getDateKey()
): { stats: QueensStats; isNewBest: boolean } {
  const current = getQueensStats();
  const next: QueensStats = {
    ...current,
    dailyCompletedDates: [...current.dailyCompletedDates],
    bestTimes: { ...current.bestTimes },
    totalSolved: current.totalSolved + 1,
  };

  let isNewBest = false;

  if (mode === 'daily') {
    if (!next.dailyCompletedDates.includes(targetDateKey)) {
      next.dailyCompletedDates.push(targetDateKey);
      if (current.lastDailyDate && isYesterday(current.lastDailyDate, targetDateKey)) {
        next.dailyStreak = current.dailyStreak + 1;
      } else if (current.lastDailyDate === targetDateKey) {
        next.dailyStreak = current.dailyStreak;
      } else {
        next.dailyStreak = 1;
      }
      next.lastDailyDate = targetDateKey;
    }

    const prevBest = next.bestTimes.daily;
    if (prevBest === undefined || elapsedSeconds < prevBest) {
      next.bestTimes.daily = elapsedSeconds;
      isNewBest = true;
    }
  } else if (difficulty !== 'custom') {
    const prevBest = next.bestTimes[difficulty];
    if (prevBest === undefined || elapsedSeconds < prevBest) {
      next.bestTimes[difficulty] = elapsedSeconds;
      isNewBest = true;
    }
  }

  setStorageItem(STATS_KEY, next);
  return { stats: next, isNewBest };
}

export function getSavedCustomBoards(): SavedCustomBoard[] {
  return getStorageItem<SavedCustomBoard[]>(CUSTOM_BOARDS_KEY, []);
}

export function saveCustomBoard(board: SavedCustomBoard): SavedCustomBoard[] {
  const existing = getSavedCustomBoards();
  const filtered = existing.filter((b) => b.id !== board.id);
  const next = [board, ...filtered].slice(0, 25);
  setStorageItem(CUSTOM_BOARDS_KEY, next);
  return next;
}

export function deleteCustomBoard(boardId: string): SavedCustomBoard[] {
  const existing = getSavedCustomBoards();
  const next = existing.filter((b) => b.id !== boardId);
  setStorageItem(CUSTOM_BOARDS_KEY, next);
  return next;
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
