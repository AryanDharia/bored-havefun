import React, { useState, useEffect, useMemo, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  Crown,
  Calendar,
  Shuffle,
  Paintbrush,
  Share2,
  Undo2,
  Redo2,
  RotateCcw,
  Lightbulb,
  ShieldCheck,
  Sparkles,
  Flame,
  Trophy,
  Timer,
  AlertTriangle,
  Copy,
  Check,
  RefreshCw,
} from 'lucide-react';
import { GameLayout } from '../../components/GameLayout';
import { GAMES } from '../../lib/gamesRegistry';
import { sounds } from '../../lib/audio';
import { QueensBoard } from './QueensBoard';
import { CustomBoardEditor } from './CustomBoardEditor';
import { ChallengeModal } from './ChallengeModal';
import {
  applyAutoXMarks,
  cloneMarks,
  createEmptyMarks,
  getPuzzleHint,
  nextCellMark,
  validateBoardState,
} from './engine';
import { generateDailyQueensPuzzle, generateQueensPuzzle, getDateKey } from './generator';
import { decodeChallengeCode } from './challengeCodec';
import { formatDuration, getQueensStats, recordQueensCompletion } from './storage';
import type { CellMark, Difficulty, PuzzleBoard, QueensStats } from './types';

function readChallengeFromUrl(): {
  board: PuzzleBoard;
  creatorTime?: number;
  creatorMistakes?: number;
} | null {
  if (typeof window === 'undefined') return null;
  const full = `${window.location.search}${window.location.hash}`;
  const match = full.match(/[?&]c=([^&#]+)/);
  if (!match || !match[1]) return null;
  try {
    const decoded = decodeURIComponent(match[1]);
    const res = decodeChallengeCode(decoded);
    if (res.valid && res.board) {
      return {
        board: res.board,
        creatorTime: res.creatorTime,
        creatorMistakes: res.creatorMistakes,
      };
    }
  } catch {
    return null;
  }
  return null;
}

export const QueensGame: React.FC = () => {
  const game = GAMES.find((g) => g.id === 'queens')!;

  const initialUrlChallenge = useMemo(() => readChallengeFromUrl(), []);

  const [activeTab, setActiveTab] = useState<'play' | 'editor'>('play');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [board, setBoard] = useState<PuzzleBoard>(() =>
    initialUrlChallenge ? initialUrlChallenge.board : generateDailyQueensPuzzle()
  );
  const [challengeBenchmark, setChallengeBenchmark] = useState<{
    creatorTime?: number;
    creatorMistakes?: number;
  } | null>(() =>
    initialUrlChallenge
      ? {
          creatorTime: initialUrlChallenge.creatorTime,
          creatorMistakes: initialUrlChallenge.creatorMistakes,
        }
      : null
  );

  const [marks, setMarks] = useState<CellMark[][]>(() =>
    createEmptyMarks(initialUrlChallenge ? initialUrlChallenge.board.size : board.size)
  );
  const [undoStack, setUndoStack] = useState<CellMark[][][]>([]);
  const [redoStack, setRedoStack] = useState<CellMark[][][]>([]);

  const [autoCheck, setAutoCheck] = useState<boolean>(true);
  const [autoX, setAutoX] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [mistakes, setMistakes] = useState<number>(0);
  const [isSolved, setIsSolved] = useState<boolean>(false);
  const [isNewBest, setIsNewBest] = useState<boolean>(false);

  const [hintCell, setHintCell] = useState<{
    row: number;
    col: number;
    type: 'remove_wrong' | 'place_queen';
  } | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [lastTouchedCell, setLastTouchedCell] = useState<{ row: number; col: number } | null>(null);

  const [stats, setStats] = useState<QueensStats>(() => getQueensStats());
  const [challengeModalOpen, setChallengeModalOpen] = useState<boolean>(false);
  const [challengeModalTab, setChallengeModalTab] = useState<'share' | 'join'>('share');
  const [seedCopied, setSeedCopied] = useState<boolean>(false);

  const validation = useMemo(
    () => validateBoardState(marks, board.regions),
    [marks, board.regions]
  );

  const loadNewBoard = useCallback(
    (
      nextBoard: PuzzleBoard,
      benchmark: { creatorTime?: number; creatorMistakes?: number } | null = null
    ) => {
      setBoard(nextBoard);
      setMarks(createEmptyMarks(nextBoard.size));
      setUndoStack([]);
      setRedoStack([]);
      setElapsedSeconds(0);
      setMistakes(0);
      setIsSolved(false);
      setIsNewBest(false);
      setHintCell(null);
      setStatusBanner(null);
      setLastTouchedCell(null);
      setChallengeBenchmark(benchmark);
      setActiveTab('play');
    },
    []
  );

  // Timer tick while actively playing
  useEffect(() => {
    if (activeTab !== 'play' || isSolved) return;
    const id = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [activeTab, isSolved]);

  // Listen for hash changes (e.g. user opens another challenge link)
  useEffect(() => {
    const onHashChange = () => {
      const ch = readChallengeFromUrl();
      if (ch) {
        loadNewBoard(ch.board, {
          creatorTime: ch.creatorTime,
          creatorMistakes: ch.creatorMistakes,
        });
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [loadNewBoard]);

  // Detect puzzle completion
  useEffect(() => {
    if (!isSolved && validation.isSolved) {
      setIsSolved(true);
      sounds.playWin();
      confetti({
        particleCount: 85,
        spread: 70,
        origin: { y: 0.6 },
      });

      const recorded = recordQueensCompletion(
        board.mode,
        board.difficulty,
        elapsedSeconds,
        getDateKey()
      );
      setStats(recorded.stats);
      setIsNewBest(recorded.isNewBest);
      setStatusBanner(
        `Puzzle Solved in ${formatDuration(elapsedSeconds)} with ${mistakes} mistake${mistakes === 1 ? '' : 's'}!`
      );
    }
  }, [validation.isSolved, isSolved, board.mode, board.difficulty, elapsedSeconds, mistakes]);

  const handleCellTap = (row: number, col: number) => {
    if (isSolved) return;

    const current = marks[row][col];
    const nextMark = nextCellMark(current);

    const prevSnapshot = cloneMarks(marks);
    let updated = cloneMarks(marks);
    updated[row][col] = nextMark;

    if (nextMark === 'queen' && autoX) {
      updated = applyAutoXMarks(updated, board.regions);
    }

    const nextValidation = validateBoardState(updated, board.regions);

    // Check if placing this Queen introduced a conflict
    if (nextMark === 'queen' && nextValidation.conflicts.size > validation.conflicts.size) {
      setMistakes((m) => m + 1);
      sounds.playHit();
    } else {
      sounds.playClick();
    }

    setUndoStack((prev) => [...prev.slice(-49), prevSnapshot]);
    setRedoStack([]);
    setMarks(updated);
    setLastTouchedCell({ row, col });
    setHintCell(null);
    setStatusBanner(null);
  };

  const handleUndo = () => {
    if (undoStack.length === 0 || isSolved) return;
    sounds.playClick();
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, cloneMarks(marks)]);
    setMarks(prev);
    setUndoStack((u) => u.slice(0, -1));
    setHintCell(null);
  };

  const handleRedo = () => {
    if (redoStack.length === 0 || isSolved) return;
    sounds.playClick();
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, cloneMarks(marks)]);
    setMarks(next);
    setRedoStack((r) => r.slice(0, -1));
    setHintCell(null);
  };

  const handleClearBoard = () => {
    if (isSolved) return;
    sounds.playClick();
    setUndoStack((u) => [...u.slice(-49), cloneMarks(marks)]);
    setRedoStack([]);
    setMarks(createEmptyMarks(board.size));
    setHintCell(null);
    setStatusBanner('Board cleared.');
  };

  const handleRestartSameBoard = () => {
    loadNewBoard(board, challengeBenchmark);
  };

  const handleHint = () => {
    if (isSolved) return;
    const hint = getPuzzleHint(marks, board.solution);
    if (!hint) return;
    sounds.playScore();
    setHintCell({ row: hint.row, col: hint.col, type: hint.type });
    setStatusBanner(hint.message);
  };

  const handleSwitchToDaily = () => {
    sounds.playClick();
    loadNewBoard(generateDailyQueensPuzzle());
  };

  const handleNewRandom = (diff: Difficulty = difficulty) => {
    sounds.playClick();
    setDifficulty(diff);
    loadNewBoard(generateQueensPuzzle({ mode: 'random', difficulty: diff }));
  };

  const handleToggleAutoX = () => {
    sounds.playClick();
    const next = !autoX;
    setAutoX(next);
    if (next && !isSolved) {
      setUndoStack((u) => [...u.slice(-49), cloneMarks(marks)]);
      setRedoStack([]);
      setMarks((m) => applyAutoXMarks(m, board.regions));
    }
  };

  const copySeed = async () => {
    if (!board.seed) return;
    try {
      await navigator.clipboard.writeText(board.seed);
      setSeedCopied(true);
      setTimeout(() => setSeedCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const bestForCurrent =
    board.mode === 'daily'
      ? stats.bestTimes.daily
      : board.difficulty !== 'custom'
      ? stats.bestTimes[board.difficulty]
      : undefined;

  return (
    <GameLayout
      game={game}
      streak={stats.dailyStreak}
      onRestart={activeTab === 'play' ? handleRestartSameBoard : undefined}
    >
      <div className="w-full max-w-3xl mx-auto flex flex-col gap-4">
        {/* Top Mode Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/[0.03] border border-white/10 p-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleSwitchToDaily}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'play' && board.mode === 'daily'
                  ? 'bg-orange-500 text-slate-950 shadow-md shadow-orange-500/20'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              Daily
            </button>

            <button
              type="button"
              onClick={() => handleNewRandom(difficulty)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'play' && board.mode === 'random'
                  ? 'bg-orange-500 text-slate-950 shadow-md shadow-orange-500/20'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Shuffle className="w-3.5 h-3.5" />
              Random
            </button>

            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setActiveTab('editor');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'editor'
                  ? 'bg-indigo-500 text-white shadow-md shadow-indigo-500/25'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Paintbrush className="w-3.5 h-3.5" />
              Create Board
            </button>

            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setChallengeModalTab('join');
                setChallengeModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white/5 text-amber-300 hover:bg-amber-500/15 border border-amber-500/30 transition-all cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              Challenge
            </button>
          </div>

          {/* Streak & Solved Counter */}
          <div className="flex items-center gap-2 px-2">
            <div className="inline-flex items-center gap-1 text-xs font-bold text-orange-400">
              <Flame className="w-3.5 h-3.5" />
              <span>{stats.dailyStreak}d Streak</span>
            </div>
            {bestForCurrent !== undefined && (
              <div className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400">
                <Trophy className="w-3.5 h-3.5" />
                <span>Best {formatDuration(bestForCurrent)}</span>
              </div>
            )}
          </div>
        </div>

        {activeTab === 'editor' ? (
          <CustomBoardEditor
            onPlayBoard={(customBoard) => loadNewBoard(customBoard)}
            onShareBoard={(customBoard) => {
              setBoard(customBoard);
              setChallengeModalTab('share');
              setChallengeModalOpen(true);
            }}
          />
        ) : (
          <div className="flex flex-col gap-3.5">
            {/* Difficulty Picker (for Random Mode) or Challenge Info Banner */}
            {board.mode === 'random' && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-white/[0.03] border border-white/10">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-400 font-medium mr-1">Difficulty:</span>
                  {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => handleNewRandom(d)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold capitalize border transition-all cursor-pointer ${
                        difficulty === d
                          ? 'bg-orange-500/20 text-orange-300 border-orange-500/50'
                          : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>

                {board.seed && (
                  <button
                    type="button"
                    onClick={copySeed}
                    className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-400 hover:text-white cursor-pointer"
                    title="Copy replayable seed"
                  >
                    {seedCopied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    Seed: {board.seed.slice(0, 12)}
                  </button>
                )}
              </div>
            )}

            {(board.mode === 'challenge' || board.mode === 'custom') && (
              <div className="rounded-2xl bg-indigo-500/10 border border-indigo-400/30 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs sm:text-sm font-bold text-white">
                    {board.title || 'Custom Queens Board'}
                  </div>
                  <div className="text-[11px] text-indigo-200/80">
                    Created by <strong>{board.creator || 'Player'}</strong> • {board.size}×{board.size}
                    {challengeBenchmark?.creatorTime !== undefined && (
                      <>
                        {' '}
                        • Target: <strong>{formatDuration(challengeBenchmark.creatorTime)}</strong> (
                        {challengeBenchmark.creatorMistakes ?? 0} mistakes)
                      </>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setChallengeModalTab('share');
                    setChallengeModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Share
                </button>
              </div>
            )}

            {/* Live HUD Bar: Queens, Timer, Mistakes */}
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 px-3 py-2 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 font-medium">Queens</span>
                <span className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-amber-300">
                  <Crown className="w-3.5 h-3.5 fill-amber-400" />
                  {validation.queenCount}/{board.size}
                </span>
              </div>

              <div className="rounded-2xl bg-white/[0.04] border border-white/10 px-3 py-2 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 font-medium">Time</span>
                <span className="inline-flex items-center gap-1 text-xs sm:text-sm font-mono font-bold text-white">
                  <Timer className="w-3.5 h-3.5 text-sky-400" />
                  {formatDuration(elapsedSeconds)}
                </span>
              </div>

              <div className="rounded-2xl bg-white/[0.04] border border-white/10 px-3 py-2 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 font-medium">Mistakes</span>
                <span
                  className={`text-xs sm:text-sm font-bold ${
                    mistakes > 0 ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                >
                  {mistakes}
                </span>
              </div>
            </div>

            {/* Interactive Grid */}
            <QueensBoard
              size={board.size}
              regions={board.regions}
              marks={marks}
              palette={board.palette}
              validation={validation}
              showConflicts={autoCheck}
              hintCell={hintCell}
              lastTouchedCell={lastTouchedCell}
              isSolved={isSolved}
              onCellTap={handleCellTap}
            />

            {/* Conflict Warning or Hint Banner */}
            {autoCheck && validation.conflictDetails.length > 0 && !isSolved && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/35 px-3 py-2 flex items-center gap-2 text-xs text-rose-200">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{validation.conflictDetails[0].message}</span>
              </div>
            )}

            {statusBanner && !isSolved && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 px-3 py-2 text-xs text-amber-200 text-center font-medium">
                {statusBanner}
              </div>
            )}

            {/* Completion Card */}
            {isSolved && (
              <div className="rounded-2xl bg-emerald-500/15 border border-emerald-400/40 p-4 flex flex-col gap-3 text-center">
                <div className="flex items-center justify-center gap-2 text-emerald-300 font-black text-base sm:text-lg">
                  <Sparkles className="w-5 h-5" />
                  <span>
                    {board.mode === 'daily'
                      ? 'Daily Queens Complete!'
                      : board.mode === 'challenge'
                      ? 'Challenge Complete!'
                      : 'Puzzle Solved!'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-200">
                  <span>
                    Time: <strong className="text-white">{formatDuration(elapsedSeconds)}</strong>
                  </span>
                  <span>•</span>
                  <span>
                    Mistakes: <strong className="text-white">{mistakes}</strong>
                  </span>
                  {isNewBest && (
                    <>
                      <span>•</span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 font-bold">
                        New Best Time!
                      </span>
                    </>
                  )}
                </div>

                {/* Asynchronous Challenge Result Comparison */}
                {board.mode === 'challenge' && challengeBenchmark && (
                  <div className="rounded-xl bg-black/35 border border-white/10 p-3 text-xs text-slate-200">
                    <div className="font-bold text-indigo-300 mb-1">Challenge Result</div>
                    {challengeBenchmark.creatorTime !== undefined ? (
                      <div>
                        Your Time: <strong>{formatDuration(elapsedSeconds)}</strong> ({mistakes}{' '}
                        mistakes) vs {board.creator}:{' '}
                        <strong>{formatDuration(challengeBenchmark.creatorTime)}</strong> (
                        {challengeBenchmark.creatorMistakes ?? 0} mistakes) —{' '}
                        <strong
                          className={
                            elapsedSeconds <= challengeBenchmark.creatorTime
                              ? 'text-emerald-400'
                              : 'text-amber-300'
                          }
                        >
                          {elapsedSeconds < challengeBenchmark.creatorTime
                            ? 'You beat the creator!'
                            : elapsedSeconds === challengeBenchmark.creatorTime
                            ? 'Exact tie!'
                            : 'Completed!'}
                        </strong>
                      </div>
                    ) : (
                      <div>
                        You solved {board.creator}&apos;s &ldquo;{board.title}&rdquo; in{' '}
                        <strong>{formatDuration(elapsedSeconds)}</strong>!
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleNewRandom(difficulty)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Play New Puzzle
                  </button>
                  <button
                    type="button"
                    onClick={handleRestartSameBoard}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs border border-white/10 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Replay Board
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setChallengeModalTab('share');
                      setChallengeModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Challenge Friend
                  </button>
                </div>
              </div>
            )}

            {/* Action Toolbar */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0 || isSolved}
                className="py-2 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-35 border border-white/10 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Undo
              </button>

              <button
                type="button"
                onClick={handleRedo}
                disabled={redoStack.length === 0 || isSolved}
                className="py-2 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-35 border border-white/10 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
              >
                <Redo2 className="w-3.5 h-3.5" />
                Redo
              </button>

              <button
                type="button"
                onClick={handleClearBoard}
                disabled={isSolved}
                className="py-2 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-35 border border-white/10 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear
              </button>

              <button
                type="button"
                onClick={handleHint}
                disabled={isSolved}
                className="py-2 px-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-35 border border-amber-400/30 text-xs font-semibold text-amber-200 flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                Hint
              </button>

              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setAutoCheck((v) => !v);
                }}
                className={`py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                  autoCheck
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                    : 'bg-white/5 border-white/10 text-slate-400'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Auto-Check
              </button>

              <button
                type="button"
                onClick={handleToggleAutoX}
                className={`py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                  autoX
                    ? 'bg-sky-500/15 border-sky-400/40 text-sky-300'
                    : 'bg-white/5 border-white/10 text-slate-400'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Auto-X
              </button>
            </div>

            {/* Concise Rules & Tap Guide */}
            <div className="rounded-2xl bg-white/[0.02] border border-white/10 px-3.5 py-2.5 text-[11px] sm:text-xs text-slate-400 flex flex-col gap-1">
              <div>
                <strong className="text-slate-200">Tap Cycle:</strong> 1× Tap = <strong className="text-slate-200">X</strong> • 2× Tap = <strong className="text-amber-300">Queen</strong> • 3× Tap = <strong className="text-slate-200">Clear</strong>
              </div>
              <div>
                <strong className="text-slate-200">Rules:</strong> Place 1 Queen in every row, column, and colored region. Queens cannot touch each other (not even diagonally adjacent), though non-adjacent Queens on the same long diagonal are allowed!
              </div>
            </div>
          </div>
        )}
      </div>

      <ChallengeModal
        isOpen={challengeModalOpen}
        initialTab={challengeModalTab}
        boardToShare={board}
        creatorTime={isSolved ? elapsedSeconds : undefined}
        creatorMistakes={isSolved ? mistakes : undefined}
        onClose={() => setChallengeModalOpen(false)}
        onLoadChallenge={(challengeBoard, cTime, cMistakes) =>
          loadNewBoard(challengeBoard, {
            creatorTime: cTime,
            creatorMistakes: cMistakes,
          })
        }
      />
    </GameLayout>
  );
};
