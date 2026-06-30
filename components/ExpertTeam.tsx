
import React from 'react';
import { useExchangeRate } from '../src/hooks/useExchangeRate';

export interface Expert {
  id: string;
  name: string;
  expertise: string;
  avatar: string;
  isVerified?: boolean;
  base_clients_count?: number;
  hourly_rate?: number;
}

interface ExpertTeamProps {
  leadExpert: Expert & { description: string };
  team: Expert[];
  onExpertClick: (id: string) => void;
}

const ExpertTeam: React.FC<ExpertTeamProps> = ({ leadExpert, team, onExpertClick }) => {
  const { convertPrice, currencySymbol, currency } = useExchangeRate();

  const formatHourlyRate = (rate?: number) => {
    if (!rate || rate === 0) return 'Inquire for price';
    const converted = convertPrice(rate).toFixed(0);
    const isGEL = currency === 'GEL';
    return isGEL ? `${currencySymbol}${converted}/hr` : `${currencySymbol}${converted}/hr (Approx)`;
  };

  return (
    <section className="mt-12 mb-16">
      <div className="px-6 mb-6">
        <h3 className="text-xl font-black tracking-tight text-white">Expert Team</h3>
      </div>
      
      <div className="flex overflow-x-auto no-scrollbar gap-4 px-6 pb-4 snap-x">
        {/* Lead Curator Card */}
        <div 
          onClick={() => onExpertClick(leadExpert.id)}
          className="w-80 flex-none bg-[#1C1C1E] rounded-[2rem] p-6 border border-white/5 relative cursor-pointer snap-start active:scale-[0.98] transition-all group overflow-hidden"
        >
          {/* Subtle background glow */}
          <div className="absolute -top-24 -right-24 size-48 bg-primary/10 blur-[60px] rounded-full group-hover:bg-primary/20 transition-all duration-700"></div>
          
          <div className="absolute top-4 right-4 bg-amber-500/10 text-amber-500 px-3 py-1 rounded-full flex items-center gap-1 border border-amber-500/20 backdrop-blur-md">
            <span className="material-symbols-outlined text-[14px] fill-1">crown</span>
            <span className="text-[9px] font-black uppercase tracking-[0.1em]">Head Curator</span>
          </div>
          
          <div className="flex items-center gap-5 mb-6">
            <div className="size-20 rounded-[1.5rem] overflow-hidden border border-white/10 shadow-2xl">
              <img src={leadExpert.avatar} className="w-full h-full object-cover" alt={leadExpert.name} referrerPolicy="no-referrer" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-1.5 mb-1">
                <h4 className="text-xl font-black text-white tracking-tight">{leadExpert.name}</h4>
              </div>
              <p className="text-[10px] text-primary font-black uppercase tracking-widest">{leadExpert.expertise}</p>
              <div className="flex flex-col gap-1 mt-1">
                {leadExpert.base_clients_count !== undefined && leadExpert.base_clients_count > 0 && (
                  <span className="text-[9px] font-black text-white/40 uppercase tracking-widest">{leadExpert.base_clients_count} Clients</span>
                )}
                <span className="text-[10px] font-black text-primary uppercase tracking-widest">
                  {formatHourlyRate(leadExpert.hourly_rate)}
                </span>
              </div>
            </div>
          </div>
          
          <div className="relative">
            <span className="material-symbols-outlined text-zinc-700 absolute -top-2 -left-1 text-2xl opacity-50">format_quote</span>
            <p className="text-sm text-zinc-400 leading-relaxed pl-6 italic font-medium">
              {leadExpert.description}
            </p>
          </div>
        </div>

        {/* Team Carousel */}
        {team.map((member) => (
          <div 
            key={member.id}
            onClick={() => onExpertClick(member.id)}
            className="w-44 flex-none bg-[#1C1C1E] rounded-2xl p-5 border border-white/5 cursor-pointer snap-start active:scale-[0.98] transition-all hover:bg-[#252527] group"
          >
            <div className="flex flex-col items-center text-center">
              <div className="size-14 rounded-full overflow-hidden mb-4 relative p-0.5 bg-gradient-to-tr from-white/5 to-white/20 group-hover:from-primary/20 group-hover:to-primary/40 transition-all">
                <img src={member.avatar} className="w-full h-full object-cover rounded-full" alt={member.name} referrerPolicy="no-referrer" />
                {member.isVerified && (
                  <div className="absolute -bottom-0.5 -right-0.5 bg-white rounded-full size-5 flex items-center justify-center border-2 border-[#1C1C1E] shadow-lg">
                    <span className="material-symbols-outlined text-primary text-[12px] font-black fill-1">check</span>
                  </div>
                )}
              </div>
              <h4 className="text-sm font-black text-white mb-1 group-hover:text-primary transition-colors">{member.name}</h4>
              <p className="text-[9px] text-zinc-500 font-bold uppercase tracking-widest">{member.expertise}</p>
              
              <div className="flex flex-col gap-1 mt-1">
                {member.base_clients_count !== undefined && member.base_clients_count > 0 && (
                  <p className="text-[8px] font-black text-white/40 uppercase tracking-widest">{member.base_clients_count} Clients</p>
                )}
                <p className="text-[9px] font-black text-primary uppercase tracking-widest">
                  {formatHourlyRate(member.hourly_rate)}
                </p>
              </div>

              <div className="mt-4 w-full h-px bg-white/5"></div>
              <div className="mt-3 flex items-center gap-1 text-[8px] font-black text-zinc-600 uppercase tracking-tighter">
                <span>View Profile</span>
                <span className="material-symbols-outlined text-[10px]">arrow_forward</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default ExpertTeam;
