import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { CalendarX, Key, Shield, X, ChevronRight } from 'lucide-react';

interface Policy {
  id: string;
  title: string;
  icon: React.ReactNode;
  preview: string[];
  details: string;
}

import { BusinessSpot, Tour } from '../types';
import { useLanguage } from '../contexts/LanguageContext';

interface GuestPoliciesProps {
  spot: BusinessSpot | Tour;
  onOpenChange?: (isOpen: boolean) => void;
}

const GuestPolicies: React.FC<GuestPoliciesProps> = ({ spot, onOpenChange }) => {
  const { t } = useLanguage();
  const [selectedPolicy, setSelectedPolicy] = useState<Policy | null>(null);

  // Helper to check if it's a Tour
  const isTour = (s: BusinessSpot | Tour): s is Tour => {
    return (s as any).maxParticipants !== undefined;
  };

  const getCancellationDescription = (policy?: string) => {
    if (!policy) return t('cancellation_flexible_desc');
    
    const p = policy.toLowerCase();
    if (p.includes('flexible')) {
      return t('cancellation_flexible_desc');
    }
    if (p.includes('moderate')) {
      return t('cancellation_moderate_desc');
    }
    if (p.includes('strict')) {
      return t('cancellation_strict_desc');
    }
    return t('cancellation_flexible_desc');
  };

  const maxCapacity = isTour(spot) ? spot.maxParticipants : (spot as BusinessSpot).maxGuests;
  const rules = !isTour(spot) ? (spot as BusinessSpot).rules : undefined;
  const amenities = !isTour(spot) ? (spot as BusinessSpot).amenities : spot.highlights;
  const safetyFeatures = !isTour(spot) ? (spot as BusinessSpot).safetyFeatures : undefined;

  const policies: Policy[] = [
    {
      id: 'cancellation',
      title: 'Booking Terms',
      icon: <CalendarX className="size-6" />,
      preview: [
        `${t('cancellation_title')}: ${t('cancellation_' + (spot.cancellationPolicy?.toLowerCase() || 'flexible'))}`,
        `Check-in: ${spot.checkIn || '14:00'}`,
        `Check-out: ${spot.checkOut || '12:00'}`
      ],
      details: `${getCancellationDescription(spot.cancellationPolicy)}. Check-in is available from ${spot.checkIn || '14:00'}. We kindly ask that you check out by ${spot.checkOut || '12:00'} on your day of departure.`
    },
    {
      id: 'house_rules',
      title: isTour(spot) ? 'Tour Details' : 'Your Stay',
      icon: <Key className="size-6" />,
      preview: [
        `Total capacity: ${maxCapacity || 'Varies'} ${isTour(spot) ? 'guests' : 'guests'}`,
        rules?.smoking !== undefined ? (rules.smoking ? 'Smoking allowed' : 'Strictly no smoking') : 'Standard rules apply',
        rules?.pets !== undefined ? (rules.pets ? 'Pets allowed' : 'No pets allowed') : 'Contact host for pet policy',
        rules?.parties !== undefined ? (rules.parties ? 'Parties allowed' : 'No parties allowed') : 'Respect the neighborhood',
        `Highlights: ${amenities?.slice(0, 2).join(', ') || 'Standard amenities'}`
      ],
      details: `${isTour(spot) ? 'Tour' : 'House'} Rules & Capacity: This ${isTour(spot) ? 'experience' : 'property'} can accommodate up to ${maxCapacity || 'a varying number of'} guests. ${rules ? `Smoking: ${rules.smoking ? 'Allowed' : 'Not allowed'}, Pets: ${rules.pets ? 'Allowed' : 'Not allowed'}, Parties: ${rules.parties ? 'Allowed' : 'Not allowed'}.` : ''} Highlights: ${amenities?.join(', ') || 'Standard amenities'}.`
    },
    {
      id: 'safety',
      title: 'Good to Know',
      icon: <Shield className="size-6" />,
      preview: [
        (safetyFeatures?.smokeAlarm || amenities?.includes('Smoke Alarm')) ? 'Smoke alarm installed' : 'No smoke alarm reported',
        (safetyFeatures?.carbonMonoxideAlarm || amenities?.includes('CO Alarm')) ? 'CO alarm installed' : 'No CO alarm reported',
        (safetyFeatures?.securityCamera || amenities?.includes('Security Camera')) ? 'Security camera at entrance' : 'No security camera',
        rules?.accessibility ? 'Accessibility features' : 'No specific accessibility'
      ],
      details: `Safety Features: Smoke Alarm: ${(safetyFeatures?.smokeAlarm || amenities?.includes('Smoke Alarm')) ? 'Yes' : 'No'}, CO Alarm: ${(safetyFeatures?.carbonMonoxideAlarm || amenities?.includes('CO Alarm')) ? 'Yes' : 'No'}, Security Camera: ${(safetyFeatures?.securityCamera || amenities?.includes('Security Camera')) ? 'Yes' : 'No'}. Accessibility: ${rules?.accessibility ? 'Available' : 'Not available'}.`
    }
  ];

  const handleOpen = (policy: Policy) => {
    setSelectedPolicy(policy);
    onOpenChange?.(true);
  };

  const handleClose = () => {
    setSelectedPolicy(null);
    onOpenChange?.(false);
  };

  return (
    <section className="py-6">
      <h2 className="text-[22px] font-semibold text-zinc-900 dark:text-white mb-8 tracking-tight">Before You Book</h2>
      
      <div className="space-y-8">
        {policies.map((policy) => (
          <div 
            key={policy.id} 
            className="flex items-start justify-between group cursor-pointer"
            onClick={() => handleOpen(policy)}
          >
            <div className="flex gap-4">
              <div className="mt-0.5 text-zinc-900 dark:text-white">
                {policy.icon}
              </div>
              <div>
                <h3 className="font-semibold text-zinc-900 dark:text-white text-[16px] mb-1">{policy.title}</h3>
                <div className="space-y-1">
                  {policy.preview.map((item, i) => (
                    <p key={i} className="text-[15px] text-zinc-500 dark:text-zinc-400 leading-snug">
                      {item}
                    </p>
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
              
              {/* Content (Full Screen Modal) */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="fixed inset-0 z-[12001] bg-white dark:bg-zinc-950 flex flex-col shadow-2xl overflow-hidden"
              >
                {/* Header with Close Button on the Right */}
                <div className="sticky top-0 bg-white dark:bg-zinc-950 px-6 py-4 flex items-center justify-end border-b border-zinc-100 dark:border-white/5">
                  <button 
                    onClick={handleClose} 
                    className="p-2 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-900 dark:text-white transition-colors"
                  >
                    <X className="size-6" />
                  </button>
                </div>
                
                <div className="flex-1 overflow-y-auto p-8 pt-6 custom-scrollbar">
                  <div className="max-w-3xl">
                    <h2 className="text-3xl font-bold text-zinc-900 dark:text-white mb-8">{selectedPolicy.title}</h2>
                    
                    <div className="space-y-8">
                      <section>
                        <p className="text-zinc-700 dark:text-zinc-300 text-lg leading-relaxed">
                          {selectedPolicy.details}
                        </p>
                      </section>

                      <section className="pt-8 border-t border-zinc-100 dark:border-white/5">
                        <h4 className="text-zinc-900 dark:text-white font-semibold text-xl mb-6">Details</h4>
                        <ul className="space-y-4">
                          {selectedPolicy.preview.map((item, i) => (
                            <li key={i} className="flex items-start gap-4 text-zinc-500 dark:text-zinc-400">
                              <div className="mt-1.5 size-1.5 bg-zinc-400 rounded-full shrink-0" />
                              <span className="text-base">{item}</span>
                            </li>
                          ))}
                        </ul>
                      </section>

                      <p className="text-zinc-500 text-sm italic pt-4">
                        * Please note that these policies are subject to change. Contact the host for the most up-to-date information.
                      </p>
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

export default GuestPolicies;
