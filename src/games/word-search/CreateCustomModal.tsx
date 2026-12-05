import React, { useState } from 'react';
import type { GeneratedPuzzle, WordSearchDifficulty } from './types';
import {
  buildChallengeShareUrl,
  generateWordSearchPuzzle,
  validateCustomPuzzleInput
} from './wordSearchEngine';
import {
  X,
  Plus,
  Sparkles,
  Play,
  Share2,
  Check,
  Shuffle,
  AlertTriangle,
  ArrowLeft,
  Trash2
} from 'lucide-react';
import { sounds } from '../../lib/audio';

interface CreateCustomModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartCustomPuzzle: (puzzle: GeneratedPuzzle) => void;
  onSavePuzzle: (puzzle: GeneratedPuzzle) => void;
}

const GRID_SIZES = [8, 10, 12, 14, 16];
const DIFFICULTIES: { id: WordSearchDifficulty; label: string }[] = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
  { id: 'expert', label: 'Expert' }
];

export const CreateCustomModal: React.FC<CreateCustomModalProps> = ({
  isOpen,
  onClose,
  onStartCustomPuzzle,
  onSavePuzzle
}) => {
  const [title, setTitle] = useState('My Custom Word Search');
  const [wordInput, setWordInput] = useState('');
  const [words, setWords] = useState<string[]>(['PLAYBREAK', 'PUZZLE', 'ARCADE', 'SEARCH', 'VICTORY', 'LOGIC']);
  const [gridSize, setGridSize] = useState<number>(10);
  const [difficulty, setDifficulty] = useState<WordSearchDifficulty>('medium');
  const [allowDiagonal, setAllowDiagonal] = useState<boolean>(true);
  const [allowBackward, setAllowBackward] = useState<boolean>(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [recommendedSize, setRecommendedSize] = useState<number | undefined>(undefined);
  const [previewPuzzle, setPreviewPuzzle] = useState<GeneratedPuzzle | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleAddWords = (rawText?: string) => {
    const source = rawText !== undefined ? rawText : wordInput;
    const parts = source
      .split(/[\s,;\n]+/)
      .map((s) => s.trim().toUpperCase())
      .filter((s) => s.length > 0);

    if (parts.length === 0) {
      setErrorMsg('Enter a word (letters A–Z) before adding.');
      return;
    }

    const next = [...words];
    const invalid: string[] = [];
    const dupes: string[] = [];
    const tooShort: string[] = [];

    for (const part of parts) {
      if (!/^[A-Z]+$/.test(part)) {
        invalid.push(part);
        continue;
      }
      if (part.length < 2) {
        tooShort.push(part);
        continue;
      }
      if (next.includes(part)) {
        dupes.push(part);
        continue;
      }
      next.push(part);
    }

    setWords(next);
    setWordInput('');
    setPreviewPuzzle(null);

    if (invalid.length > 0) {
      setErrorMsg(`Only A–Z letters are allowed (skipped: ${invalid.join(', ')}).`);
    } else if (tooShort.length > 0) {
      setErrorMsg(`Words must be at least 2 letters (skipped: ${tooShort.join(', ')}).`);
    } else if (dupes.length > 0) {
      setErrorMsg(`Duplicate word(s) skipped: ${dupes.join(', ')}.`);
    } else {
      setErrorMsg(null);
      setRecommendedSize(undefined);
    }
    sounds.playClick();
  };

  const handleRemoveWord = (wordToRemove: string) => {
    sounds.playClick();
    setWords((prev) => prev.filter((w) => w !== wordToRemove));
    setPreviewPuzzle(null);
    setErrorMsg(null);
    setRecommendedSize(undefined);
  };

  const handleGeneratePreview = (overrideGridSize?: number) => {
    const targetGrid = overrideGridSize ?? gridSize;
    if (overrideGridSize) {
      setGridSize(overrideGridSize);
    }

    const validation = validateCustomPuzzleInput(words, targetGrid);
    if (!validation.valid) {
      setErrorMsg(validation.errors[0]);
      setRecommendedSize(validation.recommendedGridSize);
      setPreviewPuzzle(null);
      return;
    }

    const result = generateWordSearchPuzzle({
      title: title.trim() || 'Custom Word Search',
      gridSize: targetGrid,
      difficulty,
      allowDiagonal,
      allowBackward,
      words: validation.cleanedWords,
      isCustom: true,
      categoryLabel: 'Custom Puzzle'
    });

    if (!result.ok || !result.puzzle) {
      setErrorMsg(result.error || 'Could not fit all words in this grid.');
      setRecommendedSize(result.recommendedGridSize);
      setPreviewPuzzle(null);
      return;
    }

    sounds.playScore();
    setErrorMsg(null);
    setRecommendedSize(undefined);
    setPreviewPuzzle(result.puzzle);
    setCopiedLink(false);
  };

  const handlePlayNow = () => {
    if (!previewPuzzle) return;
    sounds.playClick();
    onSavePuzzle(previewPuzzle);
    onStartCustomPuzzle(previewPuzzle);
    onClose();
  };

  const handleCopyChallenge = async () => {
    if (!previewPuzzle) return;
    onSavePuzzle(previewPuzzle);
    const shareUrl = buildChallengeShareUrl(previewPuzzle);
    try {
      await navigator.clipboard.writeText(shareUrl);
      sounds.playScore();
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Fallback prompt if clipboard API blocked
      window.prompt('Copy your Word Search challenge link:', shareUrl);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md select-none">
      <div className="w-full max-w-lg rounded-3xl bg-[#0c0e18]/95 border border-white/10 p-4 sm:p-6 shadow-2xl flex flex-col gap-4 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-mono font-bold text-orange-400 uppercase tracking-widest block">
                Puzzle Studio
              </span>
              <h2 className="text-base sm:text-lg font-black text-white leading-tight">
                {previewPuzzle ? 'Preview & Share Puzzle' : 'Create Your Own Word Search'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/10 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!previewPuzzle ? (
          /* ============================================================== */
          /* STEP 1: PUZZLE BUILDER FORM                                    */
          /* ============================================================== */
          <div className="flex flex-col gap-4">
            {/* Title */}
            <div>
              <label className="text-[11px] font-mono font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                Puzzle Title
              </label>
              <input
                type="text"
                maxLength={40}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Friday Brain Teaser"
                className="w-full px-3 py-2 rounded-xl bg-[#121524] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
              />
            </div>

            {/* Add Words */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-mono font-bold text-slate-300 uppercase tracking-wider">
                  Word List ({words.length} words)
                </label>
                {words.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setWords([]);
                      setErrorMsg(null);
                    }}
                    className="text-[10px] font-mono text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Clear all
                  </button>
                )}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={wordInput}
                  onChange={(e) => setWordInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddWords();
                    }
                  }}
                  placeholder="Type word(s) e.g. GALAXY, ORBIT"
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#121524] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500 font-mono uppercase"
                />
                <button
                  type="button"
                  onClick={() => handleAddWords()}
                  className="px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-mono font-black text-xs uppercase tracking-wider flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add</span>
                </button>
              </div>

              {/* Word Chips */}
              <div className="mt-2.5 flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2 rounded-xl bg-black/30 border border-white/5">
                {words.length === 0 ? (
                  <span className="text-xs text-slate-500 font-mono py-1 px-1">
                    No words added yet. Add at least 2 words above.
                  </span>
                ) : (
                  words.map((w) => {
                    const tooLong = w.length > gridSize;
                    return (
                      <span
                        key={w}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-bold border ${
                          tooLong
                            ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                            : 'bg-white/5 border-white/10 text-slate-200'
                        }`}
                      >
                        <span>{w}</span>
                        <span className="text-[10px] text-slate-400">({w.length})</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveWord(w)}
                          className="text-slate-400 hover:text-rose-400 cursor-pointer"
                          aria-label={`Remove ${w}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    );
                  })
                )}
              </div>
            </div>

            {/* Grid Size & Difficulty */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-mono font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                  Grid Size
                </label>
                <div className="grid grid-cols-5 gap-1">
                  {GRID_SIZES.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setGridSize(sz);
                        setErrorMsg(null);
                      }}
                      className={`py-1.5 rounded-lg text-xs font-mono font-bold border transition-all cursor-pointer ${
                        gridSize === sz
                          ? 'bg-orange-500 text-slate-950 border-orange-400'
                          : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      {sz}×{sz}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-mono font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                  Difficulty Label
                </label>
                <div className="grid grid-cols-4 gap-1">
                  {DIFFICULTIES.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setDifficulty(d.id);
                      }}
                      className={`py-1.5 rounded-lg text-[11px] font-mono font-bold border transition-all cursor-pointer ${
                        difficulty === d.id
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Placement Toggles */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setAllowDiagonal((v) => !v);
                }}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  allowDiagonal
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                    : 'bg-white/5 border-white/10 text-slate-400'
                }`}
              >
                <span className="text-xs font-mono font-bold block">
                  Diagonal Words: {allowDiagonal ? 'ON' : 'OFF'}
                </span>
                <span className="text-[10px] text-slate-400">45° angled placement</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setAllowBackward((v) => !v);
                }}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  allowBackward
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                    : 'bg-white/5 border-white/10 text-slate-400'
                }`}
              >
                <span className="text-xs font-mono font-bold block">
                  Backward Words: {allowBackward ? 'ON' : 'OFF'}
                </span>
                <span className="text-[10px] text-slate-400">Reverse-order spelling</span>
              </button>
            </div>

            {/* Validation / Impossible Grid Error */}
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-rose-200 text-xs font-mono flex flex-col gap-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
                {recommendedSize && recommendedSize > gridSize && (
                  <button
                    type="button"
                    onClick={() => handleGeneratePreview(recommendedSize)}
                    className="self-start px-3 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-100 text-[11px] font-bold cursor-pointer"
                  >
                    Switch to Recommended {recommendedSize}×{recommendedSize} Grid & Retry
                  </button>
                )}
              </div>
            )}

            {/* Generate Preview CTA */}
            <button
              type="button"
              onClick={() => handleGeneratePreview()}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-slate-950 font-mono font-black text-xs uppercase tracking-wider shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>Generate & Preview Puzzle</span>
            </button>
          </div>
        ) : (
          /* ============================================================== */
          /* STEP 2: LIVE PUZZLE PREVIEW & CHALLENGE SHARE                  */
          /* ============================================================== */
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center justify-between text-xs font-mono text-slate-300 bg-white/[0.03] border border-white/10 px-3 py-2 rounded-xl">
              <span className="font-bold text-white truncate max-w-[190px]">{previewPuzzle.title}</span>
              <span className="text-orange-400 font-bold">
                {previewPuzzle.gridSize}×{previewPuzzle.gridSize} • {previewPuzzle.placements.length} words
              </span>
            </div>

            {/* Compact Preview Grid */}
            <div
              className="mx-auto w-full max-w-[300px] aspect-square bg-[#080a12] border border-white/10 rounded-2xl p-2 grid gap-0.5"
              style={{
                gridTemplateColumns: `repeat(${previewPuzzle.gridSize}, minmax(0, 1fr))`
              }}
            >
              {previewPuzzle.grid.map((row, r) =>
                row.map((letter, c) => (
                  <div
                    key={`${r}-${c}`}
                    className="flex items-center justify-center rounded bg-white/[0.04] text-[10px] sm:text-xs font-mono font-bold text-slate-200"
                  >
                    {letter}
                  </div>
                ))
              )}
            </div>

            {/* Verified Included Words */}
            <div className="flex flex-wrap gap-1.5 justify-center">
              {previewPuzzle.placements.map((p) => (
                <span
                  key={p.word}
                  className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-mono font-bold"
                >
                  ✓ {p.word}
                </span>
              ))}
            </div>

            {/* Preview Action Buttons */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handlePlayNow}
                className="col-span-2 py-3 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-slate-950 font-mono font-black text-xs uppercase tracking-wider shadow-lg cursor-pointer flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play This Puzzle</span>
              </button>

              <button
                type="button"
                onClick={handleCopyChallenge}
                className="py-2.5 px-3 rounded-xl bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-500/40 text-indigo-200 font-mono font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedLink ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
                <span>{copiedLink ? 'Link Copied!' : 'Challenge Friend'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleGeneratePreview()}
                className="py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-mono font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Shuffle className="w-4 h-4 text-orange-400" />
                <span>Reshuffle</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setPreviewPuzzle(null)}
              className="text-xs font-mono text-slate-400 hover:text-white flex items-center justify-center gap-1 pt-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Word Editor</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
