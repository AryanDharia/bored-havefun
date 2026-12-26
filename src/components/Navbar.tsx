import React, { useState, useEffect } from 'react';
import { Shuffle, Home as HomeIcon, Flame, Gamepad2 } from 'lucide-react';
import { navigate, useCurrentRoute } from '../lib/router';
import { SoundToggle } from './SoundToggle';
import { GAMES } from '../lib/gamesRegistry';
import { sounds } from '../lib/audio';

type SectionId = 'home' | 'featured' | 'games' | 'categories';

export const Navbar: React.FC = () => {
  const currentRoute = useCurrentRoute();
  const [activeSection, setActiveSection] = useState<SectionId>('home');
  const isHomeRoute = currentRoute === '/' || currentRoute === '';

  useEffect(() => {
    if (!isHomeRoute) return;

    const handleScroll = () => {
      const scrollY = window.scrollY;
      if (scrollY < 120) {
        setActiveSection('home');
        return;
      }

      const categoriesEl = document.getElementById('categories');
      const gamesEl = document.getElementById('games');
      const featuredEl = document.getElementById('featured');
      const triggerOffset = 180;

      if (categoriesEl && categoriesEl.getBoundingClientRect().top <= triggerOffset) {
        setActiveSection('categories');
      } else if (gamesEl && gamesEl.getBoundingClientRect().top <= triggerOffset) {
        setActiveSection('games');
      } else if (featuredEl && featuredEl.getBoundingClientRect().top <= triggerOffset) {
        setActiveSection('featured');
      } else {
        setActiveSection('home');
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    return () => window.removeEventListener('scroll', handleScroll);
  }, [isHomeRoute]);

  const handleRandomPlay = () => {
    sounds.playClick();
    const playable = GAMES.filter((g) => !g.comingSoon);
    const randomIndex = Math.floor(Math.random() * playable.length);
    const chosen = playable[randomIndex];
    navigate(`/games/${chosen.id}`);
  };

  const scrollToSection = (sectionId: SectionId) => {
    sounds.playClick();
    setActiveSection(sectionId);

    if (!isHomeRoute) {
      navigate(sectionId === 'home' ? '/' : `/#${sectionId}`);
      return;
    }

    if (sectionId === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#0D0F17]/80 backdrop-blur-xl border-b border-[#283044]/60">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-3 sm:gap-4">
          {/* Brand Mark */}
          <button
            type="button"
            onClick={() => scrollToSection('home')}
            className="flex items-center gap-2 sm:gap-2.5 group cursor-pointer text-left focus:outline-none"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-[10px] bg-[#FF6B00] text-[#090A0F] flex items-center justify-center shadow-[0_0_20px_rgba(255,107,0,0.4)] group-hover:scale-105 transition-transform duration-150 shrink-0">
              <span className="font-headline text-sm sm:text-base font-extrabold tracking-tight">BHF</span>
            </div>

            {/* Mobile stacked title */}
            <div className="flex flex-col sm:hidden">
              <span className="font-headline text-base font-bold text-[#F8FAFC] leading-none tracking-tight">
                BORED HAVE FUN
              </span>
              <span className="font-label text-[11px] font-medium text-[#34D399] tabular-nums mt-0.5">
                {GAMES.length} GAMES READY
              </span>
            </div>

            {/* Desktop title + pill */}
            <div className="hidden sm:flex items-center gap-2">
              <span className="font-headline text-xl font-bold tracking-tight text-[#F8FAFC]">
                BORED HAVE FUN
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1E2436]/70 border border-[#283044] text-[#94A3B8] font-label text-xs tabular-nums">
                <span className="w-1.5 h-1.5 rounded-full bg-[#34D399]" />
                <span>{GAMES.length} GAMES</span>
              </span>
            </div>
          </button>

          {/* Center Glass Navigation Pill (Desktop) */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-1 p-1 rounded-full bg-[#161A29]/70 backdrop-blur-md border border-[#283044]/80"
          >
            {(
              [
                { id: 'home', label: 'HOME' },
                { id: 'featured', label: 'FEATURED' },
                { id: 'games', label: 'ALL GAMES' },
                { id: 'categories', label: 'CATEGORIES' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className={`px-4 py-1.5 rounded-full text-sm font-semibold transition-colors duration-150 cursor-pointer ${
                  activeSection === item.id
                    ? 'bg-[#FF6B00] text-[#090A0F]'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Right HUD Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRandomPlay}
              title="Launch a random game immediately [Press R]"
              className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-[10px] bg-[#FF6B00] text-[#090A0F] font-semibold text-xs sm:text-sm uppercase tracking-wider shadow-[0_0_20px_rgba(255,107,0,0.35)] hover:bg-[#FF8C42] active:scale-95 transition-all duration-150 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Random</span>
              <span className="hidden sm:inline-block font-label text-xs px-1.5 py-0.5 rounded-[6px] bg-[#090A0F]/15">
                R
              </span>
            </button>

            <SoundToggle />
          </div>
        </div>
      </header>

      {/* Mobile Bottom Sticky Glass Dock (Home route only so it never overlaps game canvases) */}
      {isHomeRoute && (
        <nav
          aria-label="Mobile dock"
          className="md:hidden fixed bottom-3 left-3 right-3 z-50 rounded-full bg-[#1E2436]/90 backdrop-blur-xl border border-[#283044]/90 px-4 py-2 flex items-center justify-around shadow-[0_8px_32px_rgba(0,0,0,0.65)]"
        >
          <button
            type="button"
            onClick={() => scrollToSection('home')}
            className={`flex flex-col items-center gap-0.5 cursor-pointer ${
              activeSection === 'home' ? 'text-[#FF6B00]' : 'text-[#94A3B8]'
            }`}
          >
            <HomeIcon className="w-5 h-5" />
            <span className="font-label text-[11px] font-medium">Home</span>
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('featured')}
            className={`flex flex-col items-center gap-0.5 cursor-pointer ${
              activeSection === 'featured' ? 'text-[#FF6B00]' : 'text-[#94A3B8]'
            }`}
          >
            <Flame className="w-5 h-5" />
            <span className="font-label text-[11px] font-medium">Featured</span>
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('games')}
            className={`flex flex-col items-center gap-0.5 cursor-pointer ${
              activeSection === 'games' || activeSection === 'categories'
                ? 'text-[#FF6B00]'
                : 'text-[#94A3B8]'
            }`}
          >
            <Gamepad2 className="w-5 h-5" />
            <span className="font-label text-[11px] font-medium">Library</span>
          </button>
          <button
            type="button"
            onClick={handleRandomPlay}
            className="flex flex-col items-center gap-0.5 text-[#94A3B8] hover:text-[#FF6B00] cursor-pointer"
          >
            <Shuffle className="w-5 h-5" />
            <span className="font-label text-[11px] font-medium">Random</span>
          </button>
        </nav>
      )}
    </>
  );
};
