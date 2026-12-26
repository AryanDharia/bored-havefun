import React, { useMemo } from 'react';
import { Play } from 'lucide-react';
import type { GameInfo } from '../types';
import { navigate } from '../lib/router';
import { sounds } from '../lib/audio';
import { getHighScore } from '../lib/storage';
import { GameIcon } from '../lib/gameIcons';

interface GameCardProps {
  game: GameInfo;
}

export const GameCard: React.FC<GameCardProps> = React.memo(({ game }) => {
  const highScore = useMemo(() => getHighScore(game.id), [game.id]);

  const handlePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    sounds.playClick();
    navigate(`/games/${game.id}`);
  };

  return (
    <article
      onClick={handlePlay}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handlePlay(e as unknown as React.MouseEvent);
        }
      }}
      className={`group rounded-[14px] bg-[#161A29]/60 backdrop-blur-md border p-3 sm:p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] hover:border-[#FF6B00]/65 hover:-translate-y-0.5 transition-all duration-150 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#FF6B00]/50 ${
        game.featured ? 'border-[#FF6B00]/40' : 'border-[#283044]'
      }`}
    >
      {/* Mobile Compact Cartridge Row */}
      <div className="flex sm:hidden items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-11 h-11 rounded-[10px] bg-[#1E2436]/80 border border-[#283044] flex items-center justify-center text-[#F8FAFC] shrink-0">
            <GameIcon gameId={game.id} fallback={game.icon} className="w-6 h-6" />
          </div>
          <div className="flex flex-col gap-0.5 min-w-0">
            <h3 className="font-headline text-base font-semibold text-[#F8FAFC] truncate group-hover:text-[#FF6B00] transition-colors">
              <a
                href={`/games/${game.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  handlePlay(e);
                }}
                className="focus:outline-none"
              >
                {game.name}
              </a>
            </h3>
            <span className="font-label text-xs text-[#94A3B8] truncate">
              {game.category} • {game.playerCount}
              {game.estimatedTime ? ` • ${game.estimatedTime}` : ''}
            </span>
          </div>
        </div>

        {game.comingSoon ? (
          <span className="px-2.5 py-1.5 rounded-[6px] font-label text-xs font-semibold bg-[#1E2436] text-[#FFB693] border border-[#FF6B00]/30 shrink-0">
            SOON
          </span>
        ) : (
          <button
            type="button"
            onClick={handlePlay}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[6px] bg-[#FF6B00] text-[#090A0F] font-semibold text-xs uppercase tracking-wider shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Play</span>
          </button>
        )}
      </div>

      {/* Desktop / Tablet 4-Column Cartridge Card */}
      <div className="hidden sm:flex flex-col justify-between gap-4 h-full">
        <header className="flex items-start justify-between gap-2">
          <div className="w-10 h-10 rounded-[10px] bg-[#1E2436]/80 border border-[#283044] flex items-center justify-center text-[#F8FAFC] shrink-0 group-hover:scale-105 transition-transform duration-150">
            <GameIcon gameId={game.id} fallback={game.icon} className="w-6 h-6" />
          </div>

          <div className="flex flex-col items-end gap-1">
            {game.comingSoon ? (
              <span className="font-label text-xs px-2 py-0.5 rounded-[6px] bg-[#351700]/80 text-[#FFB693] border border-[#FF6B00]/30 uppercase">
                {game.statusText || 'SOON'}
              </span>
            ) : (
              game.estimatedTime && (
                <span className="font-label text-xs px-2 py-0.5 rounded-[6px] bg-[#0B0D14]/80 border border-[#283044] text-[#94A3B8] tabular-nums">
                  {game.estimatedTime}
                </span>
              )
            )}

            {!game.comingSoon && highScore > 0 && (
              <span className="font-label text-xs px-2 py-0.5 rounded-[6px] bg-[#2D180B]/80 text-[#FFCCAA] border border-[#FF8C42]/30 tabular-nums">
                Best: {highScore}
              </span>
            )}
          </div>
        </header>

        <div className="flex flex-col gap-1.5">
          <h3 className="font-headline text-xl leading-7 font-bold text-[#F8FAFC] group-hover:text-[#FF6B00] transition-colors">
            <a
              href={`/games/${game.id}`}
              onClick={(e) => {
                e.preventDefault();
                handlePlay(e);
              }}
              className="focus:outline-none"
            >
              {game.name}
            </a>
          </h3>
          <p className="text-sm text-[#94A3B8] leading-5 line-clamp-2">
            {game.description}
          </p>
        </div>

        <footer className="flex items-center justify-between pt-2.5 border-t border-[#283044]/50 gap-2">
          <span className="font-label text-xs text-[#94A3B8] truncate">
            {game.category} • {game.playerCount}
          </span>

          {game.comingSoon ? (
            <span className="px-3 py-1.5 rounded-[6px] font-label text-xs bg-[#1E2436] text-[#FFB693] border border-[#FF6B00]/30 shrink-0">
              SOON
            </span>
          ) : (
            <button
              type="button"
              onClick={handlePlay}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[6px] bg-[#FF6B00] text-[#090A0F] font-semibold text-sm uppercase tracking-wider hover:bg-[#FF8C42] active:scale-95 transition-all duration-150 shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Play</span>
            </button>
          )}
        </footer>
      </div>
    </article>
  );
});

GameCard.displayName = 'GameCard';
