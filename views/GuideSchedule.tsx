import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { supabase } from '../supabase';
import { Tour, Booking } from '../types';

interface GuideScheduleProps {
  tours: Tour[];
  bookings: Booking[];
  currentUserId: string;
  onTourClick?: (id: string) => void;
  onChatClick?: (id: string) => void;
  onViewDetails?: (booking: Booking) => void;
}

const GuideSchedule: React.FC<GuideScheduleProps> = ({ tours = [], bookings = [], currentUserId, onTourClick, onChatClick, onViewDetails }) => {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  
  // Derive busy dates from props
  const busyDates = React.useMemo(() => {
    const counts: Record<string, number> = {};
    bookings.filter(b => b.guideId === currentUserId && b.status !== 'CANCELLED').forEach(b => {
        counts[b.date] = (counts[b.date] || 0) + 1;
    });
    return counts;
  }, [bookings, currentUserId]);

  // Derive bookings for selected day from props
  const bookingsForDay = React.useMemo(() => {
    return bookings
        .filter(b => b.guideId === currentUserId && b.date === selectedDate && b.status !== 'CANCELLED')
        .sort((a, b) => (a.time || '').localeCompare(b.time || ''))
        .map(b => ({
            ...b,
            id: b.id,
            time: b.time,
            title: b.tours?.title || b.business_spots?.name || b.title || 'Experience',
            guestName: b.user_name || 'Guest',
            guestAvatar: b.profiles?.avatar_url,
            guestsCount: b.guests || 1,
            status: b.status,
            image: b.tours?.image || b.business_spots?.image || b.image || 'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?auto=format&fit=crop&q=80&w=400',
            location: b.tours?.location || b.business_spots?.location || 'Georgia',
            userId: b.user_id
        }));
  }, [bookings, selectedDate, currentUserId]);

  const [loading, setLoading] = useState(false);

  const getWeekDays = () => {
    const days = [];
    const today = new Date();
    // Show 2 weeks
    for (let i = 0; i < 14; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const dateStr = d.toISOString().split('T')[0];
      
      days.push({
        date: dateStr,
        dayName: d.toLocaleDateString('en-US', { weekday: 'short' }),
        dayNum: d.getDate(),
        count: busyDates[dateStr] || 0
      });
    }
    return days;
  };

  const weekDays = getWeekDays();

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white font-sans pb-32 overflow-x-hidden animate-view-open">
      <header className="px-6 pt-14 pb-8">
        <p className="text-zinc-500 text-[10px] font-black uppercase tracking-[0.2em] mb-1">Sommelier Expert</p>
        <h1 className="text-3xl font-black tracking-tight">Calendar</h1>
      </header>

      {/* Horizontal Calendar Strip */}
      <div className="px-6 mb-10 overflow-x-auto no-scrollbar flex gap-4">
        {weekDays.map((day) => (
          <motion.button 
            key={day.date} 
            whileTap={{ scale: 0.95 }}
            onClick={() => setSelectedDate(day.date)}
            className={`flex flex-col items-center justify-center min-w-[70px] h-24 rounded-[1.75rem] border transition-all duration-300 relative ${
              selectedDate === day.date 
              ? 'bg-white border-white text-zinc-950 shadow-2xl shadow-white/30' 
              : 'bg-[#1c1c1e] border-white/5 text-zinc-500'
            }`}
          >
            <span className="text-[9px] font-black uppercase tracking-tighter mb-2 opacity-60">{day.dayName}</span>
            <span className="text-xl font-black">{day.dayNum}</span>
            
            {day.count > 0 && (
              <div className={`absolute bottom-3 size-1.5 rounded-full ${selectedDate === day.date ? 'bg-zinc-950' : 'bg-primary'}`}></div>
            )}
          </motion.button>
        ))}
      </div>

      <div className="px-6 space-y-6">
        <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-black uppercase tracking-widest text-zinc-500">
                {new Date(selectedDate).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            </h3>
            <span className="text-[10px] font-black bg-white/5 px-3 py-1 rounded-full text-zinc-400 capitalize">
                {bookingsForDay.length} {bookingsForDay.length === 1 ? 'Booking' : 'Bookings'}
            </span>
        </div>

        {loading ? (
             <div className="py-20 text-center flex flex-col items-center gap-4">
                 <div className="size-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin"></div>
                 <p className="text-xs font-bold text-zinc-600 uppercase tracking-widest">Finding bookings...</p>
             </div>
        ) : bookingsForDay.length > 0 ? (
          <div className="space-y-6">
            {bookingsForDay.map((booking) => (
              <motion.div 
                key={booking.id} 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                onClick={() => onViewDetails?.(booking)}
                className="relative h-64 rounded-[2.5rem] overflow-hidden group cursor-pointer active:scale-95 transition-all shadow-2xl border border-white/5 bg-zinc-900"
              >
                  <img 
                    src={booking.image} 
                    className="absolute inset-0 size-full object-cover group-hover:scale-110 transition-transform duration-1000 opacity-60 group-hover:opacity-80" 
                    alt={booking.title} 
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent"></div>
                  
                  {/* Top Badges */}
                  <div className="absolute top-6 left-6 right-6 flex items-center justify-between">
                    <div className="bg-white/10 backdrop-blur-md border border-white/20 px-4 py-2 rounded-2xl flex items-center gap-2">
                        <span className="material-symbols-outlined text-sm text-white">schedule</span>
                        <span className="text-sm font-black text-white">{booking.time}</span>
                    </div>

                    <div className={`px-3 py-1.5 rounded-xl border text-[10px] font-black uppercase tracking-widest bg-black/60 backdrop-blur-sm ${
                        booking.status === 'CONFIRMED' || booking.status === 'PAID' 
                        ? 'text-accent-green border-accent-green/30' 
                        : booking.status === 'PENDING'
                        ? 'text-amber-500 border-amber-500/30'
                        : 'text-red-500 border-red-500/30'
                    }`}>
                        {booking.status}
                    </div>
                  </div>
                  
                  {/* Bottom Content */}
                  <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between">
                    <div className="min-w-0 flex-1 pr-4">
                        <p className="text-[10px] font-black text-primary uppercase tracking-[0.2em] mb-1">Upcoming Tasting</p>
                        <h3 className="text-2xl font-black text-white leading-tight mb-1 truncate">{booking.title}</h3>
                        <div className="flex items-center gap-1.5 text-zinc-300">
                            <span className="material-symbols-outlined text-[14px] text-primary">location_on</span>
                            <span className="text-[11px] font-bold truncate opacity-80">{booking.location}</span>
                        </div>
                    </div>
                    
                    {/* Guest Facepile style */}
                    <div className="flex flex-col items-end shrink-0">
                        <div className="flex -space-x-3 mb-2">
                            <div className="size-12 rounded-full border-2 border-zinc-900 bg-zinc-800 overflow-hidden shadow-2xl relative z-10 transition-transform group-hover:scale-110">
                                {booking.guestAvatar ? (
                                    <img src={booking.guestAvatar} className="size-full object-cover" alt={booking.guestName} />
                                ) : (
                                    <div className="size-full flex items-center justify-center text-sm font-black text-primary uppercase bg-zinc-900 text-white">
                                        {booking.guestName.charAt(0)}
                                    </div>
                                )}
                            </div>
                            {booking.guestsCount > 1 && (
                                <div className="size-12 rounded-full border-2 border-zinc-900 bg-zinc-800 flex items-center justify-center relative z-0 shadow-2xl transition-transform group-hover:translate-x-1">
                                    <span className="text-[10px] font-black text-white opacity-80">+{booking.guestsCount - 1}</span>
                                </div>
                            )}
                        </div>
                        <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest group-hover:text-white transition-colors">{booking.guestName.split(' ')[0]}</p>
                    </div>
                  </div>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="py-24 flex flex-col items-center justify-center text-center bg-[#1c1c1e] rounded-[3rem] border border-white/5 px-10">
            <div className="size-20 rounded-full bg-[#0a0a0a] border border-white/5 flex items-center justify-center mb-6 text-zinc-800 shadow-inner">
              <span className="material-symbols-outlined text-4xl">calendar_today</span>
            </div>
            <p className="text-base font-black text-white mb-2">Free Day</p>
            <p className="text-sm font-medium text-zinc-500">You don't have any tastings scheduled for this date.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default GuideSchedule;