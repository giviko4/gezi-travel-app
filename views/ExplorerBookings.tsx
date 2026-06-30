import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { MessageCircle, ChevronLeft } from 'lucide-react';
import { CalendarX } from '@phosphor-icons/react';
import { Booking, BookingStatus, UserRole, Tour, BusinessSpot } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { RescheduleModal } from '../components/RescheduleModal';

interface ExplorerBookingsProps {
  bookings: Booking[];
  tours?: Tour[];
  partners?: BusinessSpot[];
  onBookingClick: (booking: Booking) => void;
  onChatClick: (guideId: string) => void;
  onCancelBooking: (id: string) => void;
  onActionFeedback: (msg: string, type?: 'success' | 'info' | 'error') => void;
  onSeeSimilar: () => void;
  onBack?: () => void;
  onRescheduleRequest?: (bookingId: string, proposedDate: string, proposedTime: string) => Promise<void>;
  onShowToast?: (title: string, message: string, type?: string) => void;
}

type MainTab = 'Upcoming' | 'Past';
type SubFilter = 'All' | 'Transfers' | 'ToursGastro' | 'Consultations';

const ExplorerBookings: React.FC<ExplorerBookingsProps> = ({ 
  bookings, tours, partners, onBookingClick, onBack, onSeeSimilar, onChatClick, onCancelBooking, onRescheduleRequest, onShowToast
}) => {
  const { t, language } = useLanguage();
  const locale = language === 'ka' ? 'ka-GE' : language === 'ru' ? 'ru-RU' : 'en-US';
  const [activeMainTab, setActiveMainTab] = useState<MainTab>('Upcoming');
  const [activeSubFilter, setActiveSubFilter] = useState<SubFilter>('All');
  const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);
  const [rescheduleTargetBooking, setRescheduleTargetBooking] = useState<Booking | null>(null);

  const today = new Date().toISOString().split('T')[0];
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

  const getBookingCancellationBlocked = (b: Booking) => {
    const tour = tours?.find(t => t.id === b.tourId || t.id === (b as any).tour_id);
    const partner = partners?.find(p => p.id === b.businessSpotId || p.id === (b as any).business_spot_id);
    const policy = b.cancellationDeadline || tour?.cancellationPolicy || (tour as any)?.cancellation_policy || partner?.cancellationPolicy || (partner as any)?.cancellation_policy || '';
    
    if (policy.toLowerCase() === 'strict') {
      const bDate = new Date(`${b.date}T${b.time || '10:00'}`);
      const now = new Date();
      const diffTime = bDate.getTime() - now.getTime();
      const diffDays = diffTime / (1000 * 60 * 60 * 24);
      return diffDays < 7;
    }
    return false;
  };

  const handleRescheduleClick = (b: Booking) => {
    const isStrictPassed = getBookingCancellationBlocked(b);
    if (isStrictPassed) {
      if (onShowToast) {
        onShowToast(
          "Reschedule Blocked", 
          "This booking resides within our strict 7-day restriction. Please message your host directly to coordinate changes.",
          "error"
        );
      } else {
        alert("Rescheduling is unavailable under strict 7-day restriction. Please message host.");
      }
      return;
    }
    setRescheduleTargetBooking(b);
    setIsRescheduleOpen(true);
  };

  const filteredBookings = useMemo(() => {
    // Unique bookings by ID to prevent duplicates
    const uniqueBookings = Array.from(new Map<string, Booking>(bookings.map(item => [item.id, item])).values());

    return uniqueBookings.filter(b => {
      const isTerminal = ['COMPLETED', 'CANCELLED', 'REFUNDED', 'DECLINED'].includes(b.status);
      const isExpired = b.date < today && b.status !== 'IN_PROGRESS';
      const isPast = isTerminal || isExpired;
      
      const matchesMain = activeMainTab === 'Upcoming' ? !isPast : isPast;
      if (!matchesMain) return false;

      const isTransfer = (b.title?.toLowerCase() || '').includes('transfer') || b.notes?.toLowerCase().includes('gps') || b.companyId;
      const isActivity = !!b.tourId && !isTransfer;
      const isConsultation = b.booking_type === 'consultation';
      const isStay = !!b.businessSpotId && !isTransfer && !isActivity && !isConsultation;

      if (activeSubFilter === 'Transfers') return isTransfer;
      if (activeSubFilter === 'ToursGastro') return isActivity || isStay;
      if (activeSubFilter === 'Consultations') return isConsultation;
      
      return true;
    }).sort((a, b) => activeMainTab === 'Upcoming' ? (a.date || '').localeCompare(b.date || '') : (b.date || '').localeCompare(a.date || ''));
  }, [bookings, activeMainTab, activeSubFilter, today]);

  return (
    <div className="bg-zinc-50 dark:bg-[#09090b] min-h-screen pb-32 font-sans animate-view-open transition-colors duration-300">
      <header className="pt-12 px-6 pb-4 sticky top-0 z-40 bg-zinc-50/95 dark:bg-[#09090b]/95 backdrop-blur-md transition-all duration-300 shrink-0">
        <div className="flex items-center gap-4 mb-4">
            {onBack && (
                <button 
                    onClick={onBack}
                    className="p-2 -ml-2 rounded-full hover:bg-zinc-100 dark:hover:bg-white/10 active:scale-90 transition-all text-zinc-900 dark:text-white"
                >
                    <ChevronLeft className="size-6" />
                </button>
            )}
            <h1 className="text-[26px] font-black text-zinc-900 dark:text-white tracking-tight">{t('bookings_title')}</h1>
        </div>

        <div className="flex border-b border-zinc-200 dark:border-white/5 mt-3 mb-6 relative">
            {(['Upcoming', 'Past'] as MainTab[]).map(tab => (
                <button
                    key={tab}
                    onClick={() => setActiveMainTab(tab)}
                    className={`flex-1 pb-4 text-sm font-bold transition-all relative z-10 ${
                        activeMainTab === tab ? 'text-zinc-900 dark:text-white' : 'text-zinc-500 hover:text-zinc-400'
                    }`}
                >
                    {tab === 'Upcoming' ? t('bookings_upcoming') : t('bookings_past')}
                    {activeMainTab === tab && (
                        <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-zinc-900 dark:bg-white rounded-full"></div>
                    )}
                </button>
            ))}
        </div>

        <div className="flex flex-row overflow-x-auto no-scrollbar gap-2 px-4 py-4 scroll-snap-x mandatory" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
            {(['All', 'ToursGastro', 'Consultations', 'Transfers'] as SubFilter[]).map(filter => (
                <button
                    key={filter}
                    onClick={() => setActiveSubFilter(filter)}
                    className={`whitespace-nowrap px-6 py-2 rounded-full text-[10px] font-bold uppercase tracking-widest transition-colors relative z-10 scroll-snap-align-start ${
                        activeSubFilter === filter 
                        ? 'text-white' 
                        : 'text-zinc-500 hover:text-zinc-300'
                    }`}
                >
                    {activeSubFilter === filter && (
                        <motion.div
                            layoutId="activeSubFilter"
                            className="absolute inset-0 bg-zinc-100 dark:bg-zinc-800 rounded-full shadow-md border border-zinc-200 dark:border-white/10"
                            transition={{ type: "spring", stiffness: 400, damping: 30 }}
                            style={{ zIndex: -1 }}
                        />
                    )}
                    <span className="relative z-10">
                        {filter === 'All' ? 'All' : filter === 'ToursGastro' ? 'Tours & Gastro' : filter}
                    </span>
                </button>
            ))}
        </div>
      </header>

      <main className="px-5 space-y-6">
        {filteredBookings.length === 0 ? (
            <div className="py-24 text-center flex flex-col items-center animate-view-open">
                <CalendarX size={64} className="text-zinc-400 dark:text-zinc-600 mb-6" weight="regular" />
                <h3 className="text-xl font-black text-zinc-400">
                    {t('search_no_results')}
                </h3>
            </div>
        ) : (
            filteredBookings.map((b) => {
                const isConsultation = b.booking_type === 'consultation';
                const isTransfer = (b.title?.toLowerCase() || '').includes('transfer') || b.notes?.toLowerCase().includes('gps') || b.companyId;
                const isActivity = !!b.tourId && !isTransfer;

                if (isConsultation) {
                    return (
                        <div 
                            key={b.id} 
                            onClick={() => b.guideId && onChatClick(b.guideId)}
                            className="bg-zinc-900 border border-white/5 rounded-3xl p-6 shadow-lg animate-view-open cursor-pointer hover:border-white/10 transition-all"
                        >
                            <div className="flex justify-between items-start mb-4">
                                <div>
                                    <h3 className="text-lg font-bold text-white">Expert Consultation: {b.sellerName}</h3>
                                    <p className="text-sm text-zinc-400">{new Date(b.date).toLocaleDateString()}</p>
                                </div>
                                <div className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                                    b.status === 'IN_PROGRESS' ? 'bg-amber-500/10 text-amber-500' :
                                    b.status === 'COMPLETED' ? 'bg-white/10 text-white' :
                                    'bg-zinc-800 text-zinc-400'
                                }`}>
                                    {b.status === 'IN_PROGRESS' ? 'In Progress' : b.status === 'COMPLETED' ? 'Delivered' : 'Pending'}
                                </div>
                            </div>
                            <div className="flex flex-col gap-3">
                                {['reschedule_requested', 'RESCHEDULE_REQUESTED'].includes(b.status) && (
                                    <div className="text-center py-2 bg-amber-500/10 border border-amber-500/20 rounded-xl mb-1">
                                        <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest leading-none">Reschedule Pending Approval</p>
                                        <p className="text-[9px] text-zinc-400 mt-1">Proposed: {b.proposed_date || b.date} @ {b.proposed_time || b.time}</p>
                                    </div>
                                )}
                                <button 
                                    onClick={(e) => { e.stopPropagation(); b.guideId && onChatClick(b.guideId); }}
                                    className="w-full py-4 bg-white/10 border border-white/20 text-white rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] hover:bg-white/20 transition-all flex items-center justify-center gap-2"
                                >
                                    <MessageCircle className="size-4" />
                                    Message
                                </button>
                                {activeMainTab === 'Upcoming' && ['PENDING', 'CONFIRMED', 'PAID'].includes(b.status) && (
                                    <button 
                                        onClick={(e) => { 
                                            e.stopPropagation(); 
                                            handleRescheduleClick(b);
                                        }}
                                        className="w-full py-4 bg-white/5 border border-white/10 text-white rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] hover:bg-white/15 transition-all flex items-center justify-center gap-2"
                                    >
                                        <span className="material-symbols-outlined text-[16px]">schedule</span>
                                        Reschedule
                                    </button>
                                )}
                                {activeMainTab === 'Upcoming' && ['PENDING', 'CONFIRMED', 'PAID', 'reschedule_requested', 'RESCHEDULE_REQUESTED'].includes(b.status) && (
                                    <button 
                                        onClick={(e) => { 
                                            e.stopPropagation(); 
                                            onCancelBooking(b.id);
                                        }}
                                        className="w-full py-4 bg-red-500/10 border border-red-500/20 text-red-500 hover:bg-red-500/20 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] transition-all"
                                    >
                                        Cancel
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                }

                if (isActivity || !isTransfer) {
                    return (
                        <div 
                            key={b.id} 
                            onClick={() => onBookingClick(b)}
                            className="bg-[#141416] border border-white/5 rounded-[2.5rem] overflow-hidden shadow-2xl animate-view-open cursor-pointer group hover:border-white/10 transition-all"
                        >
                            {/* Image Section */}
                            <div className="relative aspect-video w-full overflow-hidden">
                                <img src={b.image} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" alt={b.title} />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>
                                
                                {/* Status Badge */}
                                <div className={`absolute top-4 right-4 backdrop-blur-md border px-3 py-1.5 rounded-xl flex items-center gap-1.5 ${
                                    b.status === 'CANCELLED' || b.status === 'DECLINED' ? 'bg-red-500/20 border-red-500/30' :
                                    b.status === 'PENDING' ? 'bg-amber-500/20 border-amber-500/30' :
                                    'bg-black/40 border-white/10'
                                }`}>
                                    <span className={`material-symbols-outlined text-[14px] font-black ${
                                        b.status === 'CANCELLED' || b.status === 'DECLINED' ? 'text-red-500' :
                                        b.status === 'PENDING' ? 'text-amber-500' :
                                        'text-white'
                                    }`}>
                                        {b.status === 'CANCELLED' || b.status === 'DECLINED' ? 'cancel' : 
                                         b.status === 'PENDING' ? 'schedule' : 'check_circle'}
                                    </span>
                                    <span className={`text-[9px] font-black uppercase tracking-widest ${
                                        b.status === 'CANCELLED' || b.status === 'DECLINED' ? 'text-red-500' :
                                        b.status === 'PENDING' ? 'text-amber-500' :
                                        'text-white'
                                    }`}>
                                        {b.status === 'COMPLETED' || b.status === 'PAID' ? 'PAID' : b.status}
                                    </span>
                                </div>

                                {/* Date Hint Badge */}
                                {(b.date === today || b.date === tomorrow) && (
                                    <div className="absolute bottom-4 left-4 bg-white/20 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/30 shadow-lg">
                                        <p className="text-[9px] font-black text-white uppercase tracking-[0.2em] leading-none drop-shadow-md">
                                            {b.date === today ? t('bookings_today') : t('bookings_tomorrow')}
                                        </p>
                                    </div>
                                )}
                            </div>

                            {/* Content Section */}
                            <div className="p-6">
                                {/* Booking ID */}
                                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">
                                    Booking #{(b.id || '').substring(0, 6).toUpperCase()}
                                </p>

                                <h2 className="text-xl font-black text-white leading-tight mb-4">{b.title || 'Untitled Service'}</h2>
                                
                                {/* Host Info */}
                                <div className="flex items-center justify-between mb-6">
                                    <div className="flex items-center gap-2">
                                        {b.user_avatar ? (
                                            <div className="size-6 rounded-full bg-zinc-800 overflow-hidden border border-white/10">
                                                <img src={b.user_avatar} className="w-full h-full object-cover" alt={b.sellerName || 'Host'} />
                                            </div>
                                        ) : (
                                            <div className="size-6 rounded-full bg-zinc-800 overflow-hidden border border-white/10 flex items-center justify-center">
                                                <span className="material-symbols-outlined text-[12px] text-zinc-400">person</span>
                                            </div>
                                        )}
                                        <p className="text-xs font-bold text-zinc-400">
                                            {isActivity ? t('bookings_guided_by') : t('bookings_hosted_by')} <span className="text-white">{b.sellerName || 'Host'}</span>
                                        </p>
                                    </div>
                                    
                                    {/* Only show rating if real data exists in booking object */}
                                    {(b as any).rating && (
                                        <div className="flex items-center gap-1">
                                            <span className="material-symbols-outlined text-[14px] text-accent-gold fill-1">star</span>
                                            <span className="text-xs font-black text-white">{(b as any).rating}</span>
                                            {(b as any).reviewsCount && <span className="text-[10px] font-bold text-zinc-600">({(b as any).reviewsCount})</span>}
                                        </div>
                                    )}
                                </div>

                                {/* Details Grid */}
                                <div className="space-y-4 mb-6">
                                    <div className="flex items-start gap-4">
                                        <div className="mt-0.5 text-white">
                                            <span className="material-symbols-outlined text-xl">calendar_month</span>
                                        </div>
                                        <div className="flex-1">
                                            <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-0.5">
                                              {!isActivity && !isTransfer ? 'Stay Duration' : t('bookings_date_time')}
                                            </p>
                                            <div className="flex items-center justify-between">
                                                <p className="text-sm font-bold text-white">
                                                    {new Date(b.date).toLocaleDateString(locale, { month: 'short', day: 'numeric' })}
                                                    {b.end_date && ` – ${new Date(b.end_date).toLocaleDateString(locale, { month: 'short', day: 'numeric', year: 'numeric' })}`}
                                                    {!b.end_date && ` • ${b.time}`}
                                                </p>
                                                <div className="flex items-center gap-1 text-zinc-400">
                                                    <span className="material-symbols-outlined text-[14px]">group</span>
                                                    <span className="text-xs font-bold">{b.guests || 2} Guests</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-4">
                                        <div className="mt-0.5 text-white">
                                            <span className="material-symbols-outlined text-xl">location_on</span>
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-0.5">
                                              {!isActivity && !isTransfer ? t('bookings_location') : t('bookings_meeting_point')}
                                            </p>
                                            {b.meetingPoint ? (
                                                <p className="text-sm font-bold text-white truncate">{b.meetingPoint}</p>
                                            ) : (
                                                <p className="text-sm font-medium text-zinc-400 italic">Location details will be shared by the host.</p>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {b.notes && (
                                    <div className="mt-4 p-4 bg-zinc-800/50 rounded-2xl border border-white/5">
                                        <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-1">Guide's Notes</p>
                                        <p className="text-sm text-zinc-300">{b.notes}</p>
                                    </div>
                                )}

                                {/* Actions */}
                                <div className="flex flex-col gap-3 pt-4 border-t border-white/5">
                                    {['reschedule_requested', 'RESCHEDULE_REQUESTED'].includes(b.status) && (
                                        <div className="text-center py-2 bg-amber-500/10 border border-amber-500/20 rounded-xl mb-1">
                                            <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest leading-none">Reschedule Pending Approval</p>
                                            <p className="text-[9px] text-zinc-400 mt-1">Proposed: {b.proposed_date || b.date} @ {b.proposed_time || b.time}</p>
                                        </div>
                                    )}
                                    <button 
                                        onClick={(e) => { e.stopPropagation(); b.guideId && onChatClick(b.guideId); }}
                                        className="w-full py-4 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-white/5 text-zinc-900 dark:text-white hover:bg-zinc-200 dark:hover:bg-white/10 transition-all rounded-2xl flex items-center justify-center gap-2 font-black text-[10px] uppercase tracking-[0.2em]"
                                    >
                                        <MessageCircle className="size-4" />
                                        Message
                                    </button>
                                    {activeMainTab === 'Upcoming' && ['PENDING', 'CONFIRMED', 'PAID'].includes(b.status) && (
                                        <button 
                                            onClick={(e) => { 
                                                e.stopPropagation(); 
                                                handleRescheduleClick(b);
                                            }}
                                            className="w-full py-4 bg-zinc-200 dark:bg-zinc-750 border border-zinc-300 dark:border-white/10 text-zinc-805 dark:text-white hover:bg-zinc-300 dark:hover:bg-white/15 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2"
                                        >
                                            <span className="material-symbols-outlined text-[16px]">schedule</span>
                                            Reschedule
                                        </button>
                                    )}
                                    {activeMainTab === 'Upcoming' && ['PENDING', 'CONFIRMED', 'PAID', 'reschedule_requested', 'RESCHEDULE_REQUESTED'].includes(b.status) && (
                                        <button 
                                            onClick={(e) => { 
                                                e.stopPropagation(); 
                                                onCancelBooking(b.id);
                                            }}
                                            className="w-full py-4 bg-red-500/10 border border-red-500/20 text-red-500 hover:bg-red-500/20 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] transition-all"
                                        >
                                            Cancel
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                }

                // TRANSFER CARD (PREMIUM DIGITAL TICKET)
                const dropoffLoc = b.notes?.split('GPS:')[0].trim() || 'Destination';
                const isPending = b.status === 'PENDING';
                const statusColor = isPending ? 'text-amber-500' : 'text-white';
                const statusBg = isPending ? 'bg-amber-500/10' : 'bg-white/10';
                const statusIcon = isPending ? 'schedule' : 'check_circle';
                const statusText = isPending ? 'Pending Approval' : (b.status === 'COMPLETED' ? 'PAID' : b.status);

                let estDropoffTime = 'TBD';
                if (b.time) {
                    const parts = b.time.split(':');
                    if (parts.length >= 2) {
                        const date = new Date();
                        date.setHours(parseInt(parts[0], 10), parseInt(parts[1], 10) + 45);
                        estDropoffTime = `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
                    }
                }
                
                return (
                    <div 
                        key={b.id} 
                        onClick={() => onBookingClick(b)}
                        className="bg-zinc-900/60 backdrop-blur-md border border-white/5 rounded-3xl overflow-hidden shadow-2xl cursor-pointer hover:bg-zinc-800 transition-colors animate-view-open flex flex-col"
                    >
                        {/* Header (Ticket Info) */}
                        <div className="px-6 pt-6 pb-4 flex justify-between items-center">
                            <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.2em]">
                                TRANSFER • #{(b.id || '').substring(0,5).toUpperCase()}
                            </span>
                            <div className={`px-3 py-1 rounded-full flex items-center gap-1.5 ${statusBg}`}>
                                <span className={`material-symbols-outlined text-[14px] ${statusColor}`}>{statusIcon}</span>
                                <span className={`text-[9px] font-black uppercase tracking-widest ${statusColor}`}>{statusText}</span>
                            </div>
                        </div>

                        {/* The Itinerary (Middle Section) */}
                        <div className="px-6 pb-6">
                            <h3 className="text-lg font-bold text-white mb-6">
                                {new Date(b.date).toLocaleDateString(locale, { month: 'long', day: 'numeric', year: 'numeric' })}
                            </h3>
                            
                            <div className="relative pl-4">
                                {/* Vertical Timeline Line */}
                                <div className="absolute left-[5px] top-2 bottom-2 w-px bg-zinc-700"></div>
                                
                                {/* Pickup Point */}
                                <div className="relative mb-6">
                                    <div className="absolute -left-[15px] top-1.5 size-2.5 rounded-full bg-white border-2 border-zinc-900"></div>
                                    <div className="flex gap-4 items-start">
                                        <span className="text-sm font-bold text-white w-12 shrink-0">{b.time}</span>
                                        <div>
                                            <p className="text-sm font-light text-zinc-300 leading-tight">{b.meetingPoint}</p>
                                        </div>
                                    </div>
                                </div>

                                {/* Dropoff Point */}
                                <div className="relative">
                                    <div className="absolute -left-[15px] top-1.5 size-2.5 rounded-full bg-zinc-500 border-2 border-zinc-900"></div>
                                    <div className="flex gap-4 items-start">
                                        <span className="text-sm font-medium text-zinc-500 w-12 shrink-0">Est. {estDropoffTime}</span>
                                        <div>
                                            <p className="text-sm font-light text-zinc-300 leading-tight">{dropoffLoc}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Notes Section */}
                        {b.notes && (
                            <div className="px-6 pb-6">
                                <div className="p-4 bg-zinc-800/50 rounded-2xl border border-white/5">
                                    <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-1">Guide's Notes</p>
                                    <p className="text-sm text-zinc-300">{b.notes}</p>
                                </div>
                            </div>
                        )}

                        {/* Divider */}
                        <div className="w-full border-t border-dashed border-white/10"></div>

                         {/* Vehicle & Provider Row (Bottom Section) */}
                         <div className="p-6 flex items-center justify-between">
                             <div className="flex items-center gap-3">
                                 <div className="size-10 rounded-full overflow-hidden bg-zinc-800 shrink-0 border border-white/10">
                                     {b.user_avatar || b.image ? (
                                         <img src={b.user_avatar || b.image} className="w-full h-full object-cover" alt="Driver" />
                                     ) : (
                                         <div className="w-full h-full flex items-center justify-center">
                                             <span className="material-symbols-outlined text-zinc-500 text-lg">person</span>
                                         </div>
                                     )}
                                 </div>
                                 <div>
                                     <h4 className="text-sm font-semibold text-white leading-tight">
                                         {(b.title || '').includes('Transfer') ? 'Premium Chauffeur Service' : (b.title || 'Service')}
                                     </h4>
                                     <p className="text-xs text-zinc-400 mt-0.5">
                                         {b.guests || 2} Seats • {b.sellerName || 'Verified Driver'}
                                     </p>
                                 </div>
                             </div>
                         </div>

                         <div className="p-6 pt-0 flex flex-col gap-3">
                             {['reschedule_requested', 'RESCHEDULE_REQUESTED'].includes(b.status) && (
                                 <div className="text-center py-2 bg-amber-500/10 border border-amber-500/20 rounded-xl mb-1">
                                     <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest leading-none">Reschedule Pending Approval</p>
                                     <p className="text-[9px] text-zinc-400 mt-1">Proposed: {b.proposed_date || b.date} @ {b.proposed_time || b.time}</p>
                                 </div>
                             )}
                             <button 
                                 onClick={(e) => { e.stopPropagation(); b.guideId && onChatClick(b.guideId); }}
                                 className="w-full py-4 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-white/5 text-zinc-900 dark:text-white hover:bg-zinc-200 dark:hover:bg-white/10 transition-all rounded-2xl flex items-center justify-center gap-2 font-black text-[10px] uppercase tracking-[0.2em]"
                             >
                                 <MessageCircle className="size-4" />
                                 Message
                             </button>
                             {activeMainTab === 'Upcoming' && ['PENDING', 'CONFIRMED', 'PAID'].includes(b.status) && (
                                 <button 
                                     onClick={(e) => { 
                                         e.stopPropagation(); 
                                         handleRescheduleClick(b);
                                     }}
                                     className="w-full py-4 bg-zinc-200 dark:bg-zinc-750 border border-zinc-300 dark:border-white/10 text-zinc-805 dark:text-white hover:bg-zinc-300 dark:hover:bg-white/15 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2"
                                 >
                                     <span className="material-symbols-outlined text-[16px]">schedule</span>
                                     Reschedule
                                 </button>
                             )}
                             {activeMainTab === 'Upcoming' && ['PENDING', 'CONFIRMED', 'PAID', 'reschedule_requested', 'RESCHEDULE_REQUESTED'].includes(b.status) && (
                                 <button 
                                     onClick={(e) => { 
                                         e.stopPropagation(); 
                                         onCancelBooking(b.id);
                                     }}
                                     className="w-full py-4 bg-red-500/10 border border-red-500/20 text-red-500 hover:bg-red-500/20 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] transition-all"
                                 >
                                     Cancel
                                 </button>
                             )}
                         </div>
                    </div>
                );
            })
        )}
      </main>

      <RescheduleModal
        isOpen={isRescheduleOpen}
        onClose={() => {
          setIsRescheduleOpen(false);
          setRescheduleTargetBooking(null);
        }}
        booking={rescheduleTargetBooking}
        onSendRequest={onRescheduleRequest!}
        tours={tours || []}
        partners={partners || []}
      />
    </div>
  );
};

export default ExplorerBookings;