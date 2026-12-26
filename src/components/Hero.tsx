import React from 'react';
import { Dices, Play, Zap, ShieldCheck, Ban, Users } from 'lucide-react';
import { GAMES } from '../lib/gamesRegistry';
import { navigate } from '../lib/router';
import { sounds } from '../lib/audio';

interface HeroProps {
  onExploreClick: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onExploreClick }) => {
  const handleRandomPlay = () => {
    sounds.playClick();
    const playableGames = GAMES.filter((g) => !g.comingSoon);
    const randomIndex = Math.floor(Math.random() * playableGames.length);
    const chosen = playableGames[randomIndex];
    navigate(`/games/${chosen.id}`);
  };

  return (
    <section
      id="home"
      className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-6 sm:pt-12 pb-6 sm:pb-8 text-center flex flex-col items-center gap-4 sm:gap-6 scroll-mt-24"
    >
      {/* Top Eyebrow Pill */}
      <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1 sm:py-1.5 rounded-full bg-[#161A29]/65 backdrop-blur-md border border-[#283044]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
        <span className="sm:hidden w-1.5 h-1.5 rounded-full bg-[#FF6B00]" />
        <span className="hidden sm:inline font-label text-xs text-[#FF6B00] uppercase tracking-wider font-medium">
          BORED HAVE FUN
        </span>
        <span className="hidden sm:inline text-[#283044]" aria-hidden="true">
          |
        </span>
        <span className="font-label text-[11px] sm:text-xs text-[#94A3B8] uppercase tracking-wider font-medium">
          FREE BROWSER GAMES • NO DOWNLOADS
        </span>
      </div>

      {/* Hero Headline */}
      <div className="max-w-3xl flex flex-col items-center gap-2 sm:gap-4">
        <h1 className="font-headline text-[32px] leading-[38px] tracking-[-0.75px] md:text-[56px] md:leading-[64px] md:tracking-[-1.5px] font-extrabold text-[#F8FAFC] text-balance">
          Bored? <span className="text-[#FF6B00]">Let&apos;s Have Fun.</span>
        </h1>
        <p className="hidden sm:block font-headline text-xl font-bold text-[#F8FAFC]">
          Your next favourite game is just a click away.
        </p>
        <p className="text-sm sm:text-base text-[#94A3B8] max-w-prose leading-relaxed">
          Discover fun browser games, challenge yourself, beat your high scores and take a break whenever you need one. No downloads. Just play!
        </p>
      </div>

      {/* Glass Feature Badges: 2x2 grid on mobile, centered row on sm+ */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-2 w-full sm:w-auto">
        <span className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-[10px] bg-[#161A29]/60 backdrop-blur-md border border-[#283044]/80 text-[#F8FAFC] text-xs sm:text-sm font-semibold">
          <Zap className="w-4 h-4 text-[#FF6B00] shrink-0" />
          <span>Instant Play</span>
        </span>
        <span className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-[10px] bg-[#161A29]/60 backdrop-blur-md border border-[#283044]/80 text-[#F8FAFC] text-xs sm:text-sm font-semibold">
          <ShieldCheck className="w-4 h-4 text-[#34D399] shrink-0" />
          <span>No Signups</span>
        </span>
        <span className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-[10px] bg-[#161A29]/60 backdrop-blur-md border border-[#283044]/80 text-[#F8FAFC] text-xs sm:text-sm font-semibold">
          <Ban className="w-4 h-4 text-[#FF8C42] shrink-0" />
          <span>No Video Ads</span>
        </span>
        <span className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-[10px] bg-[#161A29]/60 backdrop-blur-md border border-[#283044]/80 text-[#F8FAFC] text-xs sm:text-sm font-semibold">
          <Users className="w-4 h-4 text-[#94A3B8] shrink-0" />
          <span>Solo &amp; Multiplayer</span>
        </span>
      </div>

      {/* Primary & Secondary Hero CTAs */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-2 sm:gap-4 w-full sm:w-auto pt-1">
        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            onExploreClick();
          }}
          className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-6 py-3 sm:py-3.5 rounded-[10px] bg-[#FF6B00] text-[#090A0F] font-semibold text-xs sm:text-sm uppercase tracking-wider shadow-[0_0_28px_rgba(255,107,0,0.4)] hover:bg-[#FF8C42] active:scale-95 transition-all duration-150 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current shrink-0" />
          <span className="sm:hidden">{GAMES.length} Games</span>
          <span className="hidden sm:inline">Browse {GAMES.length} Games</span>
        </button>

        <button
          type="button"
          onClick={handleRandomPlay}
          title="Launch a random game immediately [Press R]"
          className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-6 py-3 sm:py-3.5 rounded-[10px] bg-[#1E2436]/55 backdrop-blur-md border border-[#283044] text-[#F8FAFC] font-semibold text-xs sm:text-sm uppercase tracking-wider hover:border-[#FF6B00]/70 hover:bg-[#272E45]/70 active:scale-95 transition-all duration-150 cursor-pointer"
        >
          <Dices className="w-4 h-4 text-[#FF6B00] shrink-0" />
          <span className="sm:hidden">Surprise</span>
          <span className="hidden sm:inline">Surprise Game</span>
          <span className="hidden sm:inline-block font-label text-xs px-1.5 py-0.5 rounded-[6px] bg-[#0B0D14]/80 border border-[#283044] text-[#94A3B8]">
            R
          </span>
        </button>
      </div>
    </section>
  );
};
