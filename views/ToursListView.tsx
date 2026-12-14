import React, { useState, useEffect, useMemo, useRef, useLayoutEffect } from 'react';
import { renderToString } from 'react-dom/server';
import { SlidersHorizontal, CalendarDots, MoneyWavy, Star, Cheers, ListDashes, MapTrifold, ArrowUp, Wine, ForkKnife, CastleTurret, Car } from "@phosphor-icons/react";
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faDungeon } from '@fortawesome/free-solid-svg-icons';
import { supabase } from '../supabase';
import { motion, AnimatePresence } from 'motion/react';
import { Tour, TourCategory, UserRole, BusinessSpot } from '../types';
import { Grape, UtensilsCrossed, Star as LucideStar, StarHalf as LucideStarHalf } from 'lucide-react';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import * as L from 'leaflet';
import { useLanguage } from '../contexts/LanguageContext';
import { DynamicPriceDisplay } from '../components/DynamicPriceDisplay';
import { useExchangeRate } from '../src/hooks/useExchangeRate';
import { EXPERIENCE_CATEGORIES, FALLBACK_IMAGE } from '../constants';
import {
  ExplorerFilterPayload,
  globalGetCategoryBadge,
  globalGetTourTitle,
  globalGetTourRating,
  globalGetPriceSuffix,
  isTourAvailableOnDates,
  matchesDurationFilter,
  matchesTimeOfDayFilter,
  matchesLanguagesFilter,
  matchesTourMainCategory,
  isStayAvailableOnDates,
  isStaySpot,
  getStayPropertyCategory,
  normalizeStayPropertyCategory,
  filterWineFoodPartners,
} from './ExplorerHome';

interface ToursListViewProps {
  tours: Tour[];
  partners?: BusinessSpot[];
  onBack: () => void;
  onTourClick: (id: string) => void;
  onSpotClick?: (id: string, partner?: BusinessSpot) => void;
  guideId?: string;
  initialFilter?: { type: 'city' | 'category' | 'all' | 'filtered'; value?: string; initialSheetMode?: SheetMode; filters?: ExplorerFilterPayload };
  onToggleNav?: (visible: boolean) => void; 
  initialScroll?: number;
  onSaveScroll?: (pos: number) => void;
  onToggleFavorite?: (itemId: string, type: 'tour' | 'spot') => void;
  favorites?: any[];
  onRefresh?: () => void;
  selectedActivityTypes?: string[];
  setSelectedActivityTypes?: React.Dispatch<React.SetStateAction<string[]>>;
}

type SheetMode = 'hidden' | 'half' | 'full';

// --- CUSTOM MAP COMPONENTS ---

// 1. Helper to auto-zoom to fit all markers
const MapBoundsFitter = ({ tours }: { tours: Tour[] }) => {
    const map = useMap();
    
    useEffect(() => {
        if (!map || tours.length === 0) return;

        // Create empty bounds
        const bounds = L.latLngBounds([]);
        let hasValidPoints = false;

        // Extend bounds safely
        tours.forEach(t => {
            const lat = Number(t.lat);
            const lng = Number(t.lng);
            // Check for valid numbers (not NaN, not null/undefined implicit conversion)
            if (!isNaN(lat) && !isNaN(lng) && t.lat !== null && t.lng !== null) {
                bounds.extend([lat, lng]);
                hasValidPoints = true;
            }
        });

        if (hasValidPoints && bounds.isValid()) {
            const fit = () => {
                try {
                    map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
                } catch (e) {
                    // Silent catch to prevent console warnings during transitions/resizes
                }
            };

            // Check if map container has dimensions
            const size = map.getSize();
            if (size.x > 0 && size.y > 0) {
                fit();
            } else {
                // If map is hidden/zero-size (e.g. initial render behind sheet), invalidate and retry
                map.invalidateSize();
                setTimeout(fit, 200);
            }
        }
    }, [tours, map]);

    return null;
};

// 2. Custom Price Marker Icon Generator
const createPriceIcon = (displayPrice: string, displaySymbol: string, isActive: boolean = false, isWineIcon: boolean = false, isCellarIcon: boolean = false, isVineyardIcon: boolean = false, isCulinaryIcon: boolean = false, isFeastIcon: boolean = false, isHistoricalIcon: boolean = false, isLogisticsIcon: boolean = false) => {
    const bgClass = isActive 
        ? 'bg-white text-primary scale-110 z-[500]' 
        : 'bg-white text-zinc-900 dark:bg-zinc-900 dark:text-white';
        
    const borderClass = isActive
         ? 'border-primary shadow-xl shadow-primary/20'
         : 'border-zinc-200 dark:border-white/20';

    const innerContent = isCellarIcon
        ? renderToString(<FontAwesomeIcon icon={faDungeon} style={{ color: 'currentColor' }} />)
        : isVineyardIcon
            ? renderToString(<Grape size={16} />)
            : isCulinaryIcon
                ? renderToString(<ForkKnife size={16} weight="fill" />)
                : isFeastIcon
                    ? renderToString(<UtensilsCrossed size={16} />)
                    : isHistoricalIcon
                        ? renderToString(<CastleTurret size={16} weight="fill" />)
                        : isLogisticsIcon
                            ? renderToString(<Car size={16} weight="fill" />)
                            : isWineIcon 
                                ? renderToString(<Wine size={16} weight="fill" />)
                                : `<span>${displaySymbol}${displayPrice}</span>`;

    return new L.DivIcon({
        className: 'bg-transparent', // Remove default square
        html: `
            <div class="relative group cursor-pointer transition-transform duration-300 ${isActive ? 'scale-110 z-[1000]' : 'hover:scale-110 hover:z-[900]'}">
                <div class="${bgClass} font-black px-3 py-1.5 rounded-full shadow-lg border ${borderClass} text-xs whitespace-nowrap flex items-center justify-center gap-0.5 transform transition-all">
                    ${innerContent}
                </div>
                <div class="absolute -bottom-1 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-t-[4px] ${isActive ? 'border-t-primary' : 'border-t-white dark:border-t-zinc-900'}"></div>
            </div>
        `,
        iconSize: [40, 30], // Approximate size
        iconAnchor: [20, 30] // Anchor at bottom center
    });
};

// 3. Map Synchronizer - Pans map when active item changes
const MapSynchronizer = ({ activeLocation }: { activeLocation: { lat: number, lng: number } | null }) => {
    const map = useMap();
    useEffect(() => {
        if (activeLocation && map) {
            map.setView([activeLocation.lat, activeLocation.lng], 15, {
                animate: true,
                duration: 0.5
            });
        }
    }, [activeLocation, map]);
    return null;
};

// 4. Map Click Handler - Resets active tour when clicking empty map space
const MapClickHandler = ({ onMapClick }: { onMapClick: () => void }) => {
    useMapEvents({
        click: () => onMapClick()
    });
    return null;
};

// 5. Map Zoom Tracker - Synchronizes zoom level to React state
const MapZoomTracker = ({ onZoomChange }: { onZoomChange: (zoom: number) => void }) => {
    const map = useMapEvents({
        zoomend: () => {
            onZoomChange(map.getZoom());
        }
    });

    useEffect(() => {
        if (map) {
            onZoomChange(map.getZoom());
        }
    }, [map, onZoomChange]);

    return null;
};

// 6. Map Ref Holder - Keeps current Map instance in parent React ref
const MapRefHolder = ({ mapRef }: { mapRef: React.MutableRefObject<L.Map | null> }) => {
    const map = useMap();
    useEffect(() => {
        if (map) {
            mapRef.current = map;
        }
        return () => {
            mapRef.current = null;
        };
    }, [map, mapRef]);
    return null;
};

// 7. Custom Category Marker Icon Generator (Medium Zoom: Transition to showing only the category icons in small white bubbles)
const createCategoryIcon = (isActive: boolean = false, isWineIcon: boolean = false, isCellarIcon: boolean = false, isVineyardIcon: boolean = false, isCulinaryIcon: boolean = false, isFeastIcon: boolean = false, isHistoricalIcon: boolean = false, isLogisticsIcon: boolean = false) => {
    const bgClass = isActive 
        ? 'bg-white text-primary scale-110' 
        : 'bg-white text-zinc-900 dark:bg-zinc-900 dark:text-white';
        
    const borderClass = isActive
         ? 'border-primary shadow-xl shadow-primary/20'
         : 'border-zinc-200 dark:border-white/20';

    const innerContent = isCellarIcon
        ? renderToString(<FontAwesomeIcon icon={faDungeon} style={{ color: 'currentColor' }} />)
        : isVineyardIcon
            ? renderToString(<Grape size={16} />)
            : isCulinaryIcon
                ? renderToString(<ForkKnife size={16} weight="fill" />)
                : isFeastIcon
                    ? renderToString(<UtensilsCrossed size={16} />)
                    : isHistoricalIcon
                        ? renderToString(<CastleTurret size={16} weight="fill" />)
                        : isLogisticsIcon
                            ? renderToString(<Car size={16} weight="fill" />)
                            : isWineIcon 
                                ? renderToString(<Wine size={16} weight="fill" />)
                                : renderToString(<Wine size={16} />);

    return new L.DivIcon({
        className: 'bg-transparent',
        html: `
            <div class="relative group cursor-pointer transition-transform duration-300 ${isActive ? 'scale-110 z-[1000]' : 'hover:scale-110 hover:z-[900]'}">
                <div class="${bgClass} font-black w-8 h-8 rounded-full shadow-md border ${borderClass} whitespace-nowrap flex items-center justify-center transform transition-all">
                    ${innerContent}
                </div>
            </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
    });
};

// 8. Custom Cluster Marker Icon Generator (Low Zoom: Show only the Clusters / Numbers)
const createClusterIcon = (count: number) => {
    // Size slightly increases based on count
    let size = 36;
    if (count >= 50) size = 52;
    else if (count >= 10) size = 44;
    else if (count >= 5) size = 40;

    return new L.DivIcon({
        className: 'bg-transparent',
        html: `
            <div class="flex items-center justify-center rounded-full bg-white text-black font-extrabold border border-black/15 shadow-md hover:scale-105 transition-all duration-200 cursor-pointer" style="width: ${size}px; height: ${size}px; font-size: ${size > 40 ? 14 : 12}px;">
                ${count}
            </div>
        `,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2]
    });
};

// --- SUB COMPONENT: TOUR CARD WITH CAROUSEL ---
interface TourCardProps {
    tour: Tour;
    onClick: () => void;
    layout?: 'vertical' | 'horizontal';
    isActive?: boolean;
    onToggleFavorite?: (itemId: string, type: 'tour' | 'spot') => void;
    isFavorite?: boolean;
}

const TourCard: React.FC<TourCardProps> = ({ 
    tour, 
    onClick,
    layout = 'vertical',
    isActive = false,
    onToggleFavorite,
    isFavorite = false
}) => {
    const { t } = useLanguage();
    const [activeSlide, setActiveSlide] = useState(0);
    // Combine main image and gallery into one array
    const displayImages = useMemo(() => [tour.image, ...(tour.gallery || [])].filter(Boolean), [tour]);

    const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
        const width = e.currentTarget.offsetWidth;
        const scrollLeft = e.currentTarget.scrollLeft;
        const index = Math.round(scrollLeft / width);
        setActiveSlide(index);
    };

    let locationText = '';
    if (tour.city && tour.region) {
        locationText = `${tour.city}, ${tour.region}`;
    } else if (tour.locations && tour.locations.length > 0) {
        locationText = tour.locations.slice(0, 2).join(', ');
        if (tour.locations.length > 2) locationText += ` +${tour.locations.length - 2}`;
    } else {
        locationText = tour.location || 'Georgia';
    }

    const isHorizontal = layout === 'horizontal';

    const getBoutiqueBadge = () => {
        const category = (tour.listingCategory || tour.types?.[0] || tour.category || '').toLowerCase();
        const isDriver = tour.guideRole === 'Driver' || category === 'transport' || category === 'driver' || category === 'transfer';
        if (isDriver) return t('badge_transfer');
        if (category.includes('wine')) return t('badge_wine_tasting');
        if (category.includes('stay') || category.includes('acc') || category.includes('hotel')) return t('badge_stay');
        
        const rawCat = tour.category || tour.listingCategory || tour.types?.[0] || '';
        if (!rawCat) return (t('badge_experience') !== 'badge_experience' ? t('badge_experience') : 'EXPERIENCE');
        
        const directKey = `badge_${rawCat.toLowerCase().replace(/ /g, '_')}` as any;
        const directVal = t(directKey);
        if (directVal !== directKey) return directVal.toUpperCase();

        return rawCat.toUpperCase();
    };

    const getSuffixForTour = (tourItem: any) => {
        const category = (tourItem.listingCategory || tourItem.types?.[0] || tourItem.category || '').toLowerCase();
        const isDriver = tourItem.guideRole === 'Driver' || category === 'transport' || category === 'driver' || category === 'transfer';
        if (isDriver) return t('price_suffix_trip');
        if (category.includes('stay') || category.includes('acc') || category.includes('hotel')) return t('price_suffix_night');
        return t('price_suffix_person');
    };

    const resolvedHostName = tour.profiles?.full_name || tour.hostName || tour.guideName || t('expert_guide');
    const ratingVal = tour.rating || 5.0;
    const reviewsCount = tour.reviews || 0;
    const isDriverOfTour = tour.guideRole === 'Driver' || (tour.listingCategory || '').toLowerCase() === 'transport' || (tour.category || '').toLowerCase() === 'transport';

    const durationText = (() => {
        if (!tour.duration) return `🕒 ${t('duration_8_hours')}`;
        const hoursStr = tour.duration.replace(/[^0-9.]/g, '');
        const hoursNum = parseFloat(hoursStr) || 8;
        return `🕒 ${t('duration_hours', { count: hoursNum })}`;
    })();
    const driverText = `👤 ${t('capacity_people', { count: tour.capacity || tour.maxGuests || 4 })}`;
    const contextualInfoText = isDriverOfTour ? driverText : durationText;

    return (
        <div 
            className={`group block ${isHorizontal ? 'bg-white dark:bg-zinc-900 w-[85vw] sm:w-[320px] rounded-[2rem] p-3 shadow-xl border border-zinc-200 dark:border-white/10 flex-none snap-center transition-all duration-300' : 'bg-transparent'}`}
            onClick={onClick}
        >
            <div 
                className={`relative overflow-hidden bg-zinc-200 dark:bg-zinc-800 isolate transform-gpu ${isHorizontal ? 'aspect-[16/10] rounded-[1.5rem] mb-3' : 'aspect-[20/19] sm:aspect-video md:aspect-[4/3] rounded-2xl mb-3 border border-black/5 dark:border-white/10'}`}
                style={{ WebkitMaskImage: '-webkit-radial-gradient(white, black)' }}
            >
                
                {/* Horizontal Scrollable Images */}
                <div 
                    className="flex w-full h-full overflow-x-auto snap-x snap-mandatory no-scrollbar"
                    onScroll={handleScroll}
                >
                    {displayImages.map((img, i) => (
                        <motion.img 
                            key={i}
                            src={img} 
                            className="w-full h-full flex-none snap-center object-cover transition-transform duration-700 cursor-pointer" 
                            alt={`${tour.title} - ${i}`} 
                            referrerPolicy="no-referrer"
                        />
                    ))}
                </div>

                {/* Pagination Dots (Only if more than 1 image) */}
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

                {/* Overlays */}
                <button 
                    onClick={(e) => {
                        e.stopPropagation();
                        if (onToggleFavorite) onToggleFavorite(tour.id, 'tour');
                    }}
                    className="absolute top-3 right-3 size-8 rounded-full bg-white/95 dark:bg-black/40 backdrop-blur-md flex items-center justify-center text-zinc-900 dark:text-white active:scale-90 transition-all shadow-md z-20"
                >
                    <span className={`material-symbols-outlined text-lg transition-all duration-300 ${isFavorite ? 'text-red-500 fill-1' : 'text-zinc-900 dark:text-white'}`} style={{ fontVariationSettings: isFavorite ? "'FILL' 1" : "'FILL' 0" }}>
                        favorite
                    </span>
                </button>

                {/* Premium White/Black Badge Pill */}
                <div className="absolute top-3 left-3 bg-white dark:bg-black text-zinc-900 dark:text-white px-2.5 py-1 rounded-full text-[8px] font-black uppercase tracking-widest shadow-md z-20 pointer-events-none border border-zinc-100 dark:border-white/15">
                    {getBoutiqueBadge()}
                </div>
            </div>

            {/* Info Section - Modern Boutique Layout */}
            <div className="flex justify-between items-end px-1 mt-2">
                <div className="flex-1 min-w-0 pr-4">
                    {/* Title */}
                    <h3 className="font-bold text-base text-zinc-900 dark:text-white leading-tight line-clamp-1">
                        {globalGetTourTitle(tour)}
                    </h3>
                    
                    {/* Host */}
                    <p className="text-zinc-400 dark:text-zinc-500 text-xs mt-1">
                        {t('tour_hosted_by', { name: resolvedHostName })}
                    </p>
                    
                    {/* Location */}
                    <p className="text-zinc-500 dark:text-white/40 text-[11px] font-medium flex items-center gap-1 mt-1">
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
                <div className="text-right shrink-0">
                    <DynamicPriceDisplay 
                        priceGEL={tour.price} 
                        layout="card" 
                        suffix={getSuffixForTour(tour)} 
                        className="items-end text-right"
                    />
                </div>
            </div>
        </div>
    );
};

interface HorizontalRowCardProps {
    tour: Tour;
    onClick: () => void;
    onToggleFavorite?: (itemId: string, type: 'tour' | 'spot') => void;
    isFavorite?: boolean;
}

const HorizontalRowCard: React.FC<HorizontalRowCardProps> = ({ 
    tour, 
    onClick, 
    onToggleFavorite, 
    isFavorite = false 
}) => {
    const { convertPrice, currencySymbol } = useExchangeRate();
    const { t } = useLanguage();
    
    // Combine main image and gallery
    const displayImages = [tour.image, ...(tour.gallery || [])].filter(Boolean);
    const mainImage = displayImages[0];

    const locationText = useMemo(() => {
        if (tour.city && tour.region) {
            return `${tour.city}, ${tour.region}`;
        } else if (tour.locations && tour.locations.length > 0) {
            let text = tour.locations.slice(0, 2).join(', ');
            if (tour.locations.length > 2) text += ` +${tour.locations.length - 2}`;
            return text;
        }
        return tour.location || 'Georgia';
    }, [tour]);

    const resolvedHostName = tour.profiles?.full_name || tour.hostName || tour.guideName || 'Expert Guide';

    const ratingVal = tour.rating || 5.0;
    const reviewsCount = tour.reviews || 0;
    const isDriver = tour.guideRole === 'Driver' || (tour.listingCategory || '').toLowerCase() === 'transport' || (tour.category || '').toLowerCase() === 'transport';

    const getBoutiqueBadge = () => {
        const category = (tour.listingCategory || tour.types?.[0] || tour.category || '').toLowerCase();
        const isD = tour.guideRole === 'Driver' || category === 'transport' || category === 'driver' || category === 'transfer';
        if (isD) return t('badge_transfer');
        if (category.includes('wine')) return t('badge_wine_tasting');
        if (category.includes('stay') || category.includes('acc') || category.includes('hotel')) return t('badge_stay');

        const rawCat = tour.category || tour.listingCategory || tour.types?.[0] || '';
        if (!rawCat) return (t('badge_experience') !== 'badge_experience' ? t('badge_experience') : 'EXPERIENCE');
        
        const directKey = `badge_${rawCat.toLowerCase().replace(/ /g, '_')}` as any;
        const directVal = t(directKey);
        if (directVal !== directKey) return directVal.toUpperCase();

        return rawCat.toUpperCase();
    };

    const getSuffixForTour = (tourItem: any) => {
        const category = (tourItem.listingCategory || tourItem.types?.[0] || tourItem.category || '').toLowerCase();
        const isD = tourItem.guideRole === 'Driver' || category === 'transport' || category === 'driver' || category === 'transfer';
        if (isD) return t('price_suffix_trip');
        if (category.includes('stay') || category.includes('acc') || category.includes('hotel')) return t('price_suffix_night');
        return t('price_suffix_person');
    };

    const durationText = (() => {
        if (!tour.duration) return `🕒 ${t('duration_8_hours')}`;
        const hoursStr = tour.duration.replace(/[^0-9.]/g, '');
        const hoursNum = parseFloat(hoursStr) || 8;
        return `🕒 ${t('duration_hours', { count: hoursNum })}`;
    })();
    const driverText = `👤 ${t('capacity_people', { count: tour.capacity || tour.maxGuests || 4 })}`;
    const contextualInfoText = isDriver ? driverText : durationText;

    return (
        <div 
            onClick={onClick}
            className="flex gap-5 py-6 border-b border-zinc-100 dark:border-white/5 hover:bg-zinc-50/50 dark:hover:bg-white/[0.02] active:scale-[0.99] transition-all duration-200 cursor-pointer text-zinc-900 dark:text-white group"
        >
            {/* Left Image */}
            <div className="relative w-32 h-32 md:w-40 md:h-40 rounded-2xl overflow-hidden shrink-0 aspect-square shadow-sm">
                <img 
                    src={mainImage} 
                    alt={tour.title}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                />
                
                {/* Heart overlay */}
                <button 
                    onClick={(e) => {
                        e.stopPropagation();
                        if (onToggleFavorite) onToggleFavorite(tour.id, 'tour');
                    }}
                    className="absolute top-2 right-2 size-7 rounded-full bg-white/95 dark:bg-black/40 backdrop-blur-md flex items-center justify-center text-zinc-900 dark:text-white active:scale-90 transition-all shadow-md z-20"
                >
                    <span 
                        className={`material-symbols-outlined text-xs transition-all duration-350 ${isFavorite ? 'text-red-500 fill-1' : 'text-zinc-900 dark:text-white'}`}
                        style={{ fontVariationSettings: isFavorite ? "'FILL' 1" : "'FILL' 0" }}
                    >
                        favorite
                    </span>
                </button>

                <div className="flex justify-between items-end mt-2">
                    <div className="inline-block bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest border border-zinc-200 dark:border-white/10">
                        {getBoutiqueBadge()}
                    </div>
                    <div className="text-right">
                        <DynamicPriceDisplay 
                            priceGEL={tour.price} 
                            layout="card" 
                            suffix={getSuffixForTour(tour)} 
                            className="items-end text-right"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};

interface HorizontalSpotCardProps {
    spot: BusinessSpot;
    onClick: () => void;
    onToggleFavorite?: (itemId: string, type: 'tour' | 'spot') => void;
    isFavorite?: boolean;
}

const HorizontalSpotCard: React.FC<HorizontalSpotCardProps> = ({
    spot,
    onClick,
    onToggleFavorite,
    isFavorite = false,
}) => {
    const { t } = useLanguage();
    const displayImage = spot.image || spot.gallery?.[0] || FALLBACK_IMAGE;
    const isStay = isStaySpot(spot);
    const locationText = spot.city && spot.region ? `${spot.city}, ${spot.region}` : (spot.location || spot.city || 'Georgia');
    const ratingVal = spot.rating || 4.9;
    const reviewsCount = (spot as any).reviews || 0;
    const price = spot.pricePerNight || spot.basePrice || (spot as any).price || 0;
    const badgeLabel = isStay ? (t('badge_stay') || 'STAY') : ((spot.category || spot.businessType || 'PARTNER').toUpperCase());

    return (
        <div
            onClick={onClick}
            className="flex gap-5 py-6 border-b border-zinc-100 dark:border-white/5 hover:bg-zinc-50/50 dark:hover:bg-white/[0.02] active:scale-[0.99] transition-all duration-200 cursor-pointer text-zinc-900 dark:text-white group"
        >
            <div className="relative w-32 h-32 md:w-40 md:h-40 rounded-2xl overflow-hidden shrink-0 aspect-square shadow-sm">
                <img
                    src={displayImage}
                    alt={spot.name}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                />
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        if (onToggleFavorite) onToggleFavorite(spot.id, 'spot');
                    }}
                    className="absolute top-2 right-2 size-7 rounded-full bg-white/95 dark:bg-black/40 backdrop-blur-md flex items-center justify-center text-zinc-900 dark:text-white active:scale-90 transition-all shadow-md z-20"
                >
                    <span
                        className={`material-symbols-outlined text-xs transition-all duration-350 ${isFavorite ? 'text-red-500 fill-1' : 'text-zinc-900 dark:text-white'}`}
                        style={{ fontVariationSettings: isFavorite ? "'FILL' 1" : "'FILL' 0" }}
                    >
                        favorite
                    </span>
                </button>
                <div className="absolute top-2 left-2 bg-white dark:bg-black text-zinc-900 dark:text-white px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest shadow-md z-20 pointer-events-none border border-zinc-100 dark:border-white/15">
                    {badgeLabel}
                </div>
            </div>

            <div className="flex-1 flex flex-col justify-between py-1 min-w-0">
                <div>
                    <h3 className="font-bold text-sm md:text-base text-zinc-900 dark:text-white leading-tight line-clamp-1">
                        {spot.name}
                    </h3>
                    <p className="text-zinc-400 dark:text-white/40 text-[11px] font-medium flex items-center gap-1 mt-1">
                        <span className="material-symbols-outlined text-[12px] shrink-0">location_on</span> {locationText}
                    </p>
                    <div className="flex items-center gap-2 mt-1.5 text-xs">
                        {reviewsCount > 0 || (spot.rating || 0) > 0 ? (
                            <span className="text-zinc-900 dark:text-white flex items-center gap-1">
                                <span>⭐</span> {ratingVal.toFixed(1)} {reviewsCount > 0 && <span className="text-zinc-400 dark:text-white/40">({reviewsCount})</span>}
                            </span>
                        ) : (
                            <span className="text-[#059669] dark:text-emerald-400 font-semibold">{t('rating_new')}</span>
                        )}
                    </div>
                </div>

                {price > 0 && (
                    <div className="flex justify-end items-end">
                        <div className="text-right">
                            <DynamicPriceDisplay
                                priceGEL={price}
                                layout="card"
                                suffix={isStay ? (t('price_suffix_night') || '/night') : (t('price_suffix_person') || '/person')}
                                className="items-end text-right"
                            />
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

const ACTIVITY_TYPES = EXPERIENCE_CATEGORIES;

const ToursListView: React.FC<ToursListViewProps> = ({ 
  tours, 
  partners = [],
  onBack, 
  onTourClick, 
  onSpotClick,
  guideId, 
  initialFilter, 
  onToggleNav, 
  initialScroll, 
  onSaveScroll, 
  onToggleFavorite, 
  favorites = [], 
  onRefresh,
  selectedActivityTypes = [],
  setSelectedActivityTypes
}) => {
  const { t, language } = useLanguage();
  const { convertPrice, currencySymbol } = useExchangeRate();
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('recent_searches');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const addRecentSearch = (query: string) => {
    const trimmed = query.trim();
    if (!trimmed || trimmed.length < 1) return;
    
    try {
      const saved = localStorage.getItem('recent_searches');
      const prev = saved ? JSON.parse(saved) : [];
      const filtered = prev.filter((item: string) => item.toLowerCase() !== trimmed.toLowerCase());
      const updated = [trimmed, ...filtered].slice(0, 10);
      localStorage.setItem('recent_searches', JSON.stringify(updated));
      setRecentSearches(updated);
    } catch (e) {
      console.error('Failed to save recent search:', e);
    }
  };

  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [activeCity, setActiveCity] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isExiting, setIsExiting] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [zoomLevel, setZoomLevel] = useState<number>(13);
  const mapRef = useRef<L.Map | null>(null);

  // --- VIATOR-STYLE FILTER STATE ---
  const lastSurgicalFetchRef = useRef<number>(0);
  const [activePillOverlay, setActivePillOverlay] = useState<'filters' | null>(null);
  const [filtersModalActiveSection, setFiltersModalActiveSection] = useState<'all' | 'price' | 'rating'>('all');
  const [filterMainCategory, setFilterMainCategory] = useState<'all' | 'tours' | 'stays' | 'wine_food' | 'transport'>('all');
  const [filterDates, setFilterDates] = useState<{ start: number | null; end: number | null }>({ start: null, end: null });
  const [filterMinGEL, setFilterMinGEL] = useState<number>(0);
  const [filterMaxGEL, setFilterMaxGEL] = useState<number>(500);
  const [filterRatingOption, setFilterRatingOption] = useState<number | null>(null);
  const [localActivityTypes, setLocalActivityTypes] = useState<string[]>([]);
  const filterActivityTypes = selectedActivityTypes !== undefined ? selectedActivityTypes : localActivityTypes;
  const setFilterActivityTypes = setSelectedActivityTypes !== undefined ? setSelectedActivityTypes : setLocalActivityTypes;
  const [filterPropertyTypes, setFilterPropertyTypes] = useState<string[]>([]);
  const [filterAmenities, setFilterAmenities] = useState<string[]>([]);
  const [filterStayGuests, setFilterStayGuests] = useState<number>(1);
  const [filterTimes, setFilterTimes] = useState<string[]>([]);
  const [filterDurations, setFilterDurations] = useState<string[]>([]);
  const [filterLanguages, setFilterLanguages] = useState<string[]>([]);
  const [filterHostType, setFilterHostType] = useState<'All' | 'Sommelier' | 'Guide' | 'Driver'>('All');

  // Temp states for the modal
  const [tempDates, setTempDates] = useState<{ start: number | null; end: number | null }>({ start: null, end: null });
  const [tempMinGEL, setTempMinGEL] = useState<number>(0);
  const [tempMaxGEL, setTempMaxGEL] = useState<number>(500);
  const [tempRatingOption, setTempRatingOption] = useState<number | null>(null);
  const [tempActivityTypes, setTempActivityTypes] = useState<string[]>([]);
  const [tempTimes, setTempTimes] = useState<string[]>([]);
  const [tempDurations, setTempDurations] = useState<string[]>([]);
  const [tempLanguages, setTempLanguages] = useState<string[]>([]);
  const [tempHostType, setTempHostType] = useState<'All' | 'Sommelier' | 'Guide' | 'Driver'>('All');

  const getCategoryBadge = (tour: any) => {
    return tour.category || tour.listingCategory || '';
  };

  const toggleActivityType = (activity: string) => {
    setTempActivityTypes(prev => 
      prev.includes(activity) ? prev.filter(a => a !== activity) : [...prev, activity]
    );
  };

  const toggleTimeOfDay = (time: string) => {
    setTempTimes(prev => 
      prev.includes(time) ? prev.filter(t => t !== time) : [...prev, time]
    );
  };

  const toggleDuration = (dur: string) => {
    setTempDurations(prev => 
      prev.includes(dur) ? prev.filter(d => d !== dur) : [...prev, dur]
    );
  };

  const toggleLanguage = (lang: string) => {
    setTempLanguages(prev => 
      prev.includes(lang) ? prev.filter(l => l !== lang) : [...prev, lang]
    );
  };

  // Show All buttons togglers
  const [showAllActivities, setShowAllActivities] = useState<boolean>(false);
  const [showAllLanguages, setShowAllLanguages] = useState<boolean>(false);
  const [isAllMonthsCalendarOpen, setIsAllMonthsCalendarOpen] = useState(false);
  const [isActivitiesPickerOpen, setIsActivitiesPickerOpen] = useState(false);

  const triggerSurgicalFetch = () => {
    const now = Date.now();
    if (now - lastSurgicalFetchRef.current > 120000) {
      lastSurgicalFetchRef.current = now;
      if (onRefresh) {
        onRefresh();
      }
    }
  };

  const [currentMonth, setCurrentMonth] = useState(new Date(2026, 5, 1)); // June 2026

  const formatDateRange = (start: number | null, end: number | null) => {
    if (!start) return t('select_dates');
    const startDate = new Date(start);
    const startStr = startDate.toLocaleDateString(language, { month: 'short', day: 'numeric' });
    if (!end) return startStr;
    const endDate = new Date(end);
    if (startDate.getMonth() === endDate.getMonth() && startDate.getFullYear() === endDate.getFullYear()) {
      return `${startStr} – ${endDate.getDate()}`;
    } else {
      const endStr = endDate.toLocaleDateString(language, { month: 'short', day: 'numeric' });
      return `${startStr} – ${endStr}`;
    }
  };

  const monthsToRender = useMemo(() => {
    const items = [];
    const startYear = 2026;
    const startMonth = 5; // June 2026 (index 5)
    for (let i = 0; i < 12; i++) {
      const d = new Date(startYear, startMonth + i, 1);
      items.push({
        year: d.getFullYear(),
        month: d.getMonth(),
        label: d.toLocaleString(language, { month: 'long', year: 'numeric' })
      });
    }
    return items;
  }, [language]);

  const handlePrevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  };

  const handleDateClickLocal = (day: number) => {
    const selectedDate = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day).getTime();

    if (!tempDates.start || (tempDates.start && tempDates.end)) {
      setTempDates({ start: selectedDate, end: null });
    } else {
      if (selectedDate < tempDates.start) {
        setTempDates({ start: selectedDate, end: tempDates.start });
      } else if (selectedDate === tempDates.start) {
        setTempDates({ start: null, end: null });
      } else {
        setTempDates({ start: tempDates.start, end: selectedDate });
      }
    }
  };

  const openFiltersModal = (targetSection: 'all' | 'price' | 'rating' = 'all') => {
    setTempDates(filterDates);
    setTempMinGEL(filterMinGEL);
    setTempMaxGEL(filterMaxGEL);
    setTempRatingOption(filterRatingOption);
    setTempActivityTypes([...filterActivityTypes]);
    setTempTimes([...filterTimes]);
    setTempDurations([...filterDurations]);
    setTempLanguages([...filterLanguages]);
    setTempHostType(filterHostType);
    setFiltersModalActiveSection(targetSection);
    setActivePillOverlay('filters');
  };

  const openCalendarDirectly = () => {
    setTempDates(filterDates);
    setTempMinGEL(filterMinGEL);
    setTempMaxGEL(filterMaxGEL);
    setTempRatingOption(filterRatingOption);
    setTempActivityTypes([...filterActivityTypes]);
    setTempTimes([...filterTimes]);
    setTempDurations([...filterDurations]);
    setTempLanguages([...filterLanguages]);
    setIsAllMonthsCalendarOpen(true);
  };

  const openActivitiesDirectly = () => {
    setTempDates(filterDates);
    setTempMinGEL(filterMinGEL);
    setTempMaxGEL(filterMaxGEL);
    setTempRatingOption(filterRatingOption);
    setTempActivityTypes([...filterActivityTypes]);
    setTempTimes([...filterTimes]);
    setTempDurations([...filterDurations]);
    setTempLanguages([...filterLanguages]);
    setIsActivitiesPickerOpen(true);
  };

  const applyFilters = () => {
    setFilterDates(tempDates);
    setFilterMinGEL(tempMinGEL);
    setFilterMaxGEL(tempMaxGEL);
    setFilterRatingOption(tempRatingOption);
    setFilterActivityTypes(tempActivityTypes);
    setFilterTimes(tempTimes);
    setFilterDurations(tempDurations);
    setFilterLanguages(tempLanguages);
    setFilterHostType(tempHostType);
    setActivePillOverlay(null);
    triggerSurgicalFetch();
  };

  const clearAllFilters = () => {
    setTempDates({ start: null, end: null });
    setTempMinGEL(0);
    setTempMaxGEL(500);
    setTempRatingOption(null);
    setTempActivityTypes([]);
    setTempTimes([]);
    setTempDurations([]);
    setTempLanguages([]);
    setTempHostType('All');

    setFilterMainCategory('all');
    setFilterDates({ start: null, end: null });
    setFilterMinGEL(0);
    setFilterMaxGEL(500);
    setFilterRatingOption(null);
    setFilterActivityTypes([]);
    setFilterPropertyTypes([]);
    setFilterAmenities([]);
    setFilterStayGuests(1);
    setFilterTimes([]);
    setFilterDurations([]);
    setFilterLanguages([]);
    setFilterHostType('All');

    setActiveCategory('All');
    setSearchQuery('');
    setActiveCity(null);
  };
  const guideName = useMemo(() => {
    if (!guideId || guideId === 'all') return null;
    const tourWithGuide = tours.find(t => t.guideId === guideId);
    return tourWithGuide?.guideName || null;
  }, [tours, guideId]);
  
  // Sheet State Management
  const [sheetMode, setSheetMode] = useState<SheetMode>(
      initialFilter?.initialSheetMode || 'full'
  );
  const [isScrolled, setIsScrolled] = useState(false);

  // Active Item for Map Sync
  const [activeTourId, setActiveTourId] = useState<string | null>(null);
  const horizontalScrollRef = useRef<HTMLDivElement>(null);
  const isProgrammaticScrollRef = useRef<boolean>(false);

  // Dragging Logic State
  const [dragOffset, setDragOffset] = useState(0);
  const touchStartY = useRef<number>(0);
  const touchStartX = useRef<number>(0);
  const isDragging = useRef<boolean>(false);
  const scrollContentRef = useRef<HTMLDivElement>(null);

  const categories = ['All', 'Wine & Cellars', 'Food & Supra', 'Stays', 'Tours'];

  const [isLocalNavVisible, setIsLocalNavVisible] = useState(true);

  // SCROLL RESTORATION FOR VIEW MODES (List vs Map toggle)
  const listScrollPosRef = useRef<number>(0);
  const lastListScrollY = useRef<number>(0);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    if (viewMode !== 'list') return;

    const handleScroll = () => {
      const currentY = window.scrollY;
      listScrollPosRef.current = currentY;

      setShowScrollTop(currentY > 300);

      // Scroll to hide navigation logic
      if (onToggleNav) {
        if (currentY > lastListScrollY.current && currentY > 150) {
          // Scrolling down - hide nav
          onToggleNav(false);
          setIsLocalNavVisible(false);
        } else if (currentY < lastListScrollY.current) {
          // Scrolling up - show nav
          onToggleNav(true);
          setIsLocalNavVisible(true);
        }
      }
      lastListScrollY.current = currentY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (onToggleNav) onToggleNav(true);
      setIsLocalNavVisible(true);
    };
  }, [viewMode, onToggleNav]);

  useEffect(() => {
    if (viewMode === 'list' && listScrollPosRef.current > 0) {
      // Fast immediate scroll attempt
      window.scrollTo(0, listScrollPosRef.current);

      // Micro-timeout scroll verification for layout/animation timing
      const timer = setTimeout(() => {
        window.scrollTo({
          top: listScrollPosRef.current,
          behavior: 'instant' as any
        });
      }, 50);

      const timer2 = setTimeout(() => {
        window.scrollTo({
          top: listScrollPosRef.current,
          behavior: 'instant' as any
        });
      }, 150);

      return () => {
        clearTimeout(timer);
        clearTimeout(timer2);
      };
    }
  }, [viewMode]);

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

  // Initialize filters
  useEffect(() => {
      if (initialFilter) {
          if (initialFilter.type === 'filtered' && initialFilter.filters) {
              const f = initialFilter.filters;
              const nextMainCat = f.mainCategory || 'all';
              const nextDates = f.dates || { start: null, end: null };
              const nextMin = f.minGEL ?? 0;
              const nextMax = f.maxGEL ?? 500;
              const nextRating = f.ratingOption ?? null;
              const nextActTypes = f.activityTypes ? [...f.activityTypes] : [];
              const nextPropTypes = f.propertyTypes ? [...f.propertyTypes] : [];
              const nextAmenities = f.amenities ? [...f.amenities] : [];
              const nextStayGuests = f.stayGuests ?? 1;
              const nextTimes = f.times ? [...f.times] : [];
              const nextDurations = f.durations ? [...f.durations] : [];
              const nextLanguages = f.languages ? [...f.languages] : [];
              const nextHostType = f.hostType || 'All';
              const nextCity = f.city ?? null;
              const nextQuery = f.query ?? initialFilter.value ?? '';

              setFilterMainCategory(nextMainCat);
              setFilterDates(nextDates);
              setFilterMinGEL(nextMin);
              setFilterMaxGEL(nextMax);
              setFilterRatingOption(nextRating);
              setFilterActivityTypes(nextActTypes);
              setFilterPropertyTypes(nextPropTypes);
              setFilterAmenities(nextAmenities);
              setFilterStayGuests(nextStayGuests);
              setFilterTimes(nextTimes);
              setFilterDurations(nextDurations);
              setFilterLanguages(nextLanguages);
              setFilterHostType(nextHostType);

              setTempDates(nextDates);
              setTempMinGEL(nextMin);
              setTempMaxGEL(nextMax);
              setTempRatingOption(nextRating);
              setTempActivityTypes(nextActTypes);
              setTempTimes(nextTimes);
              setTempDurations(nextDurations);
              setTempLanguages(nextLanguages);
              setTempHostType(nextHostType);

              setActiveCategory('All');
              setActiveCity(nextCity);
              setSearchQuery(nextQuery);
          } else if (initialFilter.type === 'category' && initialFilter.value) {
              const val = initialFilter.value.toLowerCase() === 'popular' ? 'Popular' : initialFilter.value;
              setFilterMainCategory('all');
              setActiveCategory(val);
              setActiveCity(null);
          } else if (initialFilter.type === 'city' && initialFilter.value) {
              setFilterMainCategory('all');
              setActiveCity(initialFilter.value);
              setActiveCategory('All');
          } else if (initialFilter.type === 'all' && initialFilter.value) {
              setFilterMainCategory('all');
              setSearchQuery(initialFilter.value);
              setActiveCity(null);
              setActiveCategory('All');
          } else {
              setFilterMainCategory('all');
              setActiveCategory('All');
              setActiveCity(null);
          }
      }
  }, [initialFilter]);

  // Handle Navigation Visibility based on Sheet Mode
  useEffect(() => {
      if (onToggleNav) {
          if (viewMode === 'map') {
              onToggleNav(sheetMode === 'full');
              setIsLocalNavVisible(sheetMode === 'full');
          } else {
              onToggleNav(true);
              setIsLocalNavVisible(true);
          }
      }
  }, [sheetMode, viewMode, onToggleNav]);

  useEffect(() => {
      return () => {
          if (onToggleNav) onToggleNav(true);
      };
  }, []);

  const augmentedTours = useMemo(() => tours, [tours]);

  const searchResults = useMemo(() => {
    return augmentedTours.filter(tour => {
        // Only show published/active tours
        const isPublic = !tour.status || (tour.status || '').toLowerCase() === 'published' || (tour.status || '').toLowerCase() === 'active';
        if (!isPublic) return false;

        // Tour guide filter
        const matchesGuide = !guideId || guideId === 'all' || tour.guideId === guideId;
        if (!matchesGuide) return false;

        // City filter
        const matchesCity = !activeCity || 
                            (tour.city || '').toLowerCase().includes(activeCity.toLowerCase()) ||
                            (tour.region || '').toLowerCase().includes(activeCity.toLowerCase()) ||
                            (tour.location || '').toLowerCase().includes(activeCity.toLowerCase()) ||
                            tour.locations?.some(l => l && l.toLowerCase().includes(activeCity.toLowerCase()));
        if (!matchesCity) return false;

        // Search Query filter
        const query = searchQuery.toLowerCase().trim();
        if (query) {
            const queryWords = query.split(/\s+/).filter(Boolean);
            const matchesSearch = queryWords.every(word => {
                const text = [
                    tour.title,
                    tour.description,
                    tour.category,
                    tour.listingCategory,
                    tour.city,
                    tour.region,
                    tour.location,
                    tour.guideName,
                    tour.hostName,
                    ...(tour.types || []),
                    ...(tour.locations || [])
                ].map(t => (t || '').toLowerCase()).join(' ');
                return text.includes(word);
            });
            if (!matchesSearch) return false;
        }

        return true;
    });
  }, [augmentedTours, guideId, activeCity, searchQuery]);

  const filteredTours = useMemo(() => {
    if (filterMainCategory === 'stays') return [];

    let result = searchResults;

    if (filterMainCategory === 'transport' || filterMainCategory === 'wine_food') {
        result = result.filter(tour => matchesTourMainCategory(tour, filterMainCategory));
    }

    // Apply exact match category filter or activity types.
    // Ensure that if the filter is "All" or empty, it shows all searchResults.
    const activeFilter = activeCategory;
    const isSpecialFilter = !activeFilter || activeFilter.trim() === '' || 
                           activeFilter.toLowerCase().trim() === 'all' || 
                           activeFilter.toLowerCase().trim() === 'for you';

    if (!isSpecialFilter) {
        result = result.filter(item => {
            const catLower = (item.category || '').toLowerCase().trim();
            const listingCatLower = (item.listingCategory || '').toLowerCase().trim();
            const actLower = activeFilter.toLowerCase().trim();
            let match = catLower === actLower || 
                        listingCatLower === actLower ||
                        item.types?.some(t => t.toLowerCase().trim() === actLower);
            if (actLower === 'logistics') {
                if (item.guideRole === 'Driver' || listingCatLower === 'transport' || catLower === 'transport') {
                    match = true;
                }
            }
            return match;
        });
    }

    // Apply multi-select activity types filter if set - STRICT MATCH ONLY
    if (filterActivityTypes.length > 0) {
        result = result.filter(tour => {
            return filterActivityTypes.some(act => {
                const normAct = act.toLowerCase().trim();
                const tourCat = (tour.category || '').toLowerCase().trim();
                const tourTypes = (tour.types || []).map(t => t.toLowerCase().trim());
                const tourListingCat = (tour.listingCategory || '').toLowerCase().trim();

                // Exact match on category fields only
                let match = tourCat === normAct || tourListingCat === normAct || tourTypes.includes(normAct);
                if (normAct === 'logistics') {
                    if (tour.guideRole === 'Driver' || tourListingCat === 'transport' || tourCat === 'transport') {
                        match = true;
                    }
                }
                return match;
            });
        });
    }

    // Remaining option filters (unified with ExplorerHome rules)
    if (filterDates.start) {
        result = result.filter(tour => isTourAvailableOnDates(tour, filterDates.start!, filterDates.end));
    }

    if (filterMinGEL > 0 || filterMaxGEL < 500) {
        result = result.filter(tour => {
            const price = Number(tour.price) || 0;
            return price >= filterMinGEL && (filterMaxGEL >= 500 ? true : price <= filterMaxGEL);
        });
    }

    if (filterRatingOption !== null) {
        result = result.filter(tour => (tour.rating || 0) >= filterRatingOption);
    }

    if (filterTimes.length > 0) {
        result = result.filter(tour => matchesTimeOfDayFilter(tour, filterTimes));
    }

    if (filterDurations.length > 0) {
        result = result.filter(tour => matchesDurationFilter(tour, filterDurations));
    }

    if (filterLanguages.length > 0) {
        result = result.filter(tour => matchesLanguagesFilter(tour, filterLanguages));
    }

    if (filterHostType !== 'All') {
        result = result.filter(tour => {
            const role = (tour.guideRole || '').toLowerCase();
            if (filterHostType === 'Sommelier') return role === 'sommelier';
            if (filterHostType === 'Guide') return role === 'gastro guide' || role === 'local expert';
            if (filterHostType === 'Driver') return role === 'driver';
            return true;
        });
    }

    return result;
  }, [searchResults, filterMainCategory, activeCategory, filterActivityTypes, filterDates, filterMinGEL, filterMaxGEL, filterRatingOption, filterTimes, filterDurations, filterLanguages, filterHostType]);

  const filterPartnerStays = (opts: {
    city: string | null;
    dates: { start: number | null; end: number | null };
    minGEL: number;
    maxGEL: number;
    rating: number | null;
    propertyTypes: string[];
    amenities: string[];
    stayGuests: number;
    query: string;
  }) => {
    let result = partners.filter(p => isStaySpot(p));
    if (opts.city) {
      const cityLower = opts.city.toLowerCase();
      result = result.filter(stay =>
        (stay.location || '').toLowerCase().includes(cityLower) ||
        (stay.city || '').toLowerCase().includes(cityLower) ||
        (stay.region || '').toLowerCase().includes(cityLower)
      );
    }
    if (opts.dates.start) {
      result = result.filter(stay => isStayAvailableOnDates(stay, opts.dates.start!, opts.dates.end));
    }
    if (opts.maxGEL < 500 || opts.minGEL > 0) {
      result = result.filter(stay => {
        const price = stay.pricePerNight || stay.basePrice || (stay as any).price || 0;
        return price >= opts.minGEL && (opts.maxGEL >= 500 ? true : price <= opts.maxGEL);
      });
    }
    if (opts.rating !== null) {
      result = result.filter(stay => (stay.rating || 0) >= opts.rating!);
    }
    if (opts.propertyTypes.length > 0) {
      result = result.filter(stay => {
        const propCat = getStayPropertyCategory(stay);
        const normProp = normalizeStayPropertyCategory(propCat);
        return opts.propertyTypes.some(t => {
          const normT = normalizeStayPropertyCategory(t);
          return normT === normProp || normT.toLowerCase() === normProp.toLowerCase();
        });
      });
    }
    if (opts.amenities.length > 0) {
      result = result.filter(stay => {
        const stayAmens = (stay.amenities || []).map(a => a.toLowerCase());
        const stayDesc = (stay.description || '').toLowerCase();
        const stayName = (stay.name || '').toLowerCase();
        return opts.amenities.every(req => {
          const reqLower = req.toLowerCase();
          return stayAmens.some(a => a.includes(reqLower) || reqLower.includes(a)) ||
                 stayDesc.includes(reqLower) ||
                 stayName.includes(reqLower);
        });
      });
    }
    if (opts.stayGuests > 1) {
      result = result.filter(stay => (stay.maxGuests || 4) >= opts.stayGuests);
    }
    if (opts.query.trim()) {
      const words = opts.query.toLowerCase().trim().split(/\s+/).filter(Boolean);
      result = result.filter(stay => {
        const text = [
          stay.name,
          (stay as any).title,
          stay.city,
          stay.region,
          stay.location,
          stay.description,
          (stay as any).propertyType,
          stay.type,
          ...(stay.amenities || [])
        ].map(v => (v || '').toLowerCase()).join(' ');
        return words.every(w => text.includes(w));
      });
    }
    return result;
  };

  const filteredSpots = useMemo(() => {
    const hasTourExclusiveFilters =
      filterTimes.length > 0 ||
      filterDurations.length > 0 ||
      filterLanguages.length > 0 ||
      filterActivityTypes.length > 0;

    if (filterMainCategory === 'stays') {
      return filterPartnerStays({
        city: activeCity,
        dates: filterDates,
        minGEL: filterMinGEL,
        maxGEL: filterMaxGEL,
        rating: filterRatingOption,
        propertyTypes: filterPropertyTypes,
        amenities: filterAmenities,
        stayGuests: filterStayGuests,
        query: searchQuery,
      });
    }

    if (filterMainCategory === 'wine_food') {
      if (filterTimes.length > 0 || filterDurations.length > 0 || filterLanguages.length > 0) return [];
      return filterWineFoodPartners(partners, {
        city: activeCity,
        minPrice: filterMinGEL,
        maxPrice: filterMaxGEL,
        minRating: filterRatingOption,
        dates: filterDates,
        query: searchQuery,
      });
    }

    if (filterMainCategory === 'all' && !hasTourExclusiveFilters && (!activeCategory || activeCategory === 'All')) {
      return filterPartnerStays({
        city: activeCity,
        dates: filterDates,
        minGEL: filterMinGEL,
        maxGEL: filterMaxGEL,
        rating: filterRatingOption,
        propertyTypes: filterPropertyTypes,
        amenities: filterAmenities,
        stayGuests: filterStayGuests,
        query: searchQuery,
      });
    }

    return [];
  }, [partners, filterMainCategory, activeCity, filterDates, filterMinGEL, filterMaxGEL, filterRatingOption, filterPropertyTypes, filterAmenities, filterStayGuests, filterTimes, filterDurations, filterLanguages, filterActivityTypes, activeCategory, searchQuery]);

  const totalResultsCount = filteredTours.length + filteredSpots.length;

  // --- CLIENT-SIDE CLUSTERING & TRANSITION LOGIC ---
  const mapMarkers = useMemo(() => {
    // Low Zoom: zoomLevel < 10 -> Show only Clusters (Numbers)
    if (zoomLevel < 10) {
        // A clustering distance check in degrees
        const getClusteringDistance = (zoom: number) => {
            if (zoom < 5) return 2.0;
            if (zoom < 8) return 0.6;
            return 0.22; // cluster threshold for zoom 8-9
        };
        const dist = getClusteringDistance(zoomLevel);
        const clusters: {
            id: string;
            lat: number;
            lng: number;
            tours: Tour[];
        }[] = [];

        filteredTours.forEach(tour => {
            const lat = Number(tour.lat);
            const lng = Number(tour.lng);
            if (isNaN(lat) || isNaN(lng) || tour.lat === null || tour.lng === null) return;

            // Find if there's an existing cluster within `dist` degrees
            let found = clusters.find(c => {
                const dLat = c.lat - lat;
                const dLng = c.lng - lng;
                return Math.sqrt(dLat * dLat + dLng * dLng) < dist;
            });

            if (found) {
                found.tours.push(tour);
                const count = found.tours.length;
                found.lat = (found.lat * (count - 1) + lat) / count;
                found.lng = (found.lng * (count - 1) + lng) / count;
            } else {
                clusters.push({
                    id: `cluster-${tour.id}`,
                    lat,
                    lng,
                    tours: [tour]
                });
            }
        });

        return {
            type: 'clusters' as const,
            data: clusters
        };
    } else {
        // Medium Zoom & High Zoom: Show individual listings
        return {
            type: 'individual' as const,
            data: filteredTours
        };
    }
  }, [filteredTours, zoomLevel]);

  const handleClusterClick = (cluster: { lat: number; lng: number; tours: Tour[] }) => {
      if (!mapRef.current) return;
      
      const bounds = L.latLngBounds([]);
      cluster.tours.forEach(tour => {
          const lat = Number(tour.lat);
          const lng = Number(tour.lng);
          if (!isNaN(lat) && !isNaN(lng) && tour.lat !== null && tour.lng !== null) {
              bounds.extend([lat, lng]);
          }
      });

      if (bounds.isValid()) {
          try {
              mapRef.current.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
          } catch (e) {
              const currentZoom = mapRef.current.getZoom();
              mapRef.current.setView([cluster.lat, cluster.lng], Math.min(currentZoom + 2, 16));
          }
      } else {
          const currentZoom = mapRef.current.getZoom();
          mapRef.current.setView([cluster.lat, cluster.lng], Math.min(currentZoom + 2, 16));
      }
  };

  const tempFilteredToursCount = useMemo(() => {
    const tempToursCount = (() => {
      if (filterMainCategory === 'stays') return 0;

      let result = searchResults;

      if (filterMainCategory === 'transport' || filterMainCategory === 'wine_food') {
          result = result.filter(tour => matchesTourMainCategory(tour, filterMainCategory));
      }

      const activeFilter = activeCategory;
      const isSpecialFilter = !activeFilter || activeFilter.trim() === '' || 
                             activeFilter.toLowerCase().trim() === 'all' || 
                             activeFilter.toLowerCase().trim() === 'for you';

      if (!isSpecialFilter) {
          result = result.filter(item => {
              const catLower = (item.category || '').toLowerCase().trim();
              const listingCatLower = (item.listingCategory || '').toLowerCase().trim();
              const actLower = activeFilter.toLowerCase().trim();
              let match = catLower === actLower || 
                          listingCatLower === actLower ||
                          item.types?.some(t => t.toLowerCase().trim() === actLower);
              if (actLower === 'logistics') {
                  if (item.guideRole === 'Driver' || listingCatLower === 'transport' || catLower === 'transport') {
                      match = true;
                  }
              }
              return match;
          });
      }

      if (tempActivityTypes.length > 0) {
          result = result.filter(tour => {
              return tempActivityTypes.some(act => {
                  const normAct = act.toLowerCase().trim();
                  const tourCat = (tour.category || '').toLowerCase().trim();
                  const tourTypes = (tour.types || []).map(t => t.toLowerCase().trim());
                  const tourListingCat = (tour.listingCategory || '').toLowerCase().trim();

                  let match = tourCat === normAct || tourListingCat === normAct || tourTypes.includes(normAct);
                  if (normAct === 'logistics') {
                      if (tour.guideRole === 'Driver' || tourListingCat === 'transport' || tourCat === 'transport') {
                          match = true;
                      }
                  }
                  return match;
              });
          });
      }

      if (tempDates.start) {
          result = result.filter(tour => isTourAvailableOnDates(tour, tempDates.start!, tempDates.end));
      }

      if (tempMinGEL > 0 || tempMaxGEL < 500) {
          result = result.filter(tour => {
              const price = Number(tour.price) || 0;
              return price >= tempMinGEL && (tempMaxGEL >= 500 ? true : price <= tempMaxGEL);
          });
      }

      if (tempRatingOption !== null) {
          result = result.filter(tour => (tour.rating || 0) >= tempRatingOption);
      }

      if (tempTimes.length > 0) {
          result = result.filter(tour => matchesTimeOfDayFilter(tour, tempTimes));
      }

      if (tempDurations.length > 0) {
          result = result.filter(tour => matchesDurationFilter(tour, tempDurations));
      }

      if (tempLanguages.length > 0) {
          result = result.filter(tour => matchesLanguagesFilter(tour, tempLanguages));
      }

      if (tempHostType !== 'All') {
          result = result.filter(tour => {
              const role = (tour.guideRole || '').toLowerCase();
              if (tempHostType === 'Sommelier') return role === 'sommelier';
              if (tempHostType === 'Guide') return role === 'gastro guide' || role === 'local expert';
              if (tempHostType === 'Driver') return role === 'driver';
              return true;
          });
      }

      return result.length;
    })();

    const hasTourExclusiveFilters =
      tempTimes.length > 0 ||
      tempDurations.length > 0 ||
      tempLanguages.length > 0 ||
      tempActivityTypes.length > 0;

    let tempSpotsCount = 0;
    if (filterMainCategory === 'stays') {
      tempSpotsCount = filterPartnerStays({
        city: activeCity,
        dates: tempDates,
        minGEL: tempMinGEL,
        maxGEL: tempMaxGEL,
        rating: tempRatingOption,
        propertyTypes: filterPropertyTypes,
        amenities: filterAmenities,
        stayGuests: filterStayGuests,
        query: searchQuery,
      }).length;
    } else if (filterMainCategory === 'wine_food') {
      if (tempTimes.length === 0 && tempDurations.length === 0 && tempLanguages.length === 0) {
        tempSpotsCount = filterWineFoodPartners(partners, {
          city: activeCity,
          minPrice: tempMinGEL,
          maxPrice: tempMaxGEL,
          minRating: tempRatingOption,
          dates: tempDates,
          query: searchQuery,
        }).length;
      }
    } else if (filterMainCategory === 'all' && !hasTourExclusiveFilters && (!activeCategory || activeCategory === 'All')) {
      tempSpotsCount = filterPartnerStays({
        city: activeCity,
        dates: tempDates,
        minGEL: tempMinGEL,
        maxGEL: tempMaxGEL,
        rating: tempRatingOption,
        propertyTypes: filterPropertyTypes,
        amenities: filterAmenities,
        stayGuests: filterStayGuests,
        query: searchQuery,
      }).length;
    }

    return tempToursCount + tempSpotsCount;
  }, [searchResults, filterMainCategory, activeCategory, tempActivityTypes, tempDates, tempMinGEL, tempMaxGEL, tempRatingOption, tempTimes, tempDurations, tempLanguages, tempHostType, partners, activeCity, filterPropertyTypes, filterAmenities, filterStayGuests, searchQuery]);

  const curatedFallbackTours = useMemo(() => {
    return tours
      .filter(tour => {
        const isPublic = !tour.status || (tour.status || '').toLowerCase() === 'published' || (tour.status || '').toLowerCase() === 'active';
        return isPublic;
      })
      .sort((a, b) => {
        if ((b.rating || 0) !== (a.rating || 0)) {
          return (b.rating || 0) - (a.rating || 0);
        }
        return (b.reviews || 0) - (a.reviews || 0);
      })
      .slice(0, 5);
  }, [tours]);

  useEffect(() => {
    if (totalResultsCount === 0) {
      triggerSurgicalFetch();
    }
  }, [totalResultsCount]);

  // Sync Carousel Scroll with Active Map Pin
  const isScrollingRef = useRef<boolean>(false);
  const handleHorizontalScroll = () => {
      // Don't auto-select on passive/system fires when nothing is active yet,
      // unless user is explicitly swiping
      if (!isScrollingRef.current && !activeTourId) return;

      if (!horizontalScrollRef.current) return;
      
      const container = horizontalScrollRef.current;
      const containerCenter = container.scrollLeft + container.clientWidth / 2;
      
      let closestIndex = 0;
      let minDistance = Infinity;
      
      Array.from(container.children).forEach((child, index) => {
          if (index >= filteredTours.length) return; // Ignore spacer
          const childElement = child as HTMLElement;
          const childCenter = childElement.offsetLeft + childElement.offsetWidth / 2;
          const distance = Math.abs(childCenter - containerCenter);
          if (distance < minDistance) {
              minDistance = distance;
              closestIndex = index;
          }
      });
      
      if (filteredTours[closestIndex] && filteredTours[closestIndex].id !== activeTourId) {
          setActiveTourId(filteredTours[closestIndex].id);
      }
  };

  // Scroll carousel when activeTourId changes programmatically (e.g. pin click)
  useEffect(() => {
      if (activeTourId && horizontalScrollRef.current) {
          const index = filteredTours.findIndex(t => t.id === activeTourId);
          if (index !== -1) {
              const container = horizontalScrollRef.current;
              const card = container.children[index] as HTMLElement;
              if (card) {
                  // Only scroll if strictly needed or if map was clicked
                  if (sheetMode === 'hidden' && isProgrammaticScrollRef.current) {
                      container.scrollTo({
                          left: card.offsetLeft - (container.clientWidth - card.offsetWidth) / 2,
                          behavior: 'smooth'
                      });
                      // Reset the flag so manual scrolling isn't fought
                      isProgrammaticScrollRef.current = false;
                  }
              }
          }
      }
  }, [activeTourId, sheetMode]); // Depend on sheetMode to snap when opening map view

  const handleBack = () => {
    if (viewMode === 'map') {
      setViewMode('list');
    } else {
      onBack();
    }
  };

  const getPageTitle = () => {
      if (guideName) return `${guideName.split(' ')[0]}'s Tours`;
      if (activeCity) return `Tours in ${activeCity}`;
      if (activeCategory === 'Popular') return "Trending Experiences";
      if (activeCategory !== 'All') return `${activeCategory} Tours`;
      return "All Tours";
  };

  const handleContentScroll = (e: React.UIEvent<HTMLDivElement>) => {
      const scrollTop = e.currentTarget.scrollTop;
      if (scrollTop > 10 && !isScrolled) {
          setIsScrolled(true);
      } else if (scrollTop <= 10 && isScrolled) {
          setIsScrolled(false);
      }
      
      setShowScrollTop(scrollTop > 300);
  };

  // --- TOUCH HANDLERS FOR BOTTOM SHEET ---
  const handleTouchStart = (e: React.TouchEvent) => {
    const scrollTop = scrollContentRef.current?.scrollTop || 0;
    
    if (sheetMode === 'full' && scrollTop > 0) {
        isDragging.current = false;
        return;
    }

    touchStartY.current = e.touches[0].clientY;
    touchStartX.current = e.touches[0].clientX;
    isDragging.current = true;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging.current) return;
    
    const currentY = e.touches[0].clientY;
    const currentX = e.touches[0].clientX;
    const diffY = currentY - touchStartY.current;
    const diffX = currentX - touchStartX.current;

    // If swiping horizontally more than vertically, abort drag
    if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > 10) {
        isDragging.current = false;
        return;
    }
    
    // Ignore small movements to prevent stutter on tap
    if (Math.abs(diffY) < 10 && dragOffset === 0) return;

    const scrollTop = scrollContentRef.current?.scrollTop || 0;

    if (sheetMode === 'full') {
        if (scrollTop > 0) {
            isDragging.current = false;
            return;
        }
        if (diffY < 0) {
            return; 
        }
    }

    setDragOffset(diffY);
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
      // 134px is approximately the height of the fixed map search and filters container
      const headerHeight = 134; 
      const transition = isDragging.current 
        ? 'none' 
        : 'transform 0.5s cubic-bezier(0.32, 0.72, 0, 1), border-radius 0.5s cubic-bezier(0.32, 0.72, 0, 1)';
      
      const height = `calc(100vh - ${headerHeight}px)`;
      
      let transform = `translateY(0px)`;
      let borderRadius = '1.5rem 1.5rem 0 0';

      if (sheetMode === 'full') {
          const constrainedDrag = dragOffset < 0 ? dragOffset * 0.2 : dragOffset;
          transform = `translateY(${constrainedDrag}px)`;
          if (constrainedDrag <= 0) borderRadius = '0px';
      } else if (sheetMode === 'half') {
          transform = `translateY(calc(45vh - ${headerHeight}px + ${dragOffset}px))`;
      } else if (sheetMode === 'hidden') {
          // Keep at half-height position when card is showing, so drag handle stands above card; else peek slightly
          transform = activeTourId 
              ? `translateY(100%)`
              : `translateY(calc(100% - 73px))`; 
      }

      return {
          height: height,
          transform: transform,
          borderRadius: borderRadius,
          transition: transition,
          bottom: 0
      };
  };

  // Find active location object for map sync
  const activeTourObj = useMemo(() => 
      filteredTours.find(t => t.id === activeTourId), 
  [activeTourId, filteredTours]);

  const activeLocation = activeTourObj && activeTourObj.lat && activeTourObj.lng 
      ? { lat: activeTourObj.lat, lng: activeTourObj.lng } 
      : null;

  const isButtonRaised = isLocalNavVisible || (viewMode === 'map' && sheetMode === 'hidden');

  return (
    <div className={`bg-zinc-50 dark:bg-[#09090b] min-h-screen font-sans selection:bg-primary/30 flex flex-col md:flex-row relative ${isExiting ? 'animate-view-close' : 'animate-view-open'}`}>

      <AnimatePresence mode="wait">
        {viewMode === 'list' ? (
          <motion.div
              key="list-view"
              className="w-full min-h-screen bg-zinc-50 dark:bg-[#09090b] text-zinc-900 dark:text-white px-6 pt-[152px] pb-20 flex flex-col relative z-20"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
             {/* Sticky Search and filters header */}
             <div className="fixed top-0 left-0 right-0 bg-white dark:bg-[#09090b] pt-12 pb-2 z-[150] px-6 border-b border-zinc-200 dark:border-zinc-950 shadow-md shadow-black/5 transform-gpu">
                  {/* Unified Top Search Pill capsule */}
             <div className="w-full border border-zinc-200 dark:border-zinc-800 rounded-full flex items-center pl-4 pr-4 py-2 bg-zinc-100 dark:bg-[#18181B] mb-3 shadow-sm shrink-0">
                  <button 
                      onClick={handleBack}
                      className="mr-1 flex items-center justify-center text-zinc-900 dark:text-white active:scale-95 transition-transform shrink-0"
                      id="search-overlay-back-btn"
                  >
                      <span className="material-symbols-outlined text-2xl">chevron_left</span>
                  </button>
                  <input 
                    type="text" 
                    placeholder="Search tours..." 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && searchQuery.trim()) {
                        addRecentSearch(searchQuery);
                      }
                    }}
                    onBlur={() => {
                      if (searchQuery.trim()) {
                        addRecentSearch(searchQuery);
                      }
                    }}
                    className="flex-1 bg-transparent border-none p-0 pl-0 text-zinc-900 dark:text-white focus:outline-none focus:ring-0 focus:ring-transparent focus-visible:outline-none focus-visible:ring-0 ring-0 outline-none text-[14px] font-medium tracking-wide caret-zinc-900 dark:caret-white"
                    id="search-list-input"
                  />
                  <button 
                      onClick={() => openFiltersModal('all')}
                      className="ml-2 flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white bg-zinc-200/60 hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700/80 border border-zinc-300/40 dark:border-zinc-700/50 size-8 rounded-full transition-all duration-100 active:scale-[0.9] shrink-0 shadow-sm"
                  >
                      <SlidersHorizontal size={16} weight="bold" />
                  </button>
             </div>

             {/* Horizontal filter pills row */}
             <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 shrink-0 -mx-6 px-6">
                {/* Filters master Pill */}
                <button
                    onClick={() => openFiltersModal('all')}
                    className="whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all duration-100 border flex items-center gap-1 shrink-0 bg-white dark:bg-[#18181B] border-zinc-200 dark:border-zinc-800/60 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:border-zinc-300 dark:hover:border-zinc-700 cursor-pointer shadow-sm active:scale-[0.95]"
                >
                    <SlidersHorizontal size={14} weight="bold" />
                    <span>{t('filter_title')}</span>
                    <span className="material-symbols-outlined text-xs">expand_more</span>
                </button>

                {/* Dates Pill */}
                <button
                    onClick={openCalendarDirectly}
                    className={`whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all duration-100 border flex items-center gap-1.5 shrink-0 active:scale-[0.95] ${
                        filterDates.start 
                        ? 'bg-primary/10 text-primary border-primary/20 dark:bg-primary/25 dark:text-white dark:border-white/20' 
                        : 'bg-white dark:bg-[#18181B] border-zinc-200 dark:border-zinc-800/60 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                >
                    <CalendarDots size={14} weight="bold" />
                    <span>{formatDateRange(filterDates.start, filterDates.end)}</span>
                    <span className="material-symbols-outlined text-xs">expand_more</span>
                </button>

                {/* Price Pill */}
                <button
                    onClick={() => openFiltersModal('price')}
                    className={`whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all duration-100 border flex items-center gap-1.5 shrink-0 active:scale-[0.95] ${
                        (filterMinGEL > 0 || filterMaxGEL < 500)
                        ? 'bg-primary/10 text-primary border-primary/20 dark:bg-primary/25 dark:text-white dark:border-white/20' 
                        : 'bg-white dark:bg-[#18181B] border-zinc-200 dark:border-zinc-800/60 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                >
                    <MoneyWavy size={14} weight="bold" />
                    <span>{filterMaxGEL < 500 ? (filterMinGEL > 0 ? `${filterMinGEL}-${filterMaxGEL}` : t('filter_under', { price: filterMaxGEL })) : (filterMinGEL > 0 ? `${filterMinGEL}+` : t('label_price'))}</span>
                    <span className="material-symbols-outlined text-xs">expand_more</span>
                </button>

                {/* Rating Pill */}
                <button
                    onClick={() => openFiltersModal('rating')}
                    className={`whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all duration-100 border flex items-center gap-1.5 shrink-0 active:scale-[0.95] ${
                        filterRatingOption !== null 
                        ? 'bg-primary/10 text-primary border-primary/20 dark:bg-primary/25 dark:text-white dark:border-white/20' 
                        : 'bg-white dark:bg-[#18181B] border-zinc-200 dark:border-zinc-800/60 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                >
                    <Star size={14} weight="fill" />
                    <span>{filterRatingOption !== null ? `${filterRatingOption}+` : t('label_rating')}</span>
                    <span className="material-symbols-outlined text-xs">expand_more</span>
                </button>

                {/* Activities Pill */}
                <button
                    onClick={openActivitiesDirectly}
                    className={`whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all duration-100 border flex items-center gap-1.5 shrink-0 active:scale-[0.95] ${
                        filterActivityTypes.length > 0 
                        ? 'bg-primary/10 text-primary border-primary/20 dark:bg-primary/25 dark:text-white dark:border-white/20' 
                        : 'bg-white dark:bg-[#18181B] border-zinc-200 dark:border-zinc-800/60 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                >
                    <Cheers size={14} weight="bold" />
                    <span>{filterActivityTypes.length > 0 ? t('label_selected', { count: filterActivityTypes.length }) : t('label_activity')}</span>
                    <span className="material-symbols-outlined text-xs">expand_more</span>
                </button>
             </div>
             </div>

             {/* Results count label */}
             <div className="flex items-center gap-1.5 mt-4 mb-4 py-0.5 shrink-0">
                 <span className="text-sm font-medium text-zinc-400">{totalResultsCount} results</span>
                 <span className="material-symbols-outlined text-zinc-600 text-sm select-none">info</span>
             </div>

             {/* Main list of Tours (Cards) */}
             <div className="flex-1 pb-6">
                  {totalResultsCount > 0 ? (
                       <div className="flex flex-col">
                            {filteredTours.map(tour => (
                                 <HorizontalRowCard 
                                      key={tour.id}
                                      tour={tour}
                                      onClick={() => handleItemClick(() => onTourClick(tour.id))}
                                      onToggleFavorite={onToggleFavorite}
                                      isFavorite={favorites.some(f => f.item_id === tour.id && f.item_type === 'tour')}
                                 />
                            ))}
                            {filteredSpots.map(spot => (
                                 <HorizontalSpotCard
                                      key={`spot-${spot.id}`}
                                      spot={spot}
                                      onClick={() => handleItemClick(() => onSpotClick?.(spot.id, spot))}
                                      onToggleFavorite={onToggleFavorite}
                                      isFavorite={favorites.some(f => f.item_id === spot.id && (f.item_type === 'spot' || f.item_type === 'partner'))}
                                 />
                            ))}
                       </div>
                  ) : (
                       <div className="py-12 text-center flex flex-col items-center justify-center">
                            {/* Message Block */}
                            <div className="mb-8 max-w-md w-full px-4">
                                 <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" className="size-16 text-white mb-5 opacity-90 select-none mx-auto">
                                      <circle cx="11" cy="11" r="6" />
                                      <line x1="15.5" y1="15.5" x2="19.5" y2="19.5" />
                                 </svg>
                                 <h3 className="text-lg md:text-xl font-bold text-white tracking-tight leading-snug mb-2">
                                      We couldn't find any matches in {activeCity || (initialFilter?.type === 'city' ? initialFilter.value : '') || 'Georgia'}.
                                 </h3>
                                 <p className="text-xs md:text-sm text-white/50 tracking-wide leading-relaxed">
                                      Try adjusting your filters or explore our nationwide selection below.
                                 </p>
                            </div>

                            {/* Action Button */}
                            <button 
                                onClick={clearAllFilters} 
                                className="mb-16 px-8 py-3 bg-zinc-800 hover:bg-zinc-750 text-zinc-300 font-medium text-xs rounded-[40px] transition-all duration-300 active:scale-95"
                            >
                                Clear all filters
                            </button>

                            {/* Fallback Section ("Curated for You") */}
                            {curatedFallbackTours.length > 0 && (
                                <div className="w-full text-left mt-4">
                                     <div className="flex items-baseline justify-between mb-5 px-1">
                                          <h4 className="text-xs font-black text-white flex items-center gap-2">
                                               
                                               Most Loved in Georgia
                                          </h4>
                                          <span className="text-[10px] text-zinc-500 font-bold">Top rated ones</span>
                                     </div>
                                     
                                     {/* Horizontal Carousel */}
                                     <div className="-mx-6 px-6 overflow-x-auto no-scrollbar flex gap-5 snap-x snap-mandatory pb-4">
                                          {curatedFallbackTours.map(tour => (
                                               <div 
                                                   key={`curated-${tour.id}`}
                                                   onClick={() => handleItemClick(() => onTourClick(tour.id))}
                                                   className="w-[280px] md:w-[320px] bg-white dark:bg-[#18181B] border border-zinc-200 dark:border-zinc-800 rounded-[40px] p-5 flex-none snap-center flex flex-col justify-between cursor-pointer hover:border-zinc-300 dark:hover:border-zinc-700 transition-all duration-300 group text-zinc-900 dark:text-white shadow-sm"
                                               >
                                                    {/* Tour Image with rounded-[40px] container */}
                                                    <div className="relative aspect-[16/10] rounded-[28px] overflow-hidden bg-zinc-200 dark:bg-zinc-900 mb-4 h-40">
                                                         <img 
                                                             src={tour.image} 
                                                             alt={tour.title}
                                                             className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                                             referrerPolicy="no-referrer"
                                                         />
                                                         
                                                         {/* Tour Badge */}
                                                         <div className="absolute top-3 left-3 flex flex-col gap-1.5">
                                                              <span className="bg-white dark:bg-black text-zinc-900 dark:text-white px-2.5 py-1 rounded-full text-[9px] font-black tracking-wider shadow-sm border border-zinc-100 dark:border-white/10">
                                                                   {globalGetCategoryBadge(tour)}
                                                              </span>
                                                         </div>
                                                         
                                                         {/* Favorite Button Overlay */}
                                                         <button 
                                                             onClick={(e) => {
                                                                 e.stopPropagation();
                                                                 if (onToggleFavorite) onToggleFavorite(tour.id, 'tour');
                                                             }}
                                                             className="absolute top-3 right-3 p-2 rounded-full bg-white/90 dark:bg-black/40 backdrop-blur-md hover:bg-white dark:hover:bg-black/60 transition-colors pointer-events-auto active:scale-95 text-zinc-900 dark:text-white shadow-sm"
                                                         >
                                                             <span className={`material-symbols-outlined text-[18px] transition-all duration-300 ${favorites.some(f => f.item_id === tour.id && f.item_type === 'tour') ? 'text-red-500 fill-1' : 'text-zinc-900 dark:text-white'}`} style={{ fontVariationSettings: favorites.some(f => f.item_id === tour.id && f.item_type === 'tour') ? "'FILL' 1" : "'FILL' 0" }}>
                                                                 favorite
                                                              </span>
                                                         </button>
                                                    </div>

                                                    {/* Text */}
                                                    <div className="flex-1 flex flex-col justify-between">
                                                         <div>
                                                              <h5 className="font-bold text-sm text-zinc-900 dark:text-white leading-snug line-clamp-2 mb-1 group-hover:text-primary dark:group-hover:text-zinc-300 transition-colors">
                                                                   {globalGetTourTitle(tour)}
                                                              </h5>
                                                              <p className="text-zinc-500 text-[11px] font-medium flex items-center gap-1 mb-2">
                                                                   <span className="material-symbols-outlined text-[13px]">location_on</span>
                                                                   {tour.city || tour.location || 'Georgia'}
                                                              </p>
                                                         </div>

                                                         {/* Price & Rating */}
                                                         <div className="flex items-center justify-between mt-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                                                              <div className="flex items-center gap-1">
                                                                   <LucideStar size={11} fill="currentColor" className="text-zinc-900 dark:text-white inline-block align-middle mr-1" />
                                                                   <span className="text-xs font-semibold text-zinc-900 dark:text-white">{globalGetTourRating(tour)}</span>
                                                                   <span className="text-[10px] text-zinc-500">({tour.reviews || 42})</span>
                                                              </div>
                                                              <div className="text-right">
                                                                   <span className="text-xs font-black text-zinc-900 dark:text-white">₾{convertPrice(tour.price).toFixed(0)}</span>
                                                                   <span className="text-[9px] text-zinc-500 block">{tour.pricingType === 'group' ? '/group' : '/person'}</span>
                                                              </div>
                                                         </div>
                                                    </div>
                                               </div>
                                          ))}
                                     </div>
                                </div>
                            )}
                       </div>
                  )}
             </div>
          </motion.div>
      ) : (
         <motion.div
            key="map-view"
            className="fixed inset-0 w-full h-screen z-0"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
         >
          <div className="absolute inset-0 z-0 h-full w-full bg-[#f3f4f6] dark:bg-[#1f2937]">
             <MapContainer 
                center={[41.7151, 44.8271]} 
                zoom={13} 
                style={{ height: '100%', width: '100%' }}
                zoomControl={false}
                attributionControl={false}
                className={sheetMode === 'full' ? 'pointer-events-none' : ''}
             >
                <TileLayer
                    url="https://mt0.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}"
                    attribution='&copy; Google Maps'
                />
                
                <MapRefHolder mapRef={mapRef} />
                <MapZoomTracker onZoomChange={setZoomLevel} />
                <MapBoundsFitter tours={filteredTours} />
                <MapSynchronizer activeLocation={activeLocation} />
                <MapClickHandler onMapClick={() => {
                    isProgrammaticScrollRef.current = true;
                    setActiveTourId(null);
                }} />

                {mapMarkers.type === 'individual' ? (
                    mapMarkers.data.map(tour => {
                        const lat = Number(tour.lat);
                        const lng = Number(tour.lng);
                        
                        if (isNaN(lat) || isNaN(lng) || tour.lat === null || tour.lng === null) return null;
                        
                        const isActive = tour.id === activeTourId;
                        const isWineIcon = tour.category === 'Wine Tastings' || tour.types?.includes('Wine Tastings') || filterActivityTypes.includes('Wine Tastings');
                        const isCellarIcon = tour.category === 'Cellar Tours' || tour.types?.includes('Cellar Tours') || filterActivityTypes.includes('Cellar Tours');
                        const isVineyardIcon = tour.category === 'Vineyard Walks' || tour.types?.includes('Vineyard Walks') || filterActivityTypes.includes('Vineyard Walks');
                        const isCulinaryIcon = tour.category === 'Culinary Experiences' || tour.types?.includes('Culinary Experiences') || filterActivityTypes.includes('Culinary Experiences');
                        const isFeastIcon = tour.category === 'Private Feasts' || tour.types?.includes('Private Feasts') || filterActivityTypes.includes('Private Feasts');
                        const isHistoricalIcon = tour.category === 'Historical Tours' || tour.types?.includes('Historical Tours') || filterActivityTypes.includes('Historical Tours');
                        const isLogisticsIcon = tour.category === 'Logistics' || tour.types?.includes('Logistics') || filterActivityTypes.includes('Logistics');

                        const icon = zoomLevel >= 13
                            ? createPriceIcon(convertPrice(tour.price).toFixed(0), currencySymbol, isActive, isWineIcon, isCellarIcon, isVineyardIcon, isCulinaryIcon, isFeastIcon, isHistoricalIcon, isLogisticsIcon)
                            : createCategoryIcon(isActive, isWineIcon, isCellarIcon, isVineyardIcon, isCulinaryIcon, isFeastIcon, isHistoricalIcon, isLogisticsIcon);

                        return (
                            <Marker 
                                key={tour.id}
                                position={[lat, lng]}
                                icon={icon}
                                eventHandlers={{
                                    click: () => {
                                        // 1. Set Active Tour ID (will trigger carousel scroll)
                                        isProgrammaticScrollRef.current = true;
                                        setActiveTourId(tour.id);
                                        // 2. Minimize Sheet if it's open, to show the map & horizontal carousel
                                        if (sheetMode !== 'hidden') setSheetMode('hidden');
                                    }
                                }}
                            />
                        );
                    })
                ) : (
                    mapMarkers.data.map(cluster => {
                        if (cluster.tours.length === 1) {
                            const tour = cluster.tours[0];
                            const isActive = tour.id === activeTourId;
                            const isWineIcon = tour.category === 'Wine Tastings' || tour.types?.includes('Wine Tastings') || filterActivityTypes.includes('Wine Tastings');
                            const isCellarIcon = tour.category === 'Cellar Tours' || tour.types?.includes('Cellar Tours') || filterActivityTypes.includes('Cellar Tours');
                            const isVineyardIcon = tour.category === 'Vineyard Walks' || tour.types?.includes('Vineyard Walks') || filterActivityTypes.includes('Vineyard Walks');
                            const isCulinaryIcon = tour.category === 'Culinary Experiences' || tour.types?.includes('Culinary Experiences') || filterActivityTypes.includes('Culinary Experiences');
                            const isFeastIcon = tour.category === 'Private Feasts' || tour.types?.includes('Private Feasts') || filterActivityTypes.includes('Private Feasts');
                            const isHistoricalIcon = tour.category === 'Historical Tours' || tour.types?.includes('Historical Tours') || filterActivityTypes.includes('Historical Tours');
                            const isLogisticsIcon = tour.category === 'Logistics' || tour.types?.includes('Logistics') || filterActivityTypes.includes('Logistics');

                            return (
                                <Marker 
                                    key={tour.id}
                                    position={[cluster.lat, cluster.lng]}
                                    icon={createCategoryIcon(isActive, isWineIcon, isCellarIcon, isVineyardIcon, isCulinaryIcon, isFeastIcon, isHistoricalIcon, isLogisticsIcon)}
                                    eventHandlers={{
                                        click: () => {
                                            isProgrammaticScrollRef.current = true;
                                            setActiveTourId(tour.id);
                                            if (sheetMode !== 'hidden') setSheetMode('hidden');
                                        }
                                    }}
                                />
                            );
                        }

                        return (
                            <Marker
                                key={cluster.id}
                                position={[cluster.lat, cluster.lng]}
                                icon={createClusterIcon(cluster.tours.length)}
                                eventHandlers={{
                                    click: () => {
                                        handleClusterClick(cluster);
                                    }
                                }}
                            />
                        );
                    })
                )}
             </MapContainer>
             
             {/* Map Overlay Click to Reset Sheet */}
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
          <div className="fixed top-0 left-0 right-0 bg-white dark:bg-[#0C0C0E] pt-8 pb-2 z-[150] px-6 border-b border-zinc-200 dark:border-zinc-950 shadow-md shadow-black/5 transform-gpu pointer-events-auto">
             {/* Unified Top Search Pill capsule */}
             <div className="w-full border border-zinc-200 dark:border-zinc-800 rounded-full flex items-center pl-4 pr-4 py-2 bg-zinc-100 dark:bg-[#18181B] mb-3 shadow-sm shrink-0">
                  <button 
                      onClick={handleBack}
                      className="mr-1 flex items-center justify-center text-zinc-900 dark:text-white active:scale-95 transition-transform shrink-0"
                      id="search-map-back-btn"
                  >
                      <span className="material-symbols-outlined text-2xl">chevron_left</span>
                  </button>
                  <input 
                    type="text" 
                    placeholder="Search tours..." 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && searchQuery.trim()) {
                        addRecentSearch(searchQuery);
                      }
                    }}
                    onBlur={() => {
                      if (searchQuery.trim()) {
                        addRecentSearch(searchQuery);
                      }
                    }}
                    className="flex-1 bg-transparent border-none p-0 pl-0 text-zinc-900 dark:text-white focus:outline-none focus:ring-0 focus:ring-transparent focus-visible:outline-none focus-visible:ring-0 ring-0 outline-none text-[14px] font-medium tracking-wide caret-zinc-900 dark:caret-white"
                    id="search-map-input"
                  />
                  <button 
                      onClick={() => openFiltersModal('all')}
                      className="ml-2 flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white bg-zinc-200/60 hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700/80 border border-zinc-300/40 dark:border-zinc-700/50 size-8 rounded-full transition-all duration-100 active:scale-[0.9] shrink-0 shadow-sm"
                  >
                      <SlidersHorizontal size={16} weight="bold" />
                  </button>
             </div>

             {/* Horizontal filter pills row */}
             <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 shrink-0 -mx-6 px-6">
                {/* Filters master Pill */}
                <button
                    onClick={() => openFiltersModal('all')}
                    className="whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all duration-100 border flex items-center gap-1 shrink-0 bg-white dark:bg-[#18181B] border-zinc-200 dark:border-zinc-800/60 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:border-zinc-350 dark:hover:border-zinc-700 cursor-pointer shadow-sm active:scale-[0.95]"
                >
                    <SlidersHorizontal size={14} weight="bold" />
                    <span>{t('filter_title')}</span>
                    <span className="material-symbols-outlined text-xs">expand_more</span>
                </button>

                {/* Dates Pill */}
                <button
                    onClick={openCalendarDirectly}
                    className={`whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all duration-100 border flex items-center gap-1 shrink-0 active:scale-[0.95] ${
                        filterDates.start 
                        ? 'bg-primary/10 text-primary border-primary/20 dark:bg-primary/25 dark:text-white dark:border-white/20' 
                        : 'bg-white dark:bg-[#18181B] border-zinc-200 dark:border-zinc-800/60 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                >
                    <CalendarDots size={14} weight="bold" />
                    <span>{formatDateRange(filterDates.start, filterDates.end)}</span>
                    <span className="material-symbols-outlined text-xs">expand_more</span>
                </button>

                {/* Price Pill */}
                <button
                    onClick={() => openFiltersModal('price')}
                    className={`whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all duration-100 border flex items-center gap-1.5 shrink-0 active:scale-[0.95] ${
                        (filterMinGEL > 0 || filterMaxGEL < 500)
                        ? 'bg-primary/10 text-primary border-primary/20 dark:bg-primary/25 dark:text-white dark:border-white/20' 
                        : 'bg-white dark:bg-[#18181B] border-zinc-200 dark:border-zinc-800/60 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                >
                    <MoneyWavy size={14} weight="bold" />
                    <span>{filterMaxGEL < 500 ? (filterMinGEL > 0 ? `${filterMinGEL}-${filterMaxGEL}` : t('filter_under', { price: filterMaxGEL })) : (filterMinGEL > 0 ? `${filterMinGEL}+` : t('label_price'))}</span>
                    <span className="material-symbols-outlined text-xs">expand_more</span>
                </button>

                {/* Rating Pill */}
                <button
                    onClick={() => openFiltersModal('rating')}
                    className={`whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all duration-100 border flex items-center gap-1.5 shrink-0 active:scale-[0.95] ${
                        filterRatingOption !== null 
                        ? 'bg-primary/10 text-primary border-primary/20 dark:bg-primary/25 dark:text-white dark:border-white/20' 
                        : 'bg-white dark:bg-[#18181B] border-zinc-200 dark:border-zinc-800/60 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                >
                    <Star size={14} weight="fill" />
                    <span>{filterRatingOption !== null ? `${filterRatingOption}+` : t('label_rating')}</span>
                    <span className="material-symbols-outlined text-xs">expand_more</span>
                </button>

                {/* Activities Pill */}
                <button
                    onClick={openActivitiesDirectly}
                    className={`whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all duration-100 border flex items-center gap-1.5 shrink-0 active:scale-[0.95] ${
                        filterActivityTypes.length > 0 
                        ? 'bg-primary/10 text-primary border-primary/20 dark:bg-primary/25 dark:text-white dark:border-white/20' 
                        : 'bg-white dark:bg-[#18181B] border-zinc-200 dark:border-zinc-800/60 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                >
                    <Cheers size={14} weight="bold" />
                    <span>{filterActivityTypes.length > 0 ? t('label_selected', { count: filterActivityTypes.length }) : t('label_activity')}</span>
                    <span className="material-symbols-outlined text-xs">expand_more</span>
                </button>

                {/* Host Type Pill */}
                <button
                    onClick={() => openFiltersModal('all')}
                    className={`whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all duration-100 border flex items-center gap-1 shrink-0 active:scale-[0.95] ${
                        filterHostType !== 'All' 
                        ? 'bg-primary/10 text-primary border-primary/20 dark:bg-primary/25 dark:text-white dark:border-white/20' 
                        : 'bg-white dark:bg-[#18181B] border-zinc-200 dark:border-zinc-800/60 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                >
                    <span>{filterHostType !== 'All' ? (filterHostType === 'Sommelier' ? t('role_sommelier') : filterHostType === 'Guide' ? t('role_guide') : filterHostType === 'Driver' ? t('role_driver') : filterHostType) : t('label_host_type')}</span>
                    <span className="material-symbols-outlined text-xs">expand_more</span>
                </button>
             </div>
          </div>

          {/* HORIZONTAL CAROUSEL (Visible only when sheet is hidden and a map pin is selected) */}
          <AnimatePresence>
            {(sheetMode === 'hidden' && activeTourId) && (
              <motion.div 
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                className="fixed bottom-0 left-0 right-0 z-[80] pb-8 pt-4 bg-gradient-to-t from-black/80 to-transparent pointer-events-auto"
              >
                  <div 
                    ref={horizontalScrollRef}
                    className="flex gap-4 px-6 overflow-x-auto snap-x snap-mandatory no-scrollbar"
                    onScroll={handleHorizontalScroll}
                    onTouchStart={() => { isScrollingRef.current = true; }}
                    onMouseDown={() => { isScrollingRef.current = true; }}
                    onTouchEnd={() => { setTimeout(() => { isScrollingRef.current = false; }, 1000); }}
                    onMouseUp={() => { setTimeout(() => { isScrollingRef.current = false; }, 1000); }}
                  >
                      {filteredTours.map(tour => (
                          <TourCard 
                            key={`h-${tour.id}`}
                            tour={tour}
                            layout="horizontal"
                            onClick={() => {
                                if (tour.id === activeTourId) {
                                    setSheetMode('half');
                                } else {
                                    isProgrammaticScrollRef.current = true;
                                    setActiveTourId(tour.id);
                                }
                            }}
                            isActive={tour.id === activeTourId}
                            onToggleFavorite={onToggleFavorite}
                            isFavorite={favorites.some(f => f.item_id === tour.id && f.item_type === 'tour')}
                          />
                      ))}
                      {/* Spacer at end */}
                      <div className="w-4 shrink-0"></div>
                  </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* VERTICAL SHEET (Half/Full) */}
          <div 
            className="fixed inset-x-0 bottom-0 z-[70] bg-white dark:bg-[#09090b] border-t border-zinc-100 dark:border-white/5 flex flex-col will-change-transform overflow-hidden shadow-[0_-10px_40px_rgba(0,0,0,0.1)] dark:shadow-[0_-10px_40px_rgba(0,0,0,0.5)]"
            style={getSheetStyle()}
          >
            <div 
                className="w-full h-full relative cursor-grab active:cursor-grabbing"
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
            >
                {/* Drag Handle */}
                <div 
                    className={`absolute top-0 left-0 right-0 h-10 z-20 flex justify-center items-center cursor-pointer transition-opacity duration-300 ${isScrolled ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
                    onClick={(e) => {
                        e.stopPropagation();
                        if (sheetMode === 'full') {
                            setSheetMode('half');
                        } else if (sheetMode === 'half') {
                            setSheetMode('full');
                        } else if (sheetMode === 'hidden') {
                            setSheetMode('half');
                        }
                        setDragOffset(0);
                    }}
                >
                    <div className="w-12 h-1.5 bg-zinc-600 rounded-full"></div>
                </div>

                <div 
                    ref={scrollContentRef}
                    onScroll={handleContentScroll}
                    className={`absolute inset-0 px-6 pb-40 overflow-y-auto no-scrollbar transition-all duration-300 z-10 ${sheetMode === 'full' ? 'pt-8' : 'pt-12'} ${sheetMode === 'half' ? 'overflow-y-hidden' : ''}`}
                >
                    <div className="pt-2 pb-4">
                        <div className="grid grid-cols-1 gap-8">
                            {filteredTours.length > 0 ? filteredTours.map(tour => (
                                <TourCard 
                                    key={tour.id}
                                    tour={tour}
                                    onClick={() => handleItemClick(() => onTourClick(tour.id))}
                                    onToggleFavorite={onToggleFavorite}
                                    isFavorite={favorites.some(f => f.item_id === tour.id && f.item_type === 'tour')}
                                />
                            )) : (
                                <div className="py-12 text-center flex flex-col items-center justify-center px-4">
                                     <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" className="size-14 text-white mb-5 opacity-90 select-none mx-auto">
                                          <circle cx="11" cy="11" r="6" />
                                          <line x1="15.5" y1="15.5" x2="19.5" y2="19.5" />
                                     </svg>
                                     <h4 className="text-sm md:text-base font-bold text-zinc-900 dark:text-white tracking-tight leading-snug mb-1">
                                          We couldn't find any matches in {activeCity || (initialFilter?.type === 'city' ? initialFilter.value : '') || 'Georgia'}.
                                     </h4>
                                     <p className="text-xs text-zinc-500 dark:text-white/50 tracking-wide leading-relaxed mb-6">
                                          Try adjusting your filters or explore our nationwide selection.
                                     </p>
                                     <button 
                                         onClick={clearAllFilters} 
                                         className="px-6 py-2.5 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 font-medium text-xs rounded-[40px] transition-all duration-300 active:scale-95"
                                     >
                                         Clear all filters
                                     </button>

                                     {/* Fallback Section ("Curated for You") */}
                                     {curatedFallbackTours.length > 0 && (
                                         <div className="w-full text-left mt-8">
                                              <div className="flex items-baseline justify-between mb-5 px-1">
                                                   <h4 className="text-xs font-black text-zinc-900 dark:text-white flex items-center gap-2">
                                                        Most Loved in Georgia
                                                   </h4>
                                                   <span className="text-[10px] text-zinc-500 font-bold">Top rated ones</span>
                                              </div>
                                              
                                              {/* Horizontal Carousel */}
                                              <div className="-mx-6 px-6 overflow-x-auto no-scrollbar flex gap-5 snap-x snap-mandatory pb-4">
                                                   {curatedFallbackTours.map(tour => (
                                                        <div 
                                                            key={`curated-map-${tour.id}`} 
                                                            onClick={() => handleItemClick(() => onTourClick(tour.id))}
                                                            className="w-[280px] md:w-[320px] bg-white dark:bg-[#18181B] border border-zinc-200 dark:border-zinc-800 rounded-[40px] p-5 flex-none snap-center flex flex-col justify-between cursor-pointer hover:border-zinc-300 dark:hover:border-zinc-700 transition-all duration-300 group text-zinc-900 dark:text-white shadow-sm dark:shadow-none"
                                                        >
                                                             <div className="relative aspect-[16/10] rounded-[28px] overflow-hidden bg-zinc-100 dark:bg-zinc-900 mb-4 h-40">
                                                                  <img 
                                                                      src={tour.image} 
                                                                      alt={tour.title}
                                                                      className="w-full h-full object-cover"
                                                                      referrerPolicy="no-referrer"
                                                                  />
                                                                  <div className="absolute top-3 left-3">
                                                                       <span className="bg-white dark:bg-black text-zinc-900 dark:text-white px-2.5 py-1 rounded-full text-[9px] font-black tracking-wider border border-zinc-100 dark:border-white/10 shadow-sm">
                                                                            {globalGetCategoryBadge(tour)}
                                                                       </span>
                                                                  </div>
                                                             </div>

                                                             <div className="flex-1 flex flex-col justify-between">
                                                                  <div>
                                                                       <h5 className="font-bold text-sm text-zinc-900 dark:text-white leading-snug line-clamp-2 mb-1">
                                                                            {globalGetTourTitle(tour)}
                                                                       </h5>
                                                                       <p className="text-zinc-500 text-[11px] font-medium flex items-center gap-1">
                                                                            <span className="material-symbols-outlined text-[13px]">location_on</span>
                                                                            {tour.city || tour.location || 'Georgia'}
                                                                       </p>
                                                                  </div>

                                                                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                                                                       <div className="flex items-center gap-1">
                                                                            <LucideStar size={11} fill="currentColor" className="text-zinc-900 dark:text-white inline-block align-middle mr-1" />
                                                                            <span className="text-xs font-semibold text-zinc-900 dark:text-white">{globalGetTourRating(tour)}</span>
                                                                       </div>
                                                                       <div className="text-right">
                                                                            <span className="text-xs font-black text-zinc-900 dark:text-white">₾{convertPrice(tour.price).toFixed(0)}</span>
                                                                       </div>
                                                                  </div>
                                                             </div>
                                                        </div>
                                                   ))}
                                              </div>
                                         </div>
                                     )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>



            </div>
          </div>
         </motion.div>
      )}
     </AnimatePresence>

      {/* FLOATING SCROLL TOP BUTTON */}
      <AnimatePresence>
          {showScrollTop && (
              <motion.button
                  key="scroll-top-btn"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  onClick={() => {
                      if (viewMode === 'list') {
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                      } else {
                          scrollContentRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                      }
                  }}
                  className={`fixed right-6 z-[100] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] bg-white dark:bg-[#18181B] text-zinc-900 dark:text-white size-10 rounded-full flex items-center justify-center shadow-[0_10px_30px_rgba(0,0,0,0.1)] dark:shadow-[0_10px_30px_rgba(0,0,0,0.4)] border border-zinc-200 dark:border-zinc-800 active:scale-95 hover:bg-zinc-50 dark:hover:bg-zinc-800 pointer-events-auto ${isButtonRaised ? 'bottom-24 md:bottom-28' : 'bottom-6 md:bottom-8'}`}
              >
                  <ArrowUp size={20} />
              </motion.button>
          )}
      </AnimatePresence>

      {/* FLOATING TOGGLE BUTTON - Static placement outside AnimatePresence for instant display and zero loading lag */}
      <div className={`fixed left-1/2 -translate-x-1/2 z-[100] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none ${isButtonRaised ? 'bottom-24 md:bottom-28' : 'bottom-6 md:bottom-8'} ${(viewMode === 'map' && activeTourId) ? 'opacity-0 scale-90 translate-y-4' : 'opacity-100 scale-100 translate-y-0'}`}>
          <button
              disabled={viewMode === 'map' && !!activeTourId}
              onClick={() => {
                  if (viewMode === 'list') {
                      setViewMode('map');
                      setSheetMode('hidden');
                  } else {
                      if (sheetMode === 'hidden') {
                          setSheetMode('half');
                      } else {
                          setSheetMode('hidden');
                      }
                  }
              }}
              className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white px-4 py-2 rounded-full font-black text-[10px] uppercase tracking-widest shadow-[0_10px_30px_rgba(0,0,0,0.1)] dark:shadow-[0_10px_30px_rgba(0,0,0,0.4)] flex items-center gap-1.5 active:scale-95 transition-all hover:scale-105 border border-zinc-200 dark:border-zinc-800 pointer-events-auto"
          >
              {viewMode === 'list' ? (
                  <>
                      <MapTrifold size={14} weight="bold" />
                      <span>{t('map_view')}</span>
                  </>
              ) : sheetMode === 'hidden' ? (
                  <>
                      <ListDashes size={14} weight="bold" />
                      <span>{t('list_view')}</span>
                  </>
              ) : (
                  <>
                      <MapTrifold size={14} weight="bold" />
                      <span>{t('map_view')}</span>
                  </>
              )}
          </button>
      </div>

      <AnimatePresence>
        {activePillOverlay === 'filters' && (
          <>
            {/* Backdrop */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.6 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              onClick={() => setActivePillOverlay(null)}
              className="fixed inset-0 bg-black/80 z-[140] pointer-events-auto"
            />

            {/* Unified Master Filter Bottom Sheet */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 30 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="fixed inset-0 bg-white dark:bg-[#0C0C0E] z-[150] pointer-events-auto text-zinc-900 dark:text-white flex flex-col h-screen overflow-hidden"
            >
              {/* Top Sticky Header */}
              <div className="w-full pt-12 pb-4 border-b border-zinc-100 dark:border-white/5 px-6 flex items-center gap-4 shrink-0 bg-white dark:bg-[#0C0C0E]">
                <button 
                  onClick={() => setActivePillOverlay(null)}
                  className="text-zinc-900 dark:text-white hover:opacity-75 transition-opacity flex items-center justify-center p-1"
                >
                  <span className="material-symbols-outlined text-2xl">close</span>
                </button>
                <span className="font-bold text-[18px] tracking-tight">
                  {filtersModalActiveSection === 'price' ? t('filter_price_range') : filtersModalActiveSection === 'rating' ? t('filter_experience_rating') : t('filter_title')}
                </span>
              </div>

              {/* Scrollable Body Container */}
              <div className="flex-1 overflow-y-auto px-6 py-6 space-y-8 pb-32 no-scrollbar">

                {/* 0. HORIZONTALLY SCROLLABLE ACTIVITY TYPE BUTTONS (VARIANT A) */}
                {filtersModalActiveSection === 'all' && (
                  <div className="space-y-3 pb-2 border-b border-zinc-100 dark:border-white/10">
                    <div className="flex overflow-x-auto no-scrollbar gap-2 -mx-6 px-6 pb-4">
                      {ACTIVITY_TYPES.map(act => {
                        const isSelected = tempActivityTypes.includes(act);
                        return (
                          <button
                            key={act}
                            type="button"
                            onClick={() => toggleActivityType(act)}
                            className={`px-4 py-2 rounded-full border text-xs font-bold whitespace-nowrap active:scale-[0.93] transition-all duration-150 cursor-pointer ${
                              isSelected 
                                ? 'bg-zinc-900 border-zinc-900 text-white dark:bg-white dark:border-white dark:text-zinc-950 shadow-sm' 
                                : 'bg-zinc-100/80 dark:bg-zinc-800/80 border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-400 hover:border-zinc-300 dark:hover:border-white/20'
                            }`}
                          >
                            {(() => {
                              const key = `cat_${act.toLowerCase().replace(/ & /g, '_').replace(/ /g, '_')}`;
                              const val = t(key as any);
                              return val !== key ? val : act;
                            })()}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 1. SELECT DATES SECTION */}
                {filtersModalActiveSection === 'all' && (
                  <div className="space-y-4 border-b border-zinc-100 dark:border-white/10 pb-6">
                    <div>
                      <h3 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white mb-1">{t('filter_dates')}</h3>
                    </div>
                    
                    {/* Clickable capsule */}
                    <div 
                      onClick={() => setIsAllMonthsCalendarOpen(true)}
                      className="w-full bg-transparent border border-zinc-200 dark:border-white/10 rounded-xl p-4 flex items-center justify-between cursor-pointer hover:bg-zinc-50 dark:hover:bg-white/5 active:scale-[0.99] transition-all"
                    >
                      <span className="text-[15px] font-semibold text-zinc-900 dark:text-white">
                        {formatDateRange(tempDates.start, tempDates.end)}
                      </span>
                      <span className="material-symbols-outlined text-zinc-400 text-lg">chevron_right</span>
                    </div>
                  </div>
                )}

                {/* 2. PRICE RANGE SECTION */}
                {(filtersModalActiveSection === 'all' || filtersModalActiveSection === 'price') && (
                  <div className="space-y-4 border-b border-zinc-100 dark:border-white/10 pb-6">
                    <div>
                      <h3 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white mb-1">{t('filter_price_range')}</h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">{t('filter_price_desc')}</p>
                    </div>

                    {/* Dual-Handle Slider Area */}
                    <div className="pt-2 pb-4">
                      <div className="flex justify-between items-baseline mb-2">
                         <span className="text-xs text-zinc-400 uppercase tracking-wider font-bold">{t('filter_selected_range')}</span>
                         <span className="text-lg font-black text-zinc-900 dark:text-white">₾{tempMinGEL} - {tempMaxGEL === 500 ? '₾500+' : `₾${tempMaxGEL}`}</span>
                      </div>

                      <div className="px-2.5 my-6">
                        <div className="relative h-2 w-full bg-zinc-100 dark:bg-white/10 rounded-full">
                          {/* Highlighted track */}
                          <div 
                            className="absolute h-full bg-zinc-900 dark:bg-white rounded-full"
                            style={{
                              left: `${((tempMinGEL - 0) / 500) * 100}%`,
                              right: `${100 - ((tempMaxGEL - 0) / 500) * 100}%`
                            }}
                          />
                          {/* Overlapping input range nodes */}
                          <input 
                            type="range"
                            min={0}
                            max={500}
                            value={tempMinGEL}
                            onChange={(e) => {
                              const val = Math.min(parseInt(e.target.value), tempMaxGEL - 20);
                              setTempMinGEL(val);
                            }}
                            className="absolute w-full h-2 top-0 left-0 opacity-0 cursor-pointer pointer-events-auto z-20 dual-range"
                          />
                          <input 
                            type="range"
                            min={0}
                            max={500}
                            value={tempMaxGEL}
                            onChange={(e) => {
                              const val = Math.max(parseInt(e.target.value), tempMinGEL + 20);
                              setTempMaxGEL(val);
                            }}
                            className="absolute w-full h-2 top-0 left-0 opacity-0 cursor-pointer pointer-events-auto z-20 dual-range"
                          />
                          {/* Visual handles */}
                          <div 
                            className="absolute size-5 bg-white border-2 border-black rounded-full top-[50%] -translate-y-[50%] -translate-x-[50%] shadow-lg pointer-events-none z-10"
                            style={{ left: `${((tempMinGEL - 0) / 500) * 100}%` }}
                          />
                          <div 
                            className="absolute size-5 bg-white border-2 border-black rounded-full top-[50%] -translate-y-[50%] -translate-x-[50%] shadow-lg pointer-events-none z-10"
                            style={{ left: `${((tempMaxGEL - 0) / 500) * 100}%` }}
                          />
                        </div>
                      </div>

                      {/* Numeric Input Boxes */}
                      <div className="flex gap-4 mt-4">
                        <div className="flex-1 bg-transparent border border-zinc-200 dark:border-white/10 rounded-xl p-3">
                          <span className="text-[9px] text-zinc-400 dark:text-zinc-500 block uppercase tracking-widest font-black">{t('filter_min')}</span>
                          <div className="flex items-center gap-1 mt-0.5">
                            <span className="text-xs text-zinc-400 font-bold">₾</span>
                            <input 
                              type="number"
                              value={tempMinGEL}
                              onChange={(e) => {
                                const val = Math.max(0, Math.min(parseInt(e.target.value) || 0, tempMaxGEL - 20));
                                setTempMinGEL(val);
                              }}
                              className="w-full bg-transparent border-none text-zinc-900 dark:text-white text-sm font-extrabold focus:outline-none focus:ring-0 p-0"
                            />
                          </div>
                        </div>
                        <div className="flex-1 bg-transparent border border-zinc-200 dark:border-white/10 rounded-xl p-3">
                          <span className="text-[9px] text-zinc-400 dark:text-zinc-500 block uppercase tracking-widest font-black">{t('filter_max')}</span>
                          <div className="flex items-center gap-1 mt-0.5">
                            <span className="text-xs text-zinc-400 font-bold">₾</span>
                            <input 
                              type="number"
                              value={tempMaxGEL}
                              onChange={(e) => {
                                const val = Math.max(tempMinGEL + 20, Math.min(parseInt(e.target.value) || 500, 500));
                                setTempMaxGEL(val);
                              }}
                              className="w-full bg-transparent border-none text-zinc-900 dark:text-white text-sm font-extrabold focus:outline-none focus:ring-0 p-0"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 5. TOUR RATINGS & UP */}
                {(filtersModalActiveSection === 'all' || filtersModalActiveSection === 'rating') && (
                  <div className="space-y-4 border-b border-zinc-100 dark:border-white/10 pb-6">
                    <div>
                      <h3 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white mb-1">{t('filter_experience_rating')}</h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">{t('filter_rating_desc')}</p>
                    </div>

                    <div className="space-y-4 pt-2">
                      {[
                        { val: 4.5, label: '4.5 & up' },
                        { val: 4.0, label: '4.0 & up' },
                        { val: 3.5, label: '3.5 & up' }
                      ].map(opt => {
                        const isSelected = tempRatingOption === opt.val;
                        return (
                          <div 
                            key={opt.val} 
                            onClick={() => setTempRatingOption(isSelected ? null : opt.val)}
                            className="flex items-center justify-between py-1.5 cursor-pointer group"
                          >
                            <div className="flex items-center gap-2">
                              <div className="flex items-center text-zinc-900 dark:text-white gap-0.5">
                                {Array.from({ length: 5 }).map((_, i) => {
                                  const isFull = i < Math.floor(opt.val);
                                  const isHalf = i === Math.floor(opt.val) && opt.val % 1 !== 0;
                                  
                                  if (isFull) {
                                    return <LucideStar key={i} size={13} fill="currentColor" className="text-zinc-900 dark:text-white" />;
                                  }
                                  if (isHalf) {
                                    return (
                                      <div key={i} className="relative flex items-center">
                                        <LucideStar size={13} className="text-zinc-200 dark:text-zinc-600" />
                                        <div className="absolute inset-0 overflow-hidden w-[50%]">
                                          <LucideStar size={13} fill="currentColor" className="text-zinc-900 dark:text-white" />
                                        </div>
                                      </div>
                                    );
                                  }
                                  return <LucideStar key={i} size={13} className="text-zinc-200 dark:text-zinc-600" />;
                                })}
                              </div>
                              <span className="text-xs font-bold text-zinc-500 dark:text-zinc-300 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">{t('filter_rating_up', { rating: opt.val })}</span>
                            </div>
                            {/* Checkbox Rating Selection */}
                            <div className={`size-5 rounded-full border flex items-center justify-center transition-all ${
                              isSelected ? 'bg-white dark:bg-white border-zinc-900 dark:border-white text-zinc-900 dark:text-black font-black shadow-sm' : 'border-zinc-300 dark:border-white/20 bg-transparent text-transparent hover:border-zinc-400 dark:hover:border-white/40'
                            }`}>
                              {isSelected && <span className="material-symbols-outlined text-[14px] font-black">check</span>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 6. TIME OF DAY SECTION */}
                {filtersModalActiveSection === 'all' && (
                  <div className="space-y-4 border-b border-zinc-100 dark:border-white/10 pb-6">
                    <div>
                      <h3 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white mb-1">{t('filter_time_of_day')}</h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">{t('filter_time_desc')}</p>
                    </div>

                    <div className="space-y-4 pt-2">
                      {[
                        { name: 'Morning', desc: 'Starts before 12:00 PM' },
                        { name: 'Afternoon', desc: 'Starts after 12:00 PM' },
                        { name: 'Evening', desc: 'Starts after 5:00 PM' }
                      ].map(timeOpt => {
                        const isSelected = tempTimes.includes(timeOpt.name);
                        return (
                          <div 
                            key={timeOpt.name}
                            onClick={() => toggleTimeOfDay(timeOpt.name)}
                            className="flex items-center justify-between py-1.5 cursor-pointer group"
                          >
                            <div>
                              <span className="text-sm font-bold text-zinc-700 dark:text-zinc-200 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors block">{t(`filter_${timeOpt.name.toLowerCase()}`)}</span>
                              <span className="text-[10px] text-zinc-400 dark:text-zinc-500">{t(`filter_${timeOpt.name.toLowerCase()}_desc`)}</span>
                            </div>
                            {/* Custom Checkbox */}
                            <div className={`size-5 rounded-md border flex items-center justify-center transition-all ${
                              isSelected ? 'bg-white dark:bg-white border-zinc-900 dark:border-white text-zinc-900 dark:text-black font-black shadow-sm' : 'border-zinc-300 dark:border-white/20 bg-transparent text-transparent hover:border-zinc-400 dark:hover:border-white/40'
                            }`}>
                              {isSelected && <span className="material-symbols-outlined text-[14px] font-black">check</span>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 7. EXPERIENCE DURATION */}
                {filtersModalActiveSection === 'all' && (
                  <div className="space-y-4 border-b border-zinc-100 dark:border-white/10 pb-6">
                    <div>
                      <h3 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white mb-1">{t('filter_tour_duration')}</h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">{t('filter_duration_desc')}</p>
                    </div>

                    <div className="space-y-4 pt-2">
                      {[
                        'Up to 1 hour',
                        '1 to 4 hours',
                        '4 hours to 1 day'
                      ].map(dur => {
                        const isSelected = tempDurations.includes(dur);
                        return (
                          <div 
                            key={dur}
                            onClick={() => toggleDuration(dur)}
                            className="flex items-center justify-between py-1.5 cursor-pointer group"
                          >
                            <div>
                              <span className="text-sm font-bold text-zinc-700 dark:text-zinc-200 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">{t(`filter_${dur.toLowerCase().replace(/ /g, '_')}`)}</span>
                            </div>
                            {/* Checkbox Custom */}
                            <div className={`size-5 rounded-md border flex items-center justify-center transition-all ${
                              isSelected ? 'bg-white dark:bg-white border-zinc-900 dark:border-white text-zinc-900 dark:text-black font-black shadow-sm' : 'border-zinc-300 dark:border-white/20 bg-transparent text-transparent hover:border-zinc-400 dark:hover:border-white/40'
                            }`}>
                              {isSelected && <span className="material-symbols-outlined text-[14px] font-black">check</span>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 8. LANGUAGES SPOKEN */}
                {filtersModalActiveSection === 'all' && (
                  <div className="space-y-4 pb-6">
                    <div>
                      <h3 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white mb-1">{t('filter_guided_languages')}</h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">{t('filter_languages_desc')}</p>
                    </div>

                    <div className="space-y-4 pt-2 overflow-hidden">
                      {[
                        'English',
                        'Georgian',
                        'Russian'
                      ].map(lang => {
                        const isSelected = tempLanguages.includes(lang);
                        return (
                          <div 
                            key={lang}
                            onClick={() => toggleLanguage(lang)}
                            className="flex items-center justify-between py-1.5 cursor-pointer group"
                          >
                            <div>
                              <span className="text-sm font-bold text-zinc-700 dark:text-zinc-200 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">{t(`lang_${lang}`)}</span>
                            </div>
                            {/* Checkbox Spoken */}
                            <div className={`size-5 rounded-md border flex items-center justify-center transition-all ${
                              isSelected ? 'bg-white dark:bg-white border-zinc-900 dark:border-white text-zinc-900 dark:text-black font-black shadow-sm' : 'border-zinc-300 dark:border-white/20 bg-transparent text-transparent hover:border-zinc-400 dark:hover:border-white/40'
                            }`}>
                              {isSelected && <span className="material-symbols-outlined text-[14px] font-black">check</span>}
                            </div>
                          </div>
                        );
                      })}

                      <AnimatePresence>
                        {showAllLanguages && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.3, ease: 'easeInOut' }}
                            className="space-y-4 overflow-hidden"
                          >
                            {[
                              'German',
                              'French',
                              'Italian',
                              'Turkish'
                            ].map(lang => {
                              const isSelected = tempLanguages.includes(lang);
                              return (
                                <div 
                                  key={lang}
                                  onClick={() => toggleLanguage(lang)}
                                  className="flex items-center justify-between py-1.5 cursor-pointer group"
                                >
                                  <div>
                                    <span className="text-sm font-bold text-zinc-700 dark:text-zinc-200 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">{lang}</span>
                                  </div>
                                  {/* Checkbox Spoken */}
                                  <div className={`size-5 rounded-md border flex items-center justify-center transition-all ${
                                    isSelected ? 'bg-zinc-900 dark:bg-white border-zinc-900 dark:border-white text-white dark:text-black font-black' : 'border-zinc-300 dark:border-white/20 bg-transparent text-transparent hover:border-zinc-400 dark:hover:border-white/40'
                                  }`}>
                                    {isSelected && <span className="material-symbols-outlined text-[14px] font-black">check</span>}
                                  </div>
                                </div>
                              );
                            })}
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <button 
                        onClick={() => setShowAllLanguages(!showAllLanguages)}
                        className="text-xs font-semibold text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors pt-2 flex items-center gap-1 group"
                      >
                        <span className="underline decoration-zinc-200 dark:decoration-white/40 underline-offset-4">{showAllLanguages ? 'See less' : 'See more'}</span>
                        <span className={`material-symbols-outlined text-[16px] transition-transform duration-200 ${showAllLanguages ? 'rotate-180' : ''}`}>
                          expand_more
                        </span>
                      </button>
                    </div>
                  </div>
                )}

              </div>

              <div className="absolute bottom-0 inset-x-0 h-24 border-t border-zinc-100 dark:border-white/5 px-6 flex items-center justify-between bg-white dark:bg-[#0C0C0E] z-[160]">
                {/* Clear All Link Button */}
                <button 
                  onClick={clearAllFilters}
                  className="text-xs font-black text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors underline decoration-zinc-200 dark:decoration-white/20 underline-offset-4"
                >
                  {t('filter_clear_all')}
                </button>

                {/* Show N Results Pill */}
                <button 
                  onClick={applyFilters}
                  className="bg-white dark:bg-white hover:bg-zinc-50 dark:hover:bg-zinc-100 active:scale-95 transition-all text-zinc-900 dark:text-zinc-900 font-black px-6 py-3.5 rounded-full text-[10px] uppercase tracking-widest border border-zinc-200 dark:border-none flex items-center justify-center gap-1 min-w-[180px]"
                >
                  {t('filter_show_results', { count: tempFilteredToursCount })}
                </button>
              </div>

            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Standalone independent Calendar overlay */}
      <AnimatePresence>
        {isAllMonthsCalendarOpen && (
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 30 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 bg-white dark:bg-[#0C0C0E] z-[170] flex flex-col h-screen overflow-hidden text-zinc-900 dark:text-white"
          >
            {/* Calendar Sticky Header */}
            <div className="w-full pt-12 pb-4 border-b border-zinc-100 dark:border-white/5 px-6 flex items-center gap-3 shrink-0 bg-white dark:bg-[#0C0C0E]">
              <button 
                onClick={() => setIsAllMonthsCalendarOpen(false)}
                className="flex items-center justify-center transition-colors text-zinc-400 dark:text-white/70 hover:text-zinc-900 dark:hover:text-white"
              >
                <span className="material-symbols-outlined text-2xl">chevron_left</span>
              </button>
              <span className="font-bold text-[17px] tracking-tight">{t('select_dates')}</span>
            </div>

            {/* Scrollable Container with All 12 Months' Calendars */}
            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-10 no-scrollbar pb-32">
              {monthsToRender.map(({ year, month, label }) => {
                // Days of the month
                const firstDayIndex = new Date(year, month, 1).getDay();
                const totalDays = new Date(year, month + 1, 0).getDate();
                const daysArray = Array.from({ length: totalDays }, (_, idx) => idx + 1);

                return (
                  <div key={`${year}-${month}`} className="space-y-4">
                    {/* Month Label */}
                    <h4 className="text-sm font-black uppercase tracking-wider text-zinc-900 dark:text-white border-b border-zinc-100 dark:border-white/5 pb-2">
                      {label}
                    </h4>

                    {/* Week Days Header */}
                    <div className="grid grid-cols-7 gap-y-2 text-center">
                      {[
                        t('day_su'), 
                        t('day_mo'), 
                        t('day_tu'), 
                        t('day_we'), 
                        t('day_th'), 
                        t('day_fr'), 
                        t('day_sa')
                      ].map(day => (
                        <div key={day} className="text-[9px] font-black text-zinc-400 dark:text-zinc-500 uppercase tracking-widest">
                          {day}
                        </div>
                      ))}
                    </div>

                    {/* Days Grid */}
                    <div className="grid grid-cols-7 gap-y-1">
                      {/* Empty cells before the 1st */}
                      {Array.from({ length: firstDayIndex }).map((_, i) => (
                        <div key={`empty-${i}`} />
                      ))}
                      
                      {/* Month Days */}
                      {daysArray.map(day => {
                        const dateTimestamp = new Date(year, month, day).getTime();
                        const isSelected = tempDates.start !== null && dateTimestamp >= tempDates.start && dateTimestamp <= (tempDates.end || tempDates.start);
                        const isStart = dateTimestamp === tempDates.start;
                        const isEnd = tempDates.end !== null && dateTimestamp === tempDates.end;
                        const isBetween = isSelected && !isStart && !isEnd;

                        return (
                          <div 
                            key={day} 
                            className={`relative aspect-square flex items-center justify-center text-xs font-semibold
                              ${isBetween ? 'bg-zinc-100 dark:bg-white/5' : ''}
                            `}
                          >
                            <button 
                              onClick={() => {
                                // Date click logic general
                                const selectedDate = new Date(year, month, day).getTime();
                                if (!tempDates.start || (tempDates.start && tempDates.end)) {
                                  setTempDates({ start: selectedDate, end: null });
                                } else {
                                  if (selectedDate < tempDates.start) {
                                    setTempDates({ start: selectedDate, end: tempDates.start });
                                  } else if (selectedDate === tempDates.start) {
                                    setTempDates({ start: null, end: null });
                                  } else {
                                    setTempDates({ start: tempDates.start, end: selectedDate });
                                  }
                                }
                              }}
                              className={`w-8 h-8 rounded-full flex items-center justify-center transition-all z-10 text-[11px]
                                ${(isStart || isEnd || (isSelected && !tempDates.end)) ? 'bg-white dark:bg-white text-zinc-900 dark:text-zinc-900 font-black shadow-md border border-zinc-200 dark:border-none scale-110' : 
                                  isBetween ? 'text-zinc-900 dark:text-white font-bold' : 
                                  'text-zinc-400 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5 hover:text-zinc-900 dark:hover:text-white'}
                              `}
                            >
                              {day}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bottom sticky panel inside Calendar Sub-modal */}
            <div className="absolute bottom-0 inset-x-0 h-24 border-t border-zinc-100 dark:border-white/5 px-6 flex items-center justify-between bg-white dark:bg-[#0C0C0E] z-[180]">
              <button 
                onClick={() => setTempDates({ start: null, end: null })}
                className="text-sm font-bold text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors underline"
              >
                {t('filter_clear_all')}
              </button>
              <button 
                onClick={() => {
                  setFilterDates(tempDates);
                  setIsAllMonthsCalendarOpen(false);
                  triggerSurgicalFetch();
                }}
                className="bg-white dark:bg-white hover:bg-zinc-50 dark:hover:bg-zinc-100 active:scale-95 transition-all text-zinc-900 dark:text-zinc-900 font-black px-8 py-3.5 rounded-full text-[10px] uppercase tracking-widest border border-zinc-200 dark:border-none min-w-[180px]"
              >
                {t('filter_show_results', { count: tempFilteredToursCount })}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Standalone independent Activities overlay */}
      <AnimatePresence>
        {isActivitiesPickerOpen && (
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 30 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 bg-white dark:bg-[#0C0C0E] z-[170] flex flex-col h-screen overflow-hidden text-zinc-900 dark:text-white"
          >
            {/* Header */}
            <div className="w-full pt-12 pb-4 border-b border-zinc-100 dark:border-white/5 px-6 flex items-center gap-3 shrink-0 bg-white dark:bg-[#0C0C0E]">
              <button 
                onClick={() => setIsActivitiesPickerOpen(false)}
                className="flex items-center justify-center transition-colors text-zinc-400 dark:text-white/70 hover:text-zinc-900 dark:hover:text-white"
              >
                <span className="material-symbols-outlined text-2xl">chevron_left</span>
              </button>
              <span className="font-bold text-[17px] tracking-tight">{t('filter_activity_type')}</span>
            </div>

            {/* List - Using the exact same style as in the filter modal */}
            <div className="flex-1 overflow-y-auto px-6 py-8 space-y-8 no-scrollbar pb-32">
              <div>
                <h3 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white mb-1">{t('filter_activity_type')}</h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">{t('filter_activity_desc')}</p>
              </div>

              <div className="space-y-6 pt-2">
                {ACTIVITY_TYPES.map(act => {
                  const isSelected = tempActivityTypes.includes(act);
                  return (
                    <div 
                      key={act} 
                      onClick={() => toggleActivityType(act)}
                      className="flex items-center justify-between py-2 cursor-pointer group"
                    >
                      <div>
                        <span className="text-base font-bold text-zinc-700 dark:text-zinc-200 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">
                          {(() => {
                            const key = `cat_${act.toLowerCase().replace(/ & /g, '_').replace(/ /g, '_')}`;
                            const val = t(key as any);
                            return val !== key ? val : act;
                          })()}
                        </span>
                      </div>
                      {/* Custom Monochrome Checkbox Style from Filter Modal  */}
                      <div className={`size-6 rounded-md border flex items-center justify-center transition-all ${
                        isSelected ? 'bg-white dark:bg-white border-zinc-900 dark:border-white text-zinc-900 dark:text-black font-black shadow-sm' : 'border-zinc-300 dark:border-white/20 bg-transparent text-transparent hover:border-zinc-400 dark:hover:border-white/40'
                      }`}>
                        {isSelected && <span className="material-symbols-outlined text-[16px] font-black">check</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bottom sticky footer */}
            <div className="absolute bottom-0 inset-x-0 h-24 border-t border-zinc-100 dark:border-white/5 px-6 flex items-center justify-between bg-white dark:bg-[#0C0C0E] z-[180]">
              <button 
                onClick={() => setTempActivityTypes([])}
                className="text-sm font-bold text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors underline"
              >
                {t('filter_clear_all')}
              </button>
              <button 
                onClick={() => {
                  setFilterActivityTypes(tempActivityTypes);
                  setIsActivitiesPickerOpen(false);
                  triggerSurgicalFetch();
                }}
                className="bg-white dark:bg-white hover:bg-zinc-50 dark:hover:bg-zinc-100 active:scale-95 transition-all text-zinc-900 dark:text-zinc-900 font-black px-8 py-3.5 rounded-full text-[10px] uppercase tracking-widest border border-zinc-200 dark:border-none min-w-[180px]"
              >
                {t('filter_show_results', { count: tempFilteredToursCount })}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
};

export default ToursListView;