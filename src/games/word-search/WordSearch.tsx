import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { GameLayout } from '../../components/GameLayout';
import { GAMES } from '../../lib/gamesRegistry';
import { sounds } from '../../lib/audio';
import { saveHighScore } from '../../lib/storage';
import confetti from 'canvas-confetti';
import type {
  GeneratedPuzzle,
  GridCoord,
  SavedCustomPuzzle,
  WordSearchDifficulty
} from './types';
import { DIFFICULTY_PRESETS, pickRandomWordsForDifficulty } from './wordBank';
import {
  buildChallengeShareUrl,
  checkSelectionMatch,
  decodeChallengePayload,
  deleteSavedCustomPuzzle,
  extractChallengeParamFromLocation,
  FOUND_WORD_COLORS,
  generateWordSearchPuzzle,
  loadSavedCustomPuzzles,
  saveCustomPuzzleToStorage,
  snapToStraightLine
} from './wordSearchEngine';
import { CreateCustomModal } from './CreateCustomModal';
import {
  Clock,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Trophy,
  Check,
  SkipForward,
  Bookmark,
  Trash2,
  Target
} from 'lucide-react';

function createStandardPuzzle(difficulty: WordSearchDifficulty): GeneratedPuzzle {
  const preset = DIFFICULTY_PRESETS[difficulty];
  const { themeName, words } = pickRandomWordsForDifficulty(difficulty);
  const res = generateWordSearchPuzzle({
    title: `${themeName}`,
    gridSize: preset.gridSize,
    difficulty,
    allowDiagonal: preset.allowDiagonal,
    allowBackward: preset.allowBackward,
    words,
    isCustom: false,
    categoryLabel: themeName
  });

  if (res.ok && res.puzzle) {
    return res.puzzle;
  }

  // Deterministic fallback if random theme words had an unlikely packing conflict
  const fallback = generateWordSearchPuzzle({
    title: 'Classic Arcade',
    gridSize: Math.max(preset.gridSize, 10),
    difficulty,
    allowDiagonal: true,
    allowBackward: preset.allowBackward,
    words: ['PLAY', 'GAME', 'STAR', 'CODE', 'WORD', 'HERO'],
    isCustom: false,
    categoryLabel: 'Classic Arcade'
  });
  return fallback.puzzle!;
}

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const WordSearch: React.FC = () => {
  const gameInfo = GAMES.find((g) => g.id === 'word-search')!;

  const [difficulty, setDifficulty] = useState<WordSearchDifficulty>('medium');
  const [puzzle, setPuzzle] = useState<GeneratedPuzzle>(() => {
    const challengeParam = extractChallengeParamFromLocation();
    if (challengeParam) {
      const decoded = decodeChallengePayload(challengeParam);
      if (decoded) return decoded;
    }
    return createStandardPuzzle('medium');
  });

  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [dragStart, setDragStart] = useState<GridCoord | null>(null);
  const [dragCells, setDragCells] = useState<GridCoord[]>([]);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const [seconds, setSeconds] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [attempts, setAttempts] = useState<number>(0);
  const [hintsLeft, setHintsLeft] = useState<number>(() =>
    DIFFICULTY_PRESETS[puzzle.difficulty].hintsAllowed
  );
  const [hintsUsed, setHintsUsed] = useState<number>(0);
  const [hintCoord, setHintCoord] = useState<GridCoord | null>(null);

  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isComplete, setIsComplete] = useState<boolean>(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [savedCustoms, setSavedCustoms] = useState<SavedCustomPuzzle[]>(() =>
    loadSavedCustomPuzzles()
  );
  const [copiedChallenge, setCopiedChallenge] = useState<boolean>(false);

  const gridRef = useRef<HTMLDivElement>(null);

  // Sync difficulty selector with initial challenge puzzle if loaded from URL
  useEffect(() => {
    setDifficulty(puzzle.difficulty);
  }, [puzzle.id, puzzle.difficulty]);

  // Timer tick
  useEffect(() => {
    if (isPaused || isComplete) return;
    const timer = setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isPaused, isComplete]);

  // Reset per-puzzle play state when loading a new puzzle
  const startLoadedPuzzle = useCallback((nextPuzzle: GeneratedPuzzle) => {
    setPuzzle(nextPuzzle);
    setFoundWords([]);
    setDragStart(null);
    setDragCells([]);
    setIsDragging(false);
    setSeconds(0);
    setScore(0);
    setAttempts(0);
    setHintsLeft(DIFFICULTY_PRESETS[nextPuzzle.difficulty].hintsAllowed);
    setHintsUsed(0);
    setHintCoord(null);
    setIsPaused(false);
    setIsComplete(false);
    setFeedbackBanner(null);
  }, []);

  const handleSelectDifficulty = (nextDiff: WordSearchDifficulty) => {
    sounds.playClick();
    setDifficulty(nextDiff);
    const next = createStandardPuzzle(nextDiff);
    startLoadedPuzzle(next);
  };

  const handleNextPuzzle = () => {
    sounds.playClick();
    const next = createStandardPuzzle(difficulty);
    startLoadedPuzzle(next);
  };

  const handleRestartSamePuzzle = () => {
    sounds.playClick();
    startLoadedPuzzle({ ...puzzle });
  };

  const handleUseHint = () => {
    if (hintsLeft <= 0 || isPaused || isComplete) return;
    const foundSet = new Set(foundWords);
    const remaining = puzzle.placements.filter((p) => !foundSet.has(p.word));
    if (remaining.length === 0) return;

    const target = remaining[Math.floor(Math.random() * remaining.length)];
    sounds.playScore();
    setHintCoord(target.start);
    setHintsLeft((h) => h - 1);
    setHintsUsed((u) => u + 1);
    setFeedbackBanner(`Hint: Look for "${target.word}" starting at row ${target.start.row + 1}, col ${target.start.col + 1}!`);
  };

  const handleShareChallenge = async () => {
    const shareUrl = buildChallengeShareUrl(puzzle);
    try {
      await navigator.clipboard.writeText(shareUrl);
      sounds.playScore();
      setCopiedChallenge(true);
      setFeedbackBanner('Challenge link copied! Send it to a friend to play this exact grid.');
      setTimeout(() => setCopiedChallenge(false), 2500);
    } catch {
      window.prompt('Copy this Word Search challenge URL:', shareUrl);
    }
  };

  const handleSaveCustom = (customPuzzle: GeneratedPuzzle) => {
    const updated = saveCustomPuzzleToStorage(customPuzzle);
    setSavedCustoms(updated);
  };

  const handleLoadSavedCustom = (item: SavedCustomPuzzle) => {
    const decoded = decodeChallengePayload(item.encoded);
    if (decoded) {
      sounds.playClick();
      startLoadedPuzzle(decoded);
    }
  };

  const handleDeleteSavedCustom = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    sounds.playClick();
    setSavedCustoms(deleteSavedCustomPuzzle(id));
  };

  // ---------------------------------------------------------------------------
  // Pointer / Touch Drag Selection Handlers (Desktop + Mobile Touchscreens)
  // ---------------------------------------------------------------------------
  const getCoordFromPoint = (clientX: number, clientY: number): GridCoord | null => {
    const el = document.elementFromPoint(clientX, clientY) as HTMLElement | null;
    if (!el) return null;
    const cellEl = el.closest('[data-ws-row]') as HTMLElement | null;
    if (!cellEl) return null;
    const row = Number(cellEl.dataset.wsRow);
    const col = Number(cellEl.dataset.wsCol);
    if (Number.isNaN(row) || Number.isNaN(col)) return null;
    return { row, col };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isPaused || isComplete) return;
    const coord = getCoordFromPoint(e.clientX, e.clientY);
    if (!coord) return;

    e.preventDefault();
    setIsDragging(true);
    setDragStart(coord);
    setDragCells([coord]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStart || isPaused || isComplete) return;
    const coord = getCoordFromPoint(e.clientX, e.clientY);
    if (!coord) return;

    const snapped = snapToStraightLine(dragStart, coord, puzzle.gridSize);
    setDragCells(snapped);
  };

  const finishSelection = useCallback(() => {
    if (!isDragging) return;
    setIsDragging(false);

    if (dragCells.length >= 2) {
      setAttempts((a) => a + 1);
      const foundSet = new Set(foundWords);
      const matched = checkSelectionMatch(dragCells, puzzle.grid, puzzle.placements, foundSet);

      if (matched) {
        sounds.playScore();
        const nextFound = [...foundWords, matched.word];
        setFoundWords(nextFound);
        if (hintCoord && matched.start.row === hintCoord.row && matched.start.col === hintCoord.col) {
          setHintCoord(null);
        }

        const mult = DIFFICULTY_PRESETS[puzzle.difficulty].scoreMultiplier;
        const wordPoints = Math.round(matched.word.length * 25 * mult);
        const nextScore = score + wordPoints;

        if (nextFound.length === puzzle.placements.length) {
          // Victory! Add time & accuracy bonus
          const speedBonus = Math.max(0, Math.round((300 - seconds) * mult));
          const accuracyRatio = (nextFound.length) / Math.max(1, attempts + 1);
          const accuracyBonus = Math.round(accuracyRatio * 150);
          const finalTotal = nextScore + speedBonus + accuracyBonus;
          setScore(finalTotal);
          setIsComplete(true);
          saveHighScore('word-search', finalTotal);
          sounds.playWin();
          setFeedbackBanner(`Puzzle Complete! +${wordPoints + speedBonus + accuracyBonus} pts`);
          confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
        } else {
          setScore(nextScore);
          setFeedbackBanner(`Found ${matched.word}! +${wordPoints} pts`);
        }
      } else {
        sounds.playClick();
      }
    }

    setDragStart(null);
    setDragCells([]);
  }, [isDragging, dragCells, foundWords, puzzle, hintCoord, score, seconds, attempts]);

  // Global pointerup safety net if finger/mouse releases outside grid
  useEffect(() => {
    if (!isDragging) return;
    const onUp = () => finishSelection();
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [isDragging, finishSelection]);

  // Precompute cell lookup maps for fast rendering
  const foundCellColorMap = useMemo(() => {
    const map = new Map<string, number>();
    const foundSet = new Set(foundWords);
    for (const p of puzzle.placements) {
      if (!foundSet.has(p.word)) continue;
      for (const cell of p.cells) {
        map.set(`${cell.row},${cell.col}`, p.colorIndex);
      }
    }
    return map;
  }, [foundWords, puzzle.placements]);

  const activeDragSet = useMemo(() => {
    const set = new Set<string>();
    for (const c of dragCells) {
      set.add(`${c.row},${c.col}`);
    }
    return set;
  }, [dragCells]);

  const activeDragWord = useMemo(() => {
    return dragCells.map((c) => puzzle.grid[c.row]?.[c.col] ?? '').join('');
  }, [dragCells, puzzle.grid]);

  const accuracy = attempts > 0 ? Math.min(100, Math.round((foundWords.length / attempts) * 100)) : 100;

  const cellTextClass =
    puzzle.gridSize >= 15
      ? 'text-[10px] xs:text-xs sm:text-sm'
      : puzzle.gridSize >= 12
        ? 'text-xs sm:text-base'
        : 'text-sm sm:text-lg';

  return (
    <GameLayout
      game={gameInfo}
      score={score}
      onRestart={handleRestartSamePuzzle}
      headerControls={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setShowCreateModal(true);
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-orange-500/20 hover:bg-orange-500/30 border border-orange-500/40 text-orange-300 text-xs font-mono font-bold transition-all cursor-pointer"
            title="Create Your Own Word Search"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden xs:inline">Create</span>
          </button>

          <button
            type="button"
            onClick={handleShareChallenge}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-500/40 text-indigo-200 text-xs font-mono font-bold transition-all cursor-pointer"
            title="Copy Challenge Link"
          >
            {copiedChallenge ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5 text-indigo-400" />}
            <span className="hidden sm:inline">{copiedChallenge ? 'Copied' : 'Challenge'}</span>
          </button>
        </div>
      }
    >
      <div className="w-full max-w-4xl mx-auto flex flex-col gap-3 sm:gap-4 select-none pb-6">
        {/* ================================================================ */}
        {/* 1. DIFFICULTY & CREATE YOUR OWN BAR                              */}
        {/* ================================================================ */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-[#11131c] border border-white/10 rounded-2xl p-2.5 sm:p-3">
          <div className="grid grid-cols-4 gap-1.5 flex-1">
            {(['easy', 'medium', 'hard', 'expert'] as WordSearchDifficulty[]).map((diff) => {
              const isActive = difficulty === diff && !puzzle.isCustom;
              return (
                <button
                  key={diff}
                  type="button"
                  onClick={() => handleSelectDifficulty(diff)}
                  className={`py-2 px-2 rounded-xl text-[11px] sm:text-xs font-mono font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    isActive
                      ? 'bg-orange-500 text-slate-950 shadow-md shadow-orange-500/20'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 border border-white/5'
                  }`}
                >
                  {DIFFICULTY_PRESETS[diff].label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setShowCreateModal(true);
            }}
            className="py-2 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-slate-950 font-mono font-black text-xs uppercase tracking-wider shadow-md flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Create Your Own</span>
          </button>
        </div>

        {/* Saved Custom Puzzles Strip (if any saved locally) */}
        {savedCustoms.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1 shrink-0">
              <Bookmark className="w-3 h-3 text-orange-400" />
              Saved:
            </span>
            {savedCustoms.map((item) => (
              <div
                key={item.id}
                onClick={() => handleLoadSavedCustom(item)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-mono text-slate-200 cursor-pointer shrink-0"
              >
                <span className="truncate max-w-[120px] font-bold">{item.title}</span>
                <span className="text-[10px] text-slate-400">{item.gridSize}×{item.gridSize}</span>
                <button
                  type="button"
                  onClick={(e) => handleDeleteSavedCustom(e, item.id)}
                  className="text-slate-500 hover:text-rose-400 cursor-pointer ml-0.5"
                  aria-label={`Delete ${item.title}`}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* ================================================================ */}
        {/* 2. TELEMETRY HUD (TIMER, PROGRESS, SCORE, HINTS, CONTROLS)       */}
        {/* ================================================================ */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="bg-[#11131c] border border-white/10 rounded-xl px-3 py-2 flex items-center justify-between">
            <span className="text-[10px] font-mono text-slate-400 uppercase flex items-center gap-1">
              <Clock className="w-3 h-3 text-orange-400" /> Time
            </span>
            <span className="font-mono font-bold text-sm text-white">{formatDuration(seconds)}</span>
          </div>

          <div className="bg-[#11131c] border border-white/10 rounded-xl px-3 py-2 flex items-center justify-between">
            <span className="text-[10px] font-mono text-slate-400 uppercase flex items-center gap-1">
              <Target className="w-3 h-3 text-emerald-400" /> Found
            </span>
            <span className="font-mono font-bold text-sm text-emerald-400">
              {foundWords.length} / {puzzle.placements.length}
            </span>
          </div>

          <div className="bg-[#11131c] border border-white/10 rounded-xl px-3 py-2 flex items-center justify-between">
            <span className="text-[10px] font-mono text-slate-400 uppercase flex items-center gap-1">
              <Trophy className="w-3 h-3 text-amber-400" /> Score
            </span>
            <span className="font-mono font-bold text-sm text-amber-400">{score}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleUseHint}
              disabled={hintsLeft <= 0 || isPaused || isComplete}
              className="flex-1 h-full py-2 px-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 border border-amber-500/30 text-amber-300 font-mono font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
              title="Reveal starting letter of an unfound word"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>Hint ({hintsLeft})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setIsPaused((p) => !p);
              }}
              disabled={isComplete}
              className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-40 border border-white/10 text-slate-200 cursor-pointer"
              aria-label={isPaused ? 'Resume' : 'Pause'}
              title={isPaused ? 'Resume' : 'Pause'}
            >
              {isPaused ? <Play className="w-4 h-4 text-emerald-400" /> : <Pause className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* ================================================================ */}
        {/* 3. MAIN PLAY AREA: INTERACTIVE GRID + WORD LIST                  */}
        {/* ================================================================ */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-4 items-start">
          {/* LEFT: GRID + ACTIVE SELECTION PILL */}
          <div className="flex flex-col items-center gap-2.5 w-full">
            {/* Active Puzzle Banner & Selection Preview */}
            <div className="w-full max-w-[480px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#11131c] border border-white/10">
              <div className="min-w-0">
                <span className="text-[10px] font-mono text-orange-400 uppercase font-bold block truncate">
                  {puzzle.isCustom ? 'Custom Puzzle' : puzzle.categoryLabel || 'Word Search'} • {puzzle.gridSize}×{puzzle.gridSize}
                </span>
                <span className="text-xs sm:text-sm font-bold text-white truncate block">
                  {puzzle.title}
                </span>
              </div>

              <div className="px-2.5 py-1 rounded-lg bg-black/50 border border-white/10 font-mono text-xs font-black tracking-widest text-orange-300 min-w-[96px] text-center shrink-0">
                {activeDragWord || (feedbackBanner ? '✓' : 'DRAG')}
              </div>
            </div>

            {feedbackBanner && (
              <div className="w-full max-w-[480px] px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-mono text-center">
                {feedbackBanner}
              </div>
            )}

            {/* LETTER GRID CONTAINER */}
            <div className="relative w-full max-w-[480px] aspect-square bg-[#0e1019] border border-white/10 rounded-2xl p-2 sm:p-3 shadow-2xl">
              <div
                ref={gridRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                className="w-full h-full grid gap-1 touch-none select-none"
                style={{
                  gridTemplateColumns: `repeat(${puzzle.gridSize}, minmax(0, 1fr))`,
                  gridTemplateRows: `repeat(${puzzle.gridSize}, minmax(0, 1fr))`
                }}
              >
                {puzzle.grid.map((row, r) =>
                  row.map((letter, c) => {
                    const key = `${r},${c}`;
                    const isSelected = activeDragSet.has(key);
                    const foundColorIdx = foundCellColorMap.get(key);
                    const isHint = hintCoord?.row === r && hintCoord?.col === c;

                    let cellClasses =
                      'bg-white/[0.04] border-white/[0.06] text-slate-200 hover:bg-white/[0.08]';

                    if (isSelected) {
                      cellClasses =
                        'bg-orange-500 border-orange-300 text-slate-950 scale-105 shadow-md shadow-orange-500/30 z-10';
                    } else if (foundColorIdx !== undefined) {
                      const style = FOUND_WORD_COLORS[foundColorIdx % FOUND_WORD_COLORS.length];
                      cellClasses = `${style.bg} ${style.border} ${style.text}`;
                    } else if (isHint) {
                      cellClasses =
                        'bg-amber-500/30 border-amber-400 text-amber-200 animate-pulse ring-2 ring-amber-400/50';
                    }

                    return (
                      <div
                        key={key}
                        data-ws-row={r}
                        data-ws-col={c}
                        className={`flex items-center justify-center rounded-md sm:rounded-lg border font-mono font-black transition-transform duration-75 cursor-pointer ${cellTextClass} ${cellClasses}`}
                      >
                        {isPaused ? '•' : letter}
                      </div>
                    );
                  })
                )}
              </div>

              {/* PAUSE OVERLAY */}
              {isPaused && !isComplete && (
                <div className="absolute inset-0 bg-black/85 backdrop-blur-md rounded-2xl flex flex-col items-center justify-center p-6 text-center z-20 gap-3">
                  <Pause className="w-10 h-10 text-orange-400" />
                  <h3 className="text-xl font-black text-white">GAME PAUSED</h3>
                  <p className="text-xs font-mono text-slate-400">
                    Letters are hidden while paused.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsPaused(false)}
                    className="px-6 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-mono font-black text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Resume Puzzle</span>
                  </button>
                </div>
              )}

              {/* VICTORY OVERLAY */}
              {isComplete && (
                <div className="absolute inset-0 bg-[#080a12]/95 backdrop-blur-md rounded-2xl flex flex-col items-center justify-center p-4 sm:p-6 text-center z-20 gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                    <Trophy className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[10px] font-mono font-bold text-emerald-400 uppercase tracking-widest block">
                      All Words Found!
                    </span>
                    <h3 className="text-xl sm:text-2xl font-black text-white">Puzzle Complete</h3>
                  </div>

                  <div className="w-full max-w-xs grid grid-cols-3 gap-2 font-mono text-xs">
                    <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                      <span className="text-[10px] text-slate-400 block">TIME</span>
                      <span className="font-bold text-white">{formatDuration(seconds)}</span>
                    </div>
                    <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                      <span className="text-[10px] text-slate-400 block">ACCURACY</span>
                      <span className="font-bold text-emerald-400">{accuracy}%</span>
                    </div>
                    <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                      <span className="text-[10px] text-slate-400 block">SCORE</span>
                      <span className="font-bold text-amber-400">{score}</span>
                    </div>
                  </div>

                  <div className="w-full max-w-xs grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleNextPuzzle}
                      className="col-span-2 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-slate-950 font-mono font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <SkipForward className="w-4 h-4" />
                      <span>Next Puzzle</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleShareChallenge}
                      className="py-2 px-3 rounded-xl bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-500/40 text-indigo-200 font-mono font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Challenge</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleRestartSamePuzzle}
                      className="py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-mono font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Replay</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Utility Row */}
            <div className="w-full max-w-[480px] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleRestartSamePuzzle}
                className="flex-1 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 font-mono font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restart</span>
              </button>

              <button
                type="button"
                onClick={handleNextPuzzle}
                className="flex-1 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-mono font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5 text-orange-400" />
                <span>Next Puzzle</span>
              </button>

              <button
                type="button"
                onClick={handleShareChallenge}
                className="flex-1 py-2 px-3 rounded-xl bg-indigo-600/25 hover:bg-indigo-600/40 border border-indigo-500/40 text-indigo-200 font-mono font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedChallenge ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
                <span>{copiedChallenge ? 'Copied!' : 'Share'}</span>
              </button>
            </div>
          </div>

          {/* RIGHT / BOTTOM: WORD LIST PANEL */}
          <div className="w-full bg-[#11131c] border border-white/10 rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="text-xs font-mono font-bold text-slate-300 uppercase tracking-wider">
                Words to Find
              </span>
              <span className="text-xs font-mono font-bold text-orange-400">
                {puzzle.placements.length - foundWords.length} left
              </span>
            </div>

            <div className="flex flex-wrap lg:grid lg:grid-cols-2 gap-1.5">
              {puzzle.placements.map((p) => {
                const isFound = foundWords.includes(p.word);
                const style = FOUND_WORD_COLORS[p.colorIndex % FOUND_WORD_COLORS.length];

                return (
                  <div
                    key={p.word}
                    className={`px-2.5 py-1.5 rounded-lg border font-mono text-xs font-bold flex items-center justify-between gap-1.5 transition-all ${
                      isFound
                        ? `${style.badge} line-through opacity-80`
                        : 'bg-white/[0.03] border-white/10 text-slate-200'
                    }`}
                  >
                    <span className="truncate">{p.word}</span>
                    {isFound && <Check className="w-3 h-3 shrink-0" />}
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-white/10 text-[11px] font-mono text-slate-400 flex items-center justify-between">
              <span>Accuracy: {accuracy}%</span>
              <span>Hints Used: {hintsUsed}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Create Your Own Modal */}
      <CreateCustomModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onStartCustomPuzzle={startLoadedPuzzle}
        onSavePuzzle={handleSaveCustom}
      />
    </GameLayout>
  );
};
