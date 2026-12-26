import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Trophy, Users, Bot, Target, Volume2, VolumeX } from 'lucide-react';
import { GameLayout } from '../../components/GameLayout';
import { GAMES } from '../../lib/gamesRegistry';
import { getStorageItem, saveHighScore, setStorageItem } from '../../lib/storage';
import { createAiMemory, updateAiTarget } from './ai';
import { AirHockeyAudio } from './audio';
import {
  addCallout,
  clampPaddleToHalf,
  createInitialAirHockeyState,
  spawnBurst,
  stepAirHockeyPhysics,
} from './physics';
import { renderAirHockey } from './renderer';
import {
  COUNTDOWN_SEC,
  RINK_BOTTOM,
  RINK_CENTER_X,
  RINK_CENTER_Y,
  RINK_TOP,
  TABLE_HEIGHT,
  TABLE_WIDTH,
  WINNING_SCORE_OPTIONS,
  pxPerSecToKmh,
  type AirHockeyMode,
  type AirHockeyRecords,
  type AirHockeyState,
  type AiDifficulty,
  type MatchPhase,
  type MatchStats,
  type PlayerSide,
} from './types';

const RECORDS_KEY = 'air_hockey_records_v1';

interface HudSnapshot {
  phase: MatchPhase;
  scoreP1: number;
  scoreP2: number;
  winner: PlayerSide | null;
  stats: MatchStats;
  currentSpeedKmh: number;
}

function loadRecords(): AirHockeyRecords {
  const saved = getStorageItem<Partial<AirHockeyRecords>>(RECORDS_KEY, {});
  return {
    aiWins: typeof saved.aiWins === 'number' ? saved.aiWins : 0,
    aiLosses: typeof saved.aiLosses === 'number' ? saved.aiLosses : 0,
    localMatches: typeof saved.localMatches === 'number' ? saved.localMatches : 0,
    fastestPuckKmh: typeof saved.fastestPuckKmh === 'number' ? saved.fastestPuckKmh : 0,
    longestRally: typeof saved.longestRally === 'number' ? saved.longestRally : 0,
    practiceGoals: typeof saved.practiceGoals === 'number' ? saved.practiceGoals : 0,
  };
}

function persistMatchRecords(state: AirHockeyState): AirHockeyRecords {
  const rec = loadRecords();
  const topKmh = pxPerSecToKmh(state.stats.fastestPuckPx);
  if (topKmh > rec.fastestPuckKmh) rec.fastestPuckKmh = topKmh;
  if (state.stats.longestRally > rec.longestRally) rec.longestRally = state.stats.longestRally;
  if (state.mode === 'practice') {
    if (state.stats.practiceGoals > rec.practiceGoals) rec.practiceGoals = state.stats.practiceGoals;
    saveHighScore('air-hockey', state.stats.practiceGoals);
  } else if (state.phase === 'gameover') {
    if (state.mode === 'ai') {
      if (state.winner === 'p1') rec.aiWins += 1;
      else if (state.winner === 'p2') rec.aiLosses += 1;
      saveHighScore('air-hockey', rec.aiWins);
    } else {
      rec.localMatches += 1;
    }
  }
  setStorageItem(RECORDS_KEY, rec);
  return rec;
}

export function AirHockey() {
  const gameInfo = GAMES.find((g) => g.id === 'air-hockey');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<AirHockeyState>(createInitialAirHockeyState('ai', 'normal', 7));
  const aiMemRef = useRef(createAiMemory());
  const audioRef = useRef<AirHockeyAudio | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);
  const lastCountdownBeepRef = useRef<number>(-1);
  const keysRef = useRef<Set<string>>(new Set());
  const pointersRef = useRef<Map<number, PlayerSide>>(new Map());
  const hudTimerRef = useRef<number>(0);

  const [mode, setMode] = useState<AirHockeyMode>('ai');
  const [difficulty, setDifficulty] = useState<AiDifficulty>('normal');
  const [targetScore, setTargetScore] = useState<number>(7);
  const [muted, setMuted] = useState<boolean>(false);
  const [records, setRecords] = useState<AirHockeyRecords>(() => loadRecords());
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    phase: 'menu',
    scoreP1: 0,
    scoreP2: 0,
    winner: null,
    stats: { ...stateRef.current.stats },
    currentSpeedKmh: 0,
  }));

  const syncHud = useCallback((s: AirHockeyState) => {
    setHud({
      phase: s.phase,
      scoreP1: s.scoreP1,
      scoreP2: s.scoreP2,
      winner: s.winner,
      stats: { ...s.stats },
      currentSpeedKmh: pxPerSecToKmh(Math.hypot(s.puck.vx, s.puck.vy)),
    });
  }, []);

  // Initialize audio lazily and dispose on unmount
  useEffect(() => {
    audioRef.current = new AirHockeyAudio();
    return () => {
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const startMatch = useCallback(
    (nextMode: AirHockeyMode = mode, nextDiff: AiDifficulty = difficulty, nextTarget: number = targetScore) => {
      const fresh = createInitialAirHockeyState(nextMode, nextDiff, nextTarget);
      fresh.phase = nextMode === 'practice' ? 'playing' : 'countdown';
      fresh.countdownTimer = nextMode === 'practice' ? 0 : COUNTDOWN_SEC;
      stateRef.current = fresh;
      aiMemRef.current = createAiMemory();
      lastCountdownBeepRef.current = -1;
      pointersRef.current.clear();
      keysRef.current.clear();
      syncHud(fresh);
    },
    [mode, difficulty, targetScore, syncHud],
  );

  const returnToMenu = useCallback(() => {
    const s = stateRef.current;
    if (s.mode === 'practice' && s.stats.practiceGoals > 0) {
      setRecords(persistMatchRecords(s));
    }
    const fresh = createInitialAirHockeyState(mode, difficulty, targetScore);
    fresh.phase = 'menu';
    stateRef.current = fresh;
    pointersRef.current.clear();
    keysRef.current.clear();
    syncHud(fresh);
  }, [mode, difficulty, targetScore, syncHud]);

  const togglePause = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === 'playing') {
      s.phase = 'paused';
      keysRef.current.clear();
      pointersRef.current.clear();
      syncHud(s);
    } else if (s.phase === 'paused') {
      s.phase = 'playing';
      lastFrameRef.current = performance.now();
      syncHud(s);
    }
  }, [syncHud]);

  // Convert client pointer coordinates to virtual table coordinates
  const toTableCoords = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * TABLE_WIDTH,
      y: ((clientY - rect.top) / rect.height) * TABLE_HEIGHT,
    };
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const s = stateRef.current;
      if (s.phase !== 'playing' && s.phase !== 'countdown' && s.phase !== 'goal') return;
      const pt = toTableCoords(e.clientX, e.clientY);
      if (!pt) return;

      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported
      }

      const side: PlayerSide = s.mode === 'local' && pt.y < RINK_CENTER_Y ? 'p2' : 'p1';
      pointersRef.current.set(e.pointerId, side);
      const clamped = clampPaddleToHalf(pt.x, pt.y, side);
      if (side === 'p1') {
        s.p1.targetX = clamped.x;
        s.p1.targetY = clamped.y;
      } else {
        s.p2.targetX = clamped.x;
        s.p2.targetY = clamped.y;
      }
    },
    [toTableCoords],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const s = stateRef.current;
      if (s.phase !== 'playing' && s.phase !== 'countdown' && s.phase !== 'goal') return;
      const pt = toTableCoords(e.clientX, e.clientY);
      if (!pt) return;

      const capturedSide = pointersRef.current.get(e.pointerId);
      if (capturedSide) {
        const clamped = clampPaddleToHalf(pt.x, pt.y, capturedSide);
        if (capturedSide === 'p1') {
          s.p1.targetX = clamped.x;
          s.p1.targetY = clamped.y;
        } else {
          s.p2.targetX = clamped.x;
          s.p2.targetY = clamped.y;
        }
        return;
      }

      // Smooth desktop mouse hover tracking for single-player / practice modes
      if (e.pointerType === 'mouse' && s.mode !== 'local') {
        const clamped = clampPaddleToHalf(pt.x, pt.y, 'p1');
        s.p1.targetX = clamped.x;
        s.p1.targetY = clamped.y;
      }
    },
    [toTableCoords],
  );

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(e.pointerId);
  }, []);

  // Keyboard listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'KeyP' || code === 'Escape') {
        if (stateRef.current.phase === 'playing' || stateRef.current.phase === 'paused') {
          e.preventDefault();
          togglePause();
        }
        return;
      }
      if (code === 'KeyR' && stateRef.current.phase === 'gameover') {
        e.preventDefault();
        startMatch();
        return;
      }

      const active = stateRef.current.phase === 'playing' || stateRef.current.phase === 'countdown';
      if (active && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      keysRef.current.add(code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onBlur = () => {
      keysRef.current.clear();
      pointersRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [togglePause, startMatch]);

  // Main animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = TABLE_WIDTH * dpr;
    canvas.height = TABLE_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    lastFrameRef.current = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastFrameRef.current) / 1000));
      lastFrameRef.current = now;

      const s = stateRef.current;

      // Apply keyboard paddle steering smoothly
      if (s.phase === 'playing' || s.phase === 'countdown') {
        const keys = keysRef.current;
        const keySpeed = 680 * dt;

        // Player 1: WASD (and Arrow keys when solo)
        let dx1 = 0;
        let dy1 = 0;
        if (keys.has('KeyA') || (s.mode !== 'local' && keys.has('ArrowLeft'))) dx1 -= 1;
        if (keys.has('KeyD') || (s.mode !== 'local' && keys.has('ArrowRight'))) dx1 += 1;
        if (keys.has('KeyW') || (s.mode !== 'local' && keys.has('ArrowUp'))) dy1 -= 1;
        if (keys.has('KeyS') || (s.mode !== 'local' && keys.has('ArrowDown'))) dy1 += 1;
        if (dx1 !== 0 || dy1 !== 0) {
          const len = Math.hypot(dx1, dy1);
          const next = clampPaddleToHalf(
            s.p1.targetX + (dx1 / len) * keySpeed,
            s.p1.targetY + (dy1 / len) * keySpeed,
            'p1',
          );
          s.p1.targetX = next.x;
          s.p1.targetY = next.y;
        }

        // Player 2 (Local 2P): Arrow keys
        if (s.mode === 'local') {
          let dx2 = 0;
          let dy2 = 0;
          if (keys.has('ArrowLeft')) dx2 -= 1;
          if (keys.has('ArrowRight')) dx2 += 1;
          if (keys.has('ArrowUp')) dy2 -= 1;
          if (keys.has('ArrowDown')) dy2 += 1;
          if (dx2 !== 0 || dy2 !== 0) {
            const len = Math.hypot(dx2, dy2);
            const next = clampPaddleToHalf(
              s.p2.targetX + (dx2 / len) * keySpeed,
              s.p2.targetY + (dy2 / len) * keySpeed,
              'p2',
            );
            s.p2.targetX = next.x;
            s.p2.targetY = next.y;
          }
        }
      }

      // Countdown beep audio
      if (s.phase === 'countdown') {
        const bucket = s.countdownTimer < 0.35 ? 0 : Math.ceil(s.countdownTimer / 0.8);
        if (bucket !== lastCountdownBeepRef.current) {
          lastCountdownBeepRef.current = bucket;
          audioRef.current?.playCountdown(bucket === 0);
        }
      }

      // AI targeting
      let p2MaxSpeed = 920;
      if (s.mode === 'ai' && s.phase === 'playing') {
        const res = updateAiTarget(s, aiMemRef.current, dt);
        p2MaxSpeed = res.maxSpeed;
      }

      const prevPhase = s.phase;
      const events = stepAirHockeyPhysics(s, dt, p2MaxSpeed);

      // Process sound & particle FX events
      for (const ev of events) {
        if (ev.type === 'paddle_hit') {
          audioRef.current?.playPaddleHit(ev.speed);
          if (ev.speed > 420) {
            spawnBurst(s, ev.x, ev.y, ev.side === 'p2' ? '#fb923c' : '#38bdf8', 7, 70, 210);
          }
        } else if (ev.type === 'wall_hit') {
          audioRef.current?.playWallBounce(ev.speed);
          if (ev.speed > 340) {
            spawnBurst(s, ev.x, ev.y, '#e2e8f0', 4, 40, 140);
          }
        } else if (ev.type === 'target_hit') {
          audioRef.current?.playTargetHit();
          spawnBurst(s, ev.x, ev.y + 8, '#38bdf8', 18, 90, 320);
          addCallout(s, '+1 TARGET', RINK_CENTER_X, RINK_TOP + 92, '#7dd3fc');
        } else if (ev.type === 'goal') {
          const isP1 = ev.side === 'p1';
          audioRef.current?.playGoal(isP1);
          spawnBurst(
            s,
            ev.x,
            isP1 ? RINK_TOP + 12 : RINK_BOTTOM - 12,
            isP1 ? '#38bdf8' : '#f97316',
            36,
            120,
            460,
          );
          if (s.phase === 'gameover') {
            audioRef.current?.playVictory(s.winner === 'p1');
            setRecords(persistMatchRecords(s));
          }
        }
      }

      renderAirHockey(ctx, s);

      // Sync React HUD at ~12 Hz or immediately on phase transition
      hudTimerRef.current += dt;
      if (prevPhase !== s.phase || events.some((e) => e.type === 'goal' || e.type === 'target_hit') || hudTimerRef.current > 0.08) {
        hudTimerRef.current = 0;
        syncHud(s);
      }

      rafRef.current = window.requestAnimationFrame(loop);
    };

    rafRef.current = window.requestAnimationFrame(loop);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [syncHud]);

  const topLabel =
    mode === 'practice'
      ? 'TARGETS'
      : mode === 'ai'
        ? `AI · ${difficulty.toUpperCase()}`
        : 'P2';

  const botLabel = mode === 'practice' ? 'RALLY' : 'P1';

  return (
    <GameLayout
      game={gameInfo ?? {
        id: 'air-hockey',
        name: 'Air Hockey',
        subtitle: 'Neon Arcade Table',
        description: 'Fast-paced arcade air hockey.',
        icon: '🏒',
        category: 'Arcade',
        playerCount: '1–2 Players',
        difficulty: 'Adaptive',
        tier: 1,
        estimatedTime: '2–4 min',
        howToPlay: [],
        controls: [],
        tags: [],
      }}
      onRestart={() => startMatch()}
    >
      <div className="w-full max-w-[540px] mx-auto px-2 sm:px-3 pb-3 flex flex-col items-center gap-2 select-none">
        {/* Compact Scoreboard Bar */}
        <div className="w-full flex items-center justify-between gap-2 bg-slate-900/85 border border-slate-800 rounded-xl px-3 py-1.5 backdrop-blur-sm">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.8)]" />
              <span className="text-[11px] font-bold tracking-wider text-slate-400">{botLabel}</span>
              <span className="text-lg font-black tabular-nums text-sky-300 leading-none">
                {mode === 'practice' ? hud.stats.currentRally : hud.scoreP1}
              </span>
            </div>
            <span className="text-slate-600 font-bold text-xs">|</span>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-400 shadow-[0_0_8px_rgba(251,146,60,0.8)]" />
              <span className="text-[11px] font-bold tracking-wider text-slate-400">{topLabel}</span>
              <span className="text-lg font-black tabular-nums text-orange-300 leading-none">
                {mode === 'practice' ? hud.stats.practiceGoals : hud.scoreP2}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {mode === 'practice' ? (
              <span className="text-[11px] font-bold tabular-nums text-slate-300 px-2 py-0.5 rounded-md bg-slate-800/80">
                {hud.currentSpeedKmh} km/h
              </span>
            ) : (
              <span className="hidden sm:inline text-[11px] font-bold text-slate-400 px-2 py-0.5 rounded-md bg-slate-800/80">
                First to {targetScore}
              </span>
            )}
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            {hud.phase !== 'menu' && hud.phase !== 'gameover' && (
              <button
                type="button"
                onClick={togglePause}
                aria-label={hud.phase === 'paused' ? 'Resume game' : 'Pause game'}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
              >
                {hud.phase === 'paused' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>

        {/* Canvas Container */}
        <div className="relative w-full flex items-center justify-center">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="block rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.65)] border border-slate-800/90 touch-none cursor-crosshair"
            style={{
              aspectRatio: `${TABLE_WIDTH} / ${TABLE_HEIGHT}`,
              maxHeight: 'calc(100svh - 160px)',
              width: 'auto',
              maxWidth: '100%',
            }}
          />

          {/* Main Menu Overlay */}
          {hud.phase === 'menu' && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/72 backdrop-blur-sm rounded-2xl p-4">
              <div className="w-full max-w-[330px] bg-slate-900/95 border border-slate-700/80 rounded-2xl p-4 shadow-2xl flex flex-col gap-3">
                <div className="text-center">
                  <div className="text-xs font-black tracking-[0.2em] text-sky-400 uppercase">Bored Have Fun Arcade</div>
                  <h2 className="text-2xl font-black text-white mt-0.5">Air Hockey</h2>
                </div>

                {/* Mode selector */}
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'ai' as const, label: 'vs AI', icon: Bot },
                    { id: 'local' as const, label: '2 Player', icon: Users },
                    { id: 'practice' as const, label: 'Practice', icon: Target },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const active = mode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setMode(opt.id)}
                        className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl border text-xs font-bold transition ${
                          active
                            ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                            : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* AI Difficulty */}
                {mode === 'ai' && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 text-center">
                      AI Difficulty
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['easy', 'normal', 'hard'] as AiDifficulty[]).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setDifficulty(d)}
                          className={`py-1.5 rounded-lg border text-xs font-bold capitalize transition ${
                            difficulty === d
                              ? 'bg-orange-500/20 border-orange-400 text-orange-200'
                              : 'bg-slate-800/60 border-slate-700 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Target score */}
                {mode !== 'practice' && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 text-center">
                      First To
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {WINNING_SCORE_OPTIONS.map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setTargetScore(n)}
                          className={`py-1.5 rounded-lg border text-xs font-bold transition ${
                            targetScore === n
                              ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                              : 'bg-slate-800/60 border-slate-700 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {n} Goals
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => startMatch(mode, difficulty, targetScore)}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 hover:from-sky-400 hover:to-cyan-300 text-slate-950 font-black text-sm tracking-wide shadow-lg shadow-sky-500/25 transition active:scale-[0.98]"
                >
                  PLAY NOW
                </button>

                {/* Records strip */}
                <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-800 text-center">
                  <div>
                    <div className="text-[10px] text-slate-400 font-semibold">AI W–L</div>
                    <div className="text-xs font-black text-slate-100 tabular-nums">
                      {records.aiWins}–{records.aiLosses}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 font-semibold">Top Speed</div>
                    <div className="text-xs font-black text-sky-300 tabular-nums">
                      {records.fastestPuckKmh} km/h
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 font-semibold">Best Rally</div>
                    <div className="text-xs font-black text-orange-300 tabular-nums">
                      {records.longestRally}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Pause Overlay */}
          {hud.phase === 'paused' && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm rounded-2xl p-4">
              <div className="w-full max-w-[260px] bg-slate-900 border border-slate-700 rounded-2xl p-5 flex flex-col gap-3 text-center">
                <h3 className="text-xl font-black text-white">Paused</h3>
                <button
                  type="button"
                  onClick={togglePause}
                  className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-sm transition"
                >
                  Resume
                </button>
                <button
                  type="button"
                  onClick={() => startMatch()}
                  className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold text-sm transition"
                >
                  Restart Match
                </button>
                <button
                  type="button"
                  onClick={returnToMenu}
                  className="w-full py-2 rounded-xl bg-slate-800/60 hover:bg-slate-800 text-slate-300 font-bold text-sm transition"
                >
                  Main Menu
                </button>
              </div>
            </div>
          )}

          {/* Game Over Overlay */}
          {hud.phase === 'gameover' && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm rounded-2xl p-4">
              <div className="w-full max-w-[300px] bg-slate-900 border border-slate-700 rounded-2xl p-5 flex flex-col gap-3 text-center shadow-2xl">
                <div className="mx-auto w-11 h-11 rounded-2xl bg-orange-500/15 border border-orange-400/40 flex items-center justify-center">
                  <Trophy className={`w-6 h-6 ${hud.winner === 'p1' ? 'text-sky-300' : 'text-orange-300'}`} />
                </div>
                <div>
                  <h3 className="text-2xl font-black text-white">
                    {mode === 'local'
                      ? hud.winner === 'p1'
                        ? 'Player 1 Wins!'
                        : 'Player 2 Wins!'
                      : hud.winner === 'p1'
                        ? 'Victory!'
                        : 'AI Wins!'}
                  </h3>
                  <div className="text-xl font-black tabular-nums mt-1">
                    <span className="text-sky-300">{hud.scoreP1}</span>
                    <span className="text-slate-500 mx-2">–</span>
                    <span className="text-orange-300">{hud.scoreP2}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-slate-800/60 rounded-xl p-2.5">
                  <div>
                    <div className="text-slate-400 font-semibold">Top Speed</div>
                    <div className="font-black text-sky-300 tabular-nums">
                      {pxPerSecToKmh(hud.stats.fastestPuckPx)} km/h
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400 font-semibold">Best Rally</div>
                    <div className="font-black text-orange-300 tabular-nums">{hud.stats.longestRally}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 font-semibold">P1 Shots</div>
                    <div className="font-black text-slate-100 tabular-nums">{hud.stats.p1Shots}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 font-semibold">{mode === 'ai' ? 'AI' : 'P2'} Shots</div>
                    <div className="font-black text-slate-100 tabular-nums">{hud.stats.p2Shots}</div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => startMatch()}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 hover:from-sky-400 hover:to-cyan-300 text-slate-950 font-black text-sm flex items-center justify-center gap-2 transition"
                >
                  <RotateCcw className="w-4 h-4" />
                  Rematch
                </button>
                <button
                  type="button"
                  onClick={returnToMenu}
                  className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm transition"
                >
                  Change Mode
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Minimal inline controls hint */}
        <div className="text-[11px] text-slate-400 text-center">
          {mode === 'local'
            ? 'P1: WASD / Bottom Touch · P2: Arrows / Top Touch'
            : mode === 'practice'
              ? 'Drag, Mouse, WASD, or Arrows · Hit top Target Zone'
              : 'Drag, Mouse, WASD, or Arrows · P to Pause'}
        </div>
      </div>
    </GameLayout>
  );
}
