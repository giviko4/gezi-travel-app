
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { supabase } from '../supabase';
import { Button } from 'glisse';
import { BusinessSpot, BusinessOffer, Review, Booking, UserRole, ExtendedProfile } from '../types';
import ReviewModal from '../components/ReviewModal';
import AllReviewsModal from '../components/AllReviewsModal';
import ReviewDetailModal from '../components/ReviewDetailModal';
import ReservationModal from '../components/ReservationModal';
import GuestPolicies from '../components/GuestPolicies';
import BookingCalendar from '../components/BookingCalendar';
import GuestSelector from '../components/GuestSelector';
import CheckoutView from './CheckoutView';
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet';
import * as L from 'leaflet';
import TransferWizard from './TransferWizard';
import { useLanguage } from '../contexts/LanguageContext';
import { DynamicPriceDisplay } from '../components/DynamicPriceDisplay';
import { Lightbox } from '../components/Lightbox';
import { DescriptionSkeleton } from '../components/DescriptionSkeleton';
import { ReviewsSkeleton } from '../components/ReviewsSkeleton';
import { useExchangeRate } from '../src/hooks/useExchangeRate';

import { 
  Wifi, Utensils, Waves, Palmtree, Laptop, Car, Tv, Wind, Droplets, Sparkles, 
  Coffee, ChefHat, Bath, Bed, Mountain, Sun, Camera, Music, Gamepad2, 
  Dumbbell, Wine, Flame, Snowflake, WashingMachine, Key, Microwave, 
  Refrigerator, PawPrint, Baby, Accessibility, X,
  ChevronRight,
  Info
} from 'lucide-react';
import { eachDayOfInterval, differenceInDays, format } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';

const reviewsCache: Record<string, { data: Review[], timestamp: number }> = {};
const inFlightReviews: Record<string, boolean> = {};
const SURGICAL_REVIEW_THROTTLE_MS = 5 * 60 * 1000; // 5 minutes cache to guarantee egress protection

interface PartnerDetailProps {
  id: string;
  onUpdatePartner?: (id: string, updates: Partial<any>) => void;
  onBack: () => void;
  onPurchaseVoucher?: (spotId: string, offer: BusinessOffer) => void;
  onHotelReferral?: (id: string) => void;
  onChatClick?: (ownerId: string) => void;
  onHostClick?: (ownerId: string) => void;
  onActionFeedback?: (msg: string, type: 'success' | 'error' | 'info') => void;
  onReservationSuccess?: (booking: Booking) => void;
  initialData?: any; 
  // Added props to match App.tsx usage
  userRole?: UserRole;
  currentUserId?: string;
  userProfile?: ExtendedProfile | null;
  onEdit?: (spot: BusinessSpot) => void;
  onReviewSuccess?: () => void;
  favorites: any[];
  onToggleFavorite: (itemId: string, type: 'tour' | 'spot') => void;
  reviews?: any[];
  bookings?: any[];
  partners?: any[];
  onSyncPartner?: (id: string, force?: boolean) => Promise<void>;
  onBook?: (id: string) => void;
}

// Custom Map Marker Icon (Matches TourDetail)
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

const STABLE_EMPTY_ARRAY: any[] = [];

const PartnerDetail: React.FC<PartnerDetailProps> = React.memo(({ 
  id, onUpdatePartner, onBack, onPurchaseVoucher, onHotelReferral, onChatClick, onHostClick, onActionFeedback, onReservationSuccess, initialData,
  userRole, currentUserId: propUserId, userProfile, onEdit, onReviewSuccess, favorites, onToggleFavorite,
  reviews: allReviews = STABLE_EMPTY_ARRAY, bookings: allBookings = STABLE_EMPTY_ARRAY, partners: allPartners = STABLE_EMPTY_ARRAY,
  onSyncPartner, onBook
}) => {
  const { t, language } = useLanguage();
  const [isExiting, setIsExiting] = useState(false);

  const spot = useMemo(() => {
    const found = allPartners.find(s => String(s.id) === String(id));
    return found || initialData || null;
  }, [id, allPartners, initialData]);

  const isLoading = false;

  const isFav = favorites.some((f: any) => f.item_id === spot?.id && f.item_type === 'spot');
  
  // Lightbox State
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [isAmenitiesModalOpen, setIsAmenitiesModalOpen] = useState(false);
  const [isDescriptionModalOpen, setIsDescriptionModalOpen] = useState(false);
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const lightboxScrollRef = useRef<HTMLDivElement>(null);
  
  // Review state
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [isAllReviewsOpen, setIsAllReviewsOpen] = useState(false);
  const [selectedReviewTopic, setSelectedReviewTopic] = useState<string | null>(null);
  const [targetReviewId, setTargetReviewId] = useState<string | null>(null);
  const [reviewZoomImage, setReviewZoomImage] = useState<string | null>(null);
  const [selectedReview, setSelectedReview] = useState<Review | null>(null);
  const [isReviewDetailOpen, setIsReviewDetailOpen] = useState(false);
  const [avgRating, setAvgRating] = useState(initialData?.rating || 0); 
  const [currentUserId, setCurrentUserId] = useState<string | null>(propUserId || null);
  const [userReview, setUserReview] = useState<Review | null>(null);

  // Reservation State
  const [isReservationModalOpen, setIsReservationModalOpen] = useState(false);
  const [isPolicyModalOpen, setIsPolicyModalOpen] = useState(false);

  // New Booking State
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isHotelBookingOpen, setIsHotelBookingOpen] = useState(false);
  const [isBookingSubmitting, setIsBookingSubmitting] = useState(false);

  // Transport Specific
  const [fleet, setFleet] = useState<any[]>([]);
  const [isTransferWizardOpen, setIsTransferWizardOpen] = useState(false);

  // Sticky Header State
  const [showHeader, setShowHeader] = useState(false);
  const [lastScrollY, setLastScrollY] = useState(0);
  const hasFetchedRef = useRef(false);

  const hostName = spot?.ownerProfile?.full_name || null;
  const hostAvatar = spot?.ownerProfile?.avatar_url || null;
  const hostJoinedDate = spot?.ownerProfile?.created_at || spot?.createdAt || null;

  const getHostTenure = () => {
    if (!hostJoinedDate) return 'Verified Partner';
    const years = new Date().getFullYear() - new Date(hostJoinedDate).getFullYear();
    if (years <= 0) return 'New Partner';
    return `${years} ${years === 1 ? 'Year' : 'Years'} Partner`;
  };

  const handleBack = () => {
    onBack();
  };

  const handleShare = useCallback(() => {
    if (!spot) return;
    const shareTitle = spot.name;
    const shareText = `Check out ${spot.name} on Gezi!`;
    const shareUrl = window.location.href;

    if (navigator.share) {
      navigator.share({
        title: shareTitle,
        text: shareText,
        url: shareUrl,
      }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(shareUrl).then(() => {
        onActionFeedback?.("Link copied to clipboard!", "success");
      }).catch(() => {});
    }
  }, [spot, onActionFeedback]);

  const getAmenityIcon = (name: string) => {
    const n = name.toLowerCase();
    if (n.includes('wifi')) return <Wifi className="size-6" />;
    if (n.includes('kitchen')) return <Utensils className="size-6" />;
    if (n.includes('sea view')) return <Waves className="size-6" />;
    if (n.includes('beach')) return <Palmtree className="size-6" />;
    if (n.includes('workspace') || n.includes('laptop')) return <Laptop className="size-6" />;
    if (n.includes('parking')) return <Car className="size-6" />;
    if (n.includes('tv')) return <Tv className="size-6" />;
    if (n.includes('air conditioning') || n.includes('ac')) return <Wind className="size-6" />;
    if (n.includes('pool')) return <Droplets className="size-6" />;
    if (n.includes('coffee')) return <Coffee className="size-6" />;
    if (n.includes('breakfast')) return <ChefHat className="size-6" />;
    if (n.includes('bathroom') || n.includes('shower')) return <Bath className="size-6" />;
    if (n.includes('bed')) return <Bed className="size-6" />;
    if (n.includes('mountain')) return <Mountain className="size-6" />;
    if (n.includes('sun')) return <Sun className="size-6" />;
    if (n.includes('camera')) return <Camera className="size-6" />;
    if (n.includes('music')) return <Music className="size-6" />;
    if (n.includes('game')) return <Gamepad2 className="size-6" />;
    if (n.includes('gym') || n.includes('fitness')) return <Dumbbell className="size-6" />;
    if (n.includes('wine') || n.includes('bar')) return <Wine className="size-6" />;
    if (n.includes('fireplace') || n.includes('fire')) return <Flame className="size-6" />;
    if (n.includes('heating')) return <Snowflake className="size-6" />;
    if (n.includes('washer') || n.includes('laundry')) return <WashingMachine className="size-6" />;
    if (n.includes('key')) return <Key className="size-6" />;
    if (n.includes('microwave')) return <Microwave className="size-6" />;
    if (n.includes('fridge') || n.includes('refrigerator')) return <Refrigerator className="size-6" />;
    if (n.includes('pet')) return <PawPrint className="size-6" />;
    if (n.includes('baby') || n.includes('crib')) return <Baby className="size-6" />;
    if (n.includes('accessible')) return <Accessibility className="size-6" />;
    return <Sparkles className="size-6" />;
  };

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      
      if (currentScrollY > 100) {
        if (currentScrollY < lastScrollY) {
          // Scrolling UP
          setShowHeader(true);
        } else {
          // Scrolling DOWN
          setShowHeader(false);
        }
      } else {
        // Near the top
        setShowHeader(false);
      }
      
      setLastScrollY(currentScrollY);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [lastScrollY]);

  const existingBooking = useMemo(() => {
    if (!propUserId || !id) return null;
    return allBookings.find(b => 
        String(b.user_id) === String(propUserId) && 
        String(b.business_spot_id) === String(id) && 
        ['PENDING', 'CONFIRMED', 'PAID'].includes(b.status)
    ) || null;
  }, [allBookings, propUserId, id]);

  const blockedDates = useMemo(() => {
    if (!id) return [];
    
    // Fetch manual blocked dates from spot
    const dates: Date[] = [];
    
    allBookings.filter(b => String(b.business_spot_id) === String(id) && ['CONFIRMED', 'PAID', 'IN_PROGRESS'].includes(b.status)).forEach(b => {
      if (b.date && b.end_date) {
        const start = new Date(b.date);
        const end = new Date(b.end_date);
        const interval = eachDayOfInterval({ start, end });
        dates.push(...interval);
      } else if (b.date) {
        dates.push(new Date(b.date));
      }
    });

    if (spot?.blockedDates) {
      spot.blockedDates.forEach((d: string) => {
        dates.push(new Date(d));
      });
    }

    return dates;
  }, [id, allBookings, spot]);

  useEffect(() => {
    if (!spot) return;

    // 1. Check allReviews prop first (0 egress)
    const matchingReviews = (allReviews || []).filter(r => r.business_spot_id === spot.id).map((r: any) => ({
      ...r,
      userName: r.userName || r.profiles?.full_name || 'Guest',
      userAvatar: r.userAvatar || r.profiles?.avatar_url || '',
      createdAt: r.createdAt || r.created_at,
    }));

    if (matchingReviews.length > 0) {
      setReviews(matchingReviews);
      reviewsCache[String(spot.id)] = { data: matchingReviews, timestamp: Date.now() };
      
      const myReview = matchingReviews.find(r => r.userId === currentUserId || r.user_id === currentUserId);
      setUserReview(myReview || null);

      const total = matchingReviews.reduce((sum, r) => sum + (r.rating || 0), 0);
      setAvgRating(parseFloat((total / matchingReviews.length).toFixed(1)));
      return;
    }

    // If allReviews is already provided, use it directly (0 egress)
    if (allReviews && allReviews.length > 0) {
      setReviews([]);
      reviewsCache[String(spot.id)] = { data: [], timestamp: Date.now() };
      setUserReview(null);
      setAvgRating(spot.rating || 0);
      return;
    }

    // 2. Check memory cache to avoid redundant requests (0 egress)
    const cached = reviewsCache[String(spot.id)];
    const now = Date.now();
    if (cached && (now - cached.timestamp < SURGICAL_REVIEW_THROTTLE_MS)) {
      setReviews(cached.data);
      const myReview = cached.data.find(r => r.userId === currentUserId || r.user_id === currentUserId);
      setUserReview(myReview || null);
      if (cached.data.length > 0) {
        const total = cached.data.reduce((sum, r) => sum + (r.rating || 0), 0);
        setAvgRating(parseFloat((total / cached.data.length).toFixed(1)));
      } else {
        setAvgRating(spot.rating || 0);
      }
      return;
    }

    // Prevent duplicate in-flight requests
    const spotKey = String(spot.id);
    if (inFlightReviews[spotKey]) {
      return;
    }

    // 3. Fallback: Surgical fetch with minimal columns and limit 10 to protect egress
    inFlightReviews[spotKey] = true;
    let isSubscribed = true;
    const fetchSpotReviews = async () => {
      try {
        const { data, error } = await supabase
          .from('reviews')
          .select('id, business_spot_id, rating, content, created_at, user_id, profiles:user_id(full_name, avatar_url)')
          .eq('business_spot_id', spot.id)
          .order('created_at', { ascending: false })
          .limit(10);

        if (!isSubscribed) return;

        if (!error && data) {
          const mapped = data.map((r: any) => ({
            ...r,
            userName: r.profiles?.full_name || 'Guest',
            userAvatar: r.profiles?.avatar_url || '',
            createdAt: r.created_at,
          }));
          setReviews(mapped);
          reviewsCache[spotKey] = { data: mapped, timestamp: Date.now() };

          const myReview = mapped.find((r: any) => r.user_id === currentUserId);
          setUserReview(myReview || null);

          if (mapped.length > 0) {
            const total = mapped.reduce((sum: number, r: any) => sum + (r.rating || 0), 0);
            setAvgRating(parseFloat((total / mapped.length).toFixed(1)));
          } else {
            setAvgRating(spot.rating || 0);
          }
        } else {
          setReviews([]);
          reviewsCache[spotKey] = { data: [], timestamp: Date.now() };
          setAvgRating(spot.rating || 0);
        }
      } catch (err) {
        console.error('[PartnerDetail] Failed to surgically fetch reviews:', err);
      } finally {
        delete inFlightReviews[spotKey];
      }
    };

    fetchSpotReviews();

    return () => {
      isSubscribed = false;
    };
  }, [spot, allReviews, currentUserId]);

  const sortedReviews = useMemo(() => {
    if (!reviews) return [];
    return [...reviews].sort((a, b) => {
      const aIsMe = String(a.userId) === String(currentUserId) || String(a.user_id) === String(currentUserId);
      const bIsMe = String(b.userId) === String(currentUserId) || String(b.user_id) === String(currentUserId);
      if (aIsMe && !bIsMe) return -1;
      if (!aIsMe && bIsMe) return 1;
      return 0;
    });
  }, [reviews, currentUserId]);

  const isAnyModalOpen = lightboxIndex !== null || isReservationModalOpen || isMapOpen || isTransferWizardOpen || isAmenitiesModalOpen || isDescriptionModalOpen || isReviewModalOpen || isAllReviewsOpen || !!reviewZoomImage || isReviewDetailOpen;

  useEffect(() => {
    if (isAnyModalOpen) {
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
  }, [isAnyModalOpen]);

  const [isSyncing, setIsSyncing] = useState(!spot?.is_full_detail);

  // Surgical Fetch: Sync critical data (Price, Max Guests) on mount
  useEffect(() => {
    if (!id || !onSyncPartner || hasFetchedRef.current) return;
    
    hasFetchedRef.current = true;
    setIsSyncing(true);
    onSyncPartner(String(id)).finally(() => {
      setIsSyncing(false);
    });
  }, [id, onSyncPartner]);

  useEffect(() => {
    if (spot?.is_full_detail) {
      setIsSyncing(false);
    }
  }, [spot?.is_full_detail]);

  const handleReviewSubmit = async (rating: number, text: string, title?: string) => {
      if (!currentUserId || !spot) return;

      const payload = {
          user_id: currentUserId,
          business_spot_id: spot.id,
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
          onActionFeedback?.(`Review failed: ${result.error.message}`, "error");
      } else {
          onActionFeedback?.("Review submitted!", "success");
          
          // Surgical refresh: fetch only this spot's reviews to update display immediately
          const { data: freshReviews } = await supabase
              .from('reviews')
              .select('id, business_spot_id, rating, content, created_at, user_id, profiles:user_id(full_name, avatar_url)')
              .eq('business_spot_id', spot.id)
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
              reviewsCache[String(spot.id)] = { data: mapped, timestamp: Date.now() };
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

  const handleReservationSubmit = async (date: string, time: string, guests: number, notes: string, location?: string) => {
      if (!currentUserId || !spot) return;
      
      // Task 2: Global Protocol Check
      const bookingProtocol = (spot as any).booking_protocol || 
                              ((spot as any).booking_policy === 'instant' || (spot as any).instant_booking === true || (spot as any).instantBooking === true ? 'Instant Book' : 'Request to Book');
      const finalStatus = bookingProtocol === 'Instant Book' ? 'CONFIRMED' : 'PENDING';

      const bookingData = {
          user_id: currentUserId,
          business_spot_id: spot.id,
          title: spot.name,
          date,
          time,
          guests,
          notes,
          status: finalStatus,
          image: spot.image,
          amount: 0,
          meeting_point: location || spot.location || '' // Handle generic location
      };

      let error, data;

      if (existingBooking) {
          const updateRes = await supabase.from('bookings').update({
              ...bookingData,
              is_updated: true
          }).eq('id', existingBooking.id).select().single();
          
          error = updateRes.error;
          data = updateRes.data;
      } else {
          const insertRes = await supabase.from('bookings').insert(bookingData).select().single();
          error = insertRes.error;
          data = insertRes.data;
      }
      
      if (error) {
          onActionFeedback?.("Reservation failed: " + error.message, "error");
      } else {
          const msg = existingBooking ? "Reservation Updated!" : "Reservation requested!";
          onActionFeedback?.(msg, "success");
          
          if (data) {
              const newBookingState: Booking = {
                  id: data.id,
                  businessSpotId: data.business_spot_id,
                  title: data.title || spot.name,
                  time: data.time,
                  date: data.date,
                  guests: data.guests,
                  status: data.status as any,
                  image: data.image,
                  notes: data.notes,
                  meetingPoint: spot.location || '',
                  user_id: data.user_id
              };
              if (onReservationSuccess) onReservationSuccess(newBookingState);
          }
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

  const isOwner = currentUserId && spot && currentUserId === spot.ownerId;
  const isBoutiqueStay = spot?.type === 'Boutique Stay';
  const isGastro = ['Restaurant', 'Wine Bar', 'Cafe'].includes(spot?.type || '');
  const isStayProperty = ['Hotel', 'Boutique Hotel', 'Villa', 'Apartment', 'Guesthouse', 'Cabin', 'Resort'].includes(
    spot?.property_details?.property_definition || spot?.propertyType || (spot as any)?.property_type || ''
  );
  const isHotel = spot?.type === 'Hotel' || spot?.category === 'Stays' || spot?.businessType === 'Accommodation' || isBoutiqueStay || isStayProperty;
  const isFoodDrink = !isHotel && (spot?.businessType === 'Food & Drink' || spot?.category === 'Dining' || spot?.category === 'Cafes' || isGastro);
  const rawPropertyType = spot?.property_details?.property_definition || 
                               spot?.propertyType || 
                               (spot as any)?.property_type || 
                               (spot?.metadata as any)?.property_definition || 
                               (spot?.metadata as any)?.property_type ||
                               (spot?.type && spot.type !== 'Boutique Stay' && spot.type !== 'Physical Spot' ? spot.type : '') ||
                               (isHotel ? 'Hotel' : '');
  const resolvedPropertyType = rawPropertyType === 'Boutique Hotel' ? 'Hotel' : rawPropertyType;
  const { currencySymbol } = useExchangeRate();

  const getPriceCategoryLabel = (range: number = 2) => {
    const symbol = currencySymbol || '₾';
    const symbols = Array(range).fill(symbol).join('');
    const labels = ["Value", "Moderate Price", "Expensive", "Ultra Luxury"];
    return `${symbols} • ${labels[range - 1] || 'Moderate Price'}`;
  };

  const handleConfirmBooking = async (message: string) => {
    if (!currentUserId || !spot || !startDate || !endDate) return;
    setIsBookingSubmitting(true);

    const nights = differenceInDays(endDate, startDate);
    const subtotal = (spot.pricePerNight || 0) * nights;
    const total = subtotal + Math.round(subtotal * 0.1);

    // Task 2: Global Protocol Check
    const bookingProtocol = (spot as any).booking_protocol || 
                            ((spot as any).booking_policy === 'instant' || (spot as any).instant_booking === true || (spot as any).instantBooking === true ? 'Instant Book' : 'Request to Book');
    const finalStatus = bookingProtocol === 'Instant Book' ? 'CONFIRMED' : 'PENDING';
    const isInstant = finalStatus === 'CONFIRMED';

    console.log("DEBUG [Booking] - Listing Protocol:", bookingProtocol);

    const bookingData = {
      p_user_id: currentUserId,
      p_business_spot_id: spot.id,
      p_guide_id: spot.ownerId,
      p_title: spot.name,
      p_date: format(startDate, 'yyyy-MM-dd'),
      p_end_date: format(endDate, 'yyyy-MM-dd'),
      p_time: spot.checkIn || '14:00',
      p_guests: adults + children,
      p_notes: message,
      p_status: finalStatus,
      p_image: spot.image,
      p_amount: total,
      p_meeting_point: spot.location || ''
    };

    console.log("DEBUG [Booking] - Payload being sent:", bookingData);
    console.log("DEBUG [Booking] - Current Local Cache for Bookings before update:", allBookings);

    const insertResponse = await supabase.rpc('book_tour', bookingData);
    console.log("DEBUG [Booking] - Supabase Response:", insertResponse);

    const { data, error } = insertResponse;

    if (error) {
      onActionFeedback?.("Booking failed: " + error.message, "error");
    } else {
      onActionFeedback?.(isInstant ? "Booking Confirmed!" : "Request Sent! Awaiting host approval.", "success");
      setIsCheckoutOpen(false);
      if (data) {
        const newBooking: Booking = {
          id: data.id,
          businessSpotId: data.business_spot_id,
          title: data.title,
          date: data.date,
          end_date: data.end_date,
          time: data.time,
          guests: data.guests,
          status: data.status as any,
          image: data.image,
          amount: data.amount,
          user_id: data.user_id
        } as any;
        if (onReservationSuccess) onReservationSuccess(newBooking);
      }
    }
    setIsBookingSubmitting(false);
  };

  if (isCheckoutOpen && spot && startDate && endDate) {
    return (
      <CheckoutView 
        spot={spot}
        startDate={startDate}
        endDate={endDate}
        adults={adults}
        children={children}
        onBack={() => setIsCheckoutOpen(false)}
        onConfirm={handleConfirmBooking}
        isSubmitting={isBookingSubmitting}
      />
    );
  }

  if (!spot) return <div className="min-h-screen bg-zinc-950"></div>;

  // IF TRANSFER WIZARD IS ACTIVE, SHOW IT
  if (isTransferWizardOpen && spot.ownerId) {
      return (
          <TransferWizard 
              onBack={() => setIsTransferWizardOpen(false)}
              onBookingComplete={(req) => {
                  setIsTransferWizardOpen(false);
                  onActionFeedback?.("Transfer Requested!", "success");
              }}
              preSelectedCompanyId={spot.ownerId}
          />
      );
  }

  const allImages = useMemo(() => [spot.image, ...(spot.gallery || [])].filter(Boolean) as string[], [spot.image, spot.gallery]);
  const animationClass = isExiting ? 'animate-view-close' : 'animate-view-open';
  const isTransport = spot.businessType === 'Transport';

  return (
    <>
      {/* Sticky Header */}
      <AnimatePresence>
          {showHeader && !isAnyModalOpen && (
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
                          onClick={() => onToggleFavorite(spot.id, 'spot')}
                          className="flex items-center justify-center active:scale-90 transition-all"
                      >
                          <span className={`material-symbols-outlined ${isFav ? 'fill-1 text-red-500' : 'text-zinc-900 dark:text-white'} text-2xl`}>favorite</span>
                      </button>
                  </div>
              </motion.div>
          )}
      </AnimatePresence>

      <ReservationModal
        isOpen={isReservationModalOpen}
        onClose={() => setIsReservationModalOpen(false)}
        onSubmit={handleReservationSubmit}
        businessName={spot.name}
        type={spot.businessType}
        maxGuests={spot.maxGuests}
        initialValues={existingBooking ? {
            date: existingBooking.date,
            time: existingBooking.time,
            guests: existingBooking.guests,
            notes: (existingBooking as any).notes || ''
        } : null}
        isEditing={!!existingBooking}
      />

      <ReviewModal 
        isOpen={isReviewModalOpen}
        onClose={() => setIsReviewModalOpen(false)}
        onSubmit={handleReviewSubmit}
        title={spot.name}
        initialRating={userReview?.rating}
        initialText={userReview?.content}
      />

      <AllReviewsModal
        isOpen={isAllReviewsOpen}
        onClose={() => {
            setIsAllReviewsOpen(false);
            setTargetReviewId(null);
            setSelectedReviewTopic(null);
        }}
        reviews={sortedReviews || []}
        title={spot.name}
        targetReviewId={targetReviewId}
        initialFilter={selectedReviewTopic}
      />

      {/* Review Detail Modal */}
      <ReviewDetailModal 
        isOpen={isReviewDetailOpen}
        onClose={() => setIsReviewDetailOpen(false)}
        review={selectedReview}
        onImageZoom={(img) => setReviewZoomImage(img)}
      />

      {/* Lightbox */}
      <Lightbox 
        images={allImages} 
        index={lightboxIndex} 
        onClose={() => setLightboxIndex(null)} 
      />

      {/* Full Screen Interactive Map Modal */}
      <AnimatePresence>
        {isMapOpen && spot.lat && spot.lng && (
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
              center={[spot.lat, spot.lng]} 
              zoom={15} 
              style={{ height: '100%', width: '100%' }}
              scrollWheelZoom={true}
              zoomControl={false}
              touchZoom={true}
              doubleClickZoom={true}
              attributionControl={false} 
            >
              <TileLayer url="https://mt0.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}" />
              <MapController position={{ lat: spot.lat, lng: spot.lng }} />
            </MapContainer>

            <div className="absolute bottom-10 left-0 right-0 px-6 flex justify-center pointer-events-none z-[6010]">
              <a 
                href={`https://www.google.com/maps/search/?api=1&query=${spot.lat},${spot.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="pointer-events-auto bg-white/90 dark:bg-black/80 backdrop-blur-xl px-6 py-4 rounded-[1.5rem] border border-black/5 dark:border-white/10 shadow-2xl flex items-center gap-3 active:scale-95 transition-all group"
              >
                <div className="size-8 bg-blue-500 rounded-full flex items-center justify-center text-white shadow-lg">
                  <span className="material-symbols-outlined text-sm">near_me</span>
                </div>
                <div className="text-left">
                  <p className="text-[10px] font-black uppercase tracking-widest text-zinc-500 dark:text-zinc-400">{t('tour_navigate') || 'Navigate'}</p>
                  <p className="text-sm font-bold text-zinc-900 dark:text-white group-hover:text-zinc-600 dark:group-hover:text-zinc-300 transition-colors">{t('tour_navigate_google_maps') || 'Open in Google Maps'}</p>
                </div>
                <span className="material-symbols-outlined text-zinc-400">open_in_new</span>
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className={`bg-white dark:bg-[#0C0C0E] min-h-screen text-zinc-900 dark:text-white font-sans relative overflow-hidden`}>
         <div className={`pb-32 ${animationClass} relative z-10`}>
             
             {/* HERO SECTION */}
             <div className="relative h-[45vh] w-full overflow-hidden rounded-b-2xl">
                <div 
                  ref={scrollRef} 
                  onScroll={handleCarouselScroll} 
                  className="flex h-full w-full overflow-x-auto snap-x snap-mandatory no-scrollbar cursor-pointer"
                >
                    {allImages.map((img, idx) => (
                      <div 
                        key={idx} 
                        className="h-full w-full flex-none snap-center relative overflow-hidden" 
                        onClick={() => setLightboxIndex(idx)}
                      >
                        <img 
                            src={img} 
                            className="w-full h-full object-cover"
                            alt={spot.name} 
                            referrerPolicy="no-referrer"
                        />
                      </div>
                    ))}
                </div>
                <Lightbox images={allImages} index={lightboxIndex} onClose={() => setLightboxIndex(null)} />

                {/* Image Indicator Dots */}
                {allImages.length > 1 && (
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
                )}
                
                {/* Header */}
                <div className={`absolute top-6 left-0 right-0 px-6 z-10 flex justify-between items-center transition-all duration-300 ${isAnyModalOpen ? 'opacity-0 pointer-events-none -translate-y-4' : 'opacity-100 translate-y-0'}`}>
                    <button onClick={handleBack} className="size-10 rounded-full bg-white/90 dark:bg-black/40 backdrop-blur-md flex items-center justify-center active:scale-90 transition-all hover:bg-white dark:hover:bg-black/60 shadow-lg">
                        <span className="material-symbols-outlined text-zinc-900 dark:text-white text-lg">arrow_back</span>
                    </button>
                    <div className="flex gap-3">
                        <button onClick={handleShare} className="size-10 rounded-full bg-white/90 dark:bg-black/40 backdrop-blur-md flex items-center justify-center active:scale-90 transition-all hover:bg-white dark:hover:bg-black/60 shadow-lg">
                            <span className="material-symbols-outlined text-zinc-900 dark:text-white text-lg">share</span>
                        </button>
                        <button 
                            onClick={() => onToggleFavorite(spot.id, 'spot')}
                            className="size-10 rounded-full bg-white/90 dark:bg-black/40 backdrop-blur-md flex items-center justify-center active:scale-90 transition-all hover:bg-white dark:hover:bg-black/60 shadow-lg"
                        >
                            <span className={`material-symbols-outlined ${isFav ? 'fill-1 text-red-500' : 'text-zinc-900 dark:text-white'} text-lg`}>favorite</span>
                        </button>
                    </div>
                </div>
            </div>
             <main className={`px-6 py-6 transition-opacity duration-300 space-y-6 ${lightboxIndex !== null ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
                
                {/* 1. Title & Header */}
                <section className="text-center flex flex-col items-center justify-center">
                    <h1 className="text-3xl font-black leading-tight mb-2 text-zinc-900 dark:text-white">{spot.name}</h1>
                    {(resolvedPropertyType || spot.city || spot.location) && (
                        <div className="flex flex-wrap items-center justify-center gap-y-1 gap-x-2 text-sm text-zinc-500">
                            {resolvedPropertyType && (
                                <span className="font-medium text-zinc-900 dark:text-white">{resolvedPropertyType}</span>
                            )}
                            {resolvedPropertyType && (spot.city || spot.location) && (
                                <span>&middot;</span>
                            )}
                            {(spot.city || spot.location) && (
                                <span>{spot.city || spot.location}</span>
                            )}
                        </div>
                    )}
                </section>

                {/* 2. Rating Banner */}
                {reviews.length > 0 && (
                    (spot?.bookedCount || 0) >= 5 ? (
                        <div className="border border-zinc-200 dark:border-white/10 rounded-2xl py-4 px-2 flex items-center justify-between text-center relative overflow-hidden bg-white dark:bg-white/5">
                            <div className="flex-1 flex flex-col items-center justify-center border-r border-zinc-200 dark:border-white/10">
                                <span className="text-lg font-black text-zinc-900 dark:text-white leading-none">{avgRating.toFixed(2)}</span>
                                <div className="flex text-zinc-900 dark:text-white mt-1">
                                    {[1,2,3,4,5].map(i => (
                                        <span key={i} className={`material-symbols-outlined text-[10px] ${i <= Math.round(avgRating) ? 'fill-1' : ''}`}>star</span>
                                    ))}
                                </div>
                            </div>
                            <div className="flex-[1.5] flex flex-col items-center justify-center text-center relative px-2">
                                <span className="material-symbols-outlined absolute left-1 -top-1 text-4xl text-zinc-200 dark:text-zinc-700 -z-10 rotate-[-20deg]">military_tech</span>
                                <span className="material-symbols-outlined absolute right-1 -top-1 text-4xl text-zinc-200 dark:text-zinc-700 -z-10 rotate-[20deg]">military_tech</span>
                                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-900 dark:text-white leading-none mb-0.5">Most</p>
                                <p className="text-xl font-serif italic font-black text-zinc-900 dark:text-white leading-none">Popular</p>
                            </div>
                            <div className="flex-1 flex flex-col items-center justify-center border-l border-zinc-200 dark:border-white/10 cursor-pointer active:opacity-50" onClick={() => setIsAllReviewsOpen(true)}>
                                <span className="text-lg font-black text-zinc-900 dark:text-white leading-none">{reviews.length}</span>
                                <span className="text-[9px] font-bold text-zinc-500 underline decoration-zinc-300 underline-offset-2 mt-1">Reviews</span>
                            </div>
                        </div>
                    ) : (
                        <div className="flex items-center gap-1.5 text-sm py-2">
                            <span className="material-symbols-outlined text-sm fill-1 text-zinc-900 dark:text-white">star</span>
                            <span className="font-bold text-zinc-900 dark:text-white">{avgRating.toFixed(1)}</span>
                            <span className="text-zinc-400 dark:text-zinc-600 mx-1">&middot;</span>
                            <button onClick={() => setIsAllReviewsOpen(true)} className="font-bold underline decoration-zinc-300 dark:decoration-zinc-700 underline-offset-4 hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors">
                                {reviews.length} reviews
                            </button>
                        </div>
                    )
                )}

                {/* 3. Host / Owner Profile */}
                <div className="border-y border-zinc-100 dark:border-white/5 py-6 mt-6">
                    <div className="flex items-center justify-between cursor-pointer group mb-6" onClick={() => onHostClick?.(spot.ownerId)}>
                        <div className="flex items-center gap-4">
                            <div className="relative">
                                <div className="size-11 rounded-full overflow-hidden bg-zinc-200 dark:bg-zinc-880 flex items-center justify-center">
                                    {isSyncing ? (
                                        <div className="w-full h-full bg-zinc-200 dark:bg-zinc-850 animate-pulse rounded-full" />
                                    ) : hostAvatar ? (
                                        <img src={hostAvatar} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                    ) : (
                                        <span className="material-symbols-outlined text-xl text-zinc-500">storefront</span>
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
                                            {hostName ? `Managed by ${hostName.split(' ')[0]}` : 'Managed by Partner'}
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
                            onChatClick?.(spot.ownerId);
                        }}
                        className="w-full py-3.5 bg-zinc-100 dark:bg-zinc-800/50 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white font-bold rounded-2xl border border-zinc-200 dark:border-white/5 flex items-center justify-center gap-2 active:scale-95 transition-all outline-none"
                    >
                        {t('tour_message_btn', { name: hostName ? hostName.split(' ')[0] : 'Partner' })}
                    </button>
                </div>

                {/* Restaurant Highlights */}
                {spot.highlights && spot.highlights.length > 0 && (
                    <section className="py-2">
                        <div className="flex overflow-x-auto gap-3 no-scrollbar -mx-6 px-6">
                            {spot.highlights.map((highlight, idx) => (
                                <div key={idx} className="flex-none px-4 py-2 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center gap-2">
                                    <span className="material-symbols-outlined text-amber-500 text-sm">auto_awesome</span>
                                    <span className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">{highlight}</span>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                {/* 4. Description */}
                <section>
                    <h3 className="font-semibold text-[22px] text-zinc-900 dark:text-white mb-4 tracking-tight">
                        {t('tour_description_label')}
                    </h3>
                    <div className="relative">
                        {spot.description ? (
                            <p 
                                className={`text-[16px] leading-7 text-zinc-700 dark:text-zinc-300 ${isFoodDrink ? 'text-lg leading-8' : 'line-clamp-[8]'}`}
                            >
                                {spot.description}
                            </p>
                        ) : (
                            <DescriptionSkeleton />
                        )}
                        {!isFoodDrink && spot.description && spot.description.length > 200 && (
                            <button 
                                onClick={() => setIsDescriptionModalOpen(true)}
                                className="mt-4 w-full py-3.5 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-xl text-[16px] font-semibold text-zinc-900 dark:text-white transition-colors"
                            >
                                Show more
                            </button>
                        )}
                    </div>
                </section>

                {/* THE MENU SECTION */}
                {(spot.businessType === 'Food & Drink' || spot.category === 'Dining' || spot.category === 'Cafes') && spot.offers && spot.offers.length > 0 && (
                    <section>
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="font-semibold text-[22px] text-zinc-900 dark:text-white tracking-tight">The Menu</h3>
                            <span className="text-xs font-bold text-amber-500 uppercase tracking-widest">{spot.offers.length} Dishes</span>
                        </div>
                        <div className="grid grid-cols-1 gap-4">
                            {spot.offers.map((dish) => (
                                <div key={dish.id} className="group p-4 rounded-[2rem] bg-white dark:bg-white/5 border border-zinc-200 dark:border-white/10 flex gap-4 shadow-sm hover:border-amber-500/30 transition-all">
                                    {dish.image && (
                                        <div className="size-24 rounded-2xl overflow-hidden flex-none bg-zinc-100 dark:bg-zinc-800">
                                            <img src={dish.image} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" alt={dish.title} />
                                        </div>
                                    )}
                                    <div className="flex-1 flex flex-col justify-between py-1">
                                        <div>
                                            <div className="flex justify-between items-start">
                                                <h4 className="font-bold text-zinc-900 dark:text-white group-hover:text-amber-500 transition-colors">{dish.title}</h4>
                                                <DynamicPriceDisplay priceGEL={dish.price} layout="inline" />
                                            </div>
                                            <p className="text-xs text-zinc-500 mt-1 line-clamp-2">{dish.description}</p>
                                        </div>
                                        {dish.dietaryTags && dish.dietaryTags.length > 0 && (
                                            <div className="flex flex-wrap gap-1.5 mt-2">
                                                {dish.dietaryTags.map((tag, i) => (
                                                    <span key={i} className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-white/10 text-[9px] font-bold text-zinc-600 dark:text-zinc-400 uppercase tracking-tighter">
                                                        {tag}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                <div className="h-px bg-zinc-100 dark:bg-zinc-800 w-full"></div>

                {/* 4.2 Ambiance/Atmosphere Section */}
                <section id="atmosphere" className="py-2">
                    <h2 className="text-xl font-black tracking-tight mb-4 text-zinc-900 dark:text-white">
                        {t('tour_atmosphere')}
                    </h2>
                    <div className="flex flex-wrap gap-2 mb-4">
                        {(spot.atmosphere_data?.tags && spot.atmosphere_data.tags.length > 0
                            ? spot.atmosphere_data.tags
                            : (spot.locationVibe ? String(spot.locationVibe).split(',').map(s => s.trim()) : ["Scenic", "Cozy", "Authentic"])
                        ).map((tag: string) => (
                            <span key={tag} className="px-3 py-1 bg-zinc-100 dark:bg-zinc-800 rounded-full text-[10px] font-bold text-zinc-600 dark:text-white border border-zinc-200 dark:border-white/5">
                                {tag}
                            </span>
                        ))}
                    </div>
                    <p className="text-zinc-600 dark:text-zinc-300 leading-relaxed text-lg break-words">
                        {spot.atmosphere_data?.description || (
                            spot.businessType === 'Food & Drink' 
                                ? `A lovely dining experience with a warm, welcoming vibe, exceptional hospitality, and an authentic local spirit.` 
                                : spot.businessType === 'Accommodation'
                                    ? `A cozy and peaceful getaway designed for comfort, relaxation, and memorable moments in a beautiful setting.`
                                    : `An extraordinary experience featuring remarkable hospitality, pristine atmosphere, and local charm.`
                        )}
                    </p>
                </section>
                <div className="h-px bg-zinc-100 dark:bg-zinc-800 w-full"></div>

                {/* 4.5 Reviews (Moved below Description) */}
                <section>
                    <div className="flex overflow-x-auto gap-2 no-scrollbar pb-6 -mx-6 px-6">
                        {[
                            "cleanliness", "check-in", "hospitality", "view", 
                            "location", "accuracy", "value", "comfort", "access"
                        ].map(topic => (
                            <button
                                key={topic}
                                onClick={() => {
                                    setSelectedReviewTopic(topic);
                                    setIsAllReviewsOpen(true);
                                }}
                                className="px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-colors capitalize bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                            >
                                {topic}
                            </button>
                        ))}
                    </div>
                    {sortedReviews === undefined ? (
                        <ReviewsSkeleton />
                    ) : sortedReviews.length === 1 ? (
                        <div className="w-full flex justify-center pb-6">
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
                                                    <div className="size-11 rounded-full bg-zinc-900 dark:bg-zinc-100 flex items-center justify-center text-white dark:text-zinc-900 font-semibold text-base overflow-hidden shrink-0 border border-black/5 dark:border-white/5">
                                                        {rev.userAvatar ? (
                                                            <img src={rev.userAvatar} className="w-full h-full object-cover" alt={rev.userName} />
                                                        ) : (
                                                            rev.userName.charAt(0).toUpperCase()
                                                        )}
                                                    </div>
                                                    <div>
                                                        <p className="text-[16px] font-semibold text-zinc-900 dark:text-white leading-tight">{rev.userName}</p>
                                                        <div className="flex items-center gap-1 mt-1 text-[12px] text-zinc-900 dark:text-white">
                                                            <div className="flex">
                                                                {[...Array(5)].map((_, i) => (
                                                                    <span key={i} className={`material-symbols-outlined text-[12px] ${i < rev.rating ? 'fill-1 text-amber-400' : 'text-zinc-300 dark:text-zinc-600'}`}>star</span>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                                {reviewImage && (
                                                    <div className="size-14 rounded-2xl overflow-hidden border border-zinc-200 dark:border-white/10 shrink-0 group-hover:scale-105 transition-transform">
                                                        <img src={reviewImage} className="w-full h-full object-cover" alt="Review media" />
                                                    </div>
                                                )}
                                            </div>
                                            
                                            <p className="text-[15px] leading-relaxed text-zinc-800 dark:text-zinc-200 line-clamp-4 font-medium">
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
                    ) : sortedReviews.length > 1 ? (
                        <div className="flex overflow-x-auto gap-4 no-scrollbar pb-6 -mx-6 px-6 snap-x scroll-pl-6 items-stretch justify-start md:justify-center">
                            {sortedReviews.slice(0, 8).map(rev => {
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
                                                    <div className="size-11 rounded-full bg-zinc-900 dark:bg-zinc-100 flex items-center justify-center text-white dark:text-zinc-900 font-semibold text-base overflow-hidden shrink-0 border border-black/5 dark:border-white/5">
                                                        {rev.userAvatar ? (
                                                            <img src={rev.userAvatar} className="w-full h-full object-cover" alt={rev.userName} />
                                                        ) : (
                                                            rev.userName.charAt(0).toUpperCase()
                                                        )}
                                                    </div>
                                                    <div>
                                                        <p className="text-[16px] font-semibold text-zinc-900 dark:text-white leading-tight">{rev.userName}</p>
                                                        <div className="flex items-center gap-1 mt-1 text-[12px] text-zinc-900 dark:text-white">
                                                            <div className="flex">
                                                                {[...Array(5)].map((_, i) => (
                                                                    <span key={i} className={`material-symbols-outlined text-[12px] ${i < rev.rating ? 'fill-1 text-amber-400' : 'text-zinc-300 dark:text-zinc-600'}`}>star</span>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                                {reviewImage && (
                                                    <div className="size-14 rounded-2xl overflow-hidden border border-zinc-200 dark:border-white/10 shrink-0 group-hover:scale-105 transition-transform">
                                                        <img src={reviewImage} className="w-full h-full object-cover" alt="Review media" />
                                                    </div>
                                                )}
                                            </div>
                                            
                                            <p className="text-[15px] leading-relaxed text-zinc-800 dark:text-zinc-200 line-clamp-4 font-medium">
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
                        <p className="text-[16px] text-zinc-500">{t('tour_no_reviews')}</p>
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
                        className="mt-3 w-full py-3.5 border border-zinc-900 dark:border-white rounded-xl text-[16px] font-semibold text-zinc-900 dark:text-white hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors"
                    >
                        {userReview ? 'Edit your review' : 'Write a review'}
                    </button>
                </section>

                <div className="h-px bg-zinc-100 dark:bg-zinc-800 w-full"></div>

                {/* 5. Amenities / Features */}
                {spot.amenities && spot.amenities.length > 0 && (
                    <>
                        <section>
                            <h3 className="font-semibold text-[22px] text-zinc-900 dark:text-white mb-6 tracking-tight">
                                {isHotel ? 'Amenities' : isFoodDrink ? 'The Atmosphere' : 'What to expect'}
                            </h3>
                            <div className="space-y-5">
                                {spot.amenities.slice(0, 6).map((am, i) => (
                                    <div key={i} className="flex items-center gap-4 text-zinc-900 dark:text-white">
                                        <div className="text-zinc-900 dark:text-white opacity-80">
                                            {getAmenityIcon(am)}
                                        </div>
                                        <span className="text-[16px] font-normal">{am}</span>
                                    </div>
                                ))}
                            </div>
                            {spot.amenities.length > 6 && (
                                <button 
                                    onClick={() => setIsAmenitiesModalOpen(true)}
                                    className="w-full mt-8 py-3.5 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-xl text-[16px] font-semibold text-zinc-900 dark:text-white transition-colors"
                                >
                                    Show all {spot.amenities.length} amenities
                                </button>
                            )}
                        </section>
                        <div className="h-px bg-zinc-100 dark:bg-zinc-800 w-full mt-8"></div>
                    </>
                )}

                <GuestPolicies spot={spot} onOpenChange={setIsPolicyModalOpen} />
                <div className="h-px bg-zinc-100 dark:bg-zinc-800 w-full"></div>

                {/* 6. Map Section */}
                {spot.lat && spot.lng && (
                    <>
                        <section>
                            <h3 className="font-bold text-lg text-zinc-900 dark:text-white mb-3">
                                {spot.businessType === 'Accommodation' || spot.category === 'Stay'
                                    ? (language === 'ka' ? 'სასტუმროს ლოკაცია' : language === 'ru' ? 'Местоположение отеля' : "Where you'll stay")
                                    : spot.businessType === 'Food & Drink' || spot.category === 'Dining'
                                      ? (language === 'ka' ? 'რესტორნის ლოკაცია' : language === 'ru' ? 'Местоположение заведения' : "Where you'll dine")
                                      : (language === 'ka' ? 'ლოკაცია' : language === 'ru' ? 'Местоположение' : "Where you'll be")}
                            </h3>
                            <div 
                                onClick={() => setIsMapOpen(true)}
                                className="block h-[450px] w-full rounded-2xl overflow-hidden relative z-0 border border-zinc-200 dark:border-white/10 group cursor-pointer"
                            >
                                <div className="absolute inset-0 z-10 cursor-pointer bg-transparent" />
                                <MapContainer 
                                    center={[spot.lat, spot.lng]} 
                                    zoom={14} 
                                    style={{ height: '100%', width: '100%' }}
                                    dragging={false}
                                    scrollWheelZoom={false}
                                    zoomControl={false}
                                    doubleClickZoom={false}
                                    attributionControl={false}
                                >
                                    <TileLayer url="https://mt0.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}" />
                                    <MapController position={{ lat: spot.lat, lng: spot.lng }} />
                                </MapContainer>
                                <button 
                                    className="absolute top-3 right-3 z-[400] size-8 rounded-full bg-white shadow-md flex items-center justify-center text-zinc-900 active:scale-95 transition-transform"
                                >
                                    <span className="material-symbols-outlined text-lg">open_in_full</span>
                                </button>
                            </div>
                            <p className="text-xs font-bold text-zinc-900 dark:text-white mt-3">{spot.location || spot.city}</p>
                            <p className="text-xs text-zinc-500 mt-0.5">{t('tour_exact_location') || 'Exact location provided after booking'}</p>
                        </section>
                        <div className="h-px bg-zinc-100 dark:bg-zinc-800 w-full"></div>
                    </>
                )}

                {/* 7. Offers Section OR Fleet Section */}
                {isTransport ? (
                    fleet.length > 0 && (
                        <>
                            <section>
                                <h3 className="font-bold text-lg text-zinc-900 dark:text-white mb-3">Our Fleet</h3>
                                <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
                                    {fleet.map((vehicle, idx) => (
                                        <div key={idx} className="min-w-[200px] p-3 rounded-2xl bg-zinc-50 dark:bg-white/5 border border-zinc-200 dark:border-white/10 shadow-sm relative overflow-hidden group">
                                            <div className="h-28 rounded-xl overflow-hidden mb-3 relative">
                                                <img src={vehicle.photos?.[0]} className="w-full h-full object-cover" />
                                                <div className="absolute top-2 left-2 bg-black/60 backdrop-blur-md px-2 py-1 rounded text-[8px] font-black uppercase text-white tracking-widest">{vehicle.vehicle_type}</div>
                                            </div>
                                            <h4 className="font-bold text-white text-sm mb-1">{vehicle.vehicle_make} {vehicle.vehicle_model}</h4>
                                            <div className="flex items-center gap-2 text-zinc-500 text-xs">
                                                <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[10px]">group</span>{vehicle.capacity_pax}</span>
                                                <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[10px]">luggage</span>{vehicle.capacity_luggage}</span>
                                            </div>
                                            <DynamicPriceDisplay priceGEL={vehicle.pricing?.base_price || 0} layout="small" prefix="From " className="mt-2" />
                                        </div>
                                    ))}
                                </div>
                            </section>
                            <div className="h-px bg-zinc-100 dark:bg-zinc-800 w-full"></div>
                        </>
                    )
                ) : (
                    spot.offers && spot.offers.length > 0 && (
                        <>
                            <section>
                                <h3 className="font-bold text-lg text-zinc-900 dark:text-white mb-3">Special Offers</h3>
                                <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
                                    {spot.offers.map((offer, idx) => (
                                        <div key={idx} className="min-w-[140px] p-3 rounded-2xl bg-zinc-50 dark:bg-white/5 border border-zinc-200 dark:border-white/10 flex flex-col justify-center shadow-sm relative overflow-hidden group">
                                            <div className="absolute top-0 right-0 p-2 opacity-10">
                                                <span className="material-symbols-outlined text-4xl">local_offer</span>
                                            </div>
                                            <p className="text-[10px] font-black uppercase tracking-widest text-zinc-500 mb-1 truncate">
                                                {offer.title}
                                            </p>
                                            <DynamicPriceDisplay priceGEL={offer.price} layout="inline" />
                                            {offer.originalPrice && (
                                                <p className="text-[10px] font-bold text-zinc-400 line-through">
                                                    ₾{offer.originalPrice}
                                                </p>
                                            )}
                                            <button 
                                                onClick={() => onPurchaseVoucher?.(spot.id, offer)}
                                                className="mt-2 w-full py-1.5 bg-primary text-white rounded-lg text-[9px] font-black uppercase tracking-widest active:scale-95 transition-all"
                                            >
                                                Get Offer
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </section>
                            <div className="h-px bg-zinc-100 dark:bg-zinc-800 w-full"></div>
                        </>
                    )
                )}

             </main>
         </div>

          {/* HOTEL BOOKING MODAL */}
          <AnimatePresence>
             {isHotelBookingOpen && (
                <>
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setIsHotelBookingOpen(false)}
                        className="fixed inset-0 z-[6000] bg-black/60 backdrop-blur-sm"
                    />
                    <motion.div
                        initial={{ y: '100%' }}
                        animate={{ y: 0 }}
                        exit={{ y: '100%' }}
                        transition={{ type: 'spring', damping: 30, stiffness: 300 }}
                        className="fixed inset-0 z-[6001] bg-white dark:bg-zinc-950 flex flex-col shadow-2xl overflow-hidden"
                    >
                        <div className="sticky top-0 bg-white dark:bg-zinc-950 px-6 pt-12 pb-4 flex items-center justify-between border-b border-zinc-100 dark:border-white/5">
                            <h3 className="text-lg font-black uppercase tracking-widest ml-6">Select Dates & Guests</h3>
                            <button 
                                onClick={() => setIsHotelBookingOpen(false)} 
                                className="p-2 mr-4 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-900 dark:text-white transition-colors"
                            >
                                <X className="size-6" />
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-6 space-y-8">
                            <div className="max-w-2xl mx-auto space-y-10">
                                <section className="space-y-6">
                                    <h4 className="text-sm font-black uppercase tracking-widest text-zinc-500">1. Select Dates</h4>
                                    <BookingCalendar 
                                        startDate={startDate}
                                        endDate={endDate}
                                        onChange={(s, e) => {
                                            setStartDate(s);
                                            setEndDate(e);
                                        }}
                                        blockedDates={blockedDates}
                                    />
                                </section>

                                <section className="space-y-6">
                                    <h4 className="text-sm font-black uppercase tracking-widest text-zinc-500">2. Number of Guests</h4>
                                    <GuestSelector 
                                        adults={adults}
                                        children={children}
                                        maxGuests={spot.maxGuests || 10}
                                        onChange={(a, c) => {
                                            setAdults(a);
                                            setChildren(c);
                                        }}
                                    />
                                </section>

                                {startDate && endDate && (
                                    <motion.div 
                                        initial={{ opacity: 0, scale: 0.95 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        className="bg-zinc-50 dark:bg-white/5 border border-zinc-200 dark:border-white/10 rounded-[2.5rem] p-8 space-y-6"
                                    >
                                        <div className="flex justify-between items-center">
                                            <span className="text-zinc-500 font-medium">
                                                ${spot.pricePerNight} x {differenceInDays(endDate, startDate)} nights
                                            </span>
                                            <span className="text-xl font-bold text-zinc-900 dark:text-white">
                                                ${(spot.pricePerNight || 0) * differenceInDays(endDate, startDate)}
                                            </span>
                                        </div>
                                        <div className="pt-6 border-t border-zinc-200 dark:border-white/10 flex justify-between items-center">
                                            <span className="text-sm font-black uppercase tracking-widest text-zinc-900 dark:text-white">Total Estimate</span>
                                            <span className="text-3xl font-black text-primary">
                                                ${(spot.pricePerNight || 0) * differenceInDays(endDate, startDate)}
                                            </span>
                                        </div>
                                    </motion.div>
                                )}
                            </div>
                        </div>
                        <div className="p-6 bg-white dark:bg-zinc-900 border-t border-zinc-200 dark:border-white/5">
                            <button 
                                onClick={() => {
                                    setIsHotelBookingOpen(false);
                                    setIsCheckoutOpen(true);
                                }}
                                disabled={!startDate || !endDate}
                                className={`w-full h-16 rounded-2xl font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-3 ${!startDate || !endDate ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-400 cursor-not-allowed' : 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 shadow-sm hover:bg-zinc-50 dark:hover:bg-zinc-800 active:scale-95'}`}
                            >
                                <span>{spot.instantBooking ? 'Book Now' : 'Request to Book'}</span>
                                <ChevronRight size={20} />
                            </button>
                        </div>
                    </motion.div>
                </>
             )}
          </AnimatePresence>

         {/* AMENITIES MODAL */}
         <AnimatePresence>
            {isAmenitiesModalOpen && (
                <>
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setIsAmenitiesModalOpen(false)}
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
                                onClick={() => setIsAmenitiesModalOpen(false)} 
                                className="p-2 -mr-2 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-900 dark:text-white transition-colors"
                            >
                                <X className="size-6" />
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-8 pt-6">
                            <div className="max-w-3xl mx-auto">
                                <div className="space-y-6">
                                    {spot.amenities.map((am, i) => (
                                        <div key={i} className="flex items-center gap-4 text-zinc-900 dark:text-white border-b border-zinc-100 dark:border-white/5 pb-6">
                                            <div className="text-zinc-900 dark:text-white opacity-80">
                                                {getAmenityIcon(am)}
                                            </div>
                                            <span className="text-lg">{am}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </>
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
                                <h3 className="font-semibold text-[26px] text-zinc-900 dark:text-white mb-6 tracking-tight">
                                    {t('tour_description_label')}
                                </h3>
                                {spot.description ? (
                                    <p className="text-[18px] leading-relaxed text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap">
                                        {spot.description}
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

          {/* FIXED BOTTOM BAR */}
         {!isPolicyModalOpen && lightboxIndex === null && (
           <div className={`fixed bottom-0 left-0 right-0 p-4 bg-white/80 dark:bg-[#0C0C0E]/80 backdrop-blur-xl border-t border-black/5 dark:border-white/10 flex items-center justify-between z-[60] ${animationClass}`}>
              <div className="flex flex-col justify-center">
                  <div className="flex items-baseline gap-1">
                      {isBoutiqueStay ? (
                          <DynamicPriceDisplay priceGEL={spot.basePrice || spot.pricePerNight || 0} layout="detail-bottom" suffix=" / night" />
                      ) : isGastro ? (
                          <span className="text-base font-extrabold text-black dark:text-white tracking-tight">
                              {getPriceCategoryLabel(spot.priceRange || 2)}
                          </span>
                      ) : isHotel && (spot.basePrice || spot.pricePerNight) ? (
                          <DynamicPriceDisplay priceGEL={spot.basePrice || spot.pricePerNight || 0} layout="detail-bottom" suffix=" / night" />
                      ) : isTransport ? (
                          <span className="text-base font-extrabold text-black dark:text-white tracking-tight">Available 24/7</span>
                      ) : spot.basePrice || spot.priceGEL || spot.price ? (
                          <DynamicPriceDisplay priceGEL={spot.basePrice || spot.priceGEL || spot.price} layout="detail-bottom" suffix=" / booking" />
                      ) : (
                          <span className="text-base font-extrabold text-black dark:text-white tracking-tight">{spot.openingHours || 'Open Now'}</span>
                      )}
                  </div>
                  
                  {existingBooking ? (
                      <p className="text-[11px] font-black text-black dark:text-white uppercase tracking-wider flex items-center gap-1 mt-1">
                          <span className="material-symbols-outlined text-[12px] text-black dark:text-white">check_circle</span>
                          Reserved
                      </p>
                  ) : (
                      <p className="text-[11px] font-semibold text-black/50 dark:text-white/40 flex items-center gap-1 mt-0.5 whitespace-nowrap">
                          {isBoutiqueStay || isHotel ? (
                              <>
                                  <span>{spot.city || spot.location?.split(',')[0].trim() || 'Location'}</span>
                                  <span className="text-black/20 dark:text-white/20">•</span>
                                  <span>{resolvedPropertyType || 'Boutique Stay'}</span>
                              </>
                          ) : isGastro ? (
                             <>
                                <span className={spot.isOpen ? "text-black dark:text-white font-bold" : "text-black/40 dark:text-white/40 font-bold"}>
                                    {spot.isOpen ? 'Open Now' : 'Currently Closed'}
                                </span>
                                <span className="text-black/10 dark:text-white/10">•</span>
                                <span>{spot.location?.split(',')[0].trim() || 'Restaurant'}</span>
                             </>
                          ) : (
                              <>
                                  {avgRating > 0 ? (
                                      <span className="text-black dark:text-white font-bold flex items-center gap-0.5">
                                          ★ {avgRating.toFixed(1)}
                                      </span>
                                  ) : (
                                      <span className="material-symbols-outlined text-[13px] text-black/40 dark:text-white/40">info</span>
                                  )}
                                  <span className="text-black/10 dark:text-white/10">•</span>
                                  <span>{spot.location ? spot.location.split(',')[0].trim() : 'Stay'}</span>
                                  <span className="text-black/10 dark:text-white/10">•</span>
                                  <span>{spot.isOpen ? 'Open' : 'Closed'}</span>
                              </>
                          )}
                      </p>
                  )}
              </div>
              
              {/* Action Buttons Logic */}
              {existingBooking ? (
                   <button 
                      onClick={() => setIsReservationModalOpen(true)}
                      className="px-6 py-2.5 bg-black/5 dark:bg-white/10 text-black dark:text-white rounded-full text-sm font-semibold active:scale-95 transition-all flex items-center gap-2"
                   >
                      <span>Manage</span>
                   </button>
               ) : (
                  <Button 
                      loading={isBookingSubmitting}
                      onClick={() => {
                          if (isTransport) setIsTransferWizardOpen(true);
                          else if (isFoodDrink) {
                              if (onBook) onBook(spot.id);
                          }
                          else if (isHotel) {
                              if (onBook) onBook(spot.id);
                              else setIsHotelBookingOpen(true);
                          }
                          else setIsReservationModalOpen(true);
                      }}
                      className="bg-white text-zinc-900 border border-zinc-200 dark:border-white/10 px-8 py-3 rounded-full font-bold active:scale-95 transition-all outline-none text-sm shadow-sm hover:bg-zinc-50 dark:hover:bg-zinc-200 flex items-center justify-center"
                  >
                      {isTransport ? 'Request Ride' : 'Book'}
                  </Button>
              )}
           </div>
          )}
       </div>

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
    </>
  );
});

export default PartnerDetail;
