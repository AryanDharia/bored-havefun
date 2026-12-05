import React, { useEffect, useRef, useState, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  Target,
  Wind,
  Trophy,
  Flame,
  Eye,
  EyeOff,
  RotateCcw,
  Award,
  Users,
  Lock,
  CheckCircle2,
  ChevronRight,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import { GameLayout } from '../../components/GameLayout';
import { GAMES } from '../../lib/gamesRegistry';
import { sounds } from '../../lib/audio';
import {
  BOW_X,
  BOW_Y,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  GROUND_Y,
  MAX_AIM_ANGLE,
  MIN_AIM_ANGLE,
  checkArrowTargetHit,
  clamp,
  computeAimFromPointer,
  createTarget,
  launchArrow,
  stepArrowPhysics,
  updateTargetPosition,
} from './physics';
import {
  ARCHERY_CHALLENGES,
  getArcheryStats,
  sampleWind,
  saveArcheryRoundResult,
} from './levels';
import { renderArcheryScene } from './renderer';
import { archeryAudio } from './audio';
import type {
  ArcheryMode,
  ArcheryStats,
  ArrowState,
  FloatingPopup,
  HitParticle,
  HitResult,
  ShotRecord,
  StuckArrow,
  TargetConfig,
} from './types';

function getInitialTargetForMode(mode: ArcheryMode, challengeIdx: number): TargetConfig {
  if (mode === 'classic') return createTarget(730, 315, 50);
  if (mode === 'distance') return createTarget(580, 320, 48);
  if (mode === 'moving') return createTarget(740, 285, 46, 72, 1.7);
  if (mode === 'pass_and_play') return createTarget(730, 310, 48, 25, 1.1);
  const ch = ARCHERY_CHALLENGES[challengeIdx] || ARCHERY_CHALLENGES[0];
  return createTarget(
    ch.distanceX,
    ch.targetY,
    ch.targetRadius,
    ch.moveAmpY,
    ch.moveSpeedY,
    ch.moveAmpX,
    ch.moveSpeedX
  );
}

function getInitialWindForMode(mode: ArcheryMode, challengeIdx: number): number {
  if (mode === 'classic') return sampleWind(-15, 15);
  if (mode === 'distance') return sampleWind(-25, 25);
  if (mode === 'moving') return sampleWind(-30, 30);
  if (mode === 'pass_and_play') return sampleWind(-35, 35);
  const ch = ARCHERY_CHALLENGES[challengeIdx] || ARCHERY_CHALLENGES[0];
  return sampleWind(ch.windMin, ch.windMax);
}

export const ArcheryRange: React.FC = () => {
  const game = GAMES.find((g) => g.id === 'archery-range')!;

  const [mode, setMode] = useState<ArcheryMode>('classic');
  const [challengeId, setChallengeId] = useState<number>(1);
  const [showChallengePicker, setShowChallengePicker] = useState<boolean>(false);
  const [showGuide, setShowGuide] = useState<boolean>(true);
  const [stats, setStats] = useState<ArcheryStats>(() => getArcheryStats());

  // Round HUD State
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [activePlayer, setActivePlayer] = useState<0 | 1>(0);
  const [shots, setShots] = useState<ShotRecord[]>([]);
  const [arrowsLeft, setArrowsLeft] = useState<number>(10);
  const [bullseyeStreak, setBullseyeStreak] = useState<number>(0);
  const [maxStreakInRound, setMaxStreakInRound] = useState<number>(0);
  const [windAccel, setWindAccel] = useState<number>(() => getInitialWindForMode('classic', 0));
  const [roundFinished, setRoundFinished] = useState<boolean>(false);
  const [isNewBest, setIsNewBest] = useState<boolean>(false);
  const [challengePassed, setChallengePassed] = useState<boolean>(false);
  const [hudPower, setHudPower] = useState<number>(0);

  // Mutable simulation refs for 60fps requestAnimationFrame loop
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const aimAngleRef = useRef<number>(-0.26);
  const powerRef = useRef<number>(0.25);
  const powerDirRef = useRef<number>(1);
  const isChargingRef = useRef<boolean>(false);
  const arrowRef = useRef<ArrowState | null>(null);
  const targetRef = useRef<TargetConfig>(getInitialTargetForMode('classic', 0));
  const stuckArrowsRef = useRef<StuckArrow[]>([]);
  const popupsRef = useRef<FloatingPopup[]>([]);
  const particlesRef = useRef<HitParticle[]>([]);
  const lastHitRef = useRef<HitResult | null>(null);
  const windRef = useRef<number>(windAccel);
  const showGuideRef = useRef<boolean>(showGuide);
  const timeRef = useRef<number>(0);

  // Keep refs synced with latest state for callbacks inside RAF
  const modeRef = useRef(mode);
  const challengeIdRef = useRef(challengeId);
  const arrowsLeftRef = useRef(arrowsLeft);
  const activePlayerRef = useRef(activePlayer);
  const scoresRef = useRef(scores);
  const shotsRef = useRef(shots);
  const streakRef = useRef(bullseyeStreak);
  const maxStreakRef = useRef(maxStreakInRound);
  const roundFinishedRef = useRef(roundFinished);

  modeRef.current = mode;
  challengeIdRef.current = challengeId;
  arrowsLeftRef.current = arrowsLeft;
  activePlayerRef.current = activePlayer;
  scoresRef.current = scores;
  shotsRef.current = shots;
  streakRef.current = bullseyeStreak;
  maxStreakRef.current = maxStreakInRound;
  roundFinishedRef.current = roundFinished;
  showGuideRef.current = showGuide;
  windRef.current = windAccel;

  const currentChallenge =
    ARCHERY_CHALLENGES.find((c) => c.id === challengeId) || ARCHERY_CHALLENGES[0];

  const startRound = useCallback(
    (nextMode: ArcheryMode = modeRef.current, nextChallengeId: number = challengeIdRef.current) => {
      const chIdx = Math.max(0, nextChallengeId - 1);
      const totalArrows =
        nextMode === 'challenges'
          ? ARCHERY_CHALLENGES[chIdx].arrows
          : nextMode === 'pass_and_play'
          ? 10 // 5 arrows per player alternating
          : 10;

      const initWind = getInitialWindForMode(nextMode, chIdx);
      targetRef.current = getInitialTargetForMode(nextMode, chIdx);
      arrowRef.current = null;
      stuckArrowsRef.current = [];
      popupsRef.current = [];
      particlesRef.current = [];
      lastHitRef.current = null;
      isChargingRef.current = false;
      powerRef.current = 0.25;
      setHudPower(0);

      setMode(nextMode);
      setChallengeId(nextChallengeId);
      setScores([0, 0]);
      setActivePlayer(0);
      setShots([]);
      setArrowsLeft(totalArrows);
      setBullseyeStreak(0);
      setMaxStreakInRound(0);
      setWindAccel(initWind);
      windRef.current = initWind;
      setRoundFinished(false);
      setIsNewBest(false);
      setChallengePassed(false);
    },
    []
  );

  const handleArrowResolved = useCallback((hit: HitResult | null, worldX: number, worldY: number, angle: number) => {
    const curMode = modeRef.current;
    const curPlayer = activePlayerRef.current;
    const points = hit ? hit.points : 0;
    const ringName = hit ? hit.ringName : 'Miss';
    const isBullseye = hit ? hit.isBullseye : false;

    if (hit) {
      archeryAudio.playHit(points, isBullseye);
      lastHitRef.current = hit;
      stuckArrowsRef.current = [
        ...stuckArrowsRef.current.slice(-11),
        {
          offsetX: 0,
          offsetY: hit.offsetY,
          angle,
          points,
          ringName,
          attachedToTarget: true,
          worldX: hit.hitX,
          worldY: hit.hitY,
        },
      ];

      popupsRef.current.push({
        x: hit.hitX - 18,
        y: hit.hitY - 24,
        text: isBullseye ? `+100 BULLSEYE!` : `+${points}`,
        color: isBullseye ? '#fde047' : '#ffffff',
        alpha: 1.0,
        vy: -42,
      });

      const burstCount = isBullseye ? 24 : 10;
      for (let i = 0; i < burstCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * (isBullseye ? 160 : 90);
        particlesRef.current.push({
          x: hit.hitX,
          y: hit.hitY,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
          color: isBullseye ? (i % 2 === 0 ? '#fde047' : '#f97316') : '#f8fafc',
          size: isBullseye ? 3.5 : 2.2,
        });
      }
    } else {
      archeryAudio.playMiss();
      stuckArrowsRef.current = [
        ...stuckArrowsRef.current.slice(-11),
        {
          offsetX: 0,
          offsetY: 0,
          angle,
          points: 0,
          ringName: 'Miss',
          attachedToTarget: false,
          worldX: clamp(worldX, 40, CANVAS_WIDTH - 20),
          worldY: Math.min(worldY, GROUND_Y + 2),
        },
      ];
      popupsRef.current.push({
        x: clamp(worldX, 80, CANVAS_WIDTH - 60),
        y: Math.min(worldY - 20, GROUND_Y - 20),
        text: 'MISS',
        color: '#fca5a5',
        alpha: 1.0,
        vy: -30,
      });
    }

    const nextScores: [number, number] = [...scoresRef.current] as [number, number];
    nextScores[curPlayer] += points;
    setScores(nextScores);

    const newShot: ShotRecord = {
      arrowNumber: shotsRef.current.length + 1,
      playerIndex: curPlayer,
      points,
      ringName,
      isBullseye,
    };
    const nextShots = [...shotsRef.current, newShot];
    setShots(nextShots);

    const nextStreak = isBullseye ? streakRef.current + 1 : 0;
    const nextMaxStreak = Math.max(maxStreakRef.current, nextStreak);
    setBullseyeStreak(nextStreak);
    setMaxStreakInRound(nextMaxStreak);

    const remaining = arrowsLeftRef.current - 1;
    setArrowsLeft(remaining);

    if (remaining <= 0) {
      setRoundFinished(true);
      const totalShots = nextShots.length;
      const hitsCount = nextShots.filter((s) => s.points > 0).length;
      const accuracy = totalShots > 0 ? Math.round((hitsCount / totalShots) * 100) : 0;

      if (curMode !== 'pass_and_play') {
        const ch = ARCHERY_CHALLENGES[challengeIdRef.current - 1];
        const bullseyesCount = nextShots.filter((s) => s.isBullseye).length;
        const passed =
          curMode === 'challenges' &&
          nextScores[0] >= ch.targetScore &&
          bullseyesCount >= (ch.minBullseyes || 0);

        if (passed) {
          setChallengePassed(true);
          confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
        } else if (curMode !== 'challenges' && nextScores[0] >= 400) {
          confetti({ particleCount: 55, spread: 60, origin: { y: 0.6 } });
        }

        const saved = saveArcheryRoundResult({
          mode: curMode,
          score: nextScores[0],
          accuracy,
          maxBullseyeStreak: nextMaxStreak,
          arrowsShot: totalShots,
          hits: hitsCount,
          challengeId: curMode === 'challenges' ? challengeIdRef.current : undefined,
          challengePassed: passed,
        });
        setStats(saved.stats);
        setIsNewBest(saved.isNewBest);
      } else {
        confetti({ particleCount: 65, spread: 65, origin: { y: 0.6 } });
      }
      return;
    }

    // Advance dynamic range conditions for next arrow
    if (curMode === 'pass_and_play') {
      setActivePlayer((p) => (p === 0 ? 1 : 0));
      const w = sampleWind(-45, 45);
      setWindAccel(w);
    } else if (curMode === 'distance') {
      const shotIndex = 10 - remaining; // 1..9
      const nextX = Math.min(890, 580 + shotIndex * 34);
      const nextY = 230 + ((shotIndex * 43) % 130);
      const nextR = Math.max(34, 48 - Math.floor(shotIndex / 2) * 2);
      targetRef.current = createTarget(nextX, nextY, nextR);
      const windSpread = 25 + shotIndex * 9;
      setWindAccel(sampleWind(-windSpread, windSpread));
    } else if (curMode === 'moving') {
      const shotIndex = 10 - remaining;
      const w = sampleWind(-55, 55);
      setWindAccel(w);
      targetRef.current = createTarget(
        730 + (shotIndex % 3) * 35,
        280,
        Math.max(36, 46 - Math.floor(shotIndex / 3) * 2),
        65 + shotIndex * 3,
        1.6 + shotIndex * 0.14,
        shotIndex >= 5 ? 30 : 0,
        shotIndex >= 5 ? 1.4 : 0
      );
    } else if (curMode === 'challenges') {
      const ch = ARCHERY_CHALLENGES[challengeIdRef.current - 1];
      setWindAccel(sampleWind(ch.windMin, ch.windMax));
    } else {
      // Classic gentle wind variation
      setWindAccel(sampleWind(-20, 20));
    }
  }, []);

  // Main 60fps Animation Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.035, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      timeRef.current += dt;

      // Update moving target
      targetRef.current = updateTargetPosition(targetRef.current, timeRef.current);

      // Update power charge if holding
      if (isChargingRef.current && !arrowRef.current?.active && !roundFinishedRef.current) {
        let nextP = powerRef.current + powerDirRef.current * dt * 0.82;
        if (nextP >= 1.0) {
          nextP = 1.0;
          powerDirRef.current = -1;
        } else if (nextP <= 0.25) {
          nextP = 0.25;
          powerDirRef.current = 1;
        }
        powerRef.current = nextP;
        setHudPower(Math.round(nextP * 100));
      }

      // Step active arrow
      if (arrowRef.current?.active) {
        const nextArrow = stepArrowPhysics(arrowRef.current, windRef.current, dt);
        const hit = checkArrowTargetHit(nextArrow, targetRef.current);
        if (hit) {
          arrowRef.current = null;
          handleArrowResolved(hit, hit.hitX, hit.hitY, nextArrow.angle);
        } else if (
          nextArrow.y >= GROUND_Y ||
          nextArrow.x > CANVAS_WIDTH + 30 ||
          nextArrow.x < -30
        ) {
          arrowRef.current = null;
          handleArrowResolved(null, nextArrow.x, nextArrow.y, nextArrow.angle);
        } else {
          arrowRef.current = nextArrow;
        }
      }

      // Step popups
      popupsRef.current = popupsRef.current
        .map((p) => ({
          ...p,
          y: p.y + p.vy * dt,
          alpha: p.alpha - dt * 0.85,
        }))
        .filter((p) => p.alpha > 0);

      // Step particles
      particlesRef.current = particlesRef.current
        .map((pt) => ({
          ...pt,
          x: pt.x + pt.vx * dt,
          y: pt.y + pt.vy * dt,
          vy: pt.vy + 220 * dt,
          life: pt.life - dt,
        }))
        .filter((pt) => pt.life > 0);

      // Render Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderArcheryScene({
            ctx,
            timeSec: timeRef.current,
            aimAngle: aimAngleRef.current,
            power: powerRef.current,
            isCharging: isChargingRef.current,
            showGuide: showGuideRef.current,
            windAccel: windRef.current,
            target: targetRef.current,
            arrow: arrowRef.current,
            stuckArrows: stuckArrowsRef.current,
            popups: popupsRef.current,
            particles: particlesRef.current,
            lastHit: lastHitRef.current,
          });
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [handleArrowResolved]);

  const getCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: BOW_X + 120, y: BOW_Y };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * CANVAS_WIDTH,
      y: ((clientY - rect.top) / rect.height) * CANVAS_HEIGHT,
    };
  };

  const beginCharge = () => {
    if (arrowRef.current?.active || roundFinishedRef.current || arrowsLeftRef.current <= 0) return;
    isChargingRef.current = true;
    powerRef.current = 0.25;
    powerDirRef.current = 1;
    setHudPower(25);
  };

  const releaseShot = () => {
    if (!isChargingRef.current) return;
    isChargingRef.current = false;
    if (arrowRef.current?.active || roundFinishedRef.current || arrowsLeftRef.current <= 0) return;

    const launched = launchArrow(aimAngleRef.current, powerRef.current, BOW_X, BOW_Y);
    arrowRef.current = launched;
    archeryAudio.playRelease(powerRef.current);
    setHudPower(0);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasCoords(e.clientX, e.clientY);
    aimAngleRef.current = computeAimFromPointer(pt.x, pt.y);
    beginCharge();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasCoords(e.clientX, e.clientY);
    aimAngleRef.current = computeAimFromPointer(pt.x, pt.y);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    releaseShot();
  };

  const adjustAimAngle = (delta: number) => {
    sounds.playClick();
    aimAngleRef.current = clamp(aimAngleRef.current + delta, MIN_AIM_ANGLE, MAX_AIM_ANGLE);
  };

  const playerShots = shots.filter((s) => s.playerIndex === 0);
  const hitsCount = playerShots.filter((s) => s.points > 0).length;
  const accuracyPct =
    playerShots.length > 0 ? Math.round((hitsCount / playerShots.length) * 100) : 0;

  const windDirLabel =
    Math.abs(windAccel) < 4
      ? 'Calm'
      : windAccel > 0
      ? `Tailwind → ${Math.round(windAccel)}`
      : `Headwind ← ${Math.round(Math.abs(windAccel))}`;

  return (
    <GameLayout
      game={game}
      score={mode !== 'pass_and_play' ? scores[0] : undefined}
      streak={bullseyeStreak}
      onRestart={() => startRound(mode, challengeId)}
    >
      <div className="w-full max-w-4xl mx-auto flex flex-col gap-3 select-none">
        {/* Mode Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/[0.03] border border-white/10 p-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'classic', label: 'Classic' },
                { id: 'distance', label: 'Distance' },
                { id: 'moving', label: 'Moving' },
                { id: 'challenges', label: '22 Challenges' },
                { id: 'pass_and_play', label: 'Pass & Play 2P' },
              ] as { id: ArcheryMode; label: string }[]
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  sounds.playClick();
                  if (m.id === 'challenges') {
                    setShowChallengePicker((v) => (mode === 'challenges' ? !v : true));
                  } else {
                    setShowChallengePicker(false);
                  }
                  startRound(m.id, challengeId);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  mode === m.id
                    ? 'bg-orange-500 text-slate-950 shadow-md shadow-orange-500/20'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setShowGuide((g) => !g);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
              showGuide
                ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                : 'bg-white/5 border-white/10 text-slate-400'
            }`}
          >
            {showGuide ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            Aim Guide
          </button>
        </div>

        {/* Challenge Selector Grid (when in Challenges mode) */}
        {mode === 'challenges' && (
          <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs sm:text-sm font-bold text-white">
                  Challenge {currentChallenge.id}: {currentChallenge.title}
                </div>
                <div className="text-[11px] text-slate-400">
                  {currentChallenge.description} (Target: {currentChallenge.targetScore} pts)
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowChallengePicker((v) => !v)}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer shrink-0"
              >
                {showChallengePicker ? 'Hide Levels' : `Levels (${stats.unlockedChallenge}/22)`}
              </button>
            </div>

            {showChallengePicker && (
              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-11 gap-1.5 pt-1">
                {ARCHERY_CHALLENGES.map((ch) => {
                  const unlocked = ch.id <= stats.unlockedChallenge;
                  const best = stats.challengeBestScores[ch.id];
                  const passed = best !== undefined && best >= ch.targetScore;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        sounds.playClick();
                        setShowChallengePicker(false);
                        startRound('challenges', ch.id);
                      }}
                      className={`py-2 px-1 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-0.5 transition-all ${
                        ch.id === challengeId
                          ? 'bg-orange-500 text-slate-950 border-orange-400 cursor-pointer'
                          : unlocked
                          ? 'bg-white/5 hover:bg-white/10 text-white border-white/15 cursor-pointer'
                          : 'bg-black/30 text-slate-600 border-white/5 cursor-not-allowed'
                      }`}
                    >
                      <span>#{ch.id}</span>
                      {!unlocked ? (
                        <Lock className="w-3 h-3" />
                      ) : passed ? (
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <span className="text-[9px] text-slate-400">{ch.targetScore}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* HUD Metrics Strip */}
        {mode === 'pass_and_play' ? (
          <div className="grid grid-cols-3 gap-2">
            <div
              className={`rounded-2xl px-3 py-2 border ${
                activePlayer === 0
                  ? 'bg-orange-500/15 border-orange-400/50'
                  : 'bg-white/[0.03] border-white/10'
              }`}
            >
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <Users className="w-3 h-3" /> Player 1 {activePlayer === 0 && '(Turn)'}
              </span>
              <span className="text-sm sm:text-base font-black text-white">{scores[0]} pts</span>
            </div>
            <div
              className={`rounded-2xl px-3 py-2 border ${
                activePlayer === 1
                  ? 'bg-sky-500/15 border-sky-400/50'
                  : 'bg-white/[0.03] border-white/10'
              }`}
            >
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <Users className="w-3 h-3" /> Player 2 {activePlayer === 1 && '(Turn)'}
              </span>
              <span className="text-sm sm:text-base font-black text-white">{scores[1]} pts</span>
            </div>
            <div className="rounded-2xl bg-white/[0.03] border border-white/10 px-3 py-2 flex flex-col justify-center">
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <Wind className="w-3 h-3 text-sky-400" /> {windDirLabel}
              </span>
              <span className="text-xs sm:text-sm font-bold text-amber-300">
                Arrows Left: {arrowsLeft}
              </span>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 px-3 py-2 flex items-center justify-between">
              <span className="text-[11px] text-slate-400">Score</span>
              <span className="text-sm font-black text-white">{scores[0]}</span>
            </div>
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 px-3 py-2 flex items-center justify-between">
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <Target className="w-3.5 h-3.5 text-emerald-400" /> Arrows
              </span>
              <span className="text-sm font-bold text-emerald-300">{arrowsLeft}</span>
            </div>
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 px-3 py-2 flex items-center justify-between">
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-amber-400" /> Acc / Streak
              </span>
              <span className="text-xs sm:text-sm font-bold text-amber-300">
                {accuracyPct}% • {bullseyeStreak}
              </span>
            </div>
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 px-3 py-2 flex items-center justify-between">
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <Wind className="w-3.5 h-3.5 text-sky-400" /> Wind
              </span>
              <span className="text-xs font-bold text-sky-200">{windDirLabel}</span>
            </div>
          </div>
        )}

        {/* HTML5 Canvas Range */}
        <div className="relative w-full rounded-2xl overflow-hidden border-2 border-white/15 bg-[#0c1322] shadow-2xl">
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="w-full h-auto block touch-none cursor-crosshair"
          />

          {/* Round Summary Overlay */}
          {roundFinished && (
            <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="w-full max-w-md rounded-3xl bg-[#111626] border border-white/15 p-5 shadow-2xl flex flex-col gap-3 text-center">
                <div className="flex items-center justify-center gap-2 text-amber-300 font-black text-lg">
                  <Award className="w-6 h-6" />
                  <span>
                    {mode === 'pass_and_play'
                      ? scores[0] === scores[1]
                        ? "It's a Tie!"
                        : scores[0] > scores[1]
                        ? 'Player 1 Wins!'
                        : 'Player 2 Wins!'
                      : mode === 'challenges'
                      ? challengePassed
                        ? `Challenge #${challengeId} Cleared!`
                        : `Challenge #${challengeId} Failed`
                      : 'Round Complete!'}
                  </span>
                </div>

                {mode === 'pass_and_play' ? (
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                      <div className="text-slate-400">Player 1</div>
                      <div className="text-lg font-black text-orange-400">{scores[0]}</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                      <div className="text-slate-400">Player 2</div>
                      <div className="text-lg font-black text-sky-400">{scores[1]}</div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                      <div className="text-slate-400">Score</div>
                      <div className="text-base font-black text-white">{scores[0]}</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                      <div className="text-slate-400">Accuracy</div>
                      <div className="text-base font-black text-emerald-400">{accuracyPct}%</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                      <div className="text-slate-400">Bullseyes</div>
                      <div className="text-base font-black text-amber-300">
                        {shots.filter((s) => s.isBullseye).length}
                      </div>
                    </div>
                  </div>
                )}

                {isNewBest && (
                  <div className="inline-flex items-center justify-center gap-1 text-xs font-bold text-emerald-300">
                    <Trophy className="w-3.5 h-3.5" /> New Personal Best Saved!
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => startRound(mode, challengeId)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-black text-xs cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Play Again
                  </button>

                  {mode === 'challenges' &&
                    challengePassed &&
                    challengeId < ARCHERY_CHALLENGES.length && (
                      <button
                        type="button"
                        onClick={() => startRound('challenges', challengeId + 1)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer"
                      >
                        Next Challenge
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Mobile-Friendly Accessible Controls + Shot History */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => adjustAimAngle(-0.05)}
              className="p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white cursor-pointer active:scale-95"
              title="Aim Higher"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => adjustAimAngle(0.05)}
              className="p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white cursor-pointer active:scale-95"
              title="Aim Lower"
            >
              <ChevronDown className="w-4 h-4" />
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                beginCharge();
              }}
              onPointerUp={releaseShot}
              onPointerLeave={releaseShot}
              onPointerCancel={releaseShot}
              disabled={roundFinished || arrowsLeft <= 0}
              className="flex-1 sm:flex-none px-5 py-3 rounded-xl bg-orange-500 hover:bg-orange-400 disabled:opacity-40 text-slate-950 font-black text-xs uppercase tracking-wider cursor-pointer touch-none active:scale-95"
            >
              {hudPower > 0 ? `Charging ${hudPower}% — Release!` : 'Hold to Draw & Release'}
            </button>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/10 text-xs text-slate-400">
            <span>
              Best:{' '}
              <strong className="text-white">
                {mode === 'classic' || mode === 'distance' || mode === 'moving'
                  ? stats.bestScores[mode]
                  : mode === 'challenges'
                  ? stats.challengeBestScores[challengeId] || 0
                  : Math.max(scores[0], scores[1])}
              </strong>
            </span>
            <span>•</span>
            <span>
              Best Streak: <strong className="text-amber-300">{stats.longestBullseyeStreak}</strong>
            </span>
          </div>
        </div>

        {/* Instructions */}
        <p className="text-[11px] sm:text-xs text-slate-400 text-center">
          Aim by moving your mouse or dragging on the range. Hold to draw the bow, then release to shoot! Bullseye = 100 pts.
        </p>
      </div>
    </GameLayout>
  );
};
