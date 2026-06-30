import React from 'react';
import { motion } from 'framer-motion';
import { useLanguage } from '../contexts/LanguageContext';

export interface WineItem {
  id: string;
  name: string;
  year: string;
  type: 'RED' | 'AMBER' | 'WHITE' | 'ROSE';
  color: 'Red' | 'Amber' | 'White' | 'Rosé';
  region: string;
  method: string;
  abv: string;
  notes: string;
  body: number; // 1 to 5
}

interface WineSelectionProps {
  wines?: WineItem[];
}

const WineSelection: React.FC<WineSelectionProps> = ({ wines }) => {
  const { t } = useLanguage();
  const getTypeColor = (type: string) => {
    switch (type) {
      case 'RED': return '#ef4444'; // Red 500
      case 'AMBER': return '#f59e0b'; // Amber 500
      case 'WHITE': return '#fde047'; // Yellow 300
      case 'ROSE': return '#fb7185'; // Rose 400
      default: return '#ffffff';
    }
  };

  const BodyIndicator = ({ level }: { level: number }) => {
    return (
      <div className="flex items-center gap-1 mt-2">
        <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider mr-1">{t('tour_wine_body')}:</span>
        <div className="flex gap-0.5">
          {[1, 2, 3, 4, 5].map((dot) => (
            <span 
              key={dot} 
              className={`text-[10px] leading-none ${dot <= level ? 'text-zinc-600 dark:text-zinc-300' : 'text-zinc-200 dark:text-zinc-800'}`}
            >
              {dot <= level ? '●' : '○'}
            </span>
          ))}
        </div>
      </div>
    );
  };

  if (!wines || wines.length === 0) return null;

  return (
    <section className="py-8">
      <div className="mb-6">
        <h2 className="text-zinc-900 dark:text-white font-black text-xl mb-1">{t('tour_wine_tasting_flight')}</h2>
        <p className="text-zinc-500 dark:text-zinc-400 text-xs">
          {t('tour_wine_tasting_desc')}
        </p>
      </div>

      <div className="divide-y divide-zinc-100 dark:divide-white/5">
        {wines.map((wine, index) => (
          <motion.div
            key={wine.id || `wine-${index}`}
            whileHover={{ backgroundColor: 'rgba(128, 128, 128, 0.05)' }}
            className="py-6 flex items-start gap-4 transition-colors cursor-default group px-2 -mx-2 rounded-xl"
          >
            {/* Left Side: Visual Type */}
            <div className="mt-1">
              <span 
                className="material-symbols-outlined text-2xl" 
                style={{ color: getTypeColor(wine.type) }}
              >
                wine_bar
              </span>
            </div>

            {/* Content Section */}
            <div className="flex-1 space-y-1">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-zinc-900 dark:text-white">{wine.name}</h3>
              </div>
              
              <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                <span>{wine.region}</span>
                <span className="text-zinc-300 dark:text-zinc-700">&middot;</span>
                <span className="text-teal-600 dark:text-teal-400 font-medium">{wine.year}</span>
                <span className="text-zinc-300 dark:text-zinc-700">&middot;</span>
                <span>{wine.method}</span>
                <span className="text-zinc-300 dark:text-zinc-700">&middot;</span>
                <span>{wine.abv}{wine.abv && !wine.abv.toString().includes('%') ? '%' : ''}</span>
              </div>

              <p className="text-zinc-600 dark:text-zinc-400 text-xs italic leading-relaxed mt-2">
                "{wine.notes}"
              </p>

              <BodyIndicator level={wine.body} />
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
};

export default WineSelection;
