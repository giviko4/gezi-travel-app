import React, { useState, useEffect, useMemo, useRef, useLayoutEffect } from 'react';
import { supabase } from '../supabase';
import { DynamicPriceDisplay } from '../components/DynamicPriceDisplay';
import { BusinessSpot, UserRole } from '../types';
import { Search } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet';
import * as L from 'leaflet';

interface PartnersListViewProps {
  partners: BusinessSpot[];
  onBack: () => void;
  onSpotClick: (id: string, data?: any) => void;
  initialFilter?: { type: 'businessType' | 'all'; value?: string };
  onToggleNav?: (visible: boolean) => void; 
  initialScroll?: number;
  onSaveScroll?: (pos: number) => void;
  favorites: any[];
  onToggleFavorite: (itemId: string, type: 'tour' | 'spot') => void;
}

type SheetMode = 'hidden' | 'half' | 'full';

// --- CUSTOM MAP COMPONENTS ---

const MapBoundsFitter = ({ items }: { items: BusinessSpot[] }) => {
    const map = useMap();
    
    useEffect(() => {
        if (!map || items.length === 0) return;

        const bounds = L.latLngBounds([]);
        let hasValidPoints = false;

        items.forEach(t => {
            const lat = Number(t.lat);
            const lng = Number(t.lng);
            if (!isNaN(lat) && !isNaN(lng) && t.lat !== null && t.lng !== null && t.lat !== 0) {
                bounds.extend([lat, lng]);
                hasValidPoints = true;
            }
        });

        if (hasValidPoints && bounds.isValid()) {
            const fit = () => {
                try {
                    map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
                } catch (e) {
                    // Ignore sizing errors during mounting
                }
            };

            const size = map.getSize();
            if (size.x > 0 && size.y > 0) {
                fit();
            } else {
                map.invalidateSize();
                setTimeout(fit, 200);
            }
        }
    }, [items, map]);

    return null;
};

const MapSynchronizer = ({ activeLocation }: { activeLocation: { lat: number, lng: number } | null }) => {
    const map = useMap();
    useEffect(() => {
        if (activeLocation && map) {
            map.flyTo([activeLocation.lat, activeLocation.lng], 15, {
                animate: true,
                duration: 0.8
            });
        }
    }, [activeLocation, map]);
    return null;
};

// Icon generator with safe string templating
const createBusinessIcon = (type: string, isActive: boolean = false) => {
    let icon = 'storefront';
    let color = 'bg-zinc-900 dark:bg-zinc-900';
    
    if (type === 'Food & Drink') { icon = 'restaurant'; color = 'bg-orange-500'; }
    if (type === 'Accommodation') { icon = 'hotel'; color = 'bg-primary'; }
    if (type === 'Experience') { icon = 'local_activity'; color = 'bg-purple-500'; }
    if (type === 'Shopping') { icon = 'shopping_bag'; color = 'bg-accent-gold'; }

    const scaleClass = isActive ? 'scale-125 z-[1000]' : 'hover:scale-110 hover:z-[900]';
    const borderClass = isActive ? 'border-primary border-4 shadow-xl shadow-primary/20' : 'border-white dark:border-zinc-800 border-2';
    const finalBg = isActive ? 'bg-white' : color;
    const finalTextColor = isActive ? 'text-primary' : 'text-white';

    return new L.DivIcon({
        className: 'bg-transparent',
        html: `<div class="relative group cursor-pointer transition-transform duration-300 ${scaleClass}">
                <div class="${finalBg} ${finalTextColor} p-2 rounded-full shadow-lg ${borderClass} flex items-center justify-center transform transition-all">
                    <span class="material-symbols-outlined text-[16px] font-bold">${icon}</span>
                </div>
                <div class="absolute -bottom-1 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-t-[4px] ${isActive ? 'border-t-primary' : 'border-t-white dark:border-t-zinc-800'}"></div>
            </div>`,
        iconSize: [36, 36], 
        iconAnchor: [18, 36]
    });
};

// --- PARTNER CARD COMPONENT (WITH CAROUSEL) ---
interface PartnerCardProps {
    spot: BusinessSpot;
    onClick: () => void;
    layout?: 'vertical' | 'horizontal';
    isActive?: boolean;
    favorites: any[];
    onToggleFavorite: (itemId: string, type: 'tour' | 'spot') => void;
}

const PartnerCard: React.FC<PartnerCardProps> = ({ 
    spot, 
    onClick,
    layout = 'vertical',
    isActive = false,
    favorites,
    onToggleFavorite
}) => {
    const { t } = useLanguage();
    const [activeSlide, setActiveSlide] = useState(0);
    const displayImages = useMemo(() => [spot.image, ...(spot.gallery || [])].filter(Boolean), [spot]);
    const isFav = favorites.some((f: any) => f.item_id === spot.id && f.item_type === 'spot');

    const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
        const width = e.currentTarget.offsetWidth;
        const scrollLeft = e.currentTarget.scrollLeft;
        const index = Math.round(scrollLeft / width);
        setActiveSlide(index);
    };

    const isHorizontal = layout === 'horizontal';

    const getBoutiqueBadge = () => {
        const propDef = spot.property_details?.property_definition || 
                        spot.propertyType || 
                        (spot as any)?.property_type || 
                        (spot.metadata as any)?.property_definition ||
                        (spot.metadata as any)?.property_type;
        if (propDef) return propDef;
        const type = (spot.businessType || spot.category || spot.type || '').toLowerCase();
        if (type.includes('accommodation') || type.includes('stay') || type.includes('hotel')) return 'BOUTIQUE STAY';
        if (type.includes('winery') || type.includes('wine')) return 'WINERY';
        if (type.includes('dining') || type.includes('restaurant') || type.includes('food')) return 'DINING';
        return (spot.businessType || spot.category || 'PARTNER').toUpperCase();
    };

    const getSuffixForSpot = (spotItem: any) => {
        const type = (spotItem.businessType || spotItem.category || '').toLowerCase();
        if (type.includes('accommodation') || type.includes('stay') || type.includes('hotel')) return ' / night';
        if (type.includes('transport') || type.includes('driver') || type.includes('transfer')) return ' / trip';
        return ' / person';
    };

    const resolvedHostName = spot.ownerProfile?.full_name || spot.ownerName || spot.hostName || 'Verified Partner';
    const ratingVal = spot.rating || 5.0;
    const reviewsCount = spot.reviews || 0;

    const locationText = spot.city && spot.region ? `${spot.city}, ${spot.region}` : (spot.location || 'Georgia');

    const contextualInfoText = (() => {
        if (spot.maxGuests) return `👤 Up to ${spot.maxGuests} guests`;
        return `📍 ${spot.distance || 'Nearby'}`;
    })();

    const spotPrice = spot.basePrice || spot.pricePerNight || spot.priceGEL || spot.price || 0;

    return (
        <div 
            onClick={onClick}
            className={`group cursor-pointer ${isHorizontal ? 'bg-white dark:bg-zinc-900 w-[85vw] sm:w-[320px] rounded-[2rem] p-3 shadow-xl border border-zinc-200 dark:border-white/10 flex-none snap-center transition-all duration-300' : 'bg-transparent'}`}
        >
            {/* Card Image */}
            <div className={`relative overflow-hidden bg-zinc-200 dark:bg-zinc-800 isolate transform-gpu ${isHorizontal ? 'aspect-[16/10] rounded-[1.5rem] mb-3' : 'aspect-[20/19] sm:aspect-video md:aspect-[4/3] rounded-2xl mb-3 border border-black/5 dark:border-white/10'}`}>
                
                {/* Carousel */}
                <div 
                    className="flex w-full h-full overflow-x-auto snap-x snap-mandatory no-scrollbar"
                    onScroll={handleScroll}
                >
                    {displayImages.map((img, i) => (
                        <img 
                            key={i}
                            src={img} 
                            className="w-full h-full flex-none snap-center object-cover transition-transform duration-700 group-hover:scale-105" 
                            alt={`${spot.name} - ${i}`} 
                        />
                    ))}
                </div>

                {/* Pagination Dots */}
                {displayImages.length > 1 && (
                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-20 pointer-events-none px-2 py-1 rounded-full bg-black/10 backdrop-blur-[1px]">
                        {displayImages.map((_, i) => (
                            <div 
                                key={i} 
                                className={`size-1.5 rounded-full transition-all duration-300 shadow-sm ${
                                    i === activeSlide 
                                    ? 'bg-white scale-125 opacity-100' 
                                    : 'bg-white/50 scale-90'
                                }`} 
                            />
                        ))}
                    </div>
                )}
                
                {/* Top Badge (Strict Monochrome Category Badge) */}
                <div className="absolute top-3 left-3 bg-black text-white px-2.5 py-1 rounded-full text-[8px] font-black uppercase tracking-widest shadow-md z-20 pointer-events-none border border-white/15">
                    {getBoutiqueBadge()}
                </div>

                {/* Open/Closed Badge - Black pill, white text */}
                <div className="absolute top-10 left-3 bg-black text-white px-2.5 py-1 rounded-full text-[8px] font-black uppercase tracking-widest shadow-md z-20 pointer-events-none border border-white/15 opacity-80">
                    {spot.isOpen ? 'Open Now' : 'Closed'}
                </div>

                <button 
                    onClick={(e) => { e.stopPropagation(); onToggleFavorite(spot.id, 'spot'); }}
                    className="absolute top-3 right-3 size-8 rounded-full bg-white/95 dark:bg-black/40 backdrop-blur-md flex items-center justify-center text-zinc-900 dark:text-white active:scale-90 transition-all shadow-md z-20"
                >
                    <span className={`material-symbols-outlined text-lg transition-all duration-300 ${isFav ? 'fill-1 text-red-500' : 'text-zinc-900 dark:text-white'}`} style={{ fontVariationSettings: isFav ? "'FILL' 1" : "'FILL' 0" }}>favorite</span>
                </button>
            </div>

            {/* Details - Modern Boutique Layout */}
            <div className="flex justify-between items-end px-1 mt-2 text-white">
                <div className="flex-1 min-w-0 pr-4">
                    {/* Property / Category Badge */}
                    <span className="text-[10px] font-black uppercase tracking-wider text-primary block mb-0.5">
                        {getBoutiqueBadge()}
                    </span>

                    {/* Title */}
                    <h3 className="font-bold text-base text-zinc-900 dark:text-white leading-tight line-clamp-1">
                        {spot.name}
                    </h3>
                    
                    {/* Host */}
                    <p className="text-zinc-400 text-xs mt-1">
                        Hosted by {resolvedHostName}
                    </p>
                    
                    {/* Location */}
                    <p className="text-white/40 text-[11px] font-medium flex items-center gap-1 mt-1">
                        <span className="material-symbols-outlined text-[12px] shrink-0">location_on</span> {locationText}
                    </p>
                    
                    {/* Stats Row */}
                    <div className="flex items-center gap-2 mt-1.5 text-xs">
                        {reviewsCount > 0 ? (
                            <span className="text-zinc-900 dark:text-white flex items-center gap-1">
                                <span>⭐</span> {ratingVal.toFixed(1)} <span className="text-zinc-500">({reviewsCount})</span>
                            </span>
                        ) : (
                            <span className="text-[#059669] dark:text-emerald-400 font-semibold">
                                {t('rating_new')}
                            </span>
                        )}
                        <span className="text-zinc-500">•</span>
                        <span className="text-zinc-500 dark:text-zinc-400">{contextualInfoText}</span>
                    </div>
                </div>
                
                {/* Price block - Prominent bottom-right alignment */}
                {spotPrice > 0 && (
                    <div className="text-right shrink-0">
                        <DynamicPriceDisplay 
                            priceGEL={spotPrice} 
                            layout="card" 
                            suffix={getSuffixForSpot(spot)} 
                            className="items-end text-right"
                        />
                    </div>
                )}
            </div>
        </div>
    );
};

const PartnersListView: React.FC<PartnersListViewProps> = ({ partners, onBack, onSpotClick, initialFilter, onToggleNav, initialScroll, onSaveScroll, favorites, onToggleFavorite }) => {
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isExiting, setIsExiting] = useState(false);
  
  // Sheet State Management
  const [sheetMode, setSheetMode] = useState<SheetMode>(
      (typeof initialScroll === 'number' && initialScroll > 0) ? 'full' : 'half'
  );
  const [isScrolled, setIsScrolled] = useState(false);

  // Active Item Sync
  const [activeSpotId, setActiveSpotId] = useState<string | null>(null);
  const horizontalScrollRef = useRef<HTMLDivElement>(null);

  const [dragOffset, setDragOffset] = useState(0);
  const touchStartY = useRef<number>(0);
  const isDragging = useRef<boolean>(false);
  const scrollContentRef = useRef<HTMLDivElement>(null);

  // SCROLL RESTORATION
  useLayoutEffect(() => {
      if (scrollContentRef.current && typeof initialScroll === 'number') {
          scrollContentRef.current.scrollTop = initialScroll;
      }
  }, []);

  const handleItemClick = (callback: () => void) => {
      if (onSaveScroll && scrollContentRef.current) {
          onSaveScroll(scrollContentRef.current.scrollTop);
      }
      callback();
  };

  useEffect(() => {
      if (initialFilter && initialFilter.value) {
          setActiveCategory(initialFilter.value);
      } else {
          setActiveCategory('All');
      }
  }, [initialFilter]);

  useEffect(() => {
      if (onToggleNav) {
          onToggleNav(sheetMode !== 'hidden');
      }
  }, [sheetMode, onToggleNav]);

  useEffect(() => {
      return () => {
          if (onToggleNav) onToggleNav(true);
      };
  }, []);

  const filteredPartners = useMemo(() => {
    return partners.filter(p => {
        let matchesCategory = true;
        if (activeCategory === 'All') {
            matchesCategory = true;
        } else if (activeCategory === 'Wine & Cellars') {
            matchesCategory = p.ownerRole === UserRole.SOMMELIER;
        } else if (activeCategory === 'Food & Supra') {
            matchesCategory = p.ownerRole === UserRole.GASTRO_GUIDE;
        } else if (activeCategory === 'Stays') {
            matchesCategory = p.ownerRole === UserRole.BUSINESS_PARTNER;
        } else if (activeCategory === 'Tours') {
            matchesCategory = p.ownerRole === UserRole.LOCAL_EXPERT;
        } else {
            matchesCategory = p.businessType === activeCategory;
        }
        const matchesSearch = (p.name || '').toLowerCase().includes(searchQuery.toLowerCase()) || 
                              (p.location || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                              (p.city || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                              (p.region || '').toLowerCase().includes(searchQuery.toLowerCase());
        return matchesCategory && matchesSearch;
    });
  }, [partners, activeCategory, searchQuery]);

  // Sync Carousel Scroll
  const handleHorizontalScroll = () => {
      if (!horizontalScrollRef.current) return;
      
      const container = horizontalScrollRef.current;
      const cardWidth = container.scrollWidth / filteredPartners.length; 
      const scrollPosition = container.scrollLeft;
      const index = Math.round(scrollPosition / cardWidth);
      
      if (filteredPartners[index] && filteredPartners[index].id !== activeSpotId) {
          setActiveSpotId(filteredPartners[index].id);
      }
  };

  // Scroll carousel on active ID change
  useEffect(() => {
      if (activeSpotId && horizontalScrollRef.current) {
          const index = filteredPartners.findIndex(p => p.id === activeSpotId);
          if (index !== -1) {
              const container = horizontalScrollRef.current;
              const card = container.children[index] as HTMLElement;
              if (card && sheetMode === 'hidden') {
                  container.scrollTo({
                      left: card.offsetLeft - (container.clientWidth - card.offsetWidth) / 2,
                      behavior: 'smooth'
                  });
              }
          }
      }
  }, [activeSpotId, sheetMode]);

  const handleBack = () => {
    onBack();
  };

  const handleContentScroll = (e: React.UIEvent<HTMLDivElement>) => {
      const scrollTop = e.currentTarget.scrollTop;
      if (scrollTop > 10 && !isScrolled) {
          setIsScrolled(true);
      } else if (scrollTop <= 10 && isScrolled) {
          setIsScrolled(false);
      }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const scrollTop = scrollContentRef.current?.scrollTop || 0;
    if (sheetMode === 'full' && scrollTop > 0) {
        isDragging.current = false;
        return;
    }
    touchStartY.current = e.touches[0].clientY;
    isDragging.current = true;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging.current) return;
    const currentY = e.touches[0].clientY;
    const diff = currentY - touchStartY.current;
    const scrollTop = scrollContentRef.current?.scrollTop || 0;

    if (sheetMode === 'full') {
        if (scrollTop > 0) {
            isDragging.current = false;
            return;
        }
        if (diff < 0) return; 
    }
    setDragOffset(diff);
  };

  const handleTouchEnd = () => {
    if (!isDragging.current) return;
    isDragging.current = false;
    const threshold = 80;

    if (sheetMode === 'half') {
        if (dragOffset < -threshold) setSheetMode('full'); 
        else if (dragOffset > threshold) setSheetMode('hidden'); 
    } else if (sheetMode === 'full') {
        if (dragOffset > threshold) setSheetMode('half'); 
    } else if (sheetMode === 'hidden') {
        if (dragOffset < -threshold) setSheetMode('half'); 
    }
    setDragOffset(0);
  };

  const getSheetStyle = () => {
      const headerHeight = sheetMode === 'full' ? 0 : 80; 
      const transition = isDragging.current 
        ? 'none' 
        : 'transform 0.5s cubic-bezier(0.32, 0.72, 0, 1), border-radius 0.5s cubic-bezier(0.32, 0.72, 0, 1)';
      const height = `calc(100vh - ${headerHeight}px)`;
      let transform = `translateY(0px)`;
      let borderRadius = '2rem 2rem 0 0';

      if (sheetMode === 'full') {
          const constrainedDrag = dragOffset < 0 ? dragOffset * 0.2 : dragOffset;
          transform = `translateY(${constrainedDrag}px)`;
          if (constrainedDrag <= 0) borderRadius = '0px';
      } else if (sheetMode === 'half') {
          const halfOffset = 80; // Standard header offset for half mode
          transform = `translateY(calc(45vh - ${halfOffset}px + ${dragOffset}px))`;
      } else if (sheetMode === 'hidden') {
          // Hide vertically
          transform = `translateY(100%)`;
      }

      return {
          height: height,
          transform: transform,
          borderRadius: borderRadius,
          transition: transition,
          bottom: 0 
      };
  };

  const categories = ['All', 'Wine & Cellars', 'Food & Supra', 'Stays', 'Tours'];

  // Identify active location
  const activeSpotObj = useMemo(() => 
      filteredPartners.find(p => p.id === activeSpotId), 
  [activeSpotId, filteredPartners]);

  const activeLocation = activeSpotObj && activeSpotObj.lat && activeSpotObj.lng 
      ? { lat: activeSpotObj.lat, lng: activeSpotObj.lng } 
      : null;

  return (
    <div className={`bg-background-dark min-h-screen font-sans selection:bg-primary/30 flex flex-col overflow-hidden relative ${isExiting ? 'animate-view-close' : 'animate-view-open'}`}>
      
      <div className="fixed inset-0 z-0 h-screen w-full bg-[#f3f4f6] dark:bg-[#1f2937]">
         <MapContainer 
            center={[41.7151, 44.8271]} 
            zoom={13} 
            style={{ height: '100%', width: '100%' }}
            zoomControl={false}
            attributionControl={false}
            className={sheetMode === 'full' ? 'pointer-events-none' : ''}
         >
            <TileLayer url="https://mt0.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}" />
            <MapBoundsFitter items={filteredPartners} />
            <MapSynchronizer activeLocation={activeLocation} />

            {filteredPartners.map(spot => {
                const lat = Number(spot.lat);
                const lng = Number(spot.lng);
                if (isNaN(lat) || isNaN(lng) || !lat || !lng) return null;
                const isActive = spot.id === activeSpotId;

                return (
                    <Marker 
                        key={spot.id}
                        position={[lat, lng]}
                        icon={createBusinessIcon(spot.businessType, isActive)}
                        eventHandlers={{
                            click: () => {
                                setActiveSpotId(spot.id);
                                if (sheetMode !== 'hidden') setSheetMode('hidden');
                            }
                        }}
                    />
                );
            })}
         </MapContainer>
         
         {sheetMode === 'half' && (
            <div 
                className="absolute inset-0 z-10 cursor-pointer"
                style={{ top: '140px', bottom: '55vh' }}
                onClick={() => setSheetMode('hidden')}
            ></div>
         )}
         <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-b from-black/20 to-transparent pointer-events-none z-[15]"></div>
      </div>

      {/* FLOATING HEADER ELEMENTS */}
      <div className="fixed top-6 left-0 right-0 z-[100] flex flex-col gap-4 pointer-events-none">
         <div className="flex items-center gap-3 px-6">
            <button 
                onClick={handleBack}
                className="size-12 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 flex items-center justify-center text-zinc-900 dark:text-white active:scale-90 transition-all shrink-0 shadow-2xl pointer-events-auto"
            >
                <span className="material-symbols-outlined text-2xl">arrow_back</span>
            </button>
            <div className="flex-1 relative pointer-events-auto">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-zinc-400" />
                <input 
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search..."
                    className="w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 rounded-full py-2 pl-11 pr-4 text-sm text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:border-zinc-900 dark:focus:border-white transition-all shadow-xl font-medium"
                />
            </div>
         </div>
         
         <div className="w-full overflow-x-auto no-scrollbar flex items-center gap-2 pointer-events-auto px-6">
            {categories.map(cat => (
                <button
                    key={cat}
                    onClick={() => setActiveCategory(cat)}
                    className={`whitespace-nowrap px-5 py-2.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all border shadow-lg ${
                        activeCategory === cat 
                        ? 'bg-zinc-900 border-zinc-900 text-white dark:bg-white dark:border-white dark:text-zinc-900' 
                        : 'bg-white dark:bg-zinc-800 border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-white/70 hover:bg-zinc-100 dark:hover:bg-zinc-700 hover:text-zinc-900 dark:hover:text-white shadow-sm'
                    }`}
                >
                    {cat}
                </button>
            ))}
         </div>
      </div>

      {/* HORIZONTAL CAROUSEL (Visible only when sheet is hidden) */}
      <div 
        className={`fixed bottom-0 left-0 right-0 z-[60] pb-8 pt-4 bg-gradient-to-t from-black/80 to-transparent transition-transform duration-500 ease-out ${sheetMode === 'hidden' ? 'translate-y-0' : 'translate-y-full pointer-events-none'}`}
      >
          <div 
            ref={horizontalScrollRef}
            className="flex gap-4 px-6 overflow-x-auto snap-x snap-mandatory no-scrollbar"
            onScroll={handleHorizontalScroll}
          >
              {filteredPartners.map(spot => (
                  <PartnerCard 
                    key={`h-${spot.id}`}
                    spot={spot}
                    layout="horizontal"
                    onClick={() => handleItemClick(() => onSpotClick(spot.id, spot))}
                    isActive={spot.id === activeSpotId}
                    favorites={favorites}
                    onToggleFavorite={onToggleFavorite}
                  />
              ))}
              {/* Spacer at end */}
              <div className="w-4 shrink-0"></div>
          </div>
      </div>

      {/* FLOATING TOGGLE BUTTON */}
      <div className={`fixed left-1/2 -translate-x-1/2 z-[80] transition-all duration-500 ease-out ${sheetMode === 'hidden' ? 'bottom-[280px]' : 'bottom-8'}`}>
          <button
              onClick={() => setSheetMode(prev => prev === 'hidden' ? 'half' : 'hidden')}
              className="bg-zinc-900 dark:bg-white text-white dark:text-black px-6 py-3 rounded-full font-black text-xs uppercase tracking-widest shadow-2xl flex items-center gap-2 active:scale-95 transition-all hover:scale-105 border border-zinc-200 dark:border-white/10"
          >
              <span className="material-symbols-outlined text-lg">{sheetMode === 'hidden' ? 'format_list_bulleted' : 'map'}</span>
              {sheetMode === 'hidden' ? 'List' : 'Map'}
          </button>
      </div>

      <div 
        className="fixed inset-x-0 bottom-0 z-[70] bg-[#09090b] border-t border-white/5 flex flex-col will-change-transform overflow-hidden"
        style={getSheetStyle()}
      >
        <div 
            className="w-full h-full relative"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
        >
            <div 
                ref={scrollContentRef}
                onScroll={handleContentScroll}
                className={`absolute inset-0 px-6 pb-40 overflow-y-auto no-scrollbar transition-all duration-300 z-10 ${sheetMode === 'full' ? 'pt-56' : 'pt-16'} ${sheetMode === 'half' ? 'overflow-y-hidden' : ''}`}
            >
                <div className="pt-2 pb-4">
                    {/* Removing item count as requested */}


                    <div className="grid grid-cols-1 gap-8">
                        {filteredPartners.length > 0 ? filteredPartners.map(spot => (
                            <PartnerCard 
                                key={spot.id} 
                                spot={spot}
                                onClick={() => handleItemClick(() => onSpotClick(spot.id, spot))}
                                favorites={favorites}
                                onToggleFavorite={onToggleFavorite}
                            />
                        )) : (
                            <div className="py-20 text-center opacity-50">
                                <p className="text-sm font-bold text-zinc-500">No places found.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div 
                className={`absolute top-0 left-0 right-0 z-20 flex flex-col items-center pb-3 cursor-grab active:cursor-grabbing bg-gradient-to-b from-[#09090b] via-[#09090b]/80 to-transparent touch-none transition-all duration-300 ${sheetMode === 'full' ? 'pt-44 opacity-0 pointer-events-none' : 'pt-3 opacity-100'}`}
                onClick={() => {
                    if (dragOffset === 0) {
                        if (sheetMode === 'hidden') setSheetMode('half');
                        else if (sheetMode === 'half') setSheetMode('full');
                        else setSheetMode('half');
                    }
                }}
            >
                <div className="w-10 h-1 bg-zinc-300 dark:bg-zinc-600 rounded-full mb-2 pointer-events-none"></div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default PartnersListView;