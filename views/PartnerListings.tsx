import React, { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Menu } from 'glisse';
import { BusinessType, BusinessCategory, BusinessSpot } from '../types';
import { supabase } from '../supabase';
import { useLanguage } from '../contexts/LanguageContext';

interface PartnerListingsProps {
  onCreateNew?: () => void;
  onEditListing?: (spot: BusinessSpot) => void;
  onViewListing?: (id: string) => void;
  onDeleteListing?: (id: string) => void;
  onToggleStatus?: (id: string, isOpen: boolean) => void;
  userProfile?: { id: string; full_name: string; avatar_url?: string; business_type?: BusinessType; business_category?: BusinessCategory };
  listings?: BusinessSpot[];
}

const PartnerListings: React.FC<PartnerListingsProps> = ({ 
  onCreateNew, 
  onEditListing, 
  onViewListing, 
  onDeleteListing,
  onToggleStatus,
  userProfile, 
  listings: propListings = [] 
}) => {
  const { t } = useLanguage();
  const isLoading = false;
  const [localListings, setLocalListings] = useState<BusinessSpot[]>(propListings);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);

  useEffect(() => {
    setLocalListings(propListings);
  }, [propListings]);

  const handleToggleStatus = async (id: string, currentIsOpen: boolean) => {
    const newIsOpen = !currentIsOpen;
    setActiveMenu(null);
    setLocalListings(prev => prev.map(s => s.id === id ? { ...s, isOpen: newIsOpen } : s));
    onToggleStatus?.(id, newIsOpen);

    const { error } = await supabase
      .from('business_spots')
      .update({ is_open: newIsOpen })
      .eq('id', id);

    if (error) {
      console.error("Error updating spot status:", error);
    }
  };

  const handleDelete = async (id: string) => {
    setActiveMenu(null);
    const previousListings = localListings;
    setLocalListings(prev => prev.filter(s => s.id !== id));
    onDeleteListing?.(id);

    // Delete related records to prevent foreign key constraint violations
    await supabase.from('reviews').delete().eq('business_spot_id', id);
    await supabase.from('notifications').delete().eq('business_spot_id', id);
    await supabase.from('bookings').delete().eq('business_spot_id', id);

    const { error } = await supabase
      .from('business_spots')
      .delete()
      .eq('id', id);

    if (error) {
      console.error("Error deleting spot:", error);
      alert("Failed to delete listing: " + (error.message || 'Database error'));
      setLocalListings(previousListings); // Revert
    } else {
      localStorage.removeItem('lastFetchTime');
    }
  };

  const allListings = localListings;
  console.log('My Listings Count:', allListings.length, { userId: userProfile?.id, propListingsCount: propListings.length });

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-white pb-32 font-sans overflow-x-hidden transition-colors duration-300">
      
      {/* Header Area */}
      <header className="pt-14 px-6 pb-6 flex items-center justify-between bg-zinc-50 dark:bg-zinc-950 border-b border-zinc-200 dark:border-white/5 transition-colors duration-300">
        <div>
            <h1 className="text-3xl font-black tracking-tight text-zinc-900 dark:text-white mb-0.5">My Listings</h1>
            <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest ml-0.5">Manage your active spots</p>
        </div>
        <button 
            onClick={onCreateNew}
            className="size-11 rounded-full bg-[#297a76]/20 flex items-center justify-center text-[#297a76] border border-[#297a76]/30 shadow-lg shadow-primary/10 active:scale-90 transition-transform"
        >
            <span className="material-symbols-outlined text-2xl font-bold">add</span>
        </button>
      </header>

      {/* Listings List */}
      <div className="px-6 space-y-4 pt-4">
        {isLoading ? (
          <div className="flex justify-center py-20">
             <div className="size-8 border-2 border-[#297a76] border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : allListings.length > 0 ? (
          allListings.map(spot => (
            <div 
                key={spot.id} 
                onClick={() => onViewListing?.(spot.id)}
                className="bg-[#1C1C1E]/60 backdrop-blur-sm rounded-[2rem] p-3 flex flex-col gap-3 animate-view-open relative group border border-white/5 shadow-2xl cursor-pointer active:scale-[0.98] transition-all hover:bg-[#1C1C1E]"
            >
              {/* Image Area */}
              <div className="w-full h-40 rounded-[1.5rem] overflow-hidden relative bg-zinc-800 shadow-inner">
                <img src={spot.image} className="w-full h-full object-cover" alt={spot.name} />
                
                {/* Category Badge on Image */}
                <div className="absolute top-3 left-3 px-2 py-1 bg-black/60 backdrop-blur-md rounded-lg border border-white/10">
                    <p className="text-[9px] font-black text-white uppercase tracking-wider">
                        {spot.businessType === 'Accommodation' ? 'HOTEL' : spot.businessType === 'Food & Drink' ? 'CAFE' : 'SPOT'}
                    </p>
                </div>
              </div>

              {/* Content Area */}
              <div className="px-1 pb-1">
                <div className="flex justify-center items-center mb-3">
                    <h3 className="text-xl font-black text-white leading-tight text-center truncate">{spot.name}</h3>
                </div>

                <div className="flex items-center justify-between">
                    <div className="flex gap-2">
                        {/* Status Badge */}
                        <div className="px-3 py-1.5 rounded-full border border-white/10 bg-white/5 flex items-center gap-2">
                            <div className={`size-1.5 rounded-full ${spot.isOpen ? 'bg-emerald-500' : 'bg-orange-500'}`}></div>
                            <span className="text-[9px] font-black text-zinc-300 uppercase tracking-widest">
                                {spot.isOpen ? 'ACTIVE' : 'INACTIVE'}
                            </span>
                        </div>

                        {/* Rating Badge */}
                        <div className="flex items-center gap-1 bg-white/5 px-2.5 py-1.5 rounded-full border border-white/10 shrink-0">
                            <span className="material-symbols-outlined text-[13px] text-[#297a76] fill-1">star</span>
                            <span className="text-[10px] font-black text-white">{spot.rating > 0 ? spot.rating.toFixed(1) : t('rating_no_reviews')}</span>
                        </div>
                    </div>
                    
                    {/* Bottom Right Actions */}
                    <div className="flex gap-1.5">
                        <button 
                            onClick={(e) => { e.stopPropagation(); onEditListing?.(spot); }}
                            className="size-9 rounded-full bg-zinc-800/80 border border-white/5 flex items-center justify-center text-zinc-300 hover:text-white hover:bg-zinc-700 transition-all active:scale-90"
                        >
                            <span className="material-symbols-outlined text-[16px]">edit</span>
                        </button>
                        
                        <div className="relative">
                            <Menu
                                aria-label="Listing options"
                                align="end"
                                icon={<span className="material-symbols-outlined text-[16px]">more_vert</span>}
                                items={[
                                    {
                                        label: 'Edit Listing',
                                        icon: <span className="material-symbols-outlined text-lg">edit</span>,
                                        onSelect: () => onEditListing?.(spot),
                                    },
                                    {
                                        label: 'View as Tourist',
                                        icon: <span className="material-symbols-outlined text-lg">visibility</span>,
                                        onSelect: () => onViewListing?.(spot.id),
                                    },
                                    {
                                        label: spot.isOpen ? 'Pause Listing' : 'Activate Listing',
                                        icon: <span className="material-symbols-outlined text-lg">{spot.isOpen ? 'pause_circle' : 'play_circle'}</span>,
                                        onSelect: () => handleToggleStatus(spot.id, !!spot.isOpen),
                                    },
                                    'separator',
                                    {
                                        label: 'Delete Listing',
                                        icon: <span className="material-symbols-outlined text-lg">delete</span>,
                                        destructive: true,
                                        onSelect: () => handleDelete(spot.id),
                                    },
                                ]}
                            />
                        </div>
                    </div>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="py-20 text-center flex flex-col items-center opacity-30">
            <span className="material-symbols-outlined text-4xl mb-4">storefront</span>
            <p className="text-xs font-black uppercase tracking-widest">No active listings</p>
          </div>
        )}
      </div>

    </div>
  );
};

export default PartnerListings;