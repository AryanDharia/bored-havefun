import React from 'react';
import type { MoleType } from './types';

interface MoleSvgProps {
  type: MoleType;
  hit: boolean;
}

export const MoleArtwork: React.FC<MoleSvgProps> = ({ type, hit }) => {
  if (type === 'bomb') {
    return (
      <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_4px_10px_rgba(239,68,68,0.45)]" aria-hidden="true">
        {/* Fuse & spark */}
        <path d="M50 18 Q56 8 64 11" fill="none" stroke="#d97706" strokeWidth="4" strokeLinecap="round" />
        <circle cx="66" cy="11" r="6" fill="#fef08a" className={hit ? '' : 'animate-pulse'} />
        <circle cx="66" cy="11" r="3" fill="#ef4444" />
        {/* Cap rim */}
        <rect x="40" y="17" width="20" height="8" rx="3" fill="#475569" stroke="#0f172a" strokeWidth="2.5" />
        {/* Body */}
        <ellipse cx="50" cy="62" rx="32" ry="37" fill={hit ? '#7f1d1d' : '#1e293b'} stroke="#0f172a" strokeWidth="3.5" />
        {/* Metallic highlight */}
        <ellipse cx="37" cy="44" rx="7" ry="12" fill="rgba(255,255,255,0.14)" transform="rotate(-18 37 44)" />
        {/* Warning visor eyes */}
        {hit ? (
          <g stroke="#fca5a5" strokeWidth="4" strokeLinecap="round">
            <line x1="31" y1="49" x2="43" y2="61" />
            <line x1="43" y1="49" x2="31" y2="61" />
            <line x1="57" y1="49" x2="69" y2="61" />
            <line x1="69" y1="49" x2="57" y2="61" />
          </g>
        ) : (
          <g>
            <polygon points="30,50 45,55 30,60" fill="#ef4444" />
            <polygon points="70,50 55,55 70,60" fill="#ef4444" />
          </g>
        )}
        {/* Hazard stripe collar */}
        <rect x="24" y="72" width="52" height="10" rx="4" fill="#facc15" stroke="#0f172a" strokeWidth="2.5" />
        <path d="M32 72 L27 82 M44 72 L39 82 M56 72 L51 82 M68 72 L63 82" stroke="#0f172a" strokeWidth="3.5" />
        {/* Skull/danger mark */}
        <path d="M50 61 L55 68 L45 68 Z" fill="#f87171" />
      </svg>
    );
  }

  const palette =
    type === 'golden'
      ? {
          fur: '#f59e0b',
          furDark: '#b45309',
          furLight: '#fde68a',
          snout: '#fef3c7',
          nose: '#d97706',
          earInner: '#fcd34d',
          cheek: 'rgba(254, 240, 138, 0.7)',
          glow: 'drop-shadow-[0_0_14px_rgba(251,191,36,0.75)]',
        }
      : type === 'fast'
        ? {
            fur: '#0284c7',
            furDark: '#0c4a6e',
            furLight: '#7dd3fc',
            snout: '#e0f2fe',
            nose: '#0ea5e9',
            earInner: '#38bdf8',
            cheek: 'rgba(125, 211, 252, 0.55)',
            glow: 'drop-shadow-[0_0_12px_rgba(56,189,248,0.65)]',
          }
        : {
            fur: '#8b5a3c',
            furDark: '#5c3822',
            furLight: '#b9835f',
            snout: '#f0cbb0',
            nose: '#f472b6',
            earInner: '#d89b82',
            cheek: 'rgba(244, 114, 182, 0.45)',
            glow: 'drop-shadow-[0_4px_8px_rgba(0,0,0,0.5)]',
          };

  return (
    <svg viewBox="0 0 100 100" className={`w-full h-full ${palette.glow}`} aria-hidden="true">
      {/* Golden crown / sparkles */}
      {type === 'golden' && (
        <g>
          <polygon
            points="35,24 41,10 50,19 59,10 65,24"
            fill="#fef08a"
            stroke="#92400e"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="20" cy="24" r="3" fill="#fef9c3" className="animate-pulse" />
          <circle cx="80" cy="28" r="2.5" fill="#fef9c3" className="animate-pulse" />
        </g>
      )}

      {/* Ears */}
      <circle cx="27" cy="34" r="10" fill={palette.furDark} stroke="#1f130a" strokeWidth="2.8" />
      <circle cx="27" cy="34" r="5" fill={palette.earInner} />
      <circle cx="73" cy="34" r="10" fill={palette.furDark} stroke="#1f130a" strokeWidth="2.8" />
      <circle cx="73" cy="34" r="5" fill={palette.earInner} />

      {/* Main plump body */}
      <ellipse cx="50" cy="64" rx="31" ry="40" fill={palette.fur} stroke="#1f130a" strokeWidth="3.2" />
      {/* Crown highlight */}
      <ellipse cx="42" cy="36" rx="14" ry="8" fill={palette.furLight} opacity="0.4" />

      {/* Fast Mole speed headband */}
      {type === 'fast' && (
        <g>
          <path d="M21 38 Q50 30 79 38 L79 44 Q50 36 21 44 Z" fill="#facc15" stroke="#0c4a6e" strokeWidth="2" />
          <path d="M77 39 L92 31 M78 43 L94 40" stroke="#facc15" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}

      {/* Eyes */}
      {hit ? (
        <g stroke="#1f130a" strokeWidth="3.6" strokeLinecap="round">
          <line x1="33" y1="45" x2="43" y2="55" />
          <line x1="43" y1="45" x2="33" y2="55" />
          <line x1="57" y1="45" x2="67" y2="55" />
          <line x1="67" y1="45" x2="57" y2="55" />
          {/* Dizzy stars */}
          <circle cx="28" cy="20" r="3" fill="#fde047" />
          <circle cx="72" cy="18" r="2.5" fill="#fde047" />
        </g>
      ) : (
        <g>
          <circle cx="37" cy="49" r="5.5" fill="#111827" />
          <circle cx="35.2" cy="47.2" r="2" fill="#ffffff" />
          <circle cx="63" cy="49" r="5.5" fill="#111827" />
          <circle cx="61.2" cy="47.2" r="2" fill="#ffffff" />
        </g>
      )}

      {/* Rosy cheeks */}
      <ellipse cx="28" cy="60" rx="6" ry="3.5" fill={palette.cheek} />
      <ellipse cx="72" cy="60" rx="6" ry="3.5" fill={palette.cheek} />

      {/* Snout */}
      <ellipse cx="50" cy="63" rx="18" ry="12" fill={palette.snout} stroke="#1f130a" strokeWidth="2.4" />
      {/* Whiskers */}
      <g stroke="#1f130a" strokeWidth="2" strokeLinecap="round">
        <line x1="20" y1="62" x2="33" y2="63" />
        <line x1="22" y1="68" x2="33" y2="66" />
        <line x1="67" y1="63" x2="80" y2="62" />
        <line x1="67" y1="66" x2="78" y2="68" />
      </g>
      {/* Nose */}
      <ellipse cx="50" cy="58" rx="7" ry="4.8" fill={palette.nose} stroke="#1f130a" strokeWidth="2" />
      <ellipse cx="48" cy="56.5" rx="2.2" ry="1.2" fill="rgba(255,255,255,0.65)" />

      {/* Mouth / buck teeth */}
      {!hit ? (
        <g>
          <path d="M42 66 Q50 72 58 66" fill="none" stroke="#1f130a" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="46.5" y="67" width="3.2" height="4.2" rx="1" fill="#ffffff" stroke="#1f130a" strokeWidth="1" />
          <rect x="50.3" y="67" width="3.2" height="4.2" rx="1" fill="#ffffff" stroke="#1f130a" strokeWidth="1" />
        </g>
      ) : (
        <ellipse cx="50" cy="69" rx="5" ry="3.2" fill="#7f1d1d" stroke="#1f130a" strokeWidth="1.8" />
      )}

      {/* Little front paws gripping hole rim */}
      <g>
        <ellipse cx="27" cy="88" rx="9" ry="5.5" fill={palette.furDark} stroke="#1f130a" strokeWidth="2.4" />
        <ellipse cx="73" cy="88" rx="9" ry="5.5" fill={palette.furDark} stroke="#1f130a" strokeWidth="2.4" />
      </g>
    </svg>
  );
};

export const HoleLegendIcon: React.FC<{ type: MoleType }> = ({ type }) => (
  <div className="w-7 h-7 shrink-0">
    <MoleArtwork type={type} hit={false} />
  </div>
);
