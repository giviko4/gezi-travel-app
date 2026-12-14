import React, { useMemo, useState, useEffect } from 'react';
import { ChevronLeft } from 'lucide-react';
import { Tour, BusinessSpot, Favorite, Wishlist } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import ConfirmModal from '../components/ConfirmModal';
import { DynamicPriceDisplay } from '../components/DynamicPriceDisplay';

interface FavoritesViewProps {
  favorites: Favorite[];
  tours: Tour[];
  partners: BusinessSpot[];
  wishlists?: Wishlist[]; 
  onTourClick: (id: string) => void;
  onSpotClick: (id: string, data?: any) => void;
  onRemoveFavorite: (itemId: string, type: 'tour' | 'spot') => void;
  onDeleteWishlist?: (wishlistId: string) => void;
  onBrowse: () => void;
  onBack?: () => void;
}

const FavoritesView: React.FC<FavoritesViewProps> = ({ 
  favorites, tours, partners, wishlists = [], onTourClick, onSpotClick, onRemoveFavorite, onDeleteWishlist, onBrowse, onBack
}) => {
  const { t } = useLanguage();
  const [selectedWishlistId, setSelectedWishlistId] = useState<string | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [wishlistToDelete, setWishlistToDelete] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  // Filter items based on selected wishlist
  const displayedItems = useMemo(() => {
      let filteredFavs = favorites;
      
      if (selectedWishlistId) {
          filteredFavs = favorites.filter(f => f.wishlist_id === selectedWishlistId);
      } else if (wishlists.length > 0) {
          return [];
      }

      const items: any[] = [];
      filteredFavs.forEach(f => {
          if (f.item_type === 'tour') {
              const tour = tours.find(t => t.id === f.item_id);
              if (tour && (tour.status === 'published' || tour.status === 'Active')) {
                  items.push({
                      id: tour.id,
                      type: 'tour',
                      title: tour.title,
                      subtitle: tour.category,
                      location: tour.locations?.[0] || tour.location || 'Georgia',
                      image: tour.image,
                      rating: tour.rating,
                      price: tour.price,
                      data: tour
                  });
              }
          } else {
              const spot = partners.find(p => p.id === f.item_id);
              if (spot) {
                  items.push({
                      id: spot.id,
                      type: 'spot',
                      title: spot.name,
                      subtitle: spot.type,
                      location: spot.location,
                      image: spot.image,
                      rating: spot.rating,
                      price: spot.pricePerNight, 
                      data: spot
                  });
              }
          }
      });

      return items.reverse();
  }, [favorites, tours, partners, selectedWishlistId, wishlists]);

  const activeWishlistName = selectedWishlistId 
      ? wishlists.find(w => w.id === selectedWishlistId)?.name 
      : t('nav_favorites');

  const handleFolderClick = (id: string) => {
    setIsTransitioning(true);
    setTimeout(() => {
        setSelectedWishlistId(id);
        setIsTransitioning(false);
    }, 250); // Matches smooth transition time
  };

  const handleBack = () => {
    setIsTransitioning(true);
    setTimeout(() => {
        setSelectedWishlistId(null);
        setIsTransitioning(false);
    }, 250);
  };

  return (
    <>
      <div className="bg-zinc-50 dark:bg-[#09090b] min-h-screen pb-32 font-sans overflow-x-hidden animate-view-open transition-colors duration-300">
        
        {/* Header */}
        <header className="pt-12 px-6 mb-2 sticky top-0 z-40 bg-zinc-50/95 dark:bg-[#09090b]/95 backdrop-blur-md border-b border-zinc-200 dark:border-white/5 pb-4 transition-all duration-300">
          <div className="flex items-center justify-between w-full">
              <div className="flex items-center gap-2">
                  {(selectedWishlistId || onBack) && (
                      <button 
                          onClick={selectedWishlistId ? handleBack : onBack}
                          className="p-2 -ml-2 rounded-full hover:bg-zinc-100 dark:hover:bg-white/10 active:scale-90 transition-all text-zinc-900 dark:text-white"
                      >
                          <ChevronLeft className="size-6" />
                      </button>
                  )}
                  <h1 className={`text-[26px] font-black text-zinc-900 dark:text-white tracking-tight transition-all duration-300 ${isTransitioning ? 'opacity-0 translate-x-2' : 'opacity-100 translate-x-0'}`}>
                      {activeWishlistName}
                  </h1>
              </div>
              {!selectedWishlistId && wishlists.length > 0 && (
                  <button 
                      onClick={() => setIsEditing(!isEditing)}
                      className="px-4 py-1.5 rounded-full bg-zinc-100 dark:bg-white/10 text-xs font-bold text-zinc-900 dark:text-white hover:bg-zinc-200 dark:hover:bg-white/20 transition-colors"
                  >
                      {isEditing ? 'Done' : 'Edit'}
                  </button>
              )}
          </div>
        </header>

        <main className={`px-6 py-6 transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${isTransitioning ? 'opacity-0 scale-95 blur-sm' : 'opacity-100 scale-100 blur-0'}`}>
          
          {/* VIEW 1: FOLDERS (WISHLISTS) */}
          {!selectedWishlistId && wishlists.length > 0 && (
              <div className="grid grid-cols-2 gap-4 animate-view-open">
                  {wishlists.map(list => {
                      return (
                          <div key={list.id} className="relative group">
                              <button 
                                  onClick={() => !isEditing && handleFolderClick(list.id)}
                                  className="w-full text-left active:scale-95 transition-transform"
                              >
                                  <div className="aspect-square bg-zinc-900/50 rounded-[2.5rem] overflow-hidden border border-white/5 mb-3 relative flex items-center justify-center shadow-lg group-hover:border-white/10 transition-colors">
                                      {list.cover_image ? (
                                          <img src={list.cover_image} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" alt={list.name} />
                                      ) : (
                                          <span className="material-symbols-outlined text-4xl text-zinc-700">folder_open</span>
                                      )}
                                      
                                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                                      <div className="absolute bottom-4 left-4 right-4">
                                          <p className="text-[10px] font-black uppercase text-white/80 tracking-widest mb-1">{list.item_count || 0} Saved</p>
                                          <h3 className="text-lg font-black text-white leading-tight line-clamp-1">{list.name}</h3>
                                      </div>
                                  </div>
                              </button>
                              
                              {/* Delete Folder Button */}
                              <button 
                                  onClick={(e) => { e.stopPropagation(); setWishlistToDelete(list.id); }}
                                  className={`absolute top-3 left-3 size-6 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center text-white shadow-lg z-20 active:scale-90 transition-all ${isEditing ? 'opacity-100' : 'opacity-0'}`}
                              >
                                  <span className="material-symbols-outlined text-[10px]">close</span>
                              </button>
                          </div>
                      );
                  })}
              </div>
          )}

          {/* VIEW 2: ITEMS GRID (Inside Folder or Default) */}
          {(selectedWishlistId || wishlists.length === 0) && (
              <div className="grid grid-cols-1 gap-6 animate-view-open">
                  {displayedItems.map(item => (
                      <div 
                          key={`${item.type}-${item.id}`} 
                          className="bg-white dark:bg-zinc-900 rounded-[2rem] p-4 border border-zinc-200 dark:border-white/5 shadow-sm flex gap-4 cursor-pointer active:scale-[0.98] transition-all group relative overflow-hidden"
                          onClick={() => item.type === 'tour' ? onTourClick(item.id) : onSpotClick(item.id, item.data)}
                      >
                          {/* Remove Button */}
                          <button 
                              onClick={(e) => { e.stopPropagation(); onRemoveFavorite(item.id, item.type); }}
                              className="absolute top-4 right-4 size-8 bg-black/20 backdrop-blur-md rounded-full flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity z-20 hover:bg-red-500 hover:text-white"
                          >
                              <span className="material-symbols-outlined text-sm">close</span>
                          </button>

                          <div className="size-24 rounded-2xl bg-zinc-200 dark:bg-zinc-800 shrink-0 overflow-hidden relative">
                              <img src={item.image} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" alt={item.title} />
                          </div>
                          
                          <div className="flex-1 py-1 min-w-0 flex flex-col justify-between">
                              <div>
                                  <p className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest mb-1 truncate">{item.subtitle}</p>
                                  <h3 className="text-base font-black text-zinc-900 dark:text-white leading-tight line-clamp-2">{item.title}</h3>
                              </div>
                              
                              <div className="flex items-end justify-between">
                                  <div className="flex items-center gap-1 text-zinc-500 dark:text-zinc-400">
                                      <span className="material-symbols-outlined text-[16px] font-light opacity-70">location_on</span>
                                      <p className="text-xs font-bold truncate max-w-[100px]">{item.location}</p>
                                  </div>
                                  {item.price && (
                                      <DynamicPriceDisplay priceGEL={item.price} layout="inline" className="items-end" />
                                  )}
                              </div>
                          </div>
                      </div>
                  ))}
              </div>
          )}

          {/* Empty State - Only if no items AND (no folders OR inside a specific folder) */}
          {displayedItems.length === 0 && !isTransitioning && (wishlists.length === 0 || selectedWishlistId) && (
              <div className="flex flex-col items-center justify-center py-20 text-center animate-view-open">
                  <div className="size-24 bg-zinc-800/50 rounded-full flex items-center justify-center mb-6">
                      <span className="material-symbols-outlined text-4xl text-zinc-600">favorite_border</span>
                  </div>
                  <h3 className="text-lg font-black text-zinc-400 mb-2">No favorites yet</h3>
                  <p className="text-xs font-bold text-zinc-600 max-w-[200px] leading-relaxed">
                      Save experiences you love to build your perfect trip collection.
                  </p>
                  <button 
                      onClick={onBrowse}
                      className="mt-8 px-8 py-3 bg-zinc-800/50 hover:bg-zinc-800 rounded-2xl text-[10px] font-black uppercase tracking-widest text-zinc-500 hover:text-white transition-all"
                  >
                      Browse Tours
                  </button>
              </div>
          )}
        </main>
      </div>

      <ConfirmModal 
          isOpen={!!wishlistToDelete}
          onClose={() => setWishlistToDelete(null)}
          onConfirm={() => {
              if (wishlistToDelete && onDeleteWishlist) {
                  onDeleteWishlist(wishlistToDelete);
              }
          }}
          title="Delete Collection?"
          message="Are you sure you want to delete this collection? All saved items will be removed from this list."
          confirmText="Delete"
          isDestructive={true}
      />
    </>
  );
};

export default FavoritesView;