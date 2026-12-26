import React from 'react';
import { Dices, ArrowUp, Keyboard } from 'lucide-react';
import { GAMES } from '../lib/gamesRegistry';
import { navigate } from '../lib/router';
import { sounds } from '../lib/audio';

export const Footer: React.FC = () => {
  const handleRandomPlay = () => {
    sounds.playClick();
    const playable = GAMES.filter((g) => !g.comingSoon);
    const randomGame = playable[Math.floor(Math.random() * playable.length)];
    navigate(`/games/${randomGame.id}`);
  };

  return (
    <footer className="relative z-10 border-t border-[#283044]/60 bg-[#0B0D14]/70 backdrop-blur-md pt-6 pb-24 md:pb-8 px-4 sm:px-6">
      <div className="max-w-[1280px] mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-5 border-b border-[#283044]/50">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-headline text-base font-bold text-[#FF6B00]">
            BORED HAVE FUN
          </span>
          <span className="font-label text-xs text-[#94A3B8]">
            // Instant Browser Arcade
          </span>
          <span className="font-label text-[11px] px-2 py-0.5 rounded-[6px] bg-[#0B2920]/80 text-[#34D399] border border-[#34D399]/30 font-semibold">
            FREE &amp; INSTANT
          </span>
        </div>

        {/* Keyboard Shortcuts Cheat Sheet */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-label text-[#94A3B8]">
          <span className="flex items-center gap-1 text-[#94A3B8] font-semibold">
            <Keyboard className="w-3.5 h-3.5 text-[#FF6B00]" />
            SHORTCUTS:
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[#161A29]/80 border border-[#283044] text-[#F8FAFC]">
            <kbd className="px-1 py-0.5 rounded bg-[#272E45] text-[#FF6B00] font-semibold">R</kbd>{' '}
            Surprise Game
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[#161A29]/80 border border-[#283044] text-[#F8FAFC]">
            <kbd className="px-1 py-0.5 rounded bg-[#272E45] text-[#FF6B00] font-semibold">/</kbd>{' '}
            Search
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[#161A29]/80 border border-[#283044] text-[#F8FAFC]">
            <kbd className="px-1 py-0.5 rounded bg-[#272E45] text-[#FF6B00] font-semibold">ESC</kbd>{' '}
            Reset
          </span>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 text-xs font-semibold">
          <button
            type="button"
            onClick={handleRandomPlay}
            className="px-3.5 py-2 rounded-[10px] bg-[#161A29]/80 hover:bg-[#1E2436] text-[#F8FAFC] transition-colors flex items-center gap-1.5 cursor-pointer border border-[#283044] hover:border-[#FF6B00]/60"
          >
            <Dices className="w-3.5 h-3.5 text-[#FF6B00]" />
            Random Game
          </button>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="px-3.5 py-2 rounded-[10px] bg-[#161A29]/80 hover:bg-[#1E2436] text-[#F8FAFC] transition-colors flex items-center gap-1.5 cursor-pointer border border-[#283044] hover:border-[#FF6B00]/60"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            Top
          </button>
        </div>
      </div>

      <div className="max-w-[1280px] mx-auto mt-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs font-label text-[#94A3B8]">
        <span>© 2026 Bored Have Fun • {GAMES.length} Free Games • Zero Downloads</span>

        <div className="flex items-center gap-2">
          <span className="px-1.5 py-0.5 rounded bg-[#351700]/80 border border-[#FF6B00]/30 text-[10px] font-bold text-[#FFB693]">
            CC
          </span>
          <span>Developed by CodeCanvas</span>
        </div>

        <span>NO TRACKING • NO COOKIES • NO PAYWALLS</span>
      </div>
    </footer>
  );
};
