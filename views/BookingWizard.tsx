import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from '../supabase';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isWithinInterval, addMonths, startOfWeek, endOfWeek, isToday, isBefore, addHours, startOfDay, differenceInDays } from 'date-fns';
import { useLanguage } from '../contexts/LanguageContext';
import toast, { Toaster } from 'react-hot-toast';
import { globalGetTourTitle, globalGetTourRating, globalGetPriceSuffix, globalIsFlatRate } from './ExplorerHome';
import { LegalDocumentModal, LegalDocumentType } from '../components/LegalDocumentsModal';

interface BookingWizardProps {
  tour: any;
  userProfile: any;
  onBack: () => void;
  onConfirm: (bookingData: any) => Promise<void>;
  bookings: any[];
}

const BookingWizard: React.FC<BookingWizardProps> = ({ tour, userProfile, onBack, onConfirm, bookings }) => {
  const { t, language } = useLanguage();
  const [legalDocModal, setLegalDocModal] = useState<LegalDocumentType | null>(null);
  const translateDuration = (dur: string) => {
    if (!dur) return "";
    const cleanDur = dur.replace(/\.0+(\s|$)/g, '$1');
    const match = cleanDur.match(/^(\d+(?:\.\d+)?)/);
    if (match) {
      const num = parseFloat(match[1]);
      if (language === 'ka') {
        return `${num} საათი`;
      } else if (language === 'ru') {
        return `${num} ч.`;
      } else {
        return `${num} ${num === 1 ? 'hour' : 'hours'}`;
      }
    }
    return cleanDur;
  };
  const locale = language === 'ka' ? 'ka-GE' : language === 'ru' ? 'ru-RU' : 'en-US';
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [startDate, setStartDate] = useState<Date | null>(null);
  
  const isStay = 
    tour.category === 'Stays' || 
    tour.category === 'Stay' || 
    tour.category === 'stays' || 
    tour.category === 'stay' || 
    tour.category === 'Hotel' || 
    tour.category === 'hotel' || 
    tour.type === 'stay' || 
    tour.type === 'stays' || 
    tour.type === 'Stay' || 
    tour.type === 'Stays' || 
    tour.propertyType === 'Hotel' || 
    tour.propertyType === 'hotel' || 
    tour.property_type === 'Hotel' || 
    tour.property_type === 'hotel' || 
    tour.category === 'Boutique Stay' || 
    tour.category === 'boutique stay' || 
    tour.businessType === 'Accommodation' || 
    tour.businessType === 'accommodation' || 
    tour.business_type === 'Accommodation' || 
    tour.business_type === 'accommodation' ||
    tour.propertyType === 'Accommodation' ||
    tour.propertyType === 'accommodation' ||
    tour.property_type === 'Accommodation' ||
    tour.property_type === 'accommodation' ||
    !!tour.pricePerNight ||
    !!tour.price_per_night;
  const isSpot = !!tour.isSpot;
  const usesBlockedDates = isStay || isSpot;
  const isExperience = !isStay;
  const isBoutiqueStay = 
    tour.category === 'Boutique Stay' || 
    tour.category === 'boutique stay';

  const [endDate, setEndDate] = useState<Date | null>(null);
  const [adults, setAdults] = useState<number>(2);
  const [children, setChildren] = useState<number>(0);
  const [infants, setInfants] = useState<number>(0);
  const guestCount = adults + children;
  const [isDateSheetOpen, setIsDateSheetOpen] = useState(false);
  const [isGuestSheetOpen, setIsGuestSheetOpen] = useState(false);
  const [isPriceSheetOpen, setIsPriceSheetOpen] = useState(false);
  const [isCancellationSheetOpen, setIsCancellationSheetOpen] = useState(false);
  const [priceSheetView, setPriceSheetView] = useState<'summary' | 'breakdown'>('summary');

  const parseDuration = (d: string) => {
    if (!d) return 2;
    const dLower = d.toLowerCase();
    
    // Handle presets from CreateTourWizard
    if (dLower.includes('half day')) return 5; // mean of 4-6
    if (dLower.includes('full day')) return 10; // mean of 8-12
    if (dLower.includes('multi-day')) return 24; // assume at least 1 full day for filtering
    
    // Extract number and unit
    const numMatch = d.match(/(\d+(\.\d+)?)/);
    if (!numMatch) return 2;
    
    const value = parseFloat(numMatch[1]);
    if (dLower.includes('day') || dLower.includes('დღე')) return value * 24;
    if (dLower.includes('min') || dLower.includes('წუთ')) return value / 60;
    
    return value; // Default to hours
  };

  const timeSlots = useMemo(() => {
    if (!isExperience) return [];

    const startStr = tour.availability_start || '09:00';
    const endStr = tour.availability_end || '18:00';
    const duration = parseDuration(tour.duration);
    
    const [availStartH, availStartM] = startStr.split(':').map(Number);
    const [availEndH, availEndM] = endStr.split(':').map(Number);
    
    const slots = [];
    let availStartTotal = availStartH * 60 + availStartM;
    let availEndTotal = availEndH * 60 + availEndM;
    const durationMins = duration * 60;

    if (availEndTotal < availStartTotal) {
      availEndTotal += 24 * 60;
    }

    // For multi-day, we typically have a fixed morning start
    if (duration >= 24) {
      return [{ time: startStr, endTime: 'Multi-day', isBusy: false }];
    }

    // Generate slots every 60 minutes
    for (let t = availStartTotal; t + durationMins <= availEndTotal; t += 60) {
      const h = Math.floor(t / 60) % 24;
      const m = t % 60;
      const endT = t + durationMins;
      const endH = Math.floor(endT / 60) % 24;
      const endM = Math.round(endT % 60);
      
      slots.push({
        time: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
        endTime: `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`,
        isBusy: false
      });
    }

    return slots;
  }, [isExperience, tour.availability_start, tour.availability_end, tour.duration]);

  const [selectedTime, setSelectedTime] = useState(tour.availability_start || '10:00');

  // Dynamic Cancellation Policy Calculation
  const rawPolicy = tour?.cancellation_policy || tour?.cancellationPolicy || 'Flexible';
  const policyStr = String(rawPolicy || 'Flexible').toLowerCase();

  let policyHours = 24;
  let policyKey = 'cancellation_flexible';
  
  if (policyStr.includes('strict') || policyStr === 'strict') {
    policyHours = 168; // 7 days is 168 hours
    policyKey = 'cancellation_strict';
  } else if (policyStr.includes('moderate') || policyStr === 'moderate') {
    policyHours = 48;
    policyKey = 'cancellation_moderate';
  }

  const policyHoursText = policyHours === 168 
    ? `7 ${t('unit_days').toLowerCase()}` 
    : `${policyHours} ${t('unit_hours').toLowerCase()}`;

  const calculateDeadline = (): Date | null => {
    if (!startDate) return null;
    const baseDate = new Date(startDate.getTime());
    let hours = 10;
    let minutes = 0;
    
    const timeStr = selectedTime || tour.availability_start || '10:00';
    if (timeStr) {
      const timeClean = timeStr.trim();
      const is12Hour = timeClean.toLowerCase().includes('am') || timeClean.toLowerCase().includes('pm');
      if (is12Hour) {
        const match = timeClean.match(/^(\d+):(\d+)\s*(am|pm)$/i);
        if (match) {
          hours = parseInt(match[1], 10);
          minutes = parseInt(match[2], 10);
          const ampm = match[3].toLowerCase();
          if (ampm === 'pm' && hours < 12) {
            hours += 12;
          } else if (ampm === 'am' && hours === 12) {
            hours = 0;
          }
        }
      } else {
        const parts = timeClean.split(':');
        if (parts.length >= 2) {
          hours = parseInt(parts[0], 10) || 0;
          minutes = parseInt(parts[1], 10) || 0;
        }
      }
    }
    
    baseDate.setHours(hours, minutes, 0, 0);
    return new Date(baseDate.getTime() - policyHours * 3600000);
  };

  const deadlineDate = calculateDeadline();
  const isDeadlinePast = !!startDate && !!deadlineDate && isBefore(deadlineDate, new Date());

  // Availability cache for this specific tour
  const [availableDates, setAvailableDates] = useState<string[]>([]);
  const [isAvailabilityLoaded, setIsAvailabilityLoaded] = useState(false);

  // Calculate unavailable dates based on existing bookings for this guide
  const guideBusyDates = useMemo(() => {
    if (!isExperience) return [];
    const targetGuideId = tour.guideId || tour.guide_id;
    
    // Any day that has an active booking for this guide is considered busy
    return bookings
      .filter(b => 
        (b.guideId === targetGuideId || b.guide_id === targetGuideId) && 
        b.status !== 'CANCELLED' &&
        b.status !== 'DECLINED'
      )
      .map(b => b.date);
  }, [tour.guideId, tour.guide_id, bookings, isExperience]);

  const spotBusyDates = useMemo(() => {
    if (!usesBlockedDates) return [];
    const targetSpotId = tour.id;
    const busyDays: string[] = [];
    bookings
      .filter(b => 
        (b.businessSpotId === targetSpotId || b.business_spot_id === targetSpotId) && 
        b.status !== 'CANCELLED' &&
        b.status !== 'DECLINED'
      )
      .forEach(b => {
         if (b.date) {
            busyDays.push(b.date);
            // If the booking spans multiple days, we should block all of them
            if (b.end_date) {
               const start = new Date(b.date);
               const end = new Date(b.end_date);
               const days = eachDayOfInterval({ start, end });
               days.forEach(d => {
                  busyDays.push(format(d, 'yyyy-MM-dd'));
               });
            }
         }
      });
    
    return [...new Set(busyDays)];
  }, [tour.id, bookings, usesBlockedDates]);

  useEffect(() => {
    if (isDateSheetOpen) {
      const fetchAvailability = async () => {
        try {
          // Fetch only 'available' dates from 'availability' table
          const { data, error } = await supabase
            .from('availability')
            .select('date')
            .eq('listing_id', tour.id)
            .eq('status', 'available');
          
          if (error) throw error;
          
          const dbAvailable = data ? data.map(d => d.date) : [];
          const spotAvailable = tour.blocked_dates || [];
          
          let manualDates: string[] = [];
          if (tour.availability_data?.manual_available_dates) {
              manualDates = tour.availability_data.manual_available_dates;
          }
          
          setAvailableDates([...new Set([...dbAvailable, ...spotAvailable, ...manualDates])]);
          setIsAvailabilityLoaded(true);
        } catch (err) {
          console.error("Error fetching availability:", err);
          setIsAvailabilityLoaded(true);
        }
      };
      
      fetchAvailability();
    }
  }, [isDateSheetOpen, tour.id]);

  // Sync selectedTime if tour changes
  useEffect(() => {
    if (isExperience) {
      setSelectedTime(tour.availability_start || '10:00');
    }
  }, [tour.availability_start, isExperience]);

  const handleDateClick = (date: Date) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    
    // Validate availability
    const isBooked = usesBlockedDates ? spotBusyDates.includes(dateStr) : guideBusyDates.includes(dateStr);
    
    let isAvailable = false;
    if (isAvailabilityLoaded) {
        if (isBooked) {
             isAvailable = false;
        } else if (tour.availability_data?.available_daily === true) {
             isAvailable = true;
        } else {
             isAvailable = availableDates.includes(dateStr);
        }
    }
    
    if (!isAvailable) {
      if (isAvailabilityLoaded) {
        toast.error(language === 'ka' ? 'ეს თარიღი მიუწვდომელია' : 'This date is unavailable', {
          style: { background: '#000', color: '#fff', fontSize: '13px', fontWeight: 'bold' }
        });
      }
      return;
    }

    if (!isStay) {
      setStartDate(date);
      setEndDate(null);
      return;
    }

    if (!startDate || (startDate && endDate)) {
      setStartDate(date);
      setEndDate(null);
    } else if (isBefore(date, startDate)) {
      setStartDate(date);
      setEndDate(null);
    } else {
      // Check if there's any invalid date in the selected range
      const intervalDays = eachDayOfInterval({ start: startDate, end: date });
      const hasInvalidDate = intervalDays.some(d => {
         const dStr = format(d, 'yyyy-MM-dd');
         const isBBooked = usesBlockedDates ? spotBusyDates.includes(dStr) : guideBusyDates.includes(dStr);
         
         let isBAvailable = false;
         if (!isAvailabilityLoaded) {
             isBAvailable = false;
         } else if (isBBooked) {
             isBAvailable = false;
         } else if (tour.availability_data?.available_daily === true) {
             isBAvailable = true;
         } else {
             isBAvailable = availableDates.includes(dStr);
         }
         
         return !isBAvailable || isBBooked;
      });
      
      if (hasInvalidDate) {
         toast.error(language === 'ka' ? 'მონიშნული პერიოდი შეიცავს მიუწვდომელ დღეებს' : 'This range includes unavailable dates', {
           style: { background: '#000', color: '#fff', fontSize: '13px', fontWeight: 'bold' }
         });
         // If interval is blocked, restart selection from this date
         setStartDate(date);
         setEndDate(null);
      } else {
         setEndDate(date);
      }
    }
  };

  // Local state for Step 2
  const [message, setMessage] = useState('');
  const [dietaryRequirements, setDietaryRequirements] = useState<string[]>([]);
  const [ageConfirmed, setAgeConfirmed] = useState(false);

  // Dynamic Content Logic
  const category = (tour.category || tour.listingCategory || tour.type || '').toLowerCase();
  const guideRole = (tour.guideRole || tour.guide_role || '').toLowerCase();
  const tourTitle = (tour.title || '').toLowerCase();
  const tourTypes = Array.isArray(tour.types) ? tour.types.map((t: string) => String(t).toLowerCase()) : [];

  const isSommelierTour = 
    guideRole.includes('sommelier') ||
    category.includes('sommelier') || 
    category.includes('wine') || 
    tourTitle.includes('wine') ||
    tourTitle.includes('sommelier') ||
    tourTitle.includes('ღვინ') ||
    tourTitle.includes('სომელიე') ||
    tourTypes.some((t: string) => t.includes('wine') || t.includes('sommelier') || t.includes('cellar') || t.includes('vineyard') || t.includes('ღვინ')) ||
    Boolean(tour.is_sommelier_pick);

  const isGastroOrSommelier = category.includes('gastro') || 
                              category.includes('culinary') || 
                              category.includes('supra') || 
                              category.includes('baking') || 
                              isSommelierTour;

  const mentionKeywords = ['food', 'dish', 'menu', 'pairing', 'wine', 'tasting', 'dinner', 'lunch', 'breakfast', 'supra', 'khachapuri', 'khinkali', 'gastronomy', 'meal'];
  const hasFoodMention = isGastroOrSommelier || mentionKeywords.some(k => (tour.description || '').toLowerCase().includes(k));
  
  // 18+ age restriction and confirmation ONLY applies to wine tasting / sommelier experiences, not city tours
  const needsAgeConfirmation = isSommelierTour;
  
  const dietaryOptions = [
    'No allergies',
    'Nut allergy',
    'Lactose intolerance',
    'Vegan',
    'Vegetarian',
    'Gluten-free'
  ];

  const specialNeedsOptions = [
    'Child Seat needed',
    'Wheelchair accessible',
    'Extra luggage space',
    'None'
  ];

  const currentOptions = isGastroOrSommelier ? dietaryOptions : specialNeedsOptions;
  const step2Title = isGastroOrSommelier ? t('dietary_requirements') : t('special_needs');

  const maxCap = tour.maxParticipants || tour.max_participants || tour.capacity_pax || tour.max_pax || 10;
  const nights = startDate && endDate ? Math.abs(differenceInDays(endDate, startDate)) : 0;
  const priceUnit = tour.pricePerNight || tour.price || 150;
  
  const isFlatRate = globalIsFlatRate(tour);
  const basePrice = isStay 
    ? (priceUnit * nights) 
    : isFlatRate 
      ? priceUnit 
      : (priceUnit * guestCount);
  
  const serviceFee = Math.max(5, Math.round(basePrice * 0.10)); // 10% service fee, minimum 5 GEL
  const totalPrice = basePrice + serviceFee;
  const approxUSD = Math.round(totalPrice / 2.7);
  const approxEUR = Math.round(totalPrice / 2.9);

  const toggleDietary = (opt: string) => {
    if (opt === 'No allergies' || opt === 'None') {
      setDietaryRequirements([opt]);
    } else {
      setDietaryRequirements(prev => {
        const filtered = prev.filter(i => i !== 'No allergies' && i !== 'None');
        return filtered.includes(opt) ? filtered.filter(i => i !== opt) : [...filtered, opt];
      });
    }
  };

  const handleFinalSubmit = async () => {
    if ((needsAgeConfirmation && !ageConfirmed) || !startDate) return;
    setIsSubmitting(true);
    await onConfirm({
      tour_id: tour.id,
      date: format(startDate, 'yyyy-MM-dd'),
      end_date: endDate ? format(endDate, 'yyyy-MM-dd') : null,
      time: isExperience ? selectedTime : '14:00',
      guests: guestCount,
      message,
      dietary: dietaryRequirements,
      total_price: totalPrice
    });
    setIsSubmitting(false);
  };

  return (
    <div className="fixed inset-0 bg-white dark:bg-zinc-950 z-[60] flex flex-col overflow-hidden font-sans">
      {/* Header */}
      <header className="px-5 pt-10 h-24 flex items-center justify-between shrink-0">
        <div className="w-10">
          {step > 1 && (
            <button 
              onClick={() => setStep(prev => prev - 1)} 
              className="p-2 -ml-2 rounded-full hover:bg-zinc-100 dark:hover:bg-white/5 transition-colors"
            >
              <span className="material-symbols-outlined text-zinc-900 dark:text-white">arrow_back</span>
            </button>
          )}
        </div>
        
        <button onClick={onBack} className="p-2 -mr-2 rounded-full hover:bg-zinc-100 dark:hover:bg-white/5 transition-colors">
            <span className="material-symbols-outlined text-zinc-900 dark:text-white">close</span>
        </button>
      </header>

      {/* Content */}
      <main className="flex-1 overflow-y-auto px-6 pt-2 pb-32">
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div 
              key="step1"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="max-w-lg mx-auto"
            >
              <h1 className="text-xl font-black text-zinc-900 dark:text-white mb-6 tracking-tight">{t('reservation_preview')}</h1>

              {/* Main Card */}
              <div className="rounded-[2rem] border border-zinc-200 dark:border-white/10 p-5 shadow-sm space-y-3">
                
                {/* Product Info Row */}
                <div className="flex gap-4 pb-4 border-b border-zinc-100 dark:border-white/5">
                  <div className="w-20 h-20 rounded-2xl overflow-hidden shrink-0">
                    <img src={tour.image} alt={tour.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  </div>
                  <div className="flex flex-col justify-center">
                    <h2 className="text-sm font-black text-zinc-900 dark:text-white leading-tight mb-1 line-clamp-1">{tour.title}</h2>
                    <div className="flex items-center gap-1.5 pt-0.5">
                       <span className="material-symbols-outlined text-[10px] text-zinc-900 dark:text-white fill-1">star</span>
                       <span className="text-[10px] font-bold text-zinc-900 dark:text-white">{tour.rating && Number(tour.rating) !== 0 ? Number(tour.rating).toFixed(1) : t('rating_new')}</span>
                       {tour.reviewCount > 0 && (
                         <span className="text-[10px] text-zinc-400">({Math.floor(Number(tour.reviewCount))})</span>
                       )}
                    </div>
                  </div>
                </div>

                {/* Selection Rows */}
                <div className="space-y-1">
                  <div 
                    onClick={() => setIsDateSheetOpen(true)}
                    className="flex items-center justify-between py-3 cursor-pointer group active:opacity-70 transition-opacity"
                  >
                    <div className="flex flex-col">
                      <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest mb-0.5">
                        {isStay ? t('unit_days') : t('bookings_date_time')}
                      </span>
                      <span className="text-[13px] text-zinc-900 dark:text-white font-bold">
                        {startDate ? (
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[14px] text-zinc-900 dark:text-white">
                              {endDate
                                ? `${format(startDate, 'MMM d')} – ${format(endDate, 'd, yyyy')}`
                                : format(startDate, 'MMMM d, yyyy')}
                            </span>
                              <div className="flex items-center gap-2">
                            <span className="text-[11px] font-black text-zinc-400 uppercase tracking-widest">
                                {isStay 
                                  ? `Stay Duration • ${nights} ${nights === 1 ? 'Night' : 'Nights'}` 
                                  : `${selectedTime} • ${translateDuration(tour.duration) || `2 ${t('unit_hours').toLowerCase()}`}`}
                              </span>
                              </div>
                            {!isStay && tour.availability_start && tour.availability_end && (
                              <span className="text-[10px] text-zinc-400 font-medium">
                                {t('hosts_hours')}: {tour.availability_start} – {tour.availability_end}
                              </span>
                            )}
                          </div>
                        ) : (
                          t('select_dates')
                        )}
                      </span>
                    </div>
                    <button 
                      className="px-4 py-2 text-[10px] font-black uppercase tracking-widest bg-zinc-100 dark:bg-white/5 rounded-xl active-scale-95 transition-all text-zinc-900 dark:text-zinc-200"
                    >
                      {t('change')}
                    </button>
                  </div>

                  <div 
                    onClick={() => setIsGuestSheetOpen(true)}
                    className="flex items-center justify-between py-3 border-t border-zinc-100 dark:border-white/5 cursor-pointer group active:opacity-70 transition-opacity"
                  >
                    <div className="flex flex-col">
                      <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest mb-0.5">{t('explore_guests_label')}</span>
                      <span className="text-[13px] text-zinc-900 dark:text-white font-bold">
                        {guestCount} {guestCount === 1 ? t('person') : t('people')}
                        {infants > 0 && `, ${infants} Infants`}
                      </span>
                    </div>
                    <button 
                      className="px-4 py-2 text-[10px] font-black uppercase tracking-widest bg-zinc-100 dark:bg-white/5 rounded-xl active-scale-95 transition-all text-zinc-900 dark:text-zinc-200"
                    >
                      {t('change')}
                    </button>
                  </div>

                  <div className="flex items-center justify-between py-3 border-t border-zinc-100 dark:border-white/5">
                    <div className="flex flex-col">
                      <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest mb-0.5">{t('total_price')}</span>
                      <span className="text-[13px] text-zinc-900 dark:text-white font-bold">₾{totalPrice}.00</span>
                    </div>
                    <button 
                      onClick={() => setIsPriceSheetOpen(true)}
                      className="px-4 py-2 text-[10px] font-black uppercase tracking-widest bg-zinc-100 dark:bg-white/5 rounded-xl active-scale-95 transition-all text-zinc-900 dark:text-zinc-200"
                    >
                      {t('details')}
                    </button>
                  </div>
                </div>

                {/* Policy */}
                <div className="pt-2 border-t border-zinc-100 dark:border-white/5">
                  {!startDate ? (
                    <>
                      <h3 className="text-sm font-bold text-zinc-900 dark:text-white mb-0.5">
                        {t(policyKey)}
                      </h3>
                      <p className="text-zinc-600 dark:text-zinc-400 text-xs font-semibold">
                        {t('free_cancellation_pre')} {policyHoursText} {t('free_cancellation_post')}.
                      </p>
                    </>
                  ) : isDeadlinePast ? (
                    <>
                      <h3 className="text-sm font-black text-red-600 dark:text-red-500 mb-0.5 flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-sm font-black">warning</span>
                        {t('non_refundable_booking')}
                      </h3>
                      <p className="text-zinc-600 dark:text-zinc-400 text-xs font-bold">
                        {t('cancellation_window_passed', { hours: policyHoursText })}.
                      </p>
                    </>
                  ) : (
                    <>
                      <h3 className="text-sm font-bold text-zinc-900 dark:text-white mb-0.5">
                        {t('free_cancellation_pre')}
                      </h3>
                      <p className="text-zinc-600 dark:text-zinc-400 text-xs">
                        {t('cancel_before_deadline', { date: deadlineDate ? format(deadlineDate, 'MMM d, h:mm a') : t('departure') })}.
                      </p>
                    </>
                  )}
                  <button 
                    onClick={() => setIsCancellationSheetOpen(true)}
                    className="text-xs font-bold underline underline-offset-4 mt-1 block active:opacity-60 transition-opacity"
                  >
                    {t('full_policy')}
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div 
              key="step2"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="max-w-lg mx-auto space-y-10"
            >
              <section>
                <h3 className="text-2xl font-black text-zinc-900 dark:text-white mb-2 tracking-tight">{t('customize_trip')}</h3>
                <p className="text-zinc-500 text-sm mb-8">{t('customize_trip_desc')}</p>
                
                <div className="space-y-4">
                  <label className="block">
                    <span className="text-sm font-semibold mb-3 block text-zinc-900 dark:text-zinc-200 uppercase tracking-wider">{t('message_to_host')}</span>
                    <textarea 
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder={isGastroOrSommelier ? t('message_placeholder_gastro') : t('message_placeholder_driver')}
                      className="w-full h-40 p-4 rounded-xl border border-zinc-200 dark:border-white/10 dark:bg-zinc-900/50 focus:ring-2 focus:ring-zinc-900 dark:focus:ring-white outline-none transition-all resize-none text-base"
                    />
                  </label>
                </div>
              </section>

              {hasFoodMention && (
                <section>
                  <h4 className="text-sm font-semibold mb-5 text-zinc-900 dark:text-zinc-200 uppercase tracking-wider">{step2Title}</h4>
                  <div className="flex flex-wrap gap-2.5">
                    {currentOptions.map(opt => (
                      <button
                        key={opt}
                        onClick={() => toggleDietary(opt)}
                        className={`px-5 py-2.5 rounded-full border text-[15px] transition-all duration-200 ${
                          dietaryRequirements.includes(opt)
                            ? 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-white text-zinc-900 dark:text-white font-bold shadow-sm'
                            : 'border-zinc-100 dark:border-white/10 text-zinc-500 dark:text-zinc-400 hover:border-zinc-300 dark:hover:border-white bg-transparent'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {needsAgeConfirmation && (
                <section className="p-6 rounded-3xl bg-zinc-50 dark:bg-white/5 border border-zinc-100 dark:border-white/5">
                  <div className="flex items-start gap-4">
                    <div className="flex-1">
                      <h4 className="font-semibold text-zinc-900 dark:text-white mb-1.5 text-lg">{t('age_confirmation')}</h4>
                      <p className="text-sm text-zinc-500 leading-relaxed">
                        {t('age_confirmation_desc')}
                      </p>
                    </div>
                    <button 
                      onClick={() => setAgeConfirmed(!ageConfirmed)}
                      className={`w-[52px] h-[32px] rounded-full transition-all duration-300 relative shrink-0 ${ageConfirmed ? 'bg-primary' : 'bg-zinc-200 dark:bg-zinc-800'}`}
                    >
                      <div className={`absolute top-1 w-6 h-6 rounded-full transition-all shadow-md duration-300 ${ageConfirmed ? 'bg-white right-1' : 'bg-white left-1'}`} />
                    </button>
                  </div>
                </section>
              )}
            </motion.div>
          )}

          {step === 3 && (
            <motion.div 
              key="step3"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="max-w-lg mx-auto space-y-10"
            >
              <section>
                <h3 className="text-2xl font-black text-zinc-900 dark:text-white mb-2 tracking-tight">{t('payment_title')}</h3>
                <p className="text-zinc-500 text-sm mb-8">{t('payment_desc')}</p>
                
                <div className="p-8 rounded-3xl border border-zinc-200 dark:border-white/10 space-y-8 shadow-sm">
                  <div className="flex justify-between items-center">
                    <div className="flex flex-col">
                        <span className="text-lg font-semibold text-zinc-900 dark:text-white">{t('total_label')}</span>
                        <span className="text-sm text-zinc-500 font-medium">
                          {globalIsFlatRate(tour) ? (language === 'ka' ? '1 მგზავრობა' : '1 Trip') : `${t('bookings_guests_desc')} ${guestCount} ${guestCount === 1 ? t('person') : t('people')}`}
                        </span>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="font-bold text-3xl text-zinc-900 dark:text-white">₾{totalPrice}.00</span>
                      <span className="text-[11px] font-medium text-zinc-500 mt-0.5">Approx ~${approxUSD} / €{approxEUR}</span>
                    </div>
                  </div>

                  <div className="space-y-6 pt-8 border-t border-zinc-100 dark:border-white/5">
                    <div className="space-y-3">
                         <div className="flex items-center gap-3 p-4 rounded-xl border border-zinc-200 dark:border-white bg-white dark:bg-white/5 shadow-sm">
                            <span className="material-symbols-outlined text-zinc-900 dark:text-white">credit_card</span>
                            <div className="flex-1 flex items-center justify-between">
                                <span className="font-medium">{t('credit_debit_card')}</span>
                                <div className="flex gap-1.5 grayscale opacity-60">
                                    <span className="material-symbols-outlined text-lg">payments</span>
                                    <span className="material-symbols-outlined text-lg">wallet</span>
                                </div>
                            </div>
                         </div>
                         <div className="p-4 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50/30 dark:bg-white/5 flex items-center justify-center">
                            <span className="text-zinc-400 text-sm italic py-4">Card input placeholder UI</span>
                         </div>
                    </div>
                  </div>
                </div>
              </section>

              <div className="bg-zinc-50 dark:bg-white/5 p-6 rounded-3xl border border-zinc-100 dark:border-white/5">
                <div className="flex gap-4 text-zinc-600 dark:text-zinc-300 text-sm leading-relaxed">
                  <span className="material-symbols-outlined shrink-0 text-zinc-400">lock</span>
                  <p>{t('payment_secure_notice')}</p>
                </div>
              </div>

              <p className="text-[12px] text-zinc-500 text-center px-6 leading-relaxed">
                {language === 'ka' ? (
                  <>
                    დაჯავშნით თქვენ ეთანხმებით{' '}
                    <button
                      type="button"
                      onClick={() => setLegalDocModal('terms')}
                      className="underline font-medium text-zinc-700 dark:text-zinc-300 hover:text-primary transition-colors"
                    >
                      მომსახურების პირობებს
                    </button>
                    {' '}და{' '}
                    <button
                      type="button"
                      onClick={() => setLegalDocModal('refund')}
                      className="underline font-medium text-zinc-700 dark:text-zinc-300 hover:text-primary transition-colors"
                    >
                      თანხის დაბრუნების პოლიტიკას
                    </button>
                    .
                  </>
                ) : language === 'ru' ? (
                  <>
                    Нажимая кнопку ниже, вы соглашаетесь с{' '}
                    <button
                      type="button"
                      onClick={() => setLegalDocModal('terms')}
                      className="underline font-medium text-zinc-700 dark:text-zinc-300 hover:text-primary transition-colors"
                    >
                      Условиями использования
                    </button>
                    {' '}и{' '}
                    <button
                      type="button"
                      onClick={() => setLegalDocModal('refund')}
                      className="underline font-medium text-zinc-700 dark:text-zinc-300 hover:text-primary transition-colors"
                    >
                      Политикой возврата
                    </button>
                    .
                  </>
                ) : (
                  <>
                    By selecting the button below, you agree to the{' '}
                    <button
                      type="button"
                      onClick={() => setLegalDocModal('terms')}
                      className="underline font-medium text-zinc-700 dark:text-zinc-300 hover:text-primary transition-colors"
                    >
                      Terms &amp; Conditions
                    </button>
                    {' '}and{' '}
                    <button
                      type="button"
                      onClick={() => setLegalDocModal('refund')}
                      className="underline font-medium text-zinc-700 dark:text-zinc-300 hover:text-primary transition-colors"
                    >
                      Refund Policy
                    </button>
                    .
                  </>
                )}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer Actions */}
      <footer className="p-5 border-t border-zinc-200 dark:border-white/5 bg-white dark:bg-zinc-950 shrink-0 fixed bottom-0 left-0 right-0 z-10 lg:static">
        <div className="max-w-lg mx-auto">
          {/* Progress Markers (Skeleton style) */}
          <div className="flex gap-1.5 mb-6">
             <div className="h-1 flex-1 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                <div className="h-full bg-zinc-900 dark:bg-white" style={{ width: '100%' }} />
             </div>
             <div className="h-1 flex-1 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                <div className="h-full bg-zinc-900 dark:bg-white transition-all duration-500" style={{ width: step >= 2 ? '100%' : '0%' }} />
             </div>
             <div className="h-1 flex-1 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                <div className="h-full bg-zinc-900 dark:bg-white transition-all duration-500" style={{ width: step >= 3 ? '100%' : '0%' }} />
             </div>
          </div>

          <div className="flex flex-col items-center justify-center">
            <button 
              disabled={(step === 1 && (!startDate || (isStay && !endDate))) || (step === 2 && needsAgeConfirmation && !ageConfirmed) || isSubmitting}
              onClick={() => {
                if (step < 3) setStep(prev => prev + 1);
                else handleFinalSubmit();
              }}
              className={`w-full py-3 rounded-xl font-bold text-lg transition-all flex items-center justify-center gap-2 border-2 ${
                step === 2 && needsAgeConfirmation && !ageConfirmed 
                  ? 'bg-zinc-50 text-zinc-300 border-zinc-100 dark:bg-white/5 dark:border-white/5' 
                  : 'bg-white text-zinc-900 border-zinc-200 dark:border-white/20 hover:bg-zinc-50 active:scale-[0.98] shadow-sm'
              }`}
            >
              {isSubmitting ? (
                <span className="animate-spin material-symbols-outlined">sync</span>
              ) : (
                step === 3 ? (tour.instant_book ? t('confirm_and_pay') : t('send_request')) : t('continue')
              )}
            </button>

            {step === 3 && (
              <p className="mt-2.5 text-[11px] text-zinc-500 dark:text-zinc-400 text-center leading-relaxed">
                {language === 'ka' ? (
                  <>
                    დაჯავშნით თქვენ ეთანხმებით{' '}
                    <button
                      type="button"
                      onClick={() => setLegalDocModal('refund')}
                      className="underline font-semibold text-zinc-800 dark:text-zinc-200 hover:text-primary transition-colors"
                    >
                      თანხის დაბრუნების პირობებს (Refund Policy)
                    </button>
                  </>
                ) : language === 'ru' ? (
                  <>
                    Бронируя, вы соглашаетесь с{' '}
                    <button
                      type="button"
                      onClick={() => setLegalDocModal('refund')}
                      className="underline font-semibold text-zinc-800 dark:text-zinc-200 hover:text-primary transition-colors"
                    >
                      Политикой возврата (Refund Policy)
                    </button>
                  </>
                ) : (
                  <>
                    By booking, you agree to the{' '}
                    <button
                      type="button"
                      onClick={() => setLegalDocModal('refund')}
                      className="underline font-semibold text-zinc-800 dark:text-zinc-200 hover:text-primary transition-colors"
                    >
                      Refund Policy
                    </button>
                  </>
                )}
              </p>
            )}
          </div>
        </div>
      </footer>

      {/* Bottom Sheets (Overlays) */}
      <Toaster position="bottom-center" />
      <AnimatePresence>
        {isDateSheetOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[70] bg-white dark:bg-zinc-950 flex flex-col overflow-hidden font-sans pt-12"
          >
            <div className="px-6 py-4 flex items-center justify-between shrink-0">
               <h2 className="text-xl font-bold text-zinc-900 dark:text-white">{t('unit_days')}</h2>
                <button 
                  onClick={() => setIsDateSheetOpen(false)} 
                  className="size-10 flex items-center justify-center rounded-full hover:bg-zinc-100 dark:hover:bg-white/5 transition-colors"
                >
                  <span className="material-symbols-outlined text-zinc-900 dark:text-white">close</span>
                </button>
            </div>

              {/* Day Headers (Sticky) */}
              <div className="grid grid-cols-7 px-4 py-4 border-b border-zinc-100 dark:border-white/5 bg-white dark:bg-zinc-950 sticky top-0 z-10 transition-colors text-center">
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, index) => (
                  <div key={`${day}-${index}`} className="text-[11px] font-bold text-zinc-400 uppercase tracking-widest">{day}</div>
                ))}
              </div>

              {/* Scrollable Months */}
              <div className="flex-1 overflow-y-auto px-4 pb-32 pt-6 custom-scrollbar">
                 {(isExperience || isStay) && startDate && (
                    <div className="mb-10 px-2 animate-in fade-in slide-in-from-bottom-2 duration-500">
                      <div className="flex flex-col items-center gap-3 mb-10 py-6 justify-center text-center animate-in fade-in slide-in-from-top-3 duration-700">
                       <span className="text-[9px] font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-[0.4em]">
                          {isStay
                            ? (startDate && !endDate ? (language === 'ka' ? 'აირჩიეთ გაწერის თარიღი' : 'Select Check-out Date') : (language === 'ka' ? 'სასტუმროს განრიგი' : 'Stay Schedule'))
                            : (tour.category?.toLowerCase().includes('wine') || tour.title?.toLowerCase().includes('wine') || tour.title?.toLowerCase().includes('tasting')
                              ? t('scheduled_session')
                              : (language === 'ka' ? 'დაგეგმილი სესია' : 'Scheduled Session'))
                          }</span>
                       <div className="flex items-center gap-4 text-zinc-900 dark:text-white">
                         <span className={isStay ? "text-2xl md:text-3xl tracking-tight uppercase font-black" : "text-4xl md:text-5xl font-thin tracking-tighter"}>
                            {isStay
                              ? (startDate && !endDate ? (language === 'ka' ? 'გაწერა' : 'Check-out') : (language === 'ka' ? 'მიღება: 14:00' : 'Check-in: 14:00'))
                              : `${tour.availability_start || '09:00'} — ${tour.availability_end || '18:00'}`
                            }
                          </span>
                       </div>
                        <p className="text-[10px] text-zinc-400 dark:text-zinc-600 font-medium tracking-wider">
                          {isStay
                            ? (startDate && !endDate ? (language === 'ka' ? 'მონიშნეთ თარიღი კალენდარზე' : 'Mark the date on calendar') : (language === 'ka' ? 'აირჩიეთ მიღების და გაწერის თარიღი' : 'Select Check-in and Check-out Date'))
                            : t('select_available_date')
                          }
                        </p>
                     </div>
                     
                     <div className="flex flex-wrap gap-2 justify-center max-w-sm mx-auto">
                        {timeSlots.length === 0 && !isStay && (
                          <div className="text-center p-6 bg-red-50 dark:bg-red-500/5 rounded-2xl border border-red-100 dark:border-red-500/10">
                             <p className="text-xs text-red-500 font-bold uppercase tracking-widest mb-1">{t('duration_mismatch')}</p>
                             <p className="text-[11px] text-zinc-500 leading-relaxed">
                               {t('duration_mismatch_desc', { duration: tour.duration, start: tour.availability_start, end: tour.availability_end })}
                             </p>
                          </div>
                        )}
                     </div>
                   </div>
                 )}
                 {[0, 1, 2, 3, 4, 5, 6].map(monthOffset => {
                    const monthDate = addMonths(startOfMonth(new Date()), monthOffset);
                    const days = eachDayOfInterval({
                      start: startOfWeek(startOfMonth(monthDate)),
                      end: endOfWeek(endOfMonth(monthDate))
                    });

                    return (
                      <div key={monthOffset} className="mb-10">
                        <h3 className="text-sm font-bold text-zinc-900 dark:text-white px-2 mb-6 uppercase tracking-wider">
                          {format(monthDate, 'MMMM yyyy')}
                        </h3>
                  <div className="grid grid-cols-7">
                    {days.map((day, idx) => {
                      const dayMonthStart = startOfMonth(day);
                      const targetMonthStart = startOfMonth(monthDate);
                      const isCurrentMonth = isSameDay(dayMonthStart, targetMonthStart);
                      
                      const dateStr = format(day, 'yyyy-MM-dd');
                      const startTimeStr = tour.availability_start || '10:00';
                      let startHours = 10;
                      let startMinutes = 0;
                      if (startTimeStr) {
                        const parts = startTimeStr.trim().split(':');
                        if (parts.length >= 2) {
                          startHours = parseInt(parts[0], 10) || 0;
                          startMinutes = parseInt(parts[1], 10) || 0;
                        }
                      }
                      const candidateStart = new Date(day.getTime());
                      candidateStart.setHours(startHours, startMinutes, 0, 0);

                      const leadTimeLimit = new Date();
                      const isPast = isBefore(candidateStart, leadTimeLimit);
                      
                      const isBooked = usesBlockedDates ? spotBusyDates.includes(dateStr) : guideBusyDates.includes(dateStr);
                      
                      let isAvailable = false;
                      if (!isAvailabilityLoaded) {
                          isAvailable = false;
                      } else if (isBooked) {
                          isAvailable = false;
                      } else if (tour.availability_data?.available_daily === true) {
                          isAvailable = true;
                      } else {
                          isAvailable = availableDates.includes(dateStr);
                      }
                      
                      const isSelectedStart = startDate && isSameDay(day, startDate);
                      const isSelectedEnd = endDate && isSameDay(day, endDate);
                      const isInRange = isStay && startDate && endDate && isWithinInterval(day, { start: startDate, end: endDate });
                      
                      const isDisabled = !isCurrentMonth || isPast || !isAvailable;

                            return (
                              <div key={idx} className="aspect-square relative p-0.5">
                                {isStay && isInRange && isCurrentMonth && !isSelectedStart && !isSelectedEnd && (
                                  <div className="absolute inset-y-1 inset-x-0 bg-zinc-100 dark:bg-white/10" />
                                )}
                                {isStay && isInRange && isCurrentMonth && isSelectedStart && endDate && (
                                  <div className="absolute inset-y-1 right-0 left-1/2 bg-zinc-100 dark:bg-white/10 rounded-l-full" />
                                )}
                                {isStay && isInRange && isCurrentMonth && isSelectedEnd && startDate && (
                                  <div className="absolute inset-y-1 left-0 right-1/2 bg-zinc-100 dark:bg-white/10 rounded-r-full" />
                                )}

                                <button
                                  disabled={isDisabled}
                                  onClick={() => handleDateClick(day)}
                                  className={`
                                    w-full h-full rounded-full flex flex-col items-center justify-center text-[15px] font-semibold relative z-10 transition-all duration-200
                                    ${isDisabled ? 'text-zinc-200 dark:text-zinc-800' : 'text-zinc-900 dark:text-white font-black'}
                                    ${(isSelectedStart || isSelectedEnd) && isCurrentMonth ? '!bg-white !text-zinc-900 dark:!bg-zinc-900 dark:!text-white !font-black !rounded-full !scale-90 shadow-md border border-zinc-200 dark:border-white/20' : ''}
                                    ${isInRange && isCurrentMonth && !isSelectedStart && !isSelectedEnd ? '!text-zinc-900 dark:!text-white' : ''}
                                  `}
                                >
                                  {isCurrentMonth ? format(day, 'd') : ''}
                                  {isToday(day) && isCurrentMonth && !isSelectedStart && !isSelectedEnd && (
                                    <div className="w-1 h-1 rounded-full bg-zinc-900 dark:bg-white absolute bottom-1.5" />
                                  )}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                 })}
              </div>

               <div className="shrink-0 p-5 px-6 bg-white dark:bg-zinc-950 border-t border-zinc-100 dark:border-white/10 flex items-center justify-between gap-4 z-20">
                  <button 
                   onClick={() => { setStartDate(null); setEndDate(null); }}
                   className="text-xs font-black uppercase tracking-widest text-zinc-900 dark:text-white px-2 hover:text-zinc-600 transition-colors"
                  >
                    {t('clear_dates')}
                  </button>
                  <button 
                   onClick={() => setIsDateSheetOpen(false)}
                   className="w-28 py-3 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-sm active:scale-[0.98] transition-all"
                  >
                    {t('save')}
                  </button>
               </div>
            </motion.div>
        )}

        {isGuestSheetOpen && (
          <div className="fixed inset-0 z-[70] flex items-end">
            <motion.div 
               initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
               onClick={() => setIsGuestSheetOpen(false)}
               className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="relative w-full bg-white dark:bg-zinc-950 rounded-t-[32px] p-8 pb-12 overflow-hidden"
            >
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xl font-black tracking-tight">{t('change_participants')}</h4>
                <button 
                  onClick={() => setIsGuestSheetOpen(false)} 
                  className="size-10 flex items-center justify-center rounded-full hover:bg-zinc-100 dark:hover:bg-white/5 transition-colors"
                >
                  <span className="material-symbols-outlined text-zinc-900 dark:text-white">close</span>
                </button>
              </div>
              <p className="text-[11px] font-medium text-zinc-500 mb-8 leading-relaxed">
                {isSommelierTour 
                  ? t('max_guests_notice', { max: maxCap }) 
                  : t('max_guests_notice_general', { max: maxCap })}
              </p>
              
              <div className="space-y-4">
                <div className="flex items-center justify-between p-6 bg-zinc-50 dark:bg-white/5 rounded-2xl">
                  <div className="flex flex-col">
                    <span className="font-bold text-base text-zinc-900 dark:text-white">{t('adults')}</span>
                    <span className="text-xs text-zinc-500">
                      {isSommelierTour 
                        ? (language === 'ka' ? '18+ წელი' : language === 'ru' ? '18+ лет' : 'Age 18+') 
                        : (language === 'ka' ? '13+ წელი' : language === 'ru' ? '13+ лет' : 'Age 13+')}
                    </span>
                  </div>
                  <div className="flex items-center gap-5">
                     <button 
                      onClick={() => setAdults(Math.max(1, adults - 1))}
                      disabled={adults <= 1}
                      className="w-10 h-10 rounded-full border border-zinc-200 dark:border-white/10 flex items-center justify-center hover:border-zinc-900 dark:hover:border-white disabled:opacity-30 disabled:hover:border-zinc-200 transition-colors"
                     >
                       <span className="material-symbols-outlined text-zinc-900 dark:text-white">remove</span>
                     </button>
                     <span className="font-bold text-xl w-5 text-center text-zinc-900 dark:text-white">{adults}</span>
                     <button 
                      onClick={() => setAdults(Math.min(maxCap - children, adults + 1))}
                      disabled={guestCount >= maxCap}
                      className="w-10 h-10 rounded-full border border-zinc-200 dark:border-white/10 flex items-center justify-center hover:border-zinc-900 dark:hover:border-white disabled:opacity-30 disabled:hover:border-zinc-200 transition-colors"
                     >
                       <span className="material-symbols-outlined text-zinc-900 dark:text-white">add</span>
                     </button>
                  </div>
                </div>

                <div className="flex items-center justify-between p-6 bg-zinc-50 dark:bg-white/5 rounded-2xl">
                  <div className="flex flex-col">
                    <span className="font-bold text-base text-zinc-900 dark:text-white">
                      {language === 'ka' ? 'ბავშვები' : language === 'ru' ? 'Дети' : 'Children'}
                    </span>
                    <span className="text-xs text-zinc-500">
                      {language === 'ka' ? '2-12 წელი' : language === 'ru' ? '2-12 лет' : 'Ages 2-12'}
                    </span>
                  </div>
                  <div className="flex items-center gap-5">
                     <button 
                      onClick={() => setChildren(Math.max(0, children - 1))}
                      disabled={children <= 0}
                      className="w-10 h-10 rounded-full border border-zinc-200 dark:border-white/10 flex items-center justify-center hover:border-zinc-900 dark:hover:border-white disabled:opacity-30 disabled:hover:border-zinc-200 transition-colors"
                     >
                       <span className="material-symbols-outlined text-zinc-900 dark:text-white">remove</span>
                     </button>
                     <span className="font-bold text-xl w-5 text-center text-zinc-900 dark:text-white">{children}</span>
                     <button 
                      onClick={() => setChildren(Math.min(maxCap - adults, children + 1))}
                      disabled={guestCount >= maxCap}
                      className="w-10 h-10 rounded-full border border-zinc-200 dark:border-white/10 flex items-center justify-center hover:border-zinc-900 dark:hover:border-white disabled:opacity-30 disabled:hover:border-zinc-200 transition-colors"
                     >
                       <span className="material-symbols-outlined text-zinc-900 dark:text-white">add</span>
                     </button>
                  </div>
                </div>

                <div className="flex items-center justify-between p-6 bg-zinc-50 dark:bg-white/5 rounded-2xl">
                  <div className="flex flex-col">
                    <span className="font-bold text-base text-zinc-900 dark:text-white">
                      {language === 'ka' ? 'ჩვილები' : language === 'ru' ? 'Младенцы' : 'Infants'}
                    </span>
                    <span className="text-xs text-zinc-500">
                      {language === 'ka' ? '2 წლამდე' : language === 'ru' ? 'До 2 лет' : 'Under 2'}
                    </span>
                  </div>
                  <div className="flex items-center gap-5">
                     <button 
                      onClick={() => setInfants(Math.max(0, infants - 1))}
                      disabled={infants <= 0}
                      className="w-10 h-10 rounded-full border border-zinc-200 dark:border-white/10 flex items-center justify-center hover:border-zinc-900 dark:hover:border-white disabled:opacity-30 disabled:hover:border-zinc-200 transition-colors"
                     >
                       <span className="material-symbols-outlined text-zinc-900 dark:text-white">remove</span>
                     </button>
                     <span className="font-bold text-xl w-5 text-center text-zinc-900 dark:text-white">{infants}</span>
                     <button 
                      onClick={() => setInfants(Math.min(5, infants + 1))}
                      disabled={infants >= 5}
                      className="w-10 h-10 rounded-full border border-zinc-200 dark:border-white/10 flex items-center justify-center hover:border-zinc-900 dark:hover:border-white disabled:opacity-30 disabled:hover:border-zinc-200 transition-colors"
                     >
                       <span className="material-symbols-outlined text-zinc-900 dark:text-white">add</span>
                     </button>
                  </div>
                </div>
              </div>
              <button 
                onClick={() => setIsGuestSheetOpen(false)}
                className="w-full mt-8 py-4 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 rounded-xl font-bold shadow-sm active:scale-[0.98] transition-all hover:bg-zinc-50 dark:hover:bg-zinc-800"
              >
                {t('done')}
              </button>
            </motion.div>
          </div>
        )}

        {isPriceSheetOpen && (
          <div className="fixed inset-0 z-[70] flex items-end">
            <motion.div 
               initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
               onClick={() => {
                 if (priceSheetView === 'breakdown') {
                   setPriceSheetView('summary');
                 } else {
                   setIsPriceSheetOpen(false);
                   setTimeout(() => setPriceSheetView('summary'), 300);
                 }
               }}
               className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div
              layout
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              transition={{ 
                duration: 0.5, 
                ease: [0.32, 0.72, 0, 1],
                layout: { duration: 0.5, ease: [0.32, 0.72, 0, 1] }
              }}
              className="relative w-full bg-white dark:bg-zinc-950 rounded-t-[32px] p-8 pb-12 overflow-hidden"
            >
              <div className="flex items-center justify-between mb-10">
                <h4 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white">
                  {priceSheetView === 'summary' ? t('price_details') : t('price_breakdown')}
                </h4>
                <button 
                  onClick={() => {
                    if (priceSheetView === 'breakdown') {
                      setPriceSheetView('summary');
                    } else {
                      setIsPriceSheetOpen(false);
                      setTimeout(() => setPriceSheetView('summary'), 300);
                    }
                  }} 
                  className="size-10 flex items-center justify-center rounded-full hover:bg-zinc-100 dark:hover:bg-white/5 transition-colors"
                >
                  <span className="material-symbols-outlined text-zinc-900 dark:text-white">close</span>
                </button>
              </div>
              
              <motion.div layout className="relative overflow-hidden">
                <AnimatePresence mode="popLayout" initial={false}>
                  {priceSheetView === 'summary' ? (
                    <motion.div 
                      key="summary"
                      initial={{ opacity: 0, scale: 0.98, filter: 'blur(4px)' }}
                      animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                      exit={{ opacity: 0, scale: 0.98, filter: 'blur(4px)' }}
                      transition={{ duration: 0.4, ease: [0.32, 0.72, 0, 1] }}
                      className="space-y-6"
                    >
                      <div className="flex items-center justify-between text-zinc-900 dark:text-white">
                        <span className="text-base text-zinc-700 dark:text-zinc-300">
                          {isStay ? `${nights} ${t('nights_x')} ₾${priceUnit}` : globalIsFlatRate(tour) ? (language === 'ka' ? `1 მგზავრობა x ₾${priceUnit}` : `1 Trip x ₾${priceUnit}.00`) : `${guestCount} ${t('guests_x')} ₾${priceUnit}.00`}
                        </span>
                        <span className="text-base font-medium">₾{basePrice}.00</span>
                      </div>

                      <div className="h-[1px] w-full bg-zinc-100 dark:bg-white/10 my-4" />

                      <div className="flex items-center justify-between">
                        <span className="text-base font-bold text-zinc-900 dark:text-white">{t('total_gel')}</span>
                        <div className="flex flex-col items-end">
                          <span className="text-base font-bold text-zinc-900 dark:text-white">₾{totalPrice}.00</span>
                          <span className="text-[11px] font-medium text-zinc-400 mt-0.5">Approx ~${approxUSD} / €{approxEUR}</span>
                        </div>
                      </div>

                      <button 
                        onClick={() => setPriceSheetView('breakdown')}
                        className="text-sm font-bold underline underline-offset-4 mt-4 block text-zinc-900 dark:text-white active:opacity-60 transition-opacity"
                      >
                        {t('price_breakdown')}
                      </button>
                    </motion.div>
                  ) : (
                    <motion.div 
                      key="breakdown"
                      initial={{ opacity: 0, scale: 0.98, filter: 'blur(4px)' }}
                      animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                      exit={{ opacity: 0, scale: 0.98, filter: 'blur(4px)' }}
                      transition={{ duration: 0.4, ease: [0.32, 0.72, 0, 1] }}
                      className="space-y-6"
                    >
                      <div className="flex items-center justify-between text-zinc-900 dark:text-white">
                        <span className="text-base text-zinc-700 dark:text-zinc-300">
                          {globalIsFlatRate(tour) ? (language === 'ka' ? '1 მგზავრობა' : '1 Trip') : `${guestCount} ${t('people')}`} · {startDate ? startDate.toLocaleDateString(locale, { month: 'short', day: 'numeric' }) : t('select_date')}
                        </span>
                        <span className="text-base font-medium">₾{basePrice}.00</span>
                      </div>

                      <div className="flex items-center justify-between text-zinc-900 dark:text-white">
                        <div className="flex flex-col">
                          <span className="text-base text-zinc-700 dark:text-zinc-300">{t('gezi_service_fee')}</span>
                          <span className="text-[12px] text-zinc-500">{t('includes_taxes')}</span>
                        </div>
                        <span className="text-base font-medium">₾{serviceFee}.00</span>
                      </div>

                      <div className="h-[1px] w-full bg-zinc-100 dark:bg-white/10 my-4" />

                      <div className="flex items-center justify-between mb-2">
                        <span className="text-base font-bold text-zinc-900 dark:text-white">{t('total_gel')}</span>
                        <div className="flex flex-col items-end">
                          <span className="text-base font-bold text-zinc-900 dark:text-white">₾{totalPrice}.00</span>
                          <span className="text-[11px] font-medium text-zinc-400 mt-0.5">Approx ~${approxUSD} / €{approxEUR}</span>
                        </div>
                      </div>

                      <button 
                        onClick={() => setPriceSheetView('summary')}
                        className="text-sm font-bold underline underline-offset-4 mt-2 block text-zinc-900 dark:text-white active:opacity-60 transition-opacity"
                      >
                        {t('bookings_btn_view_details')}
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>

              <button 
                onClick={() => {
                  if (priceSheetView === 'breakdown') {
                    setPriceSheetView('summary');
                  } else {
                    setIsPriceSheetOpen(false);
                    setTimeout(() => setPriceSheetView('summary'), 300);
                  }
                }}
                className="w-full mt-12 py-4 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 rounded-xl font-bold shadow-sm active:scale-[0.98] transition-all hover:bg-zinc-50 dark:hover:bg-zinc-800"
              >
                {t('done')}
              </button>
            </motion.div>
          </div>
        )}

        {isCancellationSheetOpen && (
          <div className="fixed inset-0 z-[70] flex items-end">
            <motion.div 
               initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
               onClick={() => setIsCancellationSheetOpen(false)}
               className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              layout
              initial={{ opacity: 0, y: 100 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 100 }}
              transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1] }}
              className="relative w-full bg-white dark:bg-zinc-950 rounded-t-[32px] p-8 pb-12 overflow-hidden border-t dark:border-white/10"
            >
              <div className="flex items-center justify-between mb-8">
                <h4 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white">{t('cancellation_policy_title')}</h4>
                <button 
                  onClick={() => setIsCancellationSheetOpen(false)} 
                  className="size-10 flex items-center justify-center rounded-full hover:bg-zinc-100 dark:hover:bg-white/5 transition-colors"
                >
                  <span className="material-symbols-outlined text-zinc-900 dark:text-white">close</span>
                </button>
              </div>
              
              <div className="max-h-[60vh] overflow-y-auto pr-2 space-y-10 custom-scrollbar">
                {!startDate ? (
                  <div className="p-6 bg-zinc-50 dark:bg-zinc-900 border border-zinc-100 dark:border-white/10 rounded-2xl flex items-start gap-3">
                    <span className="material-symbols-outlined text-emerald-500 font-bold text-xl shrink-0 mt-0.5">info</span>
                    <div>
                      <p className="text-zinc-950 dark:text-zinc-100 font-extrabold text-sm mb-1">
                        {t('cancellation_rule')}
                      </p>
                      <p className="text-zinc-600 dark:text-zinc-400 text-xs leading-relaxed font-bold">
                        {t('cancellation_rule_desc', { hours: policyHoursText })}
                      </p>
                    </div>
                  </div>
                ) : isDeadlinePast ? (
                  <div className="p-6 bg-red-600 border border-red-700 rounded-2xl flex items-start gap-3 shadow-lg">
                    <span className="material-symbols-outlined text-white font-bold text-xl shrink-0 mt-0.5">warning</span>
                    <div>
                      <p className="text-white font-extrabold text-sm mb-1">
                        {t('non_refundable_reservation')}
                      </p>
                      <p className="text-white text-xs leading-relaxed font-medium">
                        {t('non_refundable_desc', { hours: policyHoursText })}
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex gap-6">
                      <div className="w-1/3">
                        <p className="text-[15px] font-bold text-zinc-900 dark:text-white mb-1">
                          {t('before')}
                        </p>
                        <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
                          {deadlineDate ? format(deadlineDate, 'MMM d • HH:mm') : '--'}
                        </p>
                      </div>
                      <div className="flex-1">
                        <p className="text-[15px] font-bold text-zinc-900 dark:text-white mb-1">{t('full_refund_v2')}</p>
                        <p className="text-[13px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                          {t('full_refund_desc', { hours: policyHoursText })}
                        </p>
                      </div>
                    </div>

                    <div className="w-full h-[1px] bg-zinc-100 dark:bg-white/10" />

                    <div className="flex gap-6">
                      <div className="w-1/3">
                        <p className="text-[15px] font-bold text-zinc-900 dark:text-white mb-1">
                          {t('after')}
                        </p>
                        <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
                          {deadlineDate ? format(deadlineDate, 'MMM d • HH:mm') : '--'}
                        </p>
                      </div>
                      <div className="flex-1">
                        <p className="text-[15px] font-bold text-zinc-900 dark:text-white mb-1">{t('non_refundable_booking')}</p>
                        <p className="text-[13px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                          {t('non_refundable_policy_desc', { 
                            hours: policyHoursText,
                            host: (tour.guideRole === 'SOMMELIER' || tour.guide_role === 'SOMMELIER' ? t('sommelier_label') : t('host_label'))
                          })}
                        </p>
                      </div>
                    </div>
                  </>
                )}

                <div className="pt-2">
                  <p className="text-[12px] text-zinc-400 dark:text-zinc-500 italic">
                    {t('local_time_notice')}
                  </p>
                </div>

                <div className="space-y-4 pt-4">
                  <h5 className="text-base font-bold text-zinc-900 dark:text-white">{t('refund_eligibility')}</h5>
                  <p className="text-[13px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {t('refund_eligibility_desc')}
                  </p>
                </div>
              </div>

              <button 
                onClick={() => setIsCancellationSheetOpen(false)}
                className="w-full mt-10 py-4 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 rounded-xl font-bold shadow-sm active:scale-[0.98] transition-all hover:bg-zinc-50 dark:hover:bg-zinc-800"
              >
                {t('done')}
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <LegalDocumentModal
        isOpen={legalDocModal !== null}
        onClose={() => setLegalDocModal(null)}
        documentType={legalDocModal || 'refund'}
      />
    </div>
  );
};

export default BookingWizard;
