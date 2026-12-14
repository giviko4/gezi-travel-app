
import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { X, Star } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Button } from 'glisse';
import { UserRole, Tour, Review } from '../types';
import { FALLBACK_IMAGE } from '../constants';
import { supabase } from '../supabase';
import ReviewModal from '../components/ReviewModal';
import AllReviewsModal from '../components/AllReviewsModal';
import ReviewDetailModal from '../components/ReviewDetailModal';
import WineSelection from '../components/WineSelection';
import PerfectMatch from '../components/PerfectMatch';
import BeforeYouBook from '../components/BeforeYouBook';
import { MapContainer, TileLayer, Marker, useMap, Polyline } from 'react-leaflet';
import * as L from 'leaflet';
import { useLanguage } from '../contexts/LanguageContext';
import { useExchangeRate } from '../src/hooks/useExchangeRate';
import { DynamicPriceDisplay } from '../components/DynamicPriceDisplay';
import { Lightbox } from '../components/Lightbox';
import LazyImage from '../components/LazyImage';
import { DescriptionSkeleton } from '../components/DescriptionSkeleton';
import { ReviewsSkeleton } from '../components/ReviewsSkeleton';
// import { ExperienceAIAssistant } from '../components/ExperienceAIAssistant';
import { globalGetCategoryBadge, globalGetTourTitle, globalGetTourRating, globalGetTourDescription, globalGetPriceSuffix } from './ExplorerHome';
import { toast } from 'sonner';
import { Skeleton } from '../components/ui/skeleton';

const reviewsCache: Record<string, { data: Review[], timestamp: number }> = {};
const inFlightReviews: Record<string, Promise<Review[]> | undefined> = {};
const SURGICAL_REVIEW_THROTTLE_MS = 5 * 60 * 1000; // 5 minutes cache to guarantee egress protection
const visualLoadedIds = new Set<string>();


import { GEORGIA_CITY_COORDS } from '../constants';

export interface TourDetailProps {
    id: string;
    tours: Tour[];
    bookings?: any[];
    partners?: any[];
    reviews?: any[];
    onBack: () => void;
    userRole: UserRole;
    currentUserId: string;
    appMode: 'hosting' | 'exploring';
    setAppMode: (mode: 'hosting' | 'exploring') => void;
    onBook?: (id: string) => void;
    onCancel?: () => void;
    onManageBooking?: () => void;
    onManageSlots?: (id: string) => void;
    onEditTour?: (id: string) => void;
    onChatClick?: (guideId: string) => void;
    onGuideClick?: (guideId: string) => void;
    onDiscoverPairing?: () => void;
    recommendation?: string;
    hideGuideInfo?: boolean;
    isBooked?: boolean;
    onReviewSuccess?: () => void;
    favorites: any[];
    onToggleFavorite: (itemId: string, type: 'tour' | 'spot') => void;
    onUpdateTour?: (id: string, updates: Partial<any>) => void;
    onUpdatePartner?: (id: string, updates: Partial<any>) => void;
    onSyncTour?: (id: string, force?: boolean) => Promise<void>;
}

// Custom Map Marker Icon using Phosphor MapPin SVG (Red color, no white ring)
const mapPinIcon = new L.DivIcon({
    className: 'bg-transparent',
    html: `<div class="relative flex flex-col items-center group">
            <div class="size-11 flex items-center justify-center transition-transform duration-300 group-hover:scale-110 drop-shadow-[0_8px_16px_rgba(239,68,68,0.4)]">
                <svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" fill="currentColor" viewBox="0 0 256 256" class="text-red-500">
                    <path d="M128,16a88.1,88.1,0,0,0-88,88c0,75.3,80,132.8,83.4,135.1a8,8,0,0,0,9.2,0C136,236.8,216,179.3,216,104A88.1,88.1,0,0,0,128,16Zm0,120a32,32,0,1,1,32-32A32,32,0,0,1,128,136Z"></path>
                </svg>
            </div>
            <div class="w-3.5 h-1.5 bg-black/40 rounded-[100%] absolute bottom-[-2px] blur-[1.5px] z-[1]"></div>
           </div>`,
    iconSize: [44, 52],
    iconAnchor: [22, 52]
});

// Component to handle map interaction and sizing
const MapController = ({ position, markers }: { position: { lat: number, lng: number }, markers?: { lat: number, lng: number, label: string, type: 'start' | 'stop' | 'end' }[] }) => {
    const map = useMap();

    useEffect(() => {
        const timer = setTimeout(() => {
            map.invalidateSize();
            if (markers && markers.length > 0) {
                const bounds = L.latLngBounds(markers.map(m => [m.lat, m.lng] as L.LatLngExpression));
                map.fitBounds(bounds, { padding: [50, 50] });
            }
        }, 200);
        return () => clearTimeout(timer);
    }, [map, markers]);

    useEffect(() => {
        if (!map || !position || (markers && markers.length > 0)) return;
        map.setView([position.lat, position.lng], 15);
    }, [position, map, markers]);

    return (
        <>
            {markers ? markers.map((m, i) => (
                <Marker 
                    key={i} 
                    position={[m.lat, m.lng]} 
                    icon={new L.DivIcon({
                        className: 'bg-transparent',
                        html: `<div class="relative flex flex-col items-center">
                                <div class="size-8 rounded-full bg-white border-2 border-zinc-200 text-zinc-900 flex items-center justify-center font-black text-[12px] shadow-[0_4px_12px_rgba(0,0,0,0.1)]">
                                    ${m.type === 'start' ? 'S' : m.type === 'end' ? 'F' : (i)}
                                </div>
                                <div class="w-3 h-1.5 bg-black/40 rounded-[100%] absolute bottom-[-4px] blur-[1.5px] z-[1]"></div>
                               </div>`,
                        iconSize: [32, 32],
                        iconAnchor: [16, 16]
                    })} 
                />
            )) : <Marker position={[position.lat, position.lng]} icon={mapPinIcon} />}
        </>
    );
};

const STABLE_EMPTY_ARRAY: any[] = [];

const TourDetail: React.FC<TourDetailProps> = React.memo(({
    id, tours, bookings = STABLE_EMPTY_ARRAY, partners = STABLE_EMPTY_ARRAY, reviews: allReviews = STABLE_EMPTY_ARRAY, onBack, userRole, currentUserId, appMode, setAppMode, onBook, onCancel, onManageBooking, onManageSlots, onEditTour, onChatClick, onGuideClick, onDiscoverPairing, recommendation, hideGuideInfo, isBooked, onReviewSuccess, favorites, onToggleFavorite, onUpdateTour, onUpdatePartner, onSyncTour
}) => {
    const tour = useMemo(() => tours.find(t => String(t.id) === String(id)) || tours[0], [tours, id]);
    const { t, language } = useLanguage();
    const { convertPrice, currencySymbol } = useExchangeRate();
    const [isExiting, setIsExiting] = useState(false);
    const allImages = useMemo(() => [tour.image, ...(tour.gallery || [])].filter(img => !!img) as string[], [tour.image, tour.gallery]);
    const [activeImageIndex, setActiveImageIndex] = useState(0);
    const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
    const [isProcessing, setIsProcessing] = useState(false);
    const [isMapOpen, setIsMapOpen] = useState(false);
    const [mapMode, setMapMode] = useState<'route' | 'meeting'>('route');
    const [isStopsModalOpen, setIsStopsModalOpen] = useState(false);
    const [isPolicyModalOpen, setIsPolicyModalOpen] = useState(false);
    const [routeCoordinates, setRouteCoordinates] = useState<[number, number][]>([]);
    const [toastMessage, setToastMessage] = useState<string | null>(null);

    useEffect(() => {
        if (toastMessage) {
            const timer = setTimeout(() => {
                setToastMessage(null);
            }, 3000);
            return () => clearTimeout(timer);
        }
    }, [toastMessage]);

    const scrollPosRef = useRef(0);

    useEffect(() => {
        const handleScrollTracking = () => {
            const y = Math.max(
                window.scrollY || 0,
                document.documentElement?.scrollTop || 0,
                document.body?.scrollTop || 0,
                window.pageYOffset || 0
            );
            if (y > 0) scrollPosRef.current = y;
        };
        window.addEventListener('scroll', handleScrollTracking, { passive: true });
        return () => window.removeEventListener('scroll', handleScrollTracking);
    }, []);

    useEffect(() => {
        try {
            const tourIdStr = String(tour?.id || id);
            const savedScroll = 
                sessionStorage.getItem(`tour_detail_scroll_${tourIdStr}`) ||
                sessionStorage.getItem(`tour_detail_scroll_${id}`) ||
                sessionStorage.getItem('last_listing_scroll');

            if (savedScroll) {
                const targetY = parseInt(savedScroll, 10);
                if (targetY > 0) {
                    let attempts = 0;
                    const maxAttempts = 25;
                    const tryRestore = () => {
                        attempts++;
                        window.scrollTo({ top: targetY, behavior: 'instant' as ScrollBehavior });
                        if (document.documentElement) document.documentElement.scrollTop = targetY;
                        if (document.body) document.body.scrollTop = targetY;

                        const currentY = Math.max(
                            window.scrollY || 0,
                            document.documentElement?.scrollTop || 0,
                            document.body?.scrollTop || 0
                        );

                        if (Math.abs(currentY - targetY) < 30 || attempts >= maxAttempts) {
                            sessionStorage.removeItem(`tour_detail_scroll_${tourIdStr}`);
                            sessionStorage.removeItem(`tour_detail_scroll_${id}`);
                            sessionStorage.removeItem('last_listing_scroll');
                            return;
                        }

                        setTimeout(tryRestore, attempts < 5 ? 40 : 80);
                    };

                    tryRestore();
                    requestAnimationFrame(tryRestore);
                }
            }
        } catch (_) {}
    }, [id, tour?.id]);

    const scrollRef = useRef<HTMLDivElement>(null);
    const hasFetchedRef = useRef(false);

    // Review State
    const [reviews, setReviews] = useState<Review[] | undefined>(undefined);
    const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
    const [isAllReviewsOpen, setIsAllReviewsOpen] = useState(false);
    const [targetReviewId, setTargetReviewId] = useState<string | null>(null);
    const [reviewZoomImage, setReviewZoomImage] = useState<string | null>(null);
    const [selectedReview, setSelectedReview] = useState<Review | null>(null);
    const [isReviewDetailOpen, setIsReviewDetailOpen] = useState(false);
    const [avgRating, setAvgRating] = useState(0);
    const [isDescriptionModalOpen, setIsDescriptionModalOpen] = useState(false);
    const [isAssistantOpen, setIsAssistantOpen] = useState(false);
    const [userReview, setUserReview] = useState<Review | null>(null);
    const [showHeader, setShowHeader] = useState(false);
    const [lastScrollY, setLastScrollY] = useState(0);

    const translateCity = (city: string) => {
        if (!city) return '';
        const key = `city_${city.toLowerCase().replace(/\s+/g, '_')}`;
        const translated = t(key as any);
        return translated === key ? city : translated;
    };

    useEffect(() => {
        const handleScroll = () => {
            const currentScrollY = window.scrollY;
            if (currentScrollY > 400) {
                if (currentScrollY < lastScrollY) {
                    setShowHeader(true);
                } else {
                    setShowHeader(false);
                }
            } else {
                setShowHeader(false);
            }
            setLastScrollY(currentScrollY);
        };

        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, [lastScrollY]);

    const bookers = useMemo(() => {
        if (!id) return [];
        const validBookings = bookings.filter(b => b.tour_id === id && ['CONFIRMED', 'PAID', 'PENDING', 'IN_PROGRESS'].includes(b.status));
        const mapped = validBookings.map((b: any) => {
            const p = Array.isArray(b.profiles) ? b.profiles[0] : b.profiles;
            return p ? { avatar_url: p.avatar_url, full_name: p.full_name } : null;
        }).filter(Boolean);
        return mapped;
    }, [id, bookings]);

    const handleShare = useCallback(() => {
        if (!tour) return;
        const shareTitle = tour.title || 'Saperavi Wine Tasting in Ateni';
        const shareText = `Check out this amazing experience on Gezi App!`;
        const shareUrl = window.location.href;

        if (navigator.share) {
            navigator.share({
                title: shareTitle,
                text: shareText,
                url: shareUrl,
            }).catch(err => {
                console.log('Error sharing:', err);
            });
        } else {
            navigator.clipboard.writeText(shareUrl)
                .then(() => {
                    toast.success('Link copied to clipboard');
                })
                .catch(err => {
                    console.warn('Could not copy text: ', err);
                });
        }
    }, [tour]);

    const liveBookedCount = useMemo(() => {
        if (!id) return 0;
        const validBookings = bookings.filter(
            (b) =>
                (String(b.tour_id || '') === String(id) || String(b.tourId || '') === String(id)) &&
                ['CONFIRMED', 'PAID', 'PENDING', 'STARTED', 'IN_PROGRESS'].includes(String(b.status || '').toUpperCase())
        );
        return validBookings.reduce((sum, b: any) => sum + (b.guests || 1), 0) || tour?.bookedCount || 0;
    }, [id, bookings, tour]);

    const hostJoinedDate = tour?.createdAt || null;
    const hostName = tour?.guideName || null;
    const hostAvatar = tour?.guideAvatar || null;

    const formatLocationDisplay = () => {
        const city = tour.city?.replace(/^"|"$/g, '').trim();
        const region = tour.region?.replace(/^"|"$/g, '').trim();
        const location = typeof tour.location === 'string' ? tour.location.replace(/^"|"$/g, '').trim() : '';

        if (tour.guideRole === UserRole.LOCAL_EXPERT) {
            return city || location.split(',')[0] || '';
        }
        return (city && region) ? `${city}, ${region}` : location;
    };

    const isAnyModalOpen = isDescriptionModalOpen || isReviewModalOpen || isAllReviewsOpen || isMapOpen || lightboxIndex !== null || !!reviewZoomImage || isReviewDetailOpen || isAssistantOpen;
    const isHeaderHidden = isDescriptionModalOpen || isReviewModalOpen || isAllReviewsOpen || isMapOpen || lightboxIndex !== null || !!reviewZoomImage || isReviewDetailOpen || isAssistantOpen;

    // Lock body scroll when any modal is open
    useEffect(() => {
        if (isAnyModalOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [isAnyModalOpen]);

    const [isSyncing, setIsSyncing] = useState(!tour?.is_full_detail);
    const [isVisualLoading, setIsVisualLoading] = useState(id ? !visualLoadedIds.has(String(id)) : true);

    useEffect(() => {
        if (!id) return;
        
        if (visualLoadedIds.has(String(id))) {
            setIsVisualLoading(false);
            return;
        }

        setIsVisualLoading(true);
        const timer = setTimeout(() => {
            setIsVisualLoading(false);
            visualLoadedIds.add(String(id));
        }, 2000); // 2 second delay to ensure the premium skeleton transition is clearly visible on first load
        return () => clearTimeout(timer);
    }, [id]);

    // Surgical Fetch: Sync critical data (Price, Pax) on mount
    useEffect(() => {
        if (!id || !onSyncTour || hasFetchedRef.current) return;
        
        hasFetchedRef.current = true;
        setIsSyncing(true);
        onSyncTour(String(id)).finally(() => {
            setIsSyncing(false);
        });
    }, [id, onSyncTour]);

    useEffect(() => {
        if (tour?.is_full_detail) {
            setIsSyncing(false);
        }
    }, [tour?.is_full_detail]);

    // Calculate Next Slot Logic
    const nextSlot = useMemo(() => {
        if (!tour || !tour.schedule || tour.schedule.length === 0) return null;
        const future = tour.schedule
            .filter(s => new Date(s.date) >= new Date(new Date().setHours(0, 0, 0, 0)))
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        return future.length > 0 ? future[0] : null;
    }, [tour]);

    const isSommelierTour = tour.guideRole === 'Sommelier' || tour.category === 'Food & Wine' || tour.category === 'Wine Tasting' || tour.category === 'Wine Tastings' || tour.types?.includes('Wine Tasting') || tour.types?.includes('Wine Tastings') || tour.types?.includes('Cellar Tours') || tour.types?.includes('Vineyard Walks') || tour.is_sommelier_pick;

    const wineSelection = ((tour.tasting_flight && tour.tasting_flight.length > 0) 
        ? tour.tasting_flight 
        : ((tour.wineSelection && tour.wineSelection.length > 0) ? tour.wineSelection : []))
        .filter((w: any) => w && typeof w === 'object' && w.name && typeof w.name === 'string' && w.name.trim() !== '');

    const foodPairings = (tour.foodPairings && tour.foodPairings.length > 0) 
        ? tour.foodPairings.filter((p: string) => p !== 'No Food') 
        : [];

    useEffect(() => {
        if (!tour) return;

        // 1. Check allReviews prop first (0 egress)
        const matchingReviews = (allReviews || []).filter(r => r.tour_id === tour.id).map((r: any) => ({
            ...r,
            userName: r.userName || r.profiles?.full_name || 'Guest',
            userAvatar: r.userAvatar || r.profiles?.avatar_url || '',
            createdAt: r.createdAt || r.created_at,
        }));

        if (matchingReviews.length > 0) {
            setReviews(matchingReviews);
            reviewsCache[String(tour.id)] = { data: matchingReviews, timestamp: Date.now() };
            
            const myReview = matchingReviews.find(r => r.userId === currentUserId || r.user_id === currentUserId);
            setUserReview(myReview || null);

            const total = matchingReviews.reduce((sum, r) => sum + (r.rating || 0), 0);
            setAvgRating(parseFloat((total / matchingReviews.length).toFixed(1)));
            return;
        }

        // If allReviews is already provided (even if this tour has 0 reviews), use it (0 egress)
        if (allReviews && allReviews.length > 0) {
            setReviews([]);
            reviewsCache[String(tour.id)] = { data: [], timestamp: Date.now() };
            setUserReview(null);
            setAvgRating(parseFloat(globalGetTourRating(tour)));
            return;
        }

        // 2. Check memory cache to avoid redundant requests (0 egress)
        const cached = reviewsCache[String(tour.id)];
        const now = Date.now();
        if (cached && (now - cached.timestamp < SURGICAL_REVIEW_THROTTLE_MS)) {
            setReviews(cached.data);
            const myReview = cached.data.find(r => r.userId === currentUserId || r.user_id === currentUserId);
            setUserReview(myReview || null);
            if (cached.data.length > 0) {
                const total = cached.data.reduce((sum, r) => sum + (r.rating || 0), 0);
                setAvgRating(parseFloat((total / cached.data.length).toFixed(1)));
            } else {
                setAvgRating(parseFloat(globalGetTourRating(tour)));
            }
            return;
        }

        // 3. Reuse or start surgical fetch with minimal columns and limit 10 to protect egress
        const tourKey = String(tour.id);
        let isSubscribed = true;

        const applyFetchedReviews = (mapped: Review[]) => {
            if (!isSubscribed) return;
            setReviews(mapped);
            const myReview = mapped.find((r: any) => r.user_id === currentUserId || r.userId === currentUserId);
            setUserReview(myReview || null);

            if (mapped.length > 0) {
                const total = mapped.reduce((sum: number, r: any) => sum + (r.rating || 0), 0);
                setAvgRating(parseFloat((total / mapped.length).toFixed(1)));
            } else {
                setAvgRating(parseFloat(globalGetTourRating(tour)));
            }
        };

        if (!inFlightReviews[tourKey]) {
            inFlightReviews[tourKey] = (async () => {
                try {
                    const { data, error } = await supabase
                        .from('reviews')
                        .select('id, tour_id, rating, content, created_at, user_id, profiles:user_id(full_name, avatar_url)')
                        .eq('tour_id', tour.id)
                        .order('created_at', { ascending: false })
                        .limit(10);

                    if (!error && data) {
                        const mapped = data.map((r: any) => ({
                            ...r,
                            userName: r.profiles?.full_name || 'Guest',
                            userAvatar: r.profiles?.avatar_url || '',
                            createdAt: r.created_at,
                        }));
                        reviewsCache[tourKey] = { data: mapped, timestamp: Date.now() };
                        return mapped;
                    }
                    reviewsCache[tourKey] = { data: [], timestamp: Date.now() };
                    return [];
                } catch (err) {
                    console.error('[TourDetail] Failed to surgically fetch reviews:', err);
                    reviewsCache[tourKey] = { data: [], timestamp: Date.now() };
                    return [];
                } finally {
                    delete inFlightReviews[tourKey];
                }
            })();
        }

        inFlightReviews[tourKey]!.then(applyFetchedReviews);

        return () => {
            isSubscribed = false;
        };
    }, [tour, allReviews, currentUserId]);

    const sortedReviews = useMemo(() => {
        if (!reviews) return undefined;
        return [...reviews].sort((a, b) => {
            const aIsMe = String(a.userId) === String(currentUserId) || String(a.user_id) === String(currentUserId);
            const bIsMe = String(b.userId) === String(currentUserId) || String(b.user_id) === String(currentUserId);
            if (aIsMe && !bIsMe) return -1;
            if (!aIsMe && bIsMe) return 1;
            return 0;
        });
    }, [reviews, currentUserId]);

    const handleBack = () => {
        onBack();
    };

    const handleReviewSubmit = async (rating: number, text: string, title?: string) => {
        const payload = {
            user_id: currentUserId,
            tour_id: tour.id,
            rating: rating,
            content: text,
            title: title
        };

        let result;
        if (userReview) {
            result = await supabase.from('reviews').update(payload).eq('id', userReview.id);
        } else {
            result = await supabase.from('reviews').insert(payload);
        }

        if (result.error) {
            alert(`Review submission failed: ${result.error.message}`);
        } else {
            // Surgical refresh: fetch only this tour's reviews to update display immediately
            const { data: freshReviews } = await supabase
                .from('reviews')
                .select('id, tour_id, rating, content, created_at, user_id, profiles:user_id(full_name, avatar_url)')
                .eq('tour_id', tour.id)
                .order('created_at', { ascending: false })
                .limit(20);

            if (freshReviews) {
                const mapped = freshReviews.map((r: any) => ({
                    ...r,
                    userName: r.profiles?.full_name || 'Guest',
                    userAvatar: r.profiles?.avatar_url || '',
                    createdAt: r.created_at,
                }));
                setReviews(mapped);
                reviewsCache[String(tour.id)] = { data: mapped, timestamp: Date.now() };
                const count = mapped.length;
                const sum = mapped.reduce((a: number, b: any) => a + (b.rating || 0), 0);
                const newAvg = count > 0 ? sum / count : 0;
                setAvgRating(parseFloat(newAvg.toFixed(1)));
                const myReview = mapped.find((r: any) => r.user_id === currentUserId);
                setUserReview(myReview || null);
            }
            if (onReviewSuccess) onReviewSuccess();
        }
    };

    const handleCarouselScroll = (e: React.UIEvent<HTMLDivElement>) => {
        const container = e.currentTarget;
        const width = container.offsetWidth;
        const scrollLeft = container.scrollLeft;

        if (width > 0) {
            const index = Math.round(scrollLeft / width);
            if (index !== activeImageIndex) {
                setActiveImageIndex(index);
            }
        }
    };

    const handleBooking = async () => {
        if (onBook) {
            setIsProcessing(true);
            await onBook(tour.id);
            setIsProcessing(false);
        }
    };

    const handleCancelClick = async () => {
        if (onCancel) {
            setIsProcessing(true);
            try { await onCancel(); } catch (e) { console.error(e); }
            setIsProcessing(false);
        }
    };

    // Helper to calculate hosting duration
    const getHostTenure = () => {
        if (!hostJoinedDate) return t('tour_new_host');
        const start = new Date(hostJoinedDate);
        const now = new Date();
        const diffTime = Math.abs(now.getTime() - start.getTime());
        const diffYears = Math.floor(diffTime / (1000 * 60 * 60 * 24 * 365));

        if (diffYears < 1) return t('tour_new_host');
        return `${diffYears} ${t('tour_years_hosting')}`;
    };

    const isOwner = String(tour.guideId) === String(currentUserId);
    const isFav = favorites.some((f: any) => f.item_id === tour.id && f.item_type === 'tour');
    
    // Helper to find coords robustly against string variations
    const getCoordsForCity = (cityName: string | undefined) => {
        if (!cityName) return null;
        let directMatch = GEORGIA_CITY_COORDS[cityName];
        if (directMatch) return directMatch;
        
        const normalize = (s: string) => s.toLowerCase().replace(/['"_-]/g, '').replace(/kalaki/g, '').trim();
        const normalized = normalize(cityName);
        
        for (const [key, value] of Object.entries(GEORGIA_CITY_COORDS)) {
            if (normalize(key) === normalized) {
                return value;
            }
        }

        // Fallback: check if one contains the other
        for (const [key, value] of Object.entries(GEORGIA_CITY_COORDS)) {
            const normKey = normalize(key);
            if (normalized.includes(normKey) || normKey.includes(normalized)) {
                return value;
            }
        }
        return null;
    };

    // Prepare Route Markers
    const routeMarkers = useMemo(() => {
        const markers: { lat: number, lng: number, label: string, type: 'start' | 'stop' | 'end' }[] = [];
        const itin = tour.itinerary;
        
        let startPoint: { lat: number; lng: number; label: string } | null = null;
        let endPoint: { lat: number; lng: number; label: string } | null = null;
        const stops: { lat: number; lng: number; label: string }[] = [];

        // 1. Identify Start Point
        if (tour.lat && tour.lng) {
            startPoint = { lat: tour.lat, lng: tour.lng, label: tour.meetingPoint || tour.city || 'Start' };
        }

        // 2. Identify Points from Itinerary Object
        if (itin && typeof itin === 'object' && !Array.isArray(itin)) {
            const itinStart = getCoordsForCity(itin.start?.city) || getCoordsForCity(itin.start?.region);
            if (itinStart) startPoint = { ...itinStart, label: itin.start?.city || itin.start?.region };

            if (itin.stops) {
                itin.stops.forEach(s => {
                    const coords = getCoordsForCity(s.city) || getCoordsForCity(s.region);
                    if (coords) stops.push({ ...coords, label: s.city || s.region });
                });
            }

            const itinEnd = getCoordsForCity(itin.end?.city) || getCoordsForCity(itin.end?.region);
            if (itinEnd) endPoint = { ...itinEnd, label: itin.end?.city || itin.end?.region };
        }

        // 3. Fallback from routeStops
        if (tour.routeStops && tour.routeStops.length > 0) {
            tour.routeStops.forEach((rs, idx) => {
                const coords = getCoordsForCity(rs.locationName);
                if (coords) {
                    if (idx === 0 && !startPoint) startPoint = { ...coords, label: rs.locationName };
                    else if (idx === tour.routeStops!.length - 1) endPoint = { ...coords, label: rs.locationName };
                    else stops.push({ ...coords, label: rs.locationName });
                }
            });
        }

        // 4. Fallback from location text (e.g. "Tbilisi → Kazbegi")
        if (!endPoint && tour.location?.includes('→')) {
            const parts = tour.location.split('→');
            const endCity = parts[parts.length - 1].trim();
            const coords = getCoordsForCity(endCity);
            if (coords) endPoint = { ...coords, label: endCity };
        }

        // 5. Assemble and Jitter if identical
        if (startPoint) {
            markers.push({ ...startPoint, type: 'start' });
        }

        stops.forEach(s => {
            markers.push({ ...s, type: 'stop' });
        });

        if (endPoint) {
            let finalLat = endPoint.lat;
            let finalLng = endPoint.lng;
            
            // If identical to start, add a tiny offset for visibility
            if (startPoint && Math.abs(startPoint.lat - finalLat) < 0.00001 && Math.abs(startPoint.lng - finalLng) < 0.00001) {
                finalLat += 0.0002;
                finalLng += 0.0002;
            }
            
            markers.push({ lat: finalLat, lng: finalLng, label: endPoint.label, type: 'end' });
        }

        // Final safety: if only one marker, treat it as start
        if (markers.length === 0 && tour.lat && tour.lng) {
            markers.push({ lat: tour.lat, lng: tour.lng, label: tour.meetingPoint || 'Start', type: 'start' });
        }

        return markers;
    }, [tour]);

    useEffect(() => {
        if (routeMarkers.length > 1) {
            const waypoints = routeMarkers.map(m => `${m.lng},${m.lat}`).join(';');
            const fetchRoute = async () => {
                try {
                    const response = await fetch(`https://router.project-osrm.org/route/v1/driving/${waypoints}?overview=full&geometries=geojson`);
                    const data = await response.json();
                    if (data && data.routes && data.routes.length > 0) {
                        const coords = data.routes[0].geometry.coordinates.map((coord: number[]) => [coord[1], coord[0]] as [number, number]);
                        setRouteCoordinates(coords);
                    } else {
                        setRouteCoordinates(routeMarkers.map(m => [m.lat, m.lng]));
                    }
                } catch (err) {
                    console.error("OSRM fetch error", err);
                    setRouteCoordinates(routeMarkers.map(m => [m.lat, m.lng]));
                }
            };
            fetchRoute();
        } else {
            setRouteCoordinates([]);
        }
    }, [routeMarkers]);

    const showLightbox = lightboxIndex !== null;
    const animationClass = isExiting ? 'animate-view-close' : 'animate-view-open';

    // Use the live count fetched from DB
    const bookedCount = liveBookedCount;

    const isPopular = bookedCount >= 5;
    const maxGuests = tour.maxParticipants || 15;
    const spotsLeft = Math.max(0, maxGuests - bookedCount);

    const displayLocations = (tour.locations && tour.locations.length > 0)
        ? tour.locations
        : (tour.location ? tour.location.split(',').map(s => s.trim()).filter(s => s.length > 0) : []);

    const guideNameSafe = hostName || tour.guideName || t('tour_expert_guide');
    const guideAvatarSafe = hostAvatar || tour.guideAvatar;

    // --- HELPER TRANSLATION FUNCTIONS ---

    const getTranslatedCategory = (cat: string) => {
        const key = `cat_${cat.toLowerCase().replace(/ & /g, '_').replace(/ /g, '_').replace(/-/g, '_')}`;
        // @ts-ignore
        const translated = t(key);
        // Fallback if translation missing (returns key)
        return translated !== key ? translated : cat;
    };

    const getTranslatedLanguage = (lang: string) => {
        const key = `lang_${lang}`;
        // @ts-ignore
        const translated = t(key);
        return translated !== key ? translated : lang;
    };

    const translateDuration = (dur: string) => {
        if (!dur) return "";
        // Remove .0 decimals (e.g., 10.0 -> 10)
        let cleaned = dur.replace(/\.0+(\s|$)/g, '$1');
        return cleaned
            .replace(/Hours?/i, t('unit_hours') || 'hours')
            .replace(/Days?/i, t('unit_days') || 'days')
            .replace(/Mins?/i, t('unit_min') || 'min');
    };

    // Hosted by translation handling to avoid extra space
    const creatorRole = String(tour?.guideRole || (tour as any)?.guide_role || (tour as any)?.profiles?.role || '').toLowerCase().trim();
    const isLocalGuideTour =
        creatorRole === 'local expert' ||
        creatorRole === 'local_expert' ||
        creatorRole === 'localexpert' ||
        creatorRole === 'local guide' ||
        creatorRole === 'local_guide' ||
        creatorRole === 'localguide';
    const itinObj = tour?.itinerary && typeof tour.itinerary === 'object' && !Array.isArray(tour.itinerary)
        ? (tour.itinerary as any)
        : null;
    const itinStartLoc = String(itinObj?.start?.city || itinObj?.start?.region || '').trim().toLowerCase();
    const itinEndLoc = String(itinObj?.end?.city || itinObj?.end?.region || '').trim().toLowerCase();
    const isTbilisiStartEnd =
        (itinStartLoc === 'tbilisi' || itinStartLoc === 'თბილისი' || itinStartLoc === 'тбилиси') &&
        (itinEndLoc === 'tbilisi' || itinEndLoc === 'თბილისი' || itinEndLoc === 'тбилиси');
    const isExplorerAccount =
        userRole === UserRole.EXPLORER ||
        String(userRole || '').toLowerCase().trim() === 'explorer';
    const hideRouteOpenMap = isExplorerAccount && isLocalGuideTour && isTbilisiStartEnd;

    return (
        <>
            <ReviewModal
                isOpen={isReviewModalOpen}
                onClose={() => setIsReviewModalOpen(false)}
                onSubmit={handleReviewSubmit}
                title={tour.title}
                initialRating={userReview?.rating}
                initialText={userReview?.content}
            />

            <AllReviewsModal
                isOpen={isAllReviewsOpen}
                onClose={() => {
                    setIsAllReviewsOpen(false);
                    setTargetReviewId(null);
                }}
                reviews={sortedReviews || STABLE_EMPTY_ARRAY}
                title={tour.title}
                targetReviewId={targetReviewId}
            />

            {/* Review Detail Modal */}
            <ReviewDetailModal 
                isOpen={isReviewDetailOpen}
                onClose={() => setIsReviewDetailOpen(false)}
                review={selectedReview}
                onImageZoom={(img) => setReviewZoomImage(img)}
            />

            {/* Zoom Review Image Lightbox */}
            <AnimatePresence>
                {reviewZoomImage && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setReviewZoomImage(null)}
                        className="fixed inset-0 z-[6500] bg-black/90 flex items-center justify-center p-4 cursor-zoom-out"
                    >
                        <motion.img
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.9, opacity: 0 }}
                            src={reviewZoomImage}
                            className="max-w-full max-h-[85vh] rounded-2xl object-contain shadow-2xl"
                            alt="Zoomed Review"
                        />
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Full Screen Interactive Map Modal */}
            <AnimatePresence>
                {isMapOpen && (
                    <motion.div 
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 20 }}
                        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                        className="fixed inset-0 z-[6000] bg-zinc-950 flex flex-col"
                    >
                        <div className="absolute top-0 left-0 right-0 z-[6010] p-6 flex justify-between items-start pointer-events-none">
                            <button
                                onClick={() => setIsMapOpen(false)}
                                className="size-12 rounded-full bg-white dark:bg-black/80 backdrop-blur-xl flex items-center justify-center text-zinc-900 dark:text-white shadow-2xl border border-zinc-200 dark:border-white/10 active:scale-90 transition-all pointer-events-auto"
                            >
                                <span className="material-symbols-outlined text-xl">close</span>
                            </button>
                        </div>

                        <MapContainer
                            key={mapMode}
                            center={mapMode === 'route' && routeMarkers.length > 0 ? [routeMarkers[0].lat, routeMarkers[0].lng] : [tour.lat || 41.7151, tour.lng || 44.8271]}
                            zoom={mapMode === 'route' && routeMarkers.length > 1 ? 8 : 15}
                            style={{ height: '100%', width: '100%' }}
                            scrollWheelZoom={true}
                            zoomControl={false}
                            touchZoom={true}
                            doubleClickZoom={true}
                            attributionControl={false}
                        >
                            <TileLayer
                                url="https://mt0.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}"
                            />
                            {mapMode === 'route' && routeCoordinates.length > 1 && (
                                <Polyline
                                    positions={routeCoordinates}
                                    color="#ef4444"
                                    weight={4}
                                    opacity={1}
                                />
                            )}
                            <MapController 
                                position={{ lat: tour.lat || 41.7151, lng: tour.lng || 44.8271 }} 
                                markers={mapMode === 'route' ? routeMarkers : undefined}
                            />
                        </MapContainer>

                        <div className="absolute bottom-10 left-0 right-0 px-6 flex justify-center pointer-events-none z-[6010]">
                            <a
                                href={`https://www.google.com/maps/search/?api=1&query=${tour.lat},${tour.lng}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="pointer-events-auto bg-white/90 dark:bg-black/80 backdrop-blur-xl px-6 py-4 rounded-[1.5rem] border border-black/5 dark:border-white/10 shadow-2xl flex items-center gap-3 active:scale-95 transition-all group"
                            >
                                <div className="size-8 bg-blue-500 rounded-full flex items-center justify-center text-white shadow-lg">
                                    <span className="material-symbols-outlined text-sm">near_me</span>
                                </div>
                                <div className="text-left">
                                    <p className="text-[10px] font-black uppercase tracking-widest text-zinc-500 dark:text-zinc-400">{t('tour_navigate')}</p>
                                    <p className="text-sm font-bold text-zinc-900 dark:text-white group-hover:text-zinc-600 dark:group-hover:text-zinc-300 transition-colors">{t('tour_navigate_google_maps')}</p>
                                </div>
                                <span className="material-symbols-outlined text-zinc-400">open_in_new</span>
                            </a>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Main Container */}
            <div className={`bg-white dark:bg-[#0C0C0E] min-h-screen text-zinc-900 dark:text-white font-sans relative overflow-hidden`}>
                {/* STICKY HEADER ON SCROLL UP */}
                <AnimatePresence>
                    {showHeader && !isHeaderHidden && (
                        <motion.div 
                            initial={{ y: -100 }}
                            animate={{ y: 0 }}
                            exit={{ y: -100 }}
                            transition={{ duration: 0.3, ease: 'easeOut' }}
                            className="fixed top-0 left-0 right-0 z-[6000] bg-white dark:bg-[#0C0C0E] border-b border-zinc-200 dark:border-white/10 px-6 pt-12 pb-4 flex justify-between items-center"
                        >
                            <button onClick={handleBack} className="flex items-center justify-center active:scale-90 transition-all">
                                <span className="material-symbols-outlined text-zinc-900 dark:text-white text-2xl">arrow_back</span>
                            </button>
                            <div className="flex gap-6">
                                <button onClick={handleShare} className="flex items-center justify-center active:scale-90 transition-all">
                                    <span className="material-symbols-outlined text-zinc-900 dark:text-white text-2xl">share</span>
                                </button>
                                <button 
                                    onClick={() => onToggleFavorite(tour.id, 'tour')}
                                    className="flex items-center justify-center active:scale-90 transition-all"
                                >
                                    <span className={`material-symbols-outlined ${isFav ? 'fill-1 text-red-500' : 'text-zinc-900 dark:text-white'} text-2xl`}>favorite</span>
                                </button>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                <div className={`pb-32 ${animationClass} relative z-10`}>

                    {/* HERO IMAGE SECTION (CAROUSEL) */}
                    <div className="relative h-[45vh] w-full overflow-hidden rounded-b-2xl">
                        <div
                            ref={scrollRef}
                            onScroll={handleCarouselScroll}
                            className="flex h-full w-full overflow-x-auto snap-x snap-mandatory no-scrollbar cursor-pointer"
                        >
                            {allImages.map((img, idx) => (
                                <motion.div 
                                    key={idx} 
                                    layoutId={`tourdetail-container-${tour.id}-${idx}`}
                                    className="h-full w-full flex-none snap-center relative overflow-hidden" 
                                    onClick={() => setLightboxIndex(idx)}
                                >
                                    <LazyImage
                                        src={img || FALLBACK_IMAGE}
                                        alt={tour.title}
                                        className="w-full h-full object-cover"
                                        imageProps={{ 
                                            layoutId: `tourdetail-image-${tour.id}-${idx}`,
                                            transition: { duration: 0.5 },
                                            referrerPolicy: "no-referrer"
                                        }}
                                    />
                                </motion.div>
                            ))}
                        </div>

                        <Lightbox images={allImages} index={lightboxIndex} onClose={() => setLightboxIndex(null)} />

                        {/* Floating Header */}
                        <div className={`absolute top-6 left-0 right-0 px-6 z-10 flex justify-between items-center transition-all duration-300 ${isHeaderHidden ? 'opacity-0 pointer-events-none -translate-y-4' : 'opacity-100 translate-y-0'}`}>
                            <button onClick={handleBack} className="size-10 rounded-full bg-white/90 dark:bg-black/40 backdrop-blur-md flex items-center justify-center active:scale-90 transition-all hover:bg-white dark:hover:bg-black/60 shadow-lg">
                                <span className="material-symbols-outlined text-zinc-900 dark:text-white text-lg">arrow_back</span>
                            </button>
                            <div className="flex gap-3">
                                <button onClick={handleShare} className="size-10 rounded-full bg-white/90 dark:bg-black/40 backdrop-blur-md flex items-center justify-center active:scale-90 transition-all hover:bg-white dark:hover:bg-black/60 shadow-lg">
                                    <span className="material-symbols-outlined text-zinc-900 dark:text-white text-lg">share</span>
                                </button>
                                <button 
                                    onClick={() => onToggleFavorite(tour.id, 'tour')}
                                    className="size-10 rounded-full bg-white/90 dark:bg-black/40 backdrop-blur-md flex items-center justify-center active:scale-90 transition-all hover:bg-white dark:hover:bg-black/60 shadow-lg"
                                >
                                    <span className={`material-symbols-outlined ${isFav ? 'fill-1 text-red-500' : 'text-zinc-900 dark:text-white'} text-lg`}>favorite</span>
                                </button>
                            </div>
                        </div>

                        {/* Image Indicator Dots */}
                        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center justify-center px-2.5 py-1.5 bg-black/40 backdrop-blur-md rounded-full pointer-events-none z-10">
                            <div className={`${allImages.length > 3 ? 'w-[36px] overflow-hidden' : ''}`}>
                                <div 
                                    className="flex items-center gap-1.5 transition-transform duration-300 ease-in-out"
                                    style={{
                                        transform: allImages.length > 3 
                                            ? `translateX(-${Math.max(0, Math.min(allImages.length - 3, activeImageIndex - 1)) * 14}px)` 
                                            : 'none'
                                    }}
                                >
                                    {allImages.map((_, idx) => (
                                        <div 
                                            key={idx} 
                                            className={`w-2 h-2 flex-shrink-0 rounded-full transition-all duration-300 ${
                                                idx === activeImageIndex 
                                                    ? 'bg-white' 
                                                    : 'bg-white/40'
                                            }`}
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* CONTENT BODY */}
                    <main className={`px-6 py-6 transition-opacity duration-300 space-y-6 ${showLightbox ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>

                        {/* 1. Title & Header Section */}
                        <section className="text-center flex flex-col items-center">
                            {(isSyncing || isVisualLoading) ? (
                                <div className="flex flex-col items-center gap-2.5 mt-1 mb-2 w-full">
                                    <Skeleton className="h-9 w-3/4 rounded-xl" />
                                    <Skeleton className="h-9 w-2/3 rounded-xl mb-1" />
                                    <Skeleton className="h-5 w-48 rounded-full" />
                                    <Skeleton className="h-4 w-32 rounded-full" />
                                </div>
                            ) : (
                                <motion.div
                                    initial={{ opacity: 0, y: 5 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.3 }}
                                    className="flex flex-col items-center w-full"
                                >
                                    <h1 className="text-3xl font-black leading-tight mb-2 text-zinc-900 dark:text-white">{globalGetTourTitle(tour)}</h1>
                                    <div className="flex flex-wrap items-center justify-center gap-y-1 gap-x-2 text-sm text-zinc-500">
                                        <span className="font-medium text-zinc-900 dark:text-white">{globalGetCategoryBadge(tour)}</span>
                                        <span>&middot;</span>
                                        <span>{translateDuration(tour.duration)}</span>
                                    </div>
                                    <p className="text-sm text-zinc-500 mt-1">
                                        {t('tour_max')} {tour.maxParticipants} {t('tour_people_limit')} &middot; {getTranslatedLanguage(tour.languages?.[0])}
                                    </p>
                                </motion.div>
                            )}
                        </section>

                        {/* 2. Rating / Popular Banner - REMOVED AS PER USER REQUEST */}

                        {/* 3. Host Profile Section - WITH REAL YEARS HOSTING */}
                        {!hideGuideInfo && (
                            <div className="border-y border-zinc-100 dark:border-white/5 py-6 mt-6">
                                <div 
                                    className="flex items-center justify-between cursor-pointer group mb-6 active:scale-[0.98] transition-all" 
                                    onClick={() => {
                                        try {
                                            const currentY = Math.max(
                                                scrollPosRef.current || 0,
                                                window.scrollY || 0,
                                                document.documentElement?.scrollTop || 0,
                                                document.body?.scrollTop || 0,
                                                window.pageYOffset || 0
                                            );
                                            const tourIdStr = String(tour?.id || id);
                                            sessionStorage.setItem(`tour_detail_scroll_${tourIdStr}`, String(currentY));
                                            sessionStorage.setItem(`tour_detail_scroll_${id}`, String(currentY));
                                            sessionStorage.setItem('last_listing_scroll', String(currentY));
                                        } catch (_) {}
                                        onGuideClick?.(tour.guideId);
                                    }}
                                >
                                    <div className="flex items-center gap-4">
                                        <div className="relative">
                                            <div className="size-11 rounded-full overflow-hidden bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center">
                                                {isSyncing ? (
                                                    <div className="w-full h-full bg-zinc-200 dark:bg-zinc-850 animate-pulse rounded-full" />
                                                ) : guideAvatarSafe ? (
                                                    <LazyImage 
                                                        src={guideAvatarSafe} 
                                                        className="w-full h-full object-cover" 
                                                        imageProps={{ referrerPolicy: "no-referrer" }} 
                                                        alt="Guide"
                                                    />
                                                ) : (
                                                    <span className="material-symbols-outlined text-xl flex items-center justify-center text-zinc-500">person</span>
                                                )}
                                            </div>
                                        </div>
                                        <div>
                                            {isSyncing ? (
                                                <div className="space-y-1.5">
                                                    <div className="h-4 w-28 bg-zinc-200 dark:bg-zinc-800 animate-pulse rounded" />
                                                    <div className="h-3.5 w-16 bg-zinc-200 dark:bg-zinc-800/80 animate-pulse rounded" />
                                                </div>
                                            ) : (
                                                <>
                                                    <h3 className="text-base font-bold text-zinc-900 dark:text-white tracking-tight">
                                                        {t('tour_hosted_by', { name: (guideNameSafe || t('tour_expert_guide')).split(' ')[0] })}
                                                    </h3>
                                                    <p className="text-sm text-zinc-500">{getHostTenure()}</p>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                    <span className="material-symbols-outlined text-zinc-400 group-hover:text-zinc-600 dark:group-hover:text-zinc-200 transition-colors">chevron_right</span>
                                </div>
                                
                                <button 
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onChatClick?.(tour.guideId);
                                    }}
                                    className="w-full py-3.5 bg-zinc-100 dark:bg-zinc-800/50 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white font-bold rounded-2xl border border-zinc-200 dark:border-white/5 flex items-center justify-center gap-2 active:scale-95 transition-all outline-none"
                                >
                                    {t('tour_message_btn', { name: guideNameSafe ? guideNameSafe.split(' ')[0] : (isSommelierTour ? 'sommelier' : 'guide') })}
                                </button>
                            </div>
                        )}

                        {/* 4. Description */}
                        <section>
                            <h3 className="font-bold text-lg text-zinc-900 dark:text-white mb-3">
                                {t('tour_description_label')}
                            </h3>
                            <div className="relative">
                                {globalGetTourDescription(tour) ? (
                                    <p 
                                        className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-300 line-clamp-[8]"
                                    >
                                        {globalGetTourDescription(tour)}
                                    </p>
                                ) : (
                                    <DescriptionSkeleton />
                                )}
                                {globalGetTourDescription(tour) && (globalGetTourDescription(tour)?.length || 0) > 200 && (
                                    <button 
                                        onClick={() => setIsDescriptionModalOpen(true)}
                                        className="mt-4 w-full py-3.5 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-xl text-[16px] font-semibold text-zinc-900 dark:text-white transition-colors"
                                    >
                                        Show more
                                    </button>
                                )}
                            </div>
                        </section>

                        <div className="h-px bg-zinc-100 dark:bg-zinc-800 w-full"></div>

                        {/* 4.1 Route & Destinations */}
                        {tour.itinerary && typeof tour.itinerary === 'object' && !Array.isArray(tour.itinerary) && !isTbilisiStartEnd && (
                            <section className="space-y-8">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center">
                                        <h3 className="font-bold text-lg text-zinc-900 dark:text-white">{t('tour_route')}</h3>
                                    </div>
                                    {!hideRouteOpenMap && (
                                        <button 
                                            onClick={() => { setMapMode('route'); setIsMapOpen(true); }}
                                            className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-900 dark:text-white bg-zinc-100 dark:bg-zinc-800 px-4 py-2 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-all border border-zinc-200 dark:border-white/5"
                                        >
                                            {t('tour_open_map')}
                                        </button>
                                    )}
                                </div>

                                {/* Vertical Timeline Container */}
                                <div className="relative">
                                    {/* Continuous Vertical Solid Line */}
                                    <div className="absolute left-[19.5px] top-4 bottom-4 w-px bg-zinc-200 dark:bg-white/10 z-0"></div>

                                    <div className="space-y-4 relative z-10">
                                        {/* Start Point */}
                                        <div className="flex gap-8 items-start">
                                            <div className="relative flex-none">
                                                <div className="size-10 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-900 dark:text-white shadow-xl">
                                                    <span className="material-symbols-outlined text-[20px]">location_on</span>
                                                </div>
                                            </div>
                                            <div className="space-y-1 pt-0.5">
                                                <p className="text-[10px] font-black uppercase text-zinc-400 tracking-[0.2em]">{t('tour_itinerary_start')}</p>
                                                <h4 className="text-xl font-bold text-zinc-900 dark:text-white">{translateCity((tour.itinerary as any).start?.city)}</h4>
                                                <p className="text-sm text-zinc-500 dark:text-zinc-400 font-medium leading-relaxed">{t('tour_itinerary_start_desc')}</p>
                                            </div>
                                        </div>

                                        {/* Final Destination */}
                                        <div className="flex gap-8 items-start">
                                            <div className="relative flex-none">
                                                <div className="size-10 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-900 dark:text-white shadow-xl">
                                                    <span className="material-symbols-outlined text-[20px]">location_on</span>
                                                </div>
                                            </div>
                                            <div className="space-y-1 pt-0.5">
                                                <p className="text-[10px] font-black uppercase text-zinc-400 tracking-[0.2em]">{t('tour_itinerary_finish')}</p>
                                                <h4 className="text-xl font-bold text-zinc-900 dark:text-white">{translateCity((tour.itinerary as any).end?.city)}</h4>
                                                <p className="text-sm text-zinc-500 dark:text-zinc-400 font-medium leading-relaxed">{t('tour_itinerary_finish_desc')}</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                
                                {((tour.itinerary as any).stops || []).length > 0 && (
                                    <button 
                                        onClick={() => setIsStopsModalOpen(true)}
                                        className="mt-4 w-full py-3.5 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-xl text-[16px] font-semibold text-zinc-900 dark:text-white transition-colors"
                                    >
                                        {t('tour_see_all_stops', { count: ((tour.itinerary as any).stops || []).length })}
                                    </button>
                                )}

                                <div className="h-px bg-zinc-100 dark:bg-zinc-800 w-full"></div>
                            </section>
                        )}

                        {/* Reviews Section */}
                        <section className="py-8">
                            <div className="flex items-center justify-between mb-8">
                                <div className="flex items-center gap-2">
                                    <h2 className="text-2xl font-black tracking-tight text-zinc-900 dark:text-white">
                                        {(avgRating > 0 || (reviews && reviews.length > 0)) ? `${avgRating} · ${reviews?.length || 0} ${t('tour_reviews')}` : t('tour_reviews')}
                                    </h2>
                                </div>
                            </div>

                            {sortedReviews === undefined && (tour.reviews || 0) > 0 ? (
                                <ReviewsSkeleton />
                            ) : sortedReviews && sortedReviews.length === 1 ? (
                                <div className="w-full flex justify-center">
                                    {(() => {
                                        const rev = sortedReviews[0];
                                        let displayText = rev.content;
                                        let reviewImage: string | undefined = undefined;
                                        if (rev.content && rev.content.trim().startsWith('{')) {
                                            try {
                                                const parsed = JSON.parse(rev.content);
                                                displayText = parsed.text || '';
                                                reviewImage = parsed.image || undefined;
                                            } catch (e) {
                                                // ignore
                                            }
                                        }

                                        return (
                                            <div 
                                                key={rev.id} 
                                                onClick={() => {
                                                    setSelectedReview(rev);
                                                    setIsReviewDetailOpen(true);
                                                }}
                                                className="w-full max-w-xl min-h-[190px] bg-white dark:bg-[#0C0C0E] p-6 rounded-2xl border border-zinc-200 dark:border-white/10 flex flex-col justify-between hover:bg-zinc-50 dark:hover:bg-white/[0.04] transition-all cursor-pointer group"
                                            >
                                                <div className="space-y-4">
                                                    <div className="flex items-center justify-between">
                                                        <div className="flex items-center gap-3">
                                                            <div className="size-10 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden flex items-center justify-center text-zinc-500 font-bold shrink-0 border border-black/5 dark:border-white/5">
                                                                {rev.userAvatar ? (
                                                                    <img src={rev.userAvatar} className="w-full h-full object-cover" alt={rev.userName} />
                                                                ) : (
                                                                    rev.userName.charAt(0).toUpperCase()
                                                                )}
                                                            </div>
                                                            <div>
                                                                <h4 className="font-bold text-zinc-900 dark:text-white text-sm leading-tight">{rev.userName}</h4>
                                                                <div className="flex gap-0.5 mt-0.5">
                                                                    {[1, 2, 3, 4, 5].map((s) => (
                                                                        <Star key={s} className={`size-2.5 ${s <= rev.rating ? 'fill-amber-400 text-amber-400' : 'text-zinc-300 dark:text-zinc-850'}`} />
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        </div>
                                                        {reviewImage && (
                                                            <div className="size-14 rounded-2xl overflow-hidden border border-zinc-200 dark:border-white/10 shrink-0 group-hover:scale-105 transition-transform">
                                                                <img src={reviewImage} className="w-full h-full object-cover" alt="Review media" />
                                                            </div>
                                                        )}
                                                    </div>
                                                    
                                                    <p className="text-zinc-600 dark:text-zinc-300 text-sm leading-relaxed line-clamp-4 font-medium">
                                                        {displayText}
                                                    </p>
                                                </div>
                                                
                                                <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-zinc-400 pt-2">
                                                    <span>{new Date(rev.createdAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}</span>
                                                    <span className="opacity-0 group-hover:opacity-100 transition-opacity text-zinc-900 dark:text-white font-black">{t('tour_read_more') || 'Read More'}</span>
                                                </div>
                                            </div>
                                        );
                                    })()}
                                </div>
                            ) : sortedReviews && sortedReviews.length > 1 ? (
                                <div className="flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory no-scrollbar -mx-6 px-6 items-stretch justify-start md:justify-center">
                                    {sortedReviews.slice(0, 8).map((rev) => {
                                        let displayText = rev.content;
                                        let reviewImage: string | undefined = undefined;
                                        if (rev.content && rev.content.trim().startsWith('{')) {
                                            try {
                                                const parsed = JSON.parse(rev.content);
                                                displayText = parsed.text || '';
                                                reviewImage = parsed.image || undefined;
                                            } catch (e) {
                                                // ignore
                                            }
                                        }

                                        return (
                                            <div 
                                                key={rev.id} 
                                                onClick={() => {
                                                    setSelectedReview(rev);
                                                    setIsReviewDetailOpen(true);
                                                }}
                                                className="w-[85vw] sm:w-[320px] h-[210px] flex-none bg-white dark:bg-[#0C0C0E] p-6 rounded-2xl border border-zinc-200 dark:border-white/10 snap-center flex flex-col justify-between hover:bg-zinc-50 dark:hover:bg-white/[0.04] transition-all cursor-pointer group"
                                            >
                                                <div className="space-y-4">
                                                    <div className="flex items-center justify-between">
                                                        <div className="flex items-center gap-3">
                                                            <div className="size-10 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden flex items-center justify-center text-zinc-500 font-bold shrink-0 border border-black/5 dark:border-white/5">
                                                                {rev.userAvatar ? (
                                                                    <img src={rev.userAvatar} className="w-full h-full object-cover" alt={rev.userName} />
                                                                ) : (
                                                                    rev.userName.charAt(0).toUpperCase()
                                                                )}
                                                            </div>
                                                            <div>
                                                                <h4 className="font-bold text-zinc-900 dark:text-white text-sm leading-tight">{rev.userName}</h4>
                                                                <div className="flex gap-0.5 mt-0.5">
                                                                    {[1, 2, 3, 4, 5].map((s) => (
                                                                        <Star key={s} className={`size-2.5 ${s <= rev.rating ? 'fill-amber-400 text-amber-400' : 'text-zinc-300 dark:text-zinc-850'}`} />
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        </div>
                                                        {reviewImage && (
                                                            <div className="size-14 rounded-2xl overflow-hidden border border-zinc-200 dark:border-white/10 shrink-0 group-hover:scale-105 transition-transform">
                                                                <img src={reviewImage} className="w-full h-full object-cover" alt="Review media" />
                                                            </div>
                                                        )}
                                                    </div>
                                                    
                                                    <p className="text-zinc-600 dark:text-zinc-300 text-sm leading-relaxed line-clamp-4 font-medium">
                                                        {displayText}
                                                    </p>
                                                </div>
                                                
                                                <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-zinc-400">
                                                    <span>{new Date(rev.createdAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}</span>
                                                    <span className="opacity-0 group-hover:opacity-100 transition-opacity text-zinc-900 dark:text-white font-black">{t('tour_read_more') || 'Read More'}</span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="py-12 text-center border border-dashed border-zinc-200 dark:border-white/10 rounded-2xl">
                                    <p className="text-zinc-500 mb-4">{t('tour_no_reviews')}</p>
                                </div>
                            )}

                            {sortedReviews && sortedReviews.length > 0 && (
                                <div className="flex justify-end mt-2">
                                    <button 
                                        type="button"
                                        onClick={() => setIsAllReviewsOpen(true)}
                                        className="text-sm font-semibold text-zinc-900 dark:text-white underline underline-offset-4 hover:opacity-80 transition-opacity cursor-pointer"
                                    >
                                        See all reviews
                                    </button>
                                </div>
                            )}

                            <button
                                onClick={() => setIsReviewModalOpen(true)}
                                className="w-full mt-4 py-3 bg-zinc-100 dark:bg-zinc-800/50 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white font-bold rounded-xl active:scale-95 transition-all border border-zinc-200 dark:border-white/10"
                            >
                                {userReview ? t('tour_edit_review') : t('tour_write_review')}
                            </button>
                        </section>

                        {isSommelierTour && (
                            <>
                                <div className="h-px bg-zinc-100 dark:bg-zinc-800 w-full"></div>
                                <section>
                                    <h3 className="font-bold text-lg text-zinc-900 dark:text-white mb-4">{t('tour_experience_highlights')}</h3>
                                    <div className="flex flex-wrap gap-2">
                                        {tour.highlights && tour.highlights.length > 0 ? (
                                            tour.highlights.map((highlight, index) => (
                                                <span key={index} className="px-3 py-1 bg-zinc-100 dark:bg-zinc-800 rounded-full text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                                    {highlight}
                                                </span>
                                            ))
                                        ) : (
                                            <>
                                                <span className="px-3 py-1 bg-zinc-100 dark:bg-zinc-800 rounded-full text-xs font-medium text-zinc-600 dark:text-zinc-300">{t('tour_highlight_wine_glass')}</span>
                                                <span className="px-3 py-1 bg-zinc-100 dark:bg-zinc-800 rounded-full text-xs font-medium text-zinc-600 dark:text-zinc-300">{t('tour_highlight_grapes')}</span>
                                                <span className="px-3 py-1 bg-zinc-100 dark:bg-zinc-800 rounded-full text-xs font-medium text-zinc-600 dark:text-zinc-300">{t('tour_highlight_corkscrew')}</span>
                                                <span className="px-3 py-1 bg-zinc-100 dark:bg-zinc-800 rounded-full text-xs font-medium text-zinc-600 dark:text-zinc-300">{t('tour_highlight_oak_barrel')}</span>
                                            </>
                                        )}
                                    </div>
                                </section>
                            </>
                        )}

                        <div className="h-px bg-zinc-100 dark:bg-zinc-800 w-full"></div>



                        {/* Wine Selection Section */}
                        {isSommelierTour && (
                            <>
                                {!tour.is_full_detail ? (
                                    <section>
                                        <h2 className="text-xl font-black tracking-tight mb-6 text-zinc-900 dark:text-white">{t('tour_wine_tasting_flight')}</h2>
                                        <DescriptionSkeleton />
                                    </section>
                                ) : wineSelection.length === 0 ? (
                                    <section>
                                        <h2 className="text-xl font-black tracking-tight mb-6 text-zinc-900 dark:text-white">{t('tour_wine_tasting_flight')}</h2>
                                        <p className="text-zinc-500 text-sm">No wines listed for this tasting flight yet.</p>
                                    </section>
                                ) : (
                                    <WineSelection wines={wineSelection as any} />
                                )}
                                <div className="h-px bg-zinc-100 dark:bg-zinc-800 w-full"></div>
                            </>
                        )}

                        {/* Food Pairing Section */}
                        {foodPairings.length > 0 && (
                            <>
                                <section>
                                    <h3 className="font-bold text-lg text-zinc-900 dark:text-white mb-4">{t('tour_food_pairing')}</h3>
                                    <div className="flex flex-wrap gap-2">
                                        {foodPairings.map((pairing, i) => (
                                            <div key={i} className="px-4 py-2 bg-zinc-50 dark:bg-white/5 border border-zinc-200 dark:border-white/10 rounded-full text-sm font-medium text-zinc-700 dark:text-zinc-300">
                                                {pairing}
                                            </div>
                                        ))}
                                    </div>
                                </section>
                                <div className="h-px bg-zinc-100 dark:bg-zinc-800 w-full"></div>
                            </>
                        )}

                        {/* Atmosphere Section */}
                        {((tour.atmosphere_tags && tour.atmosphere_tags.length > 0) || tour.atmosphere_description) && (
                            <>
                                <section>
                                    <h2 className="text-xl font-black tracking-tight mb-4">{t('tour_atmosphere')}</h2>
                                    {tour.atmosphere_tags && tour.atmosphere_tags.length > 0 && (
                                        <div className="flex flex-wrap gap-2 mb-4">
                                            {tour.atmosphere_tags.map((tag: string, i: number) => (
                                                <div key={i} className="px-3 py-1 bg-zinc-800 rounded-full text-[10px] font-bold text-white">
                                                    {tag}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                    {tour.atmosphere_description && (
                                        <p className="text-zinc-300 leading-relaxed text-lg break-words">
                                            {tour.atmosphere_description}
                                        </p>
                                    )}
                                </section>
                                <div className="h-px bg-zinc-100 dark:bg-zinc-800 w-full"></div>
                            </>
                        )}
                        {/* Temporarily disabled Gezi Concierge */}
                        {/* <ExperienceAIAssistant tour={tour} onAssistantToggle={setIsAssistantOpen} /> */}

                        {isSommelierTour && onDiscoverPairing && (
                            <PerfectMatch
                                type="sommelier"
                                onAction={onDiscoverPairing}
                                recommendation={recommendation}
                            />
                        )}



                        <BeforeYouBook tour={tour} onOpenChange={setIsPolicyModalOpen} />

                        <div className="h-px bg-zinc-100 dark:bg-zinc-800 w-full"></div>

                        {/* Upcoming Dates */}
                        {tour.schedule && tour.schedule.length > 0 && (
                            <>
                                <section>
                                    <h3 className="font-bold text-lg text-zinc-900 dark:text-white mb-3">{t('tour_upcoming_dates')}</h3>
                                    <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
                                        {tour.schedule.map((slot, idx) => (
                                            <div key={idx} className="min-w-[100px] p-3 rounded-2xl bg-zinc-50 dark:bg-white/5 border border-zinc-200 dark:border-white/10 flex flex-col items-center justify-center text-center shadow-sm">
                                                <p className="text-[10px] font-black uppercase tracking-widest text-zinc-500 mb-1">
                                                    {new Date(slot.date).toLocaleDateString(language === 'ka' ? 'ka-GE' : language === 'ru' ? 'ru-RU' : 'en-US', { month: 'short' })}
                                                </p>
                                                <p className="text-xl font-black text-zinc-900 dark:text-white">
                                                    {new Date(slot.date).getDate()}
                                                </p>
                                                <p className="text-[10px] font-bold text-primary mt-1">
                                                    {slot.startTime}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                </section>
                                <div className="h-px bg-zinc-100 dark:bg-zinc-800 w-full"></div>
                            </>
                        )}

                        {/* 6. Map Section */}
                        {tour.lat && tour.lng && (
                            <section>
                                <h3 className="font-bold text-lg text-zinc-900 dark:text-white mb-3">
                                    {(tour.guideRole === 'SOMMELIER' || tour.guide_role === 'SOMMELIER' || (tour.listingCategory || '').toLowerCase().includes('sommelier')) 
                                      ? (language === 'ka' ? 'ტეისტინგის ლოკაცია' : language === 'ru' ? 'Место проведения дегустации' : 'The Tasting Venue')
                                      : t('tour_meeting_point')}
                                </h3>
                                <div
                                    onClick={() => { setMapMode('meeting'); setIsMapOpen(true); }}
                                    className="block h-[450px] w-full rounded-2xl overflow-hidden relative z-0 border border-zinc-200 dark:border-white/10 group cursor-pointer"
                                >
                                    <div className="absolute inset-0 z-10 cursor-pointer bg-transparent" />
                                    <MapContainer
                                        center={[tour.lat, tour.lng]}
                                        zoom={14}
                                        style={{ height: '100%', width: '100%' }}
                                        dragging={false}
                                        scrollWheelZoom={false}
                                        zoomControl={false}
                                        doubleClickZoom={false}
                                        attributionControl={false}
                                    >
                                        <TileLayer
                                            url="https://mt0.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}"
                                        />
                                        <MapController position={{ lat: tour.lat, lng: tour.lng }} />
                                    </MapContainer>
                                    <button
                                        className="absolute top-3 right-3 z-[400] size-8 rounded-full bg-white shadow-md flex items-center justify-center text-zinc-900"
                                    >
                                        <span className="material-symbols-outlined text-lg">open_in_full</span>
                                    </button>
                                </div>
                                <p className="text-xs font-bold text-zinc-900 dark:text-white mt-3">{tour.meetingPoint || tour.location}</p>
                                <p className="text-xs text-zinc-500 mt-0.5">{t('tour_exact_location')}</p>
                            </section>
                        )}

                    </main>
                </div>

                {/* FIXED BOTTOM BAR */}
                {!isPolicyModalOpen && !isDescriptionModalOpen && !isStopsModalOpen && !isAssistantOpen && lightboxIndex === null && (
                    <div className="fixed bottom-0 left-0 right-0 bg-white/80 dark:bg-[#0C0C0E]/80 backdrop-blur-xl border-t border-zinc-200 dark:border-white/10 p-4 flex items-center justify-between z-50">
                        <div>
                            <DynamicPriceDisplay 
                                priceGEL={tour.price} 
                                layout="detail-bottom" 
                                suffix={globalGetPriceSuffix(tour)} 
                            />
                        </div>

                        {/* Logic: Show Host Management if Owner and in Exploring mode, Edit if Owner and in Hosting mode, else Book for Tourist */}
                        {isOwner && appMode === 'hosting' ? (
                            <motion.button 
                                whileTap={{ scale: 0.95 }}
                                onClick={() => onEditTour?.(tour.id)} 
                                className="bg-white text-zinc-900 border border-zinc-200 dark:border-white/10 px-8 py-3 rounded-full font-bold hover:bg-zinc-50 dark:hover:bg-zinc-200 transition-all shadow-sm"
                            >
                                {t('tour_edit_btn')}
                            </motion.button>
                        ) : (
                            <div className="flex items-center gap-3">
                                <Button
                                    loading={isProcessing}
                                    onClick={isBooked ? handleCancelClick : handleBooking}
                                    disabled={tour.status === 'paused' && !isOwner}
                                    className={`px-8 py-3 rounded-full font-bold shadow-md min-w-[140px] flex items-center justify-center gap-2 transition-all duration-200 ${isBooked
                                        ? 'bg-red-500 hover:bg-red-600 text-white'
                                        : (tour.status === 'paused' && !isOwner) 
                                            ? 'bg-zinc-400 text-zinc-100 dark:bg-zinc-800 dark:text-zinc-500 cursor-not-allowed' 
                                            : 'bg-white text-zinc-900 border border-zinc-200 dark:border-white/10 hover:bg-zinc-50 dark:hover:bg-zinc-200 shadow-sm'
                                        }`}
                                >
                                    {isBooked ? (
                                        <span className="flex items-center gap-2">
                                            <span>{t('tour_cancel_btn')}</span>
                                            <span className="material-symbols-outlined text-sm">close</span>
                                        </span>
                                    ) : (tour.status === 'paused' && !isOwner) ? t('tour_paused_label') || t('tour_unavailable') : t('tour_book')}
                                </Button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* STOPS MODAL */}
            <AnimatePresence>
                {isStopsModalOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 20 }}
                        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                        className="fixed inset-0 z-[6001] bg-white dark:bg-zinc-950 flex flex-col shadow-2xl overflow-hidden"
                    >
                        <div className="shrink-0 px-6 py-4 flex items-center justify-end border-b border-zinc-100 dark:border-white/5 pt-12 bg-white dark:bg-zinc-950 z-20">
                            <button 
                                onClick={() => setIsStopsModalOpen(false)} 
                                className="p-2 -mr-2 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-900 dark:text-white transition-colors"
                            >
                                <X className="size-6" />
                            </button>
                        </div>
                        <div className="flex-1 p-8 pt-6 overflow-y-auto relative custom-scrollbar">
                            <div className="max-w-3xl mx-auto">
                                <h3 className="text-3xl font-bold text-zinc-900 dark:text-white mb-8 tracking-tight">{t('tour_itinerary_all_stops')}</h3>
                                
                                <div className="relative pb-10">
                                        {/* Continuous Vertical Solid Line */}
                                        <div className="absolute left-[19.5px] top-4 bottom-10 w-px bg-zinc-200 dark:bg-white/10 z-0"></div>

                                        <div className="space-y-10 relative z-10">
                                            {/* Start Point */}
                                            <div className="flex gap-8 items-start">
                                                <div className="relative flex-none">
                                                    <div className="size-10 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-900 dark:text-white shadow-xl">
                                                        <span className="material-symbols-outlined text-[20px]">location_on</span>
                                                    </div>
                                                </div>
                                                <div className="space-y-1 pt-0.5">
                                                    <p className="text-[10px] font-black uppercase text-zinc-400 tracking-[0.2em]">{t('tour_itinerary_start')}</p>
                                                    <h4 className="text-xl font-bold text-zinc-900 dark:text-white">{translateCity((tour.itinerary as any).start?.city)}</h4>
                                                    <p className="text-sm text-zinc-500 dark:text-zinc-400 font-medium leading-relaxed">{t('tour_itinerary_start_desc')}</p>
                                                </div>
                                            </div>

                                            {/* Intermediate Stops */}
                                            {((tour.itinerary as any).stops || []).map((stop: any, i: number) => (
                                                <div key={i} className="flex gap-8 items-start">
                                                    <div className="w-10 flex justify-center flex-none">
                                                        <div className="size-2 rounded-full bg-zinc-400 dark:bg-white shadow-[0_0_10px_rgba(255,255,255,0.4)] mt-4"></div>
                                                    </div>
                                                    <div className="space-y-1 pt-0.5">
                                                        <p className="text-[10px] font-black uppercase text-zinc-400 tracking-[0.2em]">{t('tour_itinerary_stop')} {i + 1}</p>
                                                        <h4 className="text-xl font-bold text-zinc-900 dark:text-white">{translateCity(stop.city)}</h4>
                                                        <p className="text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed font-medium">
                                                            {stop.description || t('tour_itinerary_stop_default_desc')}
                                                        </p>
                                                    </div>
                                                </div>
                                            ))}

                                            {/* Final Destination */}
                                            <div className="flex gap-8 items-start">
                                                <div className="relative flex-none">
                                                    <div className="size-10 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-900 dark:text-white shadow-xl">
                                                        <span className="material-symbols-outlined text-[20px]">location_on</span>
                                                    </div>
                                                </div>
                                                <div className="space-y-1 pt-0.5">
                                                    <p className="text-[10px] font-black uppercase text-zinc-400 tracking-[0.2em]">{t('tour_itinerary_finish')}</p>
                                                    <h4 className="text-xl font-bold text-zinc-900 dark:text-white">{translateCity((tour.itinerary as any).end?.city)}</h4>
                                                    <p className="text-sm text-zinc-500 dark:text-zinc-400 font-medium leading-relaxed">{t('tour_itinerary_finish_desc')}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                )}
            </AnimatePresence>

            {/* DESCRIPTION MODAL */}
            <AnimatePresence>
                {isDescriptionModalOpen && (
                    <>
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setIsDescriptionModalOpen(false)}
                            className="fixed inset-0 z-[6000] bg-black/60 backdrop-blur-sm"
                        />
                        <motion.div
                            initial={{ y: '100%' }}
                            animate={{ y: 0 }}
                            exit={{ y: '100%' }}
                            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
                            className="fixed inset-0 z-[6001] bg-white dark:bg-zinc-950 flex flex-col shadow-2xl overflow-hidden"
                        >
                            <div className="sticky top-0 bg-white dark:bg-zinc-950 px-6 py-4 flex items-center justify-end border-b border-zinc-100 dark:border-white/5 pt-12">
                                <button 
                                    onClick={() => setIsDescriptionModalOpen(false)} 
                                    className="p-2 -mr-2 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-900 dark:text-white transition-colors"
                                >
                                    <X className="size-6" />
                                </button>
                            </div>
                            <div className="flex-1 overflow-y-auto p-8 pt-6">
                                <div className="max-w-3xl mx-auto">
                                    <h3 className="font-semibold text-[26px] text-zinc-900 dark:text-white mb-6 tracking-tight">{t('tour_description_label')}</h3>
                                    {tour.description ? (
                                        <p className="text-[18px] leading-relaxed text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap">
                                            {tour.description}
                                        </p>
                                    ) : (
                                        <DescriptionSkeleton />
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {toastMessage && (
                    <motion.div
                        initial={{ opacity: 0, y: 50, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 20, scale: 0.9 }}
                        transition={{ duration: 0.25, ease: 'easeOut' }}
                        className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[7000] bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 px-5 py-3 rounded-full text-xs font-semibold tracking-wide shadow-2xl flex items-center gap-2 border border-white/10 dark:border-zinc-200/50"
                    >
                        <span className="material-symbols-outlined text-[16px] text-green-500 font-bold">check_circle</span>
                        <span>{toastMessage}</span>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
});

export default TourDetail;
