import React, { useState, useRef, useMemo } from 'react';
import { motion, AnimatePresence, useScroll, useTransform } from 'motion/react';
import { useLanguage } from '../contexts/LanguageContext';
import { useExchangeRate } from '../src/hooks/useExchangeRate';
import { supabase } from '../supabase';
import LazyImage from '../components/LazyImage';
import ExpertCard from '../components/ExpertCard';
import { Tour } from '../types';

interface SommelierReserveViewProps {
  onBack: () => void;
  onSommelierClick: (id: string) => void;
  tours: Tour[];
  onTourClick: (id: string) => void;
  pushView?: (view: string, params?: any) => void;
}

const SommelierExperienceThinnedCard = ({ exp, onTourClick, containerRef }: any) => {
  const { convertPrice, currency, currencySymbol } = useExchangeRate();
  const cardRef = useRef<HTMLDivElement>(null);
  const isGEL = currency === 'GEL';
  const convertedPrice = convertPrice(exp.price).toFixed(0);
  const priceSuffix = exp.pricingType === 'group' ? ' / group' : ' / person';

  const { scrollXProgress } = useScroll({
    target: cardRef,
    container: containerRef,
    axis: "x",
    offset: ["start end", "end start"]
  });

  const x = useTransform(scrollXProgress, [0, 1], ["-10%", "10%"]);

  return (
    <div 
      ref={cardRef}
      onClick={() => onTourClick(exp.id)} 
      className="w-full group cursor-pointer"
    >
      <div className="aspect-square rounded-[2.5rem] overflow-hidden bg-zinc-200 dark:bg-zinc-800 mb-3 relative border border-zinc-200 dark:border-white/5">
        <LazyImage 
          src={exp.image} 
          alt={exp.title} 
          imageStyle={{ x, scale: 1.2 }}
          className="w-full h-full object-cover" 
          imageProps={{ referrerPolicy: "no-referrer" }}
        />
        <div className="absolute top-3 left-3 px-2 py-1 bg-white/90 dark:bg-black/60 backdrop-blur-md rounded-lg border border-black/5 dark:border-white/10">
          <p className="text-[8px] font-bold text-zinc-900 dark:text-white tracking-widest">
            {exp.listingCategory || (exp.types && exp.types[0]) || "Sommelier's Pick"}
          </p>
        </div>
      </div>

      <div className="px-1">
        <h4 className="text-sm font-bold text-zinc-900 dark:text-white leading-tight mb-0.5 line-clamp-1 group-hover:text-zinc-700 dark:group-hover:text-zinc-200 transition-colors">
          {exp.title}
        </h4>

        <p className="text-[10px] text-zinc-400 font-medium flex items-center gap-1 mb-0.5">
          <span className="material-symbols-outlined text-[13px]">location_on</span>
          {exp.location}
        </p>

        <div className="flex items-center gap-1.5 mb-1 animate-fadeIn">
          <span className="material-symbols-outlined text-xs text-zinc-900 dark:text-white fill-1">star</span>
          <span className="text-[10px] font-bold text-zinc-900 dark:text-white">{Number(exp.rating || 4.8).toFixed(1)}</span>
          <span className="text-[10px] text-zinc-400">({exp.reviews || 12})</span>
        </div>

        <div className="flex items-baseline gap-1 mt-1">
          <span className="text-sm font-bold text-zinc-900 dark:text-white">
            ₾{exp.price}
          </span>
          <span className="text-[9px] text-zinc-500 font-semibold">{priceSuffix}</span>
        </div>
      </div>
    </div>
  );
};

const SommelierReserveView: React.FC<SommelierReserveViewProps> = ({ 
  onBack, 
  onSommelierClick, 
  tours, 
  onTourClick, 
  pushView 
}) => {
  const { t } = useLanguage();
  const { convertPrice, currency, currencySymbol } = useExchangeRate();
  const [selectedCategory, setSelectedCategory] = useState<'All' | 'Qvevri' | 'Amber' | 'Reserve'>('All');
  
  // Scroll hide/show navigation bar logic
  const lastScrollY = useRef(0);
  React.useEffect(() => {
    const handleScroll = () => {
      const currentY = window.scrollY;
      const navElement = document.querySelector('nav');
      if (navElement) {
        if (currentY > lastScrollY.current && currentY > 150) {
          // Scrolling down - hide nav
          navElement.style.transform = 'translateY(150%)';
          navElement.style.pointerEvents = 'none';
        } else if (currentY < lastScrollY.current) {
          // Scrolling up - show nav
          navElement.style.transform = 'translateY(0)';
          navElement.style.pointerEvents = 'auto';
        }
      }
      lastScrollY.current = currentY;
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      // Restore navigation state when leaving Sommelier Reserve
      const navElement = document.querySelector('nav');
      if (navElement) {
        navElement.style.transform = '';
        navElement.style.pointerEvents = '';
      }
    };
  }, []);

  // Advanced Filter Modal Active States
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [selectedWineTypes, setSelectedWineTypes] = useState<string[]>([]);
  const [selectedMethods, setSelectedMethods] = useState<string[]>([]);
  const [selectedRegions, setSelectedRegions] = useState<string[]>([]);
  const [minPrice, setMinPrice] = useState<number>(50);
  const [maxPrice, setMaxPrice] = useState<number>(1500);
  const [selectedRating, setSelectedRating] = useState<number>(0);
  const [dbFilteredTours, setDbFilteredTours] = useState<Tour[] | null>(null);
  const [loadingFiltered, setLoadingFiltered] = useState(false);

  // Temporary States inside the Filter Modal for instant counts
  const [tempWineTypes, setTempWineTypes] = useState<string[]>([]);
  const [tempMethods, setTempMethods] = useState<string[]>([]);
  const [tempRegions, setTempRegions] = useState<string[]>([]);
  const [tempMinPrice, setTempMinPrice] = useState<number>(50);
  const [tempMaxPrice, setTempMaxPrice] = useState<number>(1500);
  const [tempRating, setTempRating] = useState<number>(0);

  // For managing which section accordion is currently expanded ("type", "method", "region")
  const [expandedSection, setExpandedSection] = useState<'type' | 'method' | 'region' | null>(null);

  const [realSommeliers, setRealSommeliers] = useState<any[]>([]);
  const [sommeliersLoading, setSommeliersLoading] = useState(true);
  const [visibleCount, setVisibleCount] = useState(10);

  // Reset pagination when filters or category change
  React.useEffect(() => {
    setVisibleCount(10);
  }, [selectedCategory, dbFilteredTours]);

  React.useEffect(() => {
    const fetchExpertTeam = async () => {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, full_name, role, avatar_url, base_clients_count, hourly_rate, base_rating, base_review_count')
          .eq('role', 'Sommelier')
          .order('created_at', { ascending: true });

        if (error) throw error;
        if (data) setRealSommeliers(data);
      } catch (err) {
        console.error('Error fetching sommelier team:', err);
      } finally {
        setSommeliersLoading(false);
      }
    };
    fetchExpertTeam();
  }, []);

  const sommelierTours = useMemo(() => {
    return tours.filter(t => 
      t.category === 'Food & Wine' || 
      t.category === 'Wine Tasting' || 
      t.types?.includes('Wine Tasting')
    );
  }, [tours]);

  const getFilteredCount = (
    types: string[],
    methods: string[],
    regions: string[],
    minP: number,
    maxP: number,
    rating: number
  ) => {
    return sommelierTours.filter(tour => {
      // 1. Price check
      if (tour.price < minP || tour.price > maxP) return false;
      
      // 2. Rating check
      const tourRating = tour.rating || 4.8;
      if (rating > 0 && tourRating < rating) return false;

      // 3. Region check
      if (regions.length > 0) {
        const tourRegion = (tour as any).region || '';
        const hasRegion = regions.some(r => 
          tourRegion.toLowerCase().includes(r.toLowerCase()) ||
          tour.wineSelection?.some(w => w.region?.toLowerCase().includes(r.toLowerCase()))
        );
        if (!hasRegion) return false;
      }

      // 4. Wine Type check
      if (types.length > 0) {
        const hasType = tour.wineSelection?.some(w => 
          types.includes(w.type?.toUpperCase()) || 
          types.includes(w.color?.toUpperCase()) ||
          (w.color && types.some(t => t.toLowerCase() === w.color.toLowerCase()))
        );
        if (!hasType) return false;
      }

      // 5. Method check
      if (methods.length > 0) {
        const hasMethod = tour.wineSelection?.some(w => 
          methods.some(m => w.method?.toLowerCase() === m.toLowerCase())
        );
        if (!hasMethod) return false;
      }

      return true;
    }).length;
  };

  const openFilterModal = () => {
    setTempWineTypes([...selectedWineTypes]);
    setTempMethods([...selectedMethods]);
    setTempRegions([...selectedRegions]);
    setTempMinPrice(minPrice);
    setTempMaxPrice(maxPrice);
    setTempRating(selectedRating);
    setExpandedSection(null);
    setIsFilterModalOpen(true);
  };

  const showCount = useMemo(() => {
    return getFilteredCount(
      tempWineTypes,
      tempMethods,
      tempRegions,
      tempMinPrice,
      tempMaxPrice,
      tempRating
    );
  }, [tempWineTypes, tempMethods, tempRegions, tempMinPrice, tempMaxPrice, tempRating, sommelierTours]);

  // Dynamic Surgical Search Query to Supabase using Thin Schema
  const handleApplyFilters = async (
    types: string[],
    methods: string[],
    regions: string[],
    minP: number,
    maxP: number,
    rating: number
  ) => {
    setLoadingFiltered(true);
    // Persist to active states
    setSelectedWineTypes(types);
    setSelectedMethods(methods);
    setSelectedRegions(regions);
    setMinPrice(minP);
    setMaxPrice(maxP);
    setSelectedRating(rating);

    try {
      const query = supabase
        .from('tours')
        .select('*, profiles:guide_id(full_name, avatar_url)')
        .in('category', ['Food & Wine', 'Wine Tasting'])
        .gte('price', minP)
        .lte('price', maxP);

      const { data, error } = await query;
      
      if (error) {
        console.error('Supabase query error:', error);
        return;
      }

      if (data) {
        let mapped = data.map((t: any) => ({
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
        }));

        // Apply precise surgical checks on the nested fields
        if (types.length > 0) {
          mapped = mapped.filter((tour: Tour) => {
            const selection = tour.wineSelection || [];
            return selection.some((w: any) => 
              types.includes(w.type?.toUpperCase()) || 
              types.includes(w.color?.toUpperCase()) ||
              (w.color && types.some(t => t.toLowerCase() === w.color.toLowerCase()))
            );
          });
        }

        if (methods.length > 0) {
          mapped = mapped.filter((tour: Tour) => {
            const selection = tour.wineSelection || [];
            return selection.some((w: any) => 
              methods.some(m => w.method?.toLowerCase() === m.toLowerCase())
            );
          });
        }

        if (regions.length > 0) {
          mapped = mapped.filter((tour: Tour) => {
            const tourRegion = (tour as any).region || '';
            return regions.some(r => 
              tourRegion.toLowerCase().includes(r.toLowerCase()) ||
              tour.wineSelection?.some(w => w.region?.toLowerCase().includes(r.toLowerCase()))
            );
          });
        }

        if (rating > 0) {
          mapped = mapped.filter((tour: Tour) => {
            const tourRating = tour.rating || 4.8;
            return tourRating >= rating;
          });
        }

        setDbFilteredTours(mapped);
      }
    } catch (err) {
      console.error('Failed to apply filters:', err);
    } finally {
      setLoadingFiltered(false);
      setIsFilterModalOpen(false);
    }
  };

  const handleClearAll = () => {
    setTempWineTypes([]);
    setTempMethods([]);
    setTempRegions([]);
    setTempMinPrice(50);
    setTempMaxPrice(1500);
    setTempRating(0);
    
    // Clear active selections too
    setSelectedWineTypes([]);
    setSelectedMethods([]);
    setSelectedRegions([]);
    setMinPrice(50);
    setMaxPrice(1500);
    setSelectedRating(0);
    setDbFilteredTours(null);
    setIsFilterModalOpen(false);
    setSelectedCategory('All');
  };

  const baseToursList = useMemo(() => {
    return dbFilteredTours !== null ? dbFilteredTours : sommelierTours;
  }, [dbFilteredTours, sommelierTours]);

  const filteredTours = useMemo(() => {
    if (selectedCategory === 'All') return baseToursList;
    const query = selectedCategory.toLowerCase();
    
    return baseToursList.filter(tour => {
      // 1. Direct field checks for Winemaking Method
      const winemakingMethod = (tour as any).winemaking_method?.toLowerCase() || '';
      if (query === 'qvevri' && winemakingMethod === 'qvevri') return true;
      if (query === 'amber' && winemakingMethod === 'amber') return true;
      
      // 2. Checking wine selection custom object
      const hasWineMethod = tour.wineSelection?.some(w => w.method?.toLowerCase() === query);
      if (hasWineMethod) return true;
      
      const hasWineType = tour.wineSelection?.some(w => w.type?.toLowerCase() === query || w.color?.toLowerCase() === query);
      if (hasWineType) return true;
      
      const inTitle = (tour.title || '').toLowerCase().includes(query);
      const inDesc = (tour.description || '').toLowerCase().includes(query);
      const inCategory = (tour.category || '').toLowerCase().includes(query);
      const inTags = tour.tags ? tour.tags.some(tag => tag.toLowerCase().includes(query)) : false;
      const inTypes = tour.types ? tour.types.some(type => type.toLowerCase().includes(query)) : false;
      
      if (selectedCategory === 'Reserve') {
        const hasReserveWine = tour.wineSelection?.some(w => w.method?.toLowerCase() === 'classic method' || w.method?.toLowerCase() === 'oak aged');
        return inTitle || inDesc || inCategory || inTags || inTypes || tour.is_exclusive || tour.is_sommelier_pick || hasReserveWine;
      }
      
      return inTitle || inDesc || inCategory || inTags || inTypes;
    });
  }, [baseToursList, selectedCategory]);

  const featuredGroup = useMemo(() => {
    return [...filteredTours]
      .filter(t => (t.rating || 4.8) >= 4.5)
      .sort((a, b) => (b.rating || 4.8) - (a.rating || 4.8))
      .slice(0, 5);
  }, [filteredTours]);

  const gridGroupItems = useMemo(() => {
    const featuredIds = new Set(featuredGroup.map(t => t.id));
    return filteredTours.filter(t => !featuredIds.has(t.id));
  }, [filteredTours, featuredGroup]);

  const displayedGridItems = useMemo(() => {
    return gridGroupItems.slice(0, visibleCount);
  }, [gridGroupItems, visibleCount]);

  const historicCellarsTours = useMemo(() => {
    return filteredTours.filter(t => {
      const winemakingMethod = (t as any).winemaking_method?.toLowerCase() || '';
      const methodText = winemakingMethod.replace('_', ' ');
      if (methodText === 'qvevri' || methodText === 'oak aged' || methodText === 'oak_aged') return true;

      const selection = t.wineSelection || [];
      return selection.some((w: any) => {
        const m = (w.method || '').toLowerCase().replace('_', ' ');
        return m === 'qvevri' || m === 'oak aged' || m === 'oak_aged';
      });
    });
  }, [filteredTours]);

  const teamContainerRef = useRef<HTMLDivElement>(null);
  const featuredScrollRef = useRef<HTMLDivElement>(null);

  return (
    <div className="min-h-screen bg-white dark:bg-[#0C0C0E] text-zinc-900 dark:text-white font-sans pb-32 animate-view-open overflow-x-hidden transition-colors duration-300">
      
      {/* Header Bar */}
      <header className="pt-12 px-6 pb-6 bg-white dark:bg-[#0C0C0E] border-b border-zinc-100 dark:border-white/5 transition-colors duration-300">
        {/* Back Arrow Button */}
        <button 
          onClick={onBack}
          className="size-10 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all active:scale-90 mb-6 text-zinc-900 dark:text-white"
        >
          <span className="material-symbols-outlined text-lg">arrow_back</span>
        </button>
        
        {/* Title & Subtitle */}
        <div className="mb-6">
          <h1 className="text-4xl font-bold text-zinc-900 dark:text-white tracking-tight leading-tight">Sommelier Reserve</h1>
          <p className="text-sm font-normal text-zinc-500 dark:text-zinc-400 mt-2 max-w-xl">
            Exclusive wine tastings and historical cellar tours curated by Master Sommeliers.
          </p>
        </div>

        {/* Horizontal Wine Category Pills & Filter Button */}
        <div className="flex items-center justify-between gap-2 -mx-6 px-6">
          <div className="flex overflow-x-auto no-scrollbar gap-2 flex-grow py-2 snap-x">
            {(['All', 'Qvevri', 'Amber', 'Reserve'] as const).map(cat => {
              const isActive = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`snap-start flex-none text-xs font-semibold rounded-full px-5 py-2 border transition-all active:scale-[0.93] duration-150 ${
                    isActive 
                      ? "bg-zinc-900 border-zinc-900 text-white dark:bg-white dark:border-white dark:text-black font-bold"
                      : "bg-white dark:bg-zinc-900 border-zinc-200 dark:border-white/5 text-zinc-500 hover:border-zinc-300"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
          <button
            onClick={openFilterModal}
            className="flex-none size-10 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-800 active:scale-95 transition-all text-zinc-900 dark:text-white shrink-0"
            title="Advanced Filters"
          >
            <span className="material-symbols-outlined text-lg">tune</span>
          </button>
        </div>
      </header>

      {/* 1. Sommelier's Choice Carousel */}
      <section className="mb-12 mt-6">
        <div className="px-6 flex items-center justify-between mb-4">
          <div className="flex flex-col animate-fadeIn">
            <h3 className="text-xl font-black tracking-tight text-zinc-900 dark:text-white">Sommelier's Choice</h3>
            <p className="text-[10px] text-zinc-500 font-bold tracking-wider mt-0.5">Top-rated curated tastings (Rating ≥ 4.5)</p>
          </div>
          <button 
            onClick={() => pushView?.('tours_list', { type: 'category', value: 'Wine & Cellars', initialSheetMode: 'hidden' })}
            className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1 group"
          >
            {t('explore_view_all')}
            <span className="material-symbols-outlined text-[14px] group-hover:translate-x-1 transition-transform">arrow_forward</span>
          </button>
        </div>

        {featuredGroup.length > 0 ? (
          <div ref={featuredScrollRef} className="flex overflow-x-auto no-scrollbar gap-4 -mx-6 pb-4">
            <div className="flex-none w-[30px]" />
            {featuredGroup.map(exp => (
              <div key={exp.id} className="w-[200px] flex-none">
                <SommelierExperienceThinnedCard 
                  exp={exp} 
                  onTourClick={onTourClick} 
                  containerRef={featuredScrollRef}
                />
              </div>
            ))}
            <div className="flex-none w-[30px]" />
          </div>
        ) : (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mx-6 bg-white dark:bg-zinc-900 rounded-[2.5rem] p-12 text-center border border-zinc-200 dark:border-white/5 shadow-sm flex flex-col items-center"
          >
            <div className="size-16 rounded-full bg-zinc-50 dark:bg-zinc-800 flex items-center justify-center mb-4">
              <span className="material-symbols-outlined text-3xl text-zinc-300 dark:text-zinc-600">auto_awesome</span>
            </div>
            <h4 className="text-zinc-900 dark:text-white font-bold text-sm mb-1">No premium selections</h4>
            <p className="text-zinc-400 dark:text-zinc-500 text-[10px] font-medium tracking-widest mb-6">Try adjusting your premium filters</p>
            <button 
              onClick={handleClearAll}
              className="px-6 py-2.5 bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 rounded-full text-[10px] font-bold tracking-widest hover:scale-105 active:scale-95 transition-all"
            >
              Reset Filters
            </button>
          </motion.div>
        )}
      </section>

      {/* 2. Scalable Discovery Grid */}
      <section className="mb-12">
        <div className="px-6 flex flex-col mb-6 animate-fadeIn">
          <h3 className="text-xl font-black tracking-tight text-zinc-900 dark:text-white">Explore the Collection</h3>
          <p className="text-[10px] text-zinc-500 font-bold tracking-wider mt-0.5">Diversity of Georgian Terroir & Winemaking</p>
        </div>

        {displayedGridItems.length > 0 ? (
          <div className="flex flex-col">
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 px-6 pb-4">
              {displayedGridItems.map(exp => (
                <div key={exp.id} className="w-full">
                  <SommelierExperienceThinnedCard 
                    exp={exp} 
                    onTourClick={onTourClick} 
                  />
                </div>
              ))}
            </div>
            
            {gridGroupItems.length > visibleCount && (
              <div className="px-6 mt-8 flex justify-center">
                <button 
                  onClick={() => setVisibleCount(prev => prev + 10)}
                  className="w-full py-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 rounded-2xl text-xs font-bold tracking-widest text-zinc-900 dark:text-white hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-all active:scale-[0.98] shadow-sm"
                >
                  VIEW MORE
                </button>
              </div>
            )}
          </div>
        ) : (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mx-6 bg-white dark:bg-zinc-900 rounded-[2.5rem] p-12 text-center border border-zinc-200 dark:border-white/5 shadow-sm flex flex-col items-center"
          >
            <div className="size-16 rounded-full bg-zinc-50 dark:bg-zinc-800 flex items-center justify-center mb-4">
              <span className="material-symbols-outlined text-3xl text-zinc-300 dark:text-zinc-600">grid_view</span>
            </div>
            <h4 className="text-zinc-900 dark:text-white font-bold text-sm mb-1">No matching experiences</h4>
            <p className="text-zinc-400 dark:text-zinc-500 text-[10px] font-medium tracking-widest mb-6">Explore the full collection by resetting filters</p>
            <button 
              onClick={handleClearAll}
              className="px-6 py-2.5 bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 rounded-full text-[10px] font-bold tracking-widest hover:scale-105 active:scale-95 transition-all border border-transparent dark:border-zinc-200"
            >
              Reset Filters
            </button>
          </motion.div>
        )}
      </section>

      {/* Expert Team Section */}
      <section className="mt-12 mb-8">
        <div className="px-6 mb-4">
          <h3 className="text-xl font-black tracking-tight text-zinc-900 dark:text-white">Expert Team</h3>
          <p className="text-[10px] text-zinc-500 font-bold tracking-wider mt-0.5">Meet our master curators</p>
        </div>
        
        <div ref={teamContainerRef} className="flex overflow-x-auto no-scrollbar gap-4 -mx-6 pb-4">
          <div className="flex-none w-[30px]" />
          
          {sommeliersLoading ? (
            [1, 2, 3].map((i) => (
              <div key={i} className="w-72 flex-none bg-white dark:bg-zinc-900 rounded-[2.5rem] p-6 border border-zinc-200 dark:border-white/10 animate-pulse">
                <div className="size-16 rounded-2xl bg-zinc-100 dark:bg-zinc-800 mb-4" />
                <div className="h-5 w-32 bg-zinc-100 dark:bg-zinc-800 rounded mb-1" />
                <div className="h-3 w-24 bg-zinc-100 dark:bg-zinc-800 rounded mb-5" />
                <div className="h-16 w-[calc(100%+5px)] -mx-[2.5px] bg-white dark:bg-zinc-900 border border-zinc-100 dark:border-white/5 rounded-xl mb-5" />
                <div className="h-11 w-[calc(100%+5px)] -mx-[2.5px] bg-zinc-100 dark:bg-zinc-800 rounded-xl" />
              </div>
            ))
          ) : realSommeliers.length > 0 ? (
            realSommeliers.map((member) => (
              <ExpertCard 
                key={member.id}
                expert={member}
                onClick={onSommelierClick}
              />
            ))
          ) : (
            // Fallback for no sommeliers found
            <div className="px-6 py-8 text-center bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 rounded-3xl ml-6 mr-6 w-full">
              <p className="text-xs text-zinc-500 font-medium tracking-wide">Expert curators will be appearing here shortly.</p>
            </div>
          )}
          <div className="flex-none w-[30px]" />
        </div>
      </section>

      {/* Trust Footer */}
      <footer className="px-6 py-8 mb-12 flex flex-col items-center justify-center border-t border-white/5">
        <div className="flex items-center gap-2 text-zinc-500 mb-1.5 animate-fadeIn">
          <span className="material-symbols-outlined text-base">verified_user</span>
          <span className="text-[10px] font-bold tracking-[0.14em]">Sommelier Certified</span>
        </div>
        <p className="text-center text-[10px] font-medium text-zinc-400 max-w-xs leading-relaxed italic">
          "Each experience is manually verified by our Master Sommelier team."
        </p>
      </footer>

      {/* SOLID MONOCHROME KLARNA-STYLE ADVANCED FILTER MODAL */}
      <AnimatePresence>
        {isFilterModalOpen && (
          <div className="fixed inset-0 z-[150] flex items-end justify-center">
            {/* Backdrop */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsFilterModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />

            {/* Modal Container: Solid background, large top corner radius */}
            <motion.div 
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 30 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-lg bg-zinc-950 border-t border-white/10 rounded-t-[2.5rem] flex flex-col relative text-white h-[90vh] z-10"
            >
              {/* Top Handle Pill */}
              <div className="w-12 h-1 bg-white/20 rounded-full mx-auto mt-4 mb-2 flex-none" />

              {/* Header Bar */}
              <div className="px-6 py-4 flex items-center justify-between border-b border-white/5 flex-none">
                <span className="w-10" /> {/* Spacer to balance Close button */}
                <h3 className="text-xl font-bold tracking-tight text-white font-sans text-center">Filter</h3>
                <button 
                  onClick={() => setIsFilterModalOpen(false)}
                  className="size-10 flex items-center justify-center rounded-full border border-white/10 hover:bg-white/5 active:scale-95 transition-all"
                  aria-label="Close filters"
                >
                  <span className="material-symbols-outlined text-lg text-white">close</span>
                </button>
              </div>

              {/* Scrollable Midsection of Filters */}
              <div className="flex-1 overflow-y-auto px-6 py-6 space-y-5 no-scrollbar select-none text-white">
                
                {/* SECTION BLOCK 1: GROUPED ROWS FOR TYPE, METHOD, REGION */}
                <div className="bg-zinc-900 border border-white/10 rounded-[2rem] overflow-hidden divide-y divide-white/10">
                  
                  {/* Wine Type Row */}
                  <div>
                    <button 
                      type="button"
                      onClick={() => setExpandedSection(expandedSection === 'type' ? null : 'type')}
                      className="w-full flex items-center justify-between p-5 text-left hover:bg-white/[0.02] active:bg-white/5 transition-all"
                    >
                      <span className="text-sm font-bold text-white font-sans">Wine Type</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-white/50">
                          {tempWineTypes.length > 0 ? tempWineTypes.map(t => t.charAt(0) + t.slice(1).toLowerCase()).join(', ') : 'All'}
                        </span>
                        <span className={`material-symbols-outlined text-lg text-white/40 transform transition-transform duration-200 ${expandedSection === 'type' ? 'rotate-90 text-white' : ''}`}>
                          chevron_right
                        </span>
                      </div>
                    </button>
                    
                    {expandedSection === 'type' && (
                      <div className="p-5 bg-black/40 border-t border-white/5 grid grid-cols-2 gap-2 animate-fadeIn">
                        {[
                          { id: 'RED', label: 'Red' },
                          { id: 'WHITE', label: 'White' },
                          { id: 'AMBER', label: 'Amber' },
                          { id: 'ROSE', label: 'Rosé' }
                        ].map(type => {
                          const isChecked = tempWineTypes.includes(type.id);
                          return (
                            <button
                              key={type.id}
                              type="button"
                              onClick={() => {
                                if (isChecked) {
                                  setTempWineTypes(prev => prev.filter(t => t !== type.id));
                                } else {
                                  setTempWineTypes(prev => [...prev, type.id]);
                                }
                              }}
                              className={`flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all ${
                                isChecked 
                                  ? 'bg-white border-white text-black font-bold' 
                                  : 'bg-zinc-900 border-white/5 text-white/80 hover:border-white/20'
                              }`}
                            >
                              <div className={`size-4 rounded flex items-center justify-center border transition-colors ${
                                isChecked ? 'border-black bg-black' : 'border-white/30'
                              }`}>
                                {isChecked && <span className="material-symbols-outlined text-[10px] font-bold text-white leading-none">check</span>}
                              </div>
                              <span className="text-xs">{type.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Winemaking Method Row */}
                  <div>
                    <button 
                      type="button"
                      onClick={() => setExpandedSection(expandedSection === 'method' ? null : 'method')}
                      className="w-full flex items-center justify-between p-5 text-left hover:bg-white/[0.02] active:bg-white/5 transition-all"
                    >
                      <span className="text-sm font-bold text-white font-sans">Winemaking Method</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-white/50">
                          {tempMethods.length > 0 ? tempMethods.join(', ') : 'All'}
                        </span>
                        <span className={`material-symbols-outlined text-lg text-white/40 transform transition-transform duration-200 ${expandedSection === 'method' ? 'rotate-90 text-white' : ''}`}>
                          chevron_right
                        </span>
                      </div>
                    </button>
                    
                    {expandedSection === 'method' && (
                      <div className="p-5 bg-black/40 border-t border-white/5 grid grid-cols-2 gap-2 animate-fadeIn">
                        {[
                          { id: 'Qvevri', label: 'Qvevri' },
                          { id: 'Oak Aged', label: 'Oak Aged' },
                          { id: 'Classic Method', label: 'Classic' },
                          { id: 'Stainless Steel', label: 'Stainless' }
                        ].map(method => {
                          const isChecked = tempMethods.includes(method.id);
                          return (
                            <button
                              key={method.id}
                              type="button"
                              onClick={() => {
                                if (isChecked) {
                                  setTempMethods(prev => prev.filter(m => m !== method.id));
                                } else {
                                  setTempMethods(prev => [...prev, method.id]);
                                }
                              }}
                              className={`flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all ${
                                isChecked 
                                  ? 'bg-white border-white text-black font-bold' 
                                  : 'bg-zinc-900 border-white/5 text-white/80 hover:border-white/20'
                              }`}
                            >
                              <div className={`size-4 rounded flex items-center justify-center border transition-colors ${
                                isChecked ? 'border-black bg-black' : 'border-white/30'
                              }`}>
                                {isChecked && <span className="material-symbols-outlined text-[10px] font-bold text-white leading-none">check</span>}
                              </div>
                              <span className="text-xs">{method.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Region Row */}
                  <div>
                    <button 
                      type="button"
                      onClick={() => setExpandedSection(expandedSection === 'region' ? null : 'region')}
                      className="w-full flex items-center justify-between p-5 text-left hover:bg-white/[0.02] active:bg-white/5 transition-all"
                    >
                      <span className="text-sm font-bold text-white font-sans">Region</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-white/50">
                          {tempRegions.length > 0 ? tempRegions.join(', ') : 'All'}
                        </span>
                        <span className={`material-symbols-outlined text-lg text-white/40 transform transition-transform duration-200 ${expandedSection === 'region' ? 'rotate-90 text-white' : ''}`}>
                          chevron_right
                        </span>
                      </div>
                    </button>
                    
                    {expandedSection === 'region' && (
                      <div className="p-5 bg-black/40 border-t border-white/5 grid grid-cols-2 gap-2 animate-fadeIn">
                        {[
                          { id: 'Kakheti', label: 'Kakheti' },
                          { id: 'Kartli', label: 'Kartli' },
                          { id: 'Imereti', label: 'Imereti' },
                          { id: 'Racha', label: 'Racha' }
                        ].map(region => {
                          const isChecked = tempRegions.includes(region.id);
                          return (
                            <button
                              key={region.id}
                              type="button"
                              onClick={() => {
                                if (isChecked) {
                                  setTempRegions(prev => prev.filter(r => r !== region.id));
                                } else {
                                  setTempRegions(prev => [...prev, region.id]);
                                }
                              }}
                              className={`flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all ${
                                isChecked 
                                  ? 'bg-white border-white text-black font-bold' 
                                  : 'bg-zinc-900 border-white/5 text-white/80 hover:border-white/20'
                              }`}
                            >
                              <div className={`size-4 rounded flex items-center justify-center border transition-colors ${
                                isChecked ? 'border-black bg-black' : 'border-white/30'
                              }`}>
                                {isChecked && <span className="material-symbols-outlined text-[10px] font-bold text-white leading-none">check</span>}
                              </div>
                              <span className="text-xs">{region.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                </div>

                {/* SECTION BLOCK 2: PRICE RANGE BOX WITH HISTOGRAM & INPUTS */}
                <div className="bg-zinc-900 border border-white/10 rounded-[2rem] p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white font-sans">Price</span>
                    <span className="text-xs font-bold text-white/70">₾{tempMinPrice} — ₾{tempMaxPrice}</span>
                  </div>

                  {/* Monochrome Bar Chart Histogram */}
                  <div className="h-10 w-full flex items-end justify-between gap-0.5 px-1 select-none pt-2 text-[#C2A24F]">
                    {[15, 25, 30, 45, 60, 50, 45, 30, 25, 40, 55, 75, 90, 80, 65, 40, 30, 48, 70, 85, 60, 35, 20, 10].map((heightPct, idx) => {
                      const barPrice = 50 + (idx / 23) * 1450;
                      const isActive = barPrice >= tempMinPrice && barPrice <= tempMaxPrice;
                      return (
                        <div 
                          key={idx} 
                          className="w-full rounded-t-sm transition-all duration-300"
                          style={{ 
                            height: `${heightPct}%`, 
                            backgroundColor: 'currentColor',
                            opacity: isActive ? 0.9 : 0.1
                          }}
                        />
                      );
                    })}
                  </div>

                  {/* Dual Handle Range Slider Track Wrapper */}
                  <div className="relative w-full h-8 flex items-center">
                    {/* Background Bar */}
                    <div className="absolute left-0 right-0 h-1 bg-white/10 rounded-full" />
                    
                    {/* Selected Active Bar */}
                    <div 
                      className="absolute h-1 bg-white rounded-full" 
                      style={{
                        left: `${((tempMinPrice - 50) / 1450) * 100}%`,
                        right: `${100 - ((tempMaxPrice - 50) / 1450) * 100}%`
                      }}
                    />

                    {/* Left Slider Input */}
                    <input 
                      type="range"
                      min="50"
                      max="1500"
                      step="50"
                      value={tempMinPrice}
                      onChange={(e) => {
                        const val = Math.min(Number(e.target.value), tempMaxPrice - 50);
                        setTempMinPrice(val);
                      }}
                      className="absolute w-full h-2 bg-transparent appearance-none pointer-events-none cursor-pointer accent-white [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:size-6 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-black shadow-sm"
                    />

                    {/* Right Slider Input */}
                    <input 
                      type="range"
                      min="50"
                      max="1500"
                      step="50"
                      value={tempMaxPrice}
                      onChange={(e) => {
                        const val = Math.max(Number(e.target.value), tempMinPrice + 50);
                        setTempMaxPrice(val);
                      }}
                      className="absolute w-full h-2 bg-transparent appearance-none pointer-events-none cursor-pointer accent-white [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:size-6 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-black shadow-sm"
                    />
                  </div>

                  {/* Inputs for Min and Max price */}
                  <div className="flex items-center gap-3">
                    <div className="flex-1 flex items-center gap-2 px-4 py-3 bg-zinc-950 border border-white/10 rounded-2xl">
                      <span className="text-white/40 text-xs font-medium">₾</span>
                      <input 
                        type="number"
                        min="50"
                        max="1500"
                        value={tempMinPrice}
                        onChange={(e) => {
                          const val = Math.max(50, Math.min(Number(e.target.value), tempMaxPrice - 50));
                          setTempMinPrice(val);
                        }}
                        className="bg-transparent text-white font-bold text-sm w-full outline-none focus:ring-0 border-none p-0"
                      />
                    </div>
                    <span className="text-white/30 font-medium">—</span>
                    <div className="flex-1 flex items-center gap-2 px-4 py-3 bg-zinc-950 border border-white/10 rounded-2xl">
                      <span className="text-white/40 text-xs font-medium">₾</span>
                      <input 
                        type="number"
                        min="50"
                        max="1500"
                        value={tempMaxPrice}
                        onChange={(e) => {
                          const val = Math.min(1500, Math.max(Number(e.target.value), tempMinPrice + 50));
                          setTempMaxPrice(val);
                        }}
                        className="bg-transparent text-white font-bold text-sm w-full outline-none focus:ring-0 border-none p-0"
                      />
                    </div>
                  </div>
                </div>

                {/* SECTION BLOCK 3: RATING SECTION WITH 5 STARS */}
                <div className="bg-zinc-900 border border-white/10 rounded-[2rem] p-6 flex items-center justify-between">
                  <div>
                    <span className="text-sm font-bold text-white font-sans">Rating</span>
                    {tempRating > 0 && <span className="ml-2 text-xs text-white/50 font-medium">({tempRating}+ stars)</span>}
                  </div>
                  
                  {/* Highlight active stars */}
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const isStarred = star <= tempRating;
                      return (
                        <button
                          key={star}
                          type="button"
                          onClick={() => {
                            setTempRating(tempRating === star ? 0 : star);
                          }}
                          className="hover:scale-110 active:scale-90 transition-all p-0.5"
                          aria-label={`Rate ${star} and above`}
                        >
                          <span className={`material-symbols-outlined text-2xl ${
                            isStarred ? 'text-amber-400' : 'text-white/20'
                          }`} style={{ fontVariationSettings: isStarred ? '"FILL" 1' : '"FILL" 0' }}>
                            star
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

              </div>

              {/* SECTION BLOCK 4: STICKY BOTTOM ACTION BAR */}
              <div className="sticky bottom-0 bg-zinc-950 border-t border-white/11 p-6 flex gap-4 flex-none">
                {/* Clear all Button */}
                <button
                  onClick={handleClearAll}
                  className="flex-1 py-4.5 border border-white/10 hover:bg-white/5 rounded-2xl text-xs font-bold tracking-widest transition-all active:scale-95 bg-zinc-900 text-white"
                >
                  Clear all {(tempWineTypes.length + tempMethods.length + tempRegions.length + (tempMinPrice > 50 || tempMaxPrice < 1500 ? 1 : 0) + (tempRating > 0 ? 1 : 0)) > 0 ? `(${tempWineTypes.length + tempMethods.length + tempRegions.length + (tempMinPrice > 50 || tempMaxPrice < 1500 ? 1 : 0) + (tempRating > 0 ? 1 : 0)})` : ''}
                </button>
                
                {/* Apply Button showing real-time experiences [N] count */}
                <button
                  onClick={() => handleApplyFilters(tempWineTypes, tempMethods, tempRegions, tempMinPrice, tempMaxPrice, tempRating)}
                  disabled={loadingFiltered}
                  className="flex-1 py-4.5 bg-white text-black rounded-2xl text-xs text-center font-bold tracking-widest transition-all active:scale-95 hover:bg-white/90 disabled:opacity-50"
                >
                  {loadingFiltered ? 'Applying...' : `Show ${showCount} experiences`}
                </button>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SommelierReserveView;
