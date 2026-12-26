import React from 'react';
import { Search, X } from 'lucide-react';

interface SearchBarProps {
  value: string;
  onChange: (val: string) => void;
}

export const SearchBar: React.FC<SearchBarProps> = ({ value, onChange }) => {
  return (
    <div className="w-full md:w-80 flex items-center gap-2 px-3.5 py-2 rounded-[10px] bg-[#161A29]/65 backdrop-blur-md border border-[#283044] focus-within:border-[#FF6B00] transition-colors duration-150">
      <Search className="w-4 h-4 sm:w-5 sm:h-5 text-[#94A3B8] shrink-0" />
      <input
        id="search-games-input"
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Search games by name or category"
        placeholder="Search games by name, category..."
        className="w-full bg-transparent border-none p-0 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8] focus:outline-none focus:ring-0"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          className="text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer shrink-0"
          aria-label="Clear search"
        >
          <X className="w-4 h-4" />
        </button>
      ) : (
        <kbd className="hidden sm:inline-block font-label text-xs px-2 py-0.5 rounded-[6px] bg-[#272E45] text-[#94A3B8] border border-[#283044] shrink-0">
          /
        </kbd>
      )}
    </div>
  );
};
