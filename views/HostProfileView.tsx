import React, { useState, useEffect } from 'react';
import { ArrowLeft, MessageCircle } from 'lucide-react';
import { supabase } from '../supabase';
import { Tour, UserRole, Review } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import AllReviewsModal from '../components/AllReviewsModal';
import ReviewDetailModal from '../components/ReviewDetailModal';

interface HostProfileViewProps {
  id: string;
  tours: Tour[];
  onBack: () => void;
  onTourClick?: (id: string) => void;
  onChatClick?: (hostId: string) => void;
}

const SkeletonLoader = () => (
  <div className="min-h-screen bg-[#F4F4F6] dark:bg-[#0C0C0E] text-zinc-900 dark:text-white px-6 py-12 flex flex-col space-y-8 font-sans animate-view-open">
    <div className="size-11 rounded-full border border-zinc-200 dark:border-white/10 bg-white dark:bg-white/5 mt-6" />
    <div className="flex flex-col items-center space-y-4">
      <div className="size-24 rounded-full border border-zinc-200 dark:border-white/10 bg-zinc-200 dark:bg-white/5" />
      <div className="h-6 w-48 bg-zinc-200 dark:bg-white/10 rounded-full" />
      <div className="h-4 w-32 bg-zinc-200/80 dark:bg-white/5 rounded-full" />
    </div>
    <div className="w-full flex items-center justify-between py-2">
      <div className="flex-1 flex flex-col items-center gap-1.5">
        <div className="h-6 w-12 bg-zinc-200 dark:bg-white/10 rounded-full" />
        <div className="h-3 w-16 bg-zinc-200/70 dark:bg-white/5 rounded-full" />
      </div>
      <div className="h-8 w-px bg-zinc-200 dark:bg-white/10" />
      <div className="flex-1 flex flex-col items-center gap-1.5">
        <div className="h-6 w-12 bg-zinc-200 dark:bg-white/10 rounded-full" />
        <div className="h-3 w-16 bg-zinc-200/70 dark:bg-white/5 rounded-full" />
      </div>
      <div className="h-8 w-px bg-zinc-200 dark:bg-white/10" />
      <div className="flex-1 flex flex-col items-center gap-1.5">
        <div className="h-6 w-12 bg-zinc-200 dark:bg-white/10 rounded-full" />
        <div className="h-3 w-16 bg-zinc-200/70 dark:bg-white/5 rounded-full" />
      </div>
    </div>
    <div className="h-14 w-full rounded-full bg-zinc-200 dark:bg-white/10" />
    <div className="space-y-4 pt-2">
      <div className="h-5 w-32 bg-zinc-200 dark:bg-white/10 rounded-full" />
      <div className="grid grid-cols-2 gap-4">
        <div className="aspect-[3/4] rounded-3xl bg-zinc-200 dark:bg-white/5" />
        <div className="aspect-[3/4] rounded-3xl bg-zinc-200 dark:bg-white/5" />
      </div>
    </div>
  </div>
);

const HostProfileView: React.FC<HostProfileViewProps> = ({ 
  id, 
  tours, 
  onBack, 
  onTourClick, 
  onChatClick 
}) => {
  const { t } = useLanguage();
  
  const normalizeRole = (r?: string): UserRole => {
    const val = (r || '').toLowerCase().replace(/[_\s]+/g, ' ').trim();
    if (val === 'sommelier') return UserRole.SOMMELIER;
    if (val === 'gastro guide' || val === 'gastro') return UserRole.GASTRO_GUIDE;
    if (val === 'business partner' || val === 'partner') return UserRole.BUSINESS_PARTNER;
    if (val === 'driver') return UserRole.DRIVER;
    return UserRole.LOCAL_EXPERT;
  };

  const getRoleTitle = (r: UserRole) => {
    if (r === UserRole.SOMMELIER) return 'Certified Sommelier';
    if (r === UserRole.GASTRO_GUIDE) return 'Gastro Guide';
    if (r === UserRole.BUSINESS_PARTNER) return 'Business Partner';
    return 'Verified Host';
  };

  // Find matching tours locally to load instantly
  const matchingFromTours = tours.filter(t => t.guideId === id);
  const matchedGuide = matchingFromTours[0];

  const [host, setHost] = useState<any>(() => {
    if (matchedGuide) {
      const initialRole = matchedGuide.guideRole
        ? normalizeRole(matchedGuide.guideRole)
        : (matchedGuide.listingCategory === 'wine'
            ? UserRole.SOMMELIER
            : matchedGuide.listingCategory === 'gastro'
              ? UserRole.GASTRO_GUIDE
              : UserRole.LOCAL_EXPERT);
      return {
        id: id,
        name: matchedGuide.guideName || 'Expert Host',
        avatar: matchedGuide.guideAvatar,
        bio: '',
        role: initialRole,
        title: getRoleTitle(initialRole),
        createdAt: null as string | null,
      };
    }
    return null;
  });
  const [hostTours, setHostTours] = useState<Tour[]>(matchingFromTours);
  const [partnerSpotsCount, setPartnerSpotsCount] = useState<number>(0);
  const [hostReviewsCount, setHostReviewsCount] = useState<number>(() => {
    if (matchingFromTours.length > 0) {
      return matchingFromTours.reduce((acc, curr) => acc + (curr.reviews || 0), 0);
    }
    return 0;
  });
  const [hostRating, setHostRating] = useState<number>(() => {
    if (matchingFromTours.length > 0) {
      const rated = matchingFromTours.filter(t => (t.rating || 0) > 0);
      if (rated.length > 0) {
        const avgRating = rated.reduce((acc, curr) => acc + curr.rating, 0) / rated.length;
        return parseFloat(avgRating.toFixed(1));
      }
    }
    return 5.0;
  });
  const [isLoading, setIsLoading] = useState(() => !matchedGuide);
  const [isAllReviewsOpen, setIsAllReviewsOpen] = useState(false);
  const [selectedReview, setSelectedReview] = useState<Review | null>(null);
  const [isReviewDetailOpen, setIsReviewDetailOpen] = useState(false);

  const isAnyModalOpen = isAllReviewsOpen || isReviewDetailOpen;

  // Lock background page scroll while reviews modals are open
  useEffect(() => {
    if (isAnyModalOpen) {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, [isAnyModalOpen]);

  useEffect(() => {
    const fetchHostData = async () => {
      // If we don't have matchedGuide local data, set loading true to fetch
      if (!matchedGuide) {
        setIsLoading(true);
      }
      try {
        // Fetch Profile
        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select('id, full_name, avatar_url, bio, role, created_at')
          .eq('id', id)
          .maybeSingle();
        
        if (profileError) throw profileError;

        if (profileData) {
          const resolvedRole = normalizeRole(profileData.role);
          setHost((prev: any) => ({
            ...(prev || {}),
            id: profileData.id,
            name: profileData.full_name || prev?.name || 'Expert Host',
            avatar: profileData.avatar_url || prev?.avatar,
            bio: profileData.bio || prev?.bio || '',
            role: resolvedRole,
            title: getRoleTitle(resolvedRole),
            createdAt: profileData.created_at || null,
          }));

          // If Business Partner, fetch count of their business spots for accurate Listings stat
          if (resolvedRole === UserRole.BUSINESS_PARTNER) {
            const { count: spotsCount } = await supabase
              .from('business_spots')
              .select('id', { count: 'exact', head: true })
              .eq('owner_id', id);
            if (typeof spotsCount === 'number') {
              setPartnerSpotsCount(spotsCount);
            }
          }

          // Fetch other active experiences hosted by this specific host_id
          const { data: listingsData, error: listingsError } = await supabase
            .from('tours')
            .select('id, title, guide_id, price, pricing_type, currency, duration, category, listing_category, types, tags, locations, regions, image, rating, reviews, description, location, meeting_point, max_participants, languages, status')
            .eq('guide_id', id)
            .limit(25);

          if (listingsError) throw listingsError;

          if (listingsData) {
            const mappedTours: Tour[] = listingsData.map((t: any) => ({
              id: t.id,
              title: t.title,
              guideId: t.guide_id,
              guideName: profileData.full_name || 'Expert Host',
              guideAvatar: profileData.avatar_url || '',
              price: t.price || 0,
              pricingType: t.pricing_type || 'guest',
              currency: t.currency || 'GEL',
              duration: t.duration || '2 hours',
              category: t.category || 'Local Experience',
              listingCategory: t.listing_category,
              types: t.types || [],
              tags: t.tags || [],
              locations: t.locations || [],
              regions: t.regions || [],
              image: t.image || 'https://images.unsplash.com/photo-1516483638261-f4dbaf036963?auto=format&fit=crop&q=80&w=600',
              rating: t.rating || 0,
              reviews: t.reviews || 0,
              description: t.description || '',
              location: t.location || '',
              meetingPoint: t.meeting_point || '',
              maxParticipants: t.max_participants || 10,
              languages: t.languages || ['English'],
              status: t.status || 'Active'
            }));

            setHostTours(mappedTours);

            // Calculate aggregate review statistics from tours and verify exact count from reviews table
            if (mappedTours.length > 0) {
              const totalRevFromTours = mappedTours.reduce((acc, curr) => acc + (curr.reviews || 0), 0);
              const ratedTours = mappedTours.filter(t => (t.rating || 0) > 0);
              if (ratedTours.length > 0) {
                const avgRating = ratedTours.reduce((acc, curr) => acc + curr.rating, 0) / ratedTours.length;
                setHostRating(parseFloat(avgRating.toFixed(1)));
              }
              const tourIds = mappedTours.map(t => t.id);
              const { count: exactReviewsCount } = await supabase
                .from('reviews')
                .select('id', { count: 'exact', head: true })
                .in('tour_id', tourIds);

              setHostReviewsCount(typeof exactReviewsCount === 'number' ? Math.max(exactReviewsCount, totalRevFromTours) : totalRevFromTours);
            } else {
              setHostReviewsCount(0);
            }
          }
        }
      } catch (error) {
        console.error("Error fetching host data:", error);
      } finally {
        setIsLoading(false);
      }
    };
    
    if (id) fetchHostData();
  }, [id, id]);

  if (isLoading) {
    return <SkeletonLoader />;
  }

  if (!host) {
    return (
      <div className="fixed inset-0 bg-[#F4F4F6] dark:bg-[#0C0C0E] flex flex-col items-center justify-center text-zinc-900 dark:text-white p-6 font-sans">
        <p className="text-zinc-500 dark:text-white/60 mb-6 font-medium">Host not found</p>
        <button 
          onClick={onBack}
          className="px-6 py-3 bg-zinc-900 dark:bg-white text-white dark:text-black rounded-full font-bold text-sm tracking-widest uppercase hover:bg-zinc-800 dark:hover:bg-white/90 active:scale-95 transition-all"
        >
          Go Back
        </button>
      </div>
    );
  }

  const getTenureDisplay = (createdAt?: string | null) => {
    if (!createdAt) return { value: 'New', label: 'Host' };
    const joined = new Date(createdAt);
    if (isNaN(joined.getTime())) return { value: 'New', label: 'Host' };

    const now = new Date();
    let totalMonths =
      (now.getFullYear() - joined.getFullYear()) * 12 +
      (now.getMonth() - joined.getMonth());
    if (now.getDate() < joined.getDate()) {
      totalMonths -= 1;
    }

    if (totalMonths < 1) {
      return { value: 'New', label: 'Host' };
    }
    if (totalMonths < 12) {
      return {
        value: String(totalMonths),
        label: totalMonths === 1 ? 'Month' : 'Months',
      };
    }
    const years = Math.floor(totalMonths / 12);
    return {
      value: String(years),
      label: years === 1 ? 'Year' : 'Years',
    };
  };

  const tenure = getTenureDisplay(host.createdAt);

  const handleBack = () => {
    try {
      const saved = sessionStorage.getItem('last_listing_scroll');
      if (saved) {
        const y = parseInt(saved, 10);
        if (y > 0) {
          window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
          if (document.documentElement) document.documentElement.scrollTop = y;
          if (document.body) document.body.scrollTop = y;
        }
      }
    } catch (_) {}
    onBack();
  };

  const placeholderReviews: Review[] = [
    {
      id: 'placeholder-1',
      userId: 'guest-1',
      userName: 'Elena Vance',
      userAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=150',
      rating: 5,
      title: 'Unforgettable local perspective',
      content: `${host.name} was extremely welcoming and shared hidden spots we would have never found on our own. Every detail felt thoughtfully planned from start to finish.`,
      createdAt: '2025-03-14T10:00:00Z',
    },
    {
      id: 'placeholder-2',
      userId: 'guest-2',
      userName: 'Marcus Weber',
      userAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=150',
      rating: 5,
      title: 'Smooth, authentic & relaxed',
      content: `Great communication before we even arrived. ${host.name} adapted the pace to our group and gave fantastic recommendations for the rest of our trip.`,
      createdAt: '2025-02-26T15:30:00Z',
    },
    {
      id: 'placeholder-3',
      userId: 'guest-3',
      userName: 'Sofia Laurent',
      userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150',
      rating: 5,
      title: 'Best highlight of our stay',
      content: `Warm hospitality, deep knowledge, and genuine passion. Everything ran right on schedule without ever feeling rushed.`,
      createdAt: '2025-02-09T12:15:00Z',
    },
    {
      id: 'placeholder-4',
      userId: 'guest-4',
      userName: 'Daniel Kim',
      userAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=150',
      rating: 4,
      title: 'Thoughtful & informative',
      content: `Really enjoyed the storytelling and local context. Very easy to talk to and quick to answer all our questions along the way.`,
      createdAt: '2025-01-19T09:45:00Z',
    },
    {
      id: 'placeholder-5',
      userId: 'guest-5',
      userName: 'Nino Beridze',
      userAvatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&q=80&w=150',
      rating: 5,
      title: 'Highly recommended host',
      content: `${host.name} made our entire group feel right at home. Super attentive, organized, and generous with local tips.`,
      createdAt: '2025-01-05T18:00:00Z',
    },
    {
      id: 'placeholder-6',
      userId: 'guest-6',
      userName: 'Liam O’Connor',
      userAvatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&q=80&w=150',
      rating: 5,
      title: 'Exceeded expectations',
      content: `Transparent from the first message and truly cared that we had a memorable time. Would gladly book again next visit.`,
      createdAt: '2024-12-18T14:20:00Z',
    },
  ];

  return (
    <>
      <AllReviewsModal
        isOpen={isAllReviewsOpen}
        onClose={() => setIsAllReviewsOpen(false)}
        reviews={placeholderReviews}
        title={host.name}
      />

      <ReviewDetailModal
        isOpen={isReviewDetailOpen}
        onClose={() => setIsReviewDetailOpen(false)}
        review={selectedReview}
      />

      <div className={`min-h-screen bg-[#F4F4F6] dark:bg-[#0C0C0E] text-zinc-900 dark:text-white font-sans selection:bg-black selection:text-white dark:selection:bg-white dark:selection:text-black overflow-x-hidden pb-32 animate-view-open ${isAnyModalOpen ? 'pointer-events-none select-none' : ''}`}>
      
      {/* Floating Back Button */}
      <button 
        onClick={handleBack}
        className="fixed top-12 left-6 z-50 size-11 rounded-full bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md border border-zinc-200/80 dark:border-white/10 flex items-center justify-center text-zinc-900 dark:text-white hover:bg-white dark:hover:bg-zinc-900 active:scale-90 transition-all shadow-md pointer-events-auto"
        aria-label="Back"
      >
        <ArrowLeft className="size-5" />
      </button>

      <main className="px-6 space-y-8 max-w-lg mx-auto pt-16">
        
        {/* Header Section with Avatar */}
        <div className="flex flex-col items-center text-center">
          <div className="relative">
            <div className="size-24 rounded-full border-2 border-white dark:border-white/15 overflow-hidden bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center">
              {host.avatar ? (
                <img src={host.avatar} className="w-full h-full object-cover" alt={host.name} referrerPolicy="no-referrer" />
              ) : (
                <span className="material-symbols-outlined text-zinc-400 dark:text-zinc-500 text-4xl">person</span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 mt-4">
            <h1 className="text-2xl font-black text-zinc-900 dark:text-white tracking-tight">
              {host.name}
            </h1>
            <span className="material-symbols-outlined text-blue-500 text-lg font-bold" style={{ fontVariationSettings: "'FILL' 1" }}>verified</span>
          </div>
          <p className="text-zinc-500 dark:text-zinc-400 text-xs font-semibold mt-0.5">
            {host.title}
          </p>
        </div>

        {/* Statistics Row (Role-specific labels, separated by vertical dividers) */}
        {(() => {
          const isBusinessPartner = host.role === UserRole.BUSINESS_PARTNER;
          const primaryLabel =
            host.role === UserRole.SOMMELIER
              ? 'Tastings'
              : host.role === UserRole.GASTRO_GUIDE
                ? 'Experiences'
                : isBusinessPartner
                  ? 'Listings'
                  : 'Tours';
          const primaryCount = isBusinessPartner
            ? (partnerSpotsCount > 0 ? partnerSpotsCount : hostTours.length)
            : hostTours.length;

          return (
            <div className="w-full py-2 flex items-center justify-between text-center">
              <div className="flex-1">
                <div className="text-zinc-900 dark:text-white font-black text-xl">{primaryCount}</div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium mt-0.5">{primaryLabel}</p>
              </div>
              {!isBusinessPartner && (
                <>
                  <div className="h-8 w-px bg-zinc-200 dark:bg-white/15" />
                  <div className="flex-1">
                    <div className="text-zinc-900 dark:text-white font-black text-xl">{hostReviewsCount}</div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium mt-0.5">Reviews</p>
                  </div>
                </>
              )}
              <div className="h-8 w-px bg-zinc-200 dark:bg-white/15" />
              <div className="flex-1">
                <div className="text-zinc-900 dark:text-white font-black text-xl">{tenure.value}</div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium mt-0.5">{tenure.label}</p>
              </div>
            </div>
          );
        })()}

        {/* Message Action Button */}
        <div>
          <button 
            onClick={() => onChatClick?.(host.id)}
            className="w-full h-14 bg-zinc-900 dark:bg-white text-white dark:text-black rounded-full font-bold text-sm flex items-center justify-center gap-2 hover:bg-zinc-800 dark:hover:bg-zinc-200 active:scale-95 transition-all shadow-lg"
          >
            <MessageCircle className="size-5" />
            Message
          </button>
        </div>

        {/* Active Listings */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black text-zinc-900 dark:text-white tracking-tight">Active Listings</h2>
          </div>

          {hostTours.length > 0 ? (
            <div className="grid grid-cols-2 gap-4">
              {hostTours.map((tour) => (
                <div 
                  key={tour.id}
                  onClick={() => onTourClick?.(tour.id)}
                  className="relative aspect-[3/4] rounded-3xl overflow-hidden cursor-pointer group active:scale-[0.98] transition-transform bg-zinc-200 dark:bg-zinc-800 shadow-sm"
                >
                  <img 
                    src={tour.image} 
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                    alt={tour.title} 
                    referrerPolicy="no-referrer" 
                  />
                  {/* Subtle dark gradient overlay for text readability */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent pointer-events-none" />

                  {/* Title and price directly overlaid on the image */}
                  <div className="absolute bottom-0 inset-x-0 p-3.5 space-y-0.5 text-white pointer-events-none">
                    <h4 className="text-xs font-bold text-white line-clamp-1 drop-shadow-sm">{tour.title}</h4>
                    <p className="text-[10px] text-white/70 font-medium line-clamp-1">{tour.location || 'Georgia'}</p>
                    <p className="text-xs font-black text-white pt-0.5">
                      ₾{tour.price}<span className="text-[10px] text-white/75 font-normal">/experience</span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center rounded-3xl border border-dashed border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-900/50">
              <p className="text-zinc-400 dark:text-zinc-500 text-sm italic font-sans">No active listings yet.</p>
            </div>
          )}
        </section>

        {/* Reviews Section */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black text-zinc-900 dark:text-white tracking-tight">Reviews</h2>
          </div>

          <div className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory no-scrollbar -mx-6 px-6 items-stretch justify-start">
            {placeholderReviews.map((rev) => (
              <div
                key={rev.id}
                onClick={() => {
                  setSelectedReview(rev);
                  setIsReviewDetailOpen(true);
                }}
                className="w-[82vw] sm:w-[300px] h-[205px] flex-none bg-white dark:bg-zinc-900/80 border border-zinc-200/80 dark:border-white/10 rounded-2xl p-5 shadow-sm snap-center flex flex-col justify-between cursor-pointer group hover:bg-zinc-50 dark:hover:bg-zinc-900 active:scale-[0.99] transition-all"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="size-10 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden shrink-0 flex items-center justify-center text-zinc-500 font-bold">
                        {rev.userAvatar ? (
                          <img src={rev.userAvatar} className="w-full h-full object-cover" alt={rev.userName} referrerPolicy="no-referrer" />
                        ) : (
                          rev.userName.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-bold text-zinc-900 dark:text-white text-sm truncate">{rev.userName}</h4>
                        <p className="text-[10px] text-zinc-400 dark:text-zinc-500 font-medium truncate">
                          {new Date(rev.createdAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 px-2.5 py-1 rounded-full shrink-0">
                      <span className="text-xs text-amber-500">★</span>
                      <span className="text-xs font-black text-zinc-900 dark:text-white">{rev.rating.toFixed(1)}</span>
                    </div>
                  </div>
                  <p className="text-zinc-600 dark:text-zinc-300 text-xs leading-relaxed font-medium line-clamp-4">
                    {rev.content}
                  </p>
                </div>

                <div className="flex items-center justify-end text-[10px] font-black uppercase tracking-widest text-zinc-400 pt-1">
                  <span className="opacity-0 group-hover:opacity-100 transition-opacity text-zinc-900 dark:text-white font-black">
                    {t('tour_read_more') || 'Read More'}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setIsAllReviewsOpen(true)}
              className="text-sm font-semibold text-zinc-900 dark:text-white underline underline-offset-4 hover:opacity-80 transition-opacity cursor-pointer"
            >
              See all reviews
            </button>
          </div>
        </section>

      </main>

      </div>
    </>
  );
};

export default HostProfileView;
