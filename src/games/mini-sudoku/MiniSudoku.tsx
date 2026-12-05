import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { GameLayout } from '../../components/GameLayout';
import { GAMES } from '../../lib/gamesRegistry';
import { sounds } from '../../lib/audio';
import { saveHighScore } from '../../lib/storage';
import confetti from 'canvas-confetti';
import type {
  HistorySnapshot,
  MiniSudokuDifficulty,
  MiniSudokuPuzzle,
  SavedMiniSudoku
} from './types';
import {
  buildMiniSudokuShareUrl,
  cloneGrid,
  cloneNotes,
  createEmptyNotes,
  decodeMiniSudokuChallenge,
  deleteSavedMiniSudoku,
  DIGITS,
  extractMiniSudokuChallengeParam,
  findBoardConflicts,
  generateMiniSudokuPuzzle,
  getBoxIndex,
  GRID_SIZE,
  isSolvedBoardValid,
  loadSavedMiniSudokus,
  saveMiniSudokuToStorage
} from './miniSudokuEngine';
import { CreateCustomSudokuModal } from './CreateCustomSudokuModal';
import {
  AlertCircle,
  Bookmark,
  Check,
  Clock,
  Eraser,
  Lightbulb,
  Pause,
  Pencil,
  Play,
  Redo2,
  RotateCcw,
  Share2,
  SkipForward,
  Sparkles,
  Trash2,
  Trophy,
  Undo2
} from 'lucide-react';

function formatTime(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const MiniSudoku: React.FC = () => {
  const gameInfo = GAMES.find((g) => g.id === 'mini-sudoku')!;

  const [difficulty, setDifficulty] = useState<MiniSudokuDifficulty>('easy');
  const [puzzle, setPuzzle] = useState<MiniSudokuPuzzle>(() => {
    const param = extractMiniSudokuChallengeParam();
    if (param) {
      const decoded = decodeMiniSudokuChallenge(param);
      if (decoded) return decoded;
    }
    return generateMiniSudokuPuzzle('easy');
  });

  const [grid, setGrid] = useState<number[][]>(() => cloneGrid(puzzle.clues));
  const [notes, setNotes] = useState<number[][][]>(() => createEmptyNotes());
  const [undoStack, setUndoStack] = useState<HistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<HistorySnapshot[]>([]);

  const [selectedCell, setSelectedCell] = useState<[number, number] | null>(null);
  const [notesMode, setNotesMode] = useState<boolean>(false);
  const [mistakes, setMistakes] = useState<number>(0);
  const [hintsLeft, setHintsLeft] = useState<number>(3);
  const [hintsUsed, setHintsUsed] = useState<number>(0);
  const [seconds, setSeconds] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isComplete, setIsComplete] = useState<boolean>(false);

  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [savedPuzzles, setSavedPuzzles] = useState<SavedMiniSudoku[]>(() =>
    loadSavedMiniSudokus()
  );
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  useEffect(() => {
    setDifficulty(puzzle.difficulty);
  }, [puzzle.id, puzzle.difficulty]);

  // Timer tick
  useEffect(() => {
    if (isPaused || isComplete) return;
    const interval = setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isPaused, isComplete]);

  const loadPuzzle = useCallback((nextPuzzle: MiniSudokuPuzzle) => {
    setPuzzle(nextPuzzle);
    setGrid(cloneGrid(nextPuzzle.clues));
    setNotes(createEmptyNotes());
    setUndoStack([]);
    setRedoStack([]);
    setSelectedCell(null);
    setNotesMode(false);
    setMistakes(0);
    setHintsLeft(3);
    setHintsUsed(0);
    setSeconds(0);
    setScore(0);
    setIsPaused(false);
    setIsComplete(false);
  }, []);

  const handleSelectDifficulty = (diff: MiniSudokuDifficulty) => {
    sounds.playClick();
    setDifficulty(diff);
    loadPuzzle(generateMiniSudokuPuzzle(diff));
  };

  const handleNewPuzzle = () => {
    sounds.playClick();
    loadPuzzle(generateMiniSudokuPuzzle(difficulty));
  };

  const handleRestartPuzzle = () => {
    sounds.playClick();
    loadPuzzle({ ...puzzle });
  };

  const pushHistory = useCallback(() => {
    setUndoStack((prev) => [
      ...prev.slice(-49),
      { grid: cloneGrid(grid), notes: cloneNotes(notes) }
    ]);
    setRedoStack([]);
  }, [grid, notes]);

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0 || isPaused || isComplete) return;
    sounds.playClick();
    const previous = undoStack[undoStack.length - 1];
    setRedoStack((prev) => [...prev, { grid: cloneGrid(grid), notes: cloneNotes(notes) }]);
    setUndoStack((prev) => prev.slice(0, -1));
    setGrid(cloneGrid(previous.grid));
    setNotes(cloneNotes(previous.notes));
  }, [undoStack, grid, notes, isPaused, isComplete]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0 || isPaused || isComplete) return;
    sounds.playClick();
    const next = redoStack[redoStack.length - 1];
    setUndoStack((prev) => [...prev, { grid: cloneGrid(grid), notes: cloneNotes(notes) }]);
    setRedoStack((prev) => prev.slice(0, -1));
    setGrid(cloneGrid(next.grid));
    setNotes(cloneNotes(next.notes));
  }, [redoStack, grid, notes, isPaused, isComplete]);

  const checkCompletion = useCallback(
    (candidateGrid: number[][], nextMistakes: number, nextHintsUsed: number) => {
      if (!isSolvedBoardValid(candidateGrid)) return;

      const mult =
        puzzle.difficulty === 'easy' ? 1 : puzzle.difficulty === 'medium' ? 1.5 : 2.2;
      const basePoints = Math.round(400 * mult);
      const timeBonus = Math.max(0, Math.round((240 - seconds) * 2 * mult));
      const penalty = nextMistakes * 30 + nextHintsUsed * 40;
      const finalScore = Math.max(100, basePoints + timeBonus - penalty);

      setScore(finalScore);
      setIsComplete(true);
      saveHighScore('mini-sudoku', finalScore);
      sounds.playWin();
      confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
    },
    [puzzle.difficulty, seconds]
  );

  const handleDigitInput = useCallback(
    (num: number) => {
      if (!selectedCell || isPaused || isComplete) return;
      const [r, c] = selectedCell;
      if (puzzle.clues[r][c] !== 0) return; // Clue cell is locked

      if (notesMode) {
        if (grid[r][c] !== 0) return; // Don't put notes on filled cell
        pushHistory();
        sounds.playClick();
        setNotes((prev) => {
          const next = cloneNotes(prev);
          const cellNotes = next[r][c];
          if (cellNotes.includes(num)) {
            next[r][c] = cellNotes.filter((d) => d !== num);
          } else {
            next[r][c] = [...cellNotes, num].sort((a, b) => a - b);
          }
          return next;
        });
        return;
      }

      if (grid[r][c] === num) return;

      pushHistory();
      const nextGrid = cloneGrid(grid);
      nextGrid[r][c] = num;

      const nextNotes = cloneNotes(notes);
      nextNotes[r][c] = [];

      // Clear matching pencil note from peers if correct
      const isCorrect = puzzle.solution[r][c] === num;
      let nextMistakes = mistakes;
      if (isCorrect) {
        sounds.playMove();
        const targetBox = getBoxIndex(r, c);
        for (let i = 0; i < GRID_SIZE; i++) {
          for (let j = 0; j < GRID_SIZE; j++) {
            if (i === r || j === c || getBoxIndex(i, j) === targetBox) {
              nextNotes[i][j] = nextNotes[i][j].filter((d) => d !== num);
            }
          }
        }
      } else {
        sounds.playHit();
        nextMistakes = mistakes + 1;
        setMistakes(nextMistakes);
      }

      setGrid(nextGrid);
      setNotes(nextNotes);
      checkCompletion(nextGrid, nextMistakes, hintsUsed);
    },
    [
      selectedCell,
      isPaused,
      isComplete,
      puzzle,
      notesMode,
      grid,
      notes,
      mistakes,
      hintsUsed,
      pushHistory,
      checkCompletion
    ]
  );

  const handleErase = useCallback(() => {
    if (!selectedCell || isPaused || isComplete) return;
    const [r, c] = selectedCell;
    if (puzzle.clues[r][c] !== 0) return;
    if (grid[r][c] === 0 && notes[r][c].length === 0) return;

    pushHistory();
    sounds.playClick();
    setGrid((prev) => {
      const next = cloneGrid(prev);
      next[r][c] = 0;
      return next;
    });
    setNotes((prev) => {
      const next = cloneNotes(prev);
      next[r][c] = [];
      return next;
    });
  }, [selectedCell, isPaused, isComplete, puzzle.clues, grid, notes, pushHistory]);

  const handleHint = () => {
    if (hintsLeft <= 0 || isPaused || isComplete) return;

    // Prefer selected empty/incorrect cell, else first empty/incorrect cell
    let target: [number, number] | null = null;
    if (selectedCell) {
      const [sr, sc] = selectedCell;
      if (puzzle.clues[sr][sc] === 0 && grid[sr][sc] !== puzzle.solution[sr][sc]) {
        target = [sr, sc];
      }
    }
    if (!target) {
      const candidates: Array<[number, number]> = [];
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          if (puzzle.clues[r][c] === 0 && grid[r][c] !== puzzle.solution[r][c]) {
            candidates.push([r, c]);
          }
        }
      }
      if (candidates.length === 0) return;
      target = candidates[Math.floor(Math.random() * candidates.length)];
    }

    const [tr, tc] = target;
    pushHistory();
    sounds.playScore();

    const nextGrid = cloneGrid(grid);
    nextGrid[tr][tc] = puzzle.solution[tr][tc];
    const nextNotes = cloneNotes(notes);
    nextNotes[tr][tc] = [];

    const nextHintsUsed = hintsUsed + 1;
    setGrid(nextGrid);
    setNotes(nextNotes);
    setSelectedCell([tr, tc]);
    setHintsLeft((h) => h - 1);
    setHintsUsed(nextHintsUsed);

    checkCompletion(nextGrid, mistakes, nextHintsUsed);
  };

  const handleShareChallenge = async () => {
    const { url } = buildMiniSudokuShareUrl(puzzle.title, puzzle.difficulty, puzzle.clues);
    try {
      await navigator.clipboard.writeText(url);
      sounds.playScore();
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2500);
    } catch {
      window.prompt('Copy this 6×6 Mini Sudoku challenge link:', url);
    }
  };

  const handleSaveCustom = (customPuzzle: MiniSudokuPuzzle) => {
    setSavedPuzzles(saveMiniSudokuToStorage(customPuzzle));
  };

  const handleLoadSaved = (saved: SavedMiniSudoku) => {
    const decoded = decodeMiniSudokuChallenge(saved.encoded);
    if (decoded) {
      sounds.playClick();
      loadPuzzle(decoded);
    }
  };

  const handleDeleteSaved = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    sounds.playClick();
    setSavedPuzzles(deleteSavedMiniSudoku(id));
  };

  // Keyboard navigation & entry (1-6, Backspace/Delete, Arrows, N for Notes)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showCreateModal || isPaused || isComplete) return;
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

      if (e.key >= '1' && e.key <= '6') {
        handleDigitInput(Number(e.key));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        handleErase();
      } else if (e.key === 'n' || e.key === 'N') {
        setNotesMode((v) => !v);
      } else if (selectedCell && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const [r, c] = selectedCell;
        if (e.key === 'ArrowUp') setSelectedCell([Math.max(0, r - 1), c]);
        if (e.key === 'ArrowDown') setSelectedCell([Math.min(5, r + 1), c]);
        if (e.key === 'ArrowLeft') setSelectedCell([r, Math.max(0, c - 1)]);
        if (e.key === 'ArrowRight') setSelectedCell([r, Math.min(5, c + 1)]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCreateModal, isPaused, isComplete, selectedCell, handleDigitInput, handleErase]);

  // Conflict set across rows, columns, and 3x2 boxes
  const conflictSet = useMemo(() => {
    const list = findBoardConflicts(grid);
    return new Set(list.map((p) => `${p.row},${p.col}`));
  }, [grid]);

  const selectedValue =
    selectedCell && grid[selectedCell[0]][selectedCell[1]] !== 0
      ? grid[selectedCell[0]][selectedCell[1]]
      : null;

  const selectedBox = selectedCell ? getBoxIndex(selectedCell[0], selectedCell[1]) : -1;

  return (
    <GameLayout
      game={gameInfo}
      score={score}
      onRestart={handleRestartPuzzle}
      headerControls={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setShowCreateModal(true);
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-orange-500/20 hover:bg-orange-500/30 border border-orange-500/40 text-orange-300 text-xs font-mono font-bold cursor-pointer"
            title="Create Custom 6×6 Puzzle"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden xs:inline">Create</span>
          </button>

          <button
            type="button"
            onClick={handleShareChallenge}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-500/40 text-indigo-200 text-xs font-mono font-bold cursor-pointer"
            title="Share 6×6 Challenge Link"
          >
            {copiedShare ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5 text-indigo-400" />}
            <span className="hidden sm:inline">{copiedShare ? 'Copied' : 'Share'}</span>
          </button>
        </div>
      }
    >
      <div className="w-full max-w-xl mx-auto flex flex-col items-center gap-3 sm:gap-4 select-none pb-6">
        {/* 1. DIFFICULTY & CUSTOM BUILDER HEADER */}
        <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#11131c] border border-white/10 rounded-2xl p-2.5">
          <div className="grid grid-cols-3 gap-1.5 flex-1">
            {(['easy', 'medium', 'hard'] as MiniSudokuDifficulty[]).map((diff) => {
              const active = difficulty === diff && !puzzle.isCustom;
              return (
                <button
                  key={diff}
                  type="button"
                  onClick={() => handleSelectDifficulty(diff)}
                  className={`py-2 px-2 rounded-xl text-xs font-mono font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    active
                      ? 'bg-orange-500 text-slate-950 shadow-md shadow-orange-500/20'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {diff}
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
            className="py-2 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-slate-950 font-mono font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Create 6×6</span>
          </button>
        </div>

        {/* Saved Custom Puzzles Strip */}
        {savedPuzzles.length > 0 && (
          <div className="w-full flex items-center gap-2 overflow-x-auto pb-1">
            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase flex items-center gap-1 shrink-0">
              <Bookmark className="w-3 h-3 text-orange-400" />
              Saved:
            </span>
            {savedPuzzles.map((item) => (
              <div
                key={item.id}
                onClick={() => handleLoadSaved(item)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-mono text-slate-200 cursor-pointer shrink-0"
              >
                <span className="truncate max-w-[120px] font-bold">{item.title}</span>
                <button
                  type="button"
                  onClick={(e) => handleDeleteSaved(e, item.id)}
                  className="text-slate-500 hover:text-rose-400 cursor-pointer"
                  aria-label={`Delete ${item.title}`}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* 2. TELEMETRY HUD */}
        <div className="w-full grid grid-cols-4 gap-2 text-xs font-mono">
          <div className="bg-[#11131c] border border-white/10 rounded-xl px-2.5 py-2 flex flex-col items-center">
            <span className="text-[9.5px] text-slate-400 uppercase flex items-center gap-1">
              <Clock className="w-3 h-3 text-orange-400" /> Time
            </span>
            <span className="font-bold text-white mt-0.5">{formatTime(seconds)}</span>
          </div>

          <div className="bg-[#11131c] border border-white/10 rounded-xl px-2.5 py-2 flex flex-col items-center">
            <span className="text-[9.5px] text-slate-400 uppercase flex items-center gap-1">
              <AlertCircle className="w-3 h-3 text-rose-400" /> Mistakes
            </span>
            <span className="font-bold text-rose-300 mt-0.5">{mistakes}</span>
          </div>

          <div className="bg-[#11131c] border border-white/10 rounded-xl px-2.5 py-2 flex flex-col items-center">
            <span className="text-[9.5px] text-slate-400 uppercase flex items-center gap-1">
              <Lightbulb className="w-3 h-3 text-amber-400" /> Hints
            </span>
            <span className="font-bold text-amber-300 mt-0.5">{hintsLeft}</span>
          </div>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setIsPaused((p) => !p);
            }}
            disabled={isComplete}
            className="bg-[#11131c] hover:bg-white/10 disabled:opacity-40 border border-white/10 rounded-xl px-2.5 py-2 flex flex-col items-center justify-center cursor-pointer"
          >
            {isPaused ? (
              <>
                <Play className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-[9.5px] text-emerald-300 font-bold uppercase mt-0.5">Resume</span>
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5 text-slate-300" />
                <span className="text-[9.5px] text-slate-300 font-bold uppercase mt-0.5">Pause</span>
              </>
            )}
          </button>
        </div>

        {/* Puzzle Title Pill */}
        <div className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/10 text-xs font-mono">
          <span className="font-bold text-white truncate">{puzzle.title}</span>
          <span className="text-orange-400 font-bold uppercase shrink-0">
            6×6 • 2×3 Boxes
          </span>
        </div>

        {/* 3. REAL 6x6 SUDOKU BOARD WITH 2x3 SUBGRIDS (2 ROWS x 3 COLS, 36 CELLS, DIGITS 1-6) */}
        <div className="relative w-full max-w-[380px] sm:max-w-[420px] aspect-square bg-[#0b0d16] border-2 border-orange-500/60 rounded-2xl overflow-hidden shadow-2xl touch-manipulation">
          <div className="w-full h-full grid grid-cols-6 grid-rows-6">
            {grid.map((row, r) =>
              row.map((val, c) => {
                const isClue = puzzle.clues[r][c] !== 0;
                const isSelected = selectedCell?.[0] === r && selectedCell?.[1] === c;
                const isSamePeer =
                  selectedCell !== null &&
                  (selectedCell[0] === r ||
                    selectedCell[1] === c ||
                    getBoxIndex(r, c) === selectedBox);
                const isMatchingNumber = selectedValue !== null && val === selectedValue;
                const hasConflict = conflictSet.has(`${r},${c}`);
                const isWrongEntry =
                  !isClue && val !== 0 && val !== puzzle.solution[r][c];
                const cellNotes = notes[r][c];

                // Thick borders for 2-row x 3-col boxes: vertical after col 3 (c===2), horizontal after rows 2 & 4 (r===1,3)
                const borderRight =
                  c === 2
                    ? 'border-r-[3px] border-r-orange-500/65'
                    : c < 5
                      ? 'border-r border-r-white/12'
                      : '';
                const borderBottom =
                  r === 1 || r === 3
                    ? 'border-b-[3px] border-b-orange-500/65'
                    : r < 5
                      ? 'border-b border-b-white/12'
                      : '';

                let bgClass = 'bg-transparent hover:bg-white/[0.04]';
                if (hasConflict || isWrongEntry) {
                  bgClass = 'bg-rose-500/25';
                } else if (isSelected) {
                  bgClass = 'bg-orange-500/30 ring-2 ring-inset ring-orange-400';
                } else if (isMatchingNumber) {
                  bgClass = 'bg-amber-500/20';
                } else if (isSamePeer) {
                  bgClass = 'bg-white/[0.05]';
                }

                let textClass = 'text-orange-300';
                if (hasConflict || isWrongEntry) {
                  textClass = 'text-rose-300';
                } else if (isClue) {
                  textClass = 'text-white font-black';
                } else if (isMatchingNumber) {
                  textClass = 'text-amber-200 font-bold';
                }

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => setSelectedCell([r, c])}
                    data-ms-cell={`${r}-${c}`}
                    className={`relative flex items-center justify-center font-mono text-xl sm:text-2xl transition-colors cursor-pointer touch-manipulation ${borderRight} ${borderBottom} ${bgClass} ${textClass}`}
                  >
                    {isPaused ? (
                      <span className="text-slate-600 text-sm">•</span>
                    ) : val !== 0 ? (
                      <span>{val}</span>
                    ) : cellNotes.length > 0 ? (
                      <div className="w-full h-full grid grid-cols-2 grid-rows-3 p-0.5 sm:p-1 place-items-center text-[9px] sm:text-[10px] leading-none text-slate-400 font-bold">
                        {DIGITS.map((d) => (
                          <span key={d}>{cellNotes.includes(d) ? d : ''}</span>
                        ))}
                      </div>
                    ) : null}
                  </button>
                );
              })
            )}
          </div>

          {/* PAUSE OVERLAY */}
          {isPaused && !isComplete && (
            <div className="absolute inset-0 bg-black/85 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center z-20 gap-3">
              <Pause className="w-10 h-10 text-orange-400" />
              <h3 className="text-xl font-black text-white">GAME PAUSED</h3>
              <button
                type="button"
                onClick={() => setIsPaused(false)}
                className="px-6 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-mono font-black text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Resume</span>
              </button>
            </div>
          )}

          {/* VICTORY OVERLAY */}
          {isComplete && (
            <div className="absolute inset-0 bg-[#080a12]/95 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-6 text-center z-20 gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                <Trophy className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[10px] font-mono font-bold text-emerald-400 uppercase tracking-widest block">
                  6×6 Sudoku Solved!
                </span>
                <h3 className="text-xl sm:text-2xl font-black text-white">Puzzle Complete</h3>
              </div>

              <div className="w-full max-w-xs grid grid-cols-3 gap-2 font-mono text-xs">
                <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-[10px] text-slate-400 block">TIME</span>
                  <span className="font-bold text-white">{formatTime(seconds)}</span>
                </div>
                <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-[10px] text-slate-400 block">MISTAKES</span>
                  <span className="font-bold text-rose-300">{mistakes}</span>
                </div>
                <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-[10px] text-slate-400 block">SCORE</span>
                  <span className="font-bold text-amber-400">{score}</span>
                </div>
              </div>

              <div className="w-full max-w-xs grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleNewPuzzle}
                  className="col-span-2 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-slate-950 font-mono font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                  <span>New Puzzle</span>
                </button>
                <button
                  type="button"
                  onClick={handleRestartPuzzle}
                  className="py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-mono font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Replay</span>
                </button>
                <button
                  type="button"
                  onClick={handleShareChallenge}
                  className="py-2 px-3 rounded-xl bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-500/40 text-indigo-200 font-mono font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 4. ACTION TOOLBAR: UNDO, REDO, ERASE, NOTES, HINT */}
        <div className="w-full max-w-[380px] sm:max-w-[420px] grid grid-cols-5 gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0 || isPaused || isComplete}
            className="py-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-35 border border-white/10 text-slate-200 flex flex-col items-center justify-center gap-0.5 text-[10px] font-mono font-bold cursor-pointer touch-manipulation"
          >
            <Undo2 className="w-4 h-4" />
            <span>Undo</span>
          </button>

          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0 || isPaused || isComplete}
            className="py-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-35 border border-white/10 text-slate-200 flex flex-col items-center justify-center gap-0.5 text-[10px] font-mono font-bold cursor-pointer touch-manipulation"
          >
            <Redo2 className="w-4 h-4" />
            <span>Redo</span>
          </button>

          <button
            type="button"
            onClick={handleErase}
            disabled={isPaused || isComplete}
            className="py-2 rounded-xl bg-white/5 hover:bg-rose-500/20 disabled:opacity-35 border border-white/10 text-slate-200 hover:text-rose-300 flex flex-col items-center justify-center gap-0.5 text-[10px] font-mono font-bold cursor-pointer touch-manipulation"
          >
            <Eraser className="w-4 h-4" />
            <span>Erase</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setNotesMode((v) => !v);
            }}
            disabled={isPaused || isComplete}
            className={`py-2 rounded-xl border flex flex-col items-center justify-center gap-0.5 text-[10px] font-mono font-bold cursor-pointer touch-manipulation ${
              notesMode
                ? 'bg-orange-500/25 border-orange-400 text-orange-300'
                : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
            }`}
          >
            <Pencil className="w-4 h-4" />
            <span>Notes {notesMode ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={handleHint}
            disabled={hintsLeft <= 0 || isPaused || isComplete}
            className="py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-35 border border-amber-500/30 text-amber-300 flex flex-col items-center justify-center gap-0.5 text-[10px] font-mono font-bold cursor-pointer touch-manipulation"
          >
            <Lightbulb className="w-4 h-4" />
            <span>Hint ({hintsLeft})</span>
          </button>
        </div>

        {/* 5. NUMBER PAD (1 - 6 ONLY) */}
        <div className="w-full max-w-[380px] sm:max-w-[420px] grid grid-cols-6 gap-2 touch-manipulation">
          {DIGITS.map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => handleDigitInput(num)}
              disabled={isPaused || isComplete}
              className="py-3 sm:py-3.5 rounded-xl bg-[#141724] hover:bg-orange-500/20 active:scale-95 disabled:opacity-40 border border-white/10 hover:border-orange-500/40 font-mono font-black text-lg sm:text-xl text-white shadow-md transition-all cursor-pointer touch-manipulation"
            >
              {num}
            </button>
          ))}
        </div>

        {/* 6. PUZZLE UTILITY ROW */}
        <div className="w-full max-w-[380px] sm:max-w-[420px] grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleRestartPuzzle}
            className="py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 font-mono font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restart Puzzle</span>
          </button>

          <button
            type="button"
            onClick={handleNewPuzzle}
            className="py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-mono font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5 text-orange-400" />
            <span>New Puzzle</span>
          </button>
        </div>
      </div>

      {/* Custom 6x6 Builder Modal */}
      <CreateCustomSudokuModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onStartCustomPuzzle={loadPuzzle}
        onSavePuzzle={handleSaveCustom}
      />
    </GameLayout>
  );
};
