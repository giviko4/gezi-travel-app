import React from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface GastroItem {
  id: string;
  label: string;
  icon: string;
}

const GASTRO_ITEMS: GastroItem[] = [
  { id: 'cheese_board', label: 'Georgian Cheese Board', icon: 'cheese' },
  { id: 'cold_cuts', label: 'Artisan Cold Cuts', icon: 'kebab_dining' },
  { id: 'dried_fruits', label: 'Dried Fruits & Nuts', icon: 'nutrition' },
  { id: 'shoti_bread', label: 'Fresh Shoti Bread', icon: 'bakery_dining' },
  { id: 'sweets', label: 'Traditional Sweets', icon: 'icecream' },
];

interface GastronomySelectionProps {
  selection: { category: string; note: string }[];
  onChange: (selection: { category: string; note: string }[]) => void;
  customDishes?: { id: string; name: string }[];
  onAddCustomDish: () => void;
  onRemoveCustomDish: (id: string) => void;
}

export const GastronomySelection: React.FC<GastronomySelectionProps> = ({ selection, onChange, customDishes = [], onAddCustomDish, onRemoveCustomDish }) => {
  const toggleItem = (id: string) => {
    const exists = selection.find(item => item.category === id);
    if (exists) {
      onChange(selection.filter(item => item.category !== id));
    } else {
      onChange([...selection, { category: id, note: '' }]);
    }
  };

  const updateNote = (id: string, note: string) => {
    onChange(selection.map(item => item.category === id ? { ...item, note: note.slice(0, 150) } : item));
  };

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <label className="text-[10px] font-black uppercase text-zinc-600 ml-1 tracking-[0.1em]">Gastronomy Items</label>
        <div className="grid grid-cols-2 gap-3">
          {GASTRO_ITEMS.map(item => {
            const isSelected = selection.find(s => s.category === item.id);
            return (
              <button
                key={item.id}
                onClick={() => toggleItem(item.id)}
                className={`h-24 rounded-[2rem] border transition-all flex flex-col items-center justify-center gap-2 ${
                  isSelected 
                    ? 'bg-white border-white text-black shadow-lg shadow-white/5' 
                    : 'bg-white/5 border-white/10 text-zinc-500 hover:border-white/20'
                }`}
              >
                <span className={`material-symbols-outlined text-lg ${isSelected ? 'text-black' : 'text-zinc-600'}`}>{item.icon}</span>
                <span className="text-[9px] font-black uppercase tracking-widest text-center px-2">{item.label}</span>
              </button>
            );
          })}

          {/* Custom Dishes Added */}
          {customDishes.map(dish => (
            <div 
              key={dish.id}
              className="h-24 rounded-[2rem] border border-white/10 bg-white/5 text-white flex flex-col items-center justify-center gap-1 relative overflow-hidden group hover:border-red-500/30 transition-all"
            >
              <span className="text-[8px] font-black uppercase tracking-wider text-primary absolute top-3 group-hover:hidden">Custom</span>
              <button 
                onClick={() => onRemoveCustomDish(dish.id)}
                className="absolute top-2 right-2 text-zinc-600 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"
              >
                <span className="material-symbols-outlined text-sm">close</span>
              </button>
              <span className="text-[10px] font-bold text-center px-4 leading-tight mt-2">{dish.name}</span>
            </div>
          ))}

          {/* Add Custom Dish Button */}
          <button
            onClick={onAddCustomDish}
            className="h-24 rounded-[2rem] border border-dashed border-white/10 bg-transparent text-zinc-500 hover:border-white/30 hover:text-white transition-all flex flex-col items-center justify-center gap-2 group"
          >
            <span className="material-symbols-outlined text-lg group-hover:scale-110 transition-transform">add_circle</span>
            <span className="text-[9px] font-black uppercase tracking-widest text-center px-2">Add Specific Dish</span>
          </button>
        </div>
      </div>

      <div className="space-y-4">
        <AnimatePresence>
          {selection.map(item => (
            <motion.div
              key={item.category}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white/5 p-5 rounded-[2rem] border border-white/10"
            >
              <label className="text-[10px] font-black uppercase text-zinc-500 mb-2 block">
                {GASTRO_ITEMS.find(i => i.id === item.category)?.label} - Note
              </label>
              <textarea
                value={item.note}
                onChange={(e) => updateNote(item.category, e.target.value)}
                placeholder="Served with..."
                className="w-full h-20 bg-black/40 border border-white/10 rounded-2xl p-4 text-sm font-medium text-white outline-none focus:border-white/20 resize-none"
                maxLength={150}
              />
              <p className="text-[9px] text-zinc-600 mt-2 text-right">{item.note.length}/150</p>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};
