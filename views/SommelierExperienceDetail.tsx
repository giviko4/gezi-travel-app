import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowLeft, Wine, Clock, Lock, Utensils, Info, Coffee, MapPin, X, ChevronRight, Star, Globe, Wallet, Key, Lightbulb, Maximize2 } from 'lucide-react';
import { Tour, Review, Booking } from '../types';
import BeforeYouBook from '../components/BeforeYouBook';
import { supabase } from '../supabase';
import ReviewModal from '../components/ReviewModal';
import AllReviewsModal from '../components/AllReviewsModal';
import ReviewDetailModal from '../components/ReviewDetailModal';
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet';
import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useLanguage } from '../contexts/LanguageContext';
import { useExchangeRate } from '../src/hooks/useExchangeRate';
import { DynamicPriceDisplay } from '../components/DynamicPriceDisplay';
import { Lightbox } from '../components/Lightbox';
import { DescriptionSkeleton } from '../components/DescriptionSkeleton';
import { ReviewsSkeleton } from '../components/ReviewsSkeleton';
// import { ExperienceAIAssistant } from '../components/ExperienceAIAssistant';

// Custom Map Marker Icon (Matches TourDetail)
const reviewsCache: Record<string, { data: Review[], timestamp: number }> = {};
const inFlightReviews: Record<string, Promise<Review[]> | undefined> = {};
const SURGICAL_REVIEW_THROTTLE_MS = 5 * 60 * 1000; // 5 minutes cache to guarantee egress protection

const mapPinIcon = new L.DivIcon({
    className: 'bg-transparent',
    html: `<div class="relative flex flex-col items-center group">
            <div class="size-10 rounded-full bg-white border-4 border-primary shadow-xl flex items-center justify-center transition-transform duration-300 group-hover:scale-110">
                <span class="material-symbols-outlined text-primary text-[22px] font-black" style="font-variation-settings: 'FILL' 1;">location_on</span>
            </div>
            <div class="absolute -bottom-1 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[6px] border-t-primary"></div>
           </div>`,
    iconSize: [40, 46],
    iconAnchor: [20, 46]
});

// Component to handle map interaction and sizing
const MapController = ({ position }: { position: { lat: number, lng: number } }) => {
    const map = useMap();

    useEffect(() => {
        const timer = setTimeout(() => {
            map.invalidateSize();
        }, 200);
        return () => clearTimeout(timer);
    }, [map]);

    useEffect(() => {
        if (!map || !position) return;
        map.setView([position.lat, position.lng], 15);
    }, [position, map]);

    return (
        <>
            <Marker position={[position.lat, position.lng]} icon={mapPinIcon} />
        </>
    );
};

interface Wine {
  name: string;
  region: string;
  year: string;
  method: string;
  notes: string;
  body: number; // 1-5
}

interface SommelierExperience {
  id: string;
  title: string;
  heroImage: string;
  narrative: string;
  price: number;
  duration: string;
  wines: Wine[];
  gastronomy: {
    name: string;
    wine: string;
    logic: string;
    tips: string;
    tags: string[];
  }[];
  atmosphere: string;
}

interface SommelierExperienceDetailProps {
  id: string;
  tours: Tour[];
  reviews?: any[];
  onUpdateTour?: (id: string, updates: Partial<any>) => void;
  onUpdatePartner?: (id: string, updates: Partial<any>) => void;
  onBack: () => void;
  onBook: (id: string) => void;
  onCancelBooking: (bookingId: string) => void;
  currentUserId: string;
  onChatClick?: (id: string) => void;
  onGuideClick?: (id: string) => void;
  favorites: any[];
  userBookings: Booking[];
  onToggleFavorite: (itemId: string, type: 'tour' | 'spot') => void;
  onSyncTour?: (id: string, force?: boolean) => Promise<void>;
  onReviewSuccess?: () => void;
}

const STABLE_EMPTY_ARRAY: any[] = [];

const SommelierExperienceDetail: React.FC<SommelierExperienceDetailProps> = React.memo(({ 
  id, 
  tours, 
  reviews: allReviews = STABLE_EMPTY_ARRAY,
  onUpdateTour,
  onUpdatePartner,
  onBack, 
  onBook, 
  onCancelBooking,
  currentUserId, 
  onChatClick, 
  onGuideClick,
  favorites, 
  userBookings,
  onToggleFavorite,
  onSyncTour,
  onReviewSuccess
}) => {
  const { t, language } = useLanguage();
  const { convertPrice, currencySymbol } = useExchangeRate();
  const tour = tours.find(t => String(t.id) === String(id));
  const [isPolicyModalOpen, setIsPolicyModalOpen] = useState(false);
  const [isMapExpanded, setIsMapExpanded] = useState(false);
  const [isPrivateAccessModalOpen, setIsPrivateAccessModalOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<'wine-flight' | 'itinerary' | 'cellar' | 'gastronomy' | null>(null);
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
        sessionStorage.getItem(`sommelier_detail_scroll_${tourIdStr}`) ||
        sessionStorage.getItem(`sommelier_detail_scroll_${id}`) ||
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
              sessionStorage.removeItem(`sommelier_detail_scroll_${tourIdStr}`);
              sessionStorage.removeItem(`sommelier_detail_scroll_${id}`);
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

  // Review State
  const [reviews, setReviews] = useState<Review[] | undefined>(undefined);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [isAllReviewsOpen, setIsAllReviewsOpen] = useState(false);
  const [targetReviewId, setTargetReviewId] = useState<string | null>(null);
  const [reviewZoomImage, setReviewZoomImage] = useState<string | null>(null);
  const [selectedReview, setSelectedReview] = useState<Review | null>(null);
  const [isReviewDetailOpen, setIsReviewDetailOpen] = useState(false);
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [avgRating, setAvgRating] = useState(0);
  const [userReview, setUserReview] = useState<Review | null>(null);
  const [isFetchingAvailability, setIsFetchingAvailability] = useState(false);
  const [showHeader, setShowHeader] = useState(false);
  const [lastScrollY, setLastScrollY] = useState(0);
  const hasFetchedRef = useRef(false);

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

  const [isSyncing, setIsSyncing] = useState(!tour?.is_full_detail);

  // Surgical Fetch for Availability & Price/Pax Sync
  useEffect(() => {
    if (!id || !onSyncTour || hasFetchedRef.current) return;
    
    hasFetchedRef.current = true;
    setIsSyncing(true);
    
    // Sync critical data (Surgical Fetch)
    onSyncTour(id).finally(() => {
      setIsSyncing(false);
    });
  }, [id, onSyncTour]);

  useEffect(() => {
    if (tour?.is_full_detail) {
      setIsSyncing(false);
    }
  }, [tour?.is_full_detail]);

  // Lightbox State
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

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
          setToastMessage('Link copied to clipboard!');
        })
        .catch(err => {
          console.warn('Could not copy text: ', err);
        });
    }
  }, [tour]);
  const isFav = favorites.some((f: any) => f.item_id === tour?.id && f.item_type === 'tour');
  const userBooking = userBookings.find(b => (String(b.tourId) === String(tour?.id) || String((b as any).tour_id) === String(tour?.id)) && ['CONFIRMED', 'PAID', 'PENDING'].includes(b.status));
  const isBooked = !!userBooking;
  
  if (!tour) {
    return (
      <div className="min-h-screen bg-white dark:bg-[#0C0C0E] text-zinc-900 dark:text-white flex items-center justify-center">
        <p>Experience not found.</p>
        <button onClick={onBack} className="ml-4 text-zinc-900 dark:text-white underline">Go Back</button>
      </div>
    );
  }

  // Map Tour to SommelierExperience format
  const experience = {
    id: tour.id,
    title: tour.title,
    heroImage: tour.image,
    narrative: tour.description || 'Journey through the ancient traditions of Georgian winemaking in the heart of Kakheti. This private experience invites you to explore the unique Qvevri method, tasting rare vintages directly from the cellar, guided by a master sommelier who has dedicated their life to preserving these ancestral techniques.',
    price: tour.price,
    duration: tour.duration || '3 Hours',
    wines: ((tour.tasting_flight && tour.tasting_flight.length > 0) 
      ? tour.tasting_flight 
      : (tour.wineSelection && tour.wineSelection.length > 0) 
        ? tour.wineSelection 
        : []).filter((w: any) => w && typeof w === 'object' && w.name && typeof w.name === 'string' && w.name.trim() !== ''),
    gastronomy: (tour.gastronomy && tour.gastronomy.length > 0) 
      ? tour.gastronomy 
      : (tour.foodPairings && tour.foodPairings.length > 0) 
        ? tour.foodPairings.filter((item: string) => item !== 'No Food').map((item: string, idx: number) => {
            const defaultWines = ['Saperavi Reserve', 'Rkatsiteli Amber', 'Kisi'];
            const pairings: Record<string, any> = {
              'Chocolate': {
                wine: 'Saperavi Reserve',
                logic: 'The intense dark fruit and tannins of Saperavi complement the bitterness of dark chocolate, creating a luxurious mouthfeel.',
                tips: 'Take a small bite of chocolate, let it melt slightly, then take a sip of wine.',
                tags: ['Rich', 'Sweet', 'Intense']
              },
              'Cheese Board': {
                wine: 'Rkatsiteli Amber',
                logic: 'The tannins in Amber wine cut through the fat of aged cheeses, while the dried fruit notes enhance the nutty flavors.',
                tips: 'Try the Rkatsiteli with a piece of aged Gouda or traditional Georgian Guda cheese.',
                tags: ['Salty', 'Creamy', 'Nutty']
              },
              'Local Snacks': {
                wine: 'Kisi',
                logic: 'The crisp acidity of Kisi balances the saltiness of local nuts and dried fruits.',
                tips: 'Enjoy between wine tastings to cleanse the palate.',
                tags: ['Crunchy', 'Salty', 'Fresh']
              },
              'Dried Fruits & Nuts': {
                wine: 'Rkatsiteli Amber',
                logic: 'Amber wine\'s honeyed notes perfectly match the natural sweetness of dried apricots and walnuts.',
                tips: 'Focus on the textural contrast between the soft fruit and the wine\'s tannins.',
                tags: ['Sweet', 'Earthy']
              }
            };
            
            const details = pairings[item] || {
              wine: defaultWines[idx % defaultWines.length],
              logic: 'A balanced pairing that highlights the unique characteristics of both the food and the wine.',
              tips: 'Sip slowly and notice how the flavors evolve on your palate.',
              tags: ['Balanced', 'Local']
            };

            return {
              name: item,
              ...details
            };
          })
        : [],
    atmosphere: tour.atmosphere_description || 'Authentic, Quiet, Historic cellar setting with traditional Georgian hospitality.',
    atmosphereTags: tour.atmosphere_tags || [],
    cellarInfo: {
      title: 'The Ancestral Qvevri Cellar',
      description: 'Our cellar dates back to the early 19th century, featuring original stone walls and Qvevris (clay vessels) buried deep within the earth. This natural insulation maintains a constant temperature year-round, essential for the unique Georgian winemaking process. The space has been preserved for generations, serving as both a functional winery and a living museum of our family\'s heritage.',
      images: [
        'https://images.unsplash.com/photo-1560439514-4e9645039924?auto=format&fit=crop&q=80&w=800',
        'https://images.unsplash.com/photo-1516594915697-87eb3b1c14ea?auto=format&fit=crop&q=80&w=800',
        'https://images.unsplash.com/photo-1553361371-9b22f78e8b1d?auto=format&fit=crop&q=80&w=800'
      ]
    },
    plannedDay: (tour.itinerary && Array.isArray(tour.itinerary) && tour.itinerary.length > 0) 
      ? tour.itinerary.map(step => {
          const parts = step.time.split(' - ');
          return {
            time: parts[0] || '',
            duration: parts[1] || '',
            title: step.title,
            description: step.description,
            imageUrl: step.image
          };
        })
      : [
          { time: '10:00', duration: '45 mins', title: 'Arrival & Welcome', description: 'Meet your sommelier and enjoy a welcome glass of sparkling wine.', imageUrl: 'https://images.unsplash.com/photo-1506377247377-2a5b3b417ebb?auto=format&fit=crop&q=80&w=200&h=200' },
          { time: '11:00', duration: '1.5 hrs', title: 'Cellar Tour', description: 'Explore the historic Qvevri cellar and learn about ancient winemaking techniques.', imageUrl: 'https://images.unsplash.com/photo-1553361371-9b22f78e8b1d?auto=format&fit=crop&q=80&w=200&h=200' },
          { time: '12:30', duration: '2 hrs', title: 'Tasting Flight', description: 'A guided tasting of premium wines paired with local gastronomy.', imageUrl: 'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?auto=format&fit=crop&q=80&w=200&h=200' }
        ]
  };

  const allImages = useMemo(() => [
    tour.image,
    ...(tour.gallery || [])
  ].filter((img, index, self) => img && self.indexOf(img) === index) as string[], [tour.image, tour.gallery]);
  const [selectedStopIndex, setSelectedStopIndex] = useState<number | null>(null);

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

    // If allReviews is already provided, use it directly (0 egress)
    if (allReviews && allReviews.length > 0) {
      setReviews([]);
      reviewsCache[String(tour.id)] = { data: [], timestamp: Date.now() };
      setUserReview(null);
      setAvgRating(parseFloat(Number(tour.rating || 0).toFixed(1)));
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
        setAvgRating(parseFloat(Number(tour.rating || 0).toFixed(1)));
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
        setAvgRating(parseFloat(Number(tour.rating || 0).toFixed(1)));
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
          console.error('[SommelierExperienceDetail] Failed to surgically fetch reviews:', err);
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
      // Notify App.tsx to sync reviews cache in background (surgical subset)
      if (onReviewSuccess) onReviewSuccess();
    }
  };

  useEffect(() => {
    if (lightboxIndex !== null || isAllReviewsOpen || isPrivateAccessModalOpen || selectedStopIndex !== null || activeModal !== null || isMapExpanded) {
      document.body.style.overflow = 'hidden';
      document.body.style.touchAction = 'none';
    } else {
      document.body.style.overflow = '';
      document.body.style.touchAction = '';
    }
    return () => {
      document.body.style.overflow = '';
      document.body.style.touchAction = '';
    };
  }, [lightboxIndex, isAllReviewsOpen, isPrivateAccessModalOpen, selectedStopIndex, activeModal, isMapExpanded]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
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

  const translateDuration = (dur: string) => {
    if (!dur) return "";
    const cleanDur = dur.replace(/\.0+(\s|$)/g, '$1');
    const match = cleanDur.match(/^(\d+(?:\.\d+)?)/);
    if (match) {
      const num = parseFloat(match[1]);
      if (language === 'ka') {
        return `${num} საათი`;
      } else if (language === 'ru') {
        return `${num} ч.`;
      } else {
        return `${num} ${num === 1 ? 'hour' : 'hours'}`;
      }
    }
    return cleanDur;
  };
  const scrollRef = useRef<HTMLDivElement>(null);

  const isAnyModalOpen = isPrivateAccessModalOpen || activeModal !== null || isReviewModalOpen || isAllReviewsOpen || lightboxIndex !== null || selectedStopIndex !== null || isMapExpanded || !!reviewZoomImage || isReviewDetailOpen || isAssistantOpen;
  const isHeaderHidden = isPrivateAccessModalOpen || activeModal !== null || isReviewModalOpen || isAllReviewsOpen || lightboxIndex !== null || selectedStopIndex !== null || isMapExpanded || !!reviewZoomImage || isReviewDetailOpen || isAssistantOpen;

  return (
    <div className="min-h-screen bg-white dark:bg-[#0C0C0E] text-zinc-900 dark:text-white font-sans pb-32 overflow-x-hidden">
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
            <button onClick={onBack} className="flex items-center justify-center active:scale-90 transition-all">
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

      <div className="animate-view-open">
          {/* HERO IMAGE SECTION */}
        <div className="relative h-[45vh] w-full overflow-hidden rounded-b-2xl">
          <div 
            ref={scrollRef}
            onScroll={handleScroll}
            className="flex h-full w-full overflow-x-auto snap-x snap-mandatory no-scrollbar cursor-pointer"
          >
            {allImages.map((img, idx) => (
              <div 
                key={idx} 
                className="h-full w-full flex-none snap-center relative overflow-hidden"
                onClick={() => setLightboxIndex(idx)}
              >
                <img 
                  src={img || experience.heroImage} 
                  className="w-full h-full object-cover"
                  alt={experience.title}
                  referrerPolicy="no-referrer"
                />
              </div>
            ))}
          </div>

          <Lightbox 
            images={allImages} 
            index={lightboxIndex} 
            onClose={() => setLightboxIndex(null)} 
          />

        {/* Floating Header */}
        <div className={`absolute top-6 left-0 right-0 px-6 z-10 flex justify-between items-center transition-all duration-300 ${isHeaderHidden ? 'opacity-0 pointer-events-none -translate-y-4' : 'opacity-100 translate-y-0'}`}>
          <button onClick={onBack} className="size-10 rounded-full bg-white/90 dark:bg-black/40 backdrop-blur-md flex items-center justify-center text-zinc-900 dark:text-white active:scale-90 transition-all hover:bg-white dark:hover:bg-black/60 shadow-lg border border-zinc-200 dark:border-white/10">
            <span className="material-symbols-outlined text-lg">arrow_back</span>
          </button>
          <div className="flex gap-3">
            <button onClick={handleShare} className="size-10 rounded-full bg-white/90 dark:bg-black/40 backdrop-blur-md flex items-center justify-center text-zinc-900 dark:text-white active:scale-90 transition-all hover:bg-white dark:hover:bg-black/60 shadow-lg border border-zinc-200 dark:border-white/10">
              <span className="material-symbols-outlined text-lg">share</span>
            </button>
            <button 
              onClick={() => onToggleFavorite(tour.id, 'tour')}
              className="size-10 rounded-full bg-white/90 dark:bg-black/40 backdrop-blur-md flex items-center justify-center text-zinc-900 dark:text-white active:scale-90 transition-all hover:bg-white dark:hover:bg-black/60 shadow-lg border border-zinc-200 dark:border-white/10"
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

      <main className="px-6 py-6 space-y-6">
        {/* Title & Header Section */}
        <section className="text-center flex flex-col items-center">
          <h1 className="text-3xl font-black leading-tight mb-2 text-zinc-900 dark:text-white">{tour.title}</h1>
          
          <div className="flex flex-wrap items-center justify-center gap-y-1 gap-x-2 text-sm text-zinc-500 dark:text-zinc-400">
            <span className="font-medium text-zinc-900 dark:text-white">{tour.listingCategory || tour.category || 'Wine Tasting'}</span>
            <span>&middot;</span>
            <span>{translateDuration(tour.duration)}</span>
          </div>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            {t('gastro_max_people', { count: tour.maxParticipants || 6 })}
          </p>

          {/* Private Access Badge */}
          {(tour.isPrivateAccess || (tour as any).is_private_access) && (
            <button 
              onClick={() => setIsPrivateAccessModalOpen(true)}
              className="flex items-center gap-2 px-3 py-1.5 bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 border border-zinc-200 dark:border-white/10 rounded-full transition-all active:scale-95 mt-4 group"
            >
              <Key className="size-3.5 text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors" />
              <span className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white uppercase tracking-wider transition-colors">Private Access Included</span>
            </button>
          )}
        </section>

        {/* Reviews Snapshot - REMOVED AS PER USER REQUEST */}

        {/* Host Info */}
        <div className="border-y border-zinc-200 dark:border-white/10 py-6 mt-6">
            <div 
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
                  sessionStorage.setItem(`sommelier_detail_scroll_${tourIdStr}`, String(currentY));
                  sessionStorage.setItem(`sommelier_detail_scroll_${id}`, String(currentY));
                  sessionStorage.setItem('last_listing_scroll', String(currentY));
                } catch (_) {}
                onGuideClick?.(tour.guideId);
              }} 
              className="flex items-center justify-between cursor-pointer group mb-6 active:scale-[0.98] transition-all"
            >
                <div className="flex items-center gap-4">
                    <div className="relative">
                        <div className="size-11 rounded-full overflow-hidden bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
                            {isSyncing ? (
                                <div className="w-full h-full bg-zinc-200 dark:bg-zinc-850 animate-pulse rounded-full" />
                            ) : tour.guideAvatar ? (
                                <img 
                                    src={tour.guideAvatar} 
                                    className="w-full h-full object-cover" 
                                    referrerPolicy="no-referrer"
                                    alt={tour.guideName}
                                />
                            ) : (
                                <span className="material-symbols-outlined text-xl flex items-center justify-center text-zinc-400 dark:text-zinc-500">person</span>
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
                                    Hosted by {tour.guideName || 'sommelier'}
                                </h3>
                                <p className="text-sm text-zinc-500">New Host</p>
                            </>
                        )}
                    </div>
                </div>
                <span className="material-symbols-outlined text-zinc-400 dark:text-zinc-600 group-hover:text-zinc-600 dark:group-hover:text-zinc-400 transition-colors">chevron_right</span>
            </div>
            
            <button 
                onClick={(e) => {
                    e.stopPropagation();
                    onChatClick && onChatClick(tour.guideId);
                }}
                className="w-full py-3.5 bg-zinc-100 dark:bg-zinc-800/50 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white font-bold rounded-2xl border border-zinc-200 dark:border-white/5 flex items-center justify-center gap-2 active:scale-95 transition-all outline-none"
            >
                {t('tour_message_btn', { name: tour.guideName ? tour.guideName.split(' ')[0] : 'sommelier' })}
            </button>
        </div>

        {/* Narrative */}
        <section>
          <h2 className="text-xl font-black tracking-tight mb-4 text-zinc-900 dark:text-white">{t('tour_sommelier_narrative')}</h2>
          {experience.narrative ? (
            <p className="text-zinc-600 dark:text-zinc-300 leading-relaxed text-lg break-words">
              {experience.narrative}
            </p>
          ) : (
            <DescriptionSkeleton />
          )}
        </section>

        <div className="h-px bg-zinc-200 dark:bg-white/10 w-full"></div>

        {/* Reviews Section */}
        <section className="py-8">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-black tracking-tight text-zinc-900 dark:text-white">
                {(avgRating > 0 || (sortedReviews && sortedReviews.length > 0)) ? `${avgRating} · ${sortedReviews?.length || 0} ${t('tour_reviews')}` : t('tour_reviews')}
              </h2>
            </div>
          </div>

          {sortedReviews === undefined && (tour.reviews || 0) > 0 ? (
            <ReviewsSkeleton />
          ) : sortedReviews && sortedReviews.length === 1 ? (
            <div className="w-full flex justify-center pb-4">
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
                                <div className="w-full h-full flex items-center justify-center text-zinc-400 dark:text-zinc-500 font-bold">
                                {rev.userName.charAt(0)}
                                </div>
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
                        <span className="opacity-0 group-hover:opacity-100 transition-opacity text-zinc-900 dark:text-white font-black">Read More</span>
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
                                <div className="w-full h-full flex items-center justify-center text-zinc-400 dark:text-zinc-500 font-bold">
                                {rev.userName.charAt(0)}
                                </div>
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
                        <span className="opacity-0 group-hover:opacity-100 transition-opacity text-zinc-900 dark:text-white font-black">Read More</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-12 text-center border border-dashed border-zinc-200 dark:border-white/10 rounded-2xl">
              <p className="text-zinc-500 mb-4">No reviews yet. Be the first to share your experience!</p>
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
            className="w-full mt-8 py-2.5 bg-zinc-100 dark:bg-zinc-800/50 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white font-bold rounded-xl transition-colors border border-zinc-200 dark:border-white/10"
          >
            {userReview ? t('tour_edit_review') : t('tour_write_review')}
          </button>
        </section>

        <div className="h-px bg-zinc-200 dark:bg-white/10 w-full"></div>

        {/* Your Planned Day */}
        <section>
          <h2 className="text-xl font-black tracking-tight text-zinc-900 dark:text-white mb-1">{t('tour_planned_day')}</h2>
          <p className="text-sm font-normal text-zinc-500 dark:text-white/70 mb-8">{t('tour_bespoke_journey')}</p>
          
          <div className="relative border-l border-zinc-200 dark:border-white/10 ml-7 space-y-8">
            {experience.plannedDay.map((item, idx) => (
              <div key={idx} className="relative pl-10 min-h-[56px]">
                {/* Thumbnail */}
                <motion.div 
                  layoutId={`planned-day-img-${idx}`}
                  onClick={() => item.imageUrl && setSelectedStopIndex(idx)}
                  className="absolute -left-7 top-0 w-14 h-14 rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center border border-zinc-200 dark:border-white/10 z-10 cursor-zoom-in active:scale-95 transition-transform"
                >
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                  ) : (
                    <MapPin className="size-6 text-zinc-400 dark:text-zinc-600" />
                  )}
                </motion.div>
                
                {/* Content */}
                <div className="pt-0.5">
                  <h3 className="text-lg font-bold text-zinc-900 dark:text-white mb-1">{item.title}</h3>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-2">{item.time} • {item.duration}</p>
                  <p className="text-sm text-zinc-600 dark:text-zinc-500">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="h-px bg-zinc-200 dark:bg-white/10 w-full"></div>

        {/* Tasting Flight */}
        <section id="tasting-flight">
          <h2 className="text-xl font-black tracking-tight mb-6 text-zinc-900 dark:text-white">{t('tour_wine_tasting_flight')}</h2>
          {!tour.is_full_detail ? (
            <DescriptionSkeleton />
          ) : experience.wines.length === 0 ? (
            <p className="text-zinc-500 text-sm">No wines listed for this tasting flight yet.</p>
          ) : (
            <div className="space-y-6">
              {experience.wines.map((wine, idx) => (
                <div key={idx} className="border-b border-zinc-200 dark:border-white/10 pb-6">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-bold text-lg text-zinc-900 dark:text-white">{wine.name}</h4>
                    <span className="text-zinc-900 dark:text-white font-bold text-sm">{wine.year}</span>
                  </div>
                  <p className="text-zinc-500 text-sm mb-2">{wine.region} • {wine.method}</p>
                  <p className="text-zinc-600 dark:text-zinc-300 text-sm mb-3">{wine.notes}</p>
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-zinc-500 mr-2">Body:</span>
                    {[...Array(5)].map((_, i) => {
                      const dot = i + 1;
                      return (
                        <div key={dot} className={`size-2 rounded-full ${dot <= (wine.body || 0) ? 'bg-zinc-900 dark:bg-white' : 'bg-zinc-200 dark:bg-white/10'}`} />
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Gastronomy */}
        {experience.gastronomy.length > 0 && (
          <section id="gastronomy">
            <h2 className="text-xl font-black tracking-tight mb-4 text-zinc-900 dark:text-white">Gastronomy</h2>
            <div className="flex flex-col gap-4">
              {experience.gastronomy.slice(0, 3).map((item, idx) => (
                <div 
                  key={idx} 
                  className="flex items-center justify-between group cursor-pointer"
                  onClick={() => setActiveModal('gastronomy')}
                >
                  <div className="flex items-center gap-3">
                    <div className="size-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500 shrink-0" />
                    <span className="text-lg text-zinc-600 dark:text-zinc-300 leading-relaxed font-medium group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">{item.name}</span>
                  </div>
                  <ChevronRight className="size-5 text-zinc-400 dark:text-zinc-600 group-hover:text-zinc-600 dark:group-hover:text-zinc-400 transition-colors" />
                </div>
              ))}
            </div>
            <button 
              onClick={() => setActiveModal('gastronomy')}
              className="w-full mt-6 py-2.5 bg-zinc-100 dark:bg-zinc-800/50 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white font-bold rounded-xl transition-colors border border-zinc-200 dark:border-white/10"
            >
              {experience.gastronomy.length === 1 ? 'View Pairing Details' : `See all ${experience.gastronomy.length} items`}
            </button>
          </section>
        )}

        <div className="h-px bg-zinc-200 dark:bg-white/10 w-full"></div>

        {/* Atmosphere */}
        <section id="atmosphere">
          <h2 className="text-xl font-black tracking-tight mb-4 text-zinc-900 dark:text-white">{t('tour_atmosphere')}</h2>
          {experience.atmosphereTags.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-4">
              {experience.atmosphereTags.map((tag: string) => (
                <span key={tag} className="px-3 py-1 bg-zinc-100 dark:bg-zinc-800 rounded-full text-[10px] font-bold text-zinc-600 dark:text-white border border-zinc-200 dark:border-white/5">
                  {tag}
                </span>
              ))}
            </div>
          )}
          <p className="text-zinc-600 dark:text-zinc-300 leading-relaxed text-lg break-words">{experience.atmosphere}</p>
        </section>

        <div className="h-px bg-zinc-200 dark:bg-white/10 w-full"></div>

        {/* Temporarily disabled Gezi Concierge */}
        {/* <ExperienceAIAssistant tour={tour} onAssistantToggle={setIsAssistantOpen} /> */}

        {/* Before You Book */}
        <section id="good-to-know">
          <BeforeYouBook tour={tour} onOpenChange={setIsPolicyModalOpen} />
        </section>

        {/* Location Map (Aligned with TourDetail) */}
        {tour.lat && tour.lng && (
          <section>
            <h2 className="text-xl font-black tracking-tight text-zinc-900 dark:text-white mb-3">
              {language === 'ka' ? 'ტეისტინგის ლოკაცია' : 
               language === 'ru' ? 'Место проведения дегустации' : 
               'The Tasting Venue'}
            </h2>
            <div
              onClick={() => setIsMapExpanded(true)}
              className="block h-[450px] w-full rounded-2xl overflow-hidden relative z-0 border border-zinc-200 dark:border-white/10 group cursor-pointer"
            >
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
              <div className="absolute top-4 right-4 z-10 pointer-events-none">
                <div className="bg-white size-10 rounded-full flex items-center justify-center shadow-xl border border-black/5 ring-4 ring-white/20">
                  <Maximize2 className="size-5 text-black" strokeWidth={2.5} />
                </div>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>

    {/* Sticky Action Bar */}
    {lightboxIndex === null && (
      <div className="fixed bottom-0 left-0 right-0 bg-white/80 dark:bg-[#0C0C0E]/80 backdrop-blur-xl border-t border-zinc-200 dark:border-white/10 p-4 flex items-center justify-between z-50">
        <div>
          <DynamicPriceDisplay 
            priceGEL={experience.price} 
            layout="detail-bottom" 
            suffix=" / person" 
          />
        </div>
        <div className="flex items-center gap-3">
          {isBooked ? (
            <motion.button 
              whileTap={{ scale: 0.95 }}
              onClick={() => onCancelBooking(userBooking.id)}
              className="bg-red-500 hover:bg-red-600 text-white px-8 py-3 rounded-full font-bold transition-all"
            >
              Cancel
            </motion.button>
          ) : (
            <motion.button 
              whileTap={{ scale: 0.95 }}
              onClick={() => onBook(experience.id)}
              className="bg-white text-zinc-900 border border-zinc-200 dark:border-white/10 px-8 py-3 rounded-full font-bold hover:bg-zinc-50 dark:hover:bg-zinc-200 transition-all shadow-sm"
            >
              {t('tour_book')}
            </motion.button>
          )}
        </div>
      </div>
    )}
      <AnimatePresence>
        {isMapExpanded && tour.lat && tour.lng && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[6000] bg-white dark:bg-[#0C0C0E] flex flex-col"
          >
            <div className="absolute top-0 left-0 right-0 z-[6010] p-6 flex justify-between items-start pointer-events-none">
              <button
                onClick={() => setIsMapExpanded(false)}
                className="size-12 rounded-full bg-white dark:bg-black/80 backdrop-blur-xl flex items-center justify-center text-zinc-900 dark:text-white shadow-2xl border border-zinc-200 dark:border-white/10 active:scale-90 transition-all pointer-events-auto"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            <MapContainer
              center={[tour.lat, tour.lng]}
              zoom={15}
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
              <MapController position={{ lat: tour.lat, lng: tour.lng }} />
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
                  <p className="text-sm font-bold text-zinc-900 dark:text-white group-hover:text-primary transition-colors">{t('tour_navigate_google_maps')}</p>
                </div>
                <span className="material-symbols-outlined text-zinc-400">open_in_new</span>
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {activeModal && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className={`fixed inset-0 z-[100] flex flex-col overflow-hidden ${activeModal === 'gastronomy' ? 'bg-black' : 'bg-white dark:bg-[#0C0C0E] backdrop-blur-3xl'}`}
          >
            {/* Modal Header */}
            <div className={`shrink-0 px-6 py-4 flex items-center justify-end border-b pt-12 z-10 ${activeModal === 'gastronomy' ? 'bg-black border-white/10' : 'bg-white dark:bg-[#0C0C0E] border-zinc-200 dark:border-white/10'}`}>
              <button 
                onClick={() => setActiveModal(null)}
                className="p-2 rounded-full hover:bg-zinc-100 dark:hover:bg-white/10 text-zinc-900 dark:text-white transition-colors"
              >
                <X className="size-6" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto p-8 pt-6 no-scrollbar">
              <div className="max-w-2xl mx-auto">
                <h2 className="text-3xl font-bold text-zinc-900 dark:text-white mb-8 tracking-tight">
                  {activeModal === 'wine-flight' && 'The Tasting Flight'}
                  {activeModal === 'itinerary' && 'Full Itinerary'}
                  {activeModal === 'cellar' && 'About the Cellar'}
                  {activeModal === 'gastronomy' && 'Gastronomy'}
                </h2>

                {activeModal === 'wine-flight' && (
                  <div className="space-y-8">
                    {experience.wines.map((wine, idx) => (
                      <div key={idx} className="border-b border-zinc-200 dark:border-white/10 pb-8 last:border-0">
                        <div className="flex justify-between items-start mb-2">
                          <h4 className="font-bold text-xl text-zinc-900 dark:text-white">{wine.name}</h4>
                          <span className="text-zinc-900 dark:text-white font-bold text-sm bg-zinc-100 dark:bg-white/10 px-2 py-0.5 rounded">{wine.year}</span>
                        </div>
                        <p className="text-zinc-500 dark:text-zinc-400 text-base mb-3">{wine.region} • {wine.method}</p>
                        <p className="text-zinc-600 dark:text-zinc-300 text-base leading-relaxed mb-4">{wine.notes}</p>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-zinc-500 mr-2 uppercase tracking-wider font-bold">Body</span>
                          {[1, 2, 3, 4, 5].map((dot) => (
                            <div key={dot} className={`size-2.5 rounded-full ${dot <= wine.body ? 'bg-zinc-900 dark:bg-white' : 'bg-zinc-200 dark:bg-white/20'}`} />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {activeModal === 'gastronomy' && (
                  <div className="py-4 space-y-12">
                    <p className="text-white/60 text-lg leading-relaxed">
                      Discover the art of Georgian pairing. Our sommelier has curated these combinations to elevate both the wine and the local flavors.
                    </p>
                    
                    <div className="space-y-10">
                      {experience.gastronomy.map((item: any, idx: number) => (
                        <div 
                          key={idx} 
                          className="bg-black border border-white/10 p-10 rounded-[40px] space-y-10 shadow-2xl relative overflow-hidden group"
                        >
                          {/* Top Row: The Subject */}
                          <div className="flex items-center justify-between">
                            <h3 className="text-3xl font-bold text-white tracking-tight">{item.name}</h3>
                            <div className="size-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
                              <Utensils className="size-6 text-white/40" />
                            </div>
                          </div>

                          {/* Middle Row: Flavor Pills */}
                          <div className="flex flex-wrap gap-2">
                            {item.tags.map((tag: string) => (
                              <span key={tag} className="px-4 py-1.5 bg-white text-black rounded-full text-[10px] font-bold uppercase tracking-wider">
                                {tag}
                              </span>
                            ))}
                          </div>

                          {/* Wine Pairing sub-card - Styled to fit the premium theme */}
                          <div className="bg-white/5 p-6 rounded-[2rem] border border-white/5 flex items-center gap-5">
                            <div className="size-12 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                              <Wine className="size-6 text-white" />
                            </div>
                            <div className="flex flex-col">
                              <span className="text-[10px] font-bold uppercase tracking-widest text-white/40 mb-1">Sommelier's Pairing</span>
                              <span className="text-xl font-bold text-white leading-none whitespace-pre-wrap">{item.wine}</span>
                            </div>
                          </div>

                          {/* Bottom Row: The Logic */}
                          <div className="pt-10 border-t border-white/5 space-y-4">
                            <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">Master's Logic</span>
                            <p className="text-white/70 text-lg leading-relaxed font-light">
                              {item.logic}
                            </p>
                          </div>

                          {/* Sommelier Tip */}
                          {item.tips && (
                            <div className="bg-white/5 p-6 rounded-[1.5rem] flex gap-4">
                              <Lightbulb className="size-6 text-white/30 shrink-0" />
                              <p className="text-white/50 text-sm italic font-light leading-relaxed">
                                <span className="font-bold uppercase tracking-wider text-[10px] not-italic mr-2">Expert Tip:</span>
                                "{item.tips}"
                              </p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeModal === 'itinerary' && (
                  <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 20 }}
                    transition={{ duration: 0.3 }}
                  >
                    <div className="relative border-l border-zinc-200 dark:border-white/10 ml-4 space-y-12 py-4">
                      {experience.plannedDay.map((item, idx) => (
                        <div key={idx} className="relative pl-10">
                          <div className="absolute -left-2 top-1.5 size-4 rounded-full bg-zinc-900 dark:bg-white border-4 border-white dark:border-[#0C0C0E]" />
                          <div className="mb-4">
                            <span className="px-3 py-1 bg-zinc-100 dark:bg-white/10 text-zinc-900 dark:text-white rounded-full text-xs font-bold uppercase tracking-wider">
                              {item.time}
                            </span>
                          </div>
                          <h3 className="text-xl font-bold text-zinc-900 dark:text-white mb-2">{item.title}</h3>
                          <p className="text-zinc-600 dark:text-zinc-400 text-base leading-relaxed mb-4">{item.description}</p>
                          {item.imageUrl && (
                            <div className="aspect-video w-full rounded-2xl overflow-hidden mb-4 border border-zinc-200 dark:border-white/10">
                              <img src={item.imageUrl} className="w-full h-full object-cover" alt={item.title} />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {activeModal === 'cellar' && (
                  <div className="space-y-8">
                    <div className="space-y-4">
                      <p className="text-zinc-600 dark:text-zinc-300 text-lg leading-relaxed">
                        {experience.cellarInfo.description}
                      </p>
                    </div>
                    <div className="grid grid-cols-1 gap-4">
                      {experience.cellarInfo.images.map((img, idx) => (
                        <div key={idx} className="aspect-[4/3] rounded-3xl overflow-hidden border border-zinc-200 dark:border-white/10">
                          <img src={img} className="w-full h-full object-cover" alt={`Cellar ${idx + 1}`} />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* LIGHTBOX */}
      <AnimatePresence>
        {selectedStopIndex !== null && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-xl flex items-center justify-center overflow-hidden"
          >
            <div 
              className="absolute inset-0 cursor-zoom-out"
              onClick={() => setSelectedStopIndex(null)}
            />
            
            <motion.button 
              initial={{ scale: 0, rotate: -90 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0, rotate: 90 }}
              onClick={() => setSelectedStopIndex(null)}
              className="absolute top-8 right-8 size-12 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center text-white border border-white/10 hover:bg-white/20 transition-colors z-[110]"
            >
              <X className="size-6" />
            </motion.button>

            {/* Carousel Container */}
            <div className="relative w-full h-full flex items-center justify-center">
              <div 
                className="flex w-full h-full overflow-x-auto snap-x snap-mandatory no-scrollbar"
                onScroll={(e) => {
                  const container = e.currentTarget;
                  const width = container.offsetWidth;
                  const scrollLeft = container.scrollLeft;
                  if (width > 0) {
                    const index = Math.round(scrollLeft / width);
                    if (index !== selectedStopIndex) {
                      setSelectedStopIndex(index);
                    }
                  }
                }}
                ref={(el) => {
                  if (el && selectedStopIndex !== null) {
                    const cardWidth = el.offsetWidth;
                    // Only scroll on initial open to avoid fighting with user scroll
                    if (el.dataset.initialized !== 'true') {
                      el.scrollLeft = selectedStopIndex * cardWidth;
                      el.dataset.initialized = 'true';
                    }
                  }
                }}
              >
                {experience.plannedDay.map((item, idx) => (
                  <div key={idx} className="w-full h-full flex-none snap-center flex items-center justify-center p-6">
                    <motion.div 
                      initial={{ scale: 0.8, opacity: 0, y: 20 }}
                      animate={{ scale: 1, opacity: 1, y: 0 }}
                      exit={{ scale: 0.8, opacity: 0, y: 20 }}
                      transition={{ type: "spring", damping: 25, stiffness: 300 }}
                      className="bg-white dark:bg-[#1c1c1e] w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl border border-zinc-200 dark:border-white/10 cursor-default"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="aspect-video w-full overflow-hidden">
                        <img 
                          src={item.imageUrl} 
                          className="w-full h-full object-cover"
                          alt={item.title}
                        />
                      </div>
                      <div className="p-8">
                        <div className="flex items-center justify-between mb-4">
                          <h3 className="text-2xl font-black text-zinc-900 dark:text-white tracking-tight">{item.title}</h3>
                          <span className="px-3 py-1 bg-zinc-100 dark:bg-white/10 text-zinc-900 dark:text-white rounded-full text-xs font-bold uppercase tracking-wider">
                            {item.time}
                          </span>
                        </div>
                        <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed mb-6">
                          {item.description}
                        </p>
                        <div className="flex items-center gap-2 text-zinc-400 dark:text-zinc-500 text-sm font-medium">
                          <Clock className="size-4" />
                          <span>Duration: {item.duration}</span>
                        </div>
                      </div>
                    </motion.div>
                  </div>
                ))}
              </div>

              {/* Navigation Indicators */}
              <div className="absolute bottom-10 left-0 right-0 flex justify-center gap-2 z-[110]">
                {experience.plannedDay.map((_, idx) => (
                  <div 
                    key={idx} 
                    className={`size-1.5 rounded-full transition-all duration-300 ${idx === selectedStopIndex ? 'w-6 bg-white' : 'bg-white/20'}`}
                  />
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ReviewModal 
        isOpen={isReviewModalOpen}
        onClose={() => setIsReviewModalOpen(false)}
        onSubmit={handleReviewSubmit}
        initialRating={userReview?.rating || 0}
        initialText={userReview?.content || ''}
        isEditing={!!userReview}
      />

      <AllReviewsModal 
        isOpen={isAllReviewsOpen}
        onClose={() => setIsAllReviewsOpen(false)}
        reviews={sortedReviews || []}
        avgRating={avgRating}
        targetReviewId={targetReviewId}
      />

      {/* Review Detail Modal */}
      <ReviewDetailModal 
        isOpen={isReviewDetailOpen}
        onClose={() => setIsReviewDetailOpen(false)}
        review={selectedReview}
        onImageZoom={(img) => setReviewZoomImage(img)}
      />

      {/* Private Access Modal */}
      <AnimatePresence>
        {isPrivateAccessModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsPrivateAccessModalOpen(false)}
            className="fixed inset-0 z-[200] bg-black/80 backdrop-blur-md flex items-center justify-center p-6"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-white dark:bg-[#1C1C1E] border border-zinc-200 dark:border-white/10 rounded-[2.5rem] p-8 shadow-2xl"
            >
              <div className="size-14 rounded-2xl bg-zinc-100 dark:bg-white/5 flex items-center justify-center mb-6">
                <Key className="size-7 text-zinc-900 dark:text-white" />
              </div>
              <h3 className="text-2xl font-black text-zinc-900 dark:text-white tracking-tight mb-4">Private Access</h3>
              <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed font-medium">
                Enjoy an exclusive journey in a private, historic setting. This experience grants you entry to hidden cellars and tasting spaces not open to the general public.
              </p>
              <button 
                onClick={() => setIsPrivateAccessModalOpen(false)}
                className="w-full mt-8 h-14 bg-zinc-900 dark:bg-white text-white dark:text-black rounded-2xl font-black uppercase tracking-widest text-xs active:scale-95 transition-all"
              >
                Got it
              </button>
            </motion.div>
          </motion.div>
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
    </div>
  );
});

export default SommelierExperienceDetail;
