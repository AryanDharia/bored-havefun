import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, Play, RotateCcw, Sparkles, Target, Trophy, Users } from 'lucide-react';
import { GameLayout } from '../../components/GameLayout';
import { GameOverModal } from '../../components/GameOverModal';
import { GAMES } from '../../lib/gamesRegistry';
import { sounds } from '../../lib/audio';
import { saveHighScore } from '../../lib/storage';
import { computeAiCarromShot } from './ai';
import {
  BASELINE_MAX_X,
  BASELINE_MIN_X,
  BOARD_SIZE,
  CENTER,
  MAX_PULL_DISTANCE,
  MAX_SHOT_SPEED,
  MIN_PULL_DISTANCE,
  createInitialCarromState,
  createStriker,
  findFreeCenterSpot,
  findValidStrikerX,
  getBaselineY,
  isStrikerOverlapping,
  stepCarromPhysics,
} from './physics';
import { renderCarromBoard, type AimVisual } from './renderer';
import type { CarromDifficulty, CarromMode, CarromState, PlayerTurn } from './types';

export const CarromBoard: React.FC = () => {
  const gameInfo = GAMES.find((g) => g.id === 'carrom') || {
    id: 'carrom',
    name: 'Carrom Board',
    subtitle: 'Classic Tabletop Strike & Pocket',
    description:
      'Authentic top-down Carrom Board with realistic coin physics, Queen cover rules, smart AI opponents, Local 2-Player, and Practice mode.',
    icon: '🎯',
    category: 'Board' as const,
    additionalCategories: ['Arcade' as const, 'Multiplayer' as const],
    playerCount: '1–2 Players',
    difficulty: 'Adaptive' as const,
    estimatedTime: '4–8 min',
    featured: true,
    tier: 1 as const,
    howToPlay: [
      'Slide the striker along your baseline using the slider or by dragging it sideways.',
      'Drag backwards from the striker to aim and set shot power, then release to strike.',
      'Player 1 pockets White coins; Player 2 / AI pockets Black coins.',
      'Pocketing your own coin earns another turn. Sinking the Red Queen requires covering it by pocketing one of your own coins on the same or next shot (+3 bonus pts).',
      'Pocketing the striker is a foul: your turn ends and 1 of your pocketed coins returns to the center.',
    ],
    controls: [
      { key: 'Baseline Slider / Drag', action: 'Position striker left or right' },
      { key: 'Drag Back from Striker', action: 'Aim direction & shot power' },
      { key: 'Release', action: 'Shoot striker' },
      { key: 'R', action: 'Restart match' },
    ],
    tags: ['carrom', 'board', 'pool', 'strike', 'physics', 'ai', '2-player'],
  };

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<CarromState>(createInitialCarromState('ai', 'medium'));
  const aimRef = useRef<AimVisual>({ active: false, pullX: 0, pullY: 0 });
  const dragModeRef = useRef<'none' | 'slide' | 'aim'>('none');
  const rafRef = useRef<number | null>(null);
  const aiTimerRef = useRef<number | null>(null);

  const [mode, setMode] = useState<CarromMode>('ai');
  const [difficulty, setDifficulty] = useState<CarromDifficulty>('medium');
  const [hud, setHud] = useState(() => {
    const s = stateRef.current;
    return {
      phase: 'menu' as CarromState['phase'],
      mode: s.mode,
      difficulty: s.difficulty,
      turn: s.turn,
      queenStatus: s.queenStatus,
      strikerX: s.strikerX,
      p1Score: s.p1Score,
      p2Score: s.p2Score,
      whiteLeft: 9,
      blackLeft: 9,
      shotsTaken: 0,
      powerPct: 0,
      strikerInvalid: false,
      statusMessage: s.statusMessage,
      winner: s.winner,
    };
  });

  // Start in menu phase
  useEffect(() => {
    stateRef.current.phase = 'menu';
  }, []);

  const syncHud = useCallback((powerPct = 0) => {
    const s = stateRef.current;
    const whiteLeft = s.coins.filter((c) => c.kind === 'white' && !c.pocketed).length;
    const blackLeft = s.coins.filter((c) => c.kind === 'black' && !c.pocketed).length;
    const strikerInvalid =
      s.phase === 'aiming' && isStrikerOverlapping(s.striker.x, s.striker.y, s.coins);

    setHud({
      phase: s.phase,
      mode: s.mode,
      difficulty: s.difficulty,
      turn: s.turn,
      queenStatus: s.queenStatus,
      strikerX: Math.round(s.striker.x),
      p1Score: s.p1Score,
      p2Score: s.p2Score,
      whiteLeft,
      blackLeft,
      shotsTaken: s.shotsTaken,
      powerPct,
      strikerInvalid,
      statusMessage: s.statusMessage,
      winner: s.winner,
    });
  }, []);

  const returnCoinToCenter = useCallback((s: CarromState, kind: 'white' | 'black' | 'queen'): boolean => {
    const target = s.coins.find((c) => c.kind === kind && c.pocketed);
    if (!target) return false;
    const spot = findFreeCenterSpot(s.coins);
    target.pocketed = false;
    target.x = spot.x;
    target.y = spot.y;
    target.vx = 0;
    target.vy = 0;
    return true;
  }, []);

  const scheduleAiShot = useCallback(() => {
    if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
    aiTimerRef.current = window.setTimeout(() => {
      const s = stateRef.current;
      if (s.phase !== 'ai_thinking' || s.mode !== 'ai' || s.turn !== 'p2') return;

      const plan = computeAiCarromShot(s, s.difficulty);
      s.striker = createStriker('p2', s.mode, plan.strikerX);
      s.strikerX = plan.strikerX;
      s.striker.vx = plan.vx;
      s.striker.vy = plan.vy;
      s.shotsTaken += 1;
      s.turnSummary = {
        pocketedWhite: 0,
        pocketedBlack: 0,
        pocketedQueen: false,
        strikerPocketed: false,
      };
      s.phase = 'moving';
      s.statusMessage = 'AI strikes!';
      sounds.playClick();
      syncHud(0);
    }, 850);
  }, [syncHud]);

  const resolveTurn = useCallback(() => {
    const s = stateRef.current;
    const { pocketedWhite, pocketedBlack, pocketedQueen, strikerPocketed } = s.turnSummary;

    if (s.mode === 'practice') {
      const remaining = s.coins.filter((c) => !c.pocketed).length;
      s.p1Score = (19 - remaining) * 10;
      if (remaining === 0) {
        s.phase = 'gameover';
        s.winner = 'practice_clear';
        const finalScore = Math.max(100, 1000 - s.shotsTaken * 15);
        s.p1Score = finalScore;
        s.statusMessage = `Board cleared in ${s.shotsTaken} shots!`;
        saveHighScore('carrom', finalScore);
        sounds.playWin();
        syncHud(0);
        return;
      }

      const nextX = findValidStrikerX(CENTER, getBaselineY('p1', 'practice'), s.coins);
      s.striker = createStriker('p1', 'practice', nextX);
      s.strikerX = nextX;
      s.phase = 'aiming';
      s.statusMessage = strikerPocketed
        ? 'Striker pocketed! Aim cleanly on your next shot.'
        : `${remaining} coins left — keep clearing!`;
      syncHud(0);
      return;
    }

    const turn: PlayerTurn = s.turn;
    const otherTurn: PlayerTurn = turn === 'p1' ? 'p2' : 'p1';
    const turnLabel =
      turn === 'p1' ? 'Player 1 (White)' : s.mode === 'ai' ? 'AI (Black)' : 'Player 2 (Black)';
    const otherLabel =
      otherTurn === 'p1' ? 'Player 1 (White)' : s.mode === 'ai' ? 'AI (Black)' : 'Player 2 (Black)';

    const ownPocketed = turn === 'p1' ? pocketedWhite : pocketedBlack;
    const pendingKey = turn === 'p1' ? 'pending_p1' : 'pending_p2';
    const coveredKey = turn === 'p1' ? 'covered_p1' : 'covered_p2';
    const ownKind = turn === 'p1' ? 'white' : 'black';

    let nextTurn: PlayerTurn = otherTurn;
    let message = '';

    if (strikerPocketed) {
      // Striker foul: return 1 own coin & return uncovered Queen if applicable
      const returnedOwn = returnCoinToCenter(s, ownKind);
      if (s.queenStatus === pendingKey) {
        returnCoinToCenter(s, 'queen');
        s.queenStatus = 'on_board';
      }
      nextTurn = otherTurn;
      message = `Foul! ${turnLabel} pocketed the striker${
        returnedOwn ? ' (1 coin returned)' : ''
      }. ${otherLabel}'s turn.`;
      sounds.playHit();
    } else if (pocketedQueen) {
      if (ownPocketed > 0) {
        s.queenStatus = coveredKey;
        nextTurn = turn;
        message = `${turnLabel} pocketed & covered the Red Queen (+3 pts)! Shoot again.`;
        sounds.playScore();
      } else {
        s.queenStatus = pendingKey;
        nextTurn = turn;
        message = `${turnLabel} pocketed the Queen! Sink a ${ownKind} coin now to cover it.`;
        sounds.playScore();
      }
    } else if (s.queenStatus === pendingKey) {
      if (ownPocketed > 0) {
        s.queenStatus = coveredKey;
        nextTurn = turn;
        message = `Queen covered by ${turnLabel} (+3 pts)! Shoot again.`;
        sounds.playScore();
      } else {
        returnCoinToCenter(s, 'queen');
        s.queenStatus = 'on_board';
        nextTurn = otherTurn;
        message = `Queen not covered — returned to center! ${otherLabel}'s turn.`;
        sounds.playMove();
      }
    } else if (ownPocketed > 0) {
      nextTurn = turn;
      message = `Nice shot! ${turnLabel} keeps the turn.`;
    } else {
      nextTurn = otherTurn;
      message = `${otherLabel}'s turn.`;
    }

    const whiteLeft = s.coins.filter((c) => c.kind === 'white' && !c.pocketed).length;
    const blackLeft = s.coins.filter((c) => c.kind === 'black' && !c.pocketed).length;

    s.p1Score = 9 - whiteLeft + (s.queenStatus === 'covered_p1' ? 3 : 0);
    s.p2Score = 9 - blackLeft + (s.queenStatus === 'covered_p2' ? 3 : 0);

    // Check board victory
    if (whiteLeft === 0 || blackLeft === 0) {
      const winner: PlayerTurn = whiteLeft === 0 ? 'p1' : 'p2';
      // Add opponent's remaining coins as bonus
      if (winner === 'p1') {
        s.p1Score += blackLeft;
        saveHighScore('carrom', s.p1Score * 100);
      } else {
        s.p2Score += whiteLeft;
      }
      s.winner = winner;
      s.phase = 'gameover';
      s.statusMessage =
        winner === 'p1'
          ? `Player 1 wins the board! (${s.p1Score} - ${s.p2Score})`
          : s.mode === 'ai'
          ? `AI wins the board! (${s.p2Score} - ${s.p1Score})`
          : `Player 2 wins the board! (${s.p2Score} - ${s.p1Score})`;
      sounds.playWin();
      syncHud(0);
      return;
    }

    s.turn = nextTurn;
    const nextY = getBaselineY(nextTurn, s.mode);
    const validX = findValidStrikerX(CENTER, nextY, s.coins);
    s.striker = createStriker(nextTurn, s.mode, validX);
    s.strikerX = validX;
    s.statusMessage = message;

    if (s.mode === 'ai' && nextTurn === 'p2') {
      s.phase = 'ai_thinking';
      syncHud(0);
      scheduleAiShot();
    } else {
      s.phase = 'aiming';
      syncHud(0);
    }
  }, [returnCoinToCenter, scheduleAiShot, syncHud]);

  const startMatch = useCallback(
    (selectedMode: CarromMode, selectedDifficulty: CarromDifficulty) => {
      if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
      aimRef.current = { active: false, pullX: 0, pullY: 0 };
      dragModeRef.current = 'none';
      setMode(selectedMode);
      setDifficulty(selectedDifficulty);
      stateRef.current = createInitialCarromState(selectedMode, selectedDifficulty);
      sounds.playClick();
      syncHud(0);
    },
    [syncHud]
  );

  // Main physics + rendering loop
  useEffect(() => {
    let lastTs = performance.now();

    const tick = (now: number) => {
      rafRef.current = requestAnimationFrame(tick);
      const dt = Math.min(0.033, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const s = stateRef.current;

      // Update pocket effects
      if (s.effects.length > 0) {
        s.effects = s.effects
          .map((e) => ({ ...e, life: e.life - dt * 2.2 }))
          .filter((e) => e.life > 0);
      }

      if (s.phase === 'moving') {
        const res = stepCarromPhysics(s, dt);
        if (res.hadCollision && res.maxImpactSpeed > 80) {
          sounds.playMove();
        }
        if (res.newEffects.length > 0) {
          s.effects.push(...res.newEffects);
        }
        for (const pocketed of res.pocketedNow) {
          if (pocketed.kind === 'white') {
            s.turnSummary.pocketedWhite += 1;
            sounds.playScore();
          } else if (pocketed.kind === 'black') {
            s.turnSummary.pocketedBlack += 1;
            sounds.playScore();
          } else if (pocketed.kind === 'queen') {
            s.turnSummary.pocketedQueen = true;
            sounds.playScore();
          } else if (pocketed.kind === 'striker') {
            s.turnSummary.strikerPocketed = true;
            sounds.playHit();
          }
        }

        if (!res.anyMoving) {
          resolveTurn();
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderCarromBoard(ctx, s, aimRef.current);
        }
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
    };
  }, [resolveTurn]);

  // Keyboard restart shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.key === 'r' || e.key === 'R') && stateRef.current.phase !== 'menu') {
        e.preventDefault();
        startMatch(stateRef.current.mode, stateRef.current.difficulty);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [startMatch]);

  // Coordinate mapping
  const toBoardCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: CENTER, y: CENTER };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * BOARD_SIZE) / rect.width,
      y: ((e.clientY - rect.top) * BOARD_SIZE) / rect.height,
    };
  };

  const isHumanTurn =
    hud.phase === 'aiming' && !(hud.mode === 'ai' && hud.turn === 'p2');

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.phase !== 'aiming') return;
    if (s.mode === 'ai' && s.turn === 'p2') return;

    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const pt = toBoardCoords(e);

    const distToStriker = Math.hypot(pt.x - s.striker.x, pt.y - s.striker.y);
    if (distToStriker <= 56) {
      dragModeRef.current = 'aim';
      aimRef.current = { active: true, pullX: pt.x, pullY: pt.y };
      syncHud(0);
    } else if (Math.abs(pt.y - s.striker.y) <= 46) {
      dragModeRef.current = 'slide';
      const clampedX = Math.max(BASELINE_MIN_X, Math.min(BASELINE_MAX_X, pt.x));
      s.striker.x = clampedX;
      s.strikerX = clampedX;
      syncHud(0);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.phase !== 'aiming' || dragModeRef.current === 'none') return;
    e.preventDefault();
    const pt = toBoardCoords(e);

    if (dragModeRef.current === 'slide') {
      const clampedX = Math.max(BASELINE_MIN_X, Math.min(BASELINE_MAX_X, pt.x));
      s.striker.x = clampedX;
      s.strikerX = clampedX;
      syncHud(0);
    } else if (dragModeRef.current === 'aim') {
      aimRef.current = { active: true, pullX: pt.x, pullY: pt.y };
      const dist = Math.hypot(s.striker.x - pt.x, s.striker.y - pt.y);
      const pct =
        dist < MIN_PULL_DISTANCE
          ? 0
          : Math.min(100, Math.round((Math.min(dist, MAX_PULL_DISTANCE) / MAX_PULL_DISTANCE) * 100));
      setHud((prev) => ({ ...prev, powerPct: pct }));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    const modeWas = dragModeRef.current;
    dragModeRef.current = 'none';

    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    if (modeWas !== 'aim' || s.phase !== 'aiming') {
      aimRef.current.active = false;
      return;
    }

    const pt = toBoardCoords(e);
    const dx = s.striker.x - pt.x;
    const dy = s.striker.y - pt.y;
    const dist = Math.hypot(dx, dy);
    aimRef.current = { active: false, pullX: 0, pullY: 0 };

    if (dist < MIN_PULL_DISTANCE) {
      syncHud(0);
      return;
    }

    if (isStrikerOverlapping(s.striker.x, s.striker.y, s.coins)) {
      s.statusMessage = 'Move striker to a clear spot on the baseline before shooting!';
      sounds.playHit();
      syncHud(0);
      return;
    }

    const clampedDist = Math.min(MAX_PULL_DISTANCE, dist);
    const powerRatio = clampedDist / MAX_PULL_DISTANCE;
    const speed = (0.18 + 0.82 * powerRatio) * MAX_SHOT_SPEED;

    s.striker.vx = (dx / dist) * speed;
    s.striker.vy = (dy / dist) * speed;
    s.shotsTaken += 1;
    s.turnSummary = {
      pocketedWhite: 0,
      pocketedBlack: 0,
      pocketedQueen: false,
      strikerPocketed: false,
    };
    s.phase = 'moving';
    sounds.playClick();
    syncHud(0);
  };

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const s = stateRef.current;
    if (!isHumanTurn) return;
    const nextX = Number(e.target.value);
    s.striker.x = nextX;
    s.strikerX = nextX;
    syncHud(0);
  };

  const queenBadgeText =
    hud.queenStatus === 'on_board'
      ? 'Queen: On Board'
      : hud.queenStatus === 'pending_p1'
      ? 'Queen: P1 Cover Shot!'
      : hud.queenStatus === 'pending_p2'
      ? 'Queen: P2 Cover Shot!'
      : hud.queenStatus === 'covered_p1'
      ? 'Queen: P1 (+3)'
      : 'Queen: P2 (+3)';

  return (
    <GameLayout
      game={gameInfo}
      score={hud.mode === 'practice' ? hud.p1Score : hud.p1Score * 100}
      onRestart={() => startMatch(hud.mode, hud.difficulty)}
    >
      <div className="w-full max-w-2xl flex flex-col items-center gap-3 select-none">
        {/* Top Scoreboard HUD */}
        <div className="w-full grid grid-cols-3 items-center gap-2 rounded-2xl bg-[#12141f] border border-slate-800 px-3 sm:px-4 py-2.5 shadow-sm">
          {/* P1 White */}
          <div
            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border ${
              hud.turn === 'p1' && hud.phase !== 'menu'
                ? 'bg-orange-500/15 border-orange-500/45'
                : 'bg-slate-900/80 border-slate-800'
            }`}
          >
            <div className="w-5 h-5 rounded-full bg-amber-100 border-2 border-amber-500 shrink-0" />
            <div className="min-w-0 text-left">
              <div className="text-[10px] font-mono-telemetry uppercase text-slate-400 truncate">
                {hud.mode === 'practice' ? 'Practice' : 'P1 White'}
              </div>
              <div className="text-sm sm:text-base font-black text-white font-mono-telemetry">
                {hud.p1Score}{' '}
                <span className="text-[10px] font-normal text-slate-400">
                  ({hud.mode === 'practice' ? `${hud.shotsTaken} shots` : `${hud.whiteLeft} left`})
                </span>
              </div>
            </div>
          </div>

          {/* Center Queen & Power Status */}
          <div className="flex flex-col items-center text-center">
            <span className="text-[10px] font-mono-telemetry font-bold px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">
              {queenBadgeText}
            </span>
            <span className="text-[11px] font-mono-telemetry text-slate-400 mt-1">
              {hud.powerPct > 0 ? (
                <span className="text-orange-400 font-bold">Power: {hud.powerPct}%</span>
              ) : hud.phase === 'ai_thinking' ? (
                <span className="text-sky-400 font-bold animate-pulse">AI Aiming...</span>
              ) : (
                <span>Pull Striker to Shoot</span>
              )}
            </span>
          </div>

          {/* P2 Black / AI */}
          <div
            className={`flex items-center justify-end gap-2 px-2.5 py-1.5 rounded-xl border ${
              hud.turn === 'p2' && hud.mode !== 'practice' && hud.phase !== 'menu'
                ? 'bg-sky-500/15 border-sky-500/45'
                : 'bg-slate-900/80 border-slate-800'
            }`}
          >
            <div className="min-w-0 text-right">
              <div className="text-[10px] font-mono-telemetry uppercase text-slate-400 truncate">
                {hud.mode === 'practice' ? 'Coins Left' : hud.mode === 'ai' ? 'AI Black' : 'P2 Black'}
              </div>
              <div className="text-sm sm:text-base font-black text-white font-mono-telemetry">
                {hud.mode === 'practice' ? (
                  hud.whiteLeft + hud.blackLeft + (hud.queenStatus === 'on_board' ? 1 : 0)
                ) : (
                  <>
                    {hud.p2Score}{' '}
                    <span className="text-[10px] font-normal text-slate-400">
                      ({hud.blackLeft} left)
                    </span>
                  </>
                )}
              </div>
            </div>
            <div className="w-5 h-5 rounded-full bg-slate-800 border-2 border-slate-400 shrink-0" />
          </div>
        </div>

        {/* Status Message Banner */}
        <div className="w-full text-center px-3 py-1.5 rounded-xl bg-slate-900/70 border border-white/10 text-xs font-medium text-slate-200">
          {hud.strikerInvalid ? (
            <span className="text-rose-400 font-semibold">
              Striker overlaps a coin — slide the striker along the baseline!
            </span>
          ) : (
            hud.statusMessage
          )}
        </div>

        {/* Carrom Board Canvas Container */}
        <div className="relative w-full max-w-[540px] aspect-square rounded-3xl overflow-hidden shadow-2xl border border-amber-900/50 touch-none">
          <canvas
            ref={canvasRef}
            width={BOARD_SIZE}
            height={BOARD_SIZE}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`w-full h-full block ${
              isHumanTurn ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
            }`}
          />

          {/* Mode Selection Menu Overlay */}
          {hud.phase === 'menu' && (
            <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-5 text-center z-20">
              <div className="w-14 h-14 rounded-2xl bg-orange-500/20 border border-orange-500/40 flex items-center justify-center text-orange-400 mb-3">
                <Target className="w-7 h-7" />
              </div>
              <h2 className="text-2xl sm:text-3xl font-black font-display text-white mb-1">
                CARROM BOARD
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 max-w-sm mb-4">
                Slide your striker, pull back to aim, pocket your coins, and cover the Red Queen!
              </p>

              {/* Mode Cards */}
              <div className="w-full max-w-sm grid grid-cols-3 gap-2 mb-4">
                <button
                  type="button"
                  onClick={() => setMode('ai')}
                  className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                    mode === 'ai'
                      ? 'bg-orange-500 text-slate-950 border-orange-400 shadow-md'
                      : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <Bot className="w-4 h-4" />
                  <span>vs AI</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('local2p')}
                  className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                    mode === 'local2p'
                      ? 'bg-orange-500 text-slate-950 border-orange-400 shadow-md'
                      : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <Users className="w-4 h-4" />
                  <span>Local 2P</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('practice')}
                  className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                    mode === 'practice'
                      ? 'bg-orange-500 text-slate-950 border-orange-400 shadow-md'
                      : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Practice</span>
                </button>
              </div>

              {/* AI Difficulty Picker */}
              {mode === 'ai' && (
                <div className="w-full max-w-sm flex items-center gap-2 mb-5">
                  {(['easy', 'medium', 'hard'] as CarromDifficulty[]).map((diff) => (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => setDifficulty(diff)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-mono-telemetry uppercase font-bold border transition-all cursor-pointer ${
                        difficulty === diff
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                          : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      {diff}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => startMatch(mode, difficulty)}
                className="px-7 py-3 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-black text-sm uppercase tracking-wider shadow-lg shadow-orange-500/25 flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start Match</span>
              </button>
            </div>
          )}
        </div>

        {/* Baseline Striker Position Slider */}
        <div className="w-full max-w-[540px] rounded-2xl bg-[#12141f] border border-slate-800 px-4 py-2.5 flex items-center gap-3">
          <span className="text-[11px] font-mono-telemetry uppercase font-bold text-slate-400 shrink-0">
            Striker Pos
          </span>
          <input
            type="range"
            aria-label="Position striker along baseline"
            min={BASELINE_MIN_X}
            max={BASELINE_MAX_X}
            value={hud.strikerX}
            disabled={!isHumanTurn}
            onChange={handleSliderChange}
            className="flex-1 accent-orange-500 cursor-pointer disabled:opacity-40"
          />
          <button
            type="button"
            onClick={() => startMatch(hud.mode, hud.difficulty)}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 flex items-center gap-1 cursor-pointer shrink-0"
            title="Restart Match"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>

        {/* Quick Mode Bar */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="text-slate-400 font-mono-telemetry flex items-center gap-1">
            <Trophy className="w-3.5 h-3.5 text-orange-400" />
            Rules: Sink your color (+1), cover Red Queen (+3), avoid pocketing striker!
          </span>
        </div>

        {/* Game Over Modal */}
        <GameOverModal
          isOpen={hud.phase === 'gameover'}
          title={
            hud.winner === 'practice_clear'
              ? '🎯 Practice Board Cleared!'
              : hud.winner === 'p1'
              ? '🏆 Player 1 Wins!'
              : hud.mode === 'ai'
              ? '🤖 AI Wins the Board!'
              : '🏆 Player 2 Wins!'
          }
          message={hud.statusMessage}
          score={hud.mode === 'practice' ? hud.p1Score : hud.p1Score * 100}
          onRestart={() => startMatch(hud.mode, hud.difficulty)}
        />
      </div>
    </GameLayout>
  );
};
