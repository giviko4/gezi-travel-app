import React from 'react';
import { motion } from 'motion/react';
import { 
  Star, 
  MessageCircle, 
  ArrowLeft,
  MapPin,
  Calendar,
  Users
} from 'lucide-react';
import { Tour, BusinessSpot, ExtendedProfile, UserRole } from '../types';
import { DynamicPriceDisplay } from '../components/DynamicPriceDisplay';

interface PublicHostProfileProps {
  host: ExtendedProfile;
  listings: (Tour | BusinessSpot)[];
  reviews: {
    id: string;
    userName: string;
    userAvatar?: string;
    rating: number;
    content: string;
    date: string;
  }[];
  onBack: () => void;
  onMessageHost: (hostId: string) => void;
  onListingClick: (id: string, type: 'tour' | 'spot') => void;
}

const PublicHostProfile: React.FC<PublicHostProfileProps> = ({
  host,
  listings,
  reviews,
  onBack,
  onMessageHost,
  onListingClick
}) => {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 pb-32">
      {/* Hero Header */}
      <div className="relative h-48 w-full overflow-hidden">
        <img 
          src="https://images.unsplash.com/photo-1516483638261-f4dbaf036963?auto=format&fit=crop&q=80&w=1200" 
          alt="Cover"
          className="w-full h-full object-cover blur-[2px] brightness-50"
          referrerPolicy="no-referrer"
        />
        <button 
          onClick={onBack}
          className="absolute top-6 left-6 p-2 rounded-full bg-black/20 backdrop-blur-md border border-white/10 text-white hover:bg-black/40 transition-colors"
        >
          <ArrowLeft size={20} />
        </button>
      </div>

      <div className="px-6 -mt-12 relative z-10">
        <div className="flex flex-col items-start">
          <div className="relative">
            <img 
              src={host.avatar_url || 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&q=80&w=200'}
              alt={host.full_name}
              className="w-24 h-24 rounded-full border-4 border-zinc-950 object-cover shadow-2xl"
              referrerPolicy="no-referrer"
            />
          </div>

          <div className="mt-4">
            <h1 className="text-2xl font-bold tracking-tight text-white">
              {host.full_name}
            </h1>
            <p className="text-zinc-400 text-sm mt-1 font-medium">
              {host.bio || "Master Sommelier & Qvevri Expert"}
            </p>
          </div>

          <div className="flex flex-wrap gap-3 mt-4">
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 text-[10px] font-bold uppercase tracking-wider">
              <Star size={12} className="text-amber-400 fill-amber-400" />
              Trust Choice
            </div>
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800">
              <span className="text-xs">🇬🇪</span>
              <span className="text-xs">🇬🇧</span>
            </div>
          </div>
        </div>

        {/* Quick Stats Row */}
        <div className="mt-8 grid grid-cols-3 gap-4 p-4 rounded-2xl bg-zinc-900/50 border border-white/5 backdrop-blur-xl">
          <div className="flex flex-col items-center justify-center border-r border-white/5">
            <div className="flex items-center gap-1 text-amber-400 font-bold">
              <Star size={14} className="fill-amber-400" />
              <span>4.9</span>
            </div>
            <span className="text-[10px] text-zinc-500 uppercase tracking-widest mt-1 font-medium">Rating</span>
          </div>
          <div className="flex flex-col items-center justify-center border-r border-white/5">
            <span className="text-white font-bold">124</span>
            <span className="text-[10px] text-zinc-500 uppercase tracking-widest mt-1 font-medium">Reviews</span>
          </div>
          <div className="flex flex-col items-center justify-center">
            <span className="text-white font-bold">2024</span>
            <span className="text-[10px] text-zinc-500 uppercase tracking-widest mt-1 font-medium">Joined</span>
          </div>
        </div>

        {/* About Section */}
        <section className="mt-12">
          <h2 className="text-xs font-black uppercase tracking-[0.2em] text-zinc-500 mb-4">
            The Story
          </h2>
          <div className="relative">
            <div className="absolute -left-4 top-0 bottom-0 w-1 bg-teal-500/20 rounded-full" />
            <p className="text-lg text-zinc-300 leading-relaxed italic font-serif pl-4">
              "Born in the heart of Kakheti, I've dedicated my life to preserving the 8,000-year-old tradition of Qvevri winemaking. My journeys are not just tours; they are sensory pilgrimages into the soul of Georgian hospitality."
            </p>
          </div>
        </section>

        {/* Listings Section */}
        <section className="mt-16">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xs font-black uppercase tracking-[0.2em] text-zinc-500">
              Experiences by {host.full_name.split(' ')[0]}
            </h2>
            <span className="text-[10px] font-bold text-teal-500 uppercase tracking-wider">
              {listings.length} Active
            </span>
          </div>

          <div className="flex flex-col gap-6">
            {listings.map((item) => {
              const isTour = 'guideId' in item;
              return (
                <motion.div
                  key={item.id}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => onListingClick(item.id, isTour ? 'tour' : 'spot')}
                  className="group relative bg-zinc-900/30 rounded-3xl overflow-hidden border border-white/5 hover:border-teal-500/30 transition-all duration-500"
                >
                  <div className="aspect-[16/9] overflow-hidden">
                    <img 
                      src={item.image} 
                      alt={isTour ? (item as Tour).title : (item as BusinessSpot).name}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-transparent to-transparent opacity-60" />
                  </div>
                  
                  <div className="p-5">
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="text-lg font-bold text-white group-hover:text-teal-400 transition-colors">
                        {isTour ? (item as Tour).title : (item as BusinessSpot).name}
                      </h3>
                      <div className="flex items-center gap-1 text-amber-400 text-sm font-bold">
                        <Star size={14} className="fill-amber-400" />
                        <span>{item.rating}</span>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-4 text-zinc-500 text-xs font-medium">
                      <div className="flex items-center gap-1">
                        <MapPin size={12} />
                        <span>{item.location}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        {isTour ? (
                          <>
                            <Calendar size={12} />
                            <span>{(item as Tour).duration}</span>
                          </>
                        ) : (
                          <>
                            <Users size={12} />
                            <span>{(item as BusinessSpot).type}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between">
                      <div className="flex flex-col">
                        <DynamicPriceDisplay priceGEL={isTour ? (item as Tour).price : (item as BusinessSpot).pricePerNight || 0} layout="small" prefix="From " />
                      </div>
                      <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center group-hover:bg-teal-500 transition-colors duration-500">
                        <ArrowLeft size={16} className="rotate-180 text-white" />
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* Reviews Section */}
        <section className="mt-16">
          <h2 className="text-xs font-black uppercase tracking-[0.2em] text-zinc-500 mb-8">
            Recent Reviews
          </h2>
          <div className="space-y-8">
            {reviews.map((review) => (
              <div key={review.id} className="relative pl-6 border-l border-zinc-800">
                <div className="flex items-center gap-3 mb-3">
                  <img 
                    src={review.userAvatar || `https://ui-avatars.com/api/?name=${review.userName}&background=14b8a6&color=fff`}
                    alt={review.userName}
                    className="w-8 h-8 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <div>
                    <h4 className="text-sm font-bold text-white">{review.userName}</h4>
                    <div className="flex items-center gap-1 text-amber-400 text-[10px]">
                      {[...Array(5)].map((_, i) => (
                        <Star 
                          key={i} 
                          size={8} 
                          className={i < Math.floor(review.rating) ? 'fill-amber-400' : 'text-zinc-700'} 
                        />
                      ))}
                      <span className="ml-1 text-zinc-500">{review.date}</span>
                    </div>
                  </div>
                </div>
                <p className="text-sm text-zinc-400 leading-relaxed italic">
                  "{review.content}"
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Sticky Action Bar */}
      <div className="fixed bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-zinc-950 via-zinc-950/90 to-transparent z-50">
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => onMessageHost(host.id)}
          className="w-full h-14 bg-teal-500 rounded-2xl flex items-center justify-center gap-3 shadow-lg shadow-teal-500/20 group overflow-hidden relative"
        >
          <div className="absolute inset-0 bg-white/10 translate-y-full group-hover:translate-y-0 transition-transform duration-500" />
          <MessageCircle size={20} className="text-white relative z-10" />
          <span className="text-white font-bold tracking-wide relative z-10">Message Host</span>
        </motion.button>
      </div>
    </div>
  );
};

export default PublicHostProfile;
