import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, RotateCcw, HelpCircle, Trophy, Sparkles, Volume2, VolumeX } from 'lucide-react';
import type { GameInfo } from '../types';
import { navigate } from '../lib/router';
import { sounds } from '../lib/audio';
import { getHighScore } from '../lib/storage';
import { GAMES } from '../lib/gamesRegistry';
import { applyGameSeo } from '../lib/seo';

interface GameLayoutProps {
  game: GameInfo;
  score?: number;
  streak?: number;
  onBack?: () => void;
  onRestart?: () => void;
  headerControls?: React.ReactNode;
  children: React.ReactNode;
}

export const GameLayout: React.FC<GameLayoutProps> = ({
  game,
  score,
  streak,
  onBack,
  onRestart,
  headerControls,
  children,
}) => {
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [soundActive, setSoundActive] = useState(() => sounds.isEnabled());
  const [highScore, setHighScore] = useState<number>(() => getHighScore(game.id));

  // Sync high score in state when player beats current record without re-reading localStorage every render
  useEffect(() => {
    if (score !== undefined && score > highScore) {
      setHighScore(score);
    }
  }, [score, highScore]);

  // Apply unique per-game SEO metadata and VideoGame structured data
  useEffect(() => {
    applyGameSeo(game);
  }, [game]);

  // Deterministic related games for clean internal linking
  const relatedGames = useMemo(() => {
    const others = GAMES.filter((g) => g.id !== game.id && !g.comingSoon);
    const sameCategory = others.filter((g) => g.category === game.category);
    const fallback = others.filter((g) => g.category !== game.category);
    return [...sameCategory, ...fallback].slice(0, 4);
  }, [game.id, game.category]);

  const toggleSound = () => {
    const next = sounds.toggle();
    setSoundActive(next);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#08090d] text-slate-100">
      {/* Top Header Bar */}
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-[#08090d]/90 border-b border-white/10 px-2.5 sm:px-6 py-2.5 sm:py-3 shadow-xs">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-1.5 sm:gap-3">
          {/* Back button */}
          <button
            onClick={() => {
              sounds.playClick();
              if (onBack) {
                onBack();
              } else {
                navigate('/');
              }
            }}
            className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 text-xs sm:text-sm font-semibold transition-all cursor-pointer shadow-xs shrink-0"
            title="Return to Games library"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden min-[380px]:inline">Games</span>
          </button>

          {/* Game Title info */}
          <div className="min-w-0 flex items-center gap-1.5 sm:gap-2">
            <span className="text-lg sm:text-2xl shrink-0">{game.icon}</span>
            <div className="text-left min-w-0">
              <h1 className="text-xs sm:text-base font-bold text-white leading-tight truncate max-w-[95px] min-[360px]:max-w-[140px] sm:max-w-none">
                {game.name}
              </h1>
              <span className="text-[10px] text-slate-400 hidden sm:inline">
                {game.category} • {game.playerCount}
              </span>
            </div>
          </div>

          {/* Action buttons (Sound, Help, Restart) */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              onClick={toggleSound}
              className="p-1.5 sm:p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 border border-white/10 transition-all cursor-pointer"
              title={soundActive ? 'Mute' : 'Unmute'}
            >
              {soundActive ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
            </button>

            <button
              onClick={() => {
                sounds.playClick();
                setShowHowToPlay(!showHowToPlay);
              }}
              className={`p-1.5 sm:p-2 rounded-xl border transition-all cursor-pointer ${
                showHowToPlay 
                  ? 'bg-orange-500/15 text-orange-400 border-orange-500/40' 
                  : 'text-slate-400 hover:text-white hover:bg-white/10 border-white/10'
              }`}
              title="How to play"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            {onRestart && (
              <button
                onClick={() => {
                  sounds.playClick();
                  onRestart();
                }}
                className="inline-flex items-center gap-1 p-1.5 sm:px-3 sm:py-1.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-xs shadow-md shadow-orange-500/25 transition-all cursor-pointer"
                title="Restart Game"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Restart</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Game Screen */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-2.5 sm:px-6 py-3 sm:py-6 flex flex-col items-center justify-start">
        {/* Score & Controls Bar */}
        {(score !== undefined || headerControls) && (
          <div className="w-full max-w-xl flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 bg-[#12141f] border border-white/10 rounded-2xl px-3.5 sm:px-4 py-2 sm:py-2.5 mb-3 sm:mb-4 shadow-xs">
            <div className="flex items-center gap-3 sm:gap-4">
              {score !== undefined && (
                <div>
                  <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Score</span>
                  <div className="text-xl font-black text-white">{score}</div>
                </div>
              )}
              {highScore > 0 && (
                <div className="border-l border-white/10 pl-3 sm:pl-4">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 flex items-center gap-1">
                    <Trophy className="w-3 h-3 text-amber-400" /> Best
                  </span>
                  <div className="text-xl font-bold text-amber-300">{highScore}</div>
                </div>
              )}
              {streak !== undefined && streak > 1 && (
                <div className="border-l border-white/10 pl-3 sm:pl-4">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-orange-400 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> Streak
                  </span>
                  <div className="text-xl font-bold text-orange-300">{streak}x</div>
                </div>
              )}
            </div>

            {headerControls && <div className="shrink-0">{headerControls}</div>}
          </div>
        )}

        {/* How to Play accordion / drawer */}
        {showHowToPlay && (
          <div className="w-full max-w-xl bg-[#141726] border border-orange-500/30 rounded-2xl p-4 sm:p-5 mb-4 shadow-lg animate-fadeIn text-sm">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="font-bold text-white flex items-center gap-2">
                <span>📖 How to Play</span>
                <span className="text-orange-400">{game.name}</span>
              </h3>
              <button
                onClick={() => setShowHowToPlay(false)}
                className="text-xs text-slate-400 hover:text-white px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 cursor-pointer"
              >
                Close
              </button>
            </div>

            <ul className="list-disc list-inside space-y-1.5 text-slate-300 text-xs sm:text-sm">
              {game.howToPlay.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>

            {game.controls.length > 0 && (
              <div className="mt-3 pt-3 border-t border-white/10">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Controls</span>
                <div className="grid grid-cols-2 gap-2 mt-1.5 text-xs">
                  {game.controls.map((ctrl, idx) => (
                    <div key={idx} className="flex items-center justify-between bg-[#191c2c] px-2.5 py-1.5 rounded-lg border border-white/10">
                      <code className="text-orange-400 font-bold">{ctrl.key}</code>
                      <span className="text-slate-400">{ctrl.action}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Center Game Arena */}
        <div className="w-full flex flex-col items-center justify-center flex-1">
          {children}
        </div>

        {/* Unobtrusive Game Info & Related Games (SEO & Internal Linking) */}
        <section
          aria-labelledby={`about-game-${game.id}`}
          className="w-full max-w-4xl mt-8 pt-6 border-t border-white/10 text-left space-y-5"
        >
          <div className="rounded-2xl bg-white/[0.02] border border-white/10 p-4 sm:p-5">
            <h2
              id={`about-game-${game.id}`}
              className="font-display text-base sm:text-lg font-bold text-white mb-1.5"
            >
              About {game.name}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-3">
              {game.description}
            </p>
            {game.howToPlay.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-white/5 text-xs">
                <div>
                  <h3 className="font-bold text-slate-200 uppercase tracking-wider text-[11px] mb-1.5">
                    How to Play
                  </h3>
                  <ul className="list-disc list-inside space-y-1 text-slate-400">
                    {game.howToPlay.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ul>
                </div>
                {game.controls.length > 0 && (
                  <div>
                    <h3 className="font-bold text-slate-200 uppercase tracking-wider text-[11px] mb-1.5">
                      Controls
                    </h3>
                    <div className="space-y-1.5">
                      {game.controls.map((ctrl, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between gap-2 bg-black/30 px-2.5 py-1.5 rounded-lg border border-white/5"
                        >
                          <code className="text-orange-400 font-bold">{ctrl.key}</code>
                          <span className="text-slate-400 text-right">{ctrl.action}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h2 className="font-display text-sm font-bold text-slate-200 uppercase tracking-wider">
                More Games on Bored Have Fun
              </h2>
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  sounds.playClick();
                  navigate('/');
                }}
                className="text-xs font-semibold text-orange-400 hover:text-orange-300"
              >
                All {GAMES.length} Games →
              </a>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {relatedGames.map((rel) => (
                <a
                  key={rel.id}
                  href={`/games/${rel.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    sounds.playClick();
                    navigate(`/games/${rel.id}`);
                  }}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/10 transition-colors"
                >
                  <span className="text-xl shrink-0">{rel.icon}</span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{rel.name}</div>
                    <div className="text-[10px] text-slate-400 truncate">{rel.category}</div>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
