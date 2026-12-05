import React, { useEffect, useRef, useState, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  RotateCcw,
  Trophy,
  Users,
  Bot,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Crosshair,
} from 'lucide-react';
import { GameLayout } from '../../components/GameLayout';
import { GAMES } from '../../lib/gamesRegistry';
import { sounds } from '../../lib/audio';
import { getHighScore, saveHighScore } from '../../lib/storage';
import { cellCenter, generateMaze } from './maze';
import {
  FIRE_COOLDOWN,
  MAX_BULLETS_PER_TANK,
  TANK_RADIUS,
  checkBulletTankHit,
  createBulletFromTank,
  stepBullet,
  stepTank,
  type TankInput,
} from './engine';
import { computeTankAiInput } from './ai';
import { renderTankArena } from './renderer';
import type {
  BulletState,
  MazeGrid,
  TankAiDifficulty,
  TankGameMode,
  TankParticle,
  TankState,
} from './types';

const TARGET_ROUND_WINS = 3;

export const TankTrouble: React.FC = () => {
  const gameInfo = GAMES.find((g) => g.id === 'tank-trouble')!;

  const [mode, setMode] = useState<TankGameMode>('vs_ai');
  const [aiDifficulty, setAiDifficulty] = useState<TankAiDifficulty>('normal');
  const [roundScores, setRoundScores] = useState<[number, number]>([0, 0]);
  const [roundNumber, setRoundNumber] = useState<number>(1);
  const [roundWinner, setRoundWinner] = useState<string | null>(null);
  const [matchWinner, setMatchWinner] = useState<string | null>(null);
  const [highScore, setHighScore] = useState<number>(() => getHighScore('tank-trouble'));
  const [hudHp, setHudHp] = useState<[number, number]>([3, 3]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mazeRef = useRef<MazeGrid>(generateMaze());
  const tanksRef = useRef<[TankState, TankState]>([
    {
      id: 0,
      name: 'Player 1',
      x: 38,
      y: 38,
      angle: 0,
      turretAngle: 0,
      radius: TANK_RADIUS,
      hp: 3,
      maxHp: 3,
      color: '#f97316',
      accentColor: '#fdba74',
      isAi: false,
      fireCooldown: 0,
      alive: true,
      hitFlash: 0,
    },
    {
      id: 1,
      name: 'AI Tank',
      x: 780,
      y: 480,
      angle: Math.PI,
      turretAngle: Math.PI,
      radius: TANK_RADIUS,
      hp: 3,
      maxHp: 3,
      color: '#0ea5e9',
      accentColor: '#7dd3fc',
      isAi: true,
      fireCooldown: 0,
      alive: true,
      hitFlash: 0,
    },
  ]);
  const bulletsRef = useRef<BulletState[]>([]);
  const particlesRef = useRef<TankParticle[]>([]);
  const nextBulletIdRef = useRef<number>(1);
  const keysRef = useRef<Set<string>>(new Set());
  const touchInputRef = useRef<TankInput>({ forward: 0, turn: 0, shoot: false });
  const timeRef = useRef<number>(0);

  const modeRef = useRef(mode);
  const aiDiffRef = useRef(aiDifficulty);
  const roundWinnerRef = useRef(roundWinner);
  const matchWinnerRef = useRef(matchWinner);
  const roundScoresRef = useRef(roundScores);

  modeRef.current = mode;
  aiDiffRef.current = aiDifficulty;
  roundWinnerRef.current = roundWinner;
  matchWinnerRef.current = matchWinner;
  roundScoresRef.current = roundScores;

  const initRound = useCallback(
    (nextMode: TankGameMode = modeRef.current, resetMatch = false) => {
      const maze = generateMaze();
      mazeRef.current = maze;

      const p1Spawn = cellCenter(0, Math.floor(maze.rows / 2), maze.cellSize);
      const p2Spawn = cellCenter(maze.cols - 1, Math.floor(maze.rows / 2), maze.cellSize);

      tanksRef.current = [
        {
          id: 0,
          name: 'Player 1',
          x: p1Spawn.x,
          y: p1Spawn.y,
          angle: 0,
          turretAngle: 0,
          radius: TANK_RADIUS,
          hp: 3,
          maxHp: 3,
          color: '#f97316',
          accentColor: '#fdba74',
          isAi: false,
          fireCooldown: 0,
          alive: true,
          hitFlash: 0,
        },
        {
          id: 1,
          name: nextMode === 'vs_ai' ? 'AI Tank' : 'Player 2',
          x: p2Spawn.x,
          y: p2Spawn.y,
          angle: Math.PI,
          turretAngle: Math.PI,
          radius: TANK_RADIUS,
          hp: 3,
          maxHp: 3,
          color: '#0ea5e9',
          accentColor: '#7dd3fc',
          isAi: nextMode === 'vs_ai',
          fireCooldown: 0,
          alive: true,
          hitFlash: 0,
        },
      ];
      bulletsRef.current = [];
      particlesRef.current = [];
      setHudHp([3, 3]);
      setRoundWinner(null);

      if (resetMatch) {
        setRoundScores([0, 0]);
        setRoundNumber(1);
        setMatchWinner(null);
      }
    },
    []
  );

  useEffect(() => {
    initRound('vs_ai', true);
  }, [initRound]);

  // Keyboard Listeners with cleanup
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      keysRef.current.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const spawnExplosion = (x: number, y: number, color: string, count: number) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 50 + Math.random() * 190;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        color: i % 2 === 0 ? color : '#fde047',
        size: 2.5 + Math.random() * 2.5,
      });
    }
    if (particlesRef.current.length > 90) {
      particlesRef.current = particlesRef.current.slice(-90);
    }
  };

  // Main 60fps Game Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.035, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      timeRef.current += dt;

      const maze = mazeRef.current;
      const [t1, t2] = tanksRef.current;

      if (!roundWinnerRef.current && !matchWinnerRef.current) {
        const keys = keysRef.current;
        const touch = touchInputRef.current;

        // Player 1 Input (WASD + Space, or Arrow Keys in vs_ai mode, + Touch controls)
        let p1Fwd = touch.forward;
        let p1Turn = touch.turn;
        let p1Shoot = touch.shoot;

        if (keys.has('KeyW') || (modeRef.current === 'vs_ai' && keys.has('ArrowUp'))) p1Fwd += 1;
        if (keys.has('KeyS') || (modeRef.current === 'vs_ai' && keys.has('ArrowDown'))) p1Fwd -= 1;
        if (keys.has('KeyA') || (modeRef.current === 'vs_ai' && keys.has('ArrowLeft'))) p1Turn -= 1;
        if (keys.has('KeyD') || (modeRef.current === 'vs_ai' && keys.has('ArrowRight'))) p1Turn += 1;
        if (keys.has('Space') || (modeRef.current === 'vs_ai' && keys.has('Enter'))) p1Shoot = true;

        const p1Input: TankInput = {
          forward: Math.max(-1, Math.min(1, p1Fwd)),
          turn: Math.max(-1, Math.min(1, p1Turn)),
          shoot: p1Shoot,
        };

        // Player 2 or AI Input
        let p2Input: TankInput;
        if (modeRef.current === 'vs_ai') {
          p2Input = computeTankAiInput(
            t2,
            t1,
            bulletsRef.current,
            maze,
            aiDiffRef.current,
            timeRef.current
          );
        } else {
          let p2Fwd = 0;
          let p2Turn = 0;
          if (keys.has('ArrowUp')) p2Fwd += 1;
          if (keys.has('ArrowDown')) p2Fwd -= 1;
          if (keys.has('ArrowLeft')) p2Turn -= 1;
          if (keys.has('ArrowRight')) p2Turn += 1;
          p2Input = {
            forward: p2Fwd,
            turn: p2Turn,
            shoot: keys.has('Enter') || keys.has('Slash'),
          };
        }

        let nextT1 = stepTank(t1, p1Input, maze, dt);
        let nextT2 = stepTank(t2, p2Input, maze, dt);

        // Handle Shooting (capped at MAX_BULLETS_PER_TANK)
        if (p1Input.shoot && nextT1.fireCooldown <= 0) {
          const ownCount = bulletsRef.current.filter((b) => b.ownerId === 0).length;
          if (ownCount < MAX_BULLETS_PER_TANK) {
            const b = createBulletFromTank(nextT1, nextBulletIdRef.current++, maze);
            if (b) {
              bulletsRef.current.push(b);
              nextT1 = { ...nextT1, fireCooldown: FIRE_COOLDOWN };
              sounds.playMove();
            }
          }
        }

        if (p2Input.shoot && nextT2.fireCooldown <= 0) {
          const ownCount = bulletsRef.current.filter((b) => b.ownerId === 1).length;
          if (ownCount < MAX_BULLETS_PER_TANK) {
            const b = createBulletFromTank(nextT2, nextBulletIdRef.current++, maze);
            if (b) {
              bulletsRef.current.push(b);
              nextT2 = { ...nextT2, fireCooldown: FIRE_COOLDOWN };
              sounds.playMove();
            }
          }
        }

        // Step Bullets & Check Collisions
        const survivingBullets: BulletState[] = [];
        for (const b of bulletsRef.current) {
          const stepped = stepBullet(b, maze, dt);
          if (!stepped.bullet) continue;
          const nb = stepped.bullet;

          if (stepped.bounced) {
            spawnExplosion(nb.x, nb.y, nb.color, 4);
          }

          if (checkBulletTankHit(nb, nextT1)) {
            nextT1 = { ...nextT1, hp: nextT1.hp - 1, hitFlash: 0.14 };
            sounds.playHit();
            spawnExplosion(nextT1.x, nextT1.y, nextT1.color, nextT1.hp <= 0 ? 28 : 10);
            if (nextT1.hp <= 0) nextT1.alive = false;
            continue;
          }

          if (checkBulletTankHit(nb, nextT2)) {
            nextT2 = { ...nextT2, hp: nextT2.hp - 1, hitFlash: 0.14 };
            sounds.playScore();
            spawnExplosion(nextT2.x, nextT2.y, nextT2.color, nextT2.hp <= 0 ? 28 : 10);
            if (nextT2.hp <= 0) nextT2.alive = false;
            continue;
          }

          survivingBullets.push(nb);
        }

        bulletsRef.current = survivingBullets;
        tanksRef.current = [nextT1, nextT2];

        if (nextT1.hp !== t1.hp || nextT2.hp !== t2.hp) {
          setHudHp([Math.max(0, nextT1.hp), Math.max(0, nextT2.hp)]);
        }

        // Check Round End
        if (!nextT1.alive || !nextT2.alive) {
          const p2Won = !nextT1.alive;
          const winName = p2Won ? nextT2.name : nextT1.name;
          const nextScores: [number, number] = [
            roundScoresRef.current[0] + (p2Won ? 0 : 1),
            roundScoresRef.current[1] + (p2Won ? 1 : 0),
          ];
          setRoundScores(nextScores);
          setRoundWinner(winName);

          if (!p2Won) {
            const totalWinScore = nextScores[0] * 100;
            if (saveHighScore('tank-trouble', totalWinScore)) {
              setHighScore(totalWinScore);
            }
          }

          if (nextScores[0] >= TARGET_ROUND_WINS || nextScores[1] >= TARGET_ROUND_WINS) {
            setMatchWinner(winName);
            sounds.playWin();
            confetti({ particleCount: 75, spread: 70, origin: { y: 0.6 } });
          }
        }
      }

      // Step Particles
      particlesRef.current = particlesRef.current
        .map((p) => ({
          ...p,
          x: p.x + p.vx * dt,
          y: p.y + p.vy * dt,
          life: p.life - dt,
        }))
        .filter((p) => p.life > 0);

      // Render Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderTankArena({
            ctx,
            maze,
            tanks: tanksRef.current,
            bullets: bulletsRef.current,
            particles: particlesRef.current,
          });
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const setTouchControl = (patch: Partial<TankInput>) => {
    touchInputRef.current = { ...touchInputRef.current, ...patch };
  };

  return (
    <GameLayout
      game={gameInfo}
      score={roundScores[0] * 100}
      onRestart={() => {
        sounds.playClick();
        initRound(mode, true);
      }}
    >
      <div className="w-full max-w-4xl mx-auto flex flex-col gap-3 select-none">
        {/* Mode & Difficulty Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/[0.03] border border-white/10 p-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setMode('vs_ai');
                initRound('vs_ai', true);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                mode === 'vs_ai'
                  ? 'bg-orange-500 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              Single Player vs AI
            </button>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setMode('local_2p');
                initRound('local_2p', true);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                mode === 'local_2p'
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Local 2P
            </button>
          </div>

          {mode === 'vs_ai' && (
            <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/10">
              {(['easy', 'normal', 'hard'] as TankAiDifficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setAiDifficulty(d);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize cursor-pointer ${
                    aiDifficulty === d
                      ? 'bg-orange-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Scoreboard Strip */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-orange-500/10 border border-orange-500/30 px-3 py-2 flex items-center justify-between">
            <div>
              <span className="text-[10px] text-orange-300 font-bold block">PLAYER 1</span>
              <span className="text-xs text-slate-300">HP: {'♥'.repeat(hudHp[0])}</span>
            </div>
            <span className="text-lg font-black text-white">{roundScores[0]}</span>
          </div>

          <div className="rounded-2xl bg-white/[0.04] border border-white/10 px-3 py-2 flex flex-col items-center justify-center text-center">
            <span className="text-[10px] text-slate-400 uppercase font-bold">
              Round {roundNumber} • First to {TARGET_ROUND_WINS}
            </span>
            <span className="text-xs font-semibold text-amber-300">Best: {highScore}</span>
          </div>

          <div className="rounded-2xl bg-sky-500/10 border border-sky-500/30 px-3 py-2 flex items-center justify-between">
            <span className="text-lg font-black text-white">{roundScores[1]}</span>
            <div className="text-right">
              <span className="text-[10px] text-sky-300 font-bold block">
                {mode === 'vs_ai' ? 'AI TANK' : 'PLAYER 2'}
              </span>
              <span className="text-xs text-slate-300">HP: {'♥'.repeat(hudHp[1])}</span>
            </div>
          </div>
        </div>

        {/* Maze Canvas */}
        <div className="relative w-full rounded-2xl overflow-hidden border-2 border-white/15 bg-[#0d111c] shadow-2xl">
          <canvas
            ref={canvasRef}
            width={mazeRef.current.width}
            height={mazeRef.current.height}
            className="w-full h-auto block"
          />

          {(roundWinner || matchWinner) && (
            <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="w-full max-w-sm rounded-3xl bg-[#111626] border border-white/15 p-5 shadow-2xl flex flex-col gap-3 text-center">
                <div className="flex items-center justify-center gap-2 text-amber-300 font-black text-lg">
                  <Trophy className="w-6 h-6" />
                  <span>
                    {matchWinner ? `${matchWinner} Wins the Match!` : `${roundWinner} Wins Round ${roundNumber}!`}
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  Score: <strong className="text-orange-400">{roundScores[0]}</strong> –{' '}
                  <strong className="text-sky-400">{roundScores[1]}</strong>
                </p>
                <div className="flex gap-2 justify-center pt-1">
                  {matchWinner ? (
                    <button
                      type="button"
                      onClick={() => initRound(mode, true)}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-black text-xs cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Rematch (New Maze)
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setRoundNumber((r) => r + 1);
                        initRound(mode, false);
                      }}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer"
                    >
                      Next Round Maze
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Mobile Touch Controls (Placed cleanly below maze so they never cover gameplay) */}
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.03] border border-white/10 p-3">
          <div className="grid grid-cols-3 gap-1.5 w-36">
            <div />
            <button
              type="button"
              onPointerDown={() => setTouchControl({ forward: 1 })}
              onPointerUp={() => setTouchControl({ forward: 0 })}
              onPointerLeave={() => setTouchControl({ forward: 0 })}
              onPointerCancel={() => setTouchControl({ forward: 0 })}
              className="p-2.5 rounded-xl bg-white/10 active:bg-orange-500 active:text-slate-950 text-white flex items-center justify-center touch-none cursor-pointer"
              aria-label="Forward"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => setTouchControl({ turn: -1 })}
              onPointerUp={() => setTouchControl({ turn: 0 })}
              onPointerLeave={() => setTouchControl({ turn: 0 })}
              onPointerCancel={() => setTouchControl({ turn: 0 })}
              className="p-2.5 rounded-xl bg-white/10 active:bg-orange-500 active:text-slate-950 text-white flex items-center justify-center touch-none cursor-pointer"
              aria-label="Turn Left"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onPointerDown={() => setTouchControl({ forward: -1 })}
              onPointerUp={() => setTouchControl({ forward: 0 })}
              onPointerLeave={() => setTouchControl({ forward: 0 })}
              onPointerCancel={() => setTouchControl({ forward: 0 })}
              className="p-2.5 rounded-xl bg-white/10 active:bg-orange-500 active:text-slate-950 text-white flex items-center justify-center touch-none cursor-pointer"
              aria-label="Reverse"
            >
              <ArrowDown className="w-4 h-4" />
            </button>
            <button
              type="button"
              onPointerDown={() => setTouchControl({ turn: 1 })}
              onPointerUp={() => setTouchControl({ turn: 0 })}
              onPointerLeave={() => setTouchControl({ turn: 0 })}
              onPointerCancel={() => setTouchControl({ turn: 0 })}
              className="p-2.5 rounded-xl bg-white/10 active:bg-orange-500 active:text-slate-950 text-white flex items-center justify-center touch-none cursor-pointer"
              aria-label="Turn Right"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="hidden sm:block text-center text-[11px] text-slate-400 px-2">
            <div>
              <strong className="text-orange-300">P1:</strong> WASD + Space
            </div>
            {mode === 'local_2p' ? (
              <div>
                <strong className="text-sky-300">P2:</strong> Arrows + Enter
              </div>
            ) : (
              <div>Bullets ricochet off maze walls!</div>
            )}
          </div>

          <button
            type="button"
            onPointerDown={() => setTouchControl({ shoot: true })}
            onPointerUp={() => setTouchControl({ shoot: false })}
            onPointerLeave={() => setTouchControl({ shoot: false })}
            onPointerCancel={() => setTouchControl({ shoot: false })}
            className="px-6 py-4 rounded-2xl bg-orange-500 hover:bg-orange-400 active:scale-95 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center gap-2 touch-none cursor-pointer shadow-lg shadow-orange-500/25"
          >
            <Crosshair className="w-5 h-5" />
            Fire
          </button>
        </div>
      </div>
    </GameLayout>
  );
};
