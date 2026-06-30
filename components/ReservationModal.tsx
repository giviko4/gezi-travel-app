
import React, { useState, useEffect } from 'react';
import BookingCalendar from './BookingCalendar';
import { PaperPlaneTilt } from "@phosphor-icons/react";
import { BusinessCategory, BusinessType } from '../types';

interface ReservationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (date: string, time: string, guests: number, notes: string, location?: string, specialRequests?: string[], customRequest?: string) => void;
  businessName: string;
  type: BusinessType | BusinessCategory | 'Transport';
  maxGuests?: number;
  initialValues?: {
    date: string;
    time: string;
    guests: number;
    notes: string;
    location?: string;
    specialRequests?: string[];
    customRequest?: string;
  } | null;
  isEditing?: boolean;
  specialRequestsConfig?: {
    allowedOptions: string[];
    acceptsCustomRequests: boolean;
  };
  availabilityData?: {
    available_daily: boolean;
    manual_available_dates?: string[];
    shift_start: string;
    shift_end: string;
  };
}

const ReservationModal: React.FC<ReservationModalProps> = ({ 
  isOpen, onClose, onSubmit, businessName, type, maxGuests = 20, initialValues, isEditing = false, specialRequestsConfig, availabilityData 
}) => {
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState('19:00');
  const [guests, setGuests] = useState(2);
  const [notes, setNotes] = useState('');
  const [location, setLocation] = useState(''); // New Field
  const [selectedRequests, setSelectedRequests] = useState<string[]>([]);
  const [customRequestText, setCustomRequestText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load initial values when modal opens or initialValues change
  useEffect(() => {
    if (isOpen) {
        if (initialValues) {
            setDate(initialValues.date);
            setTime(initialValues.time);
            setGuests(initialValues.guests);
            setNotes(initialValues.notes);
            setLocation(initialValues.location || '');
            setSelectedRequests(initialValues.specialRequests || []);
            setCustomRequestText(initialValues.customRequest || '');
        } else {
            // Reset to defaults if new creation
            setDate(new Date().toISOString().split('T')[0]);
            setTime('12:00');
            setGuests(2);
            setNotes('');
            setLocation('');
            setSelectedRequests([]);
            setCustomRequestText('');
        }
    }
  }, [isOpen, initialValues]);

  if (!isOpen) return null;

  const isDining = type === 'Food & Drink' || type === 'Restaurant' || type === 'Bar';
  const isTransport = type === 'Transport' || type === 'Transport Company';
  const isOtherSelected = selectedRequests.includes('Other');

  // Availability Checks
  const isDateAvailable = !availabilityData || availabilityData.available_daily || (availabilityData.manual_available_dates?.includes(date));
  
  const isTimeWithinShift = () => {
    if (!availabilityData) return true;
    const { shift_start, shift_end } = availabilityData;
    return time >= shift_start && time <= shift_end;
  };

  const isShiftValid = isTimeWithinShift();
  const isSubmitDisabled = isSubmitting || (isOtherSelected && !customRequestText.trim()) || !isDateAvailable || !isShiftValid;

  const handleSubmit = () => {
    if (!isDateAvailable || !isShiftValid) return;
    setIsSubmitting(true);
    // Simulate network delay for UX
    setTimeout(() => {
        onSubmit(date, time, guests, notes, location, selectedRequests, customRequestText);
        setIsSubmitting(false);
        onClose();
    }, 800);
  };

  let calAvailableDates: Date[] | undefined = undefined;
  if (availabilityData && !availabilityData.available_daily && availabilityData.manual_available_dates) {
    calAvailableDates = availabilityData.manual_available_dates.map(d => new Date(d));
  }

  return (
    <div className="fixed inset-0 z-[6000] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-6 animate-view-open">
      <div className="bg-surface-dark border border-black/5 dark:border-white/10 w-full sm:max-w-sm rounded-[2.5rem] p-6 shadow-2xl relative overflow-hidden transition-colors duration-300 max-h-[90vh] overflow-y-auto no-scrollbar">
        
        {/* Decorative Background */}
        <div className="absolute top-0 right-0 size-32 bg-primary/20 blur-[60px] rounded-full pointer-events-none"></div>

        <div className="flex justify-between items-center mb-6 relative z-10">
            <div>
                <h3 className="text-xl font-black text-zinc-900 dark:text-white">
                    {isEditing ? 'Edit Request' : (isDining ? 'Table Reservation' : (isTransport ? 'Create Job' : 'Booking Request'))}
                </h3>
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">{businessName}</p>
            </div>
            <button onClick={onClose} className="size-8 rounded-full bg-black/5 dark:bg-white/5 flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:bg-black/10 dark:hover:text-white transition-colors">
                <span className="material-symbols-outlined text-lg">close</span>
            </button>
        </div>

        <div className="space-y-5 relative z-10">
            {/* Date Selection */}
            <div className="space-y-2">
                <div className="flex justify-between items-center px-1">
                    <label className="text-[9px] font-black uppercase tracking-widest text-zinc-500">Date</label>
                    {!isDateAvailable && (
                        <span className="text-[9px] font-bold text-red-500 uppercase tracking-tight">Date Unavailable</span>
                    )}
                </div>
                {/* Visual Calendar replacing raw input */}
                <BookingCalendar 
                    startDate={date ? new Date(date) : null}
                    endDate={null}
                    onChange={(start) => {
                        if (start) {
                            // Adjust for timezone offset
                            const adjustedDate = new Date(start.getTime() - start.getTimezoneOffset() * 60000);
                            setDate(adjustedDate.toISOString().split('T')[0]);
                        }
                    }}
                    availableDates={calAvailableDates}
                />
            </div>

            {/* Time & Guests Row */}
            <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                    <div className="flex justify-between items-center px-1">
                        <label className="text-[9px] font-black uppercase tracking-widest text-zinc-500">{isDining ? 'Time' : 'Start Time'}</label>
                        {!isShiftValid && (
                            <span className="text-[9px] font-bold text-red-500 uppercase tracking-tight">Outside Shift</span>
                        )}
                    </div>
                    <input 
                        type="time" 
                        value={time}
                        onChange={(e) => setTime(e.target.value)}
                        className={`w-full bg-zinc-100 dark:bg-white/5 border ${!isShiftValid ? 'border-red-500/50' : 'border-zinc-200 dark:border-white/10 focus:border-zinc-900 dark:focus:border-white'} rounded-2xl px-4 py-3.5 text-sm font-bold text-zinc-900 dark:text-white outline-none transition-all`}
                    />
                </div>
                <div className="space-y-2">
                    <label className="text-[9px] font-black uppercase tracking-widest text-zinc-500 ml-1">{isTransport ? 'Passengers' : 'Guests'}</label>
                    <div className="flex items-center bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 rounded-2xl h-[46px] px-1">
                        <button 
                            onClick={() => setGuests(Math.max(1, guests - 1))}
                            className="size-9 flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:text-primary dark:hover:text-white"
                        >
                            <span className="material-symbols-outlined text-sm">remove</span>
                        </button>
                        <span className="flex-1 text-center text-sm font-bold text-zinc-900 dark:text-white">{guests}</span>
                        <button 
                            onClick={() => setGuests(Math.min(maxGuests, guests + 1))}
                            className="size-9 flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:text-primary dark:hover:text-white"
                        >
                            <span className="material-symbols-outlined text-sm">add</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Location Field (Visible for Transport) */}
            {(isTransport || type === 'Experience') && (
                <div className="space-y-2">
                    <label className="text-[9px] font-black uppercase tracking-widest text-zinc-500 ml-1">
                        {isTransport ? 'Pickup Address' : 'Meeting Point'}
                    </label>
                    <div className="relative">
                        <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500 text-lg">pin_drop</span>
                        <input 
                            type="text"
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                            placeholder={isTransport ? "e.g. Airport or Hotel Name" : "Specify location"}
                            className="w-full bg-zinc-100 dark:bg-zinc-900 border border-transparent focus:border-primary/50 dark:border-white/5 rounded-2xl pl-11 pr-4 py-3.5 text-sm font-bold text-zinc-900 dark:text-white outline-none transition-colors"
                        />
                    </div>
                </div>
            )}

            {/* Special Requests & Dietary (If Configured) */}
            {specialRequestsConfig && (specialRequestsConfig.allowedOptions.length > 0 || specialRequestsConfig.acceptsCustomRequests) && (
                <div className="space-y-3 pt-2 border-t border-zinc-200 dark:border-white/5">
                    <label className="text-[9px] font-black uppercase tracking-widest text-zinc-500 ml-1">Special Requests & Dietary</label>
                    <div className="flex flex-wrap gap-2">
                        {specialRequestsConfig.allowedOptions.map(option => {
                            const isSelected = selectedRequests.includes(option);
                            return (
                                <button
                                    key={option}
                                    onClick={() => {
                                        if (isSelected) {
                                            setSelectedRequests(selectedRequests.filter(r => r !== option));
                                        } else {
                                            setSelectedRequests([...selectedRequests, option]);
                                        }
                                    }}
                                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors border ${isSelected ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white border-zinc-200 dark:border-white shadow-sm' : 'bg-transparent text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700 hover:border-zinc-500 dark:hover:border-zinc-500'}`}
                                >
                                    {option}
                                </button>
                            );
                        })}
                        {specialRequestsConfig.acceptsCustomRequests && (
                            <button
                                onClick={() => {
                                    if (isOtherSelected) {
                                        setSelectedRequests(selectedRequests.filter(r => r !== 'Other'));
                                        setCustomRequestText('');
                                    } else {
                                        setSelectedRequests([...selectedRequests, 'Other']);
                                    }
                                }}
                                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors border ${isOtherSelected ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white border-zinc-200 dark:border-white shadow-sm' : 'bg-transparent text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700 hover:border-zinc-500 dark:hover:border-zinc-500'}`}
                            >
                                Other
                            </button>
                        )}
                    </div>
                    
                    {isOtherSelected && (
                        <div className="mt-2 animate-view-open">
                            <input
                                type="text"
                                value={customRequestText}
                                onChange={(e) => setCustomRequestText(e.target.value)}
                                placeholder="Please specify your special request..."
                                className="w-full bg-zinc-100 dark:bg-zinc-900 border border-transparent focus:border-primary/50 dark:border-white/5 rounded-xl px-4 py-3 text-sm font-medium text-zinc-900 dark:text-white outline-none transition-colors"
                            />
                        </div>
                    )}
                    
                    {!specialRequestsConfig.acceptsCustomRequests && (
                        <p className="text-[10px] text-zinc-500 dark:text-zinc-500 font-medium italic mt-1">
                            This host does not accept custom requests.
                        </p>
                    )}
                </div>
            )}

            {/* Special Request (Legacy/Notes) */}
            <div className="space-y-2">
                <label className="text-[9px] font-black uppercase tracking-widest text-zinc-500 ml-1">
                    {isTransport ? 'Notes / Destination' : 'Additional Notes (Optional)'}
                </label>
                <textarea 
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2}
                    placeholder={isTransport ? "Drop-off location, luggage details..." : "Any other details..."}
                    className="w-full bg-zinc-100 dark:bg-zinc-900 border border-transparent focus:border-primary/50 dark:border-white/5 rounded-2xl p-4 text-xs font-medium text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 outline-none resize-none transition-colors"
                />
            </div>

            {/* Submit Button */}
            <button
                onClick={handleSubmit}
                disabled={isSubmitDisabled}
                className={`w-full h-14 rounded-2xl font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 mt-4 ${isSubmitDisabled ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 cursor-not-allowed' : 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 shadow-sm hover:bg-zinc-50 dark:hover:bg-zinc-800 active:scale-95'}`}
            >
                {isSubmitting ? (
                    <div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                ) : (
                    <>
                        <span>{isEditing ? 'Save Changes' : (isTransport ? 'Publish Job' : 'Reserve')}</span>
                        {isEditing ? (
                            <span className="material-symbols-outlined text-lg">save</span>
                        ) : (
                            <PaperPlaneTilt size={20} weight="fill" />
                        )}
                    </>
                )}
            </button>
            
            {!isTransport && (
                <p className="text-[9px] text-center text-zinc-500 dark:text-zinc-600 font-medium">
                    {isEditing ? 'Updates will be sent immediately.' : 'No immediate charge. Confirmation required.'}
                </p>
            )}
        </div>
      </div>
    </div>
  );
};

export default ReservationModal;
