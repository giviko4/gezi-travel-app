import React, { useState, useEffect } from 'react';
import { Search, Eye, Star, Check, X, Shield } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from '../../../supabase';
import { Tour } from '../../../types';

// --- Components ---

const Toggle = ({ active, onToggle, activeColor = "bg-teal-500" }: { active: boolean, onToggle: () => void, activeColor?: string }) => (
  <button
    onClick={onToggle}
    className={`w-10 h-5 rounded-full relative transition-all duration-300 ${active ? activeColor + ' shadow-lg shadow-teal-500/20' : 'bg-zinc-800'}`}
  >
    <div className={`absolute top-1 size-3 bg-white rounded-full transition-all duration-300 ${active ? 'left-6' : 'left-1'}`} />
  </button>
);

interface TourCardProps {
  tour: Tour;
  onToggleVisibility: () => Promise<void>;
  onToggleExclusive: () => Promise<void>;
  onToggleTrusted: () => Promise<void>;
  onPreview: () => void;
}

const TourCard: React.FC<TourCardProps> = ({ tour, onToggleVisibility, onToggleExclusive, onToggleTrusted, onPreview }) => {
  return (
    <motion.div 
      layout
      className="bg-zinc-900/40 border border-white/5 rounded-2xl p-6 flex items-center justify-between hover:border-white/10 transition-colors group"
    >
      <div className="flex items-center gap-4">
        <div className="relative">
            <img src={tour.image} alt={tour.title} className="w-20 h-20 rounded-xl object-cover border border-white/5" referrerPolicy="no-referrer" />
            {tour.status === 'published' && (
                <div className="absolute -top-1 -right-1 size-3 bg-teal-500 rounded-full border-2 border-zinc-900 shadow-lg" />
            )}
        </div>
        <div>
          <h3 className="text-lg font-bold text-white group-hover:text-teal-500 transition-colors">{tour.title}</h3>
          <div className="flex items-center gap-2 mt-1">
            <p className="text-sm text-zinc-500">{tour.guideName}</p>
            <span className="size-1 rounded-full bg-zinc-700" />
            <p className="text-sm text-zinc-500">{tour.category}</p>
          </div>
        </div>
      </div>
      
      <div className="flex items-center gap-8">
        <div className="flex flex-col items-center gap-2">
          <span className="text-[10px] uppercase tracking-widest text-zinc-500 font-black">Visibility</span>
          <Toggle active={tour.status === 'published'} onToggle={onToggleVisibility} />
        </div>
        
        <div className="flex flex-col items-center gap-2">
          <span className="text-[10px] uppercase tracking-widest text-zinc-500 font-black">Exclusive</span>
          <button 
            onClick={onToggleExclusive}
            className={`p-2 rounded-xl transition-all duration-300 ${tour.is_exclusive ? 'text-amber-500 bg-amber-500/10 shadow-lg shadow-amber-500/5' : 'text-zinc-600 hover:text-zinc-400 bg-zinc-800/50'}`}
          >
            <Star size={18} strokeWidth={1.5} fill={tour.is_exclusive ? "currentColor" : "none"} />
          </button>
        </div>

        <div className="flex flex-col items-center gap-2">
          <span className="text-[10px] uppercase tracking-widest text-zinc-500 font-black">Trust Choice</span>
          <button 
            onClick={onToggleTrusted}
            className={`p-2 rounded-xl transition-all duration-300 ${tour.is_trusted ? 'text-teal-500 bg-teal-500/10 shadow-lg shadow-teal-500/5' : 'text-zinc-600 hover:text-zinc-400 bg-zinc-800/50'}`}
          >
            <Shield size={18} strokeWidth={1.5} fill={tour.is_trusted ? "currentColor" : "none"} />
          </button>
        </div>

        <button 
          onClick={onPreview}
          className="px-6 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-white text-sm font-bold rounded-xl transition-all active:scale-95 border border-white/5"
        >
          Preview
        </button>
      </div>
    </motion.div>
  );
};

// --- Main View ---

export default function AdminToursView() {
  const [tours, setTours] = useState<Tour[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'All' | 'Needs Review' | 'Exclusive Only'>('All');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    fetchTours();
  }, []);

  const fetchTours = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('tours')
      .select('*');
    
    if (error) {
      console.error('Error fetching tours:', error);
    } else {
      setTours(data || []);
    }
    setLoading(false);
  };

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 3000);
  };

  const filteredTours = tours.filter(tour => {
    const matchesSearch = tour.title.toLowerCase().includes(search.toLowerCase()) || 
                          (tour.guideName && tour.guideName.toLowerCase().includes(search.toLowerCase()));
    const matchesFilter = filter === 'All' ? true : 
                          filter === 'Needs Review' ? tour.status === 'pending_review' : 
                          tour.is_exclusive;
    return matchesSearch && matchesFilter;
  });

  const toggleVisibility = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === 'published' ? 'paused' : 'published';
    
    setTours(prevTours => prevTours.map(t => t.id === id ? { ...t, status: newStatus as any } : t));
    
    const { error } = await supabase
      .from('tours')
      .update({ status: newStatus })
      .eq('id', id);

    if (error) {
      console.error('Error updating visibility:', error);
      fetchTours(); // Revert
      showToast("Error updating visibility");
    }
  };

  const toggleExclusive = async (id: string, currentStatus: boolean | undefined) => {
    const newStatus = !currentStatus;
    
    setTours(prevTours => prevTours.map(t => t.id === id ? { ...t, is_exclusive: newStatus } : t));
    
    const { error } = await supabase
      .from('tours')
      .update({ is_exclusive: newStatus })
      .eq('id', id);

    if (error) {
      console.error('Error updating exclusive status:', error);
      fetchTours(); // Revert
      showToast("Error updating badge");
    } else {
      showToast("Exclusive badge updated");
    }
  };

  const toggleTrusted = async (id: string, currentStatus: boolean | undefined) => {
    const newStatus = !currentStatus;
    
    setTours(prevTours => prevTours.map(t => t.id === id ? { ...t, is_trusted: newStatus } : t));
    
    const { error } = await supabase
      .from('tours')
      .update({ is_trusted: newStatus })
      .eq('id', id);

    if (error) {
      console.error('Error updating trusted status:', error);
      fetchTours(); // Revert
      showToast("Error updating trust choice");
    } else {
      showToast("Trust choice updated");
    }
  };

  return (
    <div className="space-y-8 animate-view-open">
      {/* Header Section */}
      <div className="bg-zinc-900/40 border border-white/5 rounded-2xl p-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
                <h1 className="text-2xl font-bold text-white">Tour Management</h1>
                <p className="text-sm text-zinc-500 mt-1">Review and manage all listed experiences</p>
            </div>
            
            <div className="flex flex-wrap items-center gap-3">
                {(['All', 'Needs Review', 'Exclusive Only'] as const).map(f => (
                <button 
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-all duration-300 ${
                        filter === f 
                        ? 'bg-teal-500 text-white shadow-lg shadow-teal-500/20' 
                        : 'bg-zinc-800 text-zinc-500 hover:text-white hover:bg-zinc-700'
                    }`}
                >
                    {f}
                </button>
                ))}
            </div>
        </div>

        <div className="mt-8 relative max-w-xl">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" size={18} strokeWidth={1.5} />
            <input 
              type="text"
              placeholder="Search tours, hosts, or categories..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-black/20 border border-white/10 text-white pl-12 pr-4 py-3 rounded-2xl focus:outline-none focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/50 transition-all"
            />
        </div>
      </div>

      {/* List */}
      <div className="space-y-4">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 bg-zinc-900/40 border border-white/5 rounded-2xl">
            <div className="size-10 border-2 border-teal-500/20 border-t-teal-500 rounded-full animate-spin mb-4" />
            <p className="text-zinc-500 text-sm font-medium">Loading experiences...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            <AnimatePresence mode="popLayout">
                {filteredTours.length > 0 ? (
                    filteredTours.map(tour => (
                    <TourCard 
                        key={tour.id} 
                        tour={tour} 
                        onToggleVisibility={() => toggleVisibility(tour.id, tour.status)}
                        onToggleExclusive={() => toggleExclusive(tour.id, tour.is_exclusive)}
                        onToggleTrusted={() => toggleTrusted(tour.id, tour.is_trusted)}
                        onPreview={() => console.log('Previewing', tour.id)}
                    />
                    ))
                ) : (
                    <div className="text-center py-20 bg-zinc-900/40 border border-white/5 rounded-2xl">
                        <p className="text-zinc-500 text-sm">No tours found matching your criteria.</p>
                    </div>
                )}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div 
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className="fixed bottom-8 right-8 bg-zinc-900 border border-white/10 text-white px-6 py-4 rounded-2xl shadow-2xl z-[100] flex items-center gap-3"
          >
            <div className="size-2 rounded-full bg-teal-500 animate-pulse" />
            <span className="text-sm font-bold">{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
