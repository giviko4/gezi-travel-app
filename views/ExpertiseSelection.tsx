
import React, { useState } from 'react';
import { motion } from 'motion/react';

interface ExpertiseSelectionProps {
  onBack: () => void;
  onContinue: (expertise: 'sommelier' | 'gastro_guide' | 'general') => void;
}

const ExpertiseSelection: React.FC<ExpertiseSelectionProps> = ({ onBack, onContinue }) => {
  const options = [
    {
      id: 'sommelier',
      icon: 'wine_bar',
      label: 'Professional Sommelier / Wine Expert 🍷',
      description: 'For certified wine masters and cellar tour experts.',
      iconColor: 'text-[#800020]', // Burgundy
    },
    {
      id: 'gastro_guide',
      icon: 'restaurant',
      label: 'Gastro Guide 🍽️',
      description: 'For culinary experts and food tour guides.',
      iconColor: 'text-[#e11d48]', // Rose
    },
    {
      id: 'general',
      icon: 'account_balance', // Museum/Landmark icon
      label: 'General Guide (კულტურა, ისტორია)',
      description: 'For experts in Georgian history, culture, and sightseeing.',
      iconColor: 'text-[#14b8a6]', // Teal
    }
  ];

  const [selected, setSelected] = useState<string | null>(null);

  return (
    <div className="fixed inset-0 bg-[#0a0a0a] text-white p-6 z-50 flex flex-col animate-view-open overflow-hidden">
      {/* Header */}
      <header className="mb-6 pt-4">
        <button 
          onClick={onBack}
          className="size-10 rounded-xl flex items-center justify-center bg-zinc-900 border border-white/10 text-white mb-6 active:scale-90 transition-all"
        >
          <span className="material-symbols-outlined text-xl">arrow_back</span>
        </button>
        <h1 className="text-2xl font-bold text-white mb-1">Choose Your Path</h1>
        <p className="text-zinc-400 text-xs font-medium">Select the role that best describes your expertise.</p>
      </header>

      {/* Selection Cards */}
      <div className="space-y-3">
        {options.map((option) => (
          <motion.button
            key={option.id}
            onClick={() => {
              setSelected(option.id);
              onContinue(option.id as any);
            }}
            whileTap={{ scale: 0.97 }}
            className={`w-full p-4 bg-[#1c1c1e] rounded-2xl border transition-colors text-left flex items-center gap-4 ${
              selected === option.id
                ? 'border-primary' 
                : 'border-white/5'
            }`}
          >
            <div className={`size-12 rounded-xl bg-black/40 flex items-center justify-center shrink-0 ${option.iconColor}`}>
              <span className="material-symbols-outlined text-2xl">{option.icon}</span>
            </div>
            <div className="flex-1">
              <h3 className="text-base font-bold text-white mb-0.5">{option.label}</h3>
              <p className="text-zinc-500 text-[11px] leading-tight line-clamp-2">{option.description}</p>
            </div>
            <span className="material-symbols-outlined text-zinc-600 text-sm">chevron_right</span>
          </motion.button>
        ))}
      </div>
    </div>
  );
};

export default ExpertiseSelection;
