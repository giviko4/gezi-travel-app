import React, { useState, useEffect } from 'react';
import { Tour, TourSchedule } from '../types';
import { supabase } from '../supabase';
import AvailabilitySelector from '../components/AvailabilitySelector';
import { useLanguage } from '../contexts/LanguageContext';
import { WINE_EXPERIENCE_TRANSLATIONS } from '../wineExperienceTranslations';

interface ManageSlotsViewProps {
  tour: Tour;
  onBack: () => void;
  onSave: (tourId: string, schedule: TourSchedule[]) => void;
}

const ManageSlotsView: React.FC<ManageSlotsViewProps> = ({ tour, onBack, onSave }) => {
  // Extract initial available dates from tour schedule, availability array, or availability_data
  const getInitialDates = (): string[] => {
    const dates = new Set<string>();
    
    if (tour.schedule && Array.isArray(tour.schedule)) {
      tour.schedule.forEach(s => {
        if (s.date) dates.add(s.date);
      });
    }

    if (tour.availability && Array.isArray(tour.availability)) {
      tour.availability.forEach(a => {
        if (a.date && a.status === 'available') dates.add(a.date);
      });
    }

    if (tour.availability_data?.manual_available_dates && Array.isArray(tour.availability_data.manual_available_dates)) {
      tour.availability_data.manual_available_dates.forEach(d => dates.add(d));
    }

    return Array.from(dates).sort();
  };

  const [availableDates, setAvailableDates] = useState<string[]>(getInitialDates);
  const [isExiting, setIsExiting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const { language } = useLanguage();
  const tr = WINE_EXPERIENCE_TRANSLATIONS[language] || WINE_EXPERIENCE_TRANSLATIONS.en;

  // Fetch latest availability from Supabase on mount to ensure fresh state
  useEffect(() => {
    let isMounted = true;
    const loadFreshAvailability = async () => {
      try {
        const { data, error } = await supabase
          .from('availability')
          .select('date, status')
          .eq('listing_id', tour.id)
          .eq('status', 'available');

        if (!error && data && data.length > 0 && isMounted) {
          const freshDates = Array.from(new Set([...availableDates, ...data.map(d => d.date)])).sort();
          setAvailableDates(freshDates);
        }
      } catch (e) {
        console.error("Error loading fresh availability:", e);
      }
    };

    if (tour.id) {
      loadFreshAvailability();
    }
    return () => { isMounted = false; };
  }, [tour.id]);

  const handleToggleDate = (dateStr: string) => {
    setAvailableDates(prev => {
      if (prev.includes(dateStr)) {
        return prev.filter(d => d !== dateStr);
      } else {
        return [...prev, dateStr].sort();
      }
    });
  };

  const handleSaveInternal = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);

    try {
      const sortedDates = [...availableDates].sort();

      // Build updated schedule array for in-memory / state callbacks
      const existingSchedule = tour.schedule || [];
      const updatedSchedule: TourSchedule[] = sortedDates.map(date => {
        const existingForDate = existingSchedule.find(s => s.date === date);
        return existingForDate || {
          date,
          startTime: '10:00',
          availableSlots: tour.maxParticipants || 10
        };
      });

      // Update tours table updated_at to refresh listing cache, without updating nonexistent 'schedule' column
      try {
        await supabase
          .from('tours')
          .update({ 
            updated_at: new Date().toISOString()
          })
          .eq('id', tour.id);
      } catch (e) {
        // Non-fatal if tours table update fails
        console.warn('Could not update tours updated_at:', e);
      }

      // Sync with availability table (where tour dates are persisted)
      // Delete existing available & manually_blocked entries for this listing
      const { error: deleteError } = await supabase
        .from('availability')
        .delete()
        .eq('listing_id', tour.id)
        .in('status', ['available', 'manually_blocked']);

      if (deleteError) {
        console.error('Error clearing previous availability:', deleteError);
      }

      // Insert new available dates
      if (sortedDates.length > 0) {
        const availabilityPayload = sortedDates.map(date => ({
          listing_id: tour.id,
          date,
          status: 'available'
        }));

        const { error: availError } = await supabase
          .from('availability')
          .insert(availabilityPayload);

        if (availError) {
          console.error('Error inserting availability records:', availError);
          throw availError;
        }
      }

      // Immediate Cache Reset to ensure fresh sync
      localStorage.removeItem('lastFetchTime');

      setSaveSuccess(true);
      setTimeout(() => {
        onSave(tour.id, updatedSchedule);
      }, 300);
    } catch (err: any) {
      console.error('Error saving schedule:', err);
      alert('Failed to save schedule: ' + (err?.message || 'Unknown error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBack = () => {
    setIsExiting(true);
    setTimeout(onBack, 200);
  };

  return (
    <div className={`fixed inset-0 z-[5000] bg-[#0C0C0E] text-white font-sans flex flex-col overflow-hidden ${isExiting ? 'animate-view-close' : 'animate-view-open'}`}>
      {/* Top Bar with Back Button */}
      <div className="pt-8 px-6 flex items-center justify-between z-50">
        <button 
          onClick={handleBack} 
          className="size-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white hover:bg-white/10 transition-all backdrop-blur-md active:scale-95 cursor-pointer"
          title="Back"
        >
          <span className="material-symbols-outlined text-xl">arrow_back</span>
        </button>
      </div>

      {/* CONTENT AREA: Set Your Hosting Schedule */}
      <main className="flex-1 overflow-y-auto no-scrollbar px-6 pt-4 pb-48">
        <div className="max-w-xl mx-auto space-y-8">
          <AvailabilitySelector
            availableDates={availableDates}
            onToggleDate={handleToggleDate}
            title=""
            description=""
          />
        </div>
      </main>

      {/* FOOTER ACTIONS */}
      <div className="fixed bottom-0 left-0 right-0 p-6 pb-8 bg-[#0C0C0E]/95 backdrop-blur-md border-t border-white/5 z-50">
        <div className="max-w-xl mx-auto flex items-center justify-center">
          <button
            onClick={handleSaveInternal}
            disabled={isSubmitting}
            className="w-full h-14 rounded-2xl font-bold text-base bg-white text-black shadow-2xl shadow-white/10 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting ? (
              <div className="size-5 border-2 border-black/30 border-t-black rounded-full animate-spin"></div>
            ) : saveSuccess ? (
              <span className="material-symbols-outlined text-xl text-emerald-600">check</span>
            ) : (
              <span>{tr.saveChanges || 'Save Schedule'}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ManageSlotsView;
