
import React from 'react';
import { Plus, Minus, Users } from 'lucide-react';

interface GuestSelectorProps {
  adults: number;
  children: number;
  maxGuests: number;
  onChange: (adults: number, children: number) => void;
}

const GuestSelector: React.FC<GuestSelectorProps> = ({ adults, children, maxGuests, onChange }) => {
  const total = adults + children;

  const updateAdults = (val: number) => {
    const newVal = Math.max(1, adults + val);
    if (newVal + children <= maxGuests) {
      onChange(newVal, children);
    }
  };

  const updateChildren = (val: number) => {
    const newVal = Math.max(0, children + val);
    if (adults + newVal <= maxGuests) {
      onChange(adults, newVal);
    }
  };

  return (
    <div className="bg-white dark:bg-zinc-900/50 border border-zinc-100 dark:border-white/5 rounded-3xl p-4 shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-sm font-bold text-zinc-900 dark:text-white">Adults</h4>
          <p className="text-[10px] text-zinc-500">Age 13+</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => updateAdults(-1)}
            disabled={adults <= 1}
            className="size-8 rounded-full border border-zinc-200 dark:border-white/10 flex items-center justify-center text-zinc-500 disabled:opacity-30"
          >
            <Minus size={14} />
          </button>
          <span className="text-sm font-black text-zinc-900 dark:text-white w-4 text-center">{adults}</span>
          <button 
            onClick={() => updateAdults(1)}
            disabled={total >= maxGuests}
            className="size-8 rounded-full border border-zinc-200 dark:border-white/10 flex items-center justify-center text-zinc-500 disabled:opacity-30"
          >
            <Plus size={14} />
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-sm font-bold text-zinc-900 dark:text-white">Children</h4>
          <p className="text-[10px] text-zinc-500">Ages 2-12</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => updateChildren(-1)}
            disabled={children <= 0}
            className="size-8 rounded-full border border-zinc-200 dark:border-white/10 flex items-center justify-center text-zinc-500 disabled:opacity-30"
          >
            <Minus size={14} />
          </button>
          <span className="text-sm font-black text-zinc-900 dark:text-white w-4 text-center">{children}</span>
          <button 
            onClick={() => updateChildren(1)}
            disabled={total >= maxGuests}
            className="size-8 rounded-full border border-zinc-200 dark:border-white/10 flex items-center justify-center text-zinc-500 disabled:opacity-30"
          >
            <Plus size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default GuestSelector;
