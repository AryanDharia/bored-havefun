export interface RegionColor {
  id: number;
  name: string;
  bg: string;
  border: string;
  swatch: string;
  text: string;
}

// 10 distinct, dark-theme-friendly region colors with strong contrast for Queen & X markers
export const REGION_PALETTE: RegionColor[] = [
  {
    id: 0,
    name: 'Coral',
    bg: 'rgba(244, 63, 94, 0.34)',
    border: 'rgba(251, 113, 133, 0.55)',
    swatch: '#f43f5e',
    text: '#ffe4e6',
  },
  {
    id: 1,
    name: 'Amber',
    bg: 'rgba(245, 158, 11, 0.34)',
    border: 'rgba(251, 191, 36, 0.55)',
    swatch: '#f59e0b',
    text: '#fef3c7',
  },
  {
    id: 2,
    name: 'Emerald',
    bg: 'rgba(16, 185, 129, 0.34)',
    border: 'rgba(52, 211, 153, 0.55)',
    swatch: '#10b981',
    text: '#d1fae5',
  },
  {
    id: 3,
    name: 'Sky',
    bg: 'rgba(14, 165, 233, 0.34)',
    border: 'rgba(56, 189, 248, 0.55)',
    swatch: '#0ea5e9',
    text: '#e0f2fe',
  },
  {
    id: 4,
    name: 'Violet',
    bg: 'rgba(139, 92, 246, 0.36)',
    border: 'rgba(167, 139, 250, 0.58)',
    swatch: '#8b5cf6',
    text: '#ede9fe',
  },
  {
    id: 5,
    name: 'Fuchsia',
    bg: 'rgba(217, 70, 239, 0.32)',
    border: 'rgba(232, 121, 249, 0.55)',
    swatch: '#d946ef',
    text: '#fae8ff',
  },
  {
    id: 6,
    name: 'Teal',
    bg: 'rgba(20, 184, 166, 0.34)',
    border: 'rgba(45, 212, 191, 0.55)',
    swatch: '#14b8a6',
    text: '#ccfbf1',
  },
  {
    id: 7,
    name: 'Indigo',
    bg: 'rgba(99, 102, 241, 0.36)',
    border: 'rgba(129, 140, 248, 0.58)',
    swatch: '#6366f1',
    text: '#e0e7ff',
  },
  {
    id: 8,
    name: 'Lime',
    bg: 'rgba(132, 204, 22, 0.32)',
    border: 'rgba(163, 230, 53, 0.55)',
    swatch: '#84cc16',
    text: '#ecfccb',
  },
  {
    id: 9,
    name: 'Orange',
    bg: 'rgba(249, 115, 22, 0.36)',
    border: 'rgba(251, 146, 60, 0.58)',
    swatch: '#f97316',
    text: '#ffedd5',
  },
];

export function getRegionColor(regionId: number, palette?: number[]): RegionColor {
  if (regionId < 0) {
    return {
      id: -1,
      name: 'Unpainted',
      bg: 'rgba(30, 41, 59, 0.45)',
      border: 'rgba(71, 85, 105, 0.4)',
      swatch: '#334155',
      text: '#94a3b8',
    };
  }
  const colorIdx = palette && palette[regionId] !== undefined ? palette[regionId] : regionId;
  return REGION_PALETTE[((colorIdx % REGION_PALETTE.length) + REGION_PALETTE.length) % REGION_PALETTE.length];
}
