import React, { useEffect, useState, useRef } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import GastroExperienceDetail from './GastroExperienceDetail';
import { Star } from 'lucide-react';
import { supabase } from '../supabase';
import { Tour } from '../types';
import { useExchangeRate } from '../src/hooks/useExchangeRate';
import { DynamicPriceDisplay } from '../components/DynamicPriceDisplay';
import ExpertTeam from '../components/ExpertTeam';

const GASTRO_TEAM = [
  {
    id: 'g1',
    name: 'Tekuna Gachechiladze',
    expertise: 'Head Curator',
    avatar: 'https://images.unsplash.com/photo-1583394293214-28ded15ee548?auto=format&fit=crop&q=80&w=200',
    isVerified: true,
    description: "Personally overseeing the quality of every experience here."
  },
  {
    id: 'g2',
    name: 'Meriko Gubeladze',
    expertise: 'Traditional Chef',
    avatar: 'https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?auto=format&fit=crop&q=80&w=200',
    isVerified: true
  },
  {
    id: 'g3',
    name: 'Levan Kobiashvili',
    expertise: 'Gastro Historian',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=200',
    isVerified: true
  }
];

const ParallaxGastroCard = ({ exp, containerRef, handleExperienceClick }: any) => {
  const { convertPrice, currencySymbol } = useExchangeRate();
  const cardRef = useRef<HTMLDivElement>(null);
  const { scrollXProgress } = useScroll({
    target: cardRef,
    container: containerRef,
    axis: "x",
    offset: ["start end", "end start"]
  });
  
  // Parallax effect: image moves slightly as card scrolls
  const x = useTransform(scrollXProgress, [0, 1], ["-5%", "5%"]);
  
  return (
    <div ref={cardRef} key={exp.id} onClick={() => handleExperienceClick(exp)} className="w-[220px] flex-none group cursor-pointer snap-start">
      <div className="aspect-square rounded-[2.5rem] overflow-hidden bg-zinc-200 dark:bg-zinc-800 mb-3 relative border border-zinc-200 dark:border-white/5">
        <motion.img 
          src={exp.image} 
          style={{ x, scale: 1.2 }}
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" 
          alt={exp.title} 
          referrerPolicy="no-referrer" 
        />
        
        {/* Category Badge */}
        <div className="absolute top-3 left-3 px-2 py-1 bg-white/90 dark:bg-black/60 backdrop-blur-md rounded-lg border border-black/5 dark:border-white/10">
          <p className="text-[8px] font-black text-zinc-900 dark:text-white uppercase tracking-widest">{exp.listingCategory || (exp.types && exp.types[0]) || exp.category}</p>
        </div>
      </div>
      <div className="px-1">
        <h4 className="text-sm font-black text-white leading-tight mb-0.5 line-clamp-1">{exp.title}</h4>
        <p className="text-[10px] text-zinc-500 mb-1">Hosted by {exp.guideName}</p>
        <div className="flex items-center gap-1 mb-1">
          <span className="material-symbols-outlined text-xs text-white fill-1">star</span>
          <span className="text-[10px] font-bold text-white">{Number(exp.rating || 0).toFixed(1)}</span>
          <span className="text-[10px] text-zinc-500">({exp.reviews})</span>
        </div>
        <DynamicPriceDisplay priceGEL={exp.price} layout="small" prefix="From " />
      </div>
    </div>
  );
};

const GastroGuide: React.FC<{ onBack: () => void; onToggleNav?: (visible: boolean) => void; onDiscoverPairing?: () => void; onChatClick?: (id: string) => void; recommendation?: string; onViewGallery?: () => void; onExpertClick: (id: string) => void }> = ({ onBack, onToggleNav, onDiscoverPairing, onChatClick, recommendation, onViewGallery, onExpertClick }) => {
  const [selectedExperience, setSelectedExperience] = useState<Tour | null>(null);
  const [experiences, setExperiences] = useState<Tour[]>([]);
  const [loading, setLoading] = useState(true);
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [expResponse, teamResponse] = await Promise.all([
          supabase
            .from('tours')
            .select('*, profiles:guide_id(full_name, avatar_url)')
            .in('category', ['Food & Wine', 'Wine Tasting']),
          supabase
            .from('profiles')
            .select('id, full_name, role, avatar_url, base_clients_count, hourly_rate')
            .in('role', ['Sommelier', 'Local Expert', 'Gastro Guide'])
            .order('created_at', { ascending: true })
            .limit(5)
        ]);

        if (expResponse.data) {
          const uniqueTours = Array.from(new Map(expResponse.data.map((item: any) => [item.id, item])).values());
          setExperiences(uniqueTours.map((t: any) => ({
            ...t,
            bookedCount: t.booked_count,
            listingCategory: t.listing_category,
            guideId: t.guide_id,
            guideName: t.profiles?.full_name || t.guide_name,
            guideAvatar: t.profiles?.avatar_url || t.guide_avatar,
            maxParticipants: t.max_participants,
            pricingType: t.pricing_type,
            cancellationPolicy: t.cancellation_policy,
            atmosphere_description: t.atmosphere_description,
            wineSelection: t.wine_selection
          })));
        }

        if (teamResponse.data) {
          setTeamMembers(teamResponse.data.map(p => ({
            id: p.id,
            name: p.full_name,
            expertise: p.role,
            avatar: p.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(p.full_name || 'Expert')}&background=random&color=fff`,
            isVerified: true,
            base_clients_count: p.base_clients_count,
            hourly_rate: p.hourly_rate
          })));
        }
      } catch (err) {
        console.error('Error fetching gastro data:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleExperienceClick = (exp: Tour) => {
    setSelectedExperience(exp);
    if (onToggleNav) onToggleNav(false);
  };

  const handleBack = () => {
    if (selectedExperience) {
      setSelectedExperience(null);
      if (onToggleNav) onToggleNav(true);
    } else {
      onBack();
    }
  };

  if (selectedExperience) {
    return <GastroExperienceDetail experience={selectedExperience as any} onBack={handleBack} onBook={() => console.log('Booked')} onChatClick={onChatClick} onGuideClick={onExpertClick} onDiscoverPairing={onDiscoverPairing} recommendation={recommendation} />;
  }

  return (
    <div className="min-h-screen bg-[#0C0C0E] text-white font-sans pb-32 animate-view-open overflow-x-hidden">
      
      {/* Header */}
      <header className="px-6 pt-10 pb-4 flex items-center justify-between sticky top-0 bg-[#0C0C0E]/80 backdrop-blur-xl z-50">
        <button 
          onClick={handleBack}
          className="size-10 rounded-full flex items-center justify-center text-white active:scale-90 transition-all"
        >
          <span className="material-symbols-outlined text-2xl">arrow_back_ios</span>
        </button>
        <h1 className="text-xl font-black tracking-tight absolute left-1/2 -translate-x-1/2">Gastro Guide</h1>
        <button className="size-10 rounded-full flex items-center justify-center text-white/70 hover:text-primary active:scale-90 transition-all">
          <span className="material-symbols-outlined text-2xl">restaurant</span>
        </button>
      </header>

      {/* Hero Section */}
      <div className="h-[50vh] w-full flex flex-col justify-end p-8 bg-[#0C0C0E]">
        <h1 className="text-5xl font-light text-white mb-4">The Art of Georgian Flavor.</h1>
        <p className="text-[10px] uppercase tracking-[0.3em] text-zinc-400 mb-6">Discover culinary treasures, from traditional masterclasses to exclusive chef-led fine dining experiences.</p>
      </div>

      {/* Experience Cards */}
      <section className="mb-12">
        <div className="px-6 flex items-center justify-between mb-6">
          <h3 className="text-xl font-black tracking-tight">Experiences</h3>
          <button onClick={onViewGallery} className="text-xs font-bold text-primary flex items-center gap-1 group">
            Culinary Gallery
            <span className="material-symbols-outlined text-sm group-hover:translate-x-0.5 transition-transform">arrow_forward</span>
          </button>
        </div>
        <div ref={containerRef} className="flex overflow-x-auto no-scrollbar gap-4 px-6 pb-4 snap-x">
          {loading ? (
            <p className="px-6 text-zinc-500">Loading...</p>
          ) : experiences.length > 0 ? (
            experiences.map(exp => (
              <ParallaxGastroCard 
                key={exp.id} 
                exp={exp} 
                containerRef={containerRef} 
                handleExperienceClick={handleExperienceClick} 
              />
            ))
          ) : (
            <p className="px-6 text-zinc-500">No gastro experiences found.</p>
          )}
        </div>
      </section>

      {/* Expert Team Section */}
      {teamMembers.length > 0 && (
        <ExpertTeam 
          leadExpert={{...teamMembers[0], description: "Personally overseeing the quality of every experience here."}}
          team={teamMembers.slice(1)}
          onExpertClick={onExpertClick}
        />
      )}
    </div>
  );
};

export default GastroGuide;
