import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { CalendarX, Shield, Users, Clock, Info, X, ChevronRight, Languages, Lightbulb, MapPin, Route, Luggage } from 'lucide-react';
import { Car, Jeep, Van, SuitcaseSimple } from '@phosphor-icons/react';
import { Tour, UserRole } from '../types';
import { useLanguage } from '../contexts/LanguageContext';

interface BeforeYouBookProps {
  tour: Tour;
  onOpenChange?: (isOpen: boolean) => void;
}

interface PolicyColumn {
  id: string;
  title: string;
  icons: React.ReactNode[];
  points: React.ReactNode[];
  linkText: string;
  detailsTitle: string;
  detailsContent: React.ReactNode;
}

const BeforeYouBook: React.FC<BeforeYouBookProps> = ({ tour, onOpenChange }) => {
  const { t, language } = useLanguage();
  const [selectedPolicy, setSelectedPolicy] = useState<PolicyColumn | null>(null);

  const isDriver = 
    tour.guideRole === UserRole.DRIVER || 
    tour.guideRole === 'Driver' ||
    (tour.listingCategory || (tour as any).listing_category || '').toLowerCase() === 'transport' || 
    (tour.category || '').toLowerCase() === 'transport' ||
    (tour.category || '').toLowerCase() === 'logistics';

  const isSommelier = 
    tour.guideRole === UserRole.SOMMELIER || 
    tour.guideRole === 'Sommelier' ||
    tour.category === 'Wine Tasting' || 
    tour.category === 'Food & Wine' || 
    tour.category?.toLowerCase().includes('wine') ||
    tour.types?.includes('Wine Tasting') ||
    tour.category === 'Gastronomy' ||
    (tour as any).is_sommelier_pick;

  const rawCreatorRole = String(
    tour.guideRole || (tour as any).guide_role || (tour as any).profiles?.role || ''
  ).toLowerCase().trim();

  const isLocalGuide =
    !isDriver &&
    (rawCreatorRole === 'local expert' ||
      rawCreatorRole === 'local_expert' ||
      rawCreatorRole === 'localexpert' ||
      rawCreatorRole === 'local guide' ||
      rawCreatorRole === 'local_guide' ||
      rawCreatorRole === 'localguide');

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

  // Lock body scroll when modal is open
  useEffect(() => {
    if (selectedPolicy) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [selectedPolicy]);

  const getCancellationDescription = (policy?: string) => {
    const rawPolicy = 
      (isDriver ? (tour as any).tasting_flight?.cancellation_policy : null) ||
      policy || 
      (tour as any).cancellation_policy || 
      (tour as any).cancellationPolicy || 
      'flexible';
    const p = String(rawPolicy || 'flexible').toLowerCase();
    
    if (isDriver) {
      if (p.includes('strict')) {
        return language === 'ka' 
          ? 'თანხის სრული დაბრუნება შესაძლებელია მხოლოდ მგზავრობამდე 5 დღით ადრე გაუქმების შემთხვევაში. საუკეთესოა მრავალდღიანი კერძო ჯავშნებისთვის.'
          : 'Full refund only if cancelled 5 days before. Best for multi-day private bookings.';
      }
      if (p.includes('moderate')) {
        return language === 'ka'
          ? 'თანხის სრული დაბრუნება შესაძლებელია მგზავრობის დაწყებამდე 48 საათით ადრე გაუქმების შემთხვევაში. რეკომენდებულია ქალაქთაშორისო მოგზაურობისთვის.'
          : 'Full refund up to 48 hours before start. Recommended for city-to-city trips.';
      }
      // default to flexible (24h)
      return language === 'ka'
        ? 'თანხის სრული დაბრუნება შესაძლებელია მგზავრობამდე 24 საათით ადრე გაუქმების შემთხვევაში. იდეალურია აეროპორტის ტრანსფერებისთვის.'
        : 'Full refund up to 24 hours before the ride. Ideal for airport transfers.';
    }
    
    if (p.includes('flexible')) return t('cancellation_flexible_desc');
    if (p.includes('moderate')) return t('cancellation_moderate_desc');
    if (p.includes('strict')) return t('cancellation_strict_desc');
    return t('cancellation_flexible_desc');
  };

  const formatLuggageAllowance = (quantity: number = 0, type: string = 'standard') => {
    if (quantity === 0) return t('tour_luggage_not_available');
    
    const typeMap: Record<string, { singular: string; plural: string }> = {
      small: { singular: t('tour_luggage_small_bag'), plural: t('tour_luggage_small_bags') },
      standard: { singular: t('tour_luggage_standard_suitcase'), plural: t('tour_luggage_standard_suitcases') },
      large: { singular: t('tour_luggage_large_item'), plural: t('tour_luggage_large_items') }
    };

    const labels = typeMap[type] || typeMap.standard;
    const allowedText = t('tour_luggage_allowed');
    
    if (quantity === 1) {
      return `1 ${labels.singular} ${allowedText}.`;
    }
    
    return `${t('tour_luggage_up_to')} ${quantity} ${labels.plural} ${allowedText}.`;
  };

  const formatFeatures = (features: string[]) => {
    if (features.length === 0) return '';
    const formatted = features.map(f => f.charAt(0).toUpperCase() + f.slice(1));
    if (features.length === 1) return formatted[0];
    const andText = t('tour_and') || 'and';
    return formatted.slice(0, -1).join(', ') + `, ${andText} ` + formatted[formatted.length - 1].toLowerCase();
  };

  const translateCity = (city: string) => {
    if (!city) return '';
    const key = `city_${city.toLowerCase().replace(/\s+/g, '_')}`;
    const translated = t(key as any);
    return translated === key ? city : translated;
  };

  const formatStopsText = (stops: any[]) => {
    if (!stops || stops.length === 0) return '';
    const cities = stops.map(s => translateCity(s.city || s.region)).filter(Boolean);
    if (cities.length === 0) return '';
    
    // Create a copy to avoid mutating the original array if we pop
    const citiesCopy = [...cities];

    if (language === 'ka') {
      if (citiesCopy.length === 1) return `გზად გავივლით ${citiesCopy[0]}-ს.`;
      const last = citiesCopy.pop();
      return `გზად გავივლით: ${citiesCopy.join(', ')} და ${last}-ს.`;
    } else if (language === 'ru') {
      if (citiesCopy.length === 1) return `С остановкой в г. ${citiesCopy[0]}.`;
      const last = citiesCopy.pop();
      return `С остановками в г. ${citiesCopy.join(', ')} и ${last}.`;
    } else {
      if (citiesCopy.length === 1) return `Including a scenic stop in ${citiesCopy[0]}.`;
      const last = citiesCopy.pop();
      return `Including scenic stops in ${citiesCopy.join(', ')} and ${last}.`;
    }
  };

  const luggageText = formatLuggageAllowance(tour.luggageQuantity, tour.luggageType);
  const isLuggageRestricted = (tour.luggageQuantity || 0) === 0;

  const getLuggagePolicyText = () => {
    if (isDriver) return luggageText;
    
    switch (tour.luggage_policy_type) {
      case 'small_bags':
        return t('tour_luggage_policy_small');
      case 'no_luggage':
        return t('tour_luggage_policy_no');
      case 'limited':
        return t('tour_luggage_policy_limited');
      case 'custom':
        return tour.luggage_policy_custom_text || t('tour_luggage_policy_custom_fallback');
      default:
        return null;
    }
  };

  const currentLuggageText = getLuggagePolicyText();

  const columns: PolicyColumn[] = [
    {
      id: 'booking_terms',
      title: isDriver ? t('ride_policy') : t('booking_terms'),
      icons: isDriver 
        ? [<Shield key="shield" className="size-5" />, <Clock key="clock" className="size-5" />, <SuitcaseSimple key="luggage" className="size-5" />]
        : [
            <Shield key="shield" className="size-5" />, 
            <Clock key="clock" className="size-5" />,
            ...(currentLuggageText && !isLocalGuide ? [<SuitcaseSimple key="luggage" className="size-5" />] : [])
          ],
      points: isDriver ? [
        `${t('cancellation_title')}: ${(() => {
          const raw = (
            (tour as any).tasting_flight?.cancellation_policy || 
            tour.cancellationPolicy || 
            (tour as any).cancellation_policy || 
            'flexible'
          ).toLowerCase();
          if (raw.includes('moderate')) return t('cancellation_moderate');
          if (raw.includes('strict')) return t('cancellation_strict');
          return t('cancellation_flexible');
        })()}`,
        <div key="waiting-row" className="flex items-center gap-1.5 mt-1 py-1">
          <span className="font-medium text-zinc-500 dark:text-zinc-400">{t('waiting_time')}:</span>
          <span className="text-zinc-500 dark:text-zinc-400">{t('waiting_time_driver_desc')}</span>
        </div>,
        <div key="luggage-row" className="flex items-center gap-1.5 mt-1 py-1">
          <span className="font-medium text-zinc-500 dark:text-zinc-400">{t('luggage_policy')}:</span>
          <span className="text-zinc-500 dark:text-zinc-400">{luggageText}</span>
        </div>
      ] : [
        `${t('cancellation_title')}: ${(() => {
          const raw = (
            (isDriver ? (tour as any).tasting_flight?.cancellation_policy : null) || 
            tour.cancellationPolicy || 
            (tour as any).cancellation_policy || 
            'flexible'
          ).toLowerCase();
          if (raw.includes('moderate')) return t('cancellation_moderate');
          if (raw.includes('strict')) return t('cancellation_strict');
          return t('cancellation_flexible');
        })()}`,
        ...(!isSommelier ? [(
          <div key="waiting-row-non-driver" className="flex items-center gap-1.5 mt-1 py-1">
            <span className="font-medium text-zinc-500 dark:text-zinc-400">{t('waiting_time')}:</span>
            <span className="text-zinc-500 dark:text-zinc-400">15 {t('unit_min')}</span>
          </div>
        )] : []),
        ...(currentLuggageText && !isLocalGuide ? [(
          <div key="luggage-row-non-driver" className="flex items-center gap-1.5 mt-1 py-1">
            <span className="font-medium text-zinc-500 dark:text-zinc-400">{t('luggage_policy')}:</span>
            <span className="text-zinc-500 dark:text-zinc-400">{currentLuggageText}</span>
          </div>
        )] : []),
        t('meeting_point_instructions')
      ],
      linkText: t('read_full_policy'),
      detailsTitle: isDriver ? t('your_ride') : t('cancellation_title'),
      detailsContent: (
        <div className="space-y-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Shield className="size-4 text-zinc-900 dark:text-white" />
              <h4 className="text-lg font-semibold text-zinc-900 dark:text-white">{t('cancellation_title')}</h4>
            </div>
            <p className="text-zinc-600 dark:text-zinc-300">
              {getCancellationDescription(tour.cancellationPolicy)}
            </p>
          </div>
          {(isDriver || !isSommelier) && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                {isDriver && <Clock className="size-4 text-zinc-900 dark:text-white" />}
                <h4 className="text-lg font-bold text-zinc-900 dark:text-white">
                  {t('waiting_time')}
                </h4>
              </div>
              <p className={isDriver ? 'text-zinc-500 dark:text-white/60 font-medium' : 'text-zinc-600 dark:text-zinc-300'}>
                {isDriver 
                  ? t('waiting_time_driver_desc') 
                  : t('waiting_time_host')}
              </p>
            </div>
          )}
          {currentLuggageText && !isLocalGuide && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <SuitcaseSimple size={16} className="text-zinc-900 dark:text-white" />
                <h4 className="text-lg font-semibold text-zinc-900 dark:text-white">{t('luggage_policy')}</h4>
              </div>
              <p className="text-zinc-600 dark:text-zinc-300">
                {currentLuggageText}
              </p>
            </div>
          )}
          {!isDriver && (
            <div>
              <h4 className="text-lg font-semibold text-zinc-900 dark:text-white mb-2">{t('meeting_point_instructions')}</h4>
              <p className="text-zinc-600 dark:text-zinc-300">
                {t('meeting_point_desc')}
              </p>
            </div>
          )}
        </div>
      )
    },
    {
      id: 'your_trip',
      title: isDriver ? t('your_ride') : isSommelier ? t('experience_details') : t('your_trip'),
      icons: isDriver 
        ? [
            <CalendarX key="cal" className="size-5" />, 
            <Clock key="clock" className="size-5" />, 
            <SuitcaseSimple key="luggage" className="size-5" />,
            (() => {
              const t = tour.vehicleType?.toLowerCase();
              if (t === 'sedan') return <Car key="car" className="size-5" weight="fill" />;
              if (t === 'suv') return <Jeep key="car" className="size-5" weight="fill" />;
              if (t === 'van') return <Van key="car" className="size-5" weight="fill" />;
              return <Car key="car" className="size-5" weight="fill" />;
            })()
          ]
        : [
            <Users key="users" className="size-5" />, 
            <Clock key="clock" className="size-5" />, 
            ...(!isSommelier && !isLocalGuide ? [
              (() => {
                const t = tour.vehicleType?.toLowerCase();
                if (t === 'sedan') return <Car key="car" className="size-5" weight="fill" />;
                if (t === 'suv') return <Jeep key="car" className="size-5" weight="fill" />;
                if (t === 'van') return <Van key="car" className="size-5" weight="fill" />;
                return <Car key="car" className="size-5" weight="fill" />;
              })(),
              <SuitcaseSimple key="luggage" className="size-5" />
            ] : [])
        ],
      points: isDriver ? [
        `${t('max_group_size')}: ${tour.maxParticipants}`,
        `${t('luggage_policy')}: ${luggageText}`,
        `${t('vehicle_class')}: ${tour.vehicleType} ${tour.vehicleModel || ''}`,
        <div key="comfort-list" className="flex flex-wrap gap-x-2 gap-y-1 mt-1">
          {tour.comfortFeatures?.slice(0, 3).map((f, i) => (
            <span key={i} className="text-[11px] text-zinc-500 flex items-center gap-1">
              <span className="material-symbols-outlined text-[12px]">check_circle</span>
              {f}
            </span>
          ))}
          {(tour.comfortFeatures?.length || 0) > 3 && <span className="text-[11px] text-zinc-500">+{tour.comfortFeatures!.length - 3} more</span>}
        </div>
      ] : [
        ...(tour.itinerary && typeof tour.itinerary === 'object' && !Array.isArray(tour.itinerary) && tour.itinerary.start && tour.itinerary.end ? [
          <div key="route-summary" className="flex items-start gap-2.5 mb-2 mt-1">
             <div className="space-y-0.5 mt-[-1px]">
               <div className="flex items-center gap-2 text-zinc-900 dark:text-white font-medium text-[15px]">
                 <span>{tour.itinerary.start.city || tour.itinerary.start.region}</span>
                 <span className="text-zinc-400 font-normal">➔</span>
                 <span>{tour.itinerary.end.city || tour.itinerary.end.region}</span>
               </div>
               {tour.itinerary.stops && tour.itinerary.stops.length > 0 && (
                 <div className="text-[13px] text-zinc-500 font-medium">
                   {formatStopsText(tour.itinerary.stops)}
                 </div>
               )}
             </div>
          </div>
        ] : []),
        `${t('max_group_size')}: ${tour.maxParticipants || 'Varies'}`,
        `${t('trip_duration')}: ${translateDuration(tour.duration)}`,
        ...(tour.highlights && tour.highlights.length > 0 ? [
          <div key="highlights-summary" className="text-[15px] text-zinc-500 dark:text-zinc-400 leading-snug">
            {tour.highlights.join(', ')}
          </div>
        ] : []),
        ...(isSommelier && tour.comfortFeatures && tour.comfortFeatures.length > 0 ? [
            <div key="wine-features" className="text-[15px] text-zinc-500 dark:text-zinc-400 leading-snug">
                {tour.comfortFeatures.join(', ')}
            </div>
        ] : []),
        ...(!isSommelier && !isLocalGuide ? [
          tour.vehicleType ? (
            <div key="vehicle-trip" className="space-y-1">
              <div className="flex items-center gap-1.5">
                <span>{t('vehicle_class')}: {tour.vehicleType}</span>
                {tour.vehicleModel && <span className="text-zinc-400 font-normal">• {tour.vehicleModel}</span>}
              </div>
              {tour.comfortFeatures && tour.comfortFeatures.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-2 py-2 my-1">
                    {tour.comfortFeatures.slice(0, 4).map((feature, idx) => {
                      const iconMap: Record<string, string> = {
                        'Free WiFi': 'wifi',
                        'Air Conditioning': 'air',
                        'Heating': 'ac_unit',
                        'Smart TV': 'tv',
                        'Coffee Maker': 'coffee',
                        'Leather Seats': 'event_seat',
                        'Panoramic Roof': 'wb_sunny',
                        'Climate Control': 'thermostat',
                        'Phone Chargers': 'battery_charging_full',
                        'Bluetooth Audio': 'bluetooth',
                        'Child Seat': 'child_care',
                        'Bottled Water': 'water_drop',
                        'First Aid Kit': 'medical_services',
                        'Umbrellas': 'umbrella'
                      };
                      return (
                        <span key={idx} className="text-[11px] text-zinc-500 flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px]">{iconMap[feature] || '•'}</span>
                          <span>{feature}</span>
                          {idx < Math.min(tour.comfortFeatures!.length, 4) - 1 && <span className="text-zinc-300 ml-1">•</span>}
                        </span>
                      );
                    })}
                  {tour.comfortFeatures.length > 4 && (
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 font-medium">+{tour.comfortFeatures.length - 4} More</span>
                  )}
                </div>
              )}
            </div>
          ) : `${t('vehicle_class')}: Standard`,
          <span key="luggage-trip" className={isLuggageRestricted ? 'text-zinc-400' : 'text-zinc-500 dark:text-zinc-400 font-medium'}>
            {luggageText}
          </span>
        ] : [])
      ],
      linkText: t('read_more'),
      detailsTitle: t('your_trip'),
      detailsContent: (
        <div className="space-y-6">
          {tour.itinerary && typeof tour.itinerary === 'object' && !Array.isArray(tour.itinerary) && tour.itinerary.start && tour.itinerary.end && (
            <div>
              <h4 className="text-lg font-semibold text-zinc-900 dark:text-white mb-2">{t('route_summary')}</h4>
              <div className="text-zinc-600 dark:text-zinc-300">
                <div className="flex items-center gap-2 text-zinc-900 dark:text-white font-medium mb-1">
                  <Route className="size-4" strokeWidth={2} />
                  <span>{tour.itinerary.start.city || tour.itinerary.start.region}</span>
                  <span className="text-zinc-400 text-sm">➔</span>
                  <span>{tour.itinerary.end.city || tour.itinerary.end.region}</span>
                </div>
                {tour.itinerary.stops && tour.itinerary.stops.length > 0 && (
                  <p>{formatStopsText(tour.itinerary.stops)}</p>
                )}
              </div>
            </div>
          )}
          <div>
            <h4 className="text-lg font-semibold text-zinc-900 dark:text-white mb-2">{isDriver ? t('guests_and_luggage') : isSommelier ? t('size_duration_highlights') : t('size_and_duration')}</h4>
            <p className="text-zinc-600 dark:text-zinc-300">
              {isDriver 
                ? t('tour_driver_role_desc', { count: tour.maxParticipants, luggage: isLuggageRestricted ? t('tour_luggage_not_available') : `${t('luggage_policy')}: ${luggageText}` })
                : `${t('tour_generic_role_desc', { count: tour.maxParticipants || (t('tour_varies') || 'varying number of'), duration: translateDuration(tour.duration) })}${tour.highlights && tour.highlights.length > 0 ? ` ${t('tour_experience_highlights_label', { highlights: formatFeatures(tour.highlights).toLowerCase() })}` : ''}${isSommelier && tour.comfortFeatures && tour.comfortFeatures.length > 0 ? ` ${t('tour_features_label', { features: formatFeatures(tour.comfortFeatures).toLowerCase() })}` : ''}`}
            </p>
          </div>
          {((!isSommelier && !isLocalGuide && !isDriver) || isDriver) && (
            <>
              {(!isSommelier && !isLocalGuide && (tour.vehicleType || !isDriver)) && (
                <div>
                  <h4 className="text-lg font-semibold text-zinc-900 dark:text-white mb-2">{t('vehicle_class')}</h4>
                <div className="text-zinc-600 dark:text-zinc-300">
                  {tour.vehicleType ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <span>{tour.vehicleType}{tour.vehicleModel ? ` • ${tour.vehicleModel}` : ''}</span>
                      </div>
                      <p className="italic text-zinc-500 dark:text-zinc-400">
                        {tour.vehicleDescription || t('tour_standard_vehicle_desc')}
                      </p>
                      {tour.comfortFeatures && tour.comfortFeatures.length > 0 && (
                        <div className="pt-6 mt-4">
                          <h5 className="text-sm font-bold text-zinc-900 dark:text-white mb-4 uppercase tracking-wider text-[10px]">{t('comfort_features_title')}</h5>
                          <div className="space-y-4">
                            {[
                              { name: 'Free WiFi', icon: 'wifi' },
                              { name: 'Air Conditioning', icon: 'air' },
                              { name: 'Heating', icon: 'ac_unit' },
                              { name: 'Smart TV', icon: 'tv' },
                              { name: 'Coffee Maker', icon: 'coffee' },
                              { name: 'Leather Seats', icon: 'event_seat' },
                              { name: 'Panoramic Roof', icon: 'wb_sunny' },
                              { name: 'Climate Control', icon: 'thermostat' },
                              { name: 'Phone Chargers', icon: 'battery_charging_full' },
                              { name: 'Bluetooth Audio', icon: 'bluetooth' },
                              { name: 'Child Seat', icon: 'child_care' },
                              { name: 'Bottled Water', icon: 'water_drop' },
                              { name: 'First Aid Kit', icon: 'medical_services' },
                              { name: 'Umbrellas', icon: 'umbrella' },
                            ].filter(f => tour.comfortFeatures?.includes(f.name)).map((feature, idx) => (
                              <div key={idx} className="flex items-center gap-4">
                                <span className="material-symbols-outlined text-zinc-400 size-5 flex items-center justify-center text-[20px]">{feature.icon}</span>
                                <span className="text-zinc-700 dark:text-zinc-300 font-medium">{feature.name}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p>Transportation is provided in a comfortable, air-conditioned standard class vehicle. Upgrades may be available upon request.</p>
                  )}
                </div>
              </div>
              )}
              {!isDriver && !isSommelier && !isLocalGuide && (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <SuitcaseSimple size={16} className="text-zinc-900 dark:text-white" />
                    <h4 className="text-lg font-semibold text-zinc-900 dark:text-white">{t('luggage_policy')}</h4>
                  </div>
                  <p className={isLuggageRestricted ? 'text-zinc-400' : 'text-zinc-500 dark:text-zinc-400 font-medium'}>
                    {luggageText}
                  </p>
                  <p className="text-zinc-500 text-sm mt-2">{t('tour_luggage_extra_fees')}</p>
                </div>
              )}
            </>
          )}
        </div>
      )
    },
    {
      id: 'good_to_know',
      title: t('good_to_know'),
      icons: isDriver 
        ? [<Languages key="lang" className="size-5" />, <Shield key="shield" className="size-5" />, <Lightbulb key="tips" className="size-5" />]
        : [
          <Info key="info" className="size-5" />, 
          ...(!isSommelier ? [<Shield key="shield2" className="size-5" />] : [])
        ],
      points: isDriver ? [
        `${t('languages_label')}: ${tour.languages?.join(', ') || 'English, Georgian'}`,
        t('db_verified_driver') || 'Professional Driver',
        t('pro_tips_label') + ': ' + (t('pro_tips_desc_short') || 'Contact for special requests')
      ] : isLocalGuide ? [
        `${t('languages_label')}: ${tour.languages?.join(', ') || 'English, Georgian'}`
      ] : [
        ...( !isSommelier ? [t('db_verified_driver') || 'Professional Driver', t('car_insurance_included') || 'Car Insurance Included'] : []),
        t('extra_requests_support_label') || 'Extra requests supported'
      ],
      linkText: t('see_info'),
      detailsTitle: t('good_to_know'),
      detailsContent: (
        <div className="space-y-6">
          {isDriver ? (
            <>
              <div>
                <h4 className="text-lg font-semibold text-zinc-900 dark:text-white mb-2">{t('languages_label')}</h4>
                <p className="text-zinc-600 dark:text-zinc-300">{t('languages_driver_speaks')} {tour.languages?.join(', ') || 'English, Georgian'}.</p>
              </div>
              <div>
                <h4 className="text-lg font-semibold text-zinc-900 dark:text-white mb-2">{t('safety_features_label')}</h4>
                <p className="text-zinc-600 dark:text-zinc-300">{t('safety_features_driver_desc')}</p>
              </div>
              <div>
                <h4 className="text-lg font-semibold text-zinc-900 dark:text-white mb-2">{t('pro_tips_label')}</h4>
                <p className="text-zinc-600 dark:text-zinc-300">{t('pro_tips_desc')}</p>
              </div>
            </>
          ) : isLocalGuide ? (
            <>
              <div>
                <h4 className="text-lg font-semibold text-zinc-900 dark:text-white mb-2">{t('languages_label')}</h4>
                <p className="text-zinc-600 dark:text-zinc-300">{t('languages_available_in')} {tour.languages?.join(', ') || 'English, Georgian'}.</p>
              </div>
            </>
          ) : (
            <>
              <div>
                <h4 className="text-lg font-semibold text-zinc-900 dark:text-white mb-2">{t('professionalism_safety_label')}</h4>
                <p className="text-zinc-600 dark:text-zinc-300">
                  {isSommelier 
                    ? t('safety_features_sommelier_desc')
                    : t('safety_features_driver_desc')}
                </p>
              </div>
              <div>
                <h4 className="text-lg font-semibold text-zinc-900 dark:text-white mb-2">{t('languages_label')}</h4>
                <p className="text-zinc-600 dark:text-zinc-300">{t('languages_available_in')} {tour.languages?.join(', ') || 'English, Georgian'}.</p>
              </div>
              <div>
                <h4 className="text-lg font-semibold text-zinc-900 dark:text-white mb-2">{t('extra_requests_support_label')}</h4>
                <p className="text-zinc-600 dark:text-zinc-300">{t('extra_requests_desc')}</p>
              </div>
            </>
          )}
        </div>
      )
    }
  ];

  const handleOpen = (col: PolicyColumn) => {
    setSelectedPolicy(col);
    onOpenChange?.(true);
  };

  const handleClose = () => {
    setSelectedPolicy(null);
    onOpenChange?.(false);
  };

  return (
    <section className="py-6">
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-xl font-black tracking-tight text-zinc-900 dark:text-white">{t('before_you_book_title')}</h2>
        {tour.comfortFeatures?.includes('Child Seat') && (
          <div className="flex items-center gap-1.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 px-3 py-1 rounded-full">
            <span className="text-[12px] font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]">child_care</span>
              {t('child_seat_available')}
            </span>
          </div>
        )}
      </div>
      
      <div className="space-y-8">
        {columns.map((col) => (
          <div 
            key={col.id} 
            className="flex items-start justify-between group cursor-pointer"
            onClick={() => handleOpen(col)}
          >
            <div>
              <div>
                <h3 className="font-semibold text-zinc-900 dark:text-white text-[16px] mb-1">{col.title}</h3>
                <div className="space-y-1">
                  {col.points.map((point, i) => (
                    <div key={i} className="text-[15px] text-zinc-500 dark:text-zinc-400 leading-snug">
                      {point}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <ChevronRight className="size-5 text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors mt-1" />
          </div>
        ))}
      </div>

      {/* Dynamic Modal / Bottom Sheet */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {selectedPolicy && (
            <>
              {/* Backdrop */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={handleClose}
                className="fixed inset-0 z-[12000] bg-black/60 backdrop-blur-sm"
              />

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="fixed inset-0 z-[12001] bg-white dark:bg-zinc-950 flex flex-col shadow-2xl overflow-hidden"
              >
                {/* Header with Close Button on the Right */}
                <div className="shrink-0 px-6 py-4 flex items-center justify-end border-b border-zinc-100 dark:border-white/5 pt-12 bg-white dark:bg-zinc-950 z-10">
                  <button 
                    onClick={handleClose} 
                    className="size-10 flex items-center justify-center rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-900 dark:text-white transition-colors"
                  >
                    <X className="size-6" />
                  </button>
                </div>
                
                <div className="flex-1 p-8 pt-6 overflow-y-auto custom-scrollbar">
                  <div className="max-w-3xl mx-auto">
                    <h2 className="text-3xl font-bold text-zinc-900 dark:text-white mb-8 tracking-tight">{selectedPolicy.detailsTitle}</h2>
                    <div className="text-zinc-700 dark:text-zinc-300">
                      {selectedPolicy.detailsContent}
                    </div>
                  </div>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>,
        document.body
      )}
    </section>
  );
};

export default BeforeYouBook;
