import { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Pause, Play, RotateCcw, Trophy, Volume2, VolumeX } from 'lucide-react';
import { GameLayout } from '../../components/GameLayout';
import { GAMES } from '../../lib/gamesRegistry';
import { getStorageItem, saveHighScore, setStorageItem } from '../../lib/storage';
import { BaseballAudioEngine } from './audio';
import {
  HOMERUN_DURATION_SEC,
  applySwingResultToState,
  computeBallPosition,
  createCalledStrikeResult,
  createInitialBaseballState,
  createPitchSpec,
  evaluateSwingTiming,
  getDifficultyLevel,
} from './engine';
import { renderBaseballFrame, spawnHomeRunBurst } from './renderer';
import type { BaseballBestRecords, BaseballGameState, BaseballMode } from './types';

const RECORDS_KEY = 'baseball_arcade_records_v1';

function getPhase(state: BaseballGameState): BaseballGameState['phase'] {
  return state.phase;
}

const MODE_OPTIONS: {
  id: BaseballMode;
  label: string;
  tag: string;
  desc: string;
}[] = [
  { id: 'classic', label: 'Classic Arcade', tag: '3 Strikes', desc: 'Hit as many balls as you can before 3 strikes.' },
  { id: 'homerun', label: 'Home Run Derby', tag: '60s', desc: 'Crush home runs before the clock runs out.' },
  { id: 'practice', label: 'Practice', tag: 'Unlimited', desc: 'Zero penalties. Live timing feedback in ms.' },
];

function loadRecords(): BaseballBestRecords {
  const saved = getStorageItem<Partial<BaseballBestRecords>>(RECORDS_KEY, {});
  return {
    classicScore: typeof saved.classicScore === 'number' ? saved.classicScore : 0,
    homerunScore: typeof saved.homerunScore === 'number' ? saved.homerunScore : 0,
    longestHrFt: typeof saved.longestHrFt === 'number' ? saved.longestHrFt : 0,
  };
}

function persistRecords(state: BaseballGameState): { records: BaseballBestRecords; isNew: boolean } {
  const rec = loadRecords();
  let isNew = false;
  if (state.mode === 'classic' && state.score > rec.classicScore) {
    rec.classicScore = state.score;
    isNew = true;
  }
  if (state.mode === 'homerun' && state.score > rec.homerunScore) {
    rec.homerunScore = state.score;
    isNew = true;
  }
  if (state.bestDistanceFt > rec.longestHrFt) {
    rec.longestHrFt = state.bestDistanceFt;
  }
  setStorageItem(RECORDS_KEY, rec);
  if (state.mode !== 'practice') {
    saveHighScore('baseball-arcade', state.score);
  }
  return { records: rec, isNew };
}

export function BaseballArcade() {
  const gameMeta = GAMES.find((g) => g.id === 'baseball-arcade') ?? GAMES[0];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<BaseballAudioEngine | null>(null);
  const stateRef = useRef<BaseballGameState>(createInitialBaseballState('classic'));
  const pausedRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  const [selectedMode, setSelectedMode] = useState<BaseballMode>('classic');
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [records, setRecords] = useState<BaseballBestRecords>(() => loadRecords());
  const [isNewRecord, setIsNewRecord] = useState(false);

  const [hud, setHud] = useState({
    phase: 'menu' as BaseballGameState['phase'],
    mode: 'classic' as BaseballMode,
    score: 0,
    hits: 0,
    homeRuns: 0,
    streak: 0,
    maxStreak: 0,
    strikes: 0,
    maxStrikes: 3,
    bestDistanceFt: 0,
    timeRemainingSec: HOMERUN_DURATION_SEC,
    difficultyLevel: 1,
    pitchLabel: 'Slowball',
    pitchColor: '#22c55e',
    pitchSpeed: 66,
    lastResult: null as BaseballGameState['lastResult'],
  });

  const syncHud = useCallback(() => {
    const s = stateRef.current;
    setHud({
      phase: s.phase,
      mode: s.mode,
      score: s.score,
      hits: s.hits,
      homeRuns: s.homeRuns,
      streak: s.streak,
      maxStreak: s.maxStreak,
      strikes: s.strikes,
      maxStrikes: s.maxStrikes,
      bestDistanceFt: s.bestDistanceFt,
      timeRemainingSec: s.timeRemainingSec,
      difficultyLevel: s.difficultyLevel,
      pitchLabel: s.currentPitch.label,
      pitchColor: s.currentPitch.color,
      pitchSpeed: s.currentPitch.speedMph,
      lastResult: s.lastResult,
    });
  }, []);

  const prepareNextPitch = useCallback((s: BaseballGameState) => {
    s.difficultyLevel = getDifficultyLevel(s.pitchesThrown, s.hits);
    s.currentPitch = createPitchSpec(s.difficultyLevel);
    s.ballZ = 0;
    s.ballX = 0;
    s.ballY = 0;
    s.pitchElapsedSec = 0;
    s.swingTriggered = false;
    s.pitcherProgress = 0;
    s.flight = null;
    s.pendingSwing = null;
    s.contactFlash = 0;
    s.phase = 'ready';
    s.phaseTimerSec = 0.65;
    s.batterState = 'ready';
    s.batterAnimProgress = 0;
  }, []);

  const finishGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'gameover';
    const saved = persistRecords(s);
    setRecords(saved.records);
    setIsNewRecord(saved.isNew && s.score > 0);
    audioRef.current?.playGameOver();
    syncHud();
  }, [syncHud]);

  const startGame = useCallback(
    (mode: BaseballMode) => {
      setSelectedMode(mode);
      setPaused(false);
      pausedRef.current = false;
      setIsNewRecord(false);
      const next = createInitialBaseballState(mode);
      prepareNextPitch(next);
      stateRef.current = next;
      syncHud();
    },
    [prepareNextPitch, syncHud],
  );

  const togglePause = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === 'menu' || s.phase === 'gameover') return;
    setPaused((p) => {
      pausedRef.current = !p;
      return !p;
    });
  }, []);

  const triggerSwing = useCallback(() => {
    const s = stateRef.current;
    if (pausedRef.current) return;
    if (s.phase !== 'pitching' && s.phase !== 'windup') return;
    if (s.swingTriggered) return;

    s.swingTriggered = true;
    s.batterState = 'swing';
    s.batterAnimProgress = 0;
    audioRef.current?.playSwing();

    if (s.phase === 'windup') {
      const { result, flight } = evaluateSwingTiming(0, s.currentPitch, s.mode, s.streak);
      s.pendingSwing = { result, flight, contactTriggered: false };
      return;
    }

    const { result, flight } = evaluateSwingTiming(s.ballZ, s.currentPitch, s.mode, s.streak);
    s.pendingSwing = { result, flight, contactTriggered: false };
  }, []);

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.code === 'Space') {
        if (stateRef.current.phase === 'pitching' || stateRef.current.phase === 'windup') {
          e.preventDefault();
          triggerSwing();
        }
      } else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        if (stateRef.current.phase !== 'menu' && stateRef.current.phase !== 'gameover') {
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
  }, [startGame, togglePause, triggerSwing]);

  // Main animation & simulation loop
  useEffect(() => {
    const audio = new BaseballAudioEngine();
    audio.setMuted(muted);
    audioRef.current = audio;

    let lastTs = performance.now();
    let timeSec = 0;

    const loop = (now: number) => {
      rafRef.current = requestAnimationFrame(loop);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      timeSec += dt;

      const s = stateRef.current;

      if (!pausedRef.current && s.phase !== 'menu' && s.phase !== 'gameover') {
        // Decay camera shake, contact flash, and crowd excitement
        s.cameraShake = Math.max(0, s.cameraShake - dt * 2.4);
        s.contactFlash = Math.max(0, s.contactFlash - dt * 4.5);
        s.crowdExcitement = Math.max(0, s.crowdExcitement - dt * 0.65);

        // Home Run Derby timer
        if (s.mode === 'homerun') {
          s.timeRemainingSec = Math.max(0, s.timeRemainingSec - dt);
          if (s.timeRemainingSec <= 0 && s.phase !== 'hit_flight') {
            finishGame();
          }
        }

        // Smooth batter swing -> contact -> follow-through -> recovery animation
        if (s.batterState === 'swing' || s.batterState === 'contact') {
          s.batterAnimProgress = Math.min(1, s.batterAnimProgress + dt * 4.6);

          // Trigger ball contact right when the bat sweeps across the hitting zone (progress >= 0.48)
          if (
            s.batterAnimProgress >= 0.48 &&
            s.pendingSwing &&
            !s.pendingSwing.contactTriggered
          ) {
            s.pendingSwing.contactTriggered = true;
            const { result, flight } = s.pendingSwing;

            if (result.outcome === 'miss' || result.outcome === 'strike') {
              audioRef.current?.playStrike();
              applySwingResultToState(s, result, null);
              if (getPhase(s) === 'gameover') {
                finishGame();
              } else {
                syncHud();
              }
            } else {
              s.batterState = 'contact';
              s.contactFlash = 1.0;
              if (result.outcome === 'homerun') {
                audioRef.current?.playBatCrack(true);
                audioRef.current?.playCrowdCheer(true);
                const canvas = canvasRef.current;
                if (canvas) spawnHomeRunBurst(canvas.width, canvas.height);
              } else {
                audioRef.current?.playBatCrack(false);
                if (result.outcome !== 'foul') audioRef.current?.playCrowdCheer(false);
              }
              applySwingResultToState(s, result, flight);
              if (getPhase(s) === 'gameover') {
                finishGame();
              } else {
                syncHud();
              }
            }
          }

          if (s.batterAnimProgress >= 1) {
            s.batterState =
              s.lastResult?.outcome === 'homerun'
                ? 'celebrate'
                : s.lastResult?.outcome === 'miss' || s.lastResult?.outcome === 'strike'
                  ? 'miss'
                  : 'follow';
          }
        }

        if (s.phase === 'ready') {
          s.phaseTimerSec -= dt;
          if (s.phaseTimerSec <= 0) {
            s.phase = 'windup';
            s.phaseTimerSec = 0.72;
            s.pitcherProgress = 0;
            s.batterState = 'load';
          }
        } else if (s.phase === 'windup') {
          s.phaseTimerSec -= dt;
          s.pitcherProgress = Math.max(0, Math.min(1, 1 - s.phaseTimerSec / 0.72));
          if (s.phaseTimerSec <= 0) {
            s.phase = 'pitching';
            s.pitchElapsedSec = 0;
            s.pitchesThrown += 1;
            audio.playPitchThrow();
            syncHud();
          }
        } else if (s.phase === 'pitching') {
          s.pitchElapsedSec += dt;
          const zRaw = s.pitchElapsedSec / s.currentPitch.durationSec;
          const pos = computeBallPosition(s.currentPitch, zRaw);
          s.ballZ = pos.z;
          s.ballX = pos.x;
          s.ballY = pos.y;

          if (!s.swingTriggered && zRaw >= 1.23) {
            const strikeRes = createCalledStrikeResult();
            audio.playStrike();
            applySwingResultToState(s, strikeRes, null);
            if (getPhase(s) === 'gameover') {
              finishGame();
            } else {
              syncHud();
            }
          }
        } else if (s.phase === 'hit_flight' && s.flight) {
          s.flight.t += dt / s.flight.durationSec;
          if (s.flight.t >= 1) {
            s.flight.active = false;
            s.phase = 'result';
            s.phaseTimerSec = s.lastResult?.outcome === 'homerun' ? 1.55 : 0.95;
            syncHud();
          }
        } else if (s.phase === 'result') {
          s.phaseTimerSec -= dt;
          if (s.phaseTimerSec <= 0) {
            if (s.mode === 'homerun' && s.timeRemainingSec <= 0) {
              finishGame();
            } else {
              prepareNextPitch(s);
              syncHud();
            }
          }
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const rect = canvas.getBoundingClientRect();
          const targetW = Math.max(320, Math.round(rect.width));
          const targetH = Math.max(280, Math.round(rect.height));
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }
          renderBaseballFrame(ctx, targetW, targetH, s, timeSec, dt);
        }
      }
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      audio.dispose();
      audioRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    audioRef.current?.setMuted(muted);
  }, [muted]);

  const activeBest =
    hud.mode === 'homerun' ? records.homerunScore : records.classicScore;

  return (
    <GameLayout
      game={gameMeta}
      score={hud.score}
      streak={hud.streak}
      onRestart={hud.phase === 'menu' ? undefined : () => startGame(hud.mode)}
      headerControls={
        <div className="flex items-center gap-1.5">
          {hud.phase !== 'menu' && hud.phase !== 'gameover' && (
            <button
              type="button"
              onClick={togglePause}
              aria-label={paused ? 'Resume' : 'Pause'}
              className="flex items-center gap-1 rounded-lg bg-slate-800 border border-slate-700 px-2.5 py-1.5 text-xs font-bold text-slate-100 hover:bg-slate-700 cursor-pointer"
            >
              {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex items-center justify-center rounded-lg bg-slate-800 border border-slate-700 p-1.5 text-slate-200 hover:bg-slate-700 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-amber-400" />}
          </button>
        </div>
      }
    >
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-2 px-1 sm:px-2 select-none">
        {/* Main Canvas Viewport */}
        <div
          className="relative w-full overflow-hidden rounded-2xl border-2 border-slate-700/80 bg-[#0b1320] shadow-2xl touch-none"
          style={{ height: 'min(68vh, 560px)', minHeight: '360px' }}
        >
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              e.preventDefault();
              triggerSwing();
            }}
            className="block h-full w-full cursor-crosshair"
          />

          {/* Compact Top HUD Strip */}
          {hud.phase !== 'menu' && (
            <div className="pointer-events-none absolute top-2 left-2 right-2 flex items-start justify-between gap-2 font-mono text-xs">
              {/* Left stats */}
              <div className="rounded-xl bg-[#0a0f18]/82 border border-slate-700/70 px-2.5 py-1.5 backdrop-blur-xs">
                <div className="flex items-center gap-3">
                  <div>
                    <div className="text-[9px] text-slate-400 uppercase font-bold">Score</div>
                    <div className="text-lg font-black text-amber-400 leading-none">{hud.score}</div>
                  </div>
                  <div>
                    <div className="text-[9px] text-slate-400 uppercase font-bold">Hits / HR</div>
                    <div className="text-sm font-black text-white leading-none">
                      {hud.hits} / <span className="text-emerald-400">{hud.homeRuns}</span>
                    </div>
                  </div>
                  {hud.streak >= 2 && (
                    <div className="hidden sm:flex items-center gap-0.5 rounded-md bg-orange-500/20 border border-orange-400/50 px-1.5 py-0.5 text-[10px] font-black text-orange-300">
                      <Flame className="w-3 h-3" /> {hud.streak}
                    </div>
                  )}
                </div>
              </div>

              {/* Right strikes / timer + pitch badge */}
              <div className="flex flex-col items-end gap-1">
                <div className="rounded-xl bg-[#0a0f18]/82 border border-slate-700/70 px-2.5 py-1.5 backdrop-blur-xs text-right">
                  {hud.mode === 'classic' && (
                    <>
                      <div className="text-[9px] text-slate-400 uppercase font-bold">Strikes</div>
                      <div className="flex gap-1 mt-0.5">
                        {Array.from({ length: hud.maxStrikes }).map((_, i) => (
                          <span
                            key={i}
                            className={`h-3 w-3 rounded-full border ${
                              i < hud.strikes
                                ? 'bg-rose-500 border-rose-300 shadow-[0_0_8px_#f43f5e]'
                                : 'bg-slate-800 border-slate-600'
                            }`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                  {hud.mode === 'homerun' && (
                    <>
                      <div className="text-[9px] text-slate-400 uppercase font-bold">Clock</div>
                      <div className={`text-base font-black leading-none ${hud.timeRemainingSec <= 10 ? 'text-rose-400 animate-pulse' : 'text-white'}`}>
                        {Math.ceil(hud.timeRemainingSec)}s
                      </div>
                    </>
                  )}
                  {hud.mode === 'practice' && (
                    <>
                      <div className="text-[9px] text-emerald-400 uppercase font-bold">Practice</div>
                      <div className="text-xs font-black text-white leading-none">
                        Best {hud.bestDistanceFt} ft
                      </div>
                    </>
                  )}
                </div>

                {(hud.phase === 'windup' || hud.phase === 'pitching') && (
                  <div
                    className="rounded-lg bg-[#0a0f18]/85 border px-2 py-0.5 text-[10px] font-black text-white shadow"
                    style={{ borderColor: hud.pitchColor }}
                  >
                    <span style={{ color: hud.pitchColor }}>●</span> {hud.pitchLabel} · {hud.pitchSpeed} mph
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Outcome / Timing Feedback Banner */}
          {hud.lastResult && (hud.phase === 'hit_flight' || hud.phase === 'result') && (
            <div className="pointer-events-none absolute top-[20%] left-1/2 -translate-x-1/2 text-center">
              <div
                className={`rounded-2xl px-4 py-2 font-black tracking-tight shadow-2xl border ${
                  hud.lastResult.outcome === 'homerun'
                    ? 'bg-amber-400 text-slate-950 border-yellow-200 text-2xl sm:text-3xl animate-bounce'
                    : hud.lastResult.outcome === 'strike' || hud.lastResult.outcome === 'miss'
                      ? 'bg-rose-950/90 text-rose-200 border-rose-500/60 text-xl'
                      : hud.lastResult.outcome === 'foul'
                        ? 'bg-slate-900/90 text-amber-300 border-amber-500/50 text-lg'
                        : 'bg-emerald-950/90 text-emerald-300 border-emerald-400/60 text-xl sm:text-2xl'
                }`}
              >
                {hud.lastResult.label}
              </div>
              <div className="mt-1 inline-block rounded-full bg-black/70 px-3 py-0.5 text-xs font-bold text-white">
                {hud.lastResult.sublabel}
                {hud.mode === 'practice' && hud.lastResult.timingOffsetMs !== 0 && (
                  <span className="ml-2 text-cyan-300">
                    ({hud.lastResult.timingOffsetMs > 0 ? '+' : ''}
                    {hud.lastResult.timingOffsetMs}ms)
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Start / Mode Selector Overlay */}
          {hud.phase === 'menu' && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#070b12]/80 backdrop-blur-xs p-3 sm:p-5">
              <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#111827] p-5 shadow-2xl text-slate-100">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h2 className="text-2xl font-black tracking-tight text-white">Baseball Arcade</h2>
                    <p className="text-xs text-slate-400">Step up to the plate at Bored Have Fun Field</p>
                  </div>
                  <div className="flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 text-xs font-bold text-amber-300">
                    <Trophy className="w-3.5 h-3.5" />
                    {activeBest}
                  </div>
                </div>

                <div className="space-y-2 mb-4">
                  {MODE_OPTIONS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedMode(m.id)}
                      className={`w-full rounded-xl border p-3 text-left transition cursor-pointer ${
                        selectedMode === m.id
                          ? 'border-amber-400 bg-amber-500/15 text-white'
                          : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-sm">{m.label}</span>
                        <span className="rounded bg-black/40 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                          {m.tag}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">{m.desc}</p>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => startGame(selectedMode)}
                  className="w-full rounded-xl bg-gradient-to-r from-red-600 to-amber-500 py-3 text-base font-black text-white shadow-lg hover:brightness-110 active:scale-[0.98] transition cursor-pointer"
                >
                  Step Up to Bat
                </button>
              </div>
            </div>
          )}

          {/* Pause Overlay */}
          {paused && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
              <div className="w-full max-w-xs rounded-2xl border border-slate-700 bg-[#111827] p-5 text-center shadow-2xl">
                <h3 className="text-xl font-black text-white mb-4">Paused</h3>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={togglePause}
                    className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-black text-slate-950 hover:bg-emerald-400 cursor-pointer"
                  >
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={() => startGame(hud.mode)}
                    className="w-full rounded-xl bg-slate-800 py-2.5 text-sm font-bold text-white hover:bg-slate-700 cursor-pointer"
                  >
                    Restart
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPaused(false);
                      pausedRef.current = false;
                      stateRef.current = createInitialBaseballState(selectedMode);
                      syncHud();
                    }}
                    className="w-full rounded-xl border border-slate-700 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800 cursor-pointer"
                  >
                    Change Mode
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Game Over Overlay */}
          {hud.phase === 'gameover' && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#070b12]/88 backdrop-blur-xs p-4">
              <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#111827] p-5 text-center shadow-2xl">
                <div className="text-[11px] font-black uppercase tracking-widest text-amber-400">
                  {hud.mode === 'homerun' ? 'Home Run Derby' : 'Classic Arcade'} Complete
                </div>
                <h3 className="text-2xl font-black text-white mt-0.5">
                  {hud.mode === 'homerun' ? "Time's Up!" : '3 Strikes — Inning Over!'}
                </h3>
                {isNewRecord && (
                  <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-400/50 px-2.5 py-0.5 text-[11px] font-black text-amber-300">
                    <Trophy className="w-3 h-3" /> NEW RECORD!
                  </div>
                )}
                <div className="mt-3 text-4xl font-black text-amber-400 tabular-nums">{hud.score}</div>
                <div className="text-[11px] text-slate-400 mb-4">
                  Best: <strong className="text-white">{activeBest}</strong> · Longest HR:{' '}
                  <strong className="text-emerald-400">{records.longestHrFt} ft</strong>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs mb-4">
                  <div className="rounded-xl bg-black/40 border border-slate-800 p-2">
                    <div className="text-[10px] text-slate-400">Hits</div>
                    <div className="font-black text-white text-sm">{hud.hits}</div>
                  </div>
                  <div className="rounded-xl bg-black/40 border border-slate-800 p-2">
                    <div className="text-[10px] text-slate-400">Home Runs</div>
                    <div className="font-black text-emerald-400 text-sm">{hud.homeRuns}</div>
                  </div>
                  <div className="rounded-xl bg-black/40 border border-slate-800 p-2">
                    <div className="text-[10px] text-slate-400">Max Streak</div>
                    <div className="font-black text-cyan-300 text-sm">{hud.maxStreak}</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      stateRef.current = createInitialBaseballState(selectedMode);
                      syncHud();
                    }}
                    className="rounded-xl bg-slate-800 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
                  >
                    Change Mode
                  </button>
                  <button
                    type="button"
                    onClick={() => startGame(hud.mode)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-red-600 to-amber-500 py-2.5 text-xs font-black text-white hover:brightness-110 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Play Again
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Dedicated Large Mobile / Accessible SWING Button */}
        {hud.phase !== 'menu' && hud.phase !== 'gameover' && (
          <div className="flex items-center justify-between gap-3">
            <div className="hidden sm:block text-xs text-slate-400 font-semibold">
              Press <kbd className="rounded bg-slate-800 border border-slate-700 px-1.5 py-0.5 text-white">Space</kbd> or click anywhere on the field to swing.
            </div>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                triggerSwing();
              }}
              className="w-full sm:w-52 rounded-2xl bg-gradient-to-r from-red-600 to-amber-500 py-4 text-lg font-black tracking-wider text-white shadow-xl border-2 border-amber-300/60 active:scale-95 touch-none select-none cursor-pointer"
            >
              SWING!
            </button>
          </div>
        )}
      </div>
    </GameLayout>
  );
}

export default BaseballArcade;
