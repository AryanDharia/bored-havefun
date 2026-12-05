import React, { useState } from 'react';
import { X, CheckCircle2, AlertTriangle, Play, RotateCcw } from 'lucide-react';
import { sounds } from '../../lib/audio';
import {
  CLASSIC_DIGITS,
  CLASSIC_SIZE,
  createEmptyClassicGrid,
  findClassicConflicts,
  validateCustomClassicSudoku,
  type ClassicSudokuPuzzle,
} from './classicSudokuEngine';
import {
  createEmptyGrid as createEmptyMiniGrid,
  DIGITS as MINI_DIGITS,
  findBoardConflicts as findMiniConflicts,
  GRID_SIZE as MINI_SIZE,
  validateCustomMiniSudoku,
} from '../mini-sudoku/miniSudokuEngine';
import type { MiniSudokuPuzzle } from '../mini-sudoku/types';

export type SudokuVariant = 'classic' | 'mini';

interface CreateCustomUnifiedSudokuModalProps {
  isOpen: boolean;
  initialVariant: SudokuVariant;
  onClose: () => void;
  onStartCustomClassic: (puzzle: ClassicSudokuPuzzle) => void;
  onStartCustomMini: (puzzle: MiniSudokuPuzzle) => void;
}

export const CreateCustomUnifiedSudokuModal: React.FC<CreateCustomUnifiedSudokuModalProps> = ({
  isOpen,
  initialVariant,
  onClose,
  onStartCustomClassic,
  onStartCustomMini,
}) => {
  const [variant, setVariant] = useState<SudokuVariant>(initialVariant);
  const [grid, setGrid] = useState<number[][]>(() =>
    initialVariant === 'classic' ? createEmptyClassicGrid() : createEmptyMiniGrid()
  );
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [feedback, setFeedback] = useState<{ valid: boolean; text: string } | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setVariant(initialVariant);
      setGrid(initialVariant === 'classic' ? createEmptyClassicGrid() : createEmptyMiniGrid());
      setSelected(null);
      setFeedback(null);
    }
  }, [isOpen, initialVariant]);

  if (!isOpen) return null;

  const size = variant === 'classic' ? CLASSIC_SIZE : MINI_SIZE;
  const digits = variant === 'classic' ? CLASSIC_DIGITS : MINI_DIGITS;
  const conflicts =
    variant === 'classic' ? findClassicConflicts(grid) : findMiniConflicts(grid);
  const conflictSet = new Set(conflicts.map((c) => `${c.row},${c.col}`));

  const handleSwitchVariant = (next: SudokuVariant) => {
    if (next === variant) return;
    sounds.playClick();
    setVariant(next);
    setGrid(next === 'classic' ? createEmptyClassicGrid() : createEmptyMiniGrid());
    setSelected(null);
    setFeedback(null);
  };

  const handleDigit = (num: number) => {
    if (!selected) return;
    const [r, c] = selected;
    sounds.playClick();
    setGrid((prev) => {
      const next = prev.map((row) => [...row]);
      next[r][c] = num;
      return next;
    });
    setFeedback(null);
  };

  const handleValidateAndPlay = () => {
    if (variant === 'classic') {
      const res = validateCustomClassicSudoku(grid);
      if (!res.valid || !res.solution) {
        sounds.playHit();
        setFeedback({ valid: false, text: res.reason || 'Invalid 9×9 puzzle.' });
        return;
      }
      sounds.playScore();
      onStartCustomClassic({
        id: `custom-classic-${Date.now().toString(36)}`,
        difficulty: 'custom',
        clues: grid.map((r) => [...r]),
        solution: res.solution,
      });
      onClose();
    } else {
      const res = validateCustomMiniSudoku(grid);
      if (!res.valid || !res.solution) {
        sounds.playHit();
        setFeedback({ valid: false, text: res.message || 'Invalid 6×6 puzzle.' });
        return;
      }
      sounds.playScore();
      onStartCustomMini({
        id: `custom-mini-${Date.now().toString(36)}`,
        difficulty: 'medium',
        clues: grid.map((r) => [...r]),
        solution: res.solution,
        isCustom: true,
        title: 'Custom Mini 6×6',
        createdAt: Date.now(),
      });
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl bg-[#111422] border border-white/15 p-5 shadow-2xl flex flex-col gap-3.5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h2 className="text-base font-bold text-white">Create Custom Sudoku</h2>
            <p className="text-[11px] text-slate-400">
              {variant === 'classic'
                ? 'Classic 9×9 Grid (3×3 boxes)'
                : 'Mini 6×6 Grid (2-row × 3-col boxes)'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Format Toggle */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/40 border border-white/10">
          <button
            type="button"
            onClick={() => handleSwitchVariant('classic')}
            className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              variant === 'classic'
                ? 'bg-orange-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Classic 9×9
          </button>
          <button
            type="button"
            onClick={() => handleSwitchVariant('mini')}
            className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              variant === 'mini'
                ? 'bg-orange-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Mini 6×6 (2×3)
          </button>
        </div>

        {/* Editable Grid */}
        <div
          className="w-full aspect-square max-w-[340px] mx-auto rounded-2xl overflow-hidden border-2 border-slate-600 bg-[#0b0d17]"
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          }}
        >
          {grid.map((row, r) =>
            row.map((val, c) => {
              const isSel = selected?.[0] === r && selected?.[1] === c;
              const isConflict = conflictSet.has(`${r},${c}`);

              const borderRight =
                variant === 'classic'
                  ? (c + 1) % 3 === 0 && c < 8
                    ? 'border-r-[3px] border-r-orange-500/70'
                    : c < 8
                    ? 'border-r border-r-white/15'
                    : ''
                  : c === 2
                  ? 'border-r-[3px] border-r-orange-500/70'
                  : c < 5
                  ? 'border-r border-r-white/15'
                  : '';

              const borderBottom =
                variant === 'classic'
                  ? (r + 1) % 3 === 0 && r < 8
                    ? 'border-b-[3px] border-b-orange-500/70'
                    : r < 8
                    ? 'border-b border-b-white/15'
                    : ''
                  : r === 1 || r === 3
                  ? 'border-b-[3px] border-b-orange-500/70'
                  : r < 5
                  ? 'border-b border-b-white/15'
                  : '';

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => setSelected([r, c])}
                  className={`flex items-center justify-center font-bold text-sm cursor-pointer ${borderRight} ${borderBottom} ${
                    isSel
                      ? 'bg-orange-500/35 text-white'
                      : isConflict
                      ? 'bg-rose-500/30 text-rose-200'
                      : 'hover:bg-white/5 text-orange-300'
                  }`}
                >
                  {val > 0 ? val : ''}
                </button>
              );
            })
          )}
        </div>

        {/* Digit Pad */}
        <div
          className="grid gap-1.5"
          style={{ gridTemplateColumns: `repeat(${digits.length + 1}, minmax(0, 1fr))` }}
        >
          {digits.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleDigit(d)}
              className="py-2 rounded-xl bg-white/5 hover:bg-orange-500 hover:text-slate-950 text-white font-bold text-xs border border-white/10 cursor-pointer"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleDigit(0)}
            className="py-2 rounded-xl bg-slate-800 hover:bg-rose-500/30 text-slate-300 font-bold text-xs border border-white/10 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {feedback && (
          <div
            className={`rounded-xl px-3 py-2 text-xs flex items-center gap-2 border ${
              feedback.valid
                ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                : 'bg-rose-500/10 border-rose-500/40 text-rose-200'
            }`}
          >
            {feedback.valid ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setGrid(variant === 'classic' ? createEmptyClassicGrid() : createEmptyMiniGrid());
              setFeedback(null);
            }}
            className="px-3 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold border border-white/10 flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear
          </button>
          <button
            type="button"
            onClick={handleValidateAndPlay}
            className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            Validate &amp; Play
          </button>
        </div>
      </div>
    </div>
  );
};
