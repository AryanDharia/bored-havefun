import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Heart, Pause, Play, RotateCcw, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
import { GameLayout } from '../../components/GameLayout';
import { GAMES } from '../../lib/gamesRegistry';
import { getStorageItem, saveHighScore, setStorageItem } from '../../lib/storage';
import { WhackAudioEngine } from './audio';
import {
  CLASSIC_DURATION_MS,
  GRID_SIZE,
  calculateAccuracy,
  countActiveUpMoles,
  createInitialGameState,
  getAverageReactionMs,
  getComboMultiplier,
  getDifficultyConfig,
  getVisibleDurationForType,
  pickAvailableHole,
  processExpiredMoles,
  processHoleClick,
  selectMoleType,
  spawnMole,
  stepGameTimer,
} from './engine';
import { HoleLegendIcon, MoleArtwork } from './MoleArtwork';
import type { GameMode, ModeBestScores, WhackGameState } from './types';

const BEST_SCORES_KEY = 'whack_a_mole_best_by_mode_v1';

const MODE_META: {
  id: GameMode;
  label: string;
  badge: string;
  desc: string;
  accent: string;
}[] = [
  {
    id: 'classic',
    label: 'Classic',
    badge: '60s',
    desc: 'Timed arcade blitz with escalating combos.',
    accent: 'from-amber-500 to-orange-600',
  },
  {
    id: 'survival',
    label: 'Survival',
    badge: '5 Lives',
    desc: 'Misses, empty taps & bombs cost a heart.',
    accent: 'from-rose-500 to-red-600',
  },
  {
    id: 'practice',
    label: 'Practice',
    badge: 'Zen',
    desc: 'No timer or penalties. Train your reflexes.',
    accent: 'from-emerald-500 to-teal-600',
  },
];

function loadBestScores(): ModeBestScores {
  const saved = getStorageItem<Partial<ModeBestScores>>(BEST_SCORES_KEY, {});
  return {
    classic: typeof saved.classic === 'number' ? saved.classic : 0,
    survival: typeof saved.survival === 'number' ? saved.survival : 0,
    practice: typeof saved.practice === 'number' ? saved.practice : 0,
  };
}

function saveBestScore(mode: GameMode, score: number): { scores: ModeBestScores; isNew: boolean } {
  const current = loadBestScores();
  const isNew = score > current[mode];
  if (isNew) {
    current[mode] = score;
    setStorageItem(BEST_SCORES_KEY, current);
  }
  if (mode !== 'practice') {
    saveHighScore('whack-a-mole', score);
  }
  return { scores: current, isNew };
}

function cloneForRender(s: WhackGameState): WhackGameState {
  return {
    ...s,
    holes: s.holes.map((h) => ({ ...h, mole: h.mole ? { ...h.mole } : null })),
    feedbacks: s.feedbacks.map((f) => ({ ...f })),
  };
}

export function WhackAMole() {
  const gameMeta = GAMES.find((g) => g.id === 'whack-a-mole') ?? GAMES[0];
  const audioRef = useRef<WhackAudioEngine | null>(null);
  const stateRef = useRef<WhackGameState>(createInitialGameState('classic'));
  const countdownTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number>(0);

  const [selectedMode, setSelectedMode] = useState<GameMode>('classic');
  const [view, setView] = useState<WhackGameState>(() => createInitialGameState('classic'));
  const [countdownValue, setCountdownValue] = useState<number>(3);
  const [bestScores, setBestScores] = useState<ModeBestScores>(() => loadBestScores());
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [muted, setMuted] = useState(false);
  const [boardShake, setBoardShake] = useState(false);
  const shakeTimerRef = useRef<number | null>(null);

  const syncView = useCallback(() => {
    setView(cloneForRender(stateRef.current));
  }, []);

  const clearCountdown = useCallback(() => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
  }, []);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const finishGame = useCallback(() => {
    stopLoop();
    clearCountdown();
    const s = stateRef.current;
    s.phase = 'gameover';
    // Retract any active moles cleanly
    for (const h of s.holes) {
      if (h.mole) {
        h.mole.animPhase = 'hiding';
        h.mole.hitProcessed = true;
      }
    }
    const { scores, isNew } = saveBestScore(s.mode, s.score);
    setBestScores(scores);
    setIsNewRecord(isNew && s.score > 0);
    audioRef.current?.playGameOver();
    syncView();
  }, [clearCountdown, stopLoop, syncView]);

  const startLoop = useCallback(() => {
    stopLoop();
    lastFrameTimeRef.current = performance.now();

    const tick = (now: number) => {
      const s = stateRef.current;
      if (s.phase !== 'playing') {
        rafRef.current = null;
        return;
      }

      const dtMs = Math.min(80, Math.max(0, now - lastFrameTimeRef.current));
      lastFrameTimeRef.current = now;

      const timeExpired = stepGameTimer(s, dtMs);
      const expired = processExpiredMoles(s, now);

      if (expired.missedCount > 0 && s.mode !== 'practice') {
        audioRef.current?.playMiss();
      }

      if (timeExpired || expired.gameOver) {
        finishGame();
        return;
      }

      // Single controlled spawn scheduler inside the sole rAF loop
      const cfg = getDifficultyConfig(s.elapsedMs, s.mode);
      if (now - s.lastSpawnAt >= s.nextSpawnDelayMs) {
        const upCount = countActiveUpMoles(s.holes);
        if (upCount < cfg.maxConcurrent) {
          const holeIdx = pickAvailableHole(s.holes, s.lastSpawnedHole);
          if (holeIdx >= 0) {
            const type = selectMoleType(cfg.weights);
            const dur = getVisibleDurationForType(type, cfg);
            if (spawnMole(s, holeIdx, type, now, dur)) {
              audioRef.current?.playPop();
            }
          }
        }
        s.lastSpawnAt = now;
        const jitter = 0.78 + Math.random() * 0.44;
        s.nextSpawnDelayMs = Math.round(cfg.spawnIntervalMs * jitter);
      }

      syncView();
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [finishGame, stopLoop, syncView]);

  const beginPlaying = useCallback(() => {
    const s = stateRef.current;
    const now = performance.now();
    s.phase = 'playing';
    s.lastSpawnAt = now - 250;
    s.nextSpawnDelayMs = 280;
    syncView();
    startLoop();
  }, [startLoop, syncView]);

  const startGame = useCallback(
    (mode: GameMode) => {
      clearCountdown();
      stopLoop();
      setSelectedMode(mode);
      setIsNewRecord(false);

      const next = createInitialGameState(mode);
      next.phase = 'countdown';
      stateRef.current = next;
      setCountdownValue(3);
      syncView();
      audioRef.current?.playCountdown(false);

      let count = 3;
      countdownTimerRef.current = window.setInterval(() => {
        count -= 1;
        if (count > 0) {
          setCountdownValue(count);
          audioRef.current?.playCountdown(false);
        } else if (count === 0) {
          setCountdownValue(0);
          audioRef.current?.playCountdown(true);
        } else {
          clearCountdown();
          beginPlaying();
        }
      }, 650);
    },
    [beginPlaying, clearCountdown, stopLoop, syncView],
  );

  const togglePause = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === 'playing') {
      s.phase = 'paused';
      stopLoop();
      syncView();
    } else if (s.phase === 'paused') {
      s.phase = 'playing';
      const now = performance.now();
      // Shift timestamps forward so resuming never unfairly expires moles instantly
      for (const h of s.holes) {
        if (h.mole) {
          h.mole.spawnedAt = now - Math.min(h.mole.durationMs * 0.35, 350);
          if (h.mole.clearAt !== null) h.mole.clearAt = now + 80;
        }
      }
      s.lastSpawnAt = now;
      syncView();
      startLoop();
    }
  }, [startLoop, stopLoop, syncView]);

  const returnToMenu = useCallback(() => {
    clearCountdown();
    stopLoop();
    const fresh = createInitialGameState(selectedMode);
    stateRef.current = fresh;
    setIsNewRecord(false);
    syncView();
  }, [clearCountdown, selectedMode, stopLoop, syncView]);

  const triggerShake = useCallback(() => {
    setBoardShake(true);
    if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    shakeTimerRef.current = window.setTimeout(() => setBoardShake(false), 260);
  }, []);

  const handleHolePointerDown = useCallback(
    (holeIndex: number, e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      const s = stateRef.current;
      if (s.phase !== 'playing') return;

      const now = performance.now();
      const res = processHoleClick(s, holeIndex, now);

      if (res.outcome === 'ignored') return;

      if (res.outcome === 'golden') {
        audioRef.current?.playGolden();
      } else if (res.outcome === 'fast') {
        audioRef.current?.playFastHit();
      } else if (res.outcome === 'hit') {
        audioRef.current?.playHit(res.combo);
      } else if (res.outcome === 'bomb') {
        audioRef.current?.playBomb();
        triggerShake();
      } else if (res.outcome === 'empty') {
        audioRef.current?.playMiss();
        if (s.mode === 'survival') triggerShake();
      }

      if (res.comboMilestone) {
        audioRef.current?.playComboMilestone();
      }

      if (res.gameOver) {
        finishGame();
        return;
      }

      syncView();
    },
    [finishGame, syncView, triggerShake],
  );

  // Audio lifecycle & cleanup
  useEffect(() => {
    const audio = new WhackAudioEngine();
    audioRef.current = audio;
    return () => {
      clearCountdown();
      stopLoop();
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
      audio.dispose();
      audioRef.current = null;
    };
  }, [clearCountdown, stopLoop]);

  useEffect(() => {
    audioRef.current?.setMuted(muted);
  }, [muted]);

  // Keyboard shortcuts: P/Escape to pause, R to restart active/finished game
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        if (stateRef.current.phase === 'playing' || stateRef.current.phase === 'paused') {
          e.preventDefault();
          togglePause();
        }
      } else if (e.key === 'r' || e.key === 'R') {
        if (stateRef.current.phase === 'gameover') {
          e.preventDefault();
          startGame(stateRef.current.mode);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [startGame, togglePause]);

  // Pause automatically if user switches browser tab
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && stateRef.current.phase === 'playing') {
        togglePause();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [togglePause]);

  const multiplier = getComboMultiplier(view.combo);
  const accuracy = calculateAccuracy(view.hits, view.emptyClicks, view.misses);
  const avgReaction = getAverageReactionMs(view.reactionTimesMs);
  const currentBest = bestScores[view.mode];
  const timerPct =
    view.mode === 'classic'
      ? Math.max(0, Math.min(100, (view.timeRemainingMs / CLASSIC_DURATION_MS) * 100))
      : 100;

  return (
    <GameLayout
      game={gameMeta}
      score={view.score}
      streak={view.combo}
      onRestart={view.phase === 'menu' ? undefined : () => startGame(view.mode)}
      headerControls={
        <div className="flex items-center gap-1.5">
          {(view.phase === 'playing' || view.phase === 'paused') && (
            <button
              type="button"
              onClick={togglePause}
              aria-label={view.phase === 'paused' ? 'Resume game' : 'Pause game'}
              className="flex items-center gap-1 rounded-lg bg-slate-800/90 border border-slate-700 px-2.5 py-1.5 text-xs font-bold text-slate-100 hover:bg-slate-700 transition cursor-pointer"
            >
              {view.phase === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{view.phase === 'paused' ? 'Resume' : 'Pause'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="flex items-center justify-center rounded-lg bg-slate-800/90 border border-slate-700 p-1.5 text-slate-200 hover:bg-slate-700 transition cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-amber-400" />}
          </button>
        </div>
      }
    >
      <style>{`
        @keyframes wamFloatUp {
          0% { opacity: 1; transform: translate(-50%, 0) scale(0.85); }
          25% { opacity: 1; transform: translate(-50%, -18px) scale(1.1); }
          100% { opacity: 0; transform: translate(-50%, -44px) scale(0.95); }
        }
        @keyframes wamShake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-6px); }
          40% { transform: translateX(6px); }
          60% { transform: translateX(-4px); }
          80% { transform: translateX(4px); }
        }
        @keyframes wamCountdownPop {
          0% { transform: scale(0.5); opacity: 0; }
          35% { transform: scale(1.15); opacity: 1; }
          100% { transform: scale(1); opacity: 0.92; }
        }
        .wam-float { animation: wamFloatUp 0.65s ease-out forwards; }
        .wam-shake { animation: wamShake 0.25s ease-in-out; }
        .wam-countdown { animation: wamCountdownPop 0.6s ease-out forwards; }
      `}</style>

      <div className="mx-auto w-full max-w-2xl px-2 sm:px-3 pb-4 select-none">
        {/* Arcade Cabinet Frame */}
        <div
          className={`relative overflow-hidden rounded-3xl border-2 border-amber-500/35 bg-[#0c1118] shadow-[0_24px_60px_rgba(0,0,0,0.65)] ${
            boardShake ? 'wam-shake' : ''
          }`}
        >
          {/* Top Scoreboard Strip */}
          <div className="relative bg-gradient-to-b from-[#171d29] to-[#0f141d] border-b border-slate-800 px-3 sm:px-5 py-3">
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 items-center">
              {/* Score */}
              <div className="bg-black/40 border border-slate-800 rounded-xl px-2.5 py-1.5 text-center">
                <div className="text-[9px] uppercase tracking-widest text-slate-400 font-bold">Score</div>
                <div className="text-xl sm:text-2xl font-black text-amber-400 tabular-nums leading-tight">
                  {view.score}
                </div>
              </div>

              {/* Timer / Lives / Zen */}
              <div className="bg-black/40 border border-slate-800 rounded-xl px-2.5 py-1.5 text-center">
                {view.mode === 'classic' && (
                  <>
                    <div className="text-[9px] uppercase tracking-widest text-slate-400 font-bold">Time</div>
                    <div
                      className={`text-xl sm:text-2xl font-black tabular-nums leading-tight ${
                        view.timeRemainingMs <= 10_000 && view.phase === 'playing'
                          ? 'text-rose-400 animate-pulse'
                          : 'text-white'
                      }`}
                    >
                      {(view.timeRemainingMs / 1000).toFixed(1)}s
                    </div>
                  </>
                )}
                {view.mode === 'survival' && (
                  <>
                    <div className="text-[9px] uppercase tracking-widest text-slate-400 font-bold">Lives</div>
                    <div className="flex items-center justify-center gap-0.5 pt-1" aria-label={`${view.lives} lives remaining`}>
                      {Array.from({ length: view.maxLives }).map((_, i) => (
                        <Heart
                          key={i}
                          className={`w-4 h-4 sm:w-[18px] sm:h-[18px] transition-all ${
                            i < view.lives
                              ? 'text-rose-500 fill-rose-500 scale-100'
                              : 'text-slate-700 fill-slate-800/50 scale-90'
                          }`}
                        />
                      ))}
                    </div>
                  </>
                )}
                {view.mode === 'practice' && (
                  <>
                    <div className="text-[9px] uppercase tracking-widest text-emerald-400 font-bold">Avg React</div>
                    <div className="text-lg sm:text-xl font-black text-emerald-300 tabular-nums leading-tight">
                      {avgReaction > 0 ? `${avgReaction}ms` : '—'}
                    </div>
                  </>
                )}
              </div>

              {/* Combo / Multiplier */}
              <div className="bg-black/40 border border-slate-800 rounded-xl px-2.5 py-1.5 text-center">
                <div className="text-[9px] uppercase tracking-widest text-slate-400 font-bold">Combo</div>
                <div className="flex items-center justify-center gap-1 leading-tight">
                  <span className="text-xl sm:text-2xl font-black text-cyan-300 tabular-nums">
                    {view.combo}
                  </span>
                  {multiplier > 1 && (
                    <span className="inline-flex items-center rounded-md bg-amber-500/20 border border-amber-400/50 px-1 py-0.5 text-[10px] font-black text-amber-300">
                      ×{multiplier}
                    </span>
                  )}
                </div>
              </div>

              {/* Accuracy + Level (desktop) */}
              <div className="hidden sm:block bg-black/40 border border-slate-800 rounded-xl px-2.5 py-1.5 text-center">
                <div className="text-[9px] uppercase tracking-widest text-slate-400 font-bold">
                  Acc · Lvl {view.difficultyLevel}
                </div>
                <div className="text-xl font-black text-emerald-400 tabular-nums leading-tight">
                  {accuracy}%
                </div>
              </div>
            </div>

            {/* Classic Timer Bar */}
            {view.mode === 'classic' && view.phase !== 'menu' && (
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full transition-[width] duration-75 ${
                    timerPct <= 20
                      ? 'bg-gradient-to-r from-rose-500 to-red-400'
                      : 'bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-400'
                  }`}
                  style={{ width: `${timerPct}%` }}
                />
              </div>
            )}

            {/* Mobile Accuracy / Level Sub-bar */}
            <div className="mt-2 flex sm:hidden items-center justify-between text-[11px] font-bold text-slate-400 px-1">
              <span>ACC: <strong className="text-emerald-400">{accuracy}%</strong></span>
              <span className="inline-flex items-center gap-1 text-amber-300">
                <Zap className="w-3 h-3" /> LVL {view.difficultyLevel}
              </span>
              <span>BEST: <strong className="text-white">{currentBest}</strong></span>
            </div>
          </div>

          {/* 3×3 Turf & Mole Burrows Playfield */}
          <div
            className="relative p-3 sm:p-5 touch-manipulation"
            style={{
              background:
                'radial-gradient(circle at 50% 25%, #234730 0%, #162e20 55%, #0e1d15 100%)',
            }}
          >
            {/* Subtle turf pattern overlay */}
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.07]"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(45deg, #ffffff 0, #ffffff 1px, transparent 1px, transparent 14px)',
              }}
            />

            <div className="relative grid grid-cols-3 gap-2.5 sm:gap-4 max-w-[520px] mx-auto">
              {view.holes.map((hole) => {
                const mole = hole.mole;
                const isUp = mole !== null && mole.animPhase === 'up';
                const isHit = mole !== null && mole.animPhase === 'hit';
                const isVisible = isUp || isHit;
                const isMissFlash = hole.missFlashAt !== null;
                const isHitFlash = hole.hitFlashAt !== null;
                const feedbacks = view.feedbacks.filter((f) => f.holeIndex === hole.index);

                return (
                  <button
                    key={hole.index}
                    type="button"
                    aria-label={
                      mole && isUp ? `${mole.type} mole in hole ${hole.index + 1}` : `Empty hole ${hole.index + 1}`
                    }
                    onPointerDown={(e) => handleHolePointerDown(hole.index, e)}
                    disabled={view.phase !== 'playing'}
                    className={`group relative aspect-square w-full rounded-2xl focus:outline-none touch-none select-none cursor-pointer transition-transform active:scale-95 ${
                      isMissFlash
                        ? 'ring-2 ring-rose-500/80 bg-rose-950/25'
                        : isHitFlash
                          ? 'ring-2 ring-amber-300/80 bg-amber-500/15'
                          : 'bg-black/15 border border-emerald-400/10'
                    }`}
                  >
                    {/* Floating Score / Miss Popups */}
                    {feedbacks.map((fb) => (
                      <span
                        key={fb.id}
                        className={`wam-float pointer-events-none absolute left-1/2 top-2 z-30 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] sm:text-xs font-black shadow-lg ${
                          fb.tone === 'golden'
                            ? 'bg-amber-400 text-slate-950'
                            : fb.tone === 'fast'
                              ? 'bg-sky-400 text-slate-950'
                              : fb.tone === 'bomb'
                                ? 'bg-rose-600 text-white'
                                : fb.tone === 'miss'
                                  ? 'bg-slate-900/90 text-rose-300 border border-rose-500/40'
                                  : 'bg-emerald-400 text-slate-950'
                        }`}
                      >
                        {fb.label}
                      </span>
                    ))}

                    {/* Burrow dark opening (back layer) */}
                    <div className="pointer-events-none absolute inset-x-[10%] bottom-[13%] h-[28%] rounded-[100%] bg-[#1a0f09] shadow-[inset_0_8px_14px_rgba(0,0,0,0.95)] border-2 border-[#4d2f1a]" />

                    {/* Clipped mole shaft */}
                    <div className="pointer-events-none absolute inset-x-[8%] bottom-[21%] top-[4%] overflow-hidden rounded-b-[45%]">
                      <div
                        className={`w-full h-full flex items-end justify-center transition-transform ${
                          isHit
                            ? 'duration-100 ease-in translate-y-[18%] scale-y-75 scale-x-115'
                            : isVisible
                              ? 'duration-150 ease-out translate-y-[4%] scale-100'
                              : 'duration-150 ease-in translate-y-[108%] scale-95'
                        }`}
                      >
                        {mole && (
                          <div className="w-[88%] h-[88%]">
                            <MoleArtwork type={mole.type} hit={isHit} />
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Dirt mound rim (front lip so mole rises from inside) */}
                    <div
                      className="pointer-events-none absolute inset-x-[6%] bottom-[6%] h-[18%] rounded-[100%] border-t-2 border-[#8c5a35]/80"
                      style={{
                        background:
                          'linear-gradient(180deg, #694126 0%, #442815 65%, #2b180c 100%)',
                        boxShadow: '0 6px 10px rgba(0,0,0,0.45)',
                      }}
                    />

                    {/* Subtle grass tufts beside hole */}
                    <span className="pointer-events-none absolute left-[8%] bottom-[16%] h-2.5 w-1.5 rounded-full bg-emerald-500/70 -rotate-12" />
                    <span className="pointer-events-none absolute right-[9%] bottom-[16%] h-2 w-1.5 rounded-full bg-emerald-400/60 rotate-12" />
                  </button>
                );
              })}
            </div>

            {/* Menu Overlay */}
            {view.phase === 'menu' && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#090d12]/88 backdrop-blur-xs p-3 sm:p-5">
                <div className="w-full max-w-md rounded-2xl border border-slate-700/80 bg-[#121822] p-4 sm:p-5 shadow-2xl">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                        Whack-a-Mole
                      </h2>
                      <p className="text-xs text-slate-400">Choose your arcade mode</p>
                    </div>
                    <div className="flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 text-xs font-bold text-amber-300">
                      <Trophy className="w-3.5 h-3.5" />
                      {bestScores[selectedMode]}
                    </div>
                  </div>

                  {/* Mode Selector */}
                  <div className="grid grid-cols-3 gap-2 mb-4">
                    {MODE_META.map((m) => {
                      const active = selectedMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setSelectedMode(m.id)}
                          className={`rounded-xl border p-2 text-left transition cursor-pointer ${
                            active
                              ? 'border-amber-400 bg-amber-500/15 text-white shadow-[0_0_16px_rgba(245,158,11,0.2)]'
                              : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                            {m.badge}
                          </div>
                          <div className="text-xs sm:text-sm font-extrabold">{m.label}</div>
                          <div className="text-[10px] text-slate-400 leading-tight mt-0.5 hidden sm:block">
                            {m.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Mole Legend */}
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-black/35 border border-slate-800 p-2.5 mb-4 text-[11px]">
                    <div className="flex items-center gap-2">
                      <HoleLegendIcon type="normal" />
                      <div>
                        <div className="font-bold text-slate-100">Normal</div>
                        <div className="text-slate-400">+10 pts</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <HoleLegendIcon type="golden" />
                      <div>
                        <div className="font-bold text-amber-300">Golden</div>
                        <div className="text-slate-400">+50 bonus</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <HoleLegendIcon type="fast" />
                      <div>
                        <div className="font-bold text-sky-300">Fast</div>
                        <div className="text-slate-400">+25 quick</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <HoleLegendIcon type="bomb" />
                      <div>
                        <div className="font-bold text-rose-400">Bomb</div>
                        <div className="text-slate-400">Avoid!</div>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => startGame(selectedMode)}
                    className={`w-full rounded-xl bg-gradient-to-r ${
                      MODE_META.find((m) => m.id === selectedMode)?.accent ?? 'from-amber-500 to-orange-600'
                    } py-3 text-sm sm:text-base font-black text-white shadow-lg hover:brightness-110 active:scale-[0.98] transition cursor-pointer`}
                  >
                    Start {MODE_META.find((m) => m.id === selectedMode)?.label} Game
                  </button>
                </div>
              </div>
            )}

            {/* Countdown Overlay */}
            {view.phase === 'countdown' && (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/45">
                <div
                  key={countdownValue}
                  className={`wam-countdown text-7xl sm:text-8xl font-black drop-shadow-[0_6px_24px_rgba(0,0,0,0.85)] ${
                    countdownValue === 0 ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {countdownValue === 0 ? 'GO!' : countdownValue}
                </div>
              </div>
            )}

            {/* Pause Overlay */}
            {view.phase === 'paused' && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#090d12]/85 backdrop-blur-xs p-4">
                <div className="w-full max-w-xs rounded-2xl border border-slate-700 bg-[#121822] p-5 text-center shadow-2xl">
                  <h3 className="text-xl font-black text-white mb-1">Paused</h3>
                  <p className="text-xs text-slate-400 mb-4">Timers and mole spawns are frozen.</p>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={togglePause}
                      className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-black text-slate-950 hover:bg-emerald-400 transition cursor-pointer"
                    >
                      Resume
                    </button>
                    <button
                      type="button"
                      onClick={() => startGame(view.mode)}
                      className="w-full rounded-xl bg-slate-800 py-2.5 text-sm font-bold text-white hover:bg-slate-700 transition cursor-pointer"
                    >
                      Restart
                    </button>
                    <button
                      type="button"
                      onClick={returnToMenu}
                      className="w-full rounded-xl bg-transparent border border-slate-700 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800/60 transition cursor-pointer"
                    >
                      Change Mode
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Game Over Results Overlay */}
            {view.phase === 'gameover' && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#090d12]/90 backdrop-blur-xs p-3 sm:p-5">
                <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#121822] p-5 text-center shadow-2xl">
                  <div className="text-[11px] font-black uppercase tracking-widest text-amber-400">
                    {view.mode} Mode Complete
                  </div>
                  <h3 className="text-2xl font-black text-white mt-0.5">
                    {view.mode === 'survival'
                      ? 'Out of Lives!'
                      : view.mode === 'practice'
                        ? 'Practice Complete!'
                        : "Time's Up!"}
                  </h3>
                  {isNewRecord && (
                    <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-400/50 px-2.5 py-0.5 text-[11px] font-black text-amber-300">
                      <Trophy className="w-3 h-3" /> NEW RECORD!
                    </div>
                  )}

                  <div className="mt-3 text-4xl font-black text-amber-400 tabular-nums">
                    {view.score}
                  </div>
                  <div className="text-[11px] text-slate-400 mb-4">
                    Best ({view.mode}): <strong className="text-white">{bestScores[view.mode]}</strong>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs mb-4">
                    <div className="rounded-xl bg-black/40 border border-slate-800 p-2">
                      <div className="text-[10px] text-slate-400">Accuracy</div>
                      <div className="font-black text-emerald-400 text-sm">{accuracy}%</div>
                    </div>
                    <div className="rounded-xl bg-black/40 border border-slate-800 p-2">
                      <div className="text-[10px] text-slate-400">Max Combo</div>
                      <div className="font-black text-cyan-300 text-sm">{view.maxCombo}</div>
                    </div>
                    <div className="rounded-xl bg-black/40 border border-slate-800 p-2">
                      <div className="text-[10px] text-slate-400">Avg React</div>
                      <div className="font-black text-white text-sm">
                        {avgReaction > 0 ? `${avgReaction}ms` : '—'}
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-center gap-3 text-[11px] text-slate-300 mb-4">
                    <span>Hits: <strong className="text-emerald-400">{view.hits}</strong></span>
                    <span>Miss: <strong className="text-rose-400">{view.misses + view.emptyClicks}</strong></span>
                    <span>Gold: <strong className="text-amber-300">{view.goldenHits}</strong></span>
                    <span>Fast: <strong className="text-sky-300">{view.fastHits}</strong></span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={returnToMenu}
                      className="rounded-xl bg-slate-800 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700 transition cursor-pointer"
                    >
                      Change Mode
                    </button>
                    <button
                      type="button"
                      onClick={() => startGame(view.mode)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 py-2.5 text-xs font-black text-white hover:brightness-110 transition cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Play Again
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer info strip inside cabinet */}
          <div className="flex items-center justify-between px-4 py-2 bg-[#0f141d] border-t border-slate-800 text-[11px] text-slate-400">
            <span>Tap / Click moles · Avoid bombs</span>
            <span className="hidden sm:inline">
              {view.mode === 'practice' ? (
                <button
                  type="button"
                  onClick={finishGame}
                  className="text-amber-300 hover:text-amber-200 font-bold cursor-pointer"
                >
                  End Practice
                </button>
              ) : (
                `Mode: ${view.mode.toUpperCase()} · ${GRID_SIZE} Holes`
              )}
            </span>
          </div>
        </div>
      </div>
    </GameLayout>
  );
}

export default WhackAMole;
