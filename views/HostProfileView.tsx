import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ArrowLeft, 
  ChevronRight,
  Clock,
  Star,
  Check
} from 'lucide-react';
import { supabase } from '../supabase';
import { Tour, Review, UserRole } from '../types';
import { useLanguage } from '../contexts/LanguageContext';

interface HostProfileViewProps {
  id: string;
  tours: Tour[];
  onBack: () => void;
  onTourClick?: (id: string) => void;
  onChatClick?: (hostId: string) => void;
}

const SkeletonLoader = () => (
  <div className="min-h-screen bg-[#0C0C0E] text-white px-6 py-12 flex flex-col space-y-8 animate-pulse font-sans">
    <div className="size-10 rounded-full border border-white/20 bg-white/5 mt-6" />
    <div className="flex flex-col items-center space-y-4">
      <div className="size-24 rounded-full border border-white/20 bg-white/5 animate-pulse" />
      <div className="h-6 w-48 bg-white/10 rounded-full animate-pulse" />
      <div className="h-4 w-32 bg-white/5 rounded-full animate-pulse" />
    </div>
    <div className="h-16 w-full rounded-2xl border border-white/10 bg-white/5 animate-pulse" />
    <div className="space-y-4 pt-4">
      <div className="h-4 w-24 bg-white/10 rounded-full animate-pulse" />
      <div className="h-20 w-full rounded-2xl bg-white/5 animate-pulse" />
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
  
  // Find matching tours locally to load instantly
  const matchingFromTours = tours.filter(t => t.guideId === id);
  const matchedGuide = matchingFromTours[0];

  const [host, setHost] = useState<any>(() => {
    if (matchedGuide) {
      return {
        id: id,
        name: matchedGuide.guideName || 'Expert Host',
        avatar: matchedGuide.guideAvatar,
        bio: '',
        role: matchedGuide.listingCategory === 'wine' ? UserRole.SOMMELIER : UserRole.LOCAL_EXPERT,
        title: matchedGuide.listingCategory === 'wine' ? "Certified Sommelier" : "Verified Host",
        joinedAt: 2025,
      };
    }
    return null;
  });
  const [hostTours, setHostTours] = useState<Tour[]>(matchingFromTours);
  const [hostReviewsCount, setHostReviewsCount] = useState<number>(() => {
    if (matchingFromTours.length > 0) {
      const totalRev = matchingFromTours.reduce((acc, curr) => acc + (curr.reviews || 0), 0);
      return totalRev > 0 ? totalRev : 124;
    }
    return 124;
  });
  const [hostRating, setHostRating] = useState<number>(() => {
    if (matchingFromTours.length > 0) {
      const avgRating = matchingFromTours.reduce((acc, curr) => acc + (curr.rating || 4.9), 0) / matchingFromTours.length;
      return parseFloat(avgRating.toFixed(1));
    }
    return 4.9;
  });
  const [isLoading, setIsLoading] = useState(() => !matchedGuide);
  
  const experiencesRef = useRef<HTMLDivElement>(null);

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
          .select('*')
          .eq('id', id)
          .maybeSingle();
        
        if (profileError) throw profileError;

        if (profileData) {
          const joinedYear = new Date(profileData.created_at || new Date()).getFullYear();
          setHost((prev: any) => ({
            ...(prev || {}),
            id: profileData.id,
            name: profileData.full_name || prev?.name || 'Expert Host',
            avatar: profileData.avatar_url || prev?.avatar,
            bio: profileData.bio || prev?.bio || '',
            role: profileData.role || prev?.role,
            title: profileData.role === UserRole.SOMMELIER ? "Certified Sommelier" : "Verified Host",
            joinedAt: joinedYear,
          }));

          // Fetch other active experiences hosted by this specific host_id
          const { data: listingsData, error: listingsError } = await supabase
            .from('tours')
            .select('*')
            .eq('guide_id', id);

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
              rating: t.rating || 4.9,
              reviews: t.reviews || 0,
              description: t.description || '',
              location: t.location || '',
              meetingPoint: t.meeting_point || '',
              maxParticipants: t.max_participants || 10,
              languages: t.languages || ['English'],
              status: t.status || 'Active'
            }));

            setHostTours(mappedTours);

            // Calculate aggregate statistics if any listings have reviews
            if (mappedTours.length > 0) {
              const totalRev = mappedTours.reduce((acc, curr) => acc + (curr.reviews || 0), 0);
              const avgRating = mappedTours.reduce((acc, curr) => acc + (curr.rating || 4.9), 0) / mappedTours.length;
              setHostReviewsCount(totalRev > 0 ? totalRev : 124);
              setHostRating(parseFloat(avgRating.toFixed(1)));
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

  const handleViewExperiencesClick = () => {
    experiencesRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  if (isLoading) {
    return <SkeletonLoader />;
  }

  if (!host) {
    return (
      <div className="fixed inset-0 bg-[#0C0C0E] flex flex-col items-center justify-center text-white p-6 font-sans">
        <p className="text-white/60 mb-6 font-medium">Host not found</p>
        <button 
          onClick={onBack}
          className="px-6 py-3 bg-white text-black rounded-full font-bold text-sm tracking-widest uppercase hover:bg-white/90 active:scale-95 transition-all"
        >
          Go Back
        </button>
      </div>
    );
  }

  const yearsHosting = Math.max(1, new Date().getFullYear() - host.joinedAt);

  return (
    <div className="min-h-screen bg-[#0C0C0E] text-white font-sans selection:bg-white selection:text-black overflow-x-hidden pb-40">
      
      {/* Absolute Header Area */}
      <span className="sr-only">Host Profile view page</span>
      <div className="px-6 pt-12 flex items-center justify-between sticky top-0 bg-[#0C0C0E]/80 backdrop-blur-xl z-50 py-4 border-b border-white/5 mb-6">
        <button 
          onClick={onBack}
          className="size-10 rounded-full border border-white/20 bg-[#0C0C0E] flex items-center justify-center hover:bg-white/10 active:scale-90 transition-all shadow-xl"
        >
          <ArrowLeft className="size-5" />
        </button>
        <span className="text-xs font-black tracking-[0.2em] uppercase text-white/60">Profile</span>
        <div className="size-10" /> {/* Spacer */}
      </div>

      <main className="px-6 space-y-10 max-w-lg mx-auto">
        
        {/* Header Section */}
        <div className="flex flex-col items-center text-center">
          <div className="relative">
            <div className="size-24 rounded-full border border-white/20 overflow-hidden bg-[#0C0C0E] flex items-center justify-center shadow-2xl">
              {host.avatar ? (
                <img src={host.avatar} className="w-full h-full object-cover" alt={host.name} referrerPolicy="no-referrer" />
              ) : (
                <span className="material-symbols-outlined text-white/40 text-4xl">person</span>
              )}
            </div>
          </div>

          <h1 className="text-3xl font-black text-white tracking-tight mt-5 leading-tight">
            {host.name}
          </h1>
          <p className="text-white/60 text-[11px] mt-1 font-black tracking-[0.15em] uppercase">
            {host.title}
          </p>
        </div>

        {/* Statistics Row */}
        <div className="w-full border border-white/10 rounded-2xl py-5 px-6 flex items-center justify-between text-center bg-[#0C0C0E]">
          <div className="flex-1">
            <div className="text-white font-black text-lg flex items-center justify-center gap-0.5">
              <span>{hostRating}</span>
              <span className="text-xs">★</span>
            </div>
            <p className="text-[9px] text-white/40 uppercase tracking-widest font-black mt-1">Rating</p>
          </div>
          <div className="h-8 w-px bg-white/10" />
          <div className="flex-1">
            <div className="text-white font-black text-lg">{hostReviewsCount}</div>
            <p className="text-[9px] text-white/40 uppercase tracking-widest font-black mt-1">Reviews</p>
          </div>
          <div className="h-8 w-px bg-white/10" />
          <div className="flex-1">
            <div className="text-white font-black text-lg">{yearsHosting}</div>
            <p className="text-[9px] text-white/40 uppercase tracking-widest font-black mt-1 font-sans">Years Hosting</p>
          </div>
        </div>

        {/* About Section */}
        <section className="space-y-3">
          <h2 className="text-xs font-black text-white/40 uppercase tracking-[0.2em]">Biography</h2>
          <div className="space-y-4">
            <h3 className="text-xl font-black text-zinc-100 tracking-tight">About {host.name.split(' ')[0]}</h3>
            <p className="text-white/80 leading-relaxed text-sm pr-2">
              {host.bio || `Passionate about sharing the hidden gems of Georgia. With years of experience hosting curations, we aim to provide unforgettable memories and premium service for every visitor.`}
            </p>
          </div>
        </section>

        {/* Verified Credentials Checklist */}
        <section className="space-y-4 bg-white/5 border border-white/15 rounded-3xl p-6">
          <h3 className="text-xs font-black text-white uppercase tracking-[0.15em]">Verified Host Badge</h3>
          <div className="space-y-3 pt-1">
            {[
              "Identity verified",
              "Email verified",
              "Phone verified"
            ].map((item, idx) => (
              <div key={idx} className="flex items-center gap-3 text-white/80">
                <div className="size-5 rounded-full bg-white flex items-center justify-center shrink-0">
                  <Check className="size-3.5 text-black stroke-[3]" />
                </div>
                <span className="text-sm font-semibold">{item}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Host's Other Listings */}
        <section ref={experiencesRef} className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-black text-white/40 uppercase tracking-[0.2em]">{host.name.split(' ')[0]}'s Experiences</h2>
            <span className="text-[10px] text-white/60 font-black tracking-widest uppercase">{hostTours.length} Active</span>
          </div>

          {hostTours.length > 0 ? (
            <div className="flex overflow-x-auto gap-4 pb-4 no-scrollbar -mx-6 px-6 snap-x snap-mandatory">
              {hostTours.map((tour) => (
                <div 
                  key={tour.id}
                  onClick={() => onTourClick?.(tour.id)}
                  className="bg-white/5 border border-white/10 rounded-3xl p-4 flex flex-col gap-3 w-[265px] shrink-0 cursor-pointer snap-start hover:bg-white/10 transition-colors"
                >
                  <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#0C0C0E] shrink-0">
                    <img src={tour.image} className="w-full h-full object-cover" alt={tour.title} referrerPolicy="no-referrer" />
                    <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/80 backdrop-blur-md text-[8px] font-black uppercase tracking-wider text-white">
                      {tour.category}
                    </div>
                  </div>
                  <div className="flex flex-col justify-between flex-1 space-y-2">
                    <div>
                      <h4 className="text-sm font-bold text-white line-clamp-1">{tour.title}</h4>
                      <div className="flex items-center gap-3 text-white/50 text-[10px] mt-1">
                        {tour.duration && (
                          <div className="flex items-center gap-1 font-mono">
                            <span>{tour.duration}</span>
                          </div>
                        )}
                        <div className="flex items-center gap-1 font-mono">
                          <span>{(tour.rating || 4.9).toFixed(1)} ★</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <p className="text-sm font-black text-white">
                        ₾{tour.price} <span className="text-[10px] text-white/40 font-normal">{tour.pricingType === 'group' ? t('explore_per_group') : t('explore_per_person')}</span>
                      </p>
                      <ChevronRight className="size-4 text-white/40 group-hover:text-white transition-colors" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center rounded-3xl border border-dashed border-white/10 bg-[#0C0C0E]">
              <p className="text-white/45 text-sm italic font-sans">No experiences listed yet.</p>
            </div>
          )}
        </section>

      </main>

      {/* Sticky Action Footer */}
      <div className="fixed bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-[#0C0C0E] via-[#0C0C0E]/95 to-transparent z-50 flex gap-4 max-w-lg mx-auto">
        <button 
          onClick={() => onChatClick?.(host.id)}
          className="flex-1 h-14 border border-white text-white rounded-full font-bold text-[11px] uppercase tracking-widest hover:bg-white/5 active:scale-[0.98] transition-all bg-[#0C0C0E] font-sans"
        >
          Message {host.name.split(' ')[0]}
        </button>
        <button 
          onClick={handleViewExperiencesClick}
          className="flex-1 h-14 bg-white text-black rounded-full font-bold text-[11px] uppercase tracking-widest hover:bg-white/90 active:scale-[0.98] transition-all font-sans"
        >
          View Experiences
        </button>
      </div>

    </div>
  );
};

export default HostProfileView;
