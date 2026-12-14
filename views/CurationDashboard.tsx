import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Star, Check, X, Filter, Clock } from 'lucide-react';

type Tour = {
  id: string;
  title: string;
  sommelier: string;
  dateUploaded: string;
  status: 'pending' | 'approved' | 'rejected';
  isPick: boolean;
  thumbnail: string;
};

const initialTours: Tour[] = [
  { id: '1', title: 'Qvevri Heritage Tour', sommelier: 'Lasha Kereselidze', dateUploaded: '2026-03-10', status: 'pending', isPick: false, thumbnail: 'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?auto=format&fit=crop&q=80&w=200' },
  { id: '2', title: 'Mountain Vineyards', sommelier: 'Nino Bakradze', dateUploaded: '2026-03-12', status: 'approved', isPick: true, thumbnail: 'https://images.unsplash.com/photo-1506377247377-2a5b3b414ebb?auto=format&fit=crop&q=80&w=200' },
  { id: '3', title: 'Modern Winery Visit', sommelier: 'Giorgi M.', dateUploaded: '2026-03-13', status: 'pending', isPick: false, thumbnail: 'https://images.unsplash.com/photo-1586335284430-107058133526?auto=format&fit=crop&q=80&w=200' },
];

export const CurationDashboard: React.FC = () => {
  const [tours, setTours] = useState<Tour[]>(initialTours);
  const [filterPending, setFilterPending] = useState(false);

  const toggleStatus = (id: string, status: 'approved' | 'rejected') => {
    setTours(prev => prev.map(t => t.id === id ? { ...t, status } : t));
  };

  const togglePick = (id: string) => {
    setTours(prev => prev.map(t => t.id === id ? { ...t, isPick: !t.isPick } : t));
  };

  const filteredTours = filterPending ? tours.filter(t => t.status === 'pending') : tours;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white p-6 font-sans">
      <header className="mb-8 flex items-center justify-between">
        <h1 className="text-2xl font-black tracking-tight">Sommelier Board - Quality Control</h1>
        <button 
          onClick={() => setFilterPending(!filterPending)}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${filterPending ? 'bg-[#14b8a6] text-white' : 'bg-zinc-900 text-zinc-400 hover:text-white'}`}
        >
          <Filter size={16} />
          {filterPending ? 'Showing Pending' : 'Show All'}
        </button>
      </header>

      <div className="space-y-4">
        {filteredTours.map((tour) => (
          <motion.div
            key={tour.id}
            layout
            className={`p-4 rounded-2xl border-2 bg-zinc-900/50 flex items-center gap-4 ${tour.isPick ? 'border-[#14b8a6]' : 'border-zinc-800'}`}
          >
            <img src={tour.thumbnail} alt={tour.title} className="size-16 rounded-xl object-cover" />
            
            <div className="flex-1">
              <h3 className="font-bold text-lg">{tour.title}</h3>
              <p className="text-sm text-zinc-400">{tour.sommelier} • {tour.dateUploaded}</p>
            </div>

            <div className="flex items-center gap-2">
              <button 
                onClick={() => toggleStatus(tour.id, 'approved')}
                className={`p-2 rounded-full ${tour.status === 'approved' ? 'bg-green-500/20 text-green-500' : 'bg-zinc-800 text-zinc-500 hover:text-green-500'}`}
              >
                <Check size={20} />
              </button>
              <button 
                onClick={() => toggleStatus(tour.id, 'rejected')}
                className={`p-2 rounded-full ${tour.status === 'rejected' ? 'bg-red-500/20 text-red-500' : 'bg-zinc-800 text-zinc-500 hover:text-red-500'}`}
              >
                <X size={20} />
              </button>
              
              <div className="h-8 w-px bg-zinc-800 mx-2" />

              <button 
                onClick={() => togglePick(tour.id)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-bold transition-all ${tour.isPick ? 'bg-[#14b8a6]/20 text-[#14b8a6]' : 'bg-zinc-800 text-zinc-500 hover:text-[#14b8a6]'}`}
              >
                <Star size={16} className={tour.isPick ? 'fill-[#14b8a6]' : ''} />
                Sommelier's Pick
              </button>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};
