import React, { useState, useEffect, useMemo } from 'react';
import { Tour, TourSchedule } from '../types';
import { supabase } from '../supabase';

interface ManageSlotsViewProps {
  tour: Tour;
  onBack: () => void;
  onSave: (tourId: string, schedule: TourSchedule[]) => void;
}

const ManageSlotsView: React.FC<ManageSlotsViewProps> = ({ tour, onBack, onSave }) => {
  const [schedule, setSchedule] = useState<TourSchedule[]>(tour.schedule || []);
  const [isExiting, setIsExiting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Calendar State
  const [viewingMonth, setViewingMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  const handleBack = () => {
    onBack();
  };

  // --- CALENDAR LOGIC ---
  const daysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
  const firstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

  const calendarDays = useMemo(() => {
    const year = viewingMonth.getFullYear();
    const month = viewingMonth.getMonth();
    const days: any[] = [];
    const totalDays = daysInMonth(year, month);
    const offset = firstDayOfMonth(year, month);

    for (let i = 0; i < offset; i++) {
      days.push(null);
    }

    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const daySlots = schedule.filter(s => s.date === dateStr);
      days.push({
        date: dateStr,
        dayNum: d,
        slotsCount: daySlots.length
      });
    }

    return days;
  }, [viewingMonth, schedule]);

  const changeMonth = (offset: number) => {
    setViewingMonth(new Date(viewingMonth.getFullYear(), viewingMonth.getMonth() + offset, 1));
  };

  // --- SLOT MANAGEMENT ---
  const selectedDaySlots = useMemo(() => {
    return schedule.filter(s => s.date === selectedDate);
  }, [schedule, selectedDate]);

  const addSlot = () => {
    const newSlot: TourSchedule = {
      date: selectedDate,
      startTime: '10:00',
      availableSlots: tour.maxParticipants
    };
    setSchedule([...schedule, newSlot]);
  };

  const updateSlot = (indexInDay: number, field: keyof TourSchedule, value: any) => {
    // Find the actual index in the full schedule array by filtering for current date
    const daySlotIndices: number[] = [];
    schedule.forEach((s, idx) => {
        if(s.date === selectedDate) daySlotIndices.push(idx);
    });
    
    const actualIndex = daySlotIndices[indexInDay];

    if (actualIndex === undefined) return;

    const newSchedule = [...schedule];
    newSchedule[actualIndex] = { ...newSchedule[actualIndex], [field]: value };
    setSchedule(newSchedule);
  };

  const removeSlot = (indexInDay: number) => {
    const daySlotIndices: number[] = [];
    schedule.forEach((s, idx) => {
        if(s.date === selectedDate) daySlotIndices.push(idx);
    });
    
    const actualIndex = daySlotIndices[indexInDay];

    if (actualIndex === undefined) return;
    setSchedule(schedule.filter((_, i) => i !== actualIndex));
  };

  const handleSaveInternal = async () => {
    setIsSubmitting(true);
    const sorted = [...schedule].sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
    
    const { error } = await supabase
      .from('tours')
      .update({ schedule: sorted })
      .eq('id', tour.id);

    if (!error) {
      // Sync with availability table
      // Mark all dates that have at least one slot as 'available'
      const datesToOpen = [...new Set(sorted.map(s => s.date))];
      
      if (datesToOpen.length > 0) {
          // Clear current available/manually_blocked entries to re-sync
          await supabase.from('availability')
            .delete()
            .eq('listing_id', tour.id)
            .in('status', ['available', 'manually_blocked']);

          const availabilityPayload = datesToOpen.map(date => ({
              listing_id: tour.id,
              date,
              status: 'available'
          }));

          await supabase.from('availability').insert(availabilityPayload);
      }

      onSave(tour.id, sorted);
    } else {
      alert("Error: " + error.message);
    }
    setIsSubmitting(false);
  };

  const monthYearLabel = viewingMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const selectedDayLabel = new Date(selectedDate).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

  return (
    <div className={`fixed inset-0 z-[5000] bg-[#0C0C0E] text-white font-sans flex flex-col ${isExiting ? 'animate-view-close' : 'animate-view-open'}`}>
      
      {/* Header */}
      <header className="pt-14 px-6 pb-6 bg-[#0C0C0E] border-b border-white/5 flex items-center justify-between sticky top-0 z-[5010] shrink-0">
        <div className="flex items-center gap-4">
          <button 
            onClick={handleBack} 
            className="size-10 rounded-xl bg-[#1C1C1E] border border-white/5 flex items-center justify-center text-zinc-400 active:scale-90 transition-all hover:bg-white/5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-lg">arrow_back</span>
          </button>
          <div>
            <h1 className="text-xl font-black text-white tracking-tight">Manage Dates</h1>
            <div className="flex items-center gap-2 mt-0.5">
               <div className="size-4 rounded overflow-hidden">
                  <img src={tour.image} className="w-full h-full object-cover" />
               </div>
               <p className="text-[9px] font-black uppercase tracking-widest text-zinc-500 truncate max-w-[150px]">{tour.title}</p>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto no-scrollbar px-6 pt-8 space-y-10 pb-32">
        {/* CALENDAR SECTION */}
        <section className="bg-[#161618] border border-white/5 rounded-[2.5rem] p-6 shadow-xl">
            <div className="flex justify-between items-center mb-8">
                <button onClick={() => changeMonth(-1)} className="size-10 rounded-full flex items-center justify-center text-zinc-500 hover:text-white transition-colors">
                    <span className="material-symbols-outlined">chevron_left</span>
                </button>
                <h2 className="text-sm font-black uppercase tracking-[0.2em]">{monthYearLabel}</h2>
                <button onClick={() => changeMonth(1)} className="size-10 rounded-full flex items-center justify-center text-zinc-500 hover:text-white transition-colors">
                    <span className="material-symbols-outlined">chevron_right</span>
                </button>
            </div>

            <div className="grid grid-cols-7 mb-4">
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(day => (
                    <div key={day} className="text-center text-[9px] font-black text-zinc-600 py-2">{day}</div>
                ))}
            </div>

            <div className="grid grid-cols-7 gap-y-4">
                {calendarDays.map((day, idx) => {
                    if (!day) return <div key={`empty-${idx}`} />;
                    const isSelected = day.date === selectedDate;
                    const isToday = day.date === new Date().toISOString().split('T')[0];
                    const hasSlots = day.slotsCount > 0;
                    
                    return (
                        <button 
                            key={day.date}
                            onClick={() => setSelectedDate(day.date)}
                            className="flex flex-col items-center relative py-1"
                        >
                            <div className={`size-9 rounded-full flex items-center justify-center text-xs font-black transition-all ${
                                isSelected ? 'bg-primary text-white shadow-lg shadow-primary/30 scale-110' : 
                                isToday ? 'text-primary border border-primary/30' : 'text-zinc-500 hover:text-white'
                            }`}>
                                {day.dayNum}
                            </div>
                            {hasSlots && !isSelected && (
                                <div className="absolute bottom-0 size-1 bg-[#297a76] rounded-full"></div>
                            )}
                        </button>
                    );
                })}
            </div>
        </section>

        {/* DAILY SLOTS SECTION */}
        <section className="animate-view-open">
            <div className="flex justify-between items-end mb-6 px-1">
                <div>
                    <h3 className="text-lg font-black text-white">{selectedDayLabel}</h3>
                    <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mt-0.5">
                        {selectedDaySlots.length} {selectedDaySlots.length === 1 ? 'Slot' : 'Slots'} Configured
                    </p>
                </div>
                <button 
                    onClick={addSlot}
                    className="flex items-center gap-1.5 text-primary text-[10px] font-black uppercase tracking-widest hover:text-white transition-colors"
                >
                    <span className="material-symbols-outlined text-sm font-black">add_circle</span>
                    Add Slot
                </button>
            </div>

            <div className="space-y-4">
                {selectedDaySlots.length > 0 ? selectedDaySlots.map((slot, idx) => (
                    <div key={`${selectedDate}-${idx}`} className="bg-[#161618] border border-white/5 p-5 rounded-[2rem] shadow-xl relative animate-view-open group">
                        <div className="flex justify-between items-center mb-5">
                            <div className="flex items-center gap-3">
                                <div className="size-10 rounded-xl bg-zinc-900 border border-white/5 flex items-center justify-center text-primary">
                                    <span className="material-symbols-outlined text-lg">schedule</span>
                                </div>
                                <input 
                                    type="time" 
                                    value={slot.startTime} 
                                    onChange={(e) => updateSlot(idx, 'startTime', e.target.value)}
                                    className="bg-transparent border-none p-0 text-sm font-black text-white focus:ring-0 w-24"
                                />
                            </div>
                            <button 
                                onClick={() => removeSlot(idx)}
                                className="size-8 rounded-lg text-zinc-600 hover:text-red-500 transition-colors flex items-center justify-center"
                            >
                                <span className="material-symbols-outlined text-lg">delete</span>
                            </button>
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between items-center px-1">
                                <label className="text-[9px] font-black text-zinc-500 uppercase tracking-widest">Capacity</label>
                                <span className="text-[10px] font-black text-primary bg-primary/10 px-2 py-0.5 rounded-md border border-primary/20">{slot.availableSlots} Pax</span>
                            </div>
                            <input 
                                type="range"
                                min="1"
                                max={tour.maxParticipants}
                                value={slot.availableSlots}
                                onChange={(e) => updateSlot(idx, 'availableSlots', parseInt(e.target.value))}
                                className="w-full accent-primary h-1.5 bg-zinc-900 rounded-lg appearance-none cursor-pointer"
                            />
                        </div>
                    </div>
                )) : (
                    <div 
                        onClick={addSlot}
                        className="py-16 text-center flex flex-col items-center border-2 border-dashed border-white/5 rounded-[2.5rem] cursor-pointer hover:border-primary/30 transition-all group"
                    >
                        <div className="size-14 rounded-full bg-zinc-900 border border-white/5 flex items-center justify-center text-zinc-700 mb-4 group-hover:text-primary transition-colors">
                            <span className="material-symbols-outlined text-3xl">add_task</span>
                        </div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-zinc-600 group-hover:text-zinc-400">No slots set for this day</p>
                    </div>
                )}
            </div>
        </section>
      </main>

      {/* Footer Action */}
      <div className="fixed bottom-0 left-0 right-0 p-6 bg-[#0C0C0E]/95 backdrop-blur-md border-t border-white/5 z-[5010]">
        <button 
            onClick={handleSaveInternal}
            disabled={isSubmitting}
            className="w-full h-16 bg-primary text-white rounded-[1.5rem] font-black uppercase tracking-[0.15em] shadow-2xl shadow-primary/30 active:scale-95 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
        >
            {isSubmitting ? (
                <div className="size-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            ) : (
                <>
                    <span className="text-[13px]">Update Calendar</span>
                    <span className="material-symbols-outlined text-lg">calendar_add_on</span>
                </>
            )}
        </button>
      </div>
    </div>
  );
};

export default ManageSlotsView;