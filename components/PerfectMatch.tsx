import React from 'react';
import { motion } from 'framer-motion';
import { useLanguage } from '../contexts/LanguageContext';

interface PerfectMatchProps {
  type: 'gastro' | 'sommelier';
  onAction: () => void;
  recommendation?: string;
}

const PerfectMatch: React.FC<PerfectMatchProps> = ({ type, onAction, recommendation }) => {
  const { t } = useLanguage();
  const isGastro = type === 'gastro';
  
  const defaultQuote = isGastro 
    ? t('tour_perfect_pairing_gastro_quote')
    : t('tour_perfect_pairing_sommelier_quote');

  const config = {
    title: t('tour_perfect_pairing_title'),
    quote: recommendation || defaultQuote,
    icon: isGastro ? 'wine_bar' : 'restaurant',
    actionText: isGastro ? t('tour_perfect_pairing_gastro_btn') : t('tour_perfect_pairing_sommelier_btn'),
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="mx-6 my-12 p-8 rounded-[20px] border border-white/10 bg-zinc-900/40 backdrop-blur-md flex flex-col items-center text-center"
    >
      {/* Elegant Icon at Top */}
      <div className="mb-4 text-amber-500">
        <span className="material-symbols-outlined text-2xl">
          {config.icon}
        </span>
      </div>

      {/* Header Tag */}
      <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.2em] mb-2">
        {t('tour_expert_recommendation')}
      </span>

      {/* Title */}
      <h3 className="text-white font-bold text-xl tracking-tight mb-4">
        {config.title}
      </h3>
      
      {/* Quote Text */}
      <p className="text-zinc-400 text-sm font-light leading-relaxed italic mb-6 max-w-[280px]">
        "{config.quote}"
      </p>
      
      {/* Action Button */}
      <button 
        onClick={onAction}
        className="text-primary text-xs font-bold uppercase tracking-widest hover:opacity-80 transition-opacity flex items-center gap-2"
      >
        {config.actionText}
      </button>
    </motion.div>
  );
};

export default PerfectMatch;
