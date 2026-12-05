import React from 'react';
import { Crown, X } from 'lucide-react';
import { getRegionColor } from './palette';
import { keyOf } from './engine';
import type { CellMark, ValidationResult } from './types';

interface QueensBoardProps {
  size: number;
  regions: number[][];
  marks: CellMark[][];
  palette?: number[];
  validation: ValidationResult;
  showConflicts: boolean;
  hintCell: { row: number; col: number; type: 'remove_wrong' | 'place_queen' } | null;
  lastTouchedCell: { row: number; col: number } | null;
  isSolved: boolean;
  onCellTap: (row: number, col: number) => void;
}

export const QueensBoard: React.FC<QueensBoardProps> = ({
  size,
  regions,
  marks,
  palette,
  validation,
  showConflicts,
  hintCell,
  lastTouchedCell,
  isSolved,
  onCellTap,
}) => {
  const iconSizeClass =
    size <= 6
      ? 'w-6 h-6 sm:w-7 sm:h-7'
      : size <= 8
      ? 'w-5 h-5 sm:w-6 sm:h-6'
      : 'w-4 h-4 sm:w-5 sm:h-5';

  const xSizeClass =
    size <= 6
      ? 'w-4 h-4 sm:w-5 sm:h-5'
      : size <= 8
      ? 'w-3.5 h-3.5 sm:w-4 sm:h-4'
      : 'w-3 h-3 sm:w-3.5 sm:h-3.5';

  return (
    <div className="w-full flex flex-col items-center gap-3 select-none">
      {/* Main Grid with Row & Column Progress Dots */}
      <div className="w-full max-w-[460px] flex flex-col items-center">
        {/* Column progress indicators */}
        <div
          className="w-full pl-5 sm:pl-6 grid gap-0 mb-1"
          style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
        >
          {validation.colCounts.map((cnt, c) => (
            <div key={c} className="flex items-center justify-center h-3.5">
              <span
                className={`w-1.5 h-1.5 rounded-full transition-all ${
                  cnt === 1
                    ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)] scale-110'
                    : cnt > 1 && showConflicts
                    ? 'bg-rose-500 scale-125'
                    : 'bg-slate-700'
                }`}
                title={`Column ${c + 1}: ${cnt}/1 Queen`}
              />
            </div>
          ))}
        </div>

        <div className="w-full flex items-stretch gap-1">
          {/* Row progress indicators */}
          <div
            className="w-4 sm:w-5 grid gap-0 shrink-0"
            style={{ gridTemplateRows: `repeat(${size}, minmax(0, 1fr))` }}
          >
            {validation.rowCounts.map((cnt, r) => (
              <div key={r} className="flex items-center justify-center">
                <span
                  className={`w-1.5 h-1.5 rounded-full transition-all ${
                    cnt === 1
                      ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)] scale-110'
                      : cnt > 1 && showConflicts
                      ? 'bg-rose-500 scale-125'
                      : 'bg-slate-700'
                  }`}
                  title={`Row ${r + 1}: ${cnt}/1 Queen`}
                />
              </div>
            ))}
          </div>

          {/* N×N Puzzle Grid */}
          <div
            className={`relative flex-1 aspect-square rounded-2xl overflow-hidden border-2 transition-all duration-300 bg-[#0d101b] shadow-2xl ${
              isSolved
                ? 'border-emerald-400/80 shadow-[0_0_32px_rgba(16,185,129,0.3)]'
                : 'border-slate-700/90'
            }`}
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: size }).map((_, r) =>
              Array.from({ length: size }).map((__, c) => {
                const reg = regions[r][c];
                const color = getRegionColor(reg, palette);
                const mark = marks[r]?.[c] ?? 'empty';
                const isConflict = showConflicts && validation.conflicts.has(keyOf(r, c));
                const isHint = hintCell?.row === r && hintCell?.col === c;
                const isLastTouched = lastTouchedCell?.row === r && lastTouchedCell?.col === c;

                // Region boundary detection for crisp borders between regions
                const topDiff = r > 0 && regions[r - 1][c] !== reg;
                const leftDiff = c > 0 && regions[r][c - 1] !== reg;
                const bottomDiff = r < size - 1 && regions[r + 1][c] !== reg;
                const rightDiff = c < size - 1 && regions[r][c + 1] !== reg;

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => onCellTap(r, c)}
                    disabled={isSolved}
                    aria-label={`Row ${r + 1} Column ${c + 1}, Region ${reg + 1}, ${mark}`}
                    className={`relative flex items-center justify-center transition-transform duration-150 focus:outline-none touch-manipulation cursor-pointer active:scale-95 ${
                      isLastTouched ? 'brightness-110' : 'hover:brightness-110'
                    } ${isHint ? 'ring-2 ring-inset ring-amber-300 animate-pulse z-10' : ''}`}
                    style={{
                      backgroundColor: isConflict ? 'rgba(244, 63, 94, 0.45)' : color.bg,
                      borderTop: topDiff ? '2px solid rgba(15, 23, 42, 0.92)' : '1px solid rgba(255,255,255,0.08)',
                      borderLeft: leftDiff ? '2px solid rgba(15, 23, 42, 0.92)' : '1px solid rgba(255,255,255,0.08)',
                      borderBottom: bottomDiff ? '1.5px solid rgba(15, 23, 42, 0.85)' : 'none',
                      borderRight: rightDiff ? '1.5px solid rgba(15, 23, 42, 0.85)' : 'none',
                    }}
                  >
                    {/* Conflict pulse overlay */}
                    {isConflict && (
                      <span className="absolute inset-0.5 rounded-md border-2 border-rose-400/90 pointer-events-none animate-pulse" />
                    )}

                    {/* Cell Marker */}
                    {mark === 'queen' && (
                      <div
                        className={`flex items-center justify-center transition-transform duration-150 ${
                          isSolved ? 'scale-110' : 'scale-100'
                        }`}
                      >
                        <Crown
                          className={`${iconSizeClass} drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)] ${
                            isConflict ? 'text-rose-200 fill-rose-400' : 'text-amber-300 fill-amber-400'
                          }`}
                          strokeWidth={2.2}
                        />
                      </div>
                    )}

                    {mark === 'x' && (
                      <X
                        className={`${xSizeClass} text-slate-200/75 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]`}
                        strokeWidth={2.6}
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Row, Column & Region Progress Summary */}
      <div className="w-full max-w-[460px] grid grid-cols-3 gap-2 text-center">
        <div className="px-2.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/10">
          <span className="text-[10px] uppercase tracking-wider text-slate-400 block">Rows</span>
          <span className="text-xs sm:text-sm font-bold text-slate-100">
            {validation.rowCounts.filter((cnt) => cnt === 1).length}/{size}
          </span>
        </div>
        <div className="px-2.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/10">
          <span className="text-[10px] uppercase tracking-wider text-slate-400 block">Columns</span>
          <span className="text-xs sm:text-sm font-bold text-slate-100">
            {validation.colCounts.filter((cnt) => cnt === 1).length}/{size}
          </span>
        </div>
        <div className="px-2.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/10">
          <span className="text-[10px] uppercase tracking-wider text-slate-400 block">Regions</span>
          <span className="text-xs sm:text-sm font-bold text-slate-100">
            {validation.regionCounts.filter((cnt) => cnt === 1).length}/{size}
          </span>
        </div>
      </div>
    </div>
  );
};
