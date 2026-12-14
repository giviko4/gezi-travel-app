import React from 'react';
import { useExpertRating } from '../src/hooks/useExpertRating';
import { useExchangeRate } from '../src/hooks/useExchangeRate';

interface ExpertCardProps {
  expert: {
    id: string;
    full_name: string;
    role: string;
    avatar_url: string;
    base_clients_count?: number;
    hourly_rate?: number;
    base_rating?: number;
    base_review_count?: number;
  };
  onClick: (id: string) => void;
}

const ExpertCard: React.FC<ExpertCardProps> = ({ expert, onClick }) => {
  const { convertPrice, currencySymbol, currency } = useExchangeRate();
  const { rating, reviewCount, loading } = useExpertRating(
    expert.id, 
    expert.base_rating, 
    expert.base_review_count
  );

  return (
    <div 
      onClick={() => onClick(expert.id)}
      className="w-72 flex-none bg-white dark:bg-zinc-900 rounded-[2.5rem] p-6 border border-zinc-200 dark:border-white/10 cursor-pointer active:scale-[0.98] transition-all hover:shadow-2xl hover:shadow-zinc-200/50 dark:hover:shadow-black/50 group flex flex-col shadow-sm"
    >
      {/* Avatar */}
      <div className="size-16 rounded-2xl overflow-hidden mb-4 border border-zinc-100 dark:border-white/10 shadow-sm bg-zinc-100 dark:bg-zinc-800">
        <img 
          src={expert.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(expert.full_name || 'Expert')}&background=random&color=fff`} 
          className="w-full h-full object-cover" 
          alt={expert.full_name} 
          referrerPolicy="no-referrer" 
        />
      </div>

      {/* Info */}
      <div className="mb-5">
        <h4 className="text-2xl font-bold text-zinc-900 dark:text-white tracking-tight leading-tight whitespace-nowrap overflow-hidden text-ellipsis">{expert.full_name}</h4>
        <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400 mt-1">
          {expert.role === 'Sommelier' ? 'Master Sommelier' : expert.role || 'Wine Expert'}
        </p>
      </div>

      {/* Stats Row */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl py-3.5 px-[3px] flex justify-between items-center mb-5 border border-zinc-100 dark:border-white/10 w-[calc(100%+5px)] -mx-[2.5px]">
        <div className="flex-1 flex flex-col items-center text-center">
          <span className="material-symbols-outlined text-[17px] text-zinc-900 dark:text-white mb-1.5 font-light">star</span>
          <span className="text-[7.5px] text-zinc-400 font-black tracking-widest uppercase">Rating</span>
          <span className="text-[12px] font-black text-zinc-900 dark:text-white leading-none">
            {loading ? '...' : rating.toFixed(1)}
          </span>
        </div>
        <div className="flex-1 flex flex-col items-center text-center">
          <span className="material-symbols-outlined text-[17px] text-zinc-900 dark:text-white mb-1.5 font-light">verified</span>
          <span className="text-[7.5px] text-zinc-400 font-black tracking-widest uppercase">Clients</span>
          <span className="text-[12px] font-black text-zinc-900 dark:text-white leading-none">
            {expert.base_clients_count || 0}
          </span>
        </div>
        <div className="flex-1 flex flex-col items-center text-center">
          <span className="material-symbols-outlined text-[17px] text-zinc-900 dark:text-white mb-1.5 font-light">payments</span>
          <span className="text-[7.5px] text-zinc-400 font-black tracking-widest uppercase">Price</span>
          <span className="text-[12px] font-black text-zinc-900 dark:text-white leading-none">
            {expert.hourly_rate ? (
              currency === 'GEL' 
              ? `${currencySymbol}${convertPrice(expert.hourly_rate).toFixed(0)}/hr`
              : `${currencySymbol}${convertPrice(expert.hourly_rate).toFixed(0)}/hr`
            ) : 'Inquire'}
          </span>
        </div>
      </div>

      {/* Action */}
      <button 
        className="w-[calc(100%+5px)] -mx-[2.5px] py-3.5 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 rounded-xl font-bold text-sm tracking-tight group-hover:scale-[1.02] active:scale-95 transition-all shadow-lg shadow-zinc-900/10 dark:shadow-none"
      >
        Get in Touch
      </button>
    </div>
  );
};

export default ExpertCard;
