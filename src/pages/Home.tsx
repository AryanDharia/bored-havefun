import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Hero } from '../components/Hero';
import { GameMarquee } from '../components/GameMarquee';
import { FeaturedCarousel } from '../components/FeaturedCarousel';
import { SearchBar } from '../components/SearchBar';
import { CategoryFilter } from '../components/CategoryFilter';
import { GameCard } from '../components/GameCard';
import type { GameCategory } from '../types';
import { GAMES } from '../lib/gamesRegistry';
import { getGameOfTheDay, getDailyFeaturedGames, formatDailyDate } from '../lib/dailyGame';
import { GameIcon } from '../lib/gameIcons';
import {
  Gamepad2,
  SearchX,
  Zap,
  Brain,
  Users,
  Play,
} from 'lucide-react';
import { navigate } from '../lib/router';
import { sounds } from '../lib/audio';

type BreakIntent = 'all' | 'quick' | 'brain' | 'multiplayer';

export const Home: React.FC = () => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<GameCategory>('All');
  const [breakIntent, setBreakIntent] = useState<BreakIntent>('all');
  const gamesGridRef = useRef<HTMLDivElement>(null);

  // Deterministic Game of the Day
  const today = useMemo(() => new Date(), []);
  const dailyGame = useMemo(() => getGameOfTheDay(today), [today]);
  const dailyDateStr = useMemo(() => formatDailyDate(today), [today]);

  // Daily Rotating Featured Games: 4 curated titles that refresh every day
  const featuredGames = useMemo(() => {
    return getDailyFeaturedGames(today, 4);
  }, [today]);

  // Global Keyboard Shortcuts (R = Random, / = Search, Esc = Reset)
  useEffect(() => {
    const isEditableElement = (el: EventTarget | null): boolean => {
      if (!el || !(el instanceof HTMLElement)) return false;
      const tag = el.tagName.toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
      if (el.isContentEditable || el.getAttribute('contenteditable') === 'true') return true;
      if (typeof el.closest === 'function' && el.closest('[contenteditable="true"]')) return true;
      return false;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      if (isEditableElement(e.target) || isEditableElement(activeEl)) {
        if (e.key === 'Escape') {
          activeEl?.blur();
          setSearch('');
        }
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      if ((e.key === 'r' || e.key === 'R') && !e.shiftKey) {
        e.preventDefault();
        sounds.playClick();
        const playable = GAMES.filter((g) => !g.comingSoon);
        const randomGame = playable[Math.floor(Math.random() * playable.length)];
        navigate(`/games/${randomGame.id}`);
        return;
      }

      if (e.key === '/' && !e.shiftKey) {
        e.preventDefault();
        const searchInput = document.getElementById('search-games-input') as HTMLInputElement | null;
        searchInput?.focus();
        return;
      }

      if (e.key === 'Escape') {
        setSearch('');
        setSelectedCategory('All');
        setBreakIntent('all');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const filteredGames = useMemo(() => {
    return GAMES.filter((game) => {
      if (breakIntent === 'quick') {
        const time = game.estimatedTime || '';
        const isQuick = time.includes('30 sec') || time.includes('1 min') || time.includes('2 min');
        if (!isQuick) return false;
      } else if (breakIntent === 'brain') {
        const isBrain =
          game.category === 'Brain' ||
          game.category === 'Puzzle' ||
          game.additionalCategories?.includes('Brain');
        if (!isBrain) return false;
      } else if (breakIntent === 'multiplayer') {
        const isMulti =
          game.playerCount.includes('2') ||
          game.playerCount.includes('4') ||
          game.category === 'Multiplayer' ||
          game.additionalCategories?.includes('Multiplayer');
        if (!isMulti) return false;
      }

      const categoryMatch =
        selectedCategory === 'All' ||
        game.category === selectedCategory ||
        game.additionalCategories?.includes(selectedCategory);

      const searchLower = search.trim().toLowerCase();
      const searchMatch =
        !searchLower ||
        game.name.toLowerCase().includes(searchLower) ||
        game.description.toLowerCase().includes(searchLower) ||
        game.category.toLowerCase().includes(searchLower) ||
        game.tags.some((tag) => tag.toLowerCase().includes(searchLower));

      return categoryMatch && searchMatch;
    });
  }, [search, selectedCategory, breakIntent]);

  const scrollToGames = () => {
    gamesGridRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="relative min-h-screen flex flex-col bg-[#090A0F] text-[#F8FAFC] arcade-dot-grid overflow-x-hidden">
      {/* Ambient Arcade Glows */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[420px] sm:w-[900px] h-[320px] sm:h-[520px] rounded-full bg-[#FF6B00]/15 blur-3xl" />
        <div className="hidden sm:block absolute top-[45%] -left-48 w-[520px] h-[520px] rounded-full bg-[#FF8C42]/10 blur-3xl" />
        <div className="absolute bottom-0 -right-24 sm:-right-40 w-[320px] sm:w-[560px] h-[320px] sm:h-[560px] rounded-full bg-[#FF6B00]/10 blur-3xl" />
      </div>

      <div className="relative z-10 flex-1 flex flex-col">
        {/* SECTION 1: HERO SECTION */}
        <Hero onExploreClick={scrollToGames} />

        {/* SECTION 2: TRANSLUCENT ARCADE TICKER STRIP (sm+) */}
        <GameMarquee dailyGame={dailyGame} dateStr={dailyDateStr} />

        {/* MAIN CONTAINER */}
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 sm:py-12 w-full flex flex-col gap-8 sm:gap-12">
          {/* MOBILE COMPACT TODAY'S PICK */}
          <section
            aria-label="Today's Pick"
            className="sm:hidden rounded-[18px] bg-[#161A29]/60 backdrop-blur-xl border border-[#FF6B00]/40 p-4 flex items-center justify-between gap-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-[10px] bg-[#1E2436]/80 border border-[#FF6B00]/40 flex items-center justify-center shrink-0 text-[#F8FAFC]">
                <GameIcon gameId={dailyGame.id} fallback={dailyGame.icon} className="w-7 h-7" />
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-label text-xs text-[#FF6B00] uppercase">
                  TODAY&apos;S PICK • {dailyGame.category.toUpperCase()}
                </span>
                <h2 className="font-headline text-base font-bold text-[#F8FAFC] truncate">
                  {dailyGame.name}
                </h2>
                <span className="font-label text-xs text-[#94A3B8] truncate">
                  {dailyGame.playerCount}
                  {dailyGame.estimatedTime ? ` • ${dailyGame.estimatedTime}` : ''}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                navigate(`/games/${dailyGame.id}`);
              }}
              className="px-3.5 py-2 rounded-[6px] bg-[#FF6B00] text-[#090A0F] font-semibold text-sm uppercase shrink-0 cursor-pointer"
            >
              Play
            </button>
          </section>

          {/* SECTION 3: FEATURED ARCADES // SPOTLIGHT */}
          <div id="featured" className="w-full scroll-mt-24">
            <FeaturedCarousel featuredGames={featuredGames} />
          </div>

          {/* SECTION 4: DESKTOP TODAY'S SELECTION // DAILY QUEST BANNER */}
          <section
            id="today-pick"
            className="hidden sm:flex rounded-[24px] bg-[#161A29]/60 backdrop-blur-xl border border-[#FF6B00]/35 p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] flex-col md:flex-row items-start md:items-center justify-between gap-6"
          >
            <div className="flex items-center gap-5">
              <div className="w-16 h-16 rounded-[14px] bg-[#1E2436]/80 border border-[#FF6B00]/40 flex items-center justify-center shrink-0 text-[#F8FAFC]">
                <GameIcon gameId={dailyGame.id} fallback={dailyGame.icon} className="w-9 h-9" />
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-label text-xs px-2.5 py-0.5 rounded-[6px] bg-[#351700]/80 text-[#FFB693] border border-[#FF6B00]/30 uppercase">
                    TODAY&apos;S SELECTION // {dailyDateStr}
                  </span>
                  <span className="font-label text-xs text-[#94A3B8]">
                    • {dailyGame.category}
                  </span>
                </div>
                <h3 className="font-headline text-2xl leading-8 font-bold text-[#F8FAFC]">
                  {dailyGame.name}
                </h3>
                <p className="text-sm text-[#94A3B8] max-w-xl leading-relaxed">
                  {dailyGame.description}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 shrink-0">
              <div className="flex items-center gap-2 font-label text-xs text-[#94A3B8]">
                <span>{dailyGame.playerCount}</span>
                {dailyGame.estimatedTime && (
                  <>
                    <span aria-hidden="true">•</span>
                    <span>{dailyGame.estimatedTime}</span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  navigate(`/games/${dailyGame.id}`);
                }}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[10px] bg-[#FF6B00] text-[#090A0F] font-semibold text-sm uppercase tracking-wider shadow-[0_0_24px_rgba(255,107,0,0.35)] hover:bg-[#FF8C42] active:scale-95 transition-all duration-150 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Launch Today&apos;s Game</span>
              </button>
            </div>
          </section>

          {/* SECTION 5: COMPLETE GAME LIBRARY */}
          <section ref={gamesGridRef} id="games" className="w-full flex flex-col gap-5 scroll-mt-24">
            {/* Curated Break Intent Filter Bar */}
            <div className="hidden sm:flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#283044]/60">
              <span className="font-label text-xs uppercase tracking-wider text-[#94A3B8] font-semibold flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#FF6B00]" />
                FILTER BY PLAY STYLE:
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setBreakIntent('all');
                  }}
                  className={`px-3 py-1.5 rounded-[10px] font-label text-xs uppercase tracking-wider transition-colors cursor-pointer ${
                    breakIntent === 'all'
                      ? 'bg-[#FF6B00] text-[#090A0F] font-semibold'
                      : 'bg-[#161A29]/65 text-[#94A3B8] hover:text-[#F8FAFC] border border-[#283044]'
                  }`}
                >
                  All Styles
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setBreakIntent('quick');
                  }}
                  className={`px-3 py-1.5 rounded-[10px] font-label text-xs uppercase tracking-wider transition-colors flex items-center gap-1.5 cursor-pointer ${
                    breakIntent === 'quick'
                      ? 'bg-[#FF6B00] text-[#090A0F] font-semibold'
                      : 'bg-[#161A29]/65 text-[#94A3B8] hover:text-[#FF8C42] border border-[#283044]'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5 text-[#FF8C42]" />
                  Under 2 Min Blitz
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setBreakIntent('brain');
                  }}
                  className={`px-3 py-1.5 rounded-[10px] font-label text-xs uppercase tracking-wider transition-colors flex items-center gap-1.5 cursor-pointer ${
                    breakIntent === 'brain'
                      ? 'bg-[#34D399] text-[#090A0F] font-semibold'
                      : 'bg-[#161A29]/65 text-[#94A3B8] hover:text-[#34D399] border border-[#283044]'
                  }`}
                >
                  <Brain className="w-3.5 h-3.5 text-[#34D399]" />
                  Brain Reset
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setBreakIntent('multiplayer');
                  }}
                  className={`px-3 py-1.5 rounded-[10px] font-label text-xs uppercase tracking-wider transition-colors flex items-center gap-1.5 cursor-pointer ${
                    breakIntent === 'multiplayer'
                      ? 'bg-[#FF6B00] text-[#090A0F] font-semibold'
                      : 'bg-[#161A29]/65 text-[#94A3B8] hover:text-[#FF8C42] border border-[#283044]'
                  }`}
                >
                  <Users className="w-3.5 h-3.5 text-[#FF8C42]" />
                  Multiplayer &amp; Rooms
                </button>
              </div>
            </div>

            {/* Library Header + Searchbar */}
            <div
              id="categories"
              className="flex flex-col md:flex-row md:items-center justify-between gap-4 scroll-mt-24"
            >
              <div className="flex items-center justify-between md:justify-start gap-2.5">
                <div className="flex items-center gap-2">
                  <Gamepad2 className="w-5 h-5 sm:w-6 sm:h-6 text-[#FF6B00]" />
                  <h2 className="font-headline text-2xl font-bold text-[#F8FAFC] tracking-tight">
                    {selectedCategory === 'All'
                      ? 'Complete Game Library'
                      : `${selectedCategory} Games`}
                  </h2>
                </div>
                <span className="font-label text-xs sm:text-sm px-2.5 py-0.5 rounded-[6px] bg-[#1E2436]/80 border border-[#283044] text-[#94A3B8] tabular-nums">
                  {filteredGames.length}
                </span>
              </div>

              <SearchBar value={search} onChange={setSearch} />
            </div>

            {/* Category Filter Chips */}
            <CategoryFilter
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
            />

            {/* 4-Column Translucent Game Cartridge Grid */}
            {filteredGames.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 items-stretch pt-1">
                {filteredGames.map((game) => (
                  <GameCard key={game.id} game={game} />
                ))}
              </div>
            ) : (
              <div className="text-center py-14 px-4 bg-[#161A29]/60 backdrop-blur-md rounded-[18px] border border-[#283044] max-w-md mx-auto">
                <div className="w-12 h-12 mx-auto mb-3 rounded-[10px] bg-[#1E2436] flex items-center justify-center text-[#94A3B8]">
                  <SearchX className="w-6 h-6" />
                </div>
                <h3 className="font-headline text-base font-bold text-[#F8FAFC] mb-1">
                  No matching games found
                </h3>
                <p className="text-xs text-[#94A3B8] mb-4 leading-relaxed">
                  No games matched &quot;{search}&quot;. Try exploring another category or clear the search.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setSearch('');
                    setSelectedCategory('All');
                    setBreakIntent('all');
                  }}
                  className="px-4 py-2 rounded-[10px] bg-[#FF6B00] hover:bg-[#FF8C42] text-[#090A0F] text-xs font-label font-semibold uppercase transition-colors cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            )}
          </section>

          {/* SECTION 6: CONCISE ABOUT / DISCOVERABILITY OVERVIEW */}
          <section
            aria-labelledby="about-bhf-heading"
            className="w-full rounded-[24px] bg-[#161A29]/45 backdrop-blur-md border border-[#283044]/80 p-5 sm:p-7 flex flex-col gap-5"
          >
            <div>
              <h2
                id="about-bhf-heading"
                className="font-headline text-lg sm:text-xl font-bold text-[#F8FAFC] tracking-tight mb-2"
              >
                Play Free Online Games Anytime on Bored Have Fun
              </h2>
              <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed max-w-3xl">
                Bored Have Fun brings together {GAMES.length} instant-play browser games designed for desktop and mobile. Jump straight into fast arcade action, relaxing logic puzzles, classic board games, or local multiplayer matches with zero downloads, no sign-ups, and saved local high scores.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {[
                {
                  title: 'Arcade & Sports',
                  desc: 'Fast reflex games and physics challenges.',
                  links: [
                    { id: 'air-hockey', label: 'Air Hockey' },
                    { id: 'baseball-arcade', label: 'Baseball Arcade' },
                    { id: 'mini-golf', label: 'Mini Golf' },
                    { id: 'whack-a-mole', label: 'Whack-a-Mole' },
                  ],
                },
                {
                  title: 'Racing & Action',
                  desc: 'Track circuits, highway weaving, and space flight.',
                  links: [
                    { id: 'formula-apex', label: 'Formula Apex' },
                    { id: 'retro-racing', label: 'Highway Rush' },
                    { id: 'moonshot', label: 'Moonshot' },
                    { id: 'archery-range', label: 'Archers Combat' },
                  ],
                },
                {
                  title: 'Puzzles & Brain',
                  desc: 'Daily logic grids, word hunts, and number games.',
                  links: [
                    { id: 'sudoku', label: 'Sudoku' },
                    { id: 'queens', label: 'Queens' },
                    { id: 'word-search', label: 'Word Search' },
                    { id: '2048', label: '2048' },
                  ],
                },
                {
                  title: 'Board & Multiplayer',
                  desc: 'Classic tabletop favourites and party games.',
                  links: [
                    { id: 'business-tycoon', label: 'Business Tycoon' },
                    { id: 'chess', label: 'Chess' },
                    { id: 'ludo', label: 'Ludo' },
                    { id: 'scribble', label: 'Scribble' },
                  ],
                },
              ].map((group) => (
                <div
                  key={group.title}
                  className="rounded-[14px] bg-[#0B0D14]/70 border border-[#283044]/70 p-3.5 flex flex-col gap-2"
                >
                  <div>
                    <h3 className="font-headline font-bold text-[#F8FAFC] text-sm">
                      {group.title}
                    </h3>
                    <p className="text-[11px] text-[#94A3B8] mt-0.5">{group.desc}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-auto pt-1">
                    {group.links.map((item) => (
                      <a
                        key={item.id}
                        href={`/games/${item.id}`}
                        onClick={(e) => {
                          e.preventDefault();
                          sounds.playClick();
                          navigate(`/games/${item.id}`);
                        }}
                        className="text-[11px] font-medium text-[#FFB693] hover:text-[#FF6B00] bg-[#351700]/70 hover:bg-[#351700] border border-[#FF6B00]/25 rounded-[6px] px-2 py-0.5 transition-colors"
                      >
                        {item.label}
                      </a>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
