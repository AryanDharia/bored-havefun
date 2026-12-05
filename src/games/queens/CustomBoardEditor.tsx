import React, { useState, useRef } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Crown,
  Undo2,
  Redo2,
  Trash2,
  Play,
  Save,
  Share2,
  Eye,
  EyeOff,
  Wand2,
} from 'lucide-react';
import { REGION_PALETTE, getRegionColor } from './palette';
import { validateCustomRegions, type CustomBoardValidation } from './solver';
import { generateQueensPuzzle } from './generator';
import { deleteCustomBoard, getSavedCustomBoards, saveCustomBoard } from './storage';
import { sounds } from '../../lib/audio';
import type { PuzzleBoard, SavedCustomBoard } from './types';

interface CustomBoardEditorProps {
  onPlayBoard: (board: PuzzleBoard) => void;
  onShareBoard: (board: PuzzleBoard) => void;
}

function createBlankRegions(size: number): number[][] {
  return Array.from({ length: size }, () => Array<number>(size).fill(-1));
}

function cloneRegions(grid: number[][]): number[][] {
  return grid.map((r) => [...r]);
}

export const CustomBoardEditor: React.FC<CustomBoardEditorProps> = ({
  onPlayBoard,
  onShareBoard,
}) => {
  const [size, setSize] = useState<number>(6);
  const [regions, setRegions] = useState<number[][]>(() => createBlankRegions(6));
  const [history, setHistory] = useState<number[][][]>([]);
  const [redoStack, setRedoStack] = useState<number[][][]>([]);
  const [activeRegion, setActiveRegion] = useState<number>(0);
  const [title, setTitle] = useState<string>('My Queens Puzzle');
  const [creator, setCreator] = useState<string>('');
  const [validation, setValidation] = useState<CustomBoardValidation | null>(null);
  const [previewSolution, setPreviewSolution] = useState<boolean>(false);
  const [savedBoards, setSavedBoards] = useState<SavedCustomBoard[]>(() => getSavedCustomBoards());
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const isPaintingRef = useRef<boolean>(false);
  const paintStrokeSnapshotRef = useRef<number[][] | null>(null);
  const strokeChangedRef = useRef<boolean>(false);

  const commitStroke = () => {
    if (isPaintingRef.current && strokeChangedRef.current && paintStrokeSnapshotRef.current) {
      const snap = paintStrokeSnapshotRef.current;
      setHistory((prev) => [...prev.slice(-39), snap]);
      setRedoStack([]);
    }
    isPaintingRef.current = false;
    paintStrokeSnapshotRef.current = null;
    strokeChangedRef.current = false;
  };

  const handleSizeChange = (newSize: number) => {
    sounds.playClick();
    setSize(newSize);
    setRegions(createBlankRegions(newSize));
    setHistory([]);
    setRedoStack([]);
    setActiveRegion(0);
    setValidation(null);
    setPreviewSolution(false);
    setSaveFeedback(null);
  };

  const paintCell = (r: number, c: number) => {
    setRegions((prev) => {
      if (prev[r][c] === activeRegion) return prev;
      strokeChangedRef.current = true;
      const next = cloneRegions(prev);
      next[r][c] = activeRegion;
      return next;
    });
    setValidation(null);
    setSaveFeedback(null);
  };

  const handlePointerDownCell = (r: number, c: number) => {
    isPaintingRef.current = true;
    paintStrokeSnapshotRef.current = cloneRegions(regions);
    strokeChangedRef.current = false;
    paintCell(r, c);
  };

  const handlePointerEnterCell = (r: number, c: number) => {
    if (!isPaintingRef.current) return;
    paintCell(r, c);
  };

  const handleUndoPaint = () => {
    if (history.length === 0) return;
    sounds.playClick();
    const prev = history[history.length - 1];
    setRedoStack((r) => [...r, cloneRegions(regions)]);
    setRegions(prev);
    setHistory((h) => h.slice(0, -1));
    setValidation(null);
  };

  const handleRedoPaint = () => {
    if (redoStack.length === 0) return;
    sounds.playClick();
    const next = redoStack[redoStack.length - 1];
    setHistory((h) => [...h, cloneRegions(regions)]);
    setRegions(next);
    setRedoStack((r) => r.slice(0, -1));
    setValidation(null);
  };

  const handleClearGrid = () => {
    sounds.playClick();
    setHistory((h) => [...h.slice(-39), cloneRegions(regions)]);
    setRedoStack([]);
    setRegions(createBlankRegions(size));
    setValidation(null);
    setPreviewSolution(false);
  };

  const handleGenerateTemplate = () => {
    sounds.playScore();
    const generated = generateQueensPuzzle({ size, mode: 'random' });
    setHistory((h) => [...h.slice(-39), cloneRegions(regions)]);
    setRedoStack([]);
    setRegions(generated.regions);
    const res = validateCustomRegions(generated.regions);
    setValidation(res);
    setPreviewSolution(false);
    setSaveFeedback('Generated a valid unique-solution template you can customize!');
  };

  const handleValidate = () => {
    sounds.playClick();
    const res = validateCustomRegions(regions);
    setValidation(res);
    if (res.valid) {
      sounds.playScore();
    } else {
      sounds.playHit();
    }
  };

  const buildCustomPuzzleBoard = (sol: number[]): PuzzleBoard => ({
    id: `custom-${Date.now().toString(36)}`,
    size,
    regions: cloneRegions(regions),
    solution: sol,
    mode: 'custom',
    difficulty: 'custom',
    title: title.trim() || 'My Queens Puzzle',
    creator: creator.trim() || 'Player',
  });

  const handleSave = () => {
    const res = validation?.valid ? validation : validateCustomRegions(regions);
    setValidation(res);
    if (!res.valid || !res.solution) {
      sounds.playHit();
      return;
    }

    sounds.playScore();
    const saved: SavedCustomBoard = {
      id: `custom-${Date.now().toString(36)}`,
      title: title.trim() || 'My Queens Puzzle',
      creator: creator.trim() || 'Player',
      size,
      regions: cloneRegions(regions),
      solution: res.solution,
      createdAt: new Date().toISOString(),
    };
    const nextList = saveCustomBoard(saved);
    setSavedBoards(nextList);
    setSaveFeedback('Saved to My Custom Boards!');
  };

  const handlePlay = () => {
    const res = validation?.valid ? validation : validateCustomRegions(regions);
    setValidation(res);
    if (!res.valid || !res.solution) {
      sounds.playHit();
      return;
    }
    sounds.playScore();
    onPlayBoard(buildCustomPuzzleBoard(res.solution));
  };

  const handleShare = () => {
    const res = validation?.valid ? validation : validateCustomRegions(regions);
    setValidation(res);
    if (!res.valid || !res.solution) {
      sounds.playHit();
      return;
    }
    sounds.playClick();
    onShareBoard(buildCustomPuzzleBoard(res.solution));
  };

  return (
    <div
      className="w-full flex flex-col gap-4 select-none"
      onPointerUp={commitStroke}
      onPointerCancel={commitStroke}
    >
      {/* Editor Header & Metadata */}
      <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-3.5 sm:p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-white">Create Your Own Queens Board</h2>
            <p className="text-xs text-slate-400">
              Paint {size} connected colored regions on a {size}×{size} grid with a single unique solution.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGenerateTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/40 text-indigo-200 text-xs font-semibold transition-all cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5" />
            Auto-Template
          </button>
        </div>

        {/* Size selector 5x5 to 10x10 */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-slate-400 mr-1 font-medium">Grid Size:</span>
          {[5, 6, 7, 8, 9, 10].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => handleSizeChange(s)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                size === s
                  ? 'bg-orange-500 text-slate-950 border-orange-400'
                  : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
              }`}
            >
              {s}×{s}
            </button>
          ))}
        </div>

        {/* Title & Creator inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={40}
            placeholder="Puzzle Title (e.g. Royal Spiral)"
            className="px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-orange-500"
          />
          <input
            type="text"
            value={creator}
            onChange={(e) => setCreator(e.target.value)}
            maxLength={24}
            placeholder="Your Name / Nickname"
            className="px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-orange-500"
          />
        </div>
      </div>

      {/* Color Swatch Palette */}
      <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-3 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-300">
            Select Region Color (1–{size}) & Tap or Drag to Paint:
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleUndoPaint}
              disabled={history.length === 0}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-35 text-slate-300 border border-white/10 cursor-pointer disabled:cursor-not-allowed"
              title="Undo paint"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedoPaint}
              disabled={redoStack.length === 0}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-35 text-slate-300 border border-white/10 cursor-pointer disabled:cursor-not-allowed"
              title="Redo paint"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleClearGrid}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 border border-white/10 cursor-pointer"
              title="Clear grid"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {REGION_PALETTE.slice(0, size).map((color, idx) => {
            const isSelected = activeRegion === idx;
            const cellCount = regions.flat().filter((v) => v === idx).length;
            return (
              <button
                key={color.id}
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setActiveRegion(idx);
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  isSelected
                    ? 'border-white bg-white/15 text-white scale-105 shadow-md'
                    : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/10'
                }`}
              >
                <span
                  className="w-3.5 h-3.5 rounded-full border border-white/30"
                  style={{ backgroundColor: color.swatch }}
                />
                <span>R{idx + 1}</span>
                <span className="text-[10px] text-slate-400">({cellCount})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Paintable Editor Grid */}
      <div className="w-full flex justify-center">
        <div
          className="w-full max-w-[420px] aspect-square rounded-2xl overflow-hidden border-2 border-slate-700 bg-[#0d101b] touch-none shadow-2xl"
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          }}
        >
          {Array.from({ length: size }).map((_, r) =>
            Array.from({ length: size }).map((__, c) => {
              const reg = regions[r][c];
              const color = getRegionColor(reg);
              const isDisconnected =
                reg >= 0 && validation?.disconnectedRegions.includes(reg);
              const showQueen =
                previewSolution && validation?.valid && validation.solution?.[r] === c;

              const topDiff = r > 0 && regions[r - 1][c] !== reg;
              const leftDiff = c > 0 && regions[r][c - 1] !== reg;

              return (
                <div
                  key={`${r}-${c}`}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handlePointerDownCell(r, c);
                  }}
                  onPointerEnter={() => handlePointerEnterCell(r, c)}
                  className={`relative flex items-center justify-center cursor-crosshair transition-colors ${
                    isDisconnected ? 'ring-2 ring-inset ring-rose-500/80' : ''
                  }`}
                  style={{
                    backgroundColor: color.bg,
                    borderTop: topDiff ? '2px solid rgba(15, 23, 42, 0.92)' : '1px solid rgba(255,255,255,0.08)',
                    borderLeft: leftDiff ? '2px solid rgba(15, 23, 42, 0.92)' : '1px solid rgba(255,255,255,0.08)',
                  }}
                >
                  {reg === -1 && (
                    <span className="text-[10px] text-slate-600 font-mono">·</span>
                  )}
                  {showQueen && (
                    <Crown className="w-5 h-5 text-amber-300 fill-amber-400 drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]" />
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Validation Result Banner */}
      {validation && (
        <div
          className={`rounded-2xl p-3 border text-xs sm:text-sm flex items-start gap-2.5 ${
            validation.valid
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-500/10 border-rose-500/40 text-rose-200'
          }`}
        >
          {validation.valid ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          )}
          <div className="flex-1">
            {validation.valid ? (
              <span>
                <strong>Valid Unique Puzzle!</strong> All {size} regions are connected and exactly 1 unique solution exists.
              </span>
            ) : (
              <span>
                <strong>Invalid Layout:</strong> {validation.reason}
              </span>
            )}
          </div>
        </div>
      )}

      {saveFeedback && (
        <div className="rounded-xl px-3 py-2 bg-indigo-500/15 border border-indigo-400/30 text-indigo-200 text-xs font-medium">
          {saveFeedback}
        </div>
      )}

      {/* Editor Action Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        <button
          type="button"
          onClick={handleValidate}
          className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          Check Unique
        </button>

        <button
          type="button"
          onClick={() => {
            if (!validation?.valid) {
              const res = validateCustomRegions(regions);
              setValidation(res);
              if (!res.valid) return;
            }
            setPreviewSolution((p) => !p);
          }}
          className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          {previewSolution ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          {previewSolution ? 'Hide Solution' : 'Preview'}
        </button>

        <button
          type="button"
          onClick={handleSave}
          className="py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          Save
        </button>

        <button
          type="button"
          onClick={handleShare}
          className="py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Share2 className="w-3.5 h-3.5" />
          Challenge
        </button>

        <button
          type="button"
          onClick={handlePlay}
          className="col-span-2 sm:col-span-1 py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Play className="w-3.5 h-3.5" />
          Play
        </button>
      </div>

      {/* Saved Custom Boards */}
      {savedBoards.length > 0 && (
        <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-3.5 flex flex-col gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Saved Custom Boards ({savedBoards.length})
          </h3>
          <div className="flex flex-col gap-2 max-h-56 overflow-y-auto pr-1">
            {savedBoards.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-black/35 border border-white/10"
              >
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-white truncate">{b.title}</div>
                  <div className="text-[11px] text-slate-400">
                    {b.size}×{b.size} • By {b.creator}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onPlayBoard({
                        id: b.id,
                        size: b.size,
                        regions: b.regions,
                        solution: b.solution,
                        palette: b.palette,
                        mode: 'custom',
                        difficulty: 'custom',
                        title: b.title,
                        creator: b.creator,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-xs font-bold cursor-pointer"
                  >
                    Play
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onShareBoard({
                        id: b.id,
                        size: b.size,
                        regions: b.regions,
                        solution: b.solution,
                        palette: b.palette,
                        mode: 'custom',
                        difficulty: 'custom',
                        title: b.title,
                        creator: b.creator,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 text-xs font-bold cursor-pointer"
                  >
                    Share
                  </button>
                  <button
                    type="button"
                    onClick={() => setSavedBoards(deleteCustomBoard(b.id))}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                    title="Delete saved board"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
