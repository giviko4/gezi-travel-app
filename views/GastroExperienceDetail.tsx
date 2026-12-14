import React from 'react';
import { motion } from 'motion/react';
import { 
  Leaf, 
  Flame, 
  History, 
  ChefHat, 
  Star, 
  MapPin, 
  MessageSquare, 
  ArrowLeft, 
  Calendar, 
  User, 
  ChevronRight, 
  Info, 
  MessageCircle 
} from 'lucide-react';
import PerfectMatch from '../components/PerfectMatch';
import { useLanguage } from '../contexts/LanguageContext';
import { DynamicPriceDisplay } from '../components/DynamicPriceDisplay';
import { Lightbox } from '../components/Lightbox';
import { useState, useMemo } from 'react';

interface Dish {
  name: string;
  region?: string;
  origin?: string;
  ingredient?: string;
  ingredients?: string;
  note?: string;
  story?: string;
  richness: number; // 1-5
  isVeg?: boolean;
  isSpicy?: boolean;
}

interface GastroExperience {
  id: string;
  guideId: string;
  title: string;
  heroImage?: string;
  image?: string;
  narrative?: string;
  atmosphere_description?: string;
  description?: string;
  price: number;
  category: string;
  duration: string;
  maxParticipants: number;
  rating: number;
  reviews: number;
  highlights?: string[];
  diningSetting?: string;
  dishes?: Dish[];
  gastronomy?: any[]; // For raw database field
  drinks?: string[];
  host?: {
    name: string;
    title: string;
    avatar: string;
    languages: string[];
  };
  guideName?: string;
  guideAvatar?: string;
  listingCategory?: string;
}

interface GastroExperienceDetailProps {
  experience: GastroExperience;
  onBack: () => void;
  onBook: () => void;
  onChatClick?: (id: string) => void;
  onGuideClick?: (id: string) => void;
  onDiscoverPairing?: () => void;
  recommendation?: string;
}

const GastroExperienceDetail: React.FC<GastroExperienceDetailProps> = ({ experience, onBack, onBook, onChatClick, onGuideClick, onDiscoverPairing, recommendation }) => {
  const { t } = useLanguage();
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const allImages = useMemo(() => [experience.heroImage || experience.image].filter(Boolean) as string[], [experience.heroImage, experience.image]);

  return (
    <div className="min-h-screen bg-[#0C0C0E] text-white font-sans pb-32 animate-view-open overflow-x-hidden">
      
      {/* Hero Image */}
      <div className="relative h-[45vh] w-full overflow-hidden rounded-b-2xl mb-8 cursor-pointer" onClick={() => setLightboxIndex(0)}>
        <img 
          src={experience.heroImage || experience.image} 
          className="w-full h-full object-cover"
          alt={experience.title}
          referrerPolicy="no-referrer"
        />
        <Lightbox images={allImages} index={lightboxIndex} onClose={() => setLightboxIndex(null)} />
        {/* Floating Back Button */}
        <div className="absolute top-10 left-6 z-50">
          <button 
            onClick={onBack}
            className="size-10 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center text-white active:scale-90 transition-all border border-white/10"
          >
            <ArrowLeft className="size-5" />
          </button>
        </div>
        <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-b from-black/60 to-transparent pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-[#0C0C0E] to-transparent pointer-events-none"></div>
      </div>

      {/* Title & Info */}
      <div className="px-6 mb-6 text-center flex flex-col items-center">
        <h2 className="text-3xl font-black mb-2 tracking-tight leading-tight">{experience.title}</h2>
        <div className="flex flex-wrap items-center justify-center gap-y-1 gap-x-2 text-sm text-zinc-500">
          <span className="font-bold text-white">{experience.listingCategory || experience.category}</span>
          <span>&middot;</span>
          <span>{experience.duration}</span>
          <span>&middot;</span>
          <span className="font-bold text-zinc-400 flex items-center gap-1">
            <Calendar className="size-3" />
            {t('gastro_flexible_schedule')}
          </span>
        </div>
        <p className="text-sm text-zinc-500 mt-1">
          {t('gastro_max_people', { count: experience.maxParticipants })} &middot; English, Georgian
        </p>
      </div>

      {/* Host Section - Styled like Explore page */}
      <section className="px-6 mb-8">
        <div className="border-t border-white/5 py-6">
          <div onClick={() => onGuideClick?.(experience.host?.id || experience.guideId || '')} className="flex items-center justify-between cursor-pointer group mb-6">
            <div className="flex items-center gap-4">
              <div className="relative">
                <div className="size-12 rounded-full overflow-hidden bg-zinc-800 flex items-center justify-center">
                  {(experience.host?.avatar || experience.guideAvatar) ? (
                    <img src={experience.host?.avatar || experience.guideAvatar} className="w-full h-full object-cover" alt={experience.host?.name || experience.guideName || 'Host'} referrerPolicy="no-referrer" />
                  ) : (
                    <User className="size-6 text-zinc-500" />
                  )}
                </div>
              </div>
              <div>
                <h3 className="font-bold text-white text-base">
                  {t('bookings_hosted_by')} {experience.host?.name?.split(' ')[0] || experience.guideName?.split(' ')[0] || 'Host'}
                </h3>
                <p className="text-sm text-zinc-500">{t('tour_new_host')}</p>
              </div>
            </div>
            <ChevronRight className="size-5 text-zinc-400 group-hover:text-white transition-colors" />
          </div>

          <button 
            onClick={(e) => {
              e.stopPropagation();
              onChatClick?.(experience.host?.id || experience.guideId || '');
            }}
            className="w-full py-3.5 bg-zinc-800/50 hover:bg-zinc-800 text-white font-bold rounded-2xl border border-white/5 flex items-center justify-center gap-2 active:scale-95 transition-all outline-none"
          >
            <MessageCircle className="size-5" />
            {t('tour_message_btn', { name: experience.host?.name?.split(' ')[0] || experience.guideName?.split(' ')[0] || 'Host' })}
          </button>
        </div>
        <div className="h-px bg-white/5 w-full"></div>
      </section>

      {/* Narrative Section */}
      <section className="px-6 py-4 relative">
        <h3 className="font-bold text-lg text-white mb-3">{t('gastro_narrative_title')}</h3>
        <p className="text-zinc-400 text-sm leading-relaxed italic whitespace-pre-line pl-2">
          {experience.atmosphere_description || experience.narrative || experience.description}
        </p>
      </section>

      <div className="px-6">
        <div className="h-px bg-white/5 w-full my-4"></div>
      </div>

      {/* Culinary Highlights */}
      <section className="px-6 py-4">
        <h3 className="font-bold text-lg text-white mb-3">{t('gastro_highlights_title')}</h3>
        <div className="flex flex-wrap gap-2">
          {(experience.highlights || ['Masterclass', 'Farm-to-Table', 'Wood-fired', 'Historical Recipe']).map((tag) => (
            <span key={tag} className="px-4 py-2 rounded-full bg-white/5 border border-white/10 text-[10px] font-black text-zinc-300 uppercase tracking-widest">
              {tag}
            </span>
          ))}
        </div>
      </section>

      <div className="px-6">
        <div className="h-px bg-white/5 w-full my-4"></div>
      </div>

      {/* The Dining Setting */}
      <section className="px-6 py-4">
        <h3 className="font-bold text-lg text-white mb-3">{t('gastro_dining_setting_title')}</h3>
        <p className="text-zinc-400 text-sm leading-relaxed italic pl-2">
          {experience.diningSetting || 'Traditional Village Kitchen'}
        </p>
      </section>

      <div className="px-6">
        <div className="h-px bg-white/5 w-full my-4"></div>
      </div>

      {/* Tasting Menu */}
      <section className="px-6 mb-12">
        <div className="mb-6 flex items-center gap-3">
          <h3 className="font-bold text-lg text-white">{t('gastro_tasting_menu_title')}</h3>
        </div>
        
        <div className="space-y-10">
          {(experience.dishes || experience.gastronomy || []).map((dish, i) => (
            <motion.div 
              key={i} 
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="flex flex-col gap-3"
            >
              <div className="space-y-2">
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-3">
                    <div className="size-1.5 rounded-full bg-white/40"></div>
                    <h4 className="text-base font-bold text-white tracking-tight">{dish.name}</h4>
                  </div>
                </div>
                
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-medium text-zinc-400">{dish.origin || dish.region}</span>
                  <span className="text-zinc-800">&middot;</span>
                  <span className="text-[#f59e0b] font-bold uppercase tracking-widest text-[9px]">{dish.ingredients || dish.ingredient}</span>
                </div>

                <p className="text-zinc-400 text-sm italic leading-relaxed">
                  "{dish.story || dish.note}"
                </p>

                <div className="flex items-center gap-3 pt-1">
                  <span className="text-[9px] font-black text-zinc-600 uppercase tracking-[0.25em]">{t('gastro_richness_label')}</span>
                  <div className="flex gap-1.5">
                    {[1, 2, 3, 4, 5].map((dot) => (
                      <div 
                        key={dot} 
                        className={`size-1.5 rounded-full transition-all duration-500 ${dot <= dish.richness ? 'bg-[#f59e0b] shadow-[0_0_4px_rgba(245,158,11,0.4)]' : 'bg-zinc-800'}`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {onDiscoverPairing && (
        <PerfectMatch 
          type="gastro" 
          onAction={onDiscoverPairing} 
          recommendation={recommendation}
        />
      )}

      {/* Location Section */}
      <section className="px-6 mb-8">
        <h3 className="text-2xl font-black tracking-tight mb-4">{t('gastro_location_title')}</h3>
        <div className="h-64 bg-[#1C1C1E] rounded-[2.5rem] flex items-center justify-center border border-white/5 relative overflow-hidden group cursor-pointer">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent"></div>
          <div className="relative z-10 flex flex-col items-center gap-3">
            <div className="size-14 rounded-full bg-primary/10 flex items-center justify-center text-primary border border-primary/20 shadow-2xl shadow-primary/20">
              <MapPin className="size-7" />
            </div>
            <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest">{t('gastro_view_on_map')}</p>
          </div>
        </div>
        <p className="text-xs text-zinc-500 mt-4 flex items-center gap-2">
          <Info className="size-3" />
          {t('gastro_exact_location_info')}
        </p>
      </section>

      {/* Reviews */}
      <section className="px-6 mb-12">
        <div className="flex items-center gap-2 mb-6">
          <Star className="size-6 text-accent-gold fill-accent-gold" />
          <h3 className="text-2xl font-black tracking-tight">{(experience.rating || 0).toFixed(1)} &middot; {experience.reviews || 0} {t('gastro_reviews_title')}</h3>
        </div>
        <div className="flex overflow-x-auto gap-4 no-scrollbar pb-2 -mx-6 px-6 mb-6">
          <div className="min-w-[280px] p-6 bg-[#1C1C1E] rounded-[2rem] border border-white/5">
            <div className="flex items-center gap-3 mb-4">
            <div className="size-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-black text-sm border border-primary/30">
              G
            </div>
              <div>
                <p className="font-bold text-white">Givia</p>
                <p className="text-[10px] text-zinc-500 uppercase tracking-widest">March 2026</p>
              </div>
            </div>
            <p className="text-sm text-zinc-400 leading-relaxed italic">"An absolutely unforgettable culinary journey. The flavors were authentic and the storytelling brought every dish to life."</p>
          </div>
        </div>
        <button className="w-full py-4 border border-white/20 rounded-full text-sm font-black hover:bg-white/5 transition-all active:scale-95">
          {t('gastro_edit_review')}
        </button>
      </section>

      {/* Reviews */}

      {/* FIXED BOTTOM BAR */}
      {lightboxIndex === null && (
        <div className="fixed bottom-0 left-0 right-0 p-4 sm:px-6 sm:py-5 bg-white/80 dark:bg-[#0C0C0E]/80 backdrop-blur-xl border-t border-zinc-200 dark:border-white/10 flex items-center justify-between z-[60]">
        <div className="flex flex-col">
          <DynamicPriceDisplay priceGEL={experience.price} layout="detail-bottom" suffix={` ${t('gastro_per_person')}`} />
          <p className="text-[10px] font-bold text-zinc-500 flex items-center gap-1 mt-1">
            <Calendar className="size-3" />
            {t('gastro_flexible_schedule')}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => onChatClick?.(experience.host?.id || experience.guideId)}
            className="size-12 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/5 flex items-center justify-center text-primary active:scale-95"
          >
            <MessageCircle className="size-5" />
          </button>
          <button 
            onClick={onBook}
            className="px-8 py-3.5 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 rounded-xl text-sm font-bold active:scale-95 transition-all shadow-sm min-w-[140px] hover:bg-zinc-50 dark:hover:bg-zinc-800"
          >
            {t('tour_book_btn')}
          </button>
        </div>
      </div>
      )}
    </div>
  );
};

export default GastroExperienceDetail;
