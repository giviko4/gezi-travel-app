import React, { useState, useEffect, useMemo } from 'react';
import { CarProfile, Jeep, Van, Car } from '@phosphor-icons/react';
import { supabase } from '../supabase';
import { BusinessSpot, TransportListing } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import TransferWizard from './TransferWizard';
import { DynamicPriceDisplay } from '../components/DynamicPriceDisplay';

interface ExplorerPartnersProps {
  onBack: () => void;
  onSpotClick?: (id: string, data?: any) => void;
  onToggleNav?: (visible: boolean) => void; 
  partners: BusinessSpot[]; // Added prop
}

// Union Type for unified list
type MixedListing = 
  | (BusinessSpot & { kind: 'spot'; title?: string }) 
  | (TransportListing & { 
      kind: 'vehicle'; 
      driver_avatar?: string; 
      driver_name?: string;
      company_name?: string; 
      company_avatar?: string; 
      name: string;
      location: string;
      rating: number;
      image?: string;
      is_company: boolean;
    });

const ExplorerPartners: React.FC<ExplorerPartnersProps> = ({ onBack, onSpotClick, onToggleNav, partners }) => {
  const { t } = useLanguage();
  const [activeCategory, setActiveCategory] = useState('Transport'); 
  const [items, setItems] = useState<MixedListing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // Search & Filter State
  const [pickup, setPickup] = useState('');
  const [destination, setDestination] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [paxFilter, setPaxFilter] = useState(1);
  
  // Sidebar Filters
  const [providerType, setProviderType] = useState<'All' | 'Company' | 'Private'>('All');
  const [vehicleTypeFilter, setVehicleTypeFilter] = useState<string>('All');
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 1000]);
  
  // Booking State
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);

  const categories = [
    { id: 'Transport', label: t('partners_type_transport'), icon: 'local_taxi' }, 
    { id: 'Food & Drink', label: t('partners_type_food'), icon: 'restaurant' },
    { id: 'Accommodation', label: t('partners_type_accom'), icon: 'hotel' },
    { id: 'Experience', label: t('partners_type_exp'), icon: 'local_activity' },
    { id: 'Shopping', label: t('partners_type_shop'), icon: 'store' },
    { id: 'All', label: t('partners_type_all'), icon: 'apps' },
  ];

  // Hide Nav when in this immersive view
  useEffect(() => {
      if (onToggleNav) onToggleNav(true);
      return () => { if (onToggleNav) onToggleNav(true); };
  }, [onToggleNav]);

  useEffect(() => {
    setIsLoading(true);
    let mixedResults: MixedListing[] = [];

    // 1. Filter Business Spots from props locally
    let filteredSpots = partners;
    if (activeCategory !== 'All' && activeCategory !== 'Transport') {
      filteredSpots = partners.filter(p => p.businessType === activeCategory);
    }
    
    const mappedSpots = filteredSpots.map((item) => ({
          ...item,
          kind: 'spot',
          businessType: item.businessType,
          type: item.type || 'Business',
          bookedCount: item.bookedCount || 0
    })) as MixedListing[];
      
    if (activeCategory === 'Transport') {
           const transportSpots = mappedSpots.filter(s => s.kind === 'spot' && s.businessType === 'Transport');
           mixedResults = [...mixedResults, ...transportSpots];
    } else {
           mixedResults = [...mixedResults, ...mappedSpots];
    }

    // 2. Fetch Transport Listings (REMOVED - Not used yet or missing table)
    // if (activeCategory === 'Transport' || activeCategory === 'All') { ... }

    // Sort by rating desc
    mixedResults.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    setItems(mixedResults);
    setIsLoading(false);
  }, [activeCategory, partners]);
; // Added partners to dependency

  const filteredItems = useMemo(() => {
      return items.filter(item => {
          // 1. Text Search (Pickup/Dest or Name)
          const searchStr = `${pickup} ${destination}`.trim().toLowerCase();
          const nameMatch = (item.name || item.title || '').toLowerCase().includes(searchStr);
          const locMatch = (item.location || '').toLowerCase().includes(searchStr);
          
          if (searchStr && !(nameMatch || locMatch)) return false;

          // 2. Transport Specific Filters
          if (item.kind === 'vehicle') {
              if (providerType === 'Company' && !item.is_company) return false;
              if (providerType === 'Private' && item.is_company) return false;
              
              if (vehicleTypeFilter !== 'All' && item.vehicle_type !== vehicleTypeFilter) return false;
              
              if (item.capacity_pax < paxFilter) return false;
              
              const price = item.pricing?.base_price || 0;
              if (price < priceRange[0] || price > priceRange[1]) return false;
          }

          return true;
      });
  }, [items, pickup, destination, providerType, vehicleTypeFilter, paxFilter, priceRange]);

  const handleBookClick = (item: MixedListing) => {
      if (item.kind === 'vehicle') {
          setSelectedVehicleId(item.id);
          if (item.company_id) setSelectedCompanyId(item.company_id);
      } else {
          onSpotClick?.(item.id, item);
      }
  };

  if (selectedVehicleId) {
      return (
          <TransferWizard 
              onBack={() => { setSelectedVehicleId(null); setSelectedCompanyId(null); }}
              onBookingComplete={() => { setSelectedVehicleId(null); setSelectedCompanyId(null); }}
              initialVehicleId={selectedVehicleId}
              preSelectedCompanyId={selectedCompanyId || undefined}
          />
      );
  }

  // --- SUBCOMPONENTS ---

  const FilterPill = ({ active, label, onClick }: any) => (
      <button 
        onClick={onClick}
        className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all active:scale-[0.93] duration-150 ${
            active 
            ? 'bg-zinc-900 dark:bg-white text-white dark:text-black border-zinc-900 dark:border-white shadow-lg' 
            : 'bg-transparent border-zinc-200 dark:border-white/10 text-zinc-500 hover:border-zinc-300 dark:hover:border-white/20'
        }`}
      >
          {label}
      </button>
  );

  const TransportCard: React.FC<{ item: MixedListing }> = ({ item }) => {
      const isVehicle = item.kind === 'vehicle';
      const vehicle = isVehicle ? (item as any) : null;
      
      return (
          <div className="group bg-white dark:bg-zinc-900/50 rounded-[1.5rem] border border-zinc-200 dark:border-white/5 overflow-hidden hover:border-primary/30 hover:shadow-xl hover:shadow-primary/5 transition-all duration-300 flex flex-col md:flex-row relative">
              
              {/* Image Section */}
              <div className="relative w-full md:w-72 h-56 md:h-auto shrink-0 overflow-hidden">
                  <img 
                      src={isVehicle ? vehicle.photos?.[0] : item.image} 
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" 
                      alt={item.name} 
                      loading="lazy"
                      decoding="async"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-60 md:opacity-40"></div>
                  
                  {/* Badges Overlay */}
                  <div className="absolute top-4 left-4 flex flex-col gap-2 items-start">
                      {!isVehicle && (
                          <span className="px-2.5 py-1 bg-primary/90 backdrop-blur-md text-white text-[9px] font-black uppercase tracking-widest rounded-md shadow-sm border border-white/10">
                              {item.type || item.businessType}
                          </span>
                      )}
                      {isVehicle && (
                          vehicle.is_company ? (
                              <span className="px-2.5 py-1 bg-purple-500/90 backdrop-blur-md text-white text-[9px] font-black uppercase tracking-widest rounded-md shadow-sm border border-white/10">
                                  {t('partners_company')}
                              </span>
                          ) : (
                              <span className="px-2.5 py-1 bg-blue-500/90 backdrop-blur-md text-white text-[9px] font-black uppercase tracking-widest rounded-md shadow-sm border border-white/10">
                                  {t('partners_private')}
                              </span>
                          )
                      )}
                  </div>
                  
                  <button className="absolute top-4 right-4 p-2 rounded-full bg-black/20 backdrop-blur-md text-white hover:bg-white hover:text-red-500 transition-colors">
                      <span className="material-symbols-outlined text-lg">favorite</span>
                  </button>
              </div>

              {/* Content Section */}
              <div className="p-5 flex-1 flex flex-col justify-between relative">
                  
                  {/* Header Row */}
                  <div className="flex justify-between items-start mb-3">
                      <div>
                          <h3 className="text-lg font-black text-zinc-900 dark:text-white leading-tight mb-1">
                              {isVehicle ? `${vehicle.vehicle_make} ${vehicle.vehicle_model}` : item.name}
                          </h3>
                          <div className="flex items-center gap-2">
                              {isVehicle && (
                                  <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-white/5">
                                      {(() => {
                                          const t = vehicle.vehicle_type?.toLowerCase();
                                          if (t === 'sedan') return <CarProfile className="size-3 text-zinc-500" weight="fill" />;
                                          if (t === 'suv') return <Jeep className="size-3 text-zinc-500" weight="fill" />;
                                          if (t === 'van') return <Van className="size-3 text-zinc-500" weight="fill" />;
                                          return <Car className="size-3 text-zinc-500" weight="fill" />;
                                      })()}
                                      <span className="text-[10px] font-bold text-zinc-600 dark:text-zinc-400 uppercase tracking-wide">{vehicle.vehicle_type}</span>
                                  </div>
                              )}
                              <span className="text-[10px] font-medium text-zinc-400 flex items-center gap-1">
                                  <span className="material-symbols-outlined text-[12px]">person</span>
                                  {t('partners_by')} {isVehicle ? (vehicle.is_company ? vehicle.company_name : vehicle.driver_name) : 'Partner'}
                              </span>
                          </div>
                      </div>
                      
                      <div className="flex flex-col items-end">
                          {((isVehicle ? vehicle.total_trips : (item as any).bookedCount) || 0) > 0 || (item.rating || 0) > 0 ? (
                              <>
                                  <div className="flex items-center gap-1 bg-accent-gold/10 px-2 py-0.5 rounded-lg border border-accent-gold/20">
                                      <span className="material-symbols-outlined text-[12px] text-accent-gold fill-1">star</span>
                                      <span className="text-xs font-black text-accent-gold">{item.rating?.toFixed(1)}</span>
                                  </div>
                                  <span className="text-[9px] text-zinc-400 mt-1">{Math.max(1, (isVehicle ? vehicle.total_trips : (item as any).bookedCount) || 0)} {t('partners_reviews')}</span>
                              </>
                          ) : (
                              <span className="text-[10px] text-zinc-400">{t('partners_no_reviews')}</span>
                          )}
                      </div>
                  </div>

                  {/* Middle Features */}
                  <div className="grid grid-cols-2 gap-y-2 gap-x-4 mb-5">
                      {isVehicle && (
                          <>
                            <div className="flex items-center gap-2 text-zinc-500 dark:text-zinc-400">
                                <span className="material-symbols-outlined text-[16px]">group</span>
                                <span className="text-xs font-medium">{vehicle.capacity_pax} {t('partners_passengers')}</span>
                            </div>
                            <div className="flex items-center gap-2 text-zinc-500 dark:text-zinc-400">
                                <span className="material-symbols-outlined text-[16px]">luggage</span>
                                <span className="text-xs font-medium">{vehicle.capacity_luggage} {t('partners_bags')}</span>
                            </div>
                            <div className="flex items-center gap-2 text-zinc-500 dark:text-zinc-400">
                                <span className="material-symbols-outlined text-[16px]">wifi</span>
                                <span className="text-xs font-medium">{t('partners_free_wifi')}</span>
                            </div>
                            <div className="flex items-center gap-2 text-zinc-500 dark:text-zinc-400">
                                <span className="material-symbols-outlined text-[16px]">schedule</span>
                                <span className="text-xs font-medium">{t('partners_instant_conf')}</span>
                            </div>
                          </>
                      )}
                      {!isVehicle && (
                          <p className="col-span-2 text-xs text-zinc-500 line-clamp-2">{item.description}</p>
                      )}
                  </div>

                  {/* Bottom Action Row */}
                  <div className="flex items-end justify-between pt-4 border-t border-zinc-100 dark:border-white/5 mt-auto">
                      <div>
                          <DynamicPriceDisplay priceGEL={isVehicle ? vehicle.pricing?.base_price || 0 : (item as any).pricePerNight || 50} layout="small" prefix="From " suffix={` ${t('partners_per_trip')}`} />
                      </div>
                      
                      <div className="flex gap-2">
                          <button onClick={() => {}} className="px-4 py-3 rounded-xl border border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300 font-bold text-[10px] uppercase tracking-widest hover:bg-zinc-50 dark:hover:bg-white/5 transition-all">
                              {t('partners_details_btn')}
                          </button>
                          <button 
                            onClick={() => handleBookClick(item)} 
                            className="px-6 py-3 rounded-xl bg-primary text-white font-bold text-[10px] uppercase tracking-widest shadow-lg shadow-primary/20 hover:bg-primary/90 active:scale-95 transition-all flex items-center gap-2"
                          >
                              {t('partners_book_now_btn')}
                              <span className="material-symbols-outlined text-sm">arrow_forward</span>
                          </button>
                      </div>
                  </div>
              </div>
          </div>
      );
  };

  return (
    <div className="bg-zinc-50 dark:bg-black min-h-screen font-sans text-zinc-900 dark:text-white">
        
        {/* --- TOP NAVIGATION --- */}
        <header className="sticky top-0 z-50 bg-white/80 dark:bg-black/80 backdrop-blur-xl border-b border-zinc-200 dark:border-white/5">
            <div className="px-6 h-20 flex items-center justify-between max-w-7xl mx-auto">
                <div className="flex items-center gap-8">
                    {/* Logo/Brand */}
                    <div className="flex items-center gap-2 cursor-pointer" onClick={onBack}>
                        <div className="size-8 bg-primary rounded-lg flex items-center justify-center">
                            <span className="material-symbols-outlined text-white text-xl">local_taxi</span>
                        </div>
                        <span className="font-black text-lg tracking-tight hidden sm:block">Transfer<span className="text-primary">Market</span></span>
                    </div>

                    {/* Main Nav Links (Desktop) */}
                    <nav className="hidden md:flex items-center gap-1">
                        {categories.slice(0,4).map(cat => (
                            <button 
                                key={cat.id}
                                onClick={() => setActiveCategory(cat.id)}
                                className={`px-4 py-2 rounded-full text-xs font-bold transition-all active:scale-95 duration-150 ${
                                    activeCategory === cat.id 
                                    ? 'bg-zinc-100 dark:bg-white/10 text-zinc-900 dark:text-white' 
                                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                                }`}
                            >
                                {cat.label}
                            </button>
                        ))}
                    </nav>
                </div>

                <div className="flex items-center gap-3">
                    <button className="size-9 rounded-full border border-zinc-200 dark:border-white/10 flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white transition-colors">
                        <span className="material-symbols-outlined text-lg">language</span>
                    </button>
                    <button className="size-9 rounded-full border border-zinc-200 dark:border-white/10 flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white transition-colors">
                        <span className="material-symbols-outlined text-lg">currency_exchange</span>
                    </button>
                    <div className="w-px h-6 bg-zinc-200 dark:bg-white/10 mx-1"></div>
                    <div className="size-9 rounded-full bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center text-zinc-500">
                        <span className="material-symbols-outlined text-lg">person</span>
                    </div>
                </div>
            </div>
        </header>

        {/* --- HERO SEARCH SECTION --- */}
        <section className="bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-white/5 py-8 px-6 shadow-sm relative z-40">
            <div className="max-w-5xl mx-auto">
                <div className="bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-white/10 rounded-[1.5rem] p-2 flex flex-col md:flex-row items-center gap-2 shadow-lg">
                    
                    {/* Location Inputs */}
                    <div className="flex-1 flex flex-col sm:flex-row items-center gap-2 w-full">
                        <div className="flex-1 relative w-full group">
                            <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 group-focus-within:text-primary transition-colors">trip_origin</span>
                            <input 
                                value={pickup}
                                onChange={(e) => setPickup(e.target.value)}
                                placeholder={t('partners_pickup_placeholder')}
                                className="w-full h-14 bg-white dark:bg-zinc-900 border border-transparent focus:border-primary/20 rounded-2xl pl-12 pr-4 text-sm font-bold text-zinc-900 dark:text-white outline-none transition-all placeholder:font-medium placeholder:text-zinc-400"
                            />
                        </div>
                        <div className="hidden sm:block text-zinc-300 dark:text-zinc-700">
                            <span className="material-symbols-outlined">arrow_forward</span>
                        </div>
                        <div className="flex-1 relative w-full group">
                            <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 group-focus-within:text-primary transition-colors">pin_drop</span>
                            <input 
                                value={destination}
                                onChange={(e) => setDestination(e.target.value)}
                                placeholder={t('partners_dest_placeholder')}
                                className="w-full h-14 bg-white dark:bg-zinc-900 border border-transparent focus:border-primary/20 rounded-2xl pl-12 pr-4 text-sm font-bold text-zinc-900 dark:text-white outline-none transition-all placeholder:font-medium placeholder:text-zinc-400"
                            />
                        </div>
                    </div>

                    <div className="w-px h-10 bg-zinc-200 dark:bg-white/10 hidden md:block mx-2"></div>

                    {/* Date/Time/Pax */}
                    <div className="flex w-full md:w-auto gap-2">
                        <button className="flex-1 md:w-40 h-14 bg-white dark:bg-zinc-900 rounded-2xl flex items-center px-4 gap-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors">
                            <span className="material-symbols-outlined text-zinc-400">calendar_today</span>
                            <div className="overflow-hidden">
                                <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">{t('partners_date_label')}</p>
                                <p className="text-xs font-bold text-zinc-900 dark:text-white truncate">{selectedDate || 'Today'}</p>
                            </div>
                        </button>
                        <button 
                            onClick={() => setPaxFilter(prev => prev >= 8 ? 1 : prev + 1)}
                            className="w-20 h-14 bg-white dark:bg-zinc-900 rounded-2xl flex flex-col justify-center items-center hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
                        >
                            <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">{t('partners_pax_label')}</p>
                            <div className="flex items-center gap-1">
                                <span className="text-sm font-bold text-zinc-900 dark:text-white">{paxFilter}</span>
                                <span className="material-symbols-outlined text-xs text-zinc-400">person</span>
                            </div>
                        </button>
                    </div>

                    {/* Search Button */}
                    <button className="w-full md:w-auto h-14 px-8 bg-primary hover:bg-primary/90 text-white rounded-2xl font-black uppercase tracking-widest shadow-lg shadow-primary/20 active:scale-95 transition-all flex items-center justify-center gap-2">
                        <span className="material-symbols-outlined">search</span>
                        <span className="hidden md:inline">{t('partners_search_btn')}</span>
                    </button>
                </div>
            </div>
        </section>

        {/* --- MAIN LAYOUT --- */}
        <div className="max-w-7xl mx-auto px-6 py-8">
            <div className="flex flex-col md:flex-row gap-8 items-start">
                
                {/* 🧭 LEFT SIDEBAR: FILTERS */}
                <aside className="w-full md:w-[280px] space-y-6 sticky top-24 z-30">
                    {/* Provider Filter */}
                    <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/5 rounded-3xl p-5 shadow-sm">
                        <h3 className="text-xs font-black uppercase tracking-widest text-zinc-900 dark:text-white mb-4">{t('partners_provider_type')}</h3>
                        <div className="space-y-2">
                            {['All', 'Company', 'Private'].map(type => (
                                <button
                                    key={type}
                                    onClick={() => setProviderType(type as any)}
                                    className={`w-full flex items-center justify-between p-3 rounded-xl transition-all ${
                                        providerType === type 
                                        ? 'bg-zinc-100 dark:bg-white/10 font-bold text-zinc-900 dark:text-white' 
                                        : 'text-zinc-500 hover:bg-zinc-50 dark:hover:bg-white/5'
                                    }`}
                                >
                                    <span className="text-sm">{type === 'All' ? t('partners_type_all') : type === 'Company' ? t('partners_company') : t('partners_private')}</span>
                                    {providerType === type && <span className="material-symbols-outlined text-sm">check</span>}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Vehicle Type Filter */}
                    <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/5 rounded-3xl p-5 shadow-sm">
                        <h3 className="text-xs font-black uppercase tracking-widest text-zinc-900 dark:text-white mb-4">{t('partners_vehicle_class')}</h3>
                        <div className="flex flex-wrap gap-2">
                            {['All', 'Sedan', 'SUV', 'Minivan', 'Van'].map(type => (
                                <FilterPill 
                                    key={type} 
                                    label={type === 'All' ? t('partners_type_all') : type} 
                                    active={vehicleTypeFilter === type} 
                                    onClick={() => setVehicleTypeFilter(type)} 
                                />
                            ))}
                        </div>
                    </div>

                    {/* Price Range Filter */}
                    <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/5 rounded-3xl p-5 shadow-sm">
                        <h3 className="text-xs font-black uppercase tracking-widest text-zinc-900 dark:text-white mb-4">{t('partners_price_range')}</h3>
                        <div className="flex items-center gap-3 mb-4">
                            <div className="flex-1 bg-zinc-100 dark:bg-black/40 rounded-xl px-3 py-2">
                                <p className="text-[9px] text-zinc-400 font-bold uppercase">{t('partners_min_price')}</p>
                                <p className="text-sm font-bold text-zinc-900 dark:text-white">₾{priceRange[0]}</p>
                            </div>
                            <span className="text-zinc-300">-</span>
                            <div className="flex-1 bg-zinc-100 dark:bg-black/40 rounded-xl px-3 py-2">
                                <p className="text-[9px] text-zinc-400 font-bold uppercase">{t('partners_max_price')}</p>
                                <p className="text-sm font-bold text-zinc-900 dark:text-white">₾{priceRange[1]}</p>
                            </div>
                        </div>
                        <input 
                            type="range" 
                            min="0" 
                            max="1000" 
                            value={priceRange[1]} 
                            onChange={(e) => setPriceRange([priceRange[0], parseInt(e.target.value)])}
                            className="w-full accent-primary h-1 bg-zinc-200 dark:bg-white/10 rounded-lg appearance-none cursor-pointer"
                        />
                    </div>
                </aside>

                {/* 🚗 RIGHT CONTENT: LISTINGS */}
                <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center mb-6">
                        <h2 className="text-xl font-black text-zinc-900 dark:text-white">
                            {filteredItems.length} {t('partners_options_available')}
                        </h2>
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-zinc-500">{t('partners_sort_by')}</span>
                            <select className="bg-transparent text-xs font-bold text-zinc-900 dark:text-white outline-none cursor-pointer">
                                <option>{t('partners_sort_recommended')}</option>
                                <option>{t('partners_sort_price_low')}</option>
                                <option>{t('partners_sort_rating')}</option>
                            </select>
                        </div>
                    </div>

                    {isLoading ? (
                        <div className="space-y-4">
                            {[1,2,3].map(i => (
                                <div key={i} className="h-64 w-full bg-white dark:bg-zinc-900 rounded-[1.5rem] animate-pulse border border-zinc-200 dark:border-white/5"></div>
                            ))}
                        </div>
                    ) : filteredItems.length > 0 ? (
                        <div className="space-y-6">
                            {filteredItems.map(item => (
                                <TransportCard key={item.id} item={item} />
                            ))}
                        </div>
                    ) : (
                        <div className="py-32 text-center bg-white dark:bg-zinc-900 rounded-[2.5rem] border border-zinc-200 dark:border-white/5 border-dashed">
                            <div className="size-20 bg-zinc-100 dark:bg-zinc-800 rounded-full flex items-center justify-center mx-auto mb-6">
                                <span className="material-symbols-outlined text-4xl text-zinc-400">no_transfer</span>
                            </div>
                            <h3 className="text-lg font-black text-zinc-900 dark:text-white">{t('partners_no_results_found')}</h3>
                            <p className="text-sm text-zinc-500 mt-2 max-w-xs mx-auto">{t('partners_no_results_desc')}</p>
                            <button 
                                onClick={() => { setProviderType('All'); setVehicleTypeFilter('All'); setPickup(''); }}
                                className="mt-6 text-xs font-black uppercase text-primary border-b border-primary/30 pb-0.5 hover:text-primary/80 transition-colors"
                            >
                                {t('partners_reset_filters')}
                            </button>
                        </div>
                    )}
                </div>

            </div>
        </div>
    </div>
  );
};

export default ExplorerPartners;
