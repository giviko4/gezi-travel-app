import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '../supabase';
import { Booking } from '../types';

interface GuideBookingsViewProps {
  currentUserId: string;
  onChatClick: (userId: string) => void;
  onViewDetails?: (booking: Booking) => void;
  bookings: Booking[];
}

type ViewMode = 'list' | 'calendar';
type FilterStatus = 'Today' | 'Upcoming' | 'Completed' | 'Cancelled';

const GuideBookingsView: React.FC<GuideBookingsViewProps> = ({ currentUserId, onChatClick, onViewDetails, bookings: allBookings = [] }) => {
  const [viewMode, setViewMode] = useState<ViewMode>('calendar');
  const [activeFilter, setActiveFilter] = useState<FilterStatus>('Today');
  const [selectedGroup, setSelectedGroup] = useState<any | null>(null);
  
  // Calendar Navigation State
  const [viewingMonth, setViewingMonth] = useState(new Date());
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(new Date().toISOString().split('T')[0]);

  const bookings = useMemo(() => {
    return allBookings
      .filter(b => b.guideId === currentUserId || (b as any).guide_id === currentUserId)
      .map(b => ({
        ...b,
        user_name: b.user_name || (b as any).profiles?.full_name || 'Guest',
        user_avatar: b.user_avatar || (b as any).profiles?.avatar_url,
        user_phone: (b as any).profiles?.phone || b.user_phone,
        user_email: (b as any).profiles?.email || b.user_email,
        title: b.title || (b as any).tours?.title,
        tour_image: b.image || (b as any).tours?.image
      }));
  }, [allBookings, currentUserId]);

  const loading = false;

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
      const dayBookings = bookings.filter(b => b.date === dateStr && b.status !== 'CANCELLED');
      days.push({
        date: dateStr,
        dayNum: d,
        bookingsCount: dayBookings.length
      });
    }

    return days;
  }, [viewingMonth, bookings]);

  const changeMonth = (offset: number) => {
    setViewingMonth(new Date(viewingMonth.getFullYear(), viewingMonth.getMonth() + offset, 1));
  };

  const selectedDayBookings = useMemo(() => {
    return bookings.filter(b => b.date === selectedCalendarDate && b.status !== 'CANCELLED');
  }, [bookings, selectedCalendarDate]);

  // Filtered list for 'list' view mode
  const filteredList = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const rawFiltered = (() => {
      if (activeFilter === 'Today') {
        return bookings.filter(b => b.date === todayStr && b.status !== 'CANCELLED');
      }
      if (activeFilter === 'Upcoming') {
        return bookings.filter(b => b.date > todayStr && b.status !== 'CANCELLED');
      }
      if (activeFilter === 'Completed') {
        return bookings.filter(b => b.status === 'COMPLETED');
      }
      if (activeFilter === 'Cancelled') {
        return bookings.filter(b => b.status === 'CANCELLED');
      }
      return bookings;
    })();

    // Grouping logic for 'Today' only
    if (activeFilter === 'Today') {
      const groups: Record<string, any> = {};
      rawFiltered.forEach(b => {
        const key = b.title || 'Untitled Activity';
        if (!groups[key]) {
          groups[key] = {
            ...b,
            isGroup: true,
            originalBookings: [b],
            totalAmount: b.amount || 0,
            totalGuests: b.guests || 0
          };
        } else {
          groups[key].originalBookings.push(b);
          groups[key].totalAmount += (b.amount || 0);
          groups[key].totalGuests += (b.guests || 0);
        }
      });
      return Object.values(groups);
    }

    return rawFiltered;
  }, [bookings, activeFilter]);

  const monthYearLabel = viewingMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const selectedDayLabel = new Date(selectedCalendarDate).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

  return (
    <div className="bg-[#0C0C0E] min-h-screen text-white pb-32 animate-view-open relative overflow-y-auto no-scrollbar">
      
      {/* Header */}
      <header className="pt-10 px-6 pb-4 bg-[#0C0C0E] border-b border-white/5 flex items-center justify-between sticky top-0 z-[100]">
          <h1 className="text-[25px] font-black tracking-tight text-white">Bookings</h1>
      </header>

      {/* --- CONTENT --- */}
      <main className="px-6">
        {/* List/Calendar Toggle */}
        <div className="bg-[#1C1C1E] p-1 rounded-full border border-white/5 flex items-center my-8 w-full max-w-[360px] mx-auto">
            <button 
                onClick={() => setViewMode('list')}
                className={`flex-1 py-[11px] rounded-full text-[11px] font-black uppercase tracking-widest transition-all duration-300 ${viewMode === 'list' ? 'bg-white text-zinc-900 shadow-xl scale-[1.01]' : 'text-zinc-500'}`}
            >
                List
            </button>
            <button 
                onClick={() => setViewMode('calendar')}
                className={`flex-1 py-[11px] rounded-full text-[11px] font-black uppercase tracking-widest transition-all duration-300 ${viewMode === 'calendar' ? 'bg-white text-zinc-900 shadow-xl scale-[1.01]' : 'text-zinc-500'}`}
            >
                Calendar
            </button>
        </div>
        {loading ? (
            <div className="flex justify-center py-20">
               <div className="size-8 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            </div>
        ) : (
            <>
                {/* CALENDAR VIEW GRID */}
                {viewMode === 'calendar' && (
                    <div className="animate-view-open space-y-12">
                        {/* Month Selector */}
                        <div className="flex justify-between items-center px-2">
                            <button onClick={() => changeMonth(-1)} className="p-2 text-zinc-400 hover:text-white transition-colors">
                                <span className="material-symbols-outlined">chevron_left</span>
                            </button>
                            <h2 className="text-xl font-black tracking-tight">{monthYearLabel}</h2>
                            <button onClick={() => changeMonth(1)} className="p-2 text-zinc-400 hover:text-white transition-colors">
                                <span className="material-symbols-outlined">chevron_right</span>
                            </button>
                        </div>

                        {/* Weekday Labels */}
                        <div className="grid grid-cols-7 px-2">
                            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, index) => (
                                <div key={`${day}-${index}`} className="text-center text-[10px] font-black text-zinc-600 py-2">{day}</div>
                            ))}
                        </div>

                        {/* Calendar Grid */}
                        <div className="grid grid-cols-7 gap-y-6">
                            {calendarDays.map((day, idx) => {
                                if (!day) return <div key={`empty-${idx}`} />;
                                const isSelected = day.date === selectedCalendarDate;
                                const isToday = day.date === new Date().toISOString().split('T')[0];
                                
                                return (
                                    <button 
                                        key={day.date}
                                        onClick={() => setSelectedCalendarDate(day.date)}
                                        className="flex flex-col items-center relative group"
                                    >
                                        <div className={`size-10 rounded-full flex items-center justify-center text-sm font-black transition-all ${
                                            isSelected ? 'bg-white text-zinc-900 shadow-lg shadow-white/30 scale-110' : 
                                            isToday ? 'text-white border border-white/30' : 'text-zinc-400 hover:text-white'
                                        }`}>
                                            {day.dayNum}
                                        </div>
                                        {day.bookingsCount > 0 && !isSelected && (
                                            <div className="flex flex-col items-center absolute -bottom-3">
                                                <div className="size-1.5 bg-white rounded-full shadow-[0_0_8px_rgba(255,255,255,0.8)]"></div>
                                            </div>
                                        )}
                                    </button>
                                );
                            })}
                        </div>

                        {/* DAILY SCHEDULE SECTION (Now part of regular scroll flow) */}
                        <section className="animate-view-open pt-8 border-t border-white/5">
                            <div className="flex justify-between items-end mb-8">
                                <div>
                                    <h3 className="text-2xl font-black text-white leading-tight">{selectedDayLabel}</h3>
                                    <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mt-1">
                                        {selectedDayBookings.length} {selectedDayBookings.length === 1 ? 'Tour Scheduled' : 'Tours Scheduled'}
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-4">
                                {selectedDayBookings.length > 0 ? selectedDayBookings.map(b => (
                                    <div key={b.id} onClick={() => onViewDetails?.(b)} className="bg-[#161618] p-5 rounded-[2rem] border border-white/5 flex gap-6 items-center group active:scale-[0.98] transition-all">
                                        <div className="flex flex-col items-center justify-center min-w-[70px] border-r border-white/5 pr-4">
                                            <span className="text-sm font-black text-white">{b.time}</span>
                                            <span className="text-[8px] font-black text-zinc-600 uppercase tracking-widest mt-0.5">Start</span>
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex justify-between items-start mb-2">
                                                <h4 className="text-sm font-bold text-white leading-tight line-clamp-1 group-hover:text-zinc-400 transition-colors">{b.title}</h4>
                                                <span className={`px-2 py-0.5 rounded-lg text-[8px] font-black uppercase tracking-widest border shrink-0 ml-2 ${
                                                    b.status === 'CONFIRMED' || b.status === 'PAID' ? 'bg-white/10 border-white/20 text-white' : 
                                                    'bg-orange-500/10 border-orange-500/20 text-orange-500'
                                                }`}>
                                                    {b.status}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-4">
                                                <div className="flex items-center gap-1.5 text-zinc-500">
                                                    <span className="material-symbols-outlined text-sm">group</span>
                                                    <span className="text-[10px] font-bold">{b.guests} Guests</span>
                                                </div>
                                                <div className="flex items-center gap-1.5 text-zinc-500">
                                                    <span className="material-symbols-outlined text-sm">schedule</span>
                                                    <span className="text-[10px] font-bold">2.5 hrs</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )) : (
                                    <div className="py-20 text-center flex flex-col items-center border border-dashed border-white/5 rounded-[2.5rem]">
                                        <div className="size-16 rounded-full bg-[#161618] border border-white/5 flex items-center justify-center text-zinc-800 mb-4">
                                            <span className="material-symbols-outlined text-3xl">event_available</span>
                                        </div>
                                        <p className="text-xs font-black uppercase tracking-widest text-zinc-600">No tours booked for this day</p>
                                    </div>
                                )}
                            </div>
                        </section>
                    </div>
                )}

                {/* LIST VIEW */}
                {viewMode === 'list' && (
                    <div className="animate-view-open pb-20">
                        {/* Filter Tabs */}
                        <div className="bg-[#1C1C1E] p-1 rounded-full border border-white/5 flex items-center mb-8 w-full overflow-x-auto hide-scrollbar scroll-smooth">
                            {(['Today', 'Upcoming', 'Completed', 'Cancelled'] as FilterStatus[]).map(filter => (
                                <button
                                    key={filter}
                                    onClick={() => setActiveFilter(filter)}
                                    className={`flex-1 min-w-min whitespace-nowrap py-[11px] px-4 rounded-full text-[10px] font-black uppercase tracking-widest transition-all duration-300 ${
                                        activeFilter === filter ? 'bg-white text-zinc-900 shadow-xl scale-[1.01]' : 'text-zinc-500 hover:text-white hover:bg-white/5'
                                    }`}
                                >
                                    {filter}
                                </button>
                            ))}
                        </div>

                        <div className="flex flex-col">
                            {filteredList.length === 0 ? (
                                <div className="py-24 text-center opacity-30 border-2 border-dashed border-white/5 rounded-[2.5rem]">
                                    <p className="text-xs font-bold uppercase tracking-widest text-zinc-500">No {activeFilter.toLowerCase()} bookings</p>
                                </div>
                            ) : (
                                filteredList.map((booking) => (
                                    <BookingCard 
                                        key={booking.id} 
                                        booking={booking} 
                                        onOpenChat={onChatClick} 
                                        onViewDetails={onViewDetails} 
                                        onGroupClick={setSelectedGroup}
                                    />
                                ))
                            )}
                        </div>
                    </div>
                )}
            </>
        )}
      </main>

      {/* --- TODAY'S GUESTS SHEET --- */}
      {selectedGroup && (
        <div className="fixed inset-0 z-[1000] flex items-end justify-center px-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
            <div className="w-full max-w-lg bg-[#161618] rounded-t-[3rem] p-8 shadow-2xl animate-in slide-in-from-bottom duration-500 max-h-[85vh] overflow-hidden flex flex-col">
                {/* Header */}
                <div className="flex justify-between items-center mb-8 shrink-0">
                    <div>
                        <h2 className="text-2xl font-black text-white">Today's Guests</h2>
                        <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mt-1">
                            {selectedGroup.title} • {selectedGroup.originalBookings.length} Bookings
                        </p>
                    </div>
                    <button 
                        onClick={() => setSelectedGroup(null)}
                        className="size-12 rounded-full bg-zinc-900 border border-white/5 flex items-center justify-center text-zinc-400"
                    >
                        <span className="material-symbols-outlined">close</span>
                    </button>
                </div>

                {/* Guest List */}
                <div className="flex-1 overflow-y-auto no-scrollbar space-y-4 pb-12">
                    {selectedGroup.originalBookings.map((b: any) => (
                        <div key={b.id} className="bg-zinc-900/50 p-6 rounded-[2rem] border border-white/5">
                            <div className="flex items-center justify-between mb-6">
                                <div className="flex items-center gap-4">
                                    <div className="size-12 rounded-full overflow-hidden bg-zinc-800 border-2 border-white/5 flex shrink-0 items-center justify-center text-white font-black">
                                        {b.user_avatar ? (
                                            <img src={b.user_avatar} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
                                        ) : b.user_name?.charAt(0)}
                                    </div>
                                    <div className="flex flex-col gap-1">
                                        <div className="flex items-center gap-2">
                                            <span className="text-[15px] font-bold text-white">{b.user_name}</span>
                                            <div className={`size-1.5 rounded-full ${
                                                b.status === 'CONFIRMED' || b.status === 'PAID' ? 'bg-zinc-400' : 'bg-orange-500'
                                            }`} />
                                        </div>
                                        <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">{b.status}</span>
                                    </div>
                                </div>
                                <button 
                                    onClick={() => onChatClick(b.user_id)}
                                    className="size-10 rounded-full bg-zinc-800 border border-white/5 flex items-center justify-center text-zinc-400 hover:text-white transition-colors"
                                >
                                    <span className="material-symbols-outlined text-[18px]">chat</span>
                                </button>
                            </div>
                            
                            <button 
                                onClick={() => {
                                    setSelectedGroup(null);
                                    onViewDetails?.(b);
                                }}
                                className="w-full py-4 rounded-2xl bg-white/5 border border-white/10 text-[11px] font-black text-white uppercase tracking-widest hover:bg-white/10 transition-all flex items-center justify-center gap-2"
                            >
                                <span className="material-symbols-outlined text-sm">info</span>
                                Reservation Details
                            </button>
                        </div>
                    ))}
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

// --- SUB-COMPONENT: BOOKING CARD (Standard List View) ---
interface BookingCardProps {
    booking: any;
    onOpenChat: (id: string) => void;
    onViewDetails?: (b: any) => void;
    onGroupClick?: (group: any) => void;
}

const BookingCard: React.FC<BookingCardProps> = ({ booking, onOpenChat, onViewDetails, onGroupClick }) => {
    const isGroup = booking.isGroup;
    const dateObj = new Date(booking.date);
    const day = dateObj.getDate();
    const month = dateObj.toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
    
    const getStatusColor = (status: string) => {
        if (status === 'CONFIRMED' || status === 'PAID') return 'bg-zinc-400 shadow-[0_0_8px_rgba(255,255,255,0.2)]';
        if (status === 'PENDING' || status === 'OFFERED') return 'bg-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.5)]';
        return 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]';
    };

    if (isGroup) {
        return (
            <div 
                className="relative h-48 w-full rounded-[2.5rem] overflow-hidden mb-6 group cursor-pointer active:scale-[0.98] transition-all shadow-2xl"
                onClick={() => onGroupClick?.(booking)}
            >
                {/* Background Image */}
                <img 
                    src={booking.tour_image || 'https://images.unsplash.com/photo-1543412849-c434573e98cc?auto=format&fit=crop&q=80'} 
                    alt={booking.title}
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000"
                    referrerPolicy="no-referrer"
                />
                
                {/* Dynamic Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-transparent group-hover:via-black/50 transition-all" />
                <div className="absolute inset-0 bg-black/10 group-hover:bg-black/0 transition-all" />

                {/* Content */}
                <div className="absolute inset-0 p-8 flex flex-col justify-end">
                    <div className="flex justify-between items-end">
                        <div className="flex flex-col gap-4">
                            <h3 className="text-2xl font-black text-white leading-none tracking-tight">
                                {booking.title}
                            </h3>
                            
                            {/* Facepile */}
                            <div className="flex -space-x-3 items-center">
                                {booking.originalBookings.slice(0, 4).map((ob: any, i: number) => (
                                    <div key={ob.id} className="size-9 rounded-full border-2 border-[#0C0C0E] overflow-hidden bg-zinc-800 shadow-lg">
                                        {ob.user_avatar ? (
                                            <img src={ob.user_avatar} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
                                        ) : (
                                            <div className="size-full flex items-center justify-center text-[11px] font-black text-white">
                                                {ob.user_name?.charAt(0)}
                                            </div>
                                        )}
                                    </div>
                                ))}
                                {booking.originalBookings.length > 4 && (
                                    <div className="size-9 rounded-full border-2 border-[#0C0C0E] bg-zinc-800 flex items-center justify-center text-[10px] font-black text-white shadow-lg">
                                        +{booking.originalBookings.length - 4}
                                    </div>
                                )}
                            </div>
                        </div>
                        
                        <div className="flex flex-col items-end gap-3">
                             <div className="px-4 py-2 rounded-full bg-white/10 backdrop-blur-xl border border-white/10 text-[11px] font-black text-white uppercase tracking-widest shadow-lg">
                                {booking.totalGuests} Guests
                             </div>
                             <div className="flex items-baseline gap-1 text-white">
                                <span className="text-[10px] font-black uppercase tracking-widest">Total:</span>
                                <span className="text-2xl font-black">₾{booking.totalAmount.toLocaleString()}</span>
                             </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div 
            className="flex items-center justify-between py-5 border-b border-white/10 last:border-b-0 cursor-pointer group hover:bg-white/[0.02] transition-colors -mx-2 px-2 rounded-xl"
            onClick={() => !isGroup && onViewDetails?.(booking)}
        >
            <div className="flex items-center gap-5">
                {/* Date */}
                <div className="flex flex-col items-center justify-center w-10">
                    <span className="text-[22px] font-black text-white leading-none">{day}</span>
                    <span className="text-[9px] font-bold text-zinc-500 tracking-[0.2em] uppercase mt-1">{month}</span>
                </div>
                
                {/* Guest & Tour / Group Info */}
                <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-2">
                        <span className="text-[15px] font-bold text-white leading-none">
                            {isGroup ? booking.title : booking.user_name}
                        </span>
                        {!isGroup && <div className={`size-1.5 rounded-full ${getStatusColor(booking.status)}`} />}
                    </div>
                    <span className="text-[11px] font-medium text-zinc-400 line-clamp-1 pr-2">
                        {isGroup 
                            ? `${booking.originalBookings.length} Bookings • ${booking.totalGuests} People`
                            : (booking.title || 'Custom Request')
                        }
                    </span>
                </div>
            </div>

            {/* Amount & Actions */}
            <div className="flex items-center gap-4 pl-2 shrink-0">
                <span className="text-[13px] font-black text-white">
                    ₾{(isGroup ? booking.totalAmount : (booking.amount || 0)).toLocaleString()}
                </span>
                {!isGroup && (
                    <button 
                        onClick={(e) => {
                            e.stopPropagation();
                            onOpenChat(booking.user_id);
                        }}
                        className="size-8 rounded-full bg-zinc-900 border border-white/5 flex shrink-0 items-center justify-center text-zinc-400 hover:text-white transition-colors"
                    >
                        <span className="material-symbols-outlined text-[15px]">chat</span>
                    </button>
                )}
                {isGroup && (
                     <div className="size-8 flex items-center justify-center text-zinc-500">
                        <span className="material-symbols-outlined text-[20px]">chevron_right</span>
                     </div>
                )}
            </div>
        </div>
    );
};

export default GuideBookingsView;