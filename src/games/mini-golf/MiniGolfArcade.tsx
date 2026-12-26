import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ClipboardList,
  Flag,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  X,
  ChevronRight,
  Shuffle,
} from 'lucide-react';
import { GameLayout } from '../../components/GameLayout';
import { GAMES } from '../../lib/gamesRegistry';
import { getStorageItem, saveHighScore, setStorageItem } from '../../lib/storage';
import { MiniGolfAudioEngine } from './audio';
import { COURSES } from './courses';
import {
  MAX_DRAG_DIST,
  MIN_DRAG_DIST,
  createMiniGolfState,
  formatScoreDiff,
  getGolfScoreLabel,
  launchBall,
  stepMiniGolfPhysics,
} from './physics';
import {
  renderMiniGolfFrame,
  spawnConfettiBurst,
  spawnParticles,
  type ViewportTransform,
} from './renderer';
import type {
  GameMode,
  MiniGolfBestRecords,
  MiniGolfState,
  ScorecardEntry,
} from './types';

const RECORDS_KEY = 'mini_golf_arcade_records_v1';

const MODE_CARDS: {
  id: GameMode;
  label: string;
  tag: string;
  desc: string;
}[] = [
  {
    id: 'classic',
    label: 'Classic Course',
    tag: '9 Holes',
    desc: 'Play all 9 handcrafted holes in sequence and beat Par.',
  },
  {
    id: 'quick',
    label: 'Quick Play',
    tag: 'Random',
    desc: 'Jump into a single randomly selected hole with instant replay.',
  },
  {
    id: 'practice',
    label: 'Practice Mode',
    tag: 'Free Play',
    desc: 'Unlimited strokes, zero penalties. Dial in power & bank shots.',
  },
];

function loadRecords(): MiniGolfBestRecords {
  const saved = getStorageItem<Partial<MiniGolfBestRecords>>(RECORDS_KEY, {});
  return {
    classicBestTotal:
      typeof saved.classicBestTotal === 'number' ? saved.classicBestTotal : null,
    classicBestDiff:
      typeof saved.classicBestDiff === 'number' ? saved.classicBestDiff : null,
    holeBests:
      saved.holeBests && typeof saved.holeBests === 'object' ? saved.holeBests : {},
    holesInOne: typeof saved.holesInOne === 'number' ? saved.holesInOne : 0,
  };
}

function recordHoleBest(holeId: number, strokes: number): MiniGolfBestRecords {
  const rec = loadRecords();
  const prev = rec.holeBests[holeId];
  if (prev === undefined || strokes < prev) {
    rec.holeBests[holeId] = strokes;
  }
  if (strokes === 1) {
    rec.holesInOne += 1;
  }
  setStorageItem(RECORDS_KEY, rec);
  return rec;
}

function recordClassicFinish(scorecard: ScorecardEntry[]): {
  records: MiniGolfBestRecords;
  isNewBest: boolean;
} {
  const rec = loadRecords();
  const totalStrokes = scorecard.reduce((acc, e) => acc + e.strokes, 0);
  const totalPar = scorecard.reduce((acc, e) => acc + e.par, 0);
  const totalDiff = totalStrokes - totalPar;
  let isNewBest = false;

  if (rec.classicBestTotal === null || totalStrokes < rec.classicBestTotal) {
    rec.classicBestTotal = totalStrokes;
    rec.classicBestDiff = totalDiff;
    isNewBest = true;
  }
  setStorageItem(RECORDS_KEY, rec);

  // Save a higher-is-better arcade score to PlayBreak global high scores
  const arcadeScore = Math.max(100, (totalPar * 2 - totalStrokes) * 100);
  saveHighScore('mini-golf', arcadeScore);
  return { records: rec, isNewBest };
}

function scoreColorClass(diff: number, strokes: number): string {
  if (strokes === 1) return 'text-amber-300';
  if (diff <= -2) return 'text-yellow-300';
  if (diff === -1) return 'text-emerald-300';
  if (diff === 0) return 'text-sky-300';
  if (diff === 1) return 'text-orange-300';
  return 'text-rose-300';
}

export function MiniGolfArcade() {
  const gameMeta = GAMES.find((g) => g.id === 'mini-golf') ?? GAMES[0];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<MiniGolfAudioEngine | null>(null);
  const rafRef = useRef<number | null>(null);
  const transformRef = useRef<ViewportTransform>({
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    canvasW: 480,
    canvasH: 760,
  });

  const initialCourse = COURSES[0];
  const stateRef = useRef<MiniGolfState>(
    (() => {
      const s = createMiniGolfState(initialCourse, 'classic', 0, []);
      s.phase = 'menu';
      return s;
    })(),
  );
  const pausedRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const lastPhaseRef = useRef<MiniGolfState['phase']>('menu');
  const lastHazardRef = useRef<string | null>(null);

  const [selectedMode, setSelectedMode] = useState<GameMode>('classic');
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showScorecard, setShowScorecard] = useState(false);
  const [records, setRecords] = useState<MiniGolfBestRecords>(() => loadRecords());
  const [isNewClassicBest, setIsNewClassicBest] = useState(false);

  const [hud, setHud] = useState({
    phase: 'menu' as MiniGolfState['phase'],
    mode: 'classic' as GameMode,
    courseIndex: 0,
    holeId: initialCourse.id,
    holeName: initialCourse.name,
    holeSubtitle: initialCourse.subtitle,
    par: initialCourse.par,
    strokes: 0,
    totalStrokes: 0,
    totalDiff: 0,
    lastScoreLabel: null as string | null,
    hazardMessage: null as string | null,
    scorecard: [] as ScorecardEntry[],
    power: 0,
  });

  const syncHud = useCallback(() => {
    const s = stateRef.current;
    const course = COURSES[s.courseIndex] ?? COURSES[0];
    const doneStrokes = s.scorecard.reduce((a, e) => a + e.strokes, 0);
    const donePar = s.scorecard.reduce((a, e) => a + e.par, 0);
    const holeAlreadyScored = s.scorecard.some((e) => e.holeId === course.id);
    const currentTotal = holeAlreadyScored ? doneStrokes : doneStrokes + s.strokes;
    const currentDiff = holeAlreadyScored
      ? doneStrokes - donePar
      : doneStrokes - donePar;

    setHud({
      phase: s.phase,
      mode: s.mode,
      courseIndex: s.courseIndex,
      holeId: course.id,
      holeName: course.name,
      holeSubtitle: course.subtitle,
      par: course.par,
      strokes: s.strokes,
      totalStrokes: currentTotal,
      totalDiff: currentDiff,
      lastScoreLabel: s.lastScoreLabel,
      hazardMessage: s.hazardMessage,
      scorecard: [...s.scorecard],
      power: s.aim.power,
    });
  }, []);

  const startMode = useCallback(
    (mode: GameMode, forcedHoleIndex?: number) => {
      setSelectedMode(mode);
      setPaused(false);
      pausedRef.current = false;
      setShowScorecard(false);
      setIsNewClassicBest(false);
      pointerIdRef.current = null;

      const idx =
        typeof forcedHoleIndex === 'number'
          ? forcedHoleIndex
          : mode === 'quick'
            ? Math.floor(Math.random() * COURSES.length)
            : 0;
      const next = createMiniGolfState(COURSES[idx], mode, idx, []);
      stateRef.current = next;
      lastPhaseRef.current = next.phase;
      syncHud();
    },
    [syncHud],
  );

  const restartHole = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === 'menu') return;
    setPaused(false);
    pausedRef.current = false;
    pointerIdRef.current = null;
    const course = COURSES[s.courseIndex] ?? COURSES[0];
    const filtered = s.scorecard.filter((e) => e.holeId !== course.id);
    const next = createMiniGolfState(course, s.mode, s.courseIndex, filtered);
    stateRef.current = next;
    lastPhaseRef.current = next.phase;
    syncHud();
  }, [syncHud]);

  const advanceHole = useCallback(() => {
    const s = stateRef.current;
    setShowScorecard(false);
    pointerIdRef.current = null;

    if (s.mode === 'quick') {
      const nextIdx = Math.floor(Math.random() * COURSES.length);
      const next = createMiniGolfState(COURSES[nextIdx], 'quick', nextIdx, []);
      stateRef.current = next;
      lastPhaseRef.current = next.phase;
      syncHud();
      return;
    }

    if (s.courseIndex + 1 < COURSES.length) {
      const nextIdx = s.courseIndex + 1;
      const next = createMiniGolfState(COURSES[nextIdx], s.mode, nextIdx, [
        ...s.scorecard,
      ]);
      stateRef.current = next;
      lastPhaseRef.current = next.phase;
      syncHud();
    } else {
      s.phase = 'course_complete';
      lastPhaseRef.current = 'course_complete';
      if (s.mode === 'classic') {
        const res = recordClassicFinish(s.scorecard);
        setRecords(res.records);
        setIsNewClassicBest(res.isNewBest);
      }
      syncHud();
    }
  }, [syncHud]);

  const togglePause = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === 'menu' || s.phase === 'course_complete') return;
    setPaused((p) => {
      pausedRef.current = !p;
      if (!p) {
        audioRef.current?.updateRollSound(0, false, false);
      }
      return !p;
    });
  }, []);

  // Convert client pointer position to course world coordinates
  const clientToWorld = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const tf = transformRef.current;
    const cx = clientX - rect.left;
    const cy = clientY - rect.top;
    return {
      x: (cx - tf.offsetX) / tf.scale,
      y: (cy - tf.offsetY) / tf.scale,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pausedRef.current || showScorecard) return;
    const s = stateRef.current;
    if (s.phase !== 'aiming') return;
    if (pointerIdRef.current !== null) return;

    e.preventDefault();
    pointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }

    const pt = clientToWorld(e.clientX, e.clientY);
    s.aim.active = true;
    s.aim.anchorX = pt.x;
    s.aim.anchorY = pt.y;
    s.aim.currentX = pt.x;
    s.aim.currentY = pt.y;
    s.aim.power = 0;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    const s = stateRef.current;
    if (s.phase !== 'aiming' || !s.aim.active) return;

    e.preventDefault();
    const pt = clientToWorld(e.clientX, e.clientY);
    s.aim.currentX = pt.x;
    s.aim.currentY = pt.y;

    // Pull back slingshot style: dragging down aims up
    const dragX = s.aim.anchorX - pt.x;
    const dragY = s.aim.anchorY - pt.y;
    const dist = Math.hypot(dragX, dragY);
    if (dist >= MIN_DRAG_DIST) {
      s.aim.dx = dragX / dist;
      s.aim.dy = dragY / dist;
      s.aim.power = Math.min(1, (dist - MIN_DRAG_DIST) / (MAX_DRAG_DIST - MIN_DRAG_DIST));
    } else {
      s.aim.power = 0;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    pointerIdRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    const s = stateRef.current;
    if (s.phase !== 'aiming' || !s.aim.active) return;
    const power = s.aim.power;
    const dx = s.aim.dx;
    const dy = s.aim.dy;
    s.aim.active = false;
    s.aim.power = 0;

    if (power > 0.03) {
      const ev = launchBall(s, dx, dy, power);
      if (ev) {
        audioRef.current?.playPutt(power);
        spawnParticles(s, s.ball.x, s.ball.y, 7, '#bbf7d0', 75);
        syncHud();
      }
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        if (showScorecard) {
          setShowScorecard(false);
          return;
        }
        if (stateRef.current.phase !== 'menu' && stateRef.current.phase !== 'course_complete') {
          e.preventDefault();
          togglePause();
        }
      } else if (e.key === 'r' || e.key === 'R') {
        if (stateRef.current.phase === 'aiming' || stateRef.current.phase === 'rolling') {
          e.preventDefault();
          restartHole();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [restartHole, showScorecard, togglePause]);

  // Main animation & physics loop
  useEffect(() => {
    const audio = new MiniGolfAudioEngine();
    audio.setMuted(muted);
    audioRef.current = audio;

    let lastTs = performance.now();
    let hudTimer = 0;

    const loop = (now: number) => {
      rafRef.current = requestAnimationFrame(loop);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const s = stateRef.current;
      const course = COURSES[s.courseIndex] ?? COURSES[0];

      if (!pausedRef.current && s.phase !== 'menu' && s.phase !== 'course_complete') {
        const events = stepMiniGolfPhysics(s, course, dt);
        for (const ev of events) {
          if (ev.type === 'wall' || ev.type === 'moving' || ev.type === 'lip') {
            audio.playWallBounce(ev.intensity ?? 0.5);
            spawnParticles(s, ev.x, ev.y, 4, '#fde68a', 85);
          } else if (ev.type === 'bumper') {
            audio.playBumper(ev.intensity ?? 0.8);
            spawnParticles(s, ev.x, ev.y, 10, '#fb923c', 150);
          } else if (ev.type === 'windmill') {
            audio.playWindmillHit(ev.intensity ?? 0.6);
            spawnParticles(s, ev.x, ev.y, 6, '#fca5a5', 110);
          } else if (ev.type === 'sand') {
            audio.playSandThump(ev.intensity ?? 0.5);
            spawnParticles(s, ev.x, ev.y, 5, '#e5c17d', 65);
          } else if (ev.type === 'water') {
            audio.playWaterSplash();
            spawnParticles(s, ev.x, ev.y, 20, '#7dd3fc', 160, 120);
          } else if (ev.type === 'boost') {
            audio.playBoost();
            spawnParticles(s, ev.x, ev.y, 5, '#38bdf8', 95);
          } else if (ev.type === 'hole') {
            audio.playCupDrop();
            spawnConfettiBurst(s, course.hole.x, course.hole.y);
            const diff = s.strokes - course.par;
            setTimeout(() => {
              audioRef.current?.playHoleFanfare(diff, s.strokes);
            }, 180);
            if (s.mode !== 'practice') {
              const updated = recordHoleBest(course.id, s.strokes);
              setRecords(updated);
            }
          }
        }

        const speed = Math.hypot(s.ball.vx, s.ball.vy);
        audio.updateRollSound(speed, s.ball.inSand, s.phase === 'rolling');

        if (s.phase !== lastPhaseRef.current) {
          lastPhaseRef.current = s.phase;
          syncHud();
        }
      } else {
        audio.updateRollSound(0, false, false);
      }

      hudTimer += dt;
      if (hudTimer >= 0.12) {
        hudTimer = 0;
        if (s.hazardMessage !== lastHazardRef.current) {
          lastHazardRef.current = s.hazardMessage;
          syncHud();
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const rect = canvas.getBoundingClientRect();
          const targetW = Math.max(300, Math.round(rect.width));
          const targetH = Math.max(360, Math.round(rect.height));
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }
          transformRef.current = renderMiniGolfFrame(ctx, targetW, targetH, course, s);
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

  const currentCourse = COURSES[hud.courseIndex] ?? COURSES[0];
  const lastDiff = hud.strokes - hud.par;
  const courseTotalPar = hud.scorecard.reduce((a, e) => a + e.par, 0);
  const courseTotalStrokes = hud.scorecard.reduce((a, e) => a + e.strokes, 0);
  const courseTotalDiff = courseTotalStrokes - courseTotalPar;

  return (
    <GameLayout
      game={gameMeta}
      score={hud.totalStrokes}
      onRestart={hud.phase === 'menu' ? undefined : () => startMode(hud.mode)}
      headerControls={
        <div className="flex items-center gap-1.5">
          {hud.phase !== 'menu' && (
            <>
              <button
                type="button"
                onClick={restartHole}
                aria-label="Restart Hole"
                title="Restart Hole (R)"
                className="flex items-center justify-center rounded-lg bg-slate-800 border border-slate-700 p-1.5 text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowScorecard((v) => !v)}
                aria-label="Scorecard"
                title="Scorecard"
                className="flex items-center justify-center rounded-lg bg-slate-800 border border-slate-700 p-1.5 text-emerald-300 hover:bg-slate-700 cursor-pointer"
              >
                <ClipboardList className="w-4 h-4" />
              </button>
            </>
          )}
          {hud.phase !== 'menu' && hud.phase !== 'course_complete' && (
            <button
              type="button"
              onClick={togglePause}
              aria-label={paused ? 'Resume' : 'Pause'}
              className="flex items-center justify-center rounded-lg bg-slate-800 border border-slate-700 p-1.5 text-slate-100 hover:bg-slate-700 cursor-pointer"
            >
              {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex items-center justify-center rounded-lg bg-slate-800 border border-slate-700 p-1.5 text-slate-200 hover:bg-slate-700 cursor-pointer"
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-slate-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            )}
          </button>
        </div>
      }
    >
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-2 px-1 sm:px-2 select-none">
        {/* Main Playfield Container */}
        <div
          className="relative w-full overflow-hidden rounded-2xl border-2 border-emerald-900/70 bg-[#081512] shadow-2xl touch-none"
          style={{ height: 'min(76vh, 690px)', minHeight: '460px' }}
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="block h-full w-full cursor-crosshair touch-none"
          />

          {/* Compact Floating Top HUD */}
          {hud.phase !== 'menu' && (
            <div className="pointer-events-none absolute top-2 left-2 right-2 flex items-start justify-between gap-2 text-xs">
              <div className="rounded-xl bg-[#07110e]/86 border border-emerald-700/45 px-2.5 py-1.5 backdrop-blur-xs shadow-lg">
                <div className="flex items-center gap-2.5">
                  <div className="flex items-center gap-1">
                    <Flag className="w-3.5 h-3.5 text-orange-400" />
                    <span className="font-black text-white text-sm leading-none">
                      {hud.mode === 'classic'
                        ? `${hud.holeId}/${COURSES.length}`
                        : `#${hud.holeId}`}
                    </span>
                  </div>
                  <div className="h-5 w-px bg-slate-700" />
                  <div>
                    <div className="text-[9px] uppercase font-bold text-slate-400 leading-none">
                      Par
                    </div>
                    <div className="font-black text-emerald-300 text-sm leading-tight">
                      {hud.par}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] uppercase font-bold text-slate-400 leading-none">
                      Strokes
                    </div>
                    <div className="font-black text-amber-300 text-sm leading-tight tabular-nums">
                      {hud.strokes}
                    </div>
                  </div>
                </div>
                <div className="mt-0.5 text-[10px] font-semibold text-slate-300 truncate max-w-[160px] sm:max-w-xs">
                  {hud.holeName}
                </div>
              </div>

              <div className="flex flex-col items-end gap-1">
                <div className="rounded-xl bg-[#07110e]/86 border border-emerald-700/45 px-2.5 py-1.5 backdrop-blur-xs shadow-lg text-right">
                  <div className="text-[9px] uppercase font-bold text-slate-400 leading-none">
                    {hud.mode === 'classic'
                      ? 'Total'
                      : hud.mode === 'practice'
                        ? 'Practice'
                        : 'Quick Play'}
                  </div>
                  <div
                    className={`text-sm font-black leading-tight tabular-nums ${
                      hud.mode === 'practice'
                        ? 'text-cyan-300'
                        : scoreColorClass(hud.totalDiff, 99)
                    }`}
                  >
                    {hud.mode === 'practice'
                      ? 'FREE'
                      : `${hud.totalStrokes} (${formatScoreDiff(hud.totalDiff)})`}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Subtle Bottom Aim Hint (disappears once player has taken a shot) */}
          {hud.phase === 'aiming' && hud.strokes === 0 && (
            <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-[#07110e]/82 border border-emerald-500/40 px-3 py-1 text-[11px] font-bold text-emerald-100 shadow-lg whitespace-nowrap">
              Drag back anywhere &amp; release to putt
            </div>
          )}

          {/* Hazard Notification Pill */}
          {hud.hazardMessage && (
            <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 rounded-full bg-rose-950/92 border border-rose-400/70 px-3.5 py-1 text-xs font-black text-rose-100 shadow-xl whitespace-nowrap">
              {hud.hazardMessage}
            </div>
          )}

          {/* Menu / Mode Selector Overlay */}
          {hud.phase === 'menu' && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#050d0a]/82 backdrop-blur-xs p-3 sm:p-5">
              <div className="w-full max-w-md rounded-2xl border border-emerald-800/70 bg-[#0d1915] p-5 shadow-2xl text-slate-100">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div>
                    <div className="text-[10px] font-black uppercase tracking-widest text-orange-400">
                      Bored Have Fun Arcade
                    </div>
                    <h2 className="text-2xl font-black tracking-tight text-white">
                      Mini Golf Arcade
                    </h2>
                    <p className="text-xs text-slate-400">
                      9 original courses · real 2D ball physics
                    </p>
                  </div>
                  {records.classicBestTotal !== null && (
                    <div className="flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/35 px-2.5 py-1 text-[11px] font-bold text-amber-300 shrink-0">
                      <Trophy className="w-3.5 h-3.5" />
                      {records.classicBestTotal}
                      {records.classicBestDiff !== null &&
                        ` (${formatScoreDiff(records.classicBestDiff)})`}
                    </div>
                  )}
                </div>

                <div className="space-y-2 mb-4">
                  {MODE_CARDS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedMode(m.id)}
                      className={`w-full rounded-xl border p-3 text-left transition cursor-pointer ${
                        selectedMode === m.id
                          ? 'border-orange-400 bg-orange-500/15 text-white'
                          : 'border-slate-700/80 bg-slate-900/65 text-slate-300 hover:border-emerald-600/60'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-sm">{m.label}</span>
                        <span className="rounded bg-black/40 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                          {m.tag}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">{m.desc}</p>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => startMode(selectedMode)}
                  className="w-full rounded-xl bg-gradient-to-r from-emerald-500 to-orange-500 py-3 text-base font-black text-slate-950 shadow-lg hover:brightness-110 active:scale-[0.98] transition cursor-pointer"
                >
                  Tee Off
                </button>

                {selectedMode === 'practice' && (
                  <div className="mt-3 flex flex-wrap justify-center gap-1">
                    {COURSES.map((c, idx) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => startMode('practice', idx)}
                        className="rounded-lg bg-slate-800/90 border border-slate-700 px-2 py-1 text-[10px] font-bold text-slate-200 hover:border-emerald-400 hover:text-emerald-300 cursor-pointer"
                      >
                        H{c.id}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Pause Overlay */}
          {paused && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
              <div className="w-full max-w-xs rounded-2xl border border-emerald-800/70 bg-[#0d1915] p-5 text-center shadow-2xl">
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
                    onClick={restartHole}
                    className="w-full rounded-xl bg-slate-800 py-2.5 text-sm font-bold text-white hover:bg-slate-700 cursor-pointer"
                  >
                    Restart Hole
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPaused(false);
                      pausedRef.current = false;
                      const s = createMiniGolfState(COURSES[0], selectedMode, 0, []);
                      s.phase = 'menu';
                      stateRef.current = s;
                      lastPhaseRef.current = 'menu';
                      syncHud();
                    }}
                    className="w-full rounded-xl border border-slate-700 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800 cursor-pointer"
                  >
                    Main Menu
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Hole Complete Scorecard Overlay */}
          {hud.phase === 'hole_complete' && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#050d0a]/82 backdrop-blur-xs p-4">
              <div className="w-full max-w-sm rounded-2xl border border-emerald-700/70 bg-[#0d1915] p-5 text-center shadow-2xl">
                <div className="text-[11px] font-black uppercase tracking-widest text-slate-400">
                  Hole {currentCourse.id} · {currentCourse.name}
                </div>
                <div
                  className={`mt-1 text-3xl font-black tracking-tight ${scoreColorClass(
                    lastDiff,
                    hud.strokes,
                  )}`}
                >
                  {hud.lastScoreLabel ?? getGolfScoreLabel(hud.strokes, hud.par)}
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded-xl bg-black/40 border border-slate-800 p-2">
                    <div className="text-[10px] text-slate-400">Par</div>
                    <div className="font-black text-emerald-300 text-base">{hud.par}</div>
                  </div>
                  <div className="rounded-xl bg-black/40 border border-slate-800 p-2">
                    <div className="text-[10px] text-slate-400">Strokes</div>
                    <div className="font-black text-amber-300 text-base">{hud.strokes}</div>
                  </div>
                  <div className="rounded-xl bg-black/40 border border-slate-800 p-2">
                    <div className="text-[10px] text-slate-400">Best</div>
                    <div className="font-black text-white text-base">
                      {records.holeBests[currentCourse.id] ?? hud.strokes}
                    </div>
                  </div>
                </div>

                {hud.mode === 'classic' && (
                  <div className="mt-3 text-xs text-slate-300">
                    Course Total:{' '}
                    <strong className="text-white">{courseTotalStrokes}</strong> (
                    <span className={scoreColorClass(courseTotalDiff, 99)}>
                      {formatScoreDiff(courseTotalDiff)}
                    </span>
                    )
                  </div>
                )}

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={restartHole}
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-slate-800 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Replay
                  </button>
                  <button
                    type="button"
                    onClick={advanceHole}
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-emerald-500 to-orange-500 py-2.5 text-xs font-black text-slate-950 hover:brightness-110 cursor-pointer"
                  >
                    {hud.mode === 'quick' ? (
                      <>
                        <Shuffle className="w-3.5 h-3.5" /> Next Random
                      </>
                    ) : hud.courseIndex + 1 < COURSES.length ? (
                      <>
                        Next Hole <ChevronRight className="w-4 h-4" />
                      </>
                    ) : (
                      'View Results'
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Final 9-Hole Course Results Overlay */}
          {hud.phase === 'course_complete' && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#050d0a]/90 backdrop-blur-xs p-3 sm:p-4">
              <div className="w-full max-w-md rounded-2xl border border-emerald-700/70 bg-[#0d1915] p-5 shadow-2xl">
                <div className="text-center mb-3">
                  <div className="text-[11px] font-black uppercase tracking-widest text-orange-400">
                    Classic Course Complete
                  </div>
                  <h3 className="text-2xl font-black text-white">Final Scorecard</h3>
                  {isNewClassicBest && (
                    <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-400/50 px-2.5 py-0.5 text-[11px] font-black text-amber-300">
                      <Trophy className="w-3 h-3" /> NEW PERSONAL BEST!
                    </div>
                  )}
                </div>

                <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-800 bg-black/35 mb-3">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-900/90 text-[10px] uppercase text-slate-400 sticky top-0">
                      <tr>
                        <th className="py-1.5 px-2 text-left">Hole</th>
                        <th className="py-1.5 px-2 text-center">Par</th>
                        <th className="py-1.5 px-2 text-center">Score</th>
                        <th className="py-1.5 px-2 text-right">Result</th>
                      </tr>
                    </thead>
                    <tbody>
                      {hud.scorecard.map((row) => (
                        <tr key={row.holeId} className="border-t border-slate-800/70">
                          <td className="py-1.5 px-2 font-semibold text-slate-200">
                            {row.holeId}. {row.name}
                          </td>
                          <td className="py-1.5 px-2 text-center text-slate-400">
                            {row.par}
                          </td>
                          <td className="py-1.5 px-2 text-center font-black text-white">
                            {row.strokes}
                          </td>
                          <td
                            className={`py-1.5 px-2 text-right font-bold ${scoreColorClass(
                              row.diff,
                              row.strokes,
                            )}`}
                          >
                            {row.label}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-black/45 border border-emerald-800/50 px-3 py-2 mb-4 text-sm">
                  <span className="font-bold text-slate-300">
                    Total Par {courseTotalPar}
                  </span>
                  <span className="font-black text-white">
                    {courseTotalStrokes}{' '}
                    <span className={scoreColorClass(courseTotalDiff, 99)}>
                      ({formatScoreDiff(courseTotalDiff)})
                    </span>
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const s = createMiniGolfState(COURSES[0], 'classic', 0, []);
                      s.phase = 'menu';
                      stateRef.current = s;
                      lastPhaseRef.current = 'menu';
                      syncHud();
                    }}
                    className="rounded-xl bg-slate-800 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
                  >
                    Menu
                  </button>
                  <button
                    type="button"
                    onClick={() => startMode('classic')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-orange-500 py-2.5 text-xs font-black text-slate-950 hover:brightness-110 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Play Again
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Live Scorecard Modal */}
          {showScorecard && hud.phase !== 'menu' && hud.phase !== 'course_complete' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/78 backdrop-blur-xs p-4">
              <div className="w-full max-w-sm rounded-2xl border border-emerald-800/70 bg-[#0d1915] p-4 shadow-2xl">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-base font-black text-white">Scorecard</h3>
                  <button
                    type="button"
                    onClick={() => setShowScorecard(false)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="max-h-60 overflow-y-auto rounded-xl border border-slate-800 bg-black/35">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-900 text-[10px] uppercase text-slate-400">
                      <tr>
                        <th className="py-1.5 px-2 text-left">Hole</th>
                        <th className="py-1.5 px-2 text-center">Par</th>
                        <th className="py-1.5 px-2 text-center">Score</th>
                        <th className="py-1.5 px-2 text-right">Best</th>
                      </tr>
                    </thead>
                    <tbody>
                      {COURSES.map((c) => {
                        const e = hud.scorecard.find((r) => r.holeId === c.id);
                        const isCurrent = c.id === currentCourse.id;
                        return (
                          <tr
                            key={c.id}
                            className={`border-t border-slate-800/70 ${
                              isCurrent ? 'bg-emerald-950/50' : ''
                            }`}
                          >
                            <td className="py-1.5 px-2 font-semibold text-slate-200">
                              {c.id}. {c.name}
                            </td>
                            <td className="py-1.5 px-2 text-center text-slate-400">
                              {c.par}
                            </td>
                            <td className="py-1.5 px-2 text-center font-black text-white">
                              {e ? e.strokes : isCurrent && hud.strokes > 0 ? `${hud.strokes}*` : '—'}
                            </td>
                            <td className="py-1.5 px-2 text-right text-amber-300 font-bold">
                              {records.holeBests[c.id] ?? '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </GameLayout>
  );
}

export default MiniGolfArcade;
