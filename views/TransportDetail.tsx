import React, { useState, useRef, useEffect, useMemo } from 'react';
import { X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from '../supabase';
import { Booking, UserRole, Review } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { DynamicPriceDisplay } from '../components/DynamicPriceDisplay';
import { FALLBACK_IMAGE } from '../constants';
import { Lightbox } from '../components/Lightbox';
import ReviewModal from '../components/ReviewModal';
import AllReviewsModal from '../components/AllReviewsModal';
import BeforeYouBook from '../components/BeforeYouBook';
import { ChevronRight, Star, Verified, Users, Luggage, Wifi, MapPin, Info } from 'lucide-react';

interface TransportDetailProps {
  booking: Booking;
  onBack: () => void;
  onChatClick?: (id: string) => void;
  onBookTransfer?: (vehicleId: string) => void;
  currentUserId?: string;
  userRole?: UserRole;
}

const AMENITY_DETAILS: Record<string, { label: string; icon: string }> = {
  // Group 1: VEHICLE HIGHLIGHTS
  'Panoramic Roof': { label: 'Panoramic Roof', icon: 'wb_sunny' },
  'Leather Interior': { label: 'Leather Interior', icon: 'airline_seat_recline_extra' },
  'Large Trunk Space': { label: 'Large Trunk', icon: 'luggage' },
  // Group 2: IN-CAR AMENITIES
  'Wi-Fi': { label: 'Free Wi-Fi', icon: 'wifi' },
  'wifi': { label: 'Free Wi-Fi', icon: 'wifi' },
  'AC': { label: 'Air Conditioning', icon: 'air' },
  'ac': { label: 'Air Conditioning', icon: 'air' },
  'Water': { label: 'Bottled Water', icon: 'local_drink' },
  // Group 3: PROFESSIONAL SERVICE
  'English Speaking': { label: 'English', icon: 'translate' },
  'Luggage Assistance': { label: 'Luggage Asst.', icon: 'front_loader' },
  'Umbrella Available': { label: 'Umbrella', icon: 'umbrella' },
  'Child Seat': { label: 'Child Seat', icon: 'child_care' },
  'Pet Friendly': { label: 'Pet Friendly', icon: 'pets' },
};

const transportCache = new Map<string, any>();

const TransportDetail: React.FC<TransportDetailProps> = ({ booking, onBack, onChatClick, onBookTransfer, currentUserId, userRole }) => {
  const { t } = useLanguage();
  const [listing, setListing] = useState<any>(transportCache.get(booking.transportListingId || booking.id) || null);
  const [loading, setLoading] = useState(!listing);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [isExiting, setIsExiting] = useState(false);
  
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [isAllReviewsOpen, setIsAllReviewsOpen] = useState(false);
  const [targetReviewId, setTargetReviewId] = useState<string | null>(null);
  const [avgRating, setAvgRating] = useState(0);
  const [isDescriptionModalOpen, setIsDescriptionModalOpen] = useState(false);
  const [userReview, setUserReview] = useState<Review | null>(null);
  const [showHeader, setShowHeader] = useState(false);
  const [lastScrollY, setLastScrollY] = useState(0);

  const [hostJoinedDate, setHostJoinedDate] = useState<string | null>(null);
  const [hostName, setHostName] = useState<string | null>(null);
  const [hostAvatar, setHostAvatar] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchListing = async () => {
      const cacheKey = booking.transportListingId || booking.id;
      if (!transportCache.has(cacheKey)) {
        setLoading(true);
      }
      
      let query = supabase.from('tours').select('id, guide_id, driver_id, company_id, title, description, price, status, max_participants, image, gallery, amenities, vehicle_type, vehicle_model, vehicle_description, city, region, category, listing_category, cancellation_policy, luggage_quantity, availability_data, tasting_flight');
      if (booking.transportListingId) {
          query = query.eq('id', booking.transportListingId);
      } else if (booking.guideId) {
          query = query.eq('guide_id', booking.guideId).eq('category', 'Transport');
      } else if (booking.companyId) {
          query = query.eq('company_id', booking.companyId).eq('category', 'Transport');
      } else if (booking.tourId) {
          query = query.eq('id', booking.tourId);
      } else {
          query = query.eq('id', booking.id);
      }
      
      const { data, error } = await query.limit(1).maybeSingle();

      if (data) {
        const backup = data.tasting_flight && typeof data.tasting_flight === 'object' ? data.tasting_flight : {};
        const normalizedData = {
          ...data,
          ...backup,
          id: data.id,
          // Re-serialize correctly
          amenities: backup.amenities || data.amenities || [],
          gallery: backup.gallery || data.gallery || (data.image ? [data.image] : []),
          pricing: backup.pricing || { base_price: data.price || 0 },
          vehicle_make: backup.vehicle_make || '',
          vehicle_model: data.vehicle_model || backup.vehicle_model || '',
          capacity_pax: backup.capacity_pax || data.max_participants || 4,
          capacity_luggage: backup.capacity_luggage || data.luggage_quantity || 0,
          description: data.description || backup.description || data.vehicle_description || backup.vehicle_description || '',
        };
        setListing(normalizedData);
        transportCache.set(cacheKey, normalizedData);
        
        // Fetch host info
        const hostId = data.guide_id || data.driver_id || data.company_id;
        if (hostId) {
            const { data: hostData } = await supabase.from('users').select('created_at, full_name, avatar_url').eq('id', hostId).single();
            if (hostData) {
                setHostJoinedDate(hostData.created_at);
                setHostName(hostData.full_name);
                setHostAvatar(hostData.avatar_url);
            }
        }

        // Fetch reviews
        if (data.id) {
            const { data: reviewsData } = await supabase.from('reviews').select(`
                *,
                user:user_id (
                    full_name,
                    avatar_url
                )
            `).eq('tour_id', data.id).order('created_at', { ascending: false }); // Using tour_id for transport reviews for now or transport_id if it exists
            
            if (reviewsData) {
                setReviews(reviewsData as any);
                if (reviewsData.length > 0) {
                    const sum = reviewsData.reduce((acc, rev) => acc + rev.rating, 0);
                    setAvgRating(sum / reviewsData.length);
                }
                if (currentUserId) {
                    const existing = reviewsData.find(r => r.user_id === currentUserId);
                    if (existing) setUserReview(existing as any);
                }
            }
        }
      }
      setLoading(false);
    };

    fetchListing();
  }, [booking.transportListingId, booking.guideId, booking.companyId, booking.tourId, booking.id, currentUserId]);

  useEffect(() => {
      const handleScroll = () => {
          if (!scrollRef.current) return;
          const currentScrollY = scrollRef.current.scrollTop;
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

      const scrollEl = scrollRef.current;
      if (scrollEl) {
          scrollEl.addEventListener('scroll', handleScroll, { passive: true });
      }
      return () => {
          if (scrollEl) scrollEl.removeEventListener('scroll', handleScroll);
      };
  }, [lastScrollY]);

  const handleClose = () => {
      setIsExiting(true);
      setTimeout(onBack, 300);
  };

  const handleCarouselScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const container = e.currentTarget;
    const width = container.offsetWidth;
    if (width > 0) {
      const index = Math.round(container.scrollLeft / width);
      if (index !== activeImageIndex) setActiveImageIndex(index);
    }
  };

  if (loading) return (
    <div className="fixed inset-0 z-[5000] bg-zinc-50 dark:bg-zinc-950 flex items-center justify-center">
        <div className="size-8 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  const images = useMemo(() => listing?.photos?.length > 0 ? listing.photos : [booking.image || FALLBACK_IMAGE], [listing?.photos, booking.image]);

  const mockTourForBeforeYouBook = useMemo(() => {
    if (!listing) return null;
    return {
      ...listing,
      id: listing.id,
      title: listing.vehicle_make + ' ' + listing.vehicle_model,
      description: listing.description,
      maxParticipants: listing.capacity_pax,
      duration: 'Transfer',
      category: 'Transport',
      cancellationPolicy: listing.cancellation_policy || 'Flexible',
      luggageQuantity: listing.capacity_luggage,
      luggageType: 'standard',
      comfortFeatures: listing.amenities || [],
      languages: listing.languages || ['English', 'Georgian'],
      guideRole: UserRole.DRIVER,
      meetingPoint: booking.meetingPoint || 'Designated Meeting Point'
    } as any;
  }, [listing, booking.meetingPoint]);

  return (
    <div className={`fixed inset-0 z-[5000] bg-zinc-50 dark:bg-zinc-950 flex flex-col font-sans transition-transform duration-300 ${isExiting ? 'translate-y-full' : 'translate-y-0'}`}>
        
        {/* Sticky Header */}
        <div className={`fixed top-0 left-0 right-0 h-16 bg-white dark:bg-[#09090b] border-b border-zinc-200 dark:border-white/5 z-50 flex items-center justify-between px-4 transition-transform duration-300 ${showHeader ? 'translate-y-0' : '-translate-y-full'}`}>
            <button onClick={handleClose} className="size-10 rounded-full flex items-center justify-center text-zinc-900 dark:text-white active:scale-95 transition-all">
                <span className="material-symbols-outlined text-xl">arrow_back</span>
            </button>
            <div className="flex items-center gap-3">
                <button className="size-10 rounded-full flex items-center justify-center text-zinc-900 dark:text-white active:scale-95 transition-all">
                    <span className="material-symbols-outlined text-xl">share</span>
                </button>
            </div>
        </div>

        {/* Header Controls (Transparent) */}
        <div className="absolute top-0 left-0 right-0 p-4 flex justify-between items-center z-40 pointer-events-none">
            <button 
                onClick={handleClose}
                className="size-10 rounded-full bg-black/20 backdrop-blur-md flex items-center justify-center text-white active:scale-90 transition-all border border-white/10 pointer-events-auto"
            >
                <span className="material-symbols-outlined text-xl">arrow_back</span>
            </button>
            <div className="flex gap-2 pointer-events-auto">
                <button className="size-10 rounded-full bg-black/20 backdrop-blur-md flex items-center justify-center text-white active:scale-90 border border-white/10">
                    <span className="material-symbols-outlined text-xl">share</span>
                </button>
            </div>
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto no-scrollbar pb-32">
            {/* Hero Carousel */}
            <div className="relative h-[55vh] w-full bg-zinc-200 dark:bg-zinc-800 rounded-b-2xl overflow-hidden">
                <div 
                    onScroll={handleCarouselScroll}
                    className="flex h-full w-full overflow-x-auto snap-x snap-mandatory no-scrollbar"
                >
                    {images.map((img: string, idx: number) => (
                        <motion.div 
                            key={idx} 
                            layoutId={`transport-container-${listing?.id}-${idx}`}
                            onClick={() => setLightboxIndex(idx)} 
                            className="h-full w-full flex-none snap-center relative cursor-pointer"
                        >
                            <motion.img 
                                layoutId={`transport-image-${listing?.id}-${idx}`}
                                src={img} 
                                className="w-full h-full object-cover" 
                                alt="Vehicle" 
                            />
                        </motion.div>
                    ))}
                </div>
                <Lightbox images={images} index={lightboxIndex} onClose={() => setLightboxIndex(null)} />
                
                {/* Image Indicator Dots */}
                {images.length > 1 && (
                    <div className="absolute bottom-12 left-1/2 -translate-x-1/2 flex items-center justify-center px-2.5 py-1.5 bg-black/40 backdrop-blur-md rounded-full pointer-events-none z-10">
                        <div className={`${images.length > 3 ? 'w-[36px] overflow-hidden' : ''}`}>
                            <div 
                                className="flex items-center gap-1.5 transition-transform duration-300 ease-in-out"
                                style={{
                                    transform: images.length > 3 
                                        ? `translateX(-${Math.max(0, Math.min(images.length - 3, activeImageIndex - 1)) * 14}px)` 
                                        : 'none'
                                }}
                            >
                                {images.map((_: any, i: number) => (
                                    <div 
                                        key={i} 
                                        className={`w-2 h-2 flex-shrink-0 rounded-full transition-all duration-300 ${
                                            i === activeImageIndex 
                                                ? 'bg-white' 
                                                : 'bg-white/40'
                                        }`}
                                    />
                                ))}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Content */}
            <div className="px-5 pt-6 -mt-8 relative z-10 bg-zinc-50 dark:bg-zinc-950 rounded-t-[2rem]">
                <h1 className="text-[28px] font-black text-zinc-900 dark:text-white leading-[1.1] mb-4 tracking-tight">
                    {listing ? `${listing.vehicle_make} ${listing.vehicle_model}` : booking.title}
                </h1>

                {/* Amenities Grid */}
                {listing?.amenities && listing.amenities.length > 0 && (
                    <div className="grid grid-cols-4 gap-y-5 gap-x-2 py-6 border-y border-zinc-200 dark:border-white/5 my-6">
                        {listing.amenities.map((item: string) => {
                            const details = AMENITY_DETAILS[item] || { label: item, icon: 'check_circle' };
                            return (
                                <div key={item} className="flex flex-col items-center text-center gap-1.5 group">
                                    <div className="w-10 h-10 rounded-full border border-zinc-200 dark:border-white/10 flex items-center justify-center text-zinc-800 dark:text-zinc-200 bg-white dark:bg-zinc-900 shadow-sm transition-transform group-hover:scale-105">
                                        <span 
                                            className="material-symbols-outlined text-lg text-zinc-900 dark:text-white"
                                            style={{ fontVariationSettings: "'wght' 200" }}
                                        >
                                            {details.icon}
                                        </span>
                                    </div>
                                    <span className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 tracking-tight leading-tight max-w-[75px] truncate">
                                        {details.label}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Host Profile Section - General Guide Style */}
                <div className="border-y border-zinc-200 dark:border-white/5 py-6 mt-6 mb-6">
                    <div 
                        className="flex items-center justify-between cursor-pointer group mb-6" 
                        onClick={() => (booking.guideId || booking.companyId) && onChatClick?.(booking.guideId || booking.companyId!)}
                    >
                        <div className="flex items-center gap-4">
                            <div className="relative">
                                <div className="size-11 rounded-full overflow-hidden bg-zinc-200 dark:bg-zinc-800 border-2 border-white dark:border-zinc-900 shadow-md">
                                    <img 
                                        src={hostAvatar || FALLBACK_IMAGE} 
                                        alt={hostName || 'Driver'} 
                                        className="w-full h-full object-cover" 
                                    />
                                </div>
                                <div className="absolute -bottom-1 -right-1 bg-white dark:bg-black text-primary size-5 rounded-full flex items-center justify-center border-2 border-white dark:border-zinc-900">
                                    <Verified className="size-3" />
                                </div>
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-zinc-900 dark:text-white tracking-tight">
                                    Hosted by {hostName?.split(' ')[0] || 'driver'}
                                </h3>
                                <p className="text-xs text-zinc-500 font-medium">Professional Driver</p>
                            </div>
                        </div>
                        <ChevronRight className="size-5 text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors" />
                    </div>
                    
                    <button 
                        onClick={(e) => {
                            e.stopPropagation();
                            (booking.guideId || booking.companyId) && onChatClick?.(booking.guideId || booking.companyId!);
                        }}
                        className="w-full py-3.5 bg-zinc-100 dark:bg-zinc-800/50 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white font-bold rounded-2xl border border-zinc-200 dark:border-white/5 flex items-center justify-center gap-2 active:scale-95 transition-all outline-none"
                    >
                        {t('tour_message_btn', { name: hostName ? hostName.split(' ')[0] : 'driver' })}
                    </button>
                </div>

                <div className="h-px bg-zinc-200 dark:bg-white/5 w-full mb-10" />
                
                {/* About Section */}
                <section className="mb-10">
                    <h2 className="text-2xl font-black text-zinc-900 dark:text-white mb-4 tracking-tight">{t('tour_description_label')}</h2>
                    <p className="text-zinc-600 dark:text-zinc-400 text-base leading-relaxed">
                        {listing?.description || 'Experience a comfortable and reliable transfer service with our professional driver.'}
                    </p>
                </section>

                <div className="h-px bg-zinc-200 dark:bg-white/5 w-full mb-10" />

                {/* Meeting Instructions Section */}
                <section className="mb-10">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                            <MapPin className="size-5" />
                        </div>
                        <h2 className="text-xl font-black text-zinc-900 dark:text-white tracking-tight">Meeting Instructions</h2>
                    </div>
                    <div className="bg-zinc-100 dark:bg-zinc-900/50 rounded-2xl p-6 border border-zinc-200 dark:border-white/5">
                        <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed font-medium">
                            {booking.meetingPoint || 'The driver will meet you at the designated pickup location with a sign showing your name. Look for the vehicle described above.'}
                        </p>
                    </div>
                </section>

                <div className="h-px bg-zinc-200 dark:bg-white/5 w-full mb-10" />

                {/* Before You Book Section */}
                {mockTourForBeforeYouBook && (
                    <div className="mb-10">
                        <BeforeYouBook tour={mockTourForBeforeYouBook} />
                    </div>
                )}

            </div>
        </div>

        {/* Sticky Bottom Bar */}
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-white dark:bg-zinc-950 border-t border-zinc-200 dark:border-white/5 z-40 flex items-center justify-between pb-safe">
            <div>
                <DynamicPriceDisplay priceGEL={booking.amount || listing?.pricing?.base_price || 85} layout="detail-bottom" suffix=" / trip" />
            </div>
            <button 
                onClick={() => onBookTransfer?.(listing?.id)}
                className="bg-primary dark:bg-white hover:bg-primary/90 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 px-8 py-3.5 rounded-xl font-bold text-sm shadow-lg shadow-primary/20 dark:shadow-none active:scale-95 transition-all"
            >
                Book Transfer
            </button>
        </div>

        {/* Description Modal */}
        <AnimatePresence>
            {isDescriptionModalOpen && (
                <motion.div 
                    initial={{ opacity: 0, y: '100%' }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: '100%' }}
                    transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                    className="fixed inset-0 z-[6000] bg-white dark:bg-zinc-950 flex flex-col"
                >
                    <div className="p-4 flex items-center border-b border-zinc-200 dark:border-white/5">
                        <button onClick={() => setIsDescriptionModalOpen(false)} className="size-10 rounded-full flex items-center justify-center text-zinc-900 dark:text-white active:scale-95 transition-all bg-zinc-100 dark:bg-zinc-900">
                            <X className="size-5" />
                        </button>
                    </div>
                    <div className="flex-1 overflow-y-auto p-6">
                        <h2 className="text-2xl font-black text-zinc-900 dark:text-white mb-6 tracking-tight">{t('transport_driver_desc')}</h2>
                        <p className="text-zinc-600 dark:text-zinc-400 text-base leading-relaxed whitespace-pre-wrap">
                            {listing?.description}
                        </p>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    </div>
  );
};

export default TransportDetail;
