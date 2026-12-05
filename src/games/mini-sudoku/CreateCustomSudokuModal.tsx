import React, { useState } from 'react';
import type { CustomValidationResult, MiniSudokuDifficulty, MiniSudokuPuzzle } from './types';
import {
  buildMiniSudokuShareUrl,
  cloneGrid,
  createEmptyGrid,
  decodeMiniSudokuChallenge,
  DIGITS,
  validateCustomMiniSudoku
} from './miniSudokuEngine';
import {
  X,
  CheckCircle2,
  AlertTriangle,
  Play,
  Share2,
  Check,
  Eraser,
  Sparkles,
  Trash2,
  Link2
} from 'lucide-react';
import { sounds } from '../../lib/audio';

interface CreateCustomSudokuModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartCustomPuzzle: (puzzle: MiniSudokuPuzzle) => void;
  onSavePuzzle: (puzzle: MiniSudokuPuzzle) => void;
}

export const CreateCustomSudokuModal: React.FC<CreateCustomSudokuModalProps> = ({
  isOpen,
  onClose,
  onStartCustomPuzzle,
  onSavePuzzle
}) => {
  const [title, setTitle] = useState('Custom 6×6 Challenge');
  const [difficulty, setDifficulty] = useState<MiniSudokuDifficulty>('medium');
  const [board, setBoard] = useState<number[][]>(() => createEmptyGrid());
  const [selectedCell, setSelectedCell] = useState<[number, number] | null>([0, 0]);
  const [validation, setValidation] = useState<CustomValidationResult | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const [importCode, setImportCode] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  if (!isOpen) return null;

  const setCellDigit = (digit: number) => {
    if (!selectedCell) return;
    const [r, c] = selectedCell;
    sounds.playClick();
    setBoard((prev) => {
      const next = cloneGrid(prev);
      next[r][c] = digit;
      return next;
    });
    setValidation(null);
    setCopiedShare(false);
  };

  const handleValidate = (): CustomValidationResult => {
    const res = validateCustomMiniSudoku(board);
    setValidation(res);
    if (res.valid) {
      sounds.playScore();
    } else {
      sounds.playHit();
    }
    return res;
  };

  const buildPuzzleFromValid = (res: CustomValidationResult): MiniSudokuPuzzle | null => {
    if (!res.valid || !res.solution) return null;
    return {
      id: `ms-custom-${Date.now()}`,
      title: title.trim() || 'Custom 6×6 Sudoku',
      difficulty,
      clues: cloneGrid(board),
      solution: res.solution,
      isCustom: true,
      createdAt: Date.now()
    };
  };

  const handleSaveAndPlay = () => {
    const res = validation?.valid ? validation : handleValidate();
    const puzzle = buildPuzzleFromValid(res);
    if (!puzzle) return;
    onSavePuzzle(puzzle);
    onStartCustomPuzzle(puzzle);
    onClose();
  };

  const handleShare = async () => {
    const res = validation?.valid ? validation : handleValidate();
    const puzzle = buildPuzzleFromValid(res);
    if (!puzzle) return;
    onSavePuzzle(puzzle);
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

  const handleImportCode = () => {
    const trimmed = importCode.trim();
    if (!trimmed) return;
    let code = trimmed;
    const qIdx = trimmed.indexOf('?c=');
    if (qIdx !== -1) {
      code = trimmed.slice(qIdx + 3).split('&')[0];
    }
    const decoded = decodeMiniSudokuChallenge(code);
    if (!decoded) {
      setImportError('Invalid or corrupted 6×6 puzzle code/link.');
      return;
    }
    sounds.playScore();
    setImportError(null);
    setImportCode('');
    onStartCustomPuzzle(decoded);
    onClose();
  };

  const conflictSet = new Set(
    (validation?.conflicts || []).map((p) => `${p.row},${p.col}`)
  );

  const clueCount = board.flat().filter((v) => v > 0).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md select-none">
      <div className="w-full max-w-md rounded-3xl bg-[#0c0e18]/95 border border-white/10 p-4 sm:p-5 shadow-2xl flex flex-col gap-3.5 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-mono font-bold text-orange-400 uppercase tracking-widest block">
                6×6 Builder (2×3 Boxes)
              </span>
              <h2 className="text-base font-black text-white leading-tight">
                Create Custom 6×6 Sudoku
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/10 cursor-pointer"
            aria-label="Close builder"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Title & Difficulty */}
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2">
          <input
            type="text"
            maxLength={36}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Puzzle title..."
            className="w-full px-3 py-2 rounded-xl bg-[#121524] border border-white/10 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
          />

          <div className="flex gap-1">
            {(['easy', 'medium', 'hard'] as MiniSudokuDifficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDifficulty(d)}
                className={`px-2.5 py-1.5 rounded-xl text-[10px] font-mono font-bold uppercase border cursor-pointer ${
                  difficulty === d
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-white/5 text-slate-300 border-white/10'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        {/* Full 6x6 Interactive Grid (3x2 Rectangular Boxes) */}
        <div className="flex flex-col items-center gap-2">
          <div className="w-full flex items-center justify-between text-[11px] font-mono text-slate-400 px-1">
            <span>Tap any of the 36 cells to enter clues ({clueCount}/36)</span>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setBoard(createEmptyGrid());
                setValidation(null);
              }}
              className="text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear</span>
            </button>
          </div>

          <div className="w-full max-w-[300px] aspect-square bg-[#080a12] border-2 border-orange-500/50 rounded-xl overflow-hidden grid grid-cols-6 grid-rows-6">
            {board.map((row, r) =>
              row.map((val, c) => {
                const isSelected = selectedCell?.[0] === r && selectedCell?.[1] === c;
                const isConflict = conflictSet.has(`${r},${c}`);
                // Thicker 2x3 box borders: vertical after col 3 (c===2), horizontal after rows 2 & 4 (r===1,3)
                const borderRight =
                  c === 2
                    ? 'border-r-2 border-r-orange-500/60'
                    : c < 5
                      ? 'border-r border-r-white/10'
                      : '';
                const borderBottom =
                  r === 1 || r === 3
                    ? 'border-b-2 border-b-orange-500/60'
                    : r < 5
                      ? 'border-b border-b-white/10'
                      : '';

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => setSelectedCell([r, c])}
                    className={`flex items-center justify-center font-mono font-black text-base transition-colors cursor-pointer ${borderRight} ${borderBottom} ${
                      isConflict
                        ? 'bg-rose-500/30 text-rose-200'
                        : isSelected
                          ? 'bg-orange-500/30 text-white ring-2 ring-inset ring-orange-400'
                          : val !== 0
                            ? 'bg-white/[0.06] text-orange-300 hover:bg-white/10'
                            : 'bg-transparent text-slate-500 hover:bg-white/[0.04]'
                    }`}
                  >
                    {val !== 0 ? val : ''}
                  </button>
                );
              })
            )}
          </div>

          {/* 1-6 Clue Entry Keypad */}
          <div className="w-full max-w-[300px] grid grid-cols-7 gap-1.5">
            {DIGITS.map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setCellDigit(num)}
                className="py-2 rounded-xl bg-white/5 hover:bg-orange-500/20 border border-white/10 hover:border-orange-500/40 font-mono font-black text-sm text-white cursor-pointer"
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setCellDigit(0)}
              className="py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 flex items-center justify-center text-rose-300 cursor-pointer"
              title="Erase selected clue"
            >
              <Eraser className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Validation Result Banner */}
        {validation && (
          <div
            className={`p-2.5 rounded-xl border text-xs font-mono flex items-start gap-2 ${
              validation.valid
                ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                : 'bg-rose-950/50 border-rose-500/40 text-rose-200'
            }`}
          >
            {validation.valid ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            )}
            <span>{validation.message}</span>
          </div>
        )}

        {/* Builder Actions */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleValidate}
            className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-mono font-bold text-xs cursor-pointer"
          >
            Validate Puzzle
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="py-2.5 px-3 rounded-xl bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-500/40 text-indigo-200 font-mono font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {copiedShare ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
            <span>{copiedShare ? 'Link Copied!' : 'Share Puzzle'}</span>
          </button>

          <button
            type="button"
            onClick={handleSaveAndPlay}
            className="col-span-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-slate-950 font-mono font-black text-xs uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Save & Play Custom 6×6</span>
          </button>
        </div>

        {/* Load Puzzle from Code / Link */}
        <div className="pt-2 border-t border-white/10 flex flex-col gap-1.5">
          <span className="text-[10px] font-mono text-slate-400 uppercase flex items-center gap-1">
            <Link2 className="w-3 h-3 text-indigo-400" />
            Open Shared Puzzle Code or Link
          </span>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={importCode}
              onChange={(e) => {
                setImportCode(e.target.value);
                setImportError(null);
              }}
              placeholder="Paste puzzle link or code..."
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#121524] border border-white/10 text-xs text-white font-mono focus:outline-none focus:border-indigo-500"
            />
            <button
              type="button"
              onClick={handleImportCode}
              className="px-3 py-1.5 rounded-lg bg-indigo-500/25 hover:bg-indigo-500/40 border border-indigo-500/40 text-indigo-200 text-xs font-mono font-bold cursor-pointer"
            >
              Load
            </button>
          </div>
          {importError && (
            <span className="text-[11px] font-mono text-rose-400">{importError}</span>
          )}
        </div>
      </div>
    </div>
  );
};
