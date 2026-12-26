import React, { useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { sounds } from '../lib/audio';

export const SoundToggle: React.FC = () => {
  const [enabled, setEnabled] = useState<boolean>(() => sounds.isEnabled());

  const toggle = () => {
    const next = sounds.toggle();
    setEnabled(next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      title={enabled ? 'Mute sound effects' : 'Unmute sound effects'}
      aria-label="Toggle arcade sound effects"
      className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-[10px] bg-[#161A29]/65 backdrop-blur-md border border-[#283044] text-[#94A3B8] hover:border-[#FF6B00] hover:text-[#FF6B00] transition-colors focus:outline-none focus:ring-2 focus:ring-[#FF6B00]/50 cursor-pointer"
    >
      {enabled ? (
        <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 text-[#34D399]" />
      ) : (
        <VolumeX className="w-4 h-4 sm:w-5 sm:h-5" />
      )}
    </button>
  );
};
