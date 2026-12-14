import React from 'react';
import { ChevronRight } from 'lucide-react';

interface RideSectionProps {
  title: string;
  subtitle: string;
  items: any[];
  onRideClick: (id: string) => void;
}

const RideSection: React.FC<RideSectionProps> = ({ title, subtitle, items, onRideClick }) => {
  return (
    <section>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-black text-zinc-900 dark:text-white tracking-tight">{title}</h2>
          <p className="text-xs font-medium text-zinc-500">{subtitle}</p>
        </div>
      </div>
      <div className="flex overflow-x-auto no-scrollbar gap-4 -mx-6 pb-4">
        <div className="flex-none w-6" />
        {items.map((ride) => (
          <div key={ride.id} onClick={() => onRideClick(ride.id)} className="min-w-[280px] bg-white dark:bg-zinc-900 rounded-[2.5rem] overflow-hidden border border-zinc-200 dark:border-white/5 shadow-sm cursor-pointer">
            <img src={ride.image} className="w-full h-48 object-cover" alt={ride.model} />
            <div className="p-6">
              <h3 className="text-base font-black text-zinc-900 dark:text-white">{ride.model}</h3>
              <p className="text-xs text-zinc-500">{ride.class}</p>
            </div>
          </div>
        ))}
        <div className="flex-none w-6" />
      </div>
    </section>
  );
};

export default RideSection;
