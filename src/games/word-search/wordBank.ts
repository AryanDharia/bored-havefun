import type { WordSearchDifficulty } from './types';

export interface WordTheme {
  name: string;
  words: string[];
}

export const DIFFICULTY_PRESETS: Record<
  WordSearchDifficulty,
  {
    label: string;
    gridSize: number;
    wordCount: number;
    allowDiagonal: boolean;
    allowBackward: boolean;
    hintsAllowed: number;
    scoreMultiplier: number;
    description: string;
  }
> = {
  easy: {
    label: 'Easy',
    gridSize: 8,
    wordCount: 6,
    allowDiagonal: false,
    allowBackward: false,
    hintsAllowed: 4,
    scoreMultiplier: 1,
    description: '8×8 • Forward horizontal & vertical'
  },
  medium: {
    label: 'Medium',
    gridSize: 10,
    wordCount: 8,
    allowDiagonal: true,
    allowBackward: false,
    hintsAllowed: 3,
    scoreMultiplier: 1.5,
    description: '10×10 • Includes diagonals'
  },
  hard: {
    label: 'Hard',
    gridSize: 12,
    wordCount: 11,
    allowDiagonal: true,
    allowBackward: true,
    hintsAllowed: 2,
    scoreMultiplier: 2,
    description: '12×12 • All 8 directions + backward'
  },
  expert: {
    label: 'Expert',
    gridSize: 14,
    wordCount: 14,
    allowDiagonal: true,
    allowBackward: true,
    hintsAllowed: 1,
    scoreMultiplier: 3,
    description: '14×14 • Dense 8-way grid & decoy letters'
  }
};

export const WORD_THEMES: WordTheme[] = [
  {
    name: 'Space & Cosmos',
    words: [
      'STAR', 'MOON', 'MARS', 'NOVA', 'ORBIT', 'COMET', 'SOLAR', 'PULSAR',
      'GALAXY', 'NEBULA', 'PLANET', 'ROCKET', 'SATURN', 'QUASAR', 'METEOR',
      'ECLIPSE', 'HORIZON', 'GRAVITY', 'ASTEROID', 'SUPERNOVA', 'TELESCOPE'
    ]
  },
  {
    name: 'Tech & Code',
    words: [
      'CODE', 'BYTE', 'NODE', 'DATA', 'CHIP', 'PIXEL', 'CLOUD', 'LINUX',
      'REACT', 'LOGIC', 'ARRAY', 'STACK', 'CACHE', 'TOKEN', 'BINARY',
      'ROUTER', 'SERVER', 'SCRIPT', 'BROWSER', 'NETWORK', 'COMPILER'
    ]
  },
  {
    name: 'Ocean & Sea',
    words: [
      'WAVE', 'REEF', 'TIDE', 'SEAL', 'KELP', 'CORAL', 'SHARK', 'WHALE',
      'SQUID', 'OCEAN', 'PEARL', 'ANCHOR', 'ISLAND', 'TRENCH', 'DOLPHIN',
      'OCTOPUS', 'CURRENT', 'TSUNAMI', 'SUBMARINE', 'SEAHORSE'
    ]
  },
  {
    name: 'Nature & Wild',
    words: [
      'PINE', 'LEAF', 'PEAK', 'RIVER', 'TRAIL', 'FROST', 'BLOOM', 'STORM',
      'CANYON', 'FOREST', 'GLACIER', 'MEADOW', 'VALLEY', 'SUMMIT', 'DESERT',
      'VOLCANO', 'MONSOON', 'WATERFALL', 'WILDERNESS', 'EVERGREEN'
    ]
  },
  {
    name: 'Arcade & Games',
    words: [
      'PLAY', 'JUMP', 'HERO', 'SCORE', 'LEVEL', 'QUEST', 'TURBO', 'COMBO',
      'ARENA', 'BOSS', 'CHEST', 'SWORD', 'SHIELD', 'ARCADE', 'PUZZLE',
      'VICTORY', 'JOYSTICK', 'HIGHSCORE', 'POWERUP', 'CHAMPION'
    ]
  },
  {
    name: 'World Cities',
    words: [
      'DELHI', 'TOKYO', 'PARIS', 'CAIRO', 'SEOUL', 'MILAN', 'DUBAI', 'MUMBAI',
      'LONDON', 'BERLIN', 'SYDNEY', 'MADRID', 'LISBON', 'PRAGUE', 'VIENNA',
      'TORONTO', 'NAIROBI', 'BANGKOK', 'REYKJAVIK', 'SINGAPORE'
    ]
  },
  {
    name: 'Science Lab',
    words: [
      'ATOM', 'CELL', 'GENE', 'ACID', 'LASER', 'PRISM', 'ORBIT', 'QUARK',
      'PROTON', 'PHOTON', 'ENZYME', 'CARBON', 'OXYGEN', 'PLASMA', 'FUSION',
      'NEUTRON', 'CRYSTAL', 'MOLECULE', 'SPECTRUM', 'CATALYST'
    ]
  },
  {
    name: 'Kitchen & Food',
    words: [
      'CAKE', 'SALT', 'MINT', 'CHEF', 'SPICE', 'ROAST', 'PASTA', 'CURRY',
      'OLIVE', 'MANGO', 'BREAD', 'HONEY', 'PEPPER', 'GARLIC', 'GINGER',
      'ALMOND', 'SAFFRON', 'ESPRESSO', 'CINNAMON', 'AVOCADO'
    ]
  }
];

export function pickRandomWordsForDifficulty(difficulty: WordSearchDifficulty): {
  themeName: string;
  words: string[];
} {
  const preset = DIFFICULTY_PRESETS[difficulty];
  const theme = WORD_THEMES[Math.floor(Math.random() * WORD_THEMES.length)];

  // Filter words that comfortably fit inside the difficulty grid
  const eligible = theme.words.filter(
    (w) => w.length >= 3 && w.length <= Math.min(preset.gridSize - 1, 12)
  );

  // Shuffle eligible words
  const shuffled = [...eligible];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return {
    themeName: theme.name,
    words: shuffled.slice(0, preset.wordCount)
  };
}
