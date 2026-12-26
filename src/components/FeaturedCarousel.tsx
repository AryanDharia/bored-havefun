import React, { useState, useEffect, useRef } from 'react';
import type { GameInfo } from '../types';
import { navigate } from '../lib/router';
import { sounds } from '../lib/audio';
import { GameIcon } from '../lib/gameIcons';
import { Play, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';

interface FeaturedCarouselProps {
  featuredGames: GameInfo[];
}

export const FeaturedCarousel: React.FC<FeaturedCarouselProps> = ({ featuredGames }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const total = featuredGames.length;
  const currentGame = featuredGames[currentIndex] || featuredGames[0];

  useEffect(() => {
    if (isPaused || total <= 1) return;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % total);
    }, 6500);
    return () => clearInterval(timer);
  }, [isPaused, total]);

  const handlePrev = () => {
    sounds.playClick();
    setCurrentIndex((prev) => (prev - 1 + total) % total);
  };

  const handleNext = () => {
    sounds.playClick();
    setCurrentIndex((prev) => (prev + 1) % total);
  };

  const handleSelect = (idx: number) => {
    sounds.playClick();
    setCurrentIndex(idx);
  };

  const handlePlay = (id: string) => {
    sounds.playClick();
    navigate(`/games/${id}`);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) handleNext();
      else handlePrev();
    }
    touchStartX.current = null;
  };

  if (total === 0) return null;

  return (
    <div
      className="relative w-full"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Section Header */}
      <div className="flex items-center justify-between gap-4 mb-3 sm:mb-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#FF6B00]" />
          <h2 className="font-label text-xs font-semibold text-[#F8FAFC] uppercase tracking-wider">
            <span className="sm:hidden">
              SPOTLIGHT{' '}
              <span className="text-[#FF6B00] tabular-nums">
                [0{currentIndex + 1}/0{total}]
              </span>
            </span>
            <span className="hidden sm:inline">
              FEATURED ARCADES // SPOTLIGHT{' '}
              <span className="text-[#FF6B00] tabular-nums">
                [0{currentIndex + 1}/0{total}]
              </span>
            </span>
          </h2>
          <span className="font-label text-[11px] sm:text-xs px-2 py-0.5 rounded-[6px] bg-[#351700]/75 text-[#FFB693] border border-[#FF6B00]/30 uppercase">
            DAILY REFRESH
          </span>
        </div>

        {/* Carousel controls */}
        <div className="hidden sm:flex items-center gap-1">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous featured game"
            className="w-9 h-9 rounded-[10px] bg-[#161A29]/65 backdrop-blur-md border border-[#283044] text-[#94A3B8] hover:border-[#FF6B00] hover:text-[#FF6B00] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next featured game"
            className="w-9 h-9 rounded-[10px] bg-[#161A29]/65 backdrop-blur-md border border-[#283044] text-[#94A3B8] hover:border-[#FF6B00] hover:text-[#FF6B00] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Mobile Compact Spotlight Card */}
      <article className="sm:hidden rounded-[18px] bg-[#161A29]/60 backdrop-blur-xl border border-[#283044]/80 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] flex flex-col gap-4">
        <div
          onClick={() => handlePlay(currentGame.id)}
          className="rounded-[10px] bg-[#0B0D14]/80 border border-[#283044]/60 py-8 px-4 flex flex-col items-center justify-center gap-2 cursor-pointer"
        >
          <div className="w-16 h-16 rounded-[14px] bg-[#351700]/60 border border-[#FF6B00]/40 flex items-center justify-center text-[#F8FAFC]">
            <GameIcon gameId={currentGame.id} fallback={currentGame.icon} className="w-9 h-9" />
          </div>
          <p className="font-label text-xs font-semibold text-[#FF6B00] uppercase tracking-wider text-center">
            {currentGame.name.toUpperCase()}
          </p>
          <p className="font-label text-xs text-[#94A3B8] text-center line-clamp-1">
            {currentGame.tags?.slice(0, 4).join(' • ')}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="font-headline text-base font-bold text-[#F8FAFC] truncate">
              {currentGame.name}
            </p>
            <p className="font-label text-xs text-[#94A3B8] truncate">
              {currentGame.category} • {currentGame.playerCount}
              {currentGame.estimatedTime ? ` • ${currentGame.estimatedTime}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handlePlay(currentGame.id)}
            className="px-3.5 py-2 rounded-[6px] bg-[#FF6B00] text-[#090A0F] font-semibold text-sm uppercase shrink-0 cursor-pointer"
          >
            Play
          </button>
        </div>
      </article>

      {/* Desktop Translucent Glass Spotlight Arena */}
      <div className="hidden sm:block rounded-[24px] bg-[#161A29]/55 backdrop-blur-xl border border-[#283044]/80 p-6 md:p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Info Column */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-label text-xs px-2.5 py-1 rounded-[6px] bg-[#351700]/80 text-[#FFB693] border border-[#FF6B00]/30 uppercase">
                {currentGame.category}
              </span>
              <span className="font-label text-xs px-2.5 py-1 rounded-[6px] bg-[#1E2436]/70 border border-[#283044] text-[#94A3B8]">
                {currentGame.playerCount}
              </span>
              {currentGame.estimatedTime && (
                <span className="font-label text-xs px-2.5 py-1 rounded-[6px] bg-[#1E2436]/70 border border-[#283044] text-[#94A3B8]">
                  {currentGame.estimatedTime}
                </span>
              )}
              {currentGame.difficulty && (
                <span className="font-label text-xs px-2.5 py-1 rounded-[6px] bg-[#0B2920]/80 text-[#A7F3D0] border border-[#34D399]/30">
                  {currentGame.difficulty}
                </span>
              )}
            </div>

            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-[14px] bg-[#FF6B00]/15 border border-[#FF6B00]/40 flex items-center justify-center text-[#F8FAFC] shrink-0">
                <GameIcon gameId={currentGame.id} fallback={currentGame.icon} className="w-7 h-7" />
              </div>
              <h3 className="font-headline text-[26px] leading-[32px] md:text-[36px] md:leading-[44px] font-bold text-[#F8FAFC] tracking-tight">
                {currentGame.name}
              </h3>
            </div>

            <p className="text-base text-[#94A3B8] leading-relaxed line-clamp-2">
              {currentGame.description}
            </p>

            {/* Arcade Rules List */}
            {currentGame.howToPlay && currentGame.howToPlay.length > 0 && (
              <div className="flex flex-col gap-2 py-2.5 border-y border-[#283044]/50">
                {currentGame.howToPlay.slice(0, 2).map((rule, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <span className="font-label text-xs text-[#FF6B00] tabular-nums mt-0.5">
                      0{i + 1}
                    </span>
                    <p className="text-sm text-[#94A3B8] line-clamp-1">{rule}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => handlePlay(currentGame.id)}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[10px] bg-[#FF6B00] text-[#090A0F] font-semibold text-sm uppercase tracking-wider shadow-[0_0_24px_rgba(255,107,0,0.35)] hover:bg-[#FF8C42] active:scale-95 transition-all duration-150 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play {currentGame.name} Now</span>
              </button>
              <span className="font-label text-xs text-[#94A3B8]">
                Instant Launch • Zero Installs
              </span>
            </div>
          </div>

          {/* Right Preview Arena + Thumbnails */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            <div
              onClick={() => handlePlay(currentGame.id)}
              className="relative rounded-[18px] overflow-hidden border border-[#283044] bg-[#0B0D14]/80 backdrop-blur-md aspect-video flex flex-col items-center justify-center p-6 cursor-pointer group hover:border-[#FF6B00]/60 transition-colors"
            >
              <div className="w-20 h-20 rounded-[20px] bg-[#351700]/60 border border-[#FF6B00]/40 flex items-center justify-center text-[#F8FAFC] mb-4 group-hover:scale-105 transition-transform">
                <GameIcon gameId={currentGame.id} fallback={currentGame.icon} className="w-11 h-11" />
              </div>
              <p className="font-label text-xs font-semibold text-[#FF6B00] uppercase tracking-wider">
                {currentGame.name.toUpperCase()}
              </p>
              <p className="font-label text-xs text-[#94A3B8] mt-1 text-center line-clamp-1 max-w-xs">
                {currentGame.tags?.slice(0, 4).join(' • ')}
              </p>
              <span className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-[#1E2436]/80 backdrop-blur-md border border-[#283044] text-[#F8FAFC] font-label text-xs uppercase group-hover:border-[#FF6B00] transition-colors">
                <span>LAUNCH GAME</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </span>
            </div>

            {/* 4 Thumbnail Selectors */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {featuredGames.slice(0, 4).map((game, idx) => {
                const active = idx === currentIndex;
                return (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => handleSelect(idx)}
                    className={`rounded-[10px] backdrop-blur-md border p-2.5 flex flex-col items-center gap-1.5 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#351700]/60 border-[#FF6B00] text-[#F8FAFC]'
                        : 'bg-[#1E2436]/45 border-[#283044] text-[#94A3B8] hover:border-[#FF6B00]/60'
                    }`}
                  >
                    <GameIcon gameId={game.id} fallback={game.icon} className="w-5 h-5" />
                    <span className="text-xs font-medium truncate max-w-full text-center">
                      {game.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
