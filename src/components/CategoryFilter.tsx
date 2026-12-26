import React from 'react';
import type { GameCategory } from '../types';
import { CATEGORIES, GAMES } from '../lib/gamesRegistry';
import { sounds } from '../lib/audio';
import {
  Gamepad2,
  Joystick,
  Puzzle,
  Crown,
  Brain,
  Users,
  Zap,
  PartyPopper,
  type LucideIcon,
} from 'lucide-react';

interface CategoryFilterProps {
  selectedCategory: GameCategory;
  onSelectCategory: (cat: GameCategory) => void;
}

const CATEGORY_ICON_MAP: Record<GameCategory, { Icon: LucideIcon; colorClass: string }> = {
  All: { Icon: Gamepad2, colorClass: 'text-[#FF6B00]' },
  Arcade: { Icon: Joystick, colorClass: 'text-[#FF6B00]' },
  Puzzle: { Icon: Puzzle, colorClass: 'text-[#34D399]' },
  Board: { Icon: Crown, colorClass: 'text-[#FF8C42]' },
  Brain: { Icon: Brain, colorClass: 'text-[#34D399]' },
  Multiplayer: { Icon: Users, colorClass: 'text-[#FF8C42]' },
  'Quick Games': { Icon: Zap, colorClass: 'text-[#FF6B00]' },
  Party: { Icon: PartyPopper, colorClass: 'text-[#FF8C42]' },
};

export const CategoryFilter: React.FC<CategoryFilterProps> = ({
  selectedCategory,
  onSelectCategory,
}) => {
  const counts = React.useMemo(() => {
    const map: Record<string, number> = { All: GAMES.length };
    CATEGORIES.forEach((cat) => {
      if (cat !== 'All') {
        map[cat] = GAMES.filter(
          (g) => g.category === cat || g.additionalCategories?.includes(cat)
        ).length;
      }
    });
    return map;
  }, []);

  return (
    <div
      className="flex items-center sm:flex-wrap gap-2 overflow-x-auto sm:overflow-visible no-scrollbar pb-1 sm:pb-0"
      role="tablist"
      aria-label="Game categories"
    >
      {CATEGORIES.map((cat) => {
        const isSelected = selectedCategory === cat;
        const { Icon, colorClass } = CATEGORY_ICON_MAP[cat] || {
          Icon: Gamepad2,
          colorClass: 'text-[#FF6B00]',
        };
        const count = counts[cat] || 0;

        return (
          <button
            key={cat}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => {
              sounds.playClick();
              onSelectCategory(cat);
            }}
            className={`shrink-0 inline-flex items-center gap-2 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-semibold transition-colors duration-150 cursor-pointer ${
              isSelected
                ? 'bg-[#FF6B00] text-[#090A0F] shadow-[0_0_18px_rgba(255,107,0,0.3)]'
                : 'bg-[#161A29]/65 backdrop-blur-md border border-[#283044] text-[#F8FAFC] hover:border-[#FF6B00]/60'
            }`}
          >
            <Icon className={`w-4 h-4 ${isSelected ? 'text-[#090A0F]' : colorClass}`} />
            <span>{cat}</span>
            <span
              className={`font-label text-xs px-1.5 py-0.5 rounded-full tabular-nums ${
                isSelected
                  ? 'bg-[#090A0F]/15 text-[#090A0F]'
                  : 'bg-[#272E45] text-[#94A3B8]'
              }`}
            >
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );
};
