import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Tour } from '../types';
import { supabase } from '../supabase';
import { useLanguage } from '../contexts/LanguageContext';
import { DynamicPriceDisplay } from '../components/DynamicPriceDisplay';

interface GuideListingsProps {
  tours: Tour[];
  currentUserId: string;
  onTourClick?: (id: string) => void;
  onEditTour?: (id: string) => void;
  onManageSlots?: (id: string) => void;
  onCreateNew?: () => void;
  onDeleteTour?: (id: string) => void;
}

const GuideListings: React.FC<GuideListingsProps> = ({ 
  tours, 
  currentUserId, 
  onTourClick, 
  onEditTour, 
  onManageSlots, 
  onCreateNew,
  onDeleteTour
}) => {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [tourStats, setTourStats] = useState<Record<string, { bookings: number; rating: number; upcoming: number }>>({});
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [menuPosition, setMenuPosition] = useState<{ top?: number; bottom?: number; left: number; spaceBelow: boolean } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setActiveMenu(null);
        setMenuPosition(null);
      }
    };
    const handleScroll = () => {
      setActiveMenu(null);
      setMenuPosition(null);
    };
    document.addEventListener('click', handleClickOutside);
    window.addEventListener('scroll', handleScroll);
    return () => {
      document.removeEventListener('click', handleClickOutside);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const handleMenuToggle = (tourId: string, buttonElement: HTMLButtonElement | null) => {
    if (activeMenu === tourId) {
      setActiveMenu(null);
      setMenuPosition(null);
    } else {
      setActiveMenu(tourId);
      if (buttonElement) {
        const rect = buttonElement.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom > 250;
        setMenuPosition({
          top: spaceBelow ? rect.bottom + 12 : undefined,
          bottom: spaceBelow ? undefined : window.innerHeight - rect.top + 12,
          left: rect.right - 208, // 208 is width of menu
          spaceBelow
        });
      }
    }
  };

  // Removed fetchPerformanceData since all data should come from App.tsx via props
  // We can derive stats from the tours prop if needed, or better yet, pass them down.
  // For now, let's derive what we can or rely on existing tour properties.
  const guideTours = tours.filter(t => t.guideId === currentUserId);
  console.log('My Listings Count:', guideTours.length, { currentUserId, toursCount: tours.length });

  // Derive stats locally instead of querying
  const derivedStats = React.useMemo(() => {
    const stats: Record<string, any> = {};
    const today = new Date().toISOString().split('T')[0];

    guideTours.forEach(tour => {
      // In a real throttled app, bookings should also be passed as props
      // Since they are, we can count them if passed. 
      // If bookings are not passed to GuideListings, we should add them to the props.
      stats[tour.id] = {
        bookings: 0, // Will be updated if bookings prop is added
        rating: tour.rating || 0,
        upcoming: tour.schedule?.filter(s => s.date >= today).length || 0
      };
    });
    return stats;
  }, [guideTours, tours]);

  // Update effect to not fetch
  useEffect(() => {
    setLoading(false);
  }, [guideTours.length]);

  const handleToggleStatus = async (id: string, currentStatus: string) => {
    const newStatus = (currentStatus === 'published' || currentStatus === 'Active') ? 'paused' : 'published';
    const { error } = await supabase
      .from('tours')
      .update({ status: newStatus }) 
      .eq('id', id);
    
    if (!error) {
      setActiveMenu(null);
    }
  };

  const handleDelete = async (id: string) => {
    console.log("Attempting to delete tour with ID:", id);
    const upcoming = tourStats[id]?.upcoming || 0;
    console.log("Upcoming bookings count:", upcoming);
    
    if (upcoming > 0) {
      alert("This tour has active upcoming bookings and cannot be deleted. Please archive it instead.");
      return;
    }

    // Removed window.confirm due to iframe sandbox restrictions
    console.log("Proceeding with deletion for ID:", id);
    const { error } = await supabase.from('tours').delete().eq('id', id);
    
    if (error) {
      console.error("Error deleting tour:", error);
      alert("Failed to delete tour: " + error.message);
    } else {
      console.log("Tour deleted successfully");
      onDeleteTour?.(id);
    }
  };

  return (
    <div className="bg-background-dark min-h-screen pb-[200px] animate-view-open">
      {/* Header - Updated Background to match App */}
      <header className="pt-10 px-6 pb-4 bg-background-dark border-b border-white/5 flex items-center justify-between">
        <h1 className="text-[25px] font-black text-white tracking-tight">Listings</h1>
      </header>

      <main className="px-5 pt-6 space-y-6 max-w-xl mx-auto">
        {/* Inventory List */}
        <div className="space-y-8">
          {guideTours.map((tour) => {
            const stats = tourStats[tour.id] || { bookings: 0, rating: 0, upcoming: 0 };
            const isActive = tour.status === 'published' || tour.status === 'Active';

            return (
              <div key={tour.id} className="bg-[#141416] border border-white/5 rounded-[2.5rem] overflow-hidden shadow-2xl animate-view-open relative group transition-all hover:border-white/10">
                {/* Image Section */}
                <div className="relative aspect-video w-full overflow-hidden">
                  <img 
                    src={tour.image} 
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" 
                    alt={tour.title} 
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>
                  
                  {/* Price Badge */}
                  <div className="absolute bottom-4 right-4 flex items-center">
                    <span className="text-base font-black text-white leading-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">₾{tour.price}</span>
                  </div>
                  
                  {/* Status Badge */}
                  <div className="absolute top-4 right-4 bg-black/40 backdrop-blur-md border border-white/10 px-3 py-1.5 rounded-xl flex items-center gap-1.5">
                    <span className={`material-symbols-outlined text-[14px] font-black ${isActive ? 'text-white' : 'text-zinc-500'}`}>
                      {isActive ? 'check_circle' : 'pause_circle'}
                    </span>
                    <span className={`text-[9px] font-black uppercase tracking-widest ${isActive ? 'text-white' : 'text-zinc-500'}`}>
                      {isActive ? 'ACTIVE' : 'DRAFT'}
                    </span>
                  </div>
                </div>

                {/* Content Section */}
                <div className="p-6">
                  {/* Tour ID */}
                  <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">
                    Tour Listing • #{(tour.id || '').substring(0, 6).toUpperCase()}
                  </p>

                  <h2 className="text-xl font-black text-white leading-tight mb-6">{tour.title}</h2>

                  {/* Details Grid */}
                  <div className="grid grid-cols-2 gap-y-4 gap-x-6 mb-6">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 text-white">
                        <span className="material-symbols-outlined text-lg">location_on</span>
                      </div>
                      <div className="flex-1">
                        <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-0.5">Location</p>
                        <p className="text-xs font-bold text-white truncate max-w-[100px]">{tour.location?.split(',')[0] || 'Local'}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 text-white">
                        <span className="material-symbols-outlined text-lg">schedule</span>
                      </div>
                      <div className="flex-1">
                        <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-0.5">Duration</p>
                        <p className="text-xs font-bold text-white">{tour.duration}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 text-white">
                        <span className="material-symbols-outlined text-lg">star</span>
                      </div>
                      <div className="flex-1">
                        <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-0.5">Rating</p>
                        <p className="text-xs font-bold text-white flex items-center gap-1">
                          {stats.rating > 0 ? stats.rating.toFixed(1) : '—'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 text-white">
                        <span className="material-symbols-outlined text-lg">group</span>
                      </div>
                      <div className="flex-1">
                        <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-0.5">Bookings</p>
                        <p className="text-xs font-bold text-white">{stats.bookings}</p>
                      </div>
                    </div>
                  </div>

                  {/* Action Row */}
                  <div className="flex gap-3 items-center pt-4 border-t border-white/5">
                    <button 
                      onClick={() => onManageSlots?.(tour.id)}
                      className="flex-1 py-3 bg-transparent border border-white/10 hover:bg-white/5 text-white rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2"
                    >
                      <span className="material-symbols-outlined text-[16px]">calendar_month</span>
                      Manage Dates
                    </button>
                    
                    <div className="relative">
                      <button 
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleMenuToggle(tour.id, e.currentTarget);
                        }}
                        className={`size-12 rounded-2xl flex items-center justify-center transition-all border ${
                          activeMenu === tour.id 
                          ? 'bg-white text-black border-white' 
                          : 'bg-zinc-900 border-white/10 text-zinc-400 hover:text-white hover:bg-zinc-800'
                        } active:scale-90`}
                      >
                        <span className="material-symbols-outlined text-xl">more_horiz</span>
                      </button>

                      <AnimatePresence>
                        {activeMenu === tour.id && menuPosition && (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.8, y: menuPosition.spaceBelow ? 10 : -10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.8, y: menuPosition.spaceBelow ? 10 : -10 }}
                            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                            style={{ 
                                position: 'fixed',
                                top: menuPosition.top,
                                bottom: menuPosition.bottom,
                                left: menuPosition.left,
                                transformOrigin: menuPosition.spaceBelow ? 'top right' : 'bottom right'
                            }}
                            className="w-52 bg-[#1C1C1E] rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] border border-white/10 overflow-hidden z-[110] isolate"
                          >
                            <div ref={menuRef} className="p-1.5 flex flex-col">
                              <button 
                                onClick={() => { setActiveMenu(null); setMenuPosition(null); onEditTour?.(tour.id); }}
                                className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-white/5 text-zinc-200 transition-colors"
                              >
                                <span className="material-symbols-outlined text-lg">edit</span>
                                <span className="text-xs font-bold">Edit Tour</span>
                              </button>
                              
                              <button 
                                onClick={() => { setActiveMenu(null); setMenuPosition(null); onTourClick?.(tour.id); }}
                                className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-white/5 text-zinc-200 transition-colors"
                              >
                                <span className="material-symbols-outlined text-lg">visibility</span>
                                <span className="text-xs font-bold">View as Tourist</span>
                              </button>

                              <button 
                                onClick={() => { setActiveMenu(null); setMenuPosition(null); handleToggleStatus(tour.id, tour.status); }}
                                className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-white/5 text-zinc-200 transition-colors"
                              >
                                <span className="material-symbols-outlined text-lg">{isActive ? 'pause_circle' : 'play_circle'}</span>
                                <span className="text-xs font-bold">{isActive ? 'Pause Tour' : 'Activate Tour'}</span>
                              </button>

                              <div className="h-px bg-white/5 my-1 mx-2" />

                              <button 
                                onClick={() => { setActiveMenu(null); setMenuPosition(null); handleDelete(tour.id); }}
                                className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-red-500/10 text-red-500 transition-colors"
                              >
                                <span className="material-symbols-outlined text-lg">delete</span>
                                <span className="text-xs font-bold">Delete Tour</span>
                              </button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {guideTours.length === 0 && !loading && (
            <div className="py-20 text-center flex flex-col items-center opacity-30">
              <span className="material-symbols-outlined text-5xl mb-4">inventory_2</span>
              <p className="text-sm font-black uppercase tracking-widest">No tours listed yet</p>
            </div>
          )}
        </div>
      </main>

      {/* Floating Create Tour Button */}
      <button 
        onClick={onCreateNew}
        className="fixed bottom-24 right-8 size-12 rounded-full bg-white flex items-center justify-center text-black shadow-2xl shadow-white/10 active:scale-90 transition-transform z-[90]"
        title="Create New Tour"
      >
        <span className="material-symbols-outlined text-2xl font-bold">add</span>
      </button>
    </div>
  );
};

export default GuideListings;