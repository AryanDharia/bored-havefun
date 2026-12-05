import React, { useState, useEffect, useCallback, useMemo } from 'react';
import confetti from 'canvas-confetti';
import { GameLayout } from '../../components/GameLayout';
import { GameOverModal } from '../../components/GameOverModal';
import { GAMES } from '../../lib/gamesRegistry';
import { sounds } from '../../lib/audio';
import { getHighScore, saveHighScore } from '../../lib/storage';
import {
  AlertCircle,
  ArrowLeftRight,
  Check,
  Eraser,
  Grid3X3,
  LayoutGrid,
  Lightbulb,
  Pause,
  Pencil,
  Play,
  PlusCircle,
  Redo2,
  Share2,
  Timer,
  Undo2,
} from 'lucide-react';
import {
  CLASSIC_DIGITS,
  CLASSIC_SIZE,
  cloneClassicGrid,
  cloneClassicNotes,
  createEmptyClassicNotes,
  findClassicConflicts,
  generateClassicSudokuPuzzle,
  isClassicBoardSolvedValid,
  type ClassicDifficulty,
  type ClassicSudokuPuzzle,
} from './classicSudokuEngine';
import {
  buildMiniSudokuShareUrl,
  cloneGrid as cloneMiniGrid,
  cloneNotes as cloneMiniNotes,
  createEmptyNotes as createEmptyMiniNotes,
  decodeMiniSudokuChallenge,
  DIGITS as MINI_DIGITS,
  extractMiniSudokuChallengeParam,
  findBoardConflicts as findMiniConflicts,
  generateMiniSudokuPuzzle,
  GRID_SIZE as MINI_SIZE,
  isSolvedBoardValid as isMiniBoardSolvedValid,
} from '../mini-sudoku/miniSudokuEngine';
import type { MiniSudokuDifficulty, MiniSudokuPuzzle } from '../mini-sudoku/types';
import {
  CreateCustomUnifiedSudokuModal,
  type SudokuVariant,
} from './CreateCustomUnifiedSudokuModal';

type Difficulty = 'easy' | 'medium' | 'hard';

interface BoardSnapshot {
  grid: number[][];
  notes: number[][][];
}

function formatTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const Sudoku: React.FC = () => {
  const gameInfo = GAMES.find((g) => g.id === 'sudoku')!;

  const initialChallenge = useMemo(() => {
    const param = extractMiniSudokuChallengeParam();
    if (!param) return null;
    return decodeMiniSudokuChallenge(param);
  }, []);

  const [screen, setScreen] = useState<'select' | 'play'>(() =>
    initialChallenge ? 'play' : 'select'
  );
  const [variant, setVariant] = useState<SudokuVariant>(() =>
    initialChallenge ? 'mini' : 'classic'
  );
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');

  const [classicPuzzle, setClassicPuzzle] = useState<ClassicSudokuPuzzle>(() =>
    generateClassicSudokuPuzzle('easy')
  );
  const [miniPuzzle, setMiniPuzzle] = useState<MiniSudokuPuzzle>(() =>
    initialChallenge || generateMiniSudokuPuzzle('easy')
  );

  const [grid, setGrid] = useState<number[][]>(() =>
    initialChallenge
      ? cloneMiniGrid(initialChallenge.clues)
      : cloneClassicGrid(classicPuzzle.clues)
  );
  const [notes, setNotes] = useState<number[][][]>(() =>
    initialChallenge ? createEmptyMiniNotes() : createEmptyClassicNotes()
  );
  const [undoStack, setUndoStack] = useState<BoardSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<BoardSnapshot[]>([]);

  const [selectedCell, setSelectedCell] = useState<[number, number] | null>(null);
  const [notesMode, setNotesMode] = useState<boolean>(false);
  const [mistakes, setMistakes] = useState<number>(0);
  const [hintsLeft, setHintsLeft] = useState<number>(3);
  const [seconds, setSeconds] = useState<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [isWon, setIsWon] = useState<boolean>(false);
  const [score, setScore] = useState<number>(0);
  const [highScore, setHighScore] = useState<number>(() => getHighScore('sudoku'));
  const [isNewHigh, setIsNewHigh] = useState<boolean>(false);

  const [showCustomModal, setShowCustomModal] = useState<boolean>(false);
  const [customInitialVariant, setCustomInitialVariant] = useState<SudokuVariant>('classic');
  const [showSwitchConfirm, setShowSwitchConfirm] = useState<boolean>(false);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  const activeClues = variant === 'classic' ? classicPuzzle.clues : miniPuzzle.clues;
  const activeSolution = variant === 'classic' ? classicPuzzle.solution : miniPuzzle.solution;
  const gridSize = variant === 'classic' ? CLASSIC_SIZE : MINI_SIZE;
  const digits = variant === 'classic' ? CLASSIC_DIGITS : MINI_DIGITS;

  const cloneActiveGrid = useCallback(
    (g: number[][]) => (variant === 'classic' ? cloneClassicGrid(g) : cloneMiniGrid(g)),
    [variant]
  );
  const cloneActiveNotes = useCallback(
    (n: number[][][]) => (variant === 'classic' ? cloneClassicNotes(n) : cloneMiniNotes(n)),
    [variant]
  );

  const startClassicPuzzle = useCallback((puzzle: ClassicSudokuPuzzle) => {
    setVariant('classic');
    setClassicPuzzle(puzzle);
    setGrid(cloneClassicGrid(puzzle.clues));
    setNotes(createEmptyClassicNotes());
    setUndoStack([]);
    setRedoStack([]);
    setSelectedCell(null);
    setNotesMode(false);
    setMistakes(0);
    setHintsLeft(3);
    setSeconds(0);
    setIsPaused(false);
    setGameOver(false);
    setIsWon(false);
    setIsNewHigh(false);
    setShowSwitchConfirm(false);
    setScreen('play');
  }, []);

  const startMiniPuzzle = useCallback((puzzle: MiniSudokuPuzzle) => {
    setVariant('mini');
    setMiniPuzzle(puzzle);
    setGrid(cloneMiniGrid(puzzle.clues));
    setNotes(createEmptyMiniNotes());
    setUndoStack([]);
    setRedoStack([]);
    setSelectedCell(null);
    setNotesMode(false);
    setMistakes(0);
    setHintsLeft(3);
    setSeconds(0);
    setIsPaused(false);
    setGameOver(false);
    setIsWon(false);
    setIsNewHigh(false);
    setShowSwitchConfirm(false);
    setScreen('play');
  }, []);

  const startNewGame = useCallback(
    (targetVariant: SudokuVariant = variant, targetDiff: Difficulty = difficulty) => {
      sounds.playClick();
      setDifficulty(targetDiff);
      if (targetVariant === 'classic') {
        startClassicPuzzle(generateClassicSudokuPuzzle(targetDiff as ClassicDifficulty));
      } else {
        startMiniPuzzle(generateMiniSudokuPuzzle(targetDiff as MiniSudokuDifficulty));
      }
    },
    [variant, difficulty, startClassicPuzzle, startMiniPuzzle]
  );

  // Timer
  useEffect(() => {
    if (screen !== 'play' || isPaused || gameOver) return;
    const interval = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(interval);
  }, [screen, isPaused, gameOver]);

  const conflicts = useMemo(() => {
    const list =
      variant === 'classic' ? findClassicConflicts(grid) : findMiniConflicts(grid);
    return new Set(list.map((c) => `${c.row},${c.col}`));
  }, [grid, variant]);

  const handleWin = useCallback(() => {
    sounds.playWin();
    confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
    const baseBonus =
      variant === 'classic'
        ? difficulty === 'hard'
          ? 1000
          : difficulty === 'medium'
          ? 600
          : 300
        : difficulty === 'hard'
        ? 600
        : difficulty === 'medium'
        ? 400
        : 250;
    const calculatedScore = Math.max(100, baseBonus - seconds * 2 - mistakes * 50);
    setScore(calculatedScore);
    setIsWon(true);
    setGameOver(true);

    const wasNew = saveHighScore('sudoku', calculatedScore);
    if (wasNew) {
      setIsNewHigh(true);
      setHighScore(calculatedScore);
    }
  }, [variant, difficulty, seconds, mistakes]);

  const handleNumberInput = useCallback(
    (num: number) => {
      if (screen !== 'play' || !selectedCell || isPaused || gameOver) return;
      const [r, c] = selectedCell;
      if (activeClues[r]?.[c] !== 0) return;
      if (num > digits.length) return;

      const snapshot: BoardSnapshot = {
        grid: cloneActiveGrid(grid),
        notes: cloneActiveNotes(notes),
      };

      if (num === 0) {
        if (grid[r][c] === 0 && notes[r][c].length === 0) return;
        const nextGrid = cloneActiveGrid(grid);
        const nextNotes = cloneActiveNotes(notes);
        nextGrid[r][c] = 0;
        nextNotes[r][c] = [];
        setUndoStack((u) => [...u.slice(-49), snapshot]);
        setRedoStack([]);
        setGrid(nextGrid);
        setNotes(nextNotes);
        sounds.playMove();
        return;
      }

      if (notesMode) {
        const nextNotes = cloneActiveNotes(notes);
        const cellNotes = nextNotes[r][c];
        const idx = cellNotes.indexOf(num);
        if (idx >= 0) {
          cellNotes.splice(idx, 1);
        } else {
          cellNotes.push(num);
          cellNotes.sort((a, b) => a - b);
        }
        setUndoStack((u) => [...u.slice(-49), snapshot]);
        setRedoStack([]);
        setNotes(nextNotes);
        sounds.playClick();
        return;
      }

      const nextGrid = cloneActiveGrid(grid);
      const nextNotes = cloneActiveNotes(notes);
      nextGrid[r][c] = num;
      nextNotes[r][c] = [];

      setUndoStack((u) => [...u.slice(-49), snapshot]);
      setRedoStack([]);
      setGrid(nextGrid);
      setNotes(nextNotes);

      if (activeSolution[r][c] === num) {
        sounds.playScore();
        const solved =
          variant === 'classic'
            ? isClassicBoardSolvedValid(nextGrid)
            : isMiniBoardSolvedValid(nextGrid);
        if (solved) {
          handleWin();
        }
      } else {
        sounds.playHit();
        setMistakes((m) => m + 1);
      }
    },
    [
      screen,
      selectedCell,
      isPaused,
      gameOver,
      activeClues,
      digits.length,
      cloneActiveGrid,
      cloneActiveNotes,
      grid,
      notes,
      notesMode,
      activeSolution,
      variant,
      handleWin,
    ]
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0 || isPaused || gameOver) return;
    sounds.playClick();
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [
      ...r,
      { grid: cloneActiveGrid(grid), notes: cloneActiveNotes(notes) },
    ]);
    setGrid(prev.grid);
    setNotes(prev.notes);
    setUndoStack((u) => u.slice(0, -1));
  }, [undoStack, isPaused, gameOver, cloneActiveGrid, cloneActiveNotes, grid, notes]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0 || isPaused || gameOver) return;
    sounds.playClick();
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [
      ...u,
      { grid: cloneActiveGrid(grid), notes: cloneActiveNotes(notes) },
    ]);
    setGrid(next.grid);
    setNotes(next.notes);
    setRedoStack((r) => r.slice(0, -1));
  }, [redoStack, isPaused, gameOver, cloneActiveGrid, cloneActiveNotes, grid, notes]);

  const handleHint = useCallback(() => {
    if (hintsLeft <= 0 || isPaused || gameOver) return;
    let targetCell = selectedCell;
    if (
      !targetCell ||
      activeClues[targetCell[0]][targetCell[1]] !== 0 ||
      grid[targetCell[0]][targetCell[1]] === activeSolution[targetCell[0]][targetCell[1]]
    ) {
      outer: for (let r = 0; r < gridSize; r++) {
        for (let c = 0; c < gridSize; c++) {
          if (activeClues[r][c] === 0 && grid[r][c] !== activeSolution[r][c]) {
            targetCell = [r, c];
            break outer;
          }
        }
      }
    }
    if (!targetCell) return;

    const [r, c] = targetCell;
    const snapshot: BoardSnapshot = {
      grid: cloneActiveGrid(grid),
      notes: cloneActiveNotes(notes),
    };
    const nextGrid = cloneActiveGrid(grid);
    const nextNotes = cloneActiveNotes(notes);
    nextGrid[r][c] = activeSolution[r][c];
    nextNotes[r][c] = [];

    setUndoStack((u) => [...u.slice(-49), snapshot]);
    setRedoStack([]);
    setGrid(nextGrid);
    setNotes(nextNotes);
    setSelectedCell([r, c]);
    setHintsLeft((h) => h - 1);
    sounds.playScore();

    const solved =
      variant === 'classic'
        ? isClassicBoardSolvedValid(nextGrid)
        : isMiniBoardSolvedValid(nextGrid);
    if (solved) {
      handleWin();
    }
  }, [
    hintsLeft,
    isPaused,
    gameOver,
    selectedCell,
    activeClues,
    grid,
    activeSolution,
    gridSize,
    cloneActiveGrid,
    cloneActiveNotes,
    notes,
    variant,
    handleWin,
  ]);

  // Keyboard support
  useEffect(() => {
    if (screen !== 'play') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isPaused || gameOver) return;
      if (e.key >= '1' && e.key <= String(gridSize)) {
        handleNumberInput(parseInt(e.key, 10));
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        handleNumberInput(0);
      } else if (e.key === 'n' || e.key === 'N') {
        setNotesMode((m) => !m);
      } else if (selectedCell) {
        const [r, c] = selectedCell;
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSelectedCell([(r - 1 + gridSize) % gridSize, c]);
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          setSelectedCell([(r + 1) % gridSize, c]);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setSelectedCell([r, (c - 1 + gridSize) % gridSize]);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          setSelectedCell([r, (c + 1) % gridSize]);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [screen, isPaused, gameOver, gridSize, handleNumberInput, selectedCell]);

  const requestSwitchMode = () => {
    sounds.playClick();
    const hasProgress = !isWon && (undoStack.length > 0 || seconds > 5);
    if (hasProgress) {
      setShowSwitchConfirm(true);
    } else {
      setScreen('select');
    }
  };

  const handleShareMini = async () => {
    if (variant !== 'mini') return;
    const { url } = buildMiniSudokuShareUrl(
      miniPuzzle.title || 'Mini Sudoku 6×6',
      miniPuzzle.difficulty,
      miniPuzzle.clues
    );
    try {
      await navigator.clipboard.writeText(url);
      sounds.playScore();
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      sounds.playClick();
    }
  };

  return (
    <GameLayout
      game={gameInfo}
      score={screen === 'play' ? score : undefined}
      onRestart={screen === 'play' ? () => startNewGame(variant, difficulty) : undefined}
      headerControls={
        screen === 'play' ? (
          <div className="flex items-center gap-1.5">
            <span className="hidden sm:inline-flex px-2.5 py-1 rounded-xl bg-orange-500/15 border border-orange-500/35 text-orange-300 text-xs font-bold">
              {variant === 'classic' ? 'Classic 9×9' : 'Mini 6×6'}
            </span>
            <button
              type="button"
              onClick={requestSwitchMode}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Modes</span>
            </button>
          </div>
        ) : undefined
      }
    >
      {screen === 'select' ? (
        <div className="w-full max-w-3xl mx-auto flex flex-col gap-5 py-2">
          <div className="text-center flex flex-col gap-1.5">
            <h2 className="text-xl sm:text-2xl font-black text-white">Choose Your Sudoku Mode</h2>
            <p className="text-xs sm:text-sm text-slate-400">
              Select Classic 9×9 or Mini 6×6 (2×3 rectangular boxes), or build your own custom puzzle.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Classic 9x9 Card */}
            <div className="rounded-3xl bg-[#111422] border border-white/15 p-5 flex flex-col justify-between gap-4 shadow-xl hover:border-orange-500/50 transition-all">
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="w-11 h-11 rounded-2xl bg-orange-500/20 border border-orange-500/40 flex items-center justify-center text-orange-400">
                    <Grid3X3 className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-orange-500/15 text-orange-300 text-[11px] font-bold border border-orange-500/30">
                    9×9 Grid • 3×3 Boxes
                  </span>
                </div>
                <div>
                  <h3 className="text-lg font-black text-white">Classic Sudoku</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Traditional 9×9 grid with digits 1–9 and standard 3×3 subgrids. Full notes, undo/redo, hints, and conflict checks.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-3 gap-1.5">
                  {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => startNewGame('classic', d)}
                      className="py-2 rounded-xl bg-white/5 hover:bg-orange-500 hover:text-slate-950 text-xs font-bold capitalize text-slate-200 border border-white/10 transition-all cursor-pointer"
                    >
                      {d}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => startNewGame('classic', difficulty)}
                  className="w-full py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-black text-xs cursor-pointer"
                >
                  Play Classic 9×9
                </button>
              </div>
            </div>

            {/* Mini 6x6 Card */}
            <div className="rounded-3xl bg-[#111422] border border-white/15 p-5 flex flex-col justify-between gap-4 shadow-xl hover:border-sky-500/50 transition-all">
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="w-11 h-11 rounded-2xl bg-sky-500/20 border border-sky-500/40 flex items-center justify-center text-sky-400">
                    <LayoutGrid className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-300 text-[11px] font-bold border border-sky-500/30">
                    6×6 Grid • 2×3 Boxes
                  </span>
                </div>
                <div>
                  <h3 className="text-lg font-black text-white">Mini Sudoku</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Fast 6×6 logic puzzle with digits 1–6 and six rectangular 2-row × 3-column subgrids. Includes shareable challenges.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-3 gap-1.5">
                  {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => startNewGame('mini', d)}
                      className="py-2 rounded-xl bg-white/5 hover:bg-sky-500 hover:text-slate-950 text-xs font-bold capitalize text-slate-200 border border-white/10 transition-all cursor-pointer"
                    >
                      {d}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => startNewGame('mini', difficulty)}
                  className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs cursor-pointer"
                >
                  Play Mini 6×6
                </button>
              </div>
            </div>
          </div>

          {/* Custom Puzzle CTA */}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setCustomInitialVariant('classic');
                setShowCustomModal(true);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs sm:text-sm font-bold text-slate-200 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4 text-emerald-400" />
              Create Custom Sudoku (9×9 or 6×6)
            </button>
          </div>
        </div>
      ) : (
        <div className="w-full max-w-md mx-auto flex flex-col items-center gap-3">
          {/* Active Mode & Difficulty Bar */}
          <div className="w-full flex flex-wrap items-center justify-between gap-2 bg-[#121420] border border-slate-800 rounded-2xl py-2 px-3 text-xs">
            <div className="flex items-center gap-1.5">
              <span
                className={`px-2 py-0.5 rounded-lg font-bold text-[11px] ${
                  variant === 'classic'
                    ? 'bg-orange-500/20 text-orange-300'
                    : 'bg-sky-500/20 text-sky-300'
                }`}
              >
                {variant === 'classic' ? 'Classic 9×9' : 'Mini 6×6 (2×3)'}
              </span>
              <div className="flex bg-[#0d0e17] p-0.5 rounded-lg border border-slate-800">
                {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => startNewGame(variant, d)}
                    className={`px-2 py-0.5 rounded-md font-semibold capitalize text-[11px] cursor-pointer ${
                      difficulty === d
                        ? 'bg-orange-500 text-slate-950 font-bold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 text-slate-300 font-mono">
                <Timer className="w-3.5 h-3.5 text-emerald-400" />
                <span>{formatTime(seconds)}</span>
              </div>
              <div className="flex items-center gap-1 text-slate-300">
                <AlertCircle className="w-3.5 h-3.5 text-rose-400" />
                <span>{mistakes}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setIsPaused((p) => !p);
                }}
                className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                title={isPaused ? 'Resume' : 'Pause'}
              >
                {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Sudoku Grid */}
          <div className="relative w-full aspect-square max-w-[390px] bg-[#0c0e18] p-2 rounded-3xl border-2 border-slate-800 shadow-2xl">
            <div
              className="w-full h-full border-2 border-slate-600 rounded-xl overflow-hidden"
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${gridSize}, minmax(0, 1fr))`,
              }}
            >
              {grid.map((row, r) =>
                row.map((cell, c) => {
                  const isInitial = activeClues[r]?.[c] !== 0;
                  const isSelected = selectedCell?.[0] === r && selectedCell?.[1] === c;
                  const selectedVal = selectedCell ? grid[selectedCell[0]][selectedCell[1]] : 0;
                  const isSameVal = selectedVal > 0 && cell === selectedVal && !isSelected;
                  const isConflict = conflicts.has(`${r},${c}`);
                  const isWrongAgainstSolution =
                    cell !== 0 && !isInitial && activeSolution[r]?.[c] !== cell;

                  const boxRowMatch =
                    selectedCell &&
                    (variant === 'classic'
                      ? Math.floor(selectedCell[0] / 3) === Math.floor(r / 3) &&
                        Math.floor(selectedCell[1] / 3) === Math.floor(c / 3)
                      : Math.floor(selectedCell[0] / 2) === Math.floor(r / 2) &&
                        Math.floor(selectedCell[1] / 3) === Math.floor(c / 3));

                  const isRelated =
                    selectedCell &&
                    (selectedCell[0] === r || selectedCell[1] === c || boxRowMatch);

                  const borderRight =
                    variant === 'classic'
                      ? (c + 1) % 3 === 0 && c < 8
                        ? 'border-r-[3px] border-r-orange-500/65'
                        : c < 8
                        ? 'border-r border-r-slate-800/80'
                        : ''
                      : c === 2
                      ? 'border-r-[3px] border-r-orange-500/65'
                      : c < 5
                      ? 'border-r border-r-slate-800/80'
                      : '';

                  const borderBottom =
                    variant === 'classic'
                      ? (r + 1) % 3 === 0 && r < 8
                        ? 'border-b-[3px] border-b-orange-500/65'
                        : r < 8
                        ? 'border-b border-b-slate-800/80'
                        : ''
                      : r === 1 || r === 3
                      ? 'border-b-[3px] border-b-orange-500/65'
                      : r < 5
                      ? 'border-b border-b-slate-800/80'
                      : '';

                  const cellNotes = notes[r]?.[c] || [];

                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => {
                        setSelectedCell([r, c]);
                        sounds.playClick();
                      }}
                      className={`relative flex items-center justify-center select-none transition-colors cursor-pointer ${borderRight} ${borderBottom} ${
                        isSelected
                          ? 'bg-orange-500 text-white font-black'
                          : isConflict || isWrongAgainstSolution
                          ? 'bg-rose-950/60 text-rose-300 ring-1 ring-inset ring-rose-500/60'
                          : isSameVal
                          ? 'bg-orange-950/70 text-orange-300 ring-1 ring-orange-500/50'
                          : isRelated
                          ? 'bg-[#181b2e]'
                          : 'bg-[#10121d] hover:bg-[#151828]'
                      } ${
                        isInitial
                          ? 'text-slate-100 font-extrabold'
                          : isSelected
                          ? 'text-white'
                          : 'text-orange-400 font-bold'
                      }`}
                    >
                      {cell !== 0 ? (
                        <span className={variant === 'classic' ? 'text-sm sm:text-base' : 'text-lg sm:text-xl'}>
                          {cell}
                        </span>
                      ) : cellNotes.length > 0 ? (
                        <div
                          className="grid w-full h-full p-0.5 text-[8px] sm:text-[9px] text-slate-400 font-semibold leading-none"
                          style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}
                        >
                          {digits.map((d) => (
                            <span key={d} className="flex items-center justify-center">
                              {cellNotes.includes(d) ? d : ''}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>

            {isPaused && !gameOver && (
              <div className="absolute inset-0 rounded-3xl bg-black/85 backdrop-blur-md flex flex-col items-center justify-center gap-3 z-20">
                <p className="text-base font-black text-white">Game Paused</p>
                <button
                  type="button"
                  onClick={() => setIsPaused(false)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-black text-xs cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  Resume
                </button>
              </div>
            )}
          </div>

          {/* Toolbar */}
          <div className="w-full max-w-[390px] flex flex-wrap items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0 || isPaused}
              className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-35 text-xs font-semibold text-slate-200 border border-white/10 flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoStack.length === 0 || isPaused}
              className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-35 text-xs font-semibold text-slate-200 border border-white/10 flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setNotesMode((m) => !m);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1 cursor-pointer ${
                notesMode
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                  : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" />
              Notes
            </button>
            <button
              type="button"
              onClick={handleHint}
              disabled={hintsLeft <= 0 || isPaused}
              className="px-3 py-2 rounded-xl bg-amber-950/40 hover:bg-amber-900/50 disabled:opacity-35 text-amber-300 border border-amber-800/40 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              Hint ({hintsLeft})
            </button>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setCustomInitialVariant(variant);
                setShowCustomModal(true);
              }}
              className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-emerald-300 flex items-center gap-1 cursor-pointer"
              title="Create Custom Sudoku"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              Custom
            </button>
            {variant === 'mini' && (
              <button
                type="button"
                onClick={handleShareMini}
                className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-indigo-300 flex items-center gap-1 cursor-pointer"
                title="Share Mini 6x6 Challenge"
              >
                {copiedShare ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>

          {/* Virtual Number Pad */}
          <div
            className="w-full grid gap-1.5 max-w-[390px]"
            style={{ gridTemplateColumns: `repeat(${digits.length + 1}, minmax(0, 1fr))` }}
          >
            {digits.map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => handleNumberInput(num)}
                className="py-2.5 rounded-xl bg-[#141726] hover:bg-orange-500 hover:text-slate-950 active:scale-95 text-white font-bold text-sm border border-slate-800 transition-all cursor-pointer"
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleNumberInput(0)}
              className="py-2.5 rounded-xl bg-slate-800 hover:bg-rose-900/60 active:scale-95 text-slate-300 hover:text-white font-bold text-xs border border-slate-700 transition-all flex items-center justify-center cursor-pointer"
              title="Erase"
            >
              <Eraser className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Modal when leaving unfinished puzzle */}
      {showSwitchConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl bg-[#111422] border border-white/15 p-5 shadow-2xl flex flex-col gap-3 text-center">
            <h3 className="text-base font-bold text-white">Switch Sudoku Mode?</h3>
            <p className="text-xs text-slate-400">
              Your current puzzle is still in progress. Returning to mode selection will discard your current board progress.
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowSwitchConfirm(false)}
                className="py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 font-bold text-xs border border-white/10 cursor-pointer"
              >
                Keep Playing
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSwitchConfirm(false);
                  setScreen('select');
                }}
                className="py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-black text-xs cursor-pointer"
              >
                Switch Mode
              </button>
            </div>
          </div>
        </div>
      )}

      <CreateCustomUnifiedSudokuModal
        isOpen={showCustomModal}
        initialVariant={customInitialVariant}
        onClose={() => setShowCustomModal(false)}
        onStartCustomClassic={startClassicPuzzle}
        onStartCustomMini={startMiniPuzzle}
      />

      <GameOverModal
        isOpen={gameOver}
        title={isWon ? '🎉 Puzzle Solved!' : 'Game Over'}
        score={score}
        highScore={highScore}
        isNewHighScore={isNewHigh}
        message={`Completed ${variant === 'classic' ? 'Classic 9×9' : 'Mini 6×6'} (${difficulty}) in ${formatTime(seconds)} with ${mistakes} mistake${mistakes === 1 ? '' : 's'}!`}
        onRestart={() => startNewGame(variant, difficulty)}
      />
    </GameLayout>
  );
};
