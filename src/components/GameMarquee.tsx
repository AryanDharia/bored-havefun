import React from 'react';
import type { GameInfo } from '../types';
import { navigate } from '../lib/router';
import { sounds } from '../lib/audio';
import { ShieldCheck, Zap } from 'lucide-react';

interface GameMarqueeProps {
  dailyGame: GameInfo;
  dateStr: string;
}

export const GameMarquee: React.FC<GameMarqueeProps> = ({ dailyGame }) => {
  const handlePlayDaily = () => {
    sounds.playClick();
    navigate(`/games/${dailyGame.id}`);
  };

  return (
    <div className="hidden sm:block border-y border-[#283044]/60 bg-[#0B0D14]/60 backdrop-blur-md">
      <div className="max-w-[1280px] mx-auto px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#FF6B00]" />
          <span className="font-label text-xs font-semibold text-[#F8FAFC] uppercase">
            NO SIGN-UPS
          </span>
          <span className="font-label text-xs text-[#94A3B8]">JUST OPEN &amp; PLAY</span>
        </div>

        <button
          type="button"
          onClick={handlePlayDaily}
          className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-[#351700]/70 border border-[#FF6B00]/40 hover:border-[#FF6B00] transition-colors cursor-pointer"
        >
          <span className="w-2 h-2 rounded-full bg-[#FF6B00]" />
          <span className="font-label text-xs text-[#FFB693] uppercase">
            [TODAY&apos;S PICK]
          </span>
          <span className="text-sm font-semibold text-[#F8FAFC]">{dailyGame.name}</span>
          <span className="font-label text-xs text-[#FF6B00] uppercase">PLAY</span>
        </button>

        <div className="hidden md:flex items-center gap-2">
          <Zap className="w-4 h-4 text-[#FF8C42]" />
          <span className="font-label text-xs font-semibold text-[#F8FAFC] uppercase">
            NO DOWNLOADS
          </span>
          <span className="font-label text-xs text-[#94A3B8]">INSTANT BROWSER PLAY</span>
        </div>
      </div>
    </div>
  );
};
