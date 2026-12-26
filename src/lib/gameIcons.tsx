import React from 'react';

interface GameIconProps {
  gameId: string;
  fallback?: string;
  className?: string;
}

export const GameIcon: React.FC<GameIconProps> = ({ gameId, fallback = '🎮', className = 'w-6 h-6' }) => {
  switch (gameId) {
    case 'air-hockey':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <rect x="3" y="5" width="22" height="18" rx="4" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="9" cy="14" r="3" stroke="#FF6B00" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.25" />
          <circle cx="19" cy="14" r="2.2" fill="#34D399" />
        </svg>
      );
    case 'baseball-arcade':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M7 21L20 8" stroke="#FF6B00" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="19.5" cy="18.5" r="4" stroke="currentColor" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.18" />
        </svg>
      );
    case 'mini-golf':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M12 22V6L21 9.5L12 13" stroke="#FF6B00" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.25" />
          <circle cx="19" cy="20" r="2" fill="#34D399" />
        </svg>
      );
    case 'whack-a-mole':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M8 21C8 16.5 10.5 13 14 13C17.5 13 20 16.5 20 21" stroke="currentColor" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.18" />
          <path d="M15 7L22 11L19.5 14.5L12.5 10.5L15 7Z" stroke="#FF6B00" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.3" />
        </svg>
      );
    case 'archery-range':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <circle cx="14" cy="14" r="9" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="14" cy="14" r="5" stroke="#FF6B00" strokeWidth="1.75" />
          <circle cx="14" cy="14" r="1.8" fill="#FF6B00" />
        </svg>
      );
    case 'moonshot':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M14 4C17.5 7.5 18.5 12.5 17 18H11C9.5 12.5 10.5 7.5 14 4Z" stroke="currentColor" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.2" />
          <circle cx="14" cy="11.5" r="2" fill="#34D399" />
        </svg>
      );
    case 'cake-stack':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="18" width="18" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.2" />
          <rect x="8" y="11" width="12" height="5" rx="1.5" stroke="#FF6B00" strokeWidth="1.75" />
        </svg>
      );
    case 'flappy-rush':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M6 15C6 10.5 10 8 15 8C19 8 22 10.5 22 14.5C22 18.5 18.5 20 14 20C9.5 20 6 18 6 15Z" stroke="currentColor" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.22" />
          <path d="M22 13.5L25 14.5L22 16" stroke="#FF6B00" strokeWidth="1.75" />
        </svg>
      );
    case 'typing-rush':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <rect x="3.5" y="7" width="21" height="14" rx="2.5" stroke="currentColor" strokeWidth="1.75" />
          <path d="M10 18.5H18" stroke="#FF6B00" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'tank-trouble':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="13" width="14" height="9" rx="2" stroke="currentColor" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.2" />
          <path d="M16 11H24" stroke="#FF6B00" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'snake':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M6 19H14C15.6569 19 17 17.6569 17 16V12C17 10.3431 18.3431 9 20 9H22" stroke="#34D399" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="22" cy="9" r="2.2" fill="#FF6B00" />
        </svg>
      );
    case 'pong':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="6" width="2.5" height="9" rx="1" fill="currentColor" />
          <rect x="20.5" y="13" width="2.5" height="9" rx="1" fill="#FF6B00" />
          <circle cx="14" cy="14" r="2.2" fill="#FF6B00" />
        </svg>
      );
    case 'breakout':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="6" width="6" height="3" rx="0.8" fill="#FF6B00" />
          <rect x="11" y="6" width="6" height="3" rx="0.8" fill="#FF8C42" />
          <rect x="18" y="6" width="6" height="3" rx="0.8" fill="#FF6B00" />
          <rect x="9" y="21" width="10" height="2.5" rx="1.25" fill="currentColor" />
        </svg>
      );
    case 'formula-apex':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M11 6H17L18.5 11H21V15H18.5L17 22H11L9.5 15H7V11H9.5L11 6Z" stroke="currentColor" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.25" />
        </svg>
      );
    case 'retro-racing':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M6 22L10 6M22 22L18 6" stroke="currentColor" strokeWidth="1.5" opacity="0.5" />
          <rect x="9.5" y="13" width="9" height="7" rx="2" stroke="currentColor" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.3" />
        </svg>
      );
    case 'sudoku':
    case 'mini-sudoku':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="5" width="18" height="18" rx="2.5" stroke="currentColor" strokeWidth="1.75" />
          <rect x="11.5" y="11.5" width="5" height="5" fill="#FF6B00" fillOpacity="0.45" />
        </svg>
      );
    case 'queens':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M5 20L7 10L11.5 14L14 7L16.5 14L21 10L23 20H5Z" stroke="#FF6B00" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.25" />
        </svg>
      );
    case 'word-search':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <circle cx="12.5" cy="12.5" r="6.5" stroke="currentColor" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.15" />
          <path d="M17.5 17.5L22.5 22.5" stroke="#FF6B00" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'wordle':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="6" width="5.5" height="5.5" rx="1" stroke="#34D399" strokeWidth="1.5" fill="#34D399" fillOpacity="0.25" />
          <rect x="11.25" y="6" width="5.5" height="5.5" rx="1" stroke="#FF6B00" strokeWidth="1.5" fill="#FF6B00" fillOpacity="0.25" />
          <rect x="18.5" y="6" width="5.5" height="5.5" rx="1" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case '2048':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <rect x="4.5" y="4.5" width="8.5" height="8.5" rx="2" stroke="currentColor" strokeWidth="1.6" />
          <rect x="15" y="4.5" width="8.5" height="8.5" rx="2" stroke="#FF6B00" strokeWidth="1.6" fill="#FF6B00" fillOpacity="0.3" />
          <rect x="15" y="15" width="8.5" height="8.5" rx="2" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'block-stack':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="16" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.6" fill="#FF6B00" fillOpacity="0.3" />
          <rect x="11.5" y="16" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.6" fill="#FF6B00" fillOpacity="0.3" />
          <rect x="17" y="16" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.6" fill="#FF6B00" fillOpacity="0.3" />
          <rect x="11.5" y="10.5" width="5" height="5" rx="1" stroke="#FF6B00" strokeWidth="1.6" fill="#FF6B00" fillOpacity="0.45" />
          <rect x="11.5" y="5" width="5" height="5" rx="1" stroke="#34D399" strokeWidth="1.5" />
        </svg>
      );
    case 'minesweeper':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <circle cx="14" cy="14" r="5.5" stroke="currentColor" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.25" />
          <path d="M14 5V8M14 20V23M5 14H8M20 14H23" stroke="#FF6B00" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'memory':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="7" width="11" height="15" rx="2" stroke="currentColor" strokeWidth="1.75" />
          <rect x="12" y="5" width="11" height="15" rx="2" stroke="#FF6B00" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.22" />
        </svg>
      );
    case 'math-rush':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M8 6V12M5 9H11" stroke="#34D399" strokeWidth="2" strokeLinecap="round" />
          <path d="M6 17L10 21M10 17L6 21" stroke="#FF6B00" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'business-tycoon':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <rect x="4.5" y="9" width="19" height="13" rx="2.5" stroke="currentColor" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.18" />
          <circle cx="14" cy="15.5" r="2.5" stroke="#FF6B00" strokeWidth="1.6" />
        </svg>
      );
    case 'chess':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M9 22H19M10 19L11 13L8.5 11.5L10.5 7.5L14 6L18 8.5L16.5 13L18 19H10Z" stroke="currentColor" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.22" />
        </svg>
      );
    case 'checkers':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <ellipse cx="14" cy="17.5" rx="8" ry="4" stroke="currentColor" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.25" />
          <ellipse cx="14" cy="13.5" rx="8" ry="4" stroke="#FF6B00" strokeWidth="1.75" />
        </svg>
      );
    case 'ludo':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="5" width="18" height="18" rx="3.5" stroke="currentColor" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.15" />
          <circle cx="10" cy="10" r="1.5" fill="#FF6B00" />
          <circle cx="18" cy="10" r="1.5" fill="#34D399" />
          <circle cx="14" cy="14" r="1.5" fill="currentColor" />
        </svg>
      );
    case 'snakes-and-ladders':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M8 22V6M14 22V6M8 10H14M8 14H14M8 18H14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M18 21C21 19 17 15 20 12C22 10 21 7 19 6" stroke="#FF6B00" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'wallz':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="5" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="1.75" />
          <path d="M5 12H13V18M16 5V14H23" stroke="#FF6B00" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'connect-four':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <rect x="4.5" y="6" width="19" height="16" rx="2.5" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="9.5" cy="11" r="2" fill="#FF6B00" />
          <circle cx="14" cy="14" r="2" fill="#FF6B00" />
          <circle cx="9.5" cy="17" r="2" fill="#34D399" />
        </svg>
      );
    case 'dots-and-boxes':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <rect x="7" y="7" width="7" height="7" stroke="#FF6B00" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.25" />
          <circle cx="7" cy="7" r="1.7" fill="currentColor" />
          <circle cx="14" cy="14" r="1.7" fill="currentColor" />
          <circle cx="21" cy="21" r="1.7" fill="currentColor" />
        </svg>
      );
    case 'tic-tac-toe':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M6.5 6.5L10.5 10.5M10.5 6.5L6.5 10.5" stroke="#FF6B00" strokeWidth="2" strokeLinecap="round" />
          <circle cx="19.5" cy="19.5" r="2.5" stroke="#34D399" strokeWidth="2" />
        </svg>
      );
    case 'scribble':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M18.5 5.5L22.5 9.5L10.5 21.5H6.5V17.5L18.5 5.5Z" stroke="currentColor" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.22" />
        </svg>
      );
    case 'imposter':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M6 12C6 8.5 9.5 6 14 6C18.5 6 22 8.5 22 12V16C22 19.5 18.5 22 14 22C9.5 22 6 19.5 6 16V12Z" stroke="currentColor" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.18" />
          <rect x="9" y="10.5" width="10" height="4" rx="2" stroke="#FF6B00" strokeWidth="1.5" />
        </svg>
      );
    case 'psych':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M6 8H16V15C16 18 13.5 20.5 11 20.5C8.5 20.5 6 18 6 15V8Z" stroke="currentColor" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.2" />
          <path d="M12 10H22V17C22 20 19.5 22.5 17 22.5C14.5 22.5 12 20 12 17V10Z" stroke="#FF6B00" strokeWidth="1.75" fill="#090A0F" />
        </svg>
      );
    case 'rock-paper-scissors':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M9 14V8.5C9 7.67 9.67 7 10.5 7C11.33 7 12 7.67 12 8.5V13M12 13V7.5C12 6.67 12.67 6 13.5 6C14.33 6 15 6.67 15 7.5V13M15 13V8.5C15 7.67 15.67 7 16.5 7C17.33 7 18 7.67 18 8.5V14M9 14C7.9 14 7 14.9 7 16V17.5C7 20.54 9.46 23 12.5 23H15.5C18.54 23 21 20.54 21 17.5V12.5C21 11.67 20.33 11 19.5 11" stroke="#FF6B00" strokeWidth="1.75" strokeLinecap="round" fill="#FF6B00" fillOpacity="0.18" />
        </svg>
      );
    case 'reaction-test':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M15.5 4L8 15H14L12.5 24L20 13H14L15.5 4Z" stroke="#FF6B00" strokeWidth="1.75" strokeLinejoin="round" fill="#FF6B00" fillOpacity="0.3" />
        </svg>
      );
    case 'carrom':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="4" width="20" height="20" rx="3" stroke="currentColor" strokeWidth="1.75" fill="#FF6B00" fillOpacity="0.1" />
          <circle cx="7.5" cy="7.5" r="1.5" fill="#34D399" />
          <circle cx="20.5" cy="7.5" r="1.5" fill="#34D399" />
          <circle cx="7.5" cy="20.5" r="1.5" fill="#34D399" />
          <circle cx="20.5" cy="20.5" r="1.5" fill="#34D399" />
          <circle cx="14" cy="14" r="2.6" fill="#FF6B00" />
          <circle cx="14" cy="14" r="5" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2 2" />
        </svg>
      );
    default:
      return <span className="leading-none">{fallback}</span>;
  }
};
