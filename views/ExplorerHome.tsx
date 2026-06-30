import React, { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { ChevronLeft, Star, StarHalf } from 'lucide-react';
import { SlidersHorizontal, MagnifyingGlass, ArrowUp, Bell } from "@phosphor-icons/react";
import { motion, AnimatePresence, useScroll, useTransform } from 'motion/react';
import { Tour, BusinessSpot, Favorite, Notification } from '../types';
import { FALLBACK_IMAGE, EXPERIENCE_CATEGORIES } from '../constants';
import { useLanguage } from '../contexts/LanguageContext';
import { useExchangeRate } from '../src/hooks/useExchangeRate';
import { DynamicPriceDisplay } from '../components/DynamicPriceDisplay';
import LazyImage from '../components/LazyImage';

interface ExplorerHomeProps {
  profileName: string;
  tours: Tour[];
  partners: BusinessSpot[];
  userAvatar?: string;
  favorites: Favorite[];
  onTourClick: (id: string) => void;
  onSpotClick: (id: string, spot: any) => void;
  onSeeAllTours: (type: 'category' | 'city' | 'all', value?: string) => void;
  onSeeAllPartners: () => void;
  onToggleFavorite: (id: string, type: 'tour' | 'spot') => void;
  onToggleNav?: (visible: boolean) => void;
  onToggleBot?: (visible: boolean) => void;
  onOpenTransfer: () => void;
  onBack?: () => void;
  onSommelierReserveClick?: () => void;
  onGastroGuideClick?: () => void;
  onExpertAdviceClick?: () => void;
  selectedActivityTypes?: string[];
  setSelectedActivityTypes?: React.Dispatch<React.SetStateAction<string[]>>;
  onNotificationsClick?: () => void;
  notifications?: Notification[];
  isLoading?: boolean;
}

export const globalGetCategoryBadge = (tour: Tour) => {
  if (tour.guideRole === 'Driver' || (tour.listingCategory || '').toLowerCase() === 'transport' || (tour.category || '').toLowerCase() === 'transport') {
    return 'Transfer';
  }
  return (tour.category || tour.listingCategory || '').toUpperCase();
};

export const globalGetTourTitle = (tour: Tour) => {
  if (tour.guideRole === 'Driver' || (tour.listingCategory || '').toLowerCase() === 'transport' || (tour.category || '').toLowerCase() === 'transport') {
    const flightData = tour.tasting_flight as any;
    const make = flightData?.vehicle_make || '';
    const model = tour.vehicleModel || flightData?.vehicle_model || '';
    if (make || model) {
      return `${make} ${model}`.trim();
    }
  }
  return tour.title;
};

export const globalGetTourDescription = (tour: Tour) => {
  if (tour.guideRole === 'Driver' || (tour.listingCategory || '').toLowerCase() === 'transport' || (tour.category || '').toLowerCase() === 'transport') {
    if (!tour.description) {
      return "Premium airport transfers and private country drivers. Enjoy a safe, comfortable, and reliable journey with our professional chauffeurs and a fleet of high-quality vehicles. Whether it's a direct transfer or a full-day private hire, we ensure the highest standards of service.";
    }
  }
  return tour.description;
};

export const globalGetTourRating = (tour: Tour) => {
  if (tour.guideRole === 'Driver' || (tour.listingCategory || '').toLowerCase() === 'transport' || (tour.category || '').toLowerCase() === 'transport') {
    return Number(tour.rating) > 0 ? (Number(tour.rating)).toFixed(1) : "4.9";
  }
  return (Number(tour.rating) || 0).toFixed(1);
};

export const globalGetPriceSuffix = (tour: Tour) => {
  if (tour.guideRole === 'Driver' || (tour.listingCategory || '').toLowerCase() === 'transport' || (tour.category || '').toLowerCase() === 'transport' || (tour.category || '').toLowerCase() === 'logistics' || tour.pricingType === 'trip') {
    return ' / trip';
  }
  return tour.pricingType === 'group' ? ' / group' : ' / person';
};

export const globalIsFlatRate = (tour: Tour) => {
  return tour.guideRole === 'Driver' || (tour.listingCategory || '').toLowerCase() === 'transport' || (tour.category || '').toLowerCase() === 'transport' || (tour.category || '').toLowerCase() === 'logistics' || tour.pricingType === 'group' || tour.pricingType === 'trip';
};

const ACTIVITY_TYPES = EXPERIENCE_CATEGORIES;

let hasInitiallyLoaded = false;

export const resetExplorerHomeState = () => {
  hasInitiallyLoaded = false;
};

const ExplorerHome: React.FC<ExplorerHomeProps> = ({
  profileName,
  tours,
  partners,
  userAvatar,
  favorites,
  onTourClick,
  onSpotClick,
  onSeeAllTours,
  onSeeAllPartners,
  onToggleFavorite,
  onToggleNav,
  onToggleBot,
  onOpenTransfer,
  onBack,
  onSommelierReserveClick,
  onGastroGuideClick,
  onExpertAdviceClick,
  onRefresh,
  selectedActivityTypes: propsSelectedActivityTypes,
  setSelectedActivityTypes: propsSetSelectedActivityTypes,
  onNotificationsClick,
  notifications = [],
  isLoading: isParentLoading = false
}) => {
  const { t, language } = useLanguage();
  const unreadCount = notifications.filter(n => !n.is_read).length;
  const { convertPrice, currencySymbol } = useExchangeRate();
  const partnersContainerRef = useRef<HTMLDivElement>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const mountTime = useRef(Date.now());
  const [isVisualLoading, setIsVisualLoading] = useState(!hasInitiallyLoaded || isParentLoading || tours.length === 0);

  useEffect(() => {
    if (!hasInitiallyLoaded) {
      // We consider it "loaded" once parent loading is false AND we have items (or a large timeout passes just in case)
      const hasContent = tours.length > 0;
      
      if (!isParentLoading && hasContent) {
        const timeElapsed = Date.now() - mountTime.current;
        const minimumLoadTime = 1500;
        
        if (timeElapsed >= minimumLoadTime) {
          setIsVisualLoading(false);
          hasInitiallyLoaded = true;
        } else {
          const delay = minimumLoadTime - timeElapsed;
          const timerId = setTimeout(() => {
            setIsVisualLoading(false);
            hasInitiallyLoaded = true;
          }, delay);
          return () => clearTimeout(timerId);
        }
      } else if (!isParentLoading && !hasContent) {
         setIsVisualLoading(true); // Keep loading if no content yet
         
         // Fallback just in case DB is actually empty, stop skeleton after 5s
         const fallbackId = setTimeout(() => {
           setIsVisualLoading(false);
           hasInitiallyLoaded = true;
         }, 5000);
         return () => clearTimeout(fallbackId);
      } else {
         setIsVisualLoading(true);
      }
    } else {
       // if we have initially loaded but parent is fetching again
       setIsVisualLoading(isParentLoading);
    }
  }, [isParentLoading, tours.length]);

  const handleRefresh = async () => {
    if (!onRefresh || isRefreshing) return;
    setIsRefreshing(true);
    await onRefresh();
    setTimeout(() => setIsRefreshing(false), 1000);
  };

  const CATEGORIES = [
    { id: 'All', label: t('cat_all') },
    { id: 'Culture', label: t('cat_culture') },
    { id: 'Adventure', label: t('cat_adventure') },
    { id: 'Food & Wine', label: t('cat_food_wine') },
    { id: 'Nature', label: t('cat_nature') },
    { id: 'City Walk', label: t('cat_city_walk') },
    { id: 'History', label: t('cat_history') },
    { id: 'Local Experience', label: t('cat_local') },
    { id: 'Day Trips', label: t('cat_day_trips') },
    { id: 'Family Friendly', label: t('cat_family') },
  ];

  const EXPERT_CONSULTATIONS = [
    {
      id: 'sommelier',
      title: t('expert_sommelier_title'),
      subtitle: t('expert_sommelier_sub'),
      icon: 'wine_bar',
      color: 'bg-red-50 text-red-500',
      darkColor: 'dark:bg-red-500/10 dark:text-red-400'
    },
    {
      id: 'gastro',
      title: t('expert_gastro_title'),
      subtitle: t('expert_gastro_sub'),
      icon: 'restaurant',
      color: 'bg-orange-50 text-orange-500',
      darkColor: 'dark:bg-orange-500/10 dark:text-orange-400'
    },
    {
      id: 'expert',
      title: t('expert_advice_title'),
      subtitle: t('expert_advice_sub'),
      icon: 'edit_calendar',
      color: 'bg-primary/10 text-primary',
      darkColor: 'dark:bg-primary/10 dark:text-primary'
    }
  ];



  const availableLocations = useMemo(() => {
    const counts: Record<string, number> = {};
    
    const addLoc = (loc: string) => {
      if (!loc || loc.length < 2) return;
      const normalized = loc.trim();
      counts[normalized] = (counts[normalized] || 0) + 1;
    };

    tours.forEach(t => {
      if (t.city) {
        addLoc(t.city);
      } else if (t.region) {
        addLoc(t.region);
      } else if (t.locations && t.locations.length > 0) {
        t.locations.forEach(l => addLoc(l));
      } else if (t.location) {
        const firstPart = t.location.split(',')[0].trim();
        addLoc(firstPart);
      }
    });

    partners.forEach(p => {
      if (p.city) {
        addLoc(p.city);
      } else if (p.region) {
        addLoc(p.region);
      } else if (p.location) {
        const firstPart = p.location.split(',')[0].trim();
        addLoc(firstPart);
      }
    });

    return Object.entries(counts)
      .map(([label, count]) => ({ id: label, label, count }))
      .sort((a, b) => b.count - a.count);
  }, [tours, partners]);

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [isScrolled, setIsScrolled] = useState(() => {
    const savedPosition = sessionStorage.getItem('explorerScrollPosition');
    return savedPosition ? parseInt(savedPosition, 10) > 10 : false;
  });

  const { scrollY } = useScroll();
  const headerOpacityMotion = useTransform(scrollY, [0, 40], [1, 0]);
  const pointerEventsMotion = useTransform(scrollY, value => value >= 40 ? 'none' : 'auto');

  const [showScrollTop, setShowScrollTop] = useState(false);
  const [isLocalNavVisible, setIsLocalNavVisible] = useState(true);
  
  // --- SEARCH STATE ---
  const searchPlaceholders = [
    t('search_placeholder_1'),
    t('search_placeholder_2'),
    t('search_placeholder_3')
  ];
  const [placeholderIndex, setPlaceholderIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setPlaceholderIndex(prev => (prev + 1) % searchPlaceholders.length);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const [isSearchMode, setIsSearchMode] = useState(false);
  const [activeSearchTab, setActiveSearchTab] = useState<'Tours' | 'Experiences'>('Tours');
  const [expandedSection, setExpandedSection] = useState<string | null>(null);
  
  // --- FILTER MODAL STATES ---
  const [activePillOverlay, setActivePillOverlay] = useState<'filters' | null>(null);
  const [tempDates, setTempDates] = useState<{start: number | null, end: number | null}>({ start: null, end: null });
  const [tempMinGEL, setTempMinGEL] = useState<number>(0);
  const [tempMaxGEL, setTempMaxGEL] = useState<number>(500);
  const [tempRatingOption, setTempRatingOption] = useState<number | null>(null);
  const [tempActivityTypes, setTempActivityTypes] = useState<string[]>([]);
  const [tempTimes, setTempTimes] = useState<string[]>([]);
  const [tempDurations, setTempDurations] = useState<string[]>([]);
  const [tempLanguages, setTempLanguages] = useState<string[]>([]);
  const [tempHostType, setTempHostType] = useState<'All' | 'Sommelier' | 'Guide' | 'Driver'>('All');
  const [showAllActivities, setShowAllActivities] = useState<boolean>(false);
  const [showAllLanguages, setShowAllLanguages] = useState<boolean>(false);
  const [isAllMonthsCalendarOpen, setIsAllMonthsCalendarOpen] = useState(false);
  const [isActivitiesPickerOpen, setIsActivitiesPickerOpen] = useState(false);

  // --- CORE FILTER STATES ---
  const [dateRange, setDateRange] = useState<{start: number | null, end: number | null}>({ start: null, end: null });
  const [currentMonth, setCurrentMonth] = useState(new Date(2026, 2, 1)); // March 2026
  const [selectedCity, setSelectedCity] = useState<string | null>(null);
  const [guests, setGuests] = useState(1);
  const [budget, setBudget] = useState<{min: number, max: number}>({ min: 0, max: 500 });
  const [isBudgetDragging, setIsBudgetDragging] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedActivityTypes, setSelectedActivityTypes] = useState<string[]>(propsSelectedActivityTypes || []);
  const [ratingOption, setRatingOption] = useState<number | null>(null);
  const [selectedTimes, setSelectedTimes] = useState<string[]>([]);
  const [selectedDurations, setSelectedDurations] = useState<string[]>([]);
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);

  // Tours/Experiences specific
  const [tourStyle, setTourStyle] = useState<string | null>(null);
  const [expCategory, setExpCategory] = useState<string | null>(null);

  const publishedTours = useMemo(() => tours.filter(tour => {
    return tour.status === 'published' || tour.status === 'Active';
  }), [tours]);

  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('recent_searches');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const addRecentSearch = (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    
    try {
      const saved = localStorage.getItem('recent_searches');
      const prev = saved ? JSON.parse(saved) : [];
      const filtered = prev.filter((item: string) => item.toLowerCase() !== trimmed.toLowerCase());
      const updated = [trimmed, ...filtered].slice(0, 10);
      localStorage.setItem('recent_searches', JSON.stringify(updated));
      setRecentSearches(updated);
    } catch (e) {
      console.error('Failed to save recent search:', e);
    }
  };

  // Sync recent searches when entering search mode
  useEffect(() => {
    if (isSearchMode) {
      try {
        const saved = localStorage.getItem('recent_searches');
        if (saved) setRecentSearches(JSON.parse(saved));
      } catch (e) {
        console.error(e);
      }
    }
  }, [isSearchMode]);

  const handlePrevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  };

  const getCategoryBadge = (tour: Tour) => {
    const category = (tour.listingCategory || tour.types?.[0] || tour.category || '').toLowerCase();
    const isDriver = tour.guideRole === 'Driver' || category === 'transport' || category === 'driver' || category === 'transfer';
    if (isDriver) return t('badge_transfer');
    if (category.includes('wine')) return t('badge_wine_tasting');
    if (category.includes('stay') || category.includes('acc') || category.includes('hotel')) return t('badge_stay');
    
    // Look up if we have a direct key for it
    const directKey = `badge_${category}` as any;
    const catKey = `cat_${category.replace(/ /g, '_')}` as any;
    
    const directVal = t(directKey);
    if (directVal !== directKey) return directVal.toUpperCase();
    
    const catVal = t(catKey);
    if (catVal !== catKey) return catVal.toUpperCase();
    
    // Fallback: translate default "experience" or uppercase the category
    const expVal = t('badge_experience');
    return (expVal !== 'badge_experience' ? expVal : (tour.category || tour.listingCategory || 'EXPERIENCE')).toUpperCase();
  };
  const getTourTitle = globalGetTourTitle;
  const getTourRating = globalGetTourRating;

  const handleDateClick = (day: number) => {
    const selectedDate = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day).getTime();

    if (!dateRange.start || (dateRange.start && dateRange.end)) {
      setDateRange({ start: selectedDate, end: null });
    } else {
      if (selectedDate < dateRange.start) {
        setDateRange({ start: selectedDate, end: dateRange.start });
      } else if (selectedDate === dateRange.start) {
        setDateRange({ start: null, end: null });
      } else {
        setDateRange({ start: dateRange.start, end: selectedDate });
      }
    }
  };

  const toggleActivityType = (activity: string) => {
    setTempActivityTypes(prev => 
      prev.includes(activity) ? prev.filter(a => a !== activity) : [...prev, activity]
    );
  };

  const toggleTimeOfDay = (time: string) => {
    setTempTimes(prev => 
      prev.includes(time) ? prev.filter(t => t !== time) : [...prev, time]
    );
  };

  const toggleDuration = (duration: string) => {
    setTempDurations(prev => 
      prev.includes(duration) ? prev.filter(d => d !== duration) : [...prev, duration]
    );
  };

  const toggleLanguage = (language: string) => {
    setTempLanguages(prev => 
      prev.includes(language) ? prev.filter(l => l !== language) : [...prev, language]
    );
  };

  const applyFilters = () => {
    setDateRange(tempDates);
    setBudget({ min: tempMinGEL, max: tempMaxGEL });
    setSelectedActivityTypes(tempActivityTypes);
    setRatingOption(tempRatingOption);
    setSelectedTimes(tempTimes);
    setSelectedDurations(tempDurations);
    setSelectedLanguages(tempLanguages);
    setActivePillOverlay(null);
  };

  const clearAllFiltersLocal = () => {
    setTempDates({ start: null, end: null });
    setTempMinGEL(0);
    setTempMaxGEL(500);
    setTempRatingOption(null);
    setTempActivityTypes([]);
    setTempTimes([]);
    setTempDurations([]);
    setTempLanguages([]);
    setTempHostType('All');

    setDateRange({ start: null, end: null });
    setBudget({ min: 0, max: 500 });
    setSelectedActivityTypes([]);
    setRatingOption(null);
    setSelectedTimes([]);
    setSelectedDurations([]);
    setSelectedLanguages([]);
    setSelectedCity(null);
    setSearchQuery('');
  };

  const formatDateRange = (start: number | null, end: number | null) => {
    if (!start) return t('select_dates') || 'Select dates';
    const startDate = new Date(start);
    const startStr = startDate.toLocaleDateString(language, { month: 'short', day: 'numeric' });
    if (!end) return startStr;
    const endDate = new Date(end);
    if (startDate.getMonth() === endDate.getMonth() && startDate.getFullYear() === endDate.getFullYear()) {
      return `${startStr} – ${endDate.getDate()}`;
    } else {
      const endStr = endDate.toLocaleDateString(language, { month: 'short', day: 'numeric' });
      return `${startStr} – ${endStr}`;
    }
  };

  const monthsToRender = useMemo(() => {
    const items = [];
    const startYear = 2026;
    const startMonth = 2; // March 2026
    for (let i = 0; i < 12; i++) {
      const d = new Date(startYear, startMonth + i, 1);
      items.push({
        year: d.getFullYear(),
        month: d.getMonth(),
        label: d.toLocaleString(language, { month: 'long', year: 'numeric' })
      });
    }
    return items;
  }, [language]);

  const tempFilteredToursCount = useMemo(() => {
    let result = publishedTours;

    if (tempActivityTypes.length > 0) {
        result = result.filter(tour => {
            return tempActivityTypes.some(act => {
                const normAct = act.toLowerCase().trim();
                const tourCat = (tour.category || '').toLowerCase().trim();
                const tourTypes = (tour.types || []).map(t => (t || '').toLowerCase().trim());
                const tourListingCat = (tour.listingCategory || '').toLowerCase().trim();

                let match = tourCat === normAct || tourListingCat === normAct || tourTypes.includes(normAct);
                if (normAct === 'logistics') {
                    if (tour.guideRole === 'Driver' || tourListingCat === 'transport' || tourCat === 'transport') {
                        match = true;
                    }
                }
                return match;
            });
        });
    }

    if (selectedCity) {
      const cityLower = (selectedCity || '').toLowerCase();
      result = result.filter(tour => 
        (tour.location || '').toLowerCase().includes(cityLower) || 
        (tour.city || '').toLowerCase().includes(cityLower) ||
        (tour.region || '').toLowerCase().includes(cityLower) ||
        tour.locations?.some(l => l && (l || '').toLowerCase().includes(cityLower))
      );
    }

    if (tempDates.start) {
      const startDay = tempDates.start;
      const endDay = tempDates.end || tempDates.start;
      result = result.filter(tour => {
        if (!tour.schedule || tour.schedule.length === 0) return true;
        return tour.schedule.some(s => {
          const dateObj = new Date(s.date);
          const time = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()).getTime();
          return time >= startDay && time <= endDay;
        });
      });
    }

    if (tempMaxGEL < 500 || tempMinGEL > 0) {
      result = result.filter(tour => tour.price >= tempMinGEL && tour.price <= tempMaxGEL);
    }

    if (tempRatingOption !== null) {
      result = result.filter(tour => (tour.rating || 0) >= tempRatingOption);
    }

    if (tempTimes.length > 0) {
      result = result.filter(tour => {
        if (!tour.schedule || tour.schedule.length === 0) return true;
        return tour.schedule.some(s => {
          const hour = parseInt(s.startTime.split(':')[0]);
          if (tempTimes.includes('Morning') && hour < 12) return true;
          if (tempTimes.includes('Afternoon') && hour >= 12 && hour < 17) return true;
          if (tempTimes.includes('Evening') && hour >= 17) return true;
          return false;
        });
      });
    }

    if (tempDurations.length > 0) {
      result = result.filter(tour => {
        const dur = (tour.duration || '').toLowerCase();
        return tempDurations.some(filterDur => {
            if (filterDur === 'Up to 1 hour') return dur.includes('1 hour') || dur.includes('mins') || dur.includes('minute');
            if (filterDur === '1 to 4 hours') return dur.includes('2 hour') || dur.includes('3 hour') || dur.includes('4 hour') || (dur.includes('hour') && !dur.includes('day'));
            if (filterDur === '4 hours to 1 day') return dur.includes('day') || dur.includes('5 hour') || dur.includes('6 hour') || dur.includes('full day');
            return false;
        });
      });
    }

    if (tempLanguages.length > 0) {
      result = result.filter(tour => 
        (tour.languages || []).some(lang => tempLanguages.includes(lang))
      );
    }

    return result.length;
  }, [publishedTours, tempDates, tempMinGEL, tempMaxGEL, tempActivityTypes, tempRatingOption, tempTimes, tempDurations, tempLanguages, selectedCity]);

  const headerTitleRef = useRef<HTMLDivElement>(null);
  const lastScrollY = useRef(0);
  
  useLayoutEffect(() => {
    const updateHeaderStyles = (scrollY: number) => {
      if (headerTitleRef.current) {
        const range = 40;
        const progress = Math.min(Math.max(scrollY / range, 0), 1);
        headerTitleRef.current.style.opacity = (1 - progress).toString();
        headerTitleRef.current.style.transform = `translateY(${-progress * 12}px)`;
        headerTitleRef.current.style.pointerEvents = progress >= 0.9 ? 'none' : 'auto';
      }
    };

    const savedPosition = sessionStorage.getItem('explorerScrollPosition');
    if (savedPosition) {
      const parsedY = parseInt(savedPosition, 10);
      window.scrollTo(0, parsedY);
      lastScrollY.current = parsedY;
      updateHeaderStyles(parsedY);
    } else {
      updateHeaderStyles(0);
    }

    const handleScroll = () => {
      const currentY = window.scrollY;
      setIsScrolled(currentY > 10);
      setShowScrollTop(currentY > 300);
      sessionStorage.setItem('explorerScrollPosition', currentY.toString());

      updateHeaderStyles(currentY);

      // Scroll to hide navigation logic
      if (currentY > lastScrollY.current && currentY > 50) {
        setIsLocalNavVisible(false);
        if (onToggleNav) onToggleNav(false);
      } else {
        setIsLocalNavVisible(true);
        if (onToggleNav) onToggleNav(true);
      }
      
      lastScrollY.current = currentY;
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (onToggleNav) onToggleNav(true);
      setIsLocalNavVisible(true);
    };
  }, [onToggleNav, isSearchMode]);

  // Sync Nav visibility with Search Mode
  useEffect(() => {
    if (onToggleNav) onToggleNav(!isSearchMode);
    if (onToggleBot) onToggleBot(!isSearchMode);
  }, [isSearchMode, onToggleNav, onToggleBot]);

  const filteredTours = useMemo(() => {
    let result = publishedTours;
    
    // Activity Types Filtering logic - STRICT MATCH ONLY
    if (selectedActivityTypes.length > 0) {
        result = result.filter(tour => {
            return selectedActivityTypes.some(act => {
                const normAct = act.toLowerCase().trim();
                const tourCat = (tour.category || '').toLowerCase().trim();
                const tourTypes = (tour.types || []).map(t => (t || '').toLowerCase().trim());
                const tourListingCat = (tour.listingCategory || '').toLowerCase().trim();

                let match = tourCat === normAct || tourListingCat === normAct || tourTypes.includes(normAct);
                if (normAct === 'logistics') {
                    if (tour.guideRole === 'Driver' || tourListingCat === 'transport' || tourCat === 'transport') {
                        match = true;
                    }
                }
                return match;
            });
        });
    }

    if (selectedCategory && selectedCategory !== 'All') {
      result = result.filter(tour => {
        const normCat = (selectedCategory || '').toLowerCase().trim();
        let match = (tour.category || '').toLowerCase().trim() === normCat || 
               tour.types?.some(t => (t || '').toLowerCase().trim() === normCat) ||
               (tour.listingCategory || '').toLowerCase().trim() === normCat;
        if (normCat === 'logistics') {
          if (tour.guideRole === 'Driver' || (tour.listingCategory || '').toLowerCase().trim() === 'transport' || (tour.category || '').toLowerCase().trim() === 'transport') {
            match = true;
          }
        }
        return match;
      });
    }

    if (selectedCity) {
      const cityLower = (selectedCity || '').toLowerCase();
      result = result.filter(tour => 
        (tour.location || '').toLowerCase().includes(cityLower) || 
        (tour.city || '').toLowerCase().includes(cityLower) ||
        (tour.region || '').toLowerCase().includes(cityLower) ||
        tour.locations?.some(l => l && (l || '').toLowerCase().includes(cityLower))
      );
    }

    if (dateRange.start) {
      const startDay = dateRange.start;
      const endDay = dateRange.end || dateRange.start;
      
      result = result.filter(tour => {
        if (!tour.schedule || tour.schedule.length === 0) return true; // Flexible schedule
        
        return tour.schedule.some(s => {
          const dateObj = new Date(s.date);
          const time = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()).getTime();
          return time >= startDay && time <= endDay;
        });
      });
    }

    if (guests > 1) {
      result = result.filter(tour => !tour.maxParticipants || tour.maxParticipants >= guests);
    }

    if (budget.max < 500) {
      result = result.filter(tour => tour.price <= budget.max);
    }

    if (ratingOption !== null) {
      result = result.filter(tour => (tour.rating || 0) >= ratingOption);
    }

    if (selectedTimes.length > 0) {
      result = result.filter(tour => {
        if (!tour.schedule || tour.schedule.length === 0) return true;
        return tour.schedule.some(s => {
          const hour = parseInt(s.startTime.split(':')[0]);
          if (selectedTimes.includes('Morning') && hour < 12) return true;
          if (selectedTimes.includes('Afternoon') && hour >= 12 && hour < 17) return true;
          if (selectedTimes.includes('Evening') && hour >= 17) return true;
          return false;
        });
      });
    }

    if (selectedDurations.length > 0) {
      result = result.filter(tour => {
        const dur = (tour.duration || '').toLowerCase();
        return selectedDurations.some(filterDur => {
            if (filterDur === 'Up to 1 hour') return dur.includes('1 hour') || dur.includes('mins') || dur.includes('minute');
            if (filterDur === '1 to 4 hours') return dur.includes('2 hour') || dur.includes('3 hour') || dur.includes('4 hour') || (dur.includes('hour') && !dur.includes('day'));
            if (filterDur === '4 hours to 1 day') return dur.includes('day') || dur.includes('5 hour') || dur.includes('6 hour') || dur.includes('full day');
            return false;
        });
      });
    }

    if (selectedLanguages.length > 0) {
      result = result.filter(tour => 
        (tour.languages || []).some(lang => selectedLanguages.includes(lang))
      );
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      const queryWords = query.split(/\s+/).filter(Boolean);
      
      result = result.filter(tour => {
        const badge = (getCategoryBadge(tour) || '').toLowerCase();
        return queryWords.every(word => {
            const text = [
                tour.title,
                tour.category,
                tour.listingCategory,
                badge,
                tour.city,
                tour.region,
                tour.location,
                tour.description,
                tour.guideName,
                tour.hostName,
                ...(tour.types || []),
                ...(tour.locations || [])
            ].map(t => (t || '').toLowerCase()).join(' ');
            return text.includes(word);
        });
      });
    }

    return result;
  }, [publishedTours, selectedCategory, dateRange, selectedCity, guests, budget, searchQuery, selectedActivityTypes, ratingOption, selectedTimes, selectedDurations, selectedLanguages]);

  const hasActiveFilters = selectedCity !== null || dateRange.start !== null || guests > 1 || budget.max < 500 || searchQuery.trim() !== '' || selectedActivityTypes.length > 0 || ratingOption !== null || selectedTimes.length > 0 || selectedDurations.length > 0 || selectedLanguages.length > 0;

  const newExperiences = useMemo(() => publishedTours.slice(0, 5), [publishedTours]);
  const topRatedTours = useMemo(() => [...publishedTours].sort((a, b) => b.rating - a.rating).slice(0, 5), [publishedTours]);
  const trendingTours = useMemo(() => [...publishedTours].sort((a, b) => (b.bookedCount || 0) - (a.bookedCount || 0)).slice(0, 5), [publishedTours]);
  const sommelierTours = useMemo(() => publishedTours.filter(t => 
    t.category === 'Wine Tastings' || t.category === 'Cellar Tours' || t.category === 'Vineyard Walks' || t.types?.includes('Wine Tastings')
  ).slice(0, 5), [publishedTours]);

  const executiveDrivers = useMemo(() => {
    return publishedTours.filter(t => 
      t.guideRole === 'Driver' || 
      (t.listingCategory || '').toLowerCase() === 'transport' || 
      (t.category || '').toLowerCase() === 'transport'
    ).slice(0, 5);
  }, [publishedTours]);

  return (
    <div className="bg-zinc-50 dark:bg-[#09090b] min-h-screen pb-32 font-sans transition-colors duration-300 overflow-x-clip w-full relative">

      
      {/* --- PREMIUM MINIMALIST THEMED SEARCH OVERLAY --- */}
      <AnimatePresence>
        {isSearchMode && (
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 30 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[6000] bg-zinc-50 dark:bg-[#09090b] flex flex-col font-sans text-zinc-900 dark:text-white pointer-events-auto px-6 pt-12 selection:bg-zinc-200 dark:selection:bg-white/30"
          >
              {/* Back Arrow Pill Search Input (Shorter vertical height) */}
              <div className="w-full border border-zinc-200 dark:border-zinc-800 rounded-full flex items-center pl-4 pr-4 py-2 bg-zinc-100 dark:bg-[#18181B] mb-6 shadow-md shadow-black/5">
                  <button 
                      onClick={() => setIsSearchMode(false)}
                      className="mr-1 flex items-center justify-center text-zinc-900 dark:text-white active:scale-95 transition-transform"
                      id="search-overlay-back-btn"
                  >
                      <span className="material-symbols-outlined text-2xl">chevron_left</span>
                  </button>
                  <input 
                    type="text" 
                    autoFocus
                    placeholder="Search destination, winery..." 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onBlur={() => {
                      if (searchQuery.trim()) {
                        addRecentSearch(searchQuery.trim());
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const query = searchQuery.trim();
                        if (query) {
                          addRecentSearch(query);
                          setIsSearchMode(false);
                          onSeeAllTours('all', query);
                        } else {
                          setIsSearchMode(false);
                        }
                      }
                    }}
                    className="flex-1 bg-transparent border-none p-0 pl-0 text-zinc-900 dark:text-white focus:outline-none focus:ring-0 focus:ring-transparent focus-visible:outline-none focus-visible:ring-0 ring-0 outline-none text-[14px] font-medium tracking-wide caret-zinc-900 dark:caret-white"
                    id="search-overlay-input"
                  />

              </div>

              {/* Body Content */}
              <main className="flex-1 overflow-y-auto no-scrollbar pb-10">
                  {searchQuery.trim() === '' ? (
                    recentSearches.length > 0 && (
                      <>
                        <h3 className="text-zinc-600 dark:text-[#E4E4E7] text-[15px] font-medium tracking-wide mb-4">
                          Recent Searches
                        </h3>
                        
                        <div className="flex flex-col gap-4">
                          {recentSearches.map((item, idx) => (
                            <button 
                              key={idx}
                              onClick={() => {
                                addRecentSearch(item);
                                setIsSearchMode(false);
                                onSeeAllTours('city', item);
                              }}
                              className="flex items-center gap-4 text-left active:opacity-75 transition-opacity duration-150"
                              id={`recent-search-${item.toLowerCase().replace(/\s+/g, '-')}`}
                            >
                              <div className="w-12 h-12 bg-zinc-200 dark:bg-[#27272A] rounded-xl flex items-center justify-center shrink-0">
                                <span className="material-symbols-outlined text-zinc-800 dark:text-white text-xl">history</span>
                              </div>
                              <div>
                                <h4 className="text-zinc-900 dark:text-white text-[16px] font-bold tracking-wide">{item}</h4>
                              </div>
                            </button>
                          ))}
                        </div>
                      </>
                    )
                  ) : (
                    <>
                      <h3 className="text-zinc-400 dark:text-zinc-500 text-[11px] font-bold tracking-wide mb-4">
                        Search results
                      </h3>
                      <div className="flex flex-col gap-3">
                        {/* Dynamic "Search for..." option */}
                        <button 
                          onClick={() => {
                            addRecentSearch(searchQuery);
                            setIsSearchMode(false);
                            onSeeAllTours('all', searchQuery);
                          }} 
                          className="w-full text-left p-4 bg-primary/10 dark:bg-primary/20 rounded-2xl border border-primary/20 dark:border-primary/30 active:scale-[0.98] transition-all flex items-center justify-between group"
                        >
                          <div className="flex items-center gap-4">
                            <MagnifyingGlass size={18} weight="bold" className="text-primary" />
                            <div>
                              <span className="text-sm font-bold text-zinc-900 dark:text-white block">Search for "{searchQuery}"</span>
                              <span className="text-[10px] text-zinc-500 dark:text-zinc-400 block mt-0.5">Find tours and experiences matching your search</span>
                            </div>
                          </div>
                          <span className="material-symbols-outlined text-primary group-hover:translate-x-1 transition-transform text-lg">arrow_forward</span>
                        </button>

                        {[
                          { name: 'Tbilisi', count: 'Capital & Old Town Hub' },
                          { name: 'Telavi', count: 'Kakheti Wine Region Core' },
                          { name: 'Sighnaghi', count: 'Alazani Valley Winery City' },
                          { name: 'Kazbegi', count: 'Scenic Mountain Peak Escapes' },
                          { name: 'Kutaisi', count: 'Historic Caves & Canyons' },
                          { name: 'Batumi', count: 'Black Sea Coastal Treks' },
                          { name: 'Khashuri', count: 'Shida Cartli Travel Spot' }
                        ]
                        .filter(loc => loc.name.toLowerCase().includes(searchQuery.toLowerCase()))
                        .map(loc => (
                          <button 
                            key={loc.name} 
                            onClick={() => {
                              addRecentSearch(loc.name);
                              setIsSearchMode(false);
                              onSeeAllTours('city', loc.name);
                            }} 
                            className="w-full text-left p-4 bg-zinc-100/50 dark:bg-[#18181B]/40 rounded-2xl border border-zinc-200 dark:border-white/5 hover:border-zinc-300 dark:hover:border-white/15 hover:bg-zinc-200/50 dark:hover:bg-[#18181B]/80 active:scale-[0.98] transition-all flex items-center justify-between group"
                          >
                            <div className="flex items-center gap-4">
                              <span className="material-symbols-outlined text-zinc-500 dark:text-zinc-400 text-lg">location_on</span>
                              <div>
                                <span className="text-sm font-bold text-zinc-900 dark:text-white block">{loc.name}</span>
                                <span className="text-[10px] text-zinc-500 dark:text-zinc-500 block mt-0.5">{loc.count}</span>
                              </div>
                            </div>
                            <span className="material-symbols-outlined text-zinc-400 dark:text-zinc-650 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors text-lg">arrow_forward</span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
              </main>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Unified Sticky Header */}
      <div 
        className="sticky z-50 bg-white dark:bg-[#09090b] border-b border-zinc-200 dark:border-white/5"
        style={{ top: '-53px' }}
      >
        {/* Title & Notifications */}
        <div className="pt-[44px] pb-0">
          <div 
            ref={headerTitleRef}
            className="px-6 flex items-center justify-between h-10 mb-2 transform will-change-[transform,opacity]"
          >
            <div className="flex items-center gap-3">
              {onBack && (
                  <button onClick={onBack} className="p-2 -ml-2 rounded-full hover:bg-zinc-100 dark:hover:bg-white/10 active:scale-90 transition-all text-zinc-900 dark:text-white">
                      <ChevronLeft className="size-6" />
                  </button>
              )}
              <h1 className="text-[30px] font-black text-zinc-900 dark:text-white tracking-tight">{t('nav_explore')}</h1>
            </div>

            <button 
                onClick={onNotificationsClick}
                className="relative p-2 text-zinc-900 dark:text-white hover:text-zinc-600 dark:hover:text-zinc-300 transition-all active:scale-90"
            >
                <Bell size={24} weight="regular" />
                {unreadCount > 0 && (
                    <span className="absolute top-1.5 right-2 size-2 bg-red-500 rounded-full border border-zinc-100 dark:border-black animate-pulse"></span>
                )}
            </button>
          </div>
        </div>

        {/* Search & Filters Section */}
        <div className="pt-[17px] pb-4">
          {/* Search Bar Trigger */}
          <div className="px-6 mb-4">
          <div 
            className="flex items-center bg-zinc-100 dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-white/5 overflow-hidden active:bg-zinc-200 dark:active:bg-zinc-800 transition-all cursor-pointer"
            onClick={() => { setIsSearchMode(true); setExpandedSection('where'); }}
          >
            <div className="flex-1 h-12 flex items-center px-4 gap-3 text-zinc-400 relative overflow-hidden">
              <MagnifyingGlass size={18} weight="bold" className="text-zinc-900 dark:text-white z-10 shrink-0" />
              <div className="flex-1 text-left relative h-full flex items-center overflow-hidden">
                <AnimatePresence>
                  <motion.span
                    key={placeholderIndex}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.3 }}
                    className="text-sm font-medium absolute left-0 whitespace-nowrap"
                  >
                    {searchPlaceholders[placeholderIndex]}
                  </motion.span>
                </AnimatePresence>
              </div>
            </div>
            <button 
              onClick={(e) => { 
                e.stopPropagation(); 
                setTempDates(dateRange);
                setTempMinGEL(budget.min);
                setTempMaxGEL(budget.max);
                setTempActivityTypes([...selectedActivityTypes]);
                setActivePillOverlay('filters');
              }}
              className="mr-3 flex items-center justify-center text-zinc-600 dark:text-zinc-300 bg-zinc-200/60 dark:bg-zinc-800 hover:bg-zinc-300/80 dark:hover:bg-zinc-700/80 border border-zinc-300/40 dark:border-zinc-700/50 size-8 rounded-full transition-all duration-100 active:scale-[0.9] shrink-0 shadow-sm"
            >
              <SlidersHorizontal size={16} weight="bold" />
            </button>
          </div>
        </div>

        {/* Categories Scroll - REPLACED WITH ACTIVITY TYPES PILLS */}
        <div className="flex overflow-x-auto no-scrollbar gap-2 -mx-6 pb-2">
            <div className="flex-none w-10" />
            {ACTIVITY_TYPES.map(act => {
                const isSelected = selectedActivityTypes.includes(act);
                return (
                    <button
                        key={act}
                        onClick={() => {
                            setSelectedActivityTypes(prev => 
                                isSelected ? prev.filter(a => a !== act) : [...prev, act]
                            );
                        }}
                        className={`px-3.5 py-1.5 rounded-full border text-[11px] font-bold whitespace-nowrap active:scale-[0.93] transition-all duration-150 ${
                            isSelected 
                            ? 'bg-zinc-900 border-zinc-900 text-white dark:bg-white dark:border-white dark:text-black' 
                            : 'bg-white dark:bg-surface-dark border-zinc-200 dark:border-white/5 text-zinc-500 hover:border-zinc-300'
                        }`}
                    >
                        {(() => {
                            const key = `cat_${act.toLowerCase().replace(/ & /g, '_').replace(/ /g, '_')}`;
                            const val = t(key as any);
                            return val !== key ? val : act;
                        })()}
                    </button>
                );
            })}
            <div className="flex-none w-10" />
        </div>
        </div>
      </div>

      <main className="pt-8 px-6 space-y-12">
        {selectedCategory === 'All' && !hasActiveFilters ? (
          <>
            {/* New Experiences */}
            <TourSection 
              title={t('explore_new_experiences')} 
              subtitle={t('explore_new_experiences_sub')} 
              items={newExperiences} 
              favorites={favorites}
              onTourClick={onTourClick}
              onToggleFavorite={onToggleFavorite}
              onSeeAll={() => onSeeAllTours('all')}
              getCategoryBadge={getCategoryBadge}
              isLoading={isVisualLoading}
            />

            {/* Top Rated Tours */}
            <TourSection 
              title={t('explore_top_rated')} 
              subtitle={t('explore_top_rated_sub')} 
              items={topRatedTours} 
              favorites={favorites}
              onTourClick={onTourClick}
              onToggleFavorite={onToggleFavorite}
              onSeeAll={() => onSeeAllTours('all')}
              showBadge="TRUST CHOICE"
              getCategoryBadge={getCategoryBadge}
              isLoading={isVisualLoading}
            />

            {/* Sommelier Reserve */}
            {sommelierTours.length > 0 && (
              <TourSection 
                title={t('explore_sommelier_reserve')} 
                subtitle={t('explore_sommelier_reserve_sub')} 
                items={sommelierTours} 
                favorites={favorites}
                onTourClick={onTourClick}
                onToggleFavorite={onToggleFavorite}
                onSeeAll={onSommelierReserveClick}
                getCategoryBadge={getCategoryBadge}
                isLoading={isVisualLoading}
              />
            )}

            {/* Trending Now */}
            <TourSection 
              title={t('explore_trending_now')} 
              subtitle={t('explore_trending_now_sub')} 
              items={trendingTours} 
              favorites={favorites}
              onTourClick={onTourClick}
              onToggleFavorite={onToggleFavorite}
              onSeeAll={() => onSeeAllTours('all')}
              showBadge="POPULARITY"
              getCategoryBadge={getCategoryBadge}
              isLoading={isVisualLoading}
            />

            {/* Executive Motion */}
            {executiveDrivers.length > 0 && (
              <TourSection
                title={t('explore_executive_motion') || 'Executive Motion'}
                subtitle={t('explore_executive_motion_sub') || 'Premium airport transfers and private country drivers.'}
                items={executiveDrivers}
                favorites={favorites}
                onTourClick={onTourClick}
                onToggleFavorite={onToggleFavorite}
                onSeeAll={() => onSeeAllTours('category', 'Logistics')}
                getCategoryBadge={getCategoryBadge}
                isLoading={isVisualLoading}
              />
            )}

            {/* Stay & Dine */}
            <section>
              <div className="flex flex-col gap-1 mb-6">
                <div className="flex items-baseline justify-between gap-4">
                  <h2 className="text-xl font-black text-zinc-900 dark:text-white tracking-tight leading-tight">{t('explore_stay_dine')}</h2>
                  <button onClick={onSeeAllPartners} className="text-xs font-bold text-zinc-900 dark:text-white shrink-0">{t('explore_see_deals')}</button>
                </div>
                <p className="text-xs font-medium text-zinc-500 max-w-[85%] leading-normal">{t('explore_stay_dine_sub')}</p>
              </div>
              <div ref={partnersContainerRef} className="flex overflow-x-auto no-scrollbar gap-4 -mx-6 pb-4">
                <div className="flex-none w-6" />
                {partners.slice(0, 5).map((partner) => (
                  <ParallaxPartnerCard 
                    key={partner.id}
                    partner={partner}
                    containerRef={partnersContainerRef}
                    onSpotClick={onSpotClick}
                  />
                ))}
                <div className="flex-none w-6" />
              </div>
            </section>

            {/* Expert Consultation */}
            <section>
              <div className="mb-6">
                <h2 className="text-xl font-black text-zinc-900 dark:text-white">{t('explore_expert_consultation')}</h2>
                <p className="text-xs font-medium text-zinc-500">{t('explore_expert_consultation_sub')}</p>
              </div>
              <div className="space-y-3">
                {EXPERT_CONSULTATIONS.map(item => (
                  <button 
                    key={item.id}
                    onClick={item.id === 'sommelier' ? onSommelierReserveClick : item.id === 'gastro' ? onGastroGuideClick : item.id === 'expert' ? onExpertAdviceClick : undefined}
                    className="w-full bg-white dark:bg-zinc-900 p-4 rounded-[2rem] flex items-center gap-4 border border-zinc-200 dark:border-white/5 active:scale-[0.98] transition-all group"
                  >
                    <div className={`size-12 rounded-2xl flex items-center justify-center ${item.color} ${item.darkColor}`}>
                      <span className="material-symbols-outlined">{item.icon}</span>
                    </div>
                    <div className="text-left flex-1">
                      <h3 className="text-sm font-black text-zinc-900 dark:text-white">{item.title}</h3>
                      <p className="text-[10px] font-medium text-zinc-500">{item.subtitle}</p>
                    </div>
                    <span className="material-symbols-outlined text-primary group-hover:translate-x-1 transition-transform">chevron_right</span>
                  </button>
                ))}
              </div>
            </section>


          </>
        ) : (
          <section>
            <div className="mb-6">
              <h2 className="text-xl font-black text-zinc-900 dark:text-white tracking-tight">
                {hasActiveFilters && selectedCategory === 'All' ? t('explore_search_results') : (CATEGORIES.find(c => c.id === selectedCategory)?.label || selectedCategory)}
              </h2>
              <p className="text-xs font-medium text-zinc-500">{t('explore_options_count', { count: filteredTours.length })}</p>
            </div>
            {isVisualLoading ? (
            <div className="grid grid-cols-2 gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={`skeleton-${i}`} className="group cursor-pointer">
                  <div className="aspect-square rounded-[2rem] bg-zinc-200 dark:bg-zinc-800/80 animate-pulse mb-3 relative border border-zinc-200 dark:border-white/5 w-full"></div>
                  <div className="px-1 flex flex-col gap-1.5">
                    <div className="h-4 bg-zinc-200 dark:bg-zinc-800/80 rounded w-3/4 animate-pulse"></div>
                    <div className="h-2.5 bg-zinc-200 dark:bg-zinc-800/80 rounded w-1/2 animate-pulse mt-0.5"></div>
                    <div className="h-2.5 bg-zinc-200 dark:bg-zinc-800/80 rounded w-2/3 animate-pulse"></div>
                    <div className="h-4 bg-zinc-200 dark:bg-zinc-800/80 rounded w-1/3 animate-pulse mt-1"></div>
                  </div>
                </div>
              ))}
            </div>
            ) : filteredTours.length > 0 ? (
              <div className="grid grid-cols-2 gap-4">
                {filteredTours.map(tour => {
                  const isFav = favorites.some((f: Favorite) => f.item_id === tour.id && f.item_type === 'tour');
                  return (
                    <div key={tour.id} onClick={() => onTourClick(tour.id)} className="group cursor-pointer">
                      <motion.div 
                        className="aspect-square rounded-[2rem] overflow-hidden bg-zinc-200 dark:bg-zinc-800 mb-3 relative border border-zinc-200 dark:border-white/5"
                      >
                        <motion.img 
                          layoutId={`tourdetail-image-${tour.id}-0`}
                          src={tour.image || FALLBACK_IMAGE} 
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" 
                          alt={tour.title} 
                        />
                        
                        {/* Category Badge */}
                        <div className="absolute top-3 left-3 px-2 py-1 bg-white dark:bg-black text-zinc-900 dark:text-white rounded-lg border border-zinc-100 dark:border-white/10 shadow-sm">
                          <p className="text-[8px] font-black tracking-widest">{getCategoryBadge(tour)}</p>
                        </div>

                        <button 
                          onClick={(e) => { e.stopPropagation(); onToggleFavorite(tour.id, 'tour'); }}
                          className="absolute top-3 right-3 size-8 rounded-full bg-white dark:bg-black flex items-center justify-center text-zinc-900 dark:text-white active:scale-90 transition-all shadow-md border border-zinc-100 dark:border-white/10"
                        >
                          <span className={`material-symbols-outlined text-lg ${isFav ? 'fill-1 text-red-500' : ''}`}>favorite</span>
                        </button>
                      </motion.div>
                      <div className="px-1">
                        <h3 className="text-sm font-black text-zinc-900 dark:text-white leading-tight mb-0.5 line-clamp-1">{getTourTitle(tour)}</h3>
                        <p className="text-[10px] text-zinc-400 font-medium mb-0.5 flex items-center gap-0.5">
                          <span className="material-symbols-outlined text-[11px] shrink-0">location_on</span>
                          <span className="truncate">{tour.city || tour.region || tour.location}</span>
                        </p>
                        <p className="text-[10px] text-zinc-500 mb-1">{t('tour_hosted_by', { name: tour.profiles?.full_name || tour.hostName || tour.guideName || t('tour_expert_guide') })}</p>
                        <div className="flex items-center gap-1 mb-1">
                          {(() => {
                            const isDriver = tour.guideRole === 'Driver' || (tour.listingCategory || '').toLowerCase() === 'transport' || (tour.category || '').toLowerCase() === 'transport';
                            if ((tour.reviews || 0) > 0 || (tour.rating || 0) > 0 || isDriver) {
                              return (
                                <>
                                  <Star size={11} fill="currentColor" className="text-zinc-900 dark:text-white" />
                                  <span className="text-[10px] font-bold text-zinc-900 dark:text-white">{getTourRating(tour)}</span>
                                  <span className="text-[10px] text-zinc-400">({tour.reviews || 1})</span>
                                </>
                              );
                            }
                            return <span className="text-[10px] text-zinc-400">{t('tour_no_reviews')}</span>;
                          })()}
                        </div>
                        <DynamicPriceDisplay priceGEL={tour.price} layout="small" prefix="From " suffix={globalGetPriceSuffix(tour)} />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-12 bg-white dark:bg-zinc-900 rounded-[2rem] border border-zinc-200 dark:border-white/5 px-6">
                {(() => {
                  const isLogisticsFiltered = selectedActivityTypes.includes('Logistics') || selectedCategory === 'Logistics';
                  return (
                    <>
                      <span className="material-symbols-outlined text-4xl text-zinc-300 dark:text-zinc-700 mb-3">
                        {isLogisticsFiltered ? 'no_accounts' : 'search_off'}
                      </span>
                      <p className="text-sm font-bold text-zinc-900 dark:text-white">
                        {isLogisticsFiltered 
                          ? (t('explore_no_drivers_online') || 'No professional drivers are currently online') 
                          : t('explore_no_tours')
                        }
                      </p>
                      <p className="text-xs text-zinc-500 mt-1">
                        {isLogisticsFiltered 
                          ? (t('explore_no_drivers_online_sub') || 'Please check back later or try scheduling in advance.')
                          : t('explore_try_different_category')
                        }
                      </p>
                    </>
                  );
                })()}
              </div>
            )}
          </section>
        )}
      </main>

      {/* FLOATING SCROLL TOP BUTTON */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            key="explorer-scroll-top-btn"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            onClick={() => {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`fixed right-6 z-[100] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] bg-white dark:bg-[#18181B] text-zinc-900 dark:text-white size-11 rounded-full flex items-center justify-center shadow-xl border border-zinc-200 dark:border-white/10 active:scale-95 hover:bg-zinc-50 dark:hover:bg-zinc-800 pointer-events-auto ${isLocalNavVisible ? 'bottom-24 md:bottom-28' : 'bottom-6 md:bottom-8'}`}
          >
            <ArrowUp size={22} weight="bold" />
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {activePillOverlay === 'filters' && (
          <>
            {/* Backdrop */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.6 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              onClick={() => setActivePillOverlay(null)}
              className="fixed inset-0 bg-black/80 z-[140] pointer-events-auto"
            />

            {/* Unified Master Filter Bottom Sheet */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 30 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="fixed inset-0 bg-white dark:bg-[#09090b] z-[150] pointer-events-auto text-zinc-900 dark:text-white flex flex-col h-screen overflow-hidden"
            >
              {/* Top Sticky Header */}
              <div className="w-full pt-12 pb-4 border-b border-zinc-100 dark:border-white/5 px-6 flex items-center gap-4 shrink-0 bg-white dark:bg-[#09090b]">
                <button 
                  onClick={() => setActivePillOverlay(null)}
                  className="text-zinc-900 dark:text-white hover:opacity-75 transition-opacity flex items-center justify-center p-1"
                >
                  <span className="material-symbols-outlined text-2xl">close</span>
                </button>
                <span className="font-bold text-[18px] text-zinc-900 dark:text-white tracking-tight">{t('filter_title')}</span>
              </div>

              {/* Scrollable Body Container */}
              <div className="flex-1 overflow-y-auto px-6 py-6 space-y-8 pb-32 no-scrollbar">

                {/* 1. SELECT DATES SECTION */}
                <div className="space-y-4 border-b border-zinc-100 dark:border-white/10 pb-6">
                  <div>
                    <h3 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white mb-1">{t('filter_dates')}</h3>
                  </div>
                  
                  {/* Clickable capsule */}
                  <div 
                    onClick={() => setIsAllMonthsCalendarOpen(true)}
                    className="w-full bg-transparent border border-zinc-200 dark:border-white/10 rounded-xl p-4 flex items-center justify-between cursor-pointer hover:bg-zinc-50 dark:hover:bg-white/5 active:scale-[0.99] transition-all"
                  >
                    <span className="text-[15px] font-semibold text-zinc-900 dark:text-white">
                      {formatDateRange(tempDates.start, tempDates.end)}
                    </span>
                    <span className="material-symbols-outlined text-zinc-400 text-lg">chevron_right</span>
                  </div>
                </div>

                {/* 2. PRICE RANGE SECTION */}
                <div className="space-y-4 border-b border-zinc-100 dark:border-white/10 pb-6">
                  <div>
                    <h3 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white mb-1">{t('filter_price_range')}</h3>
                    <p className="text-xs text-zinc-400 mt-1">{t('filter_price_desc')}</p>
                  </div>

                  {/* Dual-Handle Slider Area */}
                  <div className="pt-2 pb-4">
                    <div className="flex justify-between items-baseline mb-2">
                       <span className="text-xs text-zinc-400 uppercase tracking-wider font-bold">{t('filter_selected_range')}</span>
                       <span className="text-lg font-black text-zinc-900 dark:text-white">₾{tempMinGEL} - {tempMaxGEL === 500 ? '₾500+' : `₾${tempMaxGEL}`}</span>
                    </div>

                    <div className="px-2.5 my-6">
                      <div className="relative h-2 w-full bg-zinc-100 dark:bg-white/10 rounded-full">
                        {/* Highlighted track */}
                        <div 
                           className="absolute h-full bg-zinc-900 dark:bg-white rounded-full"
                          style={{
                            left: `${((tempMinGEL - 0) / 500) * 100}%`,
                            right: `${100 - ((tempMaxGEL - 0) / 500) * 100}%`
                          }}
                        />
                        {/* Overlapping input range nodes */}
                        <input 
                          type="range"
                          min={0}
                          max={500}
                          value={tempMinGEL}
                          onChange={(e) => {
                            const val = Math.min(parseInt(e.target.value), tempMaxGEL - 20);
                            setTempMinGEL(val);
                          }}
                          className="absolute w-full h-2 top-0 left-0 opacity-0 cursor-pointer pointer-events-auto z-20 dual-range"
                        />
                        <input 
                          type="range"
                          min={0}
                          max={500}
                          value={tempMaxGEL}
                          onChange={(e) => {
                            const val = Math.max(parseInt(e.target.value), tempMinGEL + 20);
                            setTempMaxGEL(val);
                          }}
                          className="absolute w-full h-2 top-0 left-0 opacity-0 cursor-pointer pointer-events-auto z-20 dual-range"
                        />
                        {/* Visual handles */}
                        <div 
                          className="absolute size-5 bg-white border-2 border-zinc-900 dark:border-black rounded-full top-[50%] -translate-y-[50%] -translate-x-[50%] shadow-lg pointer-events-none z-10"
                          style={{ left: `${((tempMinGEL - 0) / 500) * 100}%` }}
                        />
                        <div 
                          className="absolute size-5 bg-white border-2 border-zinc-900 dark:border-black rounded-full top-[50%] -translate-y-[50%] -translate-x-[50%] shadow-lg pointer-events-none z-10"
                          style={{ left: `${((tempMaxGEL - 0) / 500) * 100}%` }}
                        />
                      </div>
                    </div>

                    {/* Numeric Input Boxes */}
                    <div className="flex gap-4 mt-4">
                      <div className="flex-1 bg-transparent border border-zinc-200 dark:border-white/10 rounded-xl p-3">
                        <span className="text-[9px] text-zinc-500 block uppercase tracking-widest font-black">{t('filter_minimum')}</span>
                        <div className="flex items-center gap-1 mt-0.5">
                          <span className="text-xs text-zinc-400 font-bold">₾</span>
                          <input 
                            type="number"
                            value={tempMinGEL}
                            onChange={(e) => {
                              const val = Math.max(0, Math.min(parseInt(e.target.value) || 0, tempMaxGEL - 20));
                              setTempMinGEL(val);
                            }}
                            className="w-full bg-transparent border-none text-zinc-900 dark:text-white text-sm font-extrabold focus:outline-none focus:ring-0 p-0"
                          />
                        </div>
                      </div>
                      <div className="flex-1 bg-transparent border border-zinc-200 dark:border-white/10 rounded-xl p-3">
                        <span className="text-[9px] text-zinc-500 block uppercase tracking-widest font-black">{t('filter_maximum')}</span>
                        <div className="flex items-center gap-1 mt-0.5">
                          <span className="text-xs text-zinc-400 font-bold">₾</span>
                          <input 
                            type="number"
                            value={tempMaxGEL}
                            onChange={(e) => {
                              const val = Math.max(tempMinGEL + 20, Math.min(parseInt(e.target.value) || 500, 500));
                              setTempMaxGEL(val);
                            }}
                            className="w-full bg-transparent border-none text-zinc-900 dark:text-white text-sm font-extrabold focus:outline-none focus:ring-0 p-0"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. ACTIVITY TYPE SECTION */}
                <div className="space-y-4 border-b border-zinc-100 dark:border-white/10 pb-6">
                  <div>
                    <h3 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white mb-1">{t('filter_activity_type')}</h3>
                    <p className="text-xs text-zinc-400 mt-1">{t('filter_activity_desc')}</p>
                  </div>
                  
                  <div className="space-y-4 pt-2 overflow-hidden">
                    {ACTIVITY_TYPES.slice(0, 4).map(act => {
                      const isSelected = tempActivityTypes.includes(act);
                      return (
                        <div 
                          key={act} 
                          onClick={() => toggleActivityType(act)}
                          className="flex items-center justify-between py-1.5 cursor-pointer group"
                        >
                          <div>
                            <span className="text-sm font-bold text-zinc-600 dark:text-zinc-200 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">
                              {(() => {
                                const key = `cat_${act.toLowerCase().replace(/ & /g, '_').replace(/ /g, '_')}`;
                                const val = t(key as any);
                                return val !== key ? val : act;
                              })()}
                            </span>
                          </div>
                          {/* Custom Monochrome Checkbox */}
                          <div className={`size-5 rounded-md border flex items-center justify-center transition-all ${
                            isSelected ? 'bg-white dark:bg-white border-zinc-900 dark:border-white text-zinc-900 dark:text-black font-black shadow-sm' : 'border-zinc-300 dark:border-white/20 bg-transparent text-transparent hover:border-zinc-400 dark:hover:border-white/40'
                          }`}>
                            {isSelected && <span className="material-symbols-outlined text-[14px] font-black">check</span>}
                          </div>
                        </div>
                      );
                    })}

                    <AnimatePresence>
                      {showAllActivities && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.3, ease: 'easeInOut' }}
                          className="space-y-4 overflow-hidden"
                        >
                          {ACTIVITY_TYPES.slice(4).map(act => {
                            const isSelected = tempActivityTypes.includes(act);
                            return (
                              <div 
                                key={act} 
                                onClick={() => toggleActivityType(act)}
                                className="flex items-center justify-between py-1.5 cursor-pointer group"
                              >
                                <div>
                                  <span className="text-sm font-bold text-zinc-600 dark:text-zinc-200 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">
                                    {(() => {
                                      const key = `cat_${act.toLowerCase().replace(/ & /g, '_').replace(/ /g, '_')}`;
                                      const val = t(key as any);
                                      return val !== key ? val : act;
                                    })()}
                                  </span>
                                </div>
                                {/* Custom Monochrome Checkbox */}
                                <div className={`size-5 rounded-md border flex items-center justify-center transition-all ${
                                  isSelected ? 'bg-zinc-900 dark:bg-white border-zinc-900 dark:border-white text-white dark:text-black font-black' : 'border-zinc-300 dark:border-white/20 bg-transparent text-transparent hover:border-zinc-400 dark:hover:border-white/40'
                                }`}>
                                  {isSelected && <span className="material-symbols-outlined text-[14px] font-black">check</span>}
                                </div>
                              </div>
                            );
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <button 
                      onClick={() => setShowAllActivities(!showAllActivities)}
                      className="text-xs font-semibold text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors pt-2 flex items-center gap-1 group"
                    >
                      <span className="underline decoration-zinc-200 dark:decoration-zinc-800/40 group-hover:decoration-zinc-400 dark:group-hover:decoration-white/40 underline-offset-4">{showAllActivities ? t('filter_see_less') : t('filter_see_more')}</span>
                      <span className={`material-symbols-outlined text-[16px] transition-transform duration-200 ${showAllActivities ? 'rotate-180' : ''}`}>
                        expand_more
                      </span>
                    </button>
                  </div>
                </div>

                {/* 5. TOUR RATINGS & UP */}
                <div className="space-y-4 border-b border-zinc-100 dark:border-white/10 pb-6">
                  <div>
                    <h3 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white mb-1">{t('filter_experience_rating')}</h3>
                    <p className="text-xs text-zinc-400 mt-1">{t('filter_rating_desc')}</p>
                  </div>

                  <div className="space-y-4 pt-2">
                    {[
                      { val: 4.5, label: '4.5 & up' },
                      { val: 4.0, label: '4.0 & up' },
                      { val: 3.5, label: '3.5 & up' }
                    ].map(opt => {
                      const isSelected = tempRatingOption === opt.val;
                      return (
                        <div 
                          key={opt.val} 
                          onClick={() => setTempRatingOption(isSelected ? null : opt.val)}
                          className="flex items-center justify-between py-1.5 cursor-pointer group"
                        >
                          <div className="flex items-center gap-2">
                            <div className="flex items-center text-zinc-900 dark:text-white gap-0.5">
                              {Array.from({ length: 5 }).map((_, i) => {
                                const isFull = i < Math.floor(opt.val);
                                const isHalf = i === Math.floor(opt.val) && opt.val % 1 !== 0;
                                
                                if (isFull) {
                                  return <Star key={i} size={13} fill="currentColor" className="text-zinc-900 dark:text-white" />;
                                }
                                if (isHalf) {
                                  return (
                                    <div key={i} className="relative flex items-center">
                                      <Star size={13} className="text-zinc-400 dark:text-zinc-600" />
                                      <div className="absolute inset-0 overflow-hidden w-[50%]">
                                        <Star size={13} fill="currentColor" className="text-zinc-900 dark:text-white border-none" />
                                      </div>
                                    </div>
                                  );
                                }
                                return <Star key={i} size={13} className="text-zinc-400 dark:text-zinc-600" />;
                              })}
                            </div>
                            <span className="text-xs font-bold text-zinc-500 dark:text-zinc-300 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">{t('filter_rating_up', { rating: opt.val })}</span>
                          </div>
                          {/* Radio Check Circle */}
                          <div className={`size-5 rounded-full border flex items-center justify-center transition-all ${
                            isSelected ? 'bg-white dark:bg-white border-zinc-900 dark:border-white shadow-sm' : 'border-zinc-300 dark:border-white/20 bg-transparent'
                          }`}>
                            {isSelected && <div className="size-2 rounded-full bg-zinc-900 dark:bg-black" />}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 6. TIME OF DAY SECTION */}
                <div className="space-y-4 border-b border-zinc-100 dark:border-white/10 pb-6">
                  <div>
                    <h3 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white mb-1">{t('filter_time_of_day')}</h3>
                    <p className="text-xs text-zinc-400 mt-1">{t('filter_time_desc')}</p>
                  </div>

                  <div className="space-y-4 pt-2">
                    {[
                      { name: 'Morning', desc: 'Starts before 12:00 PM' },
                      { name: 'Afternoon', desc: 'Starts after 12:00 PM' },
                      { name: 'Evening', desc: 'Starts after 5:00 PM' }
                    ].map(timeOpt => {
                      const isSelected = tempTimes.includes(timeOpt.name);
                      const timeKey = `filter_${timeOpt.name.toLowerCase()}`;
                      const timeDescKey = `filter_${timeOpt.name.toLowerCase()}_desc`;
                      return (
                        <div 
                          key={timeOpt.name}
                          onClick={() => toggleTimeOfDay(timeOpt.name)}
                          className="flex items-center justify-between py-1.5 cursor-pointer group"
                        >
                          <div>
                            <span className="text-sm font-bold text-zinc-600 dark:text-zinc-200 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors block">{t(timeKey)}</span>
                            <span className="text-[10px] text-zinc-400 dark:text-zinc-500">{t(timeDescKey)}</span>
                          </div>
                          {/* Custom Checkbox */}
                          <div className={`size-5 rounded-md border flex items-center justify-center transition-all ${
                            isSelected ? 'bg-white dark:bg-white border-zinc-900 dark:border-white text-zinc-900 dark:text-black font-black shadow-sm' : 'border-zinc-300 dark:border-white/20 bg-transparent text-transparent hover:border-zinc-400 dark:hover:border-white/40'
                          }`}>
                            {isSelected && <span className="material-symbols-outlined text-[14px] font-black">check</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 7. EXPERIENCE DURATION */}
                <div className="space-y-4 border-b border-zinc-100 dark:border-white/10 pb-6">
                  <div>
                    <h3 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white mb-1">{t('filter_tour_duration')}</h3>
                    <p className="text-xs text-zinc-400 mt-1">{t('filter_duration_desc')}</p>
                  </div>

                  <div className="space-y-4 pt-2">
                    {[
                      'Up to 1 hour',
                      '1 to 4 hours',
                      '4 hours to 1 day'
                    ].map(dur => {
                      const isSelected = tempDurations.includes(dur);
                      const durKey = `filter_${dur.toLowerCase().replace(/ /g, '_')}`;
                      return (
                        <div 
                          key={dur}
                          onClick={() => toggleDuration(dur)}
                          className="flex items-center justify-between py-1.5 cursor-pointer group"
                        >
                          <div>
                            <span className="text-sm font-bold text-zinc-600 dark:text-zinc-200 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">{t(durKey)}</span>
                          </div>
                          {/* Checkbox Custom */}
                          <div className={`size-5 rounded-md border flex items-center justify-center transition-all ${
                            isSelected ? 'bg-white dark:bg-white border-zinc-900 dark:border-white text-zinc-900 dark:text-black font-black shadow-sm' : 'border-zinc-300 dark:border-white/20 bg-transparent text-transparent hover:border-zinc-400 dark:hover:border-white/40'
                          }`}>
                            {isSelected && <span className="material-symbols-outlined text-[14px] font-black">check</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 8. LANGUAGES SPOKEN */}
                <div className="space-y-4 pb-6">
                  <div>
                    <h3 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white mb-1">{t('filter_guided_languages')}</h3>
                    <p className="text-xs text-zinc-400 mt-1">{t('filter_languages_desc')}</p>
                  </div>

                  <div className="space-y-4 pt-2 overflow-hidden">
                    {[
                      'English',
                      'Georgian',
                      'Russian'
                    ].map(lang => {
                      const isSelected = tempLanguages.includes(lang);
                      return (
                        <div 
                          key={lang}
                          onClick={() => toggleLanguage(lang)}
                          className="flex items-center justify-between py-1.5 cursor-pointer group"
                        >
                          <div>
                            <span className="text-sm font-bold text-zinc-600 dark:text-zinc-200 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">{t(`lang_${lang}`)}</span>
                          </div>
                          {/* Checkbox Spoken */}
                          <div className={`size-5 rounded-md border flex items-center justify-center transition-all ${
                            isSelected ? 'bg-white dark:bg-white border-zinc-900 dark:border-white text-zinc-900 dark:text-black font-black shadow-sm' : 'border-zinc-300 dark:border-white/20 bg-transparent text-transparent hover:border-zinc-400 dark:hover:border-white/40'
                          }`}>
                            {isSelected && <span className="material-symbols-outlined text-[14px] font-black">check</span>}
                          </div>
                        </div>
                      );
                    })}

                    <AnimatePresence>
                      {showAllLanguages && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.3, ease: 'easeInOut' }}
                          className="space-y-4 overflow-hidden"
                        >
                          {[
                            'German',
                            'French',
                            'Italian',
                            'Turkish'
                          ].map(lang => {
                            const isSelected = tempLanguages.includes(lang);
                            return (
                              <div 
                                key={lang}
                                onClick={() => toggleLanguage(lang)}
                                className="flex items-center justify-between py-1.5 cursor-pointer group"
                              >
                                <div>
                                  <span className="text-sm font-bold text-zinc-600 dark:text-zinc-200 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">{t(`lang_${lang}`)}</span>
                                </div>
                                {/* Checkbox Spoken */}
                                <div className={`size-5 rounded-md border flex items-center justify-center transition-all ${
                                  isSelected ? 'bg-zinc-900 dark:bg-white border-zinc-900 dark:border-white text-white dark:text-black font-black' : 'border-zinc-300 dark:border-white/20 bg-transparent text-transparent hover:border-zinc-400 dark:hover:border-white/40'
                                }`}>
                                  {isSelected && <span className="material-symbols-outlined text-[14px] font-black">check</span>}
                                </div>
                              </div>
                            );
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <button 
                      onClick={() => setShowAllLanguages(!showAllLanguages)}
                      className="text-xs font-semibold text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors pt-2 flex items-center gap-1 group"
                    >
                      <span className="underline decoration-zinc-200 dark:decoration-zinc-800/40 group-hover:decoration-zinc-400 dark:group-hover:decoration-white/40 underline-offset-4">{showAllLanguages ? t('filter_see_less') : t('filter_see_more')}</span>
                      <span className={`material-symbols-outlined text-[16px] transition-transform duration-200 ${showAllLanguages ? 'rotate-180' : ''}`}>
                        expand_more
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Bottom Sticky Action Drawer (Always visible on overlay bottom) */}
              <div className="absolute bottom-0 inset-x-0 h-24 border-t border-zinc-100 dark:border-white/5 px-6 flex items-center justify-between bg-white dark:bg-[#0C0C0E] z-[160]">
                {/* Clear All Link Button */}
                <button 
                  onClick={clearAllFiltersLocal}
                  className="text-xs font-black text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors underline decoration-zinc-200 dark:decoration-white/20 underline-offset-4"
                >
                  {t('filter_clear_all')}
                </button>

                {/* Show N Results Pill */}
                <button 
                  onClick={applyFilters}
                  className="bg-white dark:bg-white hover:bg-zinc-50 dark:hover:bg-zinc-100 active:scale-95 transition-all text-zinc-900 dark:text-zinc-900 font-black px-6 py-3.5 rounded-full text-[10px] uppercase tracking-widest border border-zinc-200 dark:border-none flex items-center justify-center gap-1 min-w-[180px]"
                >
                  {t('filter_show_results', { count: tempFilteredToursCount })}
                </button>
              </div>

            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Standalone independent Calendar overlay */}
      <AnimatePresence>
        {isAllMonthsCalendarOpen && (
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 30 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 bg-white dark:bg-[#0C0C0E] z-[170] flex flex-col h-screen overflow-hidden text-zinc-900 dark:text-white"
          >
            {/* Calendar Sticky Header */}
            <div className="w-full pt-12 pb-4 border-b border-zinc-100 dark:border-white/5 px-6 flex items-center gap-3 shrink-0 bg-white dark:bg-[#0C0C0E]">
              <button 
                onClick={() => setIsAllMonthsCalendarOpen(false)}
                className="flex items-center justify-center transition-colors text-zinc-500 dark:text-white/70 hover:text-zinc-900 dark:hover:text-white"
              >
                <span className="material-symbols-outlined text-2xl">chevron_left</span>
              </button>
              <span className="font-bold text-[17px] text-zinc-900 dark:text-white tracking-tight">{t('select_dates')}</span>
            </div>

            {/* Scrollable Container with All 12 Months' Calendars */}
            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-10 no-scrollbar pb-32">
              {monthsToRender.map(({ year, month, label }) => {
                // Days of the month
                const firstDayIndex = new Date(year, month, 1).getDay();
                const totalDays = new Date(year, month + 1, 0).getDate();
                const daysArray = Array.from({ length: totalDays }, (_, idx) => idx + 1);

                return (
                  <div key={`${year}-${month}`} className="space-y-4">
                    {/* Month Label */}
                    <h4 className="text-sm font-black uppercase tracking-wider text-zinc-900 dark:text-white border-b border-zinc-100 dark:border-white/5 pb-2">
                      {label}
                    </h4>

                    {/* Week Days Header */}
                    <div className="grid grid-cols-7 gap-y-2 text-center">
                      {[
                        t('day_su'), 
                        t('day_mo'), 
                        t('day_tu'), 
                        t('day_we'), 
                        t('day_th'), 
                        t('day_fr'), 
                        t('day_sa')
                      ].map(day => (
                        <div key={day} className="text-[9px] font-black text-zinc-400 dark:text-zinc-500 uppercase tracking-widest">
                          {day}
                        </div>
                      ))}
                    </div>

                    {/* Days Grid */}
                    <div className="grid grid-cols-7 gap-y-1">
                      {/* Empty cells before the 1st */}
                      {Array.from({ length: firstDayIndex }).map((_, i) => (
                        <div key={`empty-${i}`} />
                      ))}
                      
                      {/* Month Days */}
                      {daysArray.map(day => {
                        const dateTimestamp = new Date(year, month, day).getTime();
                        const isSelected = tempDates.start !== null && dateTimestamp >= tempDates.start && dateTimestamp <= (tempDates.end || tempDates.start);
                        const isStart = dateTimestamp === tempDates.start;
                        const isEnd = tempDates.end !== null && dateTimestamp === tempDates.end;
                        const isBetween = isSelected && !isStart && !isEnd;

                        return (
                          <div 
                            key={day} 
                            className={`relative aspect-square flex items-center justify-center text-xs font-semibold
                              ${isBetween ? 'bg-zinc-100 dark:bg-white/5' : ''}
                              ${isStart && tempDates.end ? 'bg-gradient-to-r from-transparent to-zinc-100 dark:to-white/5 rounded-l-full' : ''}
                              ${isEnd ? 'bg-gradient-to-l from-transparent to-zinc-100 dark:to-white/5 rounded-r-full' : ''}
                            `}
                          >
                            <button 
                              onClick={() => {
                                // Date click logic general
                                const selectedDate = new Date(year, month, day).getTime();
                                if (!tempDates.start || (tempDates.start && tempDates.end)) {
                                  setTempDates({ start: selectedDate, end: null });
                                } else {
                                  if (selectedDate < tempDates.start) {
                                    setTempDates({ start: selectedDate, end: tempDates.start });
                                  } else if (selectedDate === tempDates.start) {
                                    setTempDates({ start: null, end: null });
                                  } else {
                                    setTempDates({ start: tempDates.start, end: selectedDate });
                                  }
                                }
                              }}
                              className={`w-8 h-8 rounded-full flex items-center justify-center transition-all z-10 text-[11px]
                                ${(isStart || isEnd || (isSelected && !tempDates.end)) ? 'bg-white dark:bg-white text-zinc-900 dark:text-zinc-900 font-black shadow-md border border-zinc-200 dark:border-none scale-110' : 
                                  isBetween ? 'text-zinc-900 dark:text-white font-bold' : 
                                  'text-zinc-400 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5 hover:text-zinc-900 dark:hover:text-white'}
                              `}
                            >
                              {day}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bottom sticky panel inside Calendar Sub-modal */}
            <div className="absolute bottom-0 inset-x-0 h-24 border-t border-zinc-100 dark:border-white/5 px-6 flex items-center justify-between bg-white dark:bg-[#0C0C0E] z-[180]">
              <button 
                onClick={() => setTempDates({ start: null, end: null })}
                className="text-sm font-bold text-zinc-400 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors underline"
              >
                {t('filter_clear_all')}
              </button>
              <button 
                onClick={() => {
                  setTempDates(tempDates);
                  setIsAllMonthsCalendarOpen(false);
                }}
                className="bg-white dark:bg-white hover:bg-zinc-50 dark:hover:bg-zinc-100 active:scale-95 transition-all text-zinc-900 dark:text-zinc-900 font-black px-8 py-3.5 rounded-full text-[10px] uppercase tracking-widest border border-zinc-200 dark:border-none min-w-[180px]"
              >
                {t('filter_show_results', { count: tempFilteredToursCount })}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const ParallaxTourCard = ({ tour, containerRef, favorites, onTourClick, onToggleFavorite, getCategoryBadge, showBadge }: any) => {
  const { t } = useLanguage();
  const cardRef = useRef<HTMLDivElement>(null);
  const { convertPrice, currency } = useExchangeRate();
  const currencySymbol = currency === 'GEL' ? '₾' : currency === 'USD' ? '$' : '€';
  const { scrollXProgress } = useScroll({
    target: cardRef,
    container: containerRef,
    axis: "x",
    offset: ["start end", "end start"]
  });
  
  // Parallax effect: image moves slightly as card scrolls
  const x = useTransform(scrollXProgress, [0, 1], ["-5%", "5%"]);
  
  const isFav = favorites.some((f: Favorite) => f.item_id === tour.id && f.item_type === 'tour');

  return (
    <div ref={cardRef} onClick={() => onTourClick(tour.id)} className="w-[200px] flex-none group cursor-pointer">
      <motion.div 
        className="aspect-square rounded-[2rem] overflow-hidden bg-zinc-200 dark:bg-zinc-800 mb-2.5 relative border border-zinc-200 dark:border-white/5 group-hover:border-zinc-300 dark:group-hover:border-white/10 transition-colors duration-300"
      >
        <LazyImage 
          src={tour.image || FALLBACK_IMAGE} 
          alt={tour.title} 
          imageStyle={{ x, scale: 1.2 }}
          className="w-full h-full object-cover" 
          imageProps={{ referrerPolicy: "no-referrer" }}
        />
        
        {/* Category Badge */}
        <div className="absolute top-3 left-3 px-2 py-1 bg-white dark:bg-black rounded-lg border border-zinc-100 dark:border-white/10 shadow-sm">
          <p className="text-[8px] font-black text-zinc-900 dark:text-white tracking-widest">{getCategoryBadge(tour)}</p>
        </div>

        {/* Exclusive Badge */}
        {tour.is_exclusive && (
          <div className="absolute bottom-3 left-3 px-2 py-1 bg-white dark:bg-black rounded-lg border border-zinc-100 dark:border-white/10 shadow-sm">
            <p className="text-[8px] font-black text-zinc-900 dark:text-white uppercase tracking-widest">{t('badge_exclusive')}</p>
          </div>
        )}
        
        {/* Other Badge */}
        {!tour.is_exclusive && showBadge && (
          <div className="absolute bottom-3 left-3 px-2 py-1 bg-white dark:bg-black rounded-lg border border-zinc-100 dark:border-white/10 shadow-sm">
            <p className="text-[8px] font-black text-zinc-900 dark:text-white uppercase tracking-widest">
              {showBadge === 'TRUST CHOICE' ? t('badge_trust_choice') : showBadge === 'POPULARITY' ? t('badge_popularity') : showBadge}
            </p>
          </div>
        )}

        <button 
          onClick={(e) => { e.stopPropagation(); onToggleFavorite(tour.id, 'tour'); }}
          className="absolute top-3 right-3 size-8 rounded-full bg-white dark:bg-black flex items-center justify-center text-zinc-900 dark:text-white active:scale-90 transition-all shadow-md border border-zinc-100 dark:border-white/10"
        >
          <span className={`material-symbols-outlined text-lg ${isFav ? 'fill-1 text-red-500' : ''}`}>favorite</span>
        </button>
      </motion.div>
      <div className="px-1">
        <h3 className="text-sm font-black text-zinc-900 dark:text-white leading-tight mb-0.5 line-clamp-1">{globalGetTourTitle(tour)}</h3>
        <p className="text-[10px] text-zinc-400 font-medium mb-0.5 flex items-center gap-0.5">
          <span className="material-symbols-outlined text-[11px] shrink-0">location_on</span>
          <span className="truncate">{tour.city || tour.region || tour.location}</span>
        </p>
        <p className="text-[10px] text-zinc-500 mb-1">{t('tour_hosted_by', { name: tour.profiles?.full_name || tour.hostName || tour.guideName || t('tour_expert_guide') })}</p>
        <div className="flex items-center gap-1 mb-1">
          {(() => {
            const isDriver = tour.guideRole === 'Driver' || (tour.listingCategory || '').toLowerCase() === 'transport' || (tour.category || '').toLowerCase() === 'transport';
            if ((tour.reviews || 0) > 0 || (tour.rating || 0) > 0 || isDriver) {
              return (
                <>
                  <Star size={11} fill="currentColor" className="text-zinc-900 dark:text-white" />
                  <span className="text-[10px] font-bold text-zinc-900 dark:text-white">{globalGetTourRating(tour)}</span>
                  <span className="text-[10px] text-zinc-400">({tour.reviews || 1})</span>
                </>
              );
            }
            return <span className="text-[10px] text-zinc-400">{t('tour_no_reviews')}</span>;
          })()}
        </div>
        <DynamicPriceDisplay priceGEL={tour.price} layout="small" prefix="From " suffix={globalGetPriceSuffix(tour)} />
      </div>
    </div>
  );
};

const TourSection = ({ title, subtitle, items, favorites, onTourClick, onToggleFavorite, onSeeAll, showBadge, getCategoryBadge, isLoading }: any) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { t } = useLanguage();
  return (
    <section>
      <div className="flex flex-col gap-1 mb-6">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-xl font-black text-zinc-900 dark:text-white tracking-tight leading-tight">{title}</h2>
          <button onClick={onSeeAll} className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1 group shrink-0">
            {t('explore_view_all')}
            <span className="material-symbols-outlined text-[14px] group-hover:translate-x-1 transition-transform">arrow_forward</span>
          </button>
        </div>
        {subtitle && (
          <p className="text-xs font-medium text-zinc-500 max-w-[85%] leading-normal">
            {subtitle}
          </p>
        )}
      </div>
      <div ref={containerRef} className="flex overflow-x-auto no-scrollbar gap-4 -mx-6 pb-4">
        <div className="flex-none w-6" />
        {isLoading ? (
          <>
            {[1, 2, 3].map((i) => (
              <div key={`skeleton-ts-${i}`} className="flex-none w-[200px] h-full group relative">
                <div className="aspect-square rounded-[2rem] bg-zinc-200 dark:bg-zinc-800/80 animate-pulse mb-3 w-full"></div>
                <div className="px-1 flex flex-col gap-1.5">
                  <div className="h-4 bg-zinc-200 dark:bg-zinc-800/80 rounded w-3/4 animate-pulse"></div>
                  <div className="h-2.5 bg-zinc-200 dark:bg-zinc-800/80 rounded w-1/2 animate-pulse mt-0.5"></div>
                  <div className="h-2.5 bg-zinc-200 dark:bg-zinc-800/80 rounded w-2/3 animate-pulse"></div>
                  <div className="h-4 bg-zinc-200 dark:bg-zinc-800/80 rounded w-1/3 animate-pulse mt-1"></div>
                </div>
              </div>
            ))}
          </>
        ) : (
          items.map((tour: Tour) => (
            <ParallaxTourCard 
              key={tour.id} 
              tour={tour} 
              containerRef={containerRef} 
              favorites={favorites} 
              onTourClick={onTourClick} 
              onToggleFavorite={onToggleFavorite} 
              getCategoryBadge={getCategoryBadge} 
              showBadge={showBadge} 
            />
          ))
        )}
        <div className="flex-none w-6" />
      </div>
    </section>
  );
};
const ParallaxPartnerCard = ({ partner, containerRef, onSpotClick }: any) => {
  const { t } = useLanguage();
  const cardRef = useRef<HTMLDivElement>(null);
  const { scrollXProgress } = useScroll({
    target: cardRef,
    container: containerRef,
    axis: "x",
    offset: ["start end", "end start"]
  });
  
  // Parallax effect: image moves slightly as card scrolls
  const x = useTransform(scrollXProgress, [0, 1], ["-5%", "5%"]);

  const getPartnerBadge = () => {
    const type = (partner.businessType || partner.type || partner.category || '').toLowerCase();
    if (type.includes('accommodation') || type.includes('stay') || type.includes('hotel')) return t('badge_stay');
    if (type.includes('winery') || type.includes('wine')) return t('badge_winery');
    if (type.includes('dining') || type.includes('restaurant') || type.includes('food')) return t('badge_dining');
    
    // Look up if we have a direct key for it
    const directKey = `badge_${type}` as any;
    const directVal = t(directKey);
    if (directVal !== directKey) return directVal.toUpperCase();
    
    const partnerVal = t('badge_partner');
    return (partnerVal !== 'badge_partner' ? partnerVal : (partner.businessType || partner.type || partner.category || 'PARTNER')).toUpperCase();
  };
  
  return (
    <div 
      ref={cardRef}
      onClick={() => onSpotClick(partner.id, partner)}
      className="w-[200px] flex-none group cursor-pointer"
    >
      <div className="aspect-square rounded-[2rem] overflow-hidden bg-zinc-200 dark:bg-zinc-800 mb-2.5 relative border border-zinc-200 dark:border-white/5 group-hover:border-zinc-300 dark:group-hover:border-white/10 transition-colors duration-300">
        <LazyImage 
          src={partner.image || FALLBACK_IMAGE} 
          alt={partner.name} 
          className="w-full h-full object-cover"
        />
        <div className="absolute top-3 left-3 px-2 py-1 bg-white dark:bg-black rounded-lg border border-zinc-100 dark:border-white/10 shadow-sm">
          <p className="text-[8px] font-black text-zinc-900 dark:text-white uppercase tracking-widest">{getPartnerBadge()}</p>
        </div>
      </div>
      <div className="px-1">
        <h3 className="text-sm font-black text-zinc-900 dark:text-white leading-tight mb-0.5 line-clamp-1">{partner.name}</h3>
        <p className="text-[10px] text-zinc-400 font-medium mb-0.5 flex items-center gap-0.5">
          <span className="material-symbols-outlined text-[11px] shrink-0">location_on</span>
          <span className="truncate">{partner.city || partner.region || partner.location}</span>
        </p>
        <div className="flex items-center gap-1 mb-1">
          {(partner.rating || 0) > 0 ? (
            <>
              <Star size={11} fill="currentColor" className="text-zinc-900 dark:text-white" />
              <span className="text-[10px] font-bold text-zinc-900 dark:text-white">{(Number(partner.rating) || 0).toFixed(1)}</span>
            </>
          ) : (
            <span className="text-[10px] text-zinc-400">{t('tour_no_reviews')}</span>
          )}
        </div>
      </div>
    </div>
  );
};

const ExpandableSearchCard = ({ label, value, isExpanded, onToggle, children }: any) => (
    <div 
        className={`bg-transparent border border-white/10 rounded-2xl overflow-hidden transition-all duration-300 ${isExpanded ? 'ring-1 ring-white/10 shadow-2xl' : ''}`}
    >
        <button 
            onClick={onToggle}
            className="w-full flex items-center justify-between text-left px-6 py-5"
        >
            <span className="text-[10px] font-black text-zinc-500 tracking-[0.2em]">{label}</span>
            <div className="flex items-center gap-4">
                <AnimatePresence>
                    {!isExpanded && (
                        <motion.span 
                            initial={{ opacity: 0, width: 0 }}
                            animate={{ opacity: 1, width: 'auto' }}
                            exit={{ opacity: 0, width: 0 }}
                            transition={{ duration: 0.2 }}
                            className="text-[12px] font-bold text-white whitespace-nowrap overflow-hidden"
                        >
                            {value}
                        </motion.span>
                    )}
                </AnimatePresence>
                <div 
                    className={`size-7 shrink-0 rounded-full flex items-center justify-center transition-transform duration-300 ${isExpanded ? 'bg-primary/20 rotate-180' : 'bg-white/5 rotate-0'}`}
                >
                    <span className={`material-symbols-outlined text-base transition-colors duration-300 ${isExpanded ? 'text-primary' : 'text-zinc-500'}`}>expand_more</span>
                </div>
            </div>
        </button>

        <AnimatePresence initial={false}>
            {isExpanded && (
                <motion.div 
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3, ease: 'easeInOut' }}
                    className="overflow-hidden"
                >
                    <div className="px-6 pb-6 pt-1">
                        {children}
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    </div>
);

export default React.memo(ExplorerHome);
