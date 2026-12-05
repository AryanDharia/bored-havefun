import React, { useEffect, useRef, useState, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  Heart,
  Swords,
  Trophy,
  RotateCcw,
  Eye,
  EyeOff,
  Skull,
} from 'lucide-react';
import { GameLayout } from '../../components/GameLayout';
import { GAMES } from '../../lib/gamesRegistry';
import { sounds } from '../../lib/audio';
import { saveHighScore } from '../../lib/storage';
import { archeryAudio } from './audio';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  GROUND_Y,
  checkArrowHitArcher,
  clamp,
  createCombatArrow,
  createPlayerArcher,
  getBowPosition,
  getCombatStats,
  saveCombatStats,
  spawnWaveEnemies,
  stepCombatArrow,
  stepEnemyAi,
} from './combatEngine';
import { renderArchersCombatScene } from './renderer';
import type {
  ArcherEntity,
  CombatArrow,
  CombatDifficulty,
  CombatParticle,
  CombatPopup,
  CombatStats,
} from './types';

export const ArcheryRange: React.FC = () => {
  const gameInfo = GAMES.find((g) => g.id === 'archery-range')!;

  const [difficulty, setDifficulty] = useState<CombatDifficulty>('normal');
  const [showGuide, setShowGuide] = useState<boolean>(true);
  const [wave, setWave] = useState<number>(1);
  const [score, setScore] = useState<number>(0);
  const [defeated, setDefeated] = useState<number>(0);
  const [playerHp, setPlayerHp] = useState<number>(100);
  const [isDefeated, setIsDefeated] = useState<boolean>(false);
  const [isNewBest, setIsNewBest] = useState<boolean>(false);
  const [stats, setStats] = useState<CombatStats>(() => getCombatStats());
  const [hudPower, setHudPower] = useState<number>(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playerRef = useRef<ArcherEntity>(createPlayerArcher());
  const enemiesRef = useRef<ArcherEntity[]>(spawnWaveEnemies(1, 'normal', 1));
  const arrowsRef = useRef<CombatArrow[]>([]);
  const particlesRef = useRef<CombatParticle[]>([]);
  const popupsRef = useRef<CombatPopup[]>([]);
  const nextIdRef = useRef<number>(100);
  const powerDirRef = useRef<number>(1);
  const timeRef = useRef<number>(0);

  const diffRef = useRef(difficulty);
  const showGuideRef = useRef(showGuide);
  const waveRef = useRef(wave);
  const scoreRef = useRef(score);
  const defeatedRef = useRef(defeated);
  const isDefeatedRef = useRef(isDefeated);

  diffRef.current = difficulty;
  showGuideRef.current = showGuide;
  waveRef.current = wave;
  scoreRef.current = score;
  defeatedRef.current = defeated;
  isDefeatedRef.current = isDefeated;

  const startNewRun = useCallback((diff: CombatDifficulty = diffRef.current) => {
    playerRef.current = createPlayerArcher();
    enemiesRef.current = spawnWaveEnemies(1, diff, 1);
    arrowsRef.current = [];
    particlesRef.current = [];
    popupsRef.current = [];
    nextIdRef.current = 100;
    setWave(1);
    setScore(0);
    setDefeated(0);
    setPlayerHp(100);
    setIsDefeated(false);
    setIsNewBest(false);
    setHudPower(0);
  }, []);

  const spawnBurst = (x: number, y: number, color: string, count: number) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 150;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.35 + Math.random() * 0.3,
        maxLife: 0.65,
        color,
        size: 2.2 + Math.random() * 2,
      });
    }
    if (particlesRef.current.length > 90) {
      particlesRef.current = particlesRef.current.slice(-90);
    }
  };

  // Main 60fps Combat Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.035, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      timeRef.current += dt;

      let player = playerRef.current;

      if (!isDefeatedRef.current && player.hp > 0) {
        // Player bow charge oscillation while holding
        if (player.isDrawing) {
          let nextP = player.drawPower + powerDirRef.current * dt * 0.95;
          if (nextP >= 1.0) {
            nextP = 1.0;
            powerDirRef.current = -1;
          } else if (nextP <= 0.25) {
            nextP = 0.25;
            powerDirRef.current = 1;
          }
          player = { ...player, drawPower: nextP };
          setHudPower(Math.round(nextP * 100));
        }

        if (player.hitFlash > 0) {
          player = { ...player, hitFlash: Math.max(0, player.hitFlash - dt) };
        }

        // Update AI Enemies independently
        const nextEnemies: ArcherEntity[] = [];
        for (const enemy of enemiesRef.current) {
          if (enemy.hp <= 0) continue;
          const aiRes = stepEnemyAi(
            enemy,
            player,
            diffRef.current,
            dt,
            nextIdRef.current++
          );
          nextEnemies.push(aiRes.enemy);
          if (aiRes.firedArrow) {
            arrowsRef.current.push(aiRes.firedArrow);
            archeryAudio.playRelease(0.6);
          }
        }

        // Step Arrows & Resolve Collisions (bounded <= 32 arrows)
        const survivingArrows: CombatArrow[] = [];
        let defeatedThisFrame = 0;
        let scoreGain = 0;

        for (const arrow of arrowsRef.current) {
          const stepped = stepCombatArrow(arrow, dt);
          if (
            stepped.y >= GROUND_Y ||
            stepped.x < -40 ||
            stepped.x > ARENA_WIDTH + 40
          ) {
            continue;
          }

          let consumed = false;

          if (stepped.owner === 'player') {
            for (let i = 0; i < nextEnemies.length; i++) {
              const e = nextEnemies[i];
              const hit = checkArrowHitArcher(stepped, e);
              if (hit) {
                consumed = true;
                const nextHp = Math.max(0, e.hp - hit.damage);
                nextEnemies[i] = { ...e, hp: nextHp, hitFlash: 0.14 };
                archeryAudio.playHit(hit.damage, hit.headshot);
                spawnBurst(stepped.x, stepped.y, hit.headshot ? '#fde047' : '#fb923c', hit.headshot ? 16 : 9);
                popupsRef.current.push({
                  x: e.x,
                  y: e.y - 76,
                  text: hit.headshot ? `HEADSHOT -${hit.damage}!` : `-${hit.damage}`,
                  color: hit.headshot ? '#fde047' : '#ffffff',
                  alpha: 1,
                  vy: -38,
                });
                if (nextHp <= 0) {
                  defeatedThisFrame++;
                  scoreGain += (hit.headshot ? 150 : 100) + waveRef.current * 15;
                  spawnBurst(e.x, e.y - 34, e.color, 20);
                }
                break;
              }
            }
          } else {
            const hitPlayer = checkArrowHitArcher(stepped, player);
            if (hitPlayer) {
              consumed = true;
              const nextHp = Math.max(0, player.hp - hitPlayer.damage);
              player = { ...player, hp: nextHp, hitFlash: 0.18 };
              setPlayerHp(nextHp);
              sounds.playHit();
              spawnBurst(stepped.x, stepped.y, '#f43f5e', 12);
              popupsRef.current.push({
                x: player.x,
                y: player.y - 76,
                text: `-${hitPlayer.damage}`,
                color: '#fca5a5',
                alpha: 1,
                vy: -34,
              });

              if (nextHp <= 0) {
                setIsDefeated(true);
                const finalScore = scoreRef.current + scoreGain;
                const finalDefeated = defeatedRef.current + defeatedThisFrame;
                saveHighScore('archery-range', finalScore);
                const saved = saveCombatStats(finalScore, waveRef.current, finalDefeated);
                setStats(saved.stats);
                setIsNewBest(saved.isNewBest);
              }
            }
          }

          if (!consumed) {
            survivingArrows.push(stepped);
          }
        }

        if (scoreGain > 0) setScore((s) => s + scoreGain);
        if (defeatedThisFrame > 0) setDefeated((d) => d + defeatedThisFrame);

        arrowsRef.current = survivingArrows.slice(-30);
        const aliveEnemies = nextEnemies.filter((e) => e.hp > 0);
        enemiesRef.current = aliveEnemies;

        // Wave Progression when all enemies in current wave are defeated
        if (aliveEnemies.length === 0 && player.hp > 0) {
          const nextWave = waveRef.current + 1;
          setWave(nextWave);
          const healedHp = Math.min(player.maxHp, player.hp + 20);
          player = { ...player, hp: healedHp };
          setPlayerHp(healedHp);
          sounds.playScore();
          confetti({ particleCount: 40, spread: 55, origin: { y: 0.65 } });
          popupsRef.current.push({
            x: ARENA_WIDTH / 2,
            y: 160,
            text: `WAVE ${nextWave}! +20 HP`,
            color: '#34d399',
            alpha: 1.3,
            vy: -20,
          });
          enemiesRef.current = spawnWaveEnemies(
            nextWave,
            diffRef.current,
            nextIdRef.current
          );
          nextIdRef.current += 10;
        }

        playerRef.current = player;
      }

      // Step particles & popups
      particlesRef.current = particlesRef.current
        .map((p) => ({
          ...p,
          x: p.x + p.vx * dt,
          y: p.y + p.vy * dt,
          vy: p.vy + 240 * dt,
          life: p.life - dt,
        }))
        .filter((p) => p.life > 0);

      popupsRef.current = popupsRef.current
        .map((pop) => ({
          ...pop,
          y: pop.y + pop.vy * dt,
          alpha: pop.alpha - dt * 0.85,
        }))
        .filter((pop) => pop.alpha > 0)
        .slice(-16);

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderArchersCombatScene({
            ctx,
            timeSec: timeRef.current,
            player: playerRef.current,
            enemies: enemiesRef.current,
            arrows: arrowsRef.current,
            particles: particlesRef.current,
            popups: popupsRef.current,
            showGuide: showGuideRef.current,
          });
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const getArenaPoint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 400, y: 300 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * ARENA_WIDTH,
      y: ((clientY - rect.top) / rect.height) * ARENA_HEIGHT,
    };
  };

  const updatePlayerAim = (ptX: number, ptY: number) => {
    const bow = getBowPosition(playerRef.current);
    const dx = Math.max(20, ptX - bow.x);
    const dy = ptY - bow.y;
    const angle = clamp(Math.atan2(dy, dx), -Math.PI * 0.45, Math.PI * 0.18);
    playerRef.current = { ...playerRef.current, aimAngle: angle };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isDefeatedRef.current) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getArenaPoint(e.clientX, e.clientY);
    updatePlayerAim(pt.x, pt.y);
    powerDirRef.current = 1;
    playerRef.current = { ...playerRef.current, isDrawing: true, drawPower: 0.28 };
    setHudPower(28);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isDefeatedRef.current) return;
    const pt = getArenaPoint(e.clientX, e.clientY);
    updatePlayerAim(pt.x, pt.y);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const p = playerRef.current;
    if (!p.isDrawing || isDefeatedRef.current) return;

    const arrow = createCombatArrow(nextIdRef.current++, p, p.aimAngle, p.drawPower, 28);
    arrowsRef.current.push(arrow);
    archeryAudio.playRelease(p.drawPower);
    playerRef.current = { ...p, isDrawing: false, drawPower: 0 };
    setHudPower(0);
  };

  return (
    <GameLayout
      game={gameInfo}
      score={score}
      streak={wave}
      onRestart={() => {
        sounds.playClick();
        startNewRun(difficulty);
      }}
    >
      <div className="w-full max-w-4xl mx-auto flex flex-col gap-3 select-none">
        {/* Top Difficulty & Guide Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/[0.03] border border-white/10 p-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-400 font-medium px-1.5">AI Difficulty:</span>
            {(['easy', 'normal', 'hard'] as CombatDifficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setDifficulty(d);
                  startNewRun(d);
                }}
                className={`px-3 py-1 rounded-xl text-xs font-bold capitalize cursor-pointer ${
                  difficulty === d
                    ? 'bg-orange-500 text-slate-950'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setShowGuide((g) => !g);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border cursor-pointer ${
              showGuide
                ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                : 'bg-white/5 border-white/10 text-slate-400'
            }`}
          >
            {showGuide ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            Aim Guide
          </button>
        </div>

        {/* Combat HUD Strip */}
        <div className="grid grid-cols-4 gap-2">
          <div className="rounded-2xl bg-white/[0.04] border border-white/10 px-3 py-2 flex items-center justify-between">
            <span className="text-[11px] text-slate-400 flex items-center gap-1">
              <Heart className="w-3.5 h-3.5 text-emerald-400" /> HP
            </span>
            <span className="text-xs sm:text-sm font-black text-emerald-300">{playerHp}</span>
          </div>
          <div className="rounded-2xl bg-white/[0.04] border border-white/10 px-3 py-2 flex items-center justify-between">
            <span className="text-[11px] text-slate-400 flex items-center gap-1">
              <Swords className="w-3.5 h-3.5 text-orange-400" /> Wave
            </span>
            <span className="text-xs sm:text-sm font-black text-orange-300">{wave}</span>
          </div>
          <div className="rounded-2xl bg-white/[0.04] border border-white/10 px-3 py-2 flex items-center justify-between">
            <span className="text-[11px] text-slate-400">Score</span>
            <span className="text-xs sm:text-sm font-black text-white">{score}</span>
          </div>
          <div className="rounded-2xl bg-white/[0.04] border border-white/10 px-3 py-2 flex items-center justify-between">
            <span className="text-[11px] text-slate-400 flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5 text-amber-400" /> Best
            </span>
            <span className="text-xs sm:text-sm font-bold text-amber-300">
              {Math.max(score, stats.bestScore)}
            </span>
          </div>
        </div>

        {/* Combat Canvas */}
        <div className="relative w-full rounded-2xl overflow-hidden border-2 border-white/15 bg-[#090d1a] shadow-2xl">
          <canvas
            ref={canvasRef}
            width={ARENA_WIDTH}
            height={ARENA_HEIGHT}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="w-full h-auto block touch-none cursor-crosshair"
          />

          {hudPower > 0 && !isDefeated && (
            <div className="absolute top-3 left-3 px-2.5 py-1 rounded-xl bg-black/70 border border-amber-400/40 text-xs font-mono font-bold text-amber-300 pointer-events-none">
              Draw Power: {hudPower}%
            </div>
          )}

          {isDefeated && (
            <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="w-full max-w-sm rounded-3xl bg-[#111626] border border-white/15 p-5 shadow-2xl flex flex-col gap-3 text-center">
                <div className="flex items-center justify-center gap-2 text-rose-400 font-black text-lg">
                  <Skull className="w-6 h-6" />
                  <span>Defeated on Wave {wave}</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                    <div className="text-slate-400">Score</div>
                    <div className="text-base font-black text-white">{score}</div>
                  </div>
                  <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                    <div className="text-slate-400">Wave</div>
                    <div className="text-base font-black text-orange-300">{wave}</div>
                  </div>
                  <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                    <div className="text-slate-400">Defeated</div>
                    <div className="text-base font-black text-emerald-300">{defeated}</div>
                  </div>
                </div>
                {isNewBest && (
                  <div className="text-xs font-bold text-amber-300">New Personal Best Score!</div>
                )}
                <button
                  type="button"
                  onClick={() => startNewRun(difficulty)}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-black text-xs cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Fight Again
                </button>
              </div>
            </div>
          )}
        </div>

        <p className="text-[11px] sm:text-xs text-slate-400 text-center">
          Aim anywhere on the battlefield and hold to draw your bow, then release to fire! Headshots deal 1.8× critical damage.
        </p>
      </div>
    </GameLayout>
  );
};
