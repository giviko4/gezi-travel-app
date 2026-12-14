import React, { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { Booking, Tour, BusinessSpot } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isBefore, addHours, startOfDay, addMonths, subMonths } from 'date-fns';

interface RescheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  booking: Booking | null;
  onSendRequest: (bookingId: string, proposedDate: string, proposedTime: string) => Promise<void>;
  tours: Tour[];
  partners: BusinessSpot[];
}

export const RescheduleModal: React.FC<RescheduleModalProps> = ({
  isOpen,
  onClose,
  booking,
  onSendRequest,
  tours,
  partners
}) => {
  const { t, language } = useLanguage();
  const locale = language === 'ka' ? 'ka-GE' : language === 'ru' ? 'ru-RU' : 'en-US';

  const [availableDates, setAvailableDates] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedTime, setSelectedTime] = useState<string>('10:00');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [viewingMonth, setViewingMonth] = useState<Date>(new Date());

  // Available times for slots (hardcoded array of times or customizable)
  const timeSlots = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'];

  // Fetch host available dates from supabase
  useEffect(() => {
    if (isOpen && booking) {
      const fetchAvailability = async () => {
        setIsLoading(true);
        const listingId = booking.tourId || (booking as any).tour_id || booking.businessSpotId || (booking as any).business_spot_id;
        
        let dbDates: string[] = [];
        if (listingId) {
          const { data, error } = await supabase
            .from('availability')
            .select('date')
            .eq('listing_id', listingId)
            .eq('status', 'available');
          
          if (!error && data && data.length > 0) {
            dbDates = data.map(d => d.date);
          }
        }

        // Extremely robust: generate next 60 days as fallback if no availability is explicit
        if (dbDates.length === 0) {
          const fallbackList: string[] = [];
          const todayObj = new Date();
          for (let i = 1; i <= 60; i++) {
            const nextDay = new Date(todayObj.getTime() + i * 24 * 60 * 60 * 1000);
            fallbackList.push(nextDay.toISOString().split('T')[0]);
          }
          setAvailableDates(fallbackList);
        } else {
          setAvailableDates(dbDates);
        }
        
        // Default selected date to booking date if possible, otherwise first available
        if (booking.date) {
          const currentBDate = new Date(booking.date);
          if (currentBDate > new Date()) {
            setSelectedDate(currentBDate);
          }
        }
        if (booking.time) {
          setSelectedTime(booking.time);
        }
        setIsLoading(false);
      };
      fetchAvailability();
    }
  }, [isOpen, booking]);

  if (!isOpen || !booking) return null;

  // Calendar logic helper
  const firstDayOfMonth = startOfMonth(viewingMonth);
  const lastDayOfMonth = endOfMonth(viewingMonth);
  const daysInMonth = eachDayOfInterval({ start: firstDayOfMonth, end: lastDayOfMonth });

  const handlePrevMonth = () => setViewingMonth(prev => subMonths(prev, 1));
  const handleNextMonth = () => setViewingMonth(prev => addMonths(prev, 1));

  const handleDateSelect = (day: Date) => {
    setSelectedDate(day);
  };

  const handleSubmit = async () => {
    if (!selectedDate) return;
    setIsSubmitting(true);
    const dateStr = format(selectedDate, 'yyyy-MM-dd');
    await onSendRequest(booking.id, dateStr, selectedTime);
    setIsSubmitting(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[6500] flex items-end sm:items-center justify-center pointer-events-none">
      
      {/* Backdrop */}
      <div 
        onClick={onClose}
        className="absolute inset-0 bg-[#0C0C0E]/90 backdrop-blur-sm transition-opacity duration-300 pointer-events-auto"
      ></div>

      {/* Container */}
      <div className="bg-[#141416] w-full max-h-[90vh] sm:max-w-md rounded-t-[2.5rem] sm:rounded-[2.5rem] border border-white/10 relative overflow-hidden flex flex-col pointer-events-auto shadow-2xl animate-view-open">
        
        {/* Header */}
        <div className="flex justify-between items-center px-6 py-5 border-b border-white/5">
          <span className="text-xs font-black text-zinc-500 uppercase tracking-[0.2em]">
            Reschedule Booking
          </span>
          <button 
            onClick={onClose}
            className="size-8 rounded-full bg-white/5 flex items-center justify-center text-white active:scale-95 transition-all"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 no-scrollbar">
          
          <div className="text-center">
            <h2 className="text-lg font-black text-white leading-tight">{booking.title}</h2>
            <p className="text-xs text-zinc-400 mt-1">
              Move your reservation from <strong className="text-zinc-200">{booking.date} @ {booking.time}</strong>
            </p>
          </div>

          {/* Calendar Header */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">
                Host Availability Calendar
              </span>
              <div className="flex items-center gap-2">
                <button 
                  onClick={handlePrevMonth}
                  className="size-8 rounded-xl bg-white/5 flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all text-white"
                >
                  <span className="material-symbols-outlined text-lg">chevron_left</span>
                </button>
                <span className="text-xs font-bold text-white min-w-[5rem] text-center">
                  {viewingMonth.toLocaleDateString(locale, { month: 'long', year: 'numeric' })}
                </span>
                <button 
                  onClick={handleNextMonth}
                  className="size-8 rounded-xl bg-white/5 flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all text-white"
                >
                  <span className="material-symbols-outlined text-lg">chevron_right</span>
                </button>
              </div>
            </div>

            {/* Days Grid Grid Layout */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                <span key={i} className="text-[10px] font-bold text-zinc-500 py-1">{d}</span>
              ))}

              {Array.from({ length: firstDayOfMonth.getDay() }).map((_, idx) => (
                <div key={`empty-${idx}`} />
              ))}

              {daysInMonth.map((day, idx) => {
                const dateStr = format(day, 'yyyy-MM-dd');
                const isPast = isBefore(startOfDay(day), startOfDay(new Date()));
                const isAvailable = availableDates.includes(dateStr);
                const isSelected = selectedDate && isSameDay(day, selectedDate);
                const isDisabled = isPast || !isAvailable;

                return (
                  <button
                    key={idx}
                    disabled={isDisabled}
                    onClick={() => handleDateSelect(day)}
                    className={`
                      aspect-square rounded-full flex items-center justify-center text-xs font-semibold relative transition-all
                      ${isDisabled ? 'text-zinc-600 cursor-not-allowed opacity-30' : 'text-white hover:bg-white/15'}
                      ${isSelected ? 'bg-zinc-100 !text-black !font-black scale-90' : ''}
                      ${isAvailable && !isSelected && !isDisabled ? 'border border-white/20' : ''}
                    `}
                  >
                    {format(day, 'd')}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Time Picker */}
          {selectedDate && (
            <div className="space-y-3">
              <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest block">
                Select Time
              </span>
              <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                {timeSlots.map((ts) => (
                  <button
                    key={ts}
                    onClick={() => setSelectedTime(ts)}
                    className={`
                      px-4 py-2 text-xs rounded-xl border font-bold transition-all shrink-0
                      ${selectedTime === ts 
                        ? 'bg-zinc-100 border-zinc-100 text-black' 
                        : 'bg-transparent border-white/10 text-zinc-400 hover:border-white/20'
                      }
                    `}
                  >
                    {ts}
                  </button>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Action Button Footer */}
        <div className="p-6 border-t border-white/5 bg-[#141416] flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-4 border border-white/10 hover:border-white/20 text-zinc-400 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!selectedDate || isSubmitting}
            className="flex-1 py-4 bg-white text-zinc-900 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] transition-all hover:bg-white/90 disabled:opacity-50"
          >
            {isSubmitting ? 'Sending...' : 'Send Request'}
          </button>
        </div>

      </div>
    </div>
  );
};
