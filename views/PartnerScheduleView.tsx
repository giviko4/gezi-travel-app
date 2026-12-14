import React, { useState, useMemo, useEffect } from 'react';
import { supabase } from '../supabase';
import { Booking, BusinessSpot } from '../types';

interface PartnerScheduleViewProps {
  onBack?: () => void;
  onChatClick?: (userId: string) => void;
  onViewDetails?: (reservation: any) => void;
  bookings?: Booking[];
  partners?: BusinessSpot[];
  currentUserId: string;
  onRefresh?: () => void;
  onUpdateBookingStatus?: (id: string, newStatus: string) => void;
  onAcceptBooking?: (id: string) => void;
}

type FilterStatus = 'All' | 'Pending' | 'Confirmed' | 'Completed';

const CANCELLATION_REASONS = [
  'No availability',
  'Operational issue',
  'Emergency closure',
  'Double booking',
  'Other'
];

const PartnerScheduleView: React.FC<PartnerScheduleViewProps> = ({ 
    onBack, onChatClick, onViewDetails, 
    bookings = [], partners = [], currentUserId, 
    onRefresh, onUpdateBookingStatus, onAcceptBooking 
}) => {
  const now = new Date();
  const [selectedDay, setSelectedDay] = useState(now.getDate());
  const [activeFilter, setActiveFilter] = useState<FilterStatus>('All');
  
  // Real Data state derived from props
  const [loading, setLoading] = useState(false);
  
  // Get IDs of spots owned by this partner
  const mySpotIds = React.useMemo(() => {
    return partners.filter(p => p.ownerId === currentUserId).map(s => s.id);
  }, [partners, currentUserId]);

  const spotNameMap = React.useMemo(() => {
    return partners.filter(p => p.ownerId === currentUserId).reduce((acc: any, s) => { 
        acc[s.id] = s.name; 
        return acc; 
    }, {});
  }, [partners, currentUserId]);

  const primaryCategory = React.useMemo(() => {
     return mySpotIds.length > 0 ? partners.find(p => p.id === mySpotIds[0])?.type : null;
  }, [partners, mySpotIds]);

  const dynamicTitle = React.useMemo(() => {
      if (primaryCategory === 'Boutique Stay') return 'Check-ins';
      if (['Restaurant', 'Wine Bar', 'Cafe'].includes(primaryCategory || '')) return 'Bookings';
      if (primaryCategory === 'Boutique Shop') return 'Visits';
      return 'Reservations';
  }, [primaryCategory]);

  const reservations = React.useMemo(() => {
    if (mySpotIds.length === 0) return [];
    
    return bookings
        .filter(b => b.business_spot_id && mySpotIds.includes(b.business_spot_id) && b.status !== 'CANCELLED')
        .map((b: any) => ({
            id: b.id,
            userId: b.user_id,
            name: b.profiles?.full_name || b.user_name || 'Guest',
            avatar: b.profiles?.avatar_url || b.image,
            location: spotNameMap[b.business_spot_id] || b.title,
            status: b.status,
            date: b.date,
            time: b.time,
            partySize: b.guests,
            bookingId: `BK-${b.id.substring(0,4).toUpperCase()}`,
            table: b.table || 'TBD',
            seating: b.seating || 'Standard',
            notes: b.notes
        }));
  }, [bookings, mySpotIds, spotNameMap]);

  const [managingReservation, setManagingReservation] = useState<any | null>(null);
  const [writingNoteFor, setWritingNoteFor] = useState<any | null>(null);
  const [cancellingReservation, setCancellingReservation] = useState<any | null>(null);
  
  const [isClosingOverlay, setIsClosingOverlay] = useState(false);
  const [isClosingNote, setIsClosingNote] = useState(false);
  const [isClosingCancel, setIsClosingCancel] = useState(false);

  // Success Toast state
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isExitingToast, setIsExitingToast] = useState(false);

  // Note form states
  const [noteText, setNoteText] = useState('');
  const [isUrgent, setIsUrgent] = useState(false);

  // Cancellation form states
  const [cancelReason, setCancelReason] = useState('');
  const [cancelNote, setCancelNote] = useState('');
  const [isReasonDropdownOpen, setIsReasonDropdownOpen] = useState(false);

  const filters: FilterStatus[] = ['All', 'Pending', 'Confirmed', 'Completed'];
  const activeIndex = filters.indexOf(activeFilter);

  // Auto-hide toast
  useEffect(() => {
    if (successMessage) {
        setIsExitingToast(false);
        const exitTimer = setTimeout(() => setIsExitingToast(true), 2500);
        const removeTimer = setTimeout(() => {
            setSuccessMessage(null);
            setIsExitingToast(false);
        }, 3000);
        return () => { clearTimeout(exitTimer); clearTimeout(removeTimer); };
    }
  }, [successMessage]);

  const days = useMemo(() => {
    const arr = [];
    for (let i = -1; i < 6; i++) { 
      const d = new Date();
      d.setDate(now.getDate() + i);
      arr.push({
        name: d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
        date: d.getDate(),
        fullDate: d.toISOString().split('T')[0]
      });
    }
    return arr;
  }, []);

  const filteredReservations = useMemo(() => {
    // Client side filtering for speed UI
    const list = activeFilter === 'All' 
      ? reservations 
      : reservations.filter(r => r.status === activeFilter.toUpperCase());
    
    return list.filter(r => {
        const parts = r.date.split('-');
        if (parts.length === 3) {
            return parseInt(parts[2], 10) === selectedDay;
        }
        return new Date(r.date).getDate() === selectedDay;
    });
  }, [activeFilter, reservations, selectedDay]);

  // DATABASE ACTIONS
  const updateStatus = async (id: string, status: string) => {
      if (onUpdateBookingStatus) {
         onUpdateBookingStatus(id, status);
         return null;
      }
      const { error } = await supabase.from('bookings').update({ status }).eq('id', id);
      if (!error) {
          onRefresh?.();
      }
      return error;
  };

  const handleConfirm = async (id: string) => {
    if (onAcceptBooking) {
        onAcceptBooking(id);
    } else {
        await updateStatus(id, 'CONFIRMED');
    }
    setSuccessMessage("Reservation confirmed");
  };

  const handleDecline = async (id: string) => {
    await updateStatus(id, 'CANCELLED'); // Or DECLINED
    setSuccessMessage("Reservation declined");
  };

  const handleMarkAsCompleted = async (id: string) => {
    await updateStatus(id, 'COMPLETED');
    setSuccessMessage("Marked as completed");
    handleCloseOverlay();
  };

  const executeCancellation = async () => {
    if (!cancellingReservation || !cancelReason) return;
    
    // In real app, save reason to a separate table or notes field
    await updateStatus(cancellingReservation.id, 'CANCELLED');
    
    setSuccessMessage("Reservation cancelled");
    handleCloseCancel();
  };

  const handleCloseOverlay = () => {
    setIsClosingOverlay(true);
    setTimeout(() => { setManagingReservation(null); setIsClosingOverlay(false); }, 400);
  };

  const handleOpenNote = () => { setWritingNoteFor(managingReservation); setManagingReservation(null); };
  const handleOpenCancel = () => { setCancellingReservation(managingReservation); setManagingReservation(null); };
  
  const handleCloseCancel = () => {
    setIsClosingCancel(true);
    setTimeout(() => {
      setCancellingReservation(null);
      setIsClosingCancel(false);
      setCancelReason('');
      setCancelNote('');
      setIsReasonDropdownOpen(false);
    }, 400);
  };

  const handleCloseNote = () => {
    setIsClosingNote(true);
    setTimeout(() => { setWritingNoteFor(null); setIsClosingNote(false); }, 400);
  };

  const handleViewDetails = (res: any) => {
    // Map back to standard Booking type for modal
    const mappedBooking = {
        id: res.id,
        title: res.location,
        time: res.time,
        date: res.date,
        guests: res.partySize,
        status: res.status,
        image: res.avatar,
        meetingPoint: res.location,
        user_name: res.name,
        user_avatar: res.avatar,
        notes: res.notes,
        user_id: res.userId
    };
    onViewDetails?.(mappedBooking);
  };

  const ManagementAction = ({ icon, title, subtitle, isDestructive = false, hideChevron = false, onClick }: any) => (
    <button 
      onClick={onClick}
      className={`w-full flex items-center gap-5 p-5 rounded-[2rem] border transition-all active:scale-[0.98] group text-left ${
        isDestructive 
        ? 'bg-red-500/5 border-red-500/20 hover:bg-red-500/10' 
        : 'bg-transparent border-white/5 hover:border-white/10 hover:bg-white/5 shadow-xl shadow-black/20'
      }`}
    >
      <div className={`size-14 rounded-2xl flex items-center justify-center shrink-0 shadow-lg ${
        isDestructive 
        ? 'bg-red-500/10 text-red-500' 
        : 'bg-white/5 text-white/50 group-hover:text-white transition-colors'
      }`}>
        <span className="material-symbols-outlined text-2xl font-bold">{icon}</span>
      </div>
      <div className="flex-1 min-w-0">
        <h4 className={`text-lg font-black leading-tight truncate ${isDestructive ? 'text-red-500' : 'text-white'}`}>{title}</h4>
        <p className="text-[10px] font-bold text-white/50 uppercase tracking-widest mt-1 opacity-70 group-hover:opacity-100 transition-opacity">{subtitle}</p>
      </div>
      {!hideChevron && !isDestructive && (
        <span className="material-symbols-outlined text-white/20 group-hover:text-white/50 transition-colors">chevron_right</span>
      )}
    </button>
  );

  return (
    <div className="min-h-screen bg-background-dark flex flex-col font-sans text-white pb-32">
      {/* Toast */}
      {successMessage && (
        <div className={`fixed top-12 left-0 right-0 z-[1000] px-6 pointer-events-none flex justify-center ${isExitingToast ? 'animate-slide-out-top' : 'animate-slide-in-top'}`}>
            <div className="bg-[#1C1C1E] border border-accent-green/20 px-6 py-4 rounded-[1.5rem] shadow-2xl shadow-accent-green/10 flex items-center gap-4">
                <div className="size-8 rounded-full bg-accent-green/10 flex items-center justify-center text-accent-green border border-accent-green/20">
                    <span className="material-symbols-outlined text-lg">check_circle</span>
                </div>
                <p className="text-sm font-bold text-white pr-2">{successMessage}</p>
            </div>
        </div>
      )}

      {/* Cancel Modal */}
      {cancellingReservation && (
        <div className={`fixed inset-0 z-[500] bg-background-dark flex flex-col ${isClosingCancel ? 'animate-slide-out-bottom' : 'animate-slide-in-bottom'}`}>
            <header className="px-6 pt-14 pb-8 flex items-center justify-between shrink-0 border-b border-white/5">
                <button onClick={handleCloseCancel} className="size-10 rounded-full flex items-center justify-center text-white/50 hover:text-white transition-all active:scale-90"><span className="material-symbols-outlined text-2xl">close</span></button>
                <h2 className="text-lg font-bold text-white">Cancel {dynamicTitle}</h2>
                <div className="size-10"></div>
            </header>
            <main className="flex-1 px-6 pt-10 space-y-8 overflow-y-auto no-scrollbar pb-12">
                <div className="text-center mb-4">
                    <div className="size-20 bg-red-500/10 rounded-full flex items-center justify-center text-red-500 mx-auto mb-4 border border-red-500/20 shadow-xl shadow-red-500/5">
                        <span className="material-symbols-outlined text-4xl">cancel</span>
                    </div>
                    <h3 className="text-2xl font-black text-white">Cancel {dynamicTitle.toLowerCase()}?</h3>
                    <p className="text-sm text-white/50 mt-2 font-medium">Guest: {cancellingReservation.name}</p>
                </div>
                <div className="space-y-4">
                    <p className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] ml-1">Reason (Required)</p>
                    <div className="relative">
                        <button onClick={() => setIsReasonDropdownOpen(!isReasonDropdownOpen)} className={`w-full h-16 bg-transparent border rounded-[1.5rem] px-6 text-sm font-bold text-left transition-all flex items-center justify-between active:scale-[0.99] ${isReasonDropdownOpen ? 'border-white' : 'border-white/5 text-white/40'}`}>
                            <span className={cancelReason ? 'text-white' : 'text-white/50'}>{cancelReason || 'Select a reason...'}</span>
                            <span className="material-symbols-outlined text-white/40">expand_more</span>
                        </button>
                        {isReasonDropdownOpen && (
                            <div className="absolute top-[calc(100%+8px)] left-0 right-0 bg-[#0C0C0E] border border-white/10 rounded-[1.5rem] shadow-2xl z-[600] overflow-hidden">
                                <div className="max-h-60 overflow-y-auto no-scrollbar py-2">
                                    {CANCELLATION_REASONS.map((reason) => (
                                        <button key={reason} onClick={() => { setCancelReason(reason); setIsReasonDropdownOpen(false); }} className="w-full px-6 py-4 flex items-center justify-between hover:bg-white/5 transition-colors text-left group">
                                            <span className={`text-sm font-bold ${cancelReason === reason ? 'text-white' : 'text-white/40 group-hover:text-white'}`}>{reason}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </main>
            <footer className="p-6 pb-12 shrink-0 bg-[#0C0C0E] border-t border-white/5 space-y-3">
                <button onClick={executeCancellation} disabled={!cancelReason} className={`w-full h-16 rounded-[1.5rem] font-black text-[12px] uppercase tracking-[0.2em] shadow-2xl transition-all active:scale-[0.98] ${cancelReason ? 'bg-white text-[#0C0C0E]' : 'bg-white/5 text-white/40 cursor-not-allowed'}`}>Confirm Cancellation</button>
                <button onClick={handleCloseCancel} className="w-full h-14 rounded-[1.5rem] border border-white/5 bg-white/5 text-white/40 font-bold text-[11px] uppercase tracking-widest hover:text-white transition-all active:scale-[0.98]">Keep {dynamicTitle}</button>
            </footer>
        </div>
      )}

      {/* Internal Note Modal */}
      {writingNoteFor && (
        <div className={`fixed inset-0 z-[400] bg-background-dark flex flex-col ${isClosingNote ? 'animate-slide-out-bottom' : 'animate-slide-in-bottom'}`}>
          <header className="px-6 pt-14 pb-8 flex items-center justify-between shrink-0 border-b border-white/5">
            <button onClick={handleCloseNote} className="size-10 rounded-full flex items-center justify-center text-white/50 hover:text-white transition-all active:scale-90"><span className="material-symbols-outlined text-2xl">close</span></button>
            <h2 className="text-lg font-bold text-white">Internal Note</h2>
            <div className="size-10"></div>
          </header>
          <main className="flex-1 px-6 pt-10 space-y-8">
            <div className="relative bg-transparent rounded-3xl p-5 border border-white/10 shadow-inner">
                <textarea value={noteText} onChange={(e) => setNoteText(e.target.value.slice(0, 500))} className="w-full bg-transparent border-none p-0 text-sm font-medium text-white placeholder:text-white/40 outline-none resize-none leading-relaxed" placeholder="Write a private note..." rows={8} />
            </div>
          </main>
          <footer className="p-6 pb-12 shrink-0 bg-background-dark flex items-center justify-between border-t border-white/5">
            <button onClick={handleCloseNote} className="text-[11px] font-black text-white/50 uppercase tracking-[0.2em]">Cancel</button>
            <button onClick={handleCloseNote} className="bg-white text-[#0C0C0E] px-8 py-4 rounded-2xl font-black text-[12px] uppercase tracking-widest active:scale-95 transition-all">Save Note</button>
          </footer>
        </div>
      )}

      {/* Management Overlay */}
      {managingReservation && (
        <div className={`fixed inset-0 z-[200] bg-background-dark flex flex-col ${isClosingOverlay ? 'animate-slide-out-bottom' : 'animate-slide-in-bottom'}`}>
          <div className="flex justify-between items-center px-6 pt-12 pb-8">
            <div className="w-10"></div>
            <button onClick={handleCloseOverlay} className="w-16 h-1.5 bg-white/10 rounded-full" />
            <button onClick={handleCloseOverlay} className="size-10 rounded-full bg-white/5 flex items-center justify-center text-white/50 hover:text-white transition-all active:scale-90"><span className="material-symbols-outlined">keyboard_arrow_down</span></button>
          </div>
          <header className="text-center mb-10 px-6">
            <p className="text-[10px] font-black text-white/60 uppercase tracking-[0.25em] mb-3">Manage</p>
            <h2 className="text-3xl font-black text-white mb-2">{managingReservation.name}</h2>
            <p className="text-sm font-bold text-white/50">{managingReservation.date} • {managingReservation.time}</p>
          </header>
          <main className="flex-1 px-6 space-y-4 overflow-y-auto no-scrollbar pb-10">
            <ManagementAction icon="note_add" title="Add Internal Note" subtitle="Private notes for team" onClick={handleOpenNote} />
            <ManagementAction icon="check_circle" title="Mark as Completed" subtitle="Finish reservation" hideChevron={true} onClick={() => handleMarkAsCompleted(managingReservation.id)} />
            <ManagementAction icon="cancel" title="Cancel Reservation" subtitle="Revoke this booking" isDestructive={true} onClick={handleOpenCancel} />
          </main>
        </div>
      )}

      {/* Header */}
      <header className="pt-14 px-6 pb-6 flex items-center justify-between shrink-0">
        <h1 className="text-3xl font-bold tracking-tight text-white mb-0.5">{dynamicTitle}</h1>
      </header>

      {/* Date Picker */}
      <div className="px-6 flex gap-3 mb-8 overflow-x-auto no-scrollbar pb-2 shrink-0">
        {days.map((day) => (
          <button key={day.date} onClick={() => setSelectedDay(day.date)} className={`flex flex-col items-center justify-center min-w-[60px] h-16 py-3 rounded-[32px] border transition-all duration-300 ${selectedDay === day.date ? 'bg-white border-white text-[#0C0C0E] shadow-xl' : 'bg-transparent border-white/10 text-white/50 hover:border-white/20'}`}>
            <span className={`text-[8px] font-bold tracking-widest mb-0.5 ${selectedDay === day.date ? 'text-black/60' : 'text-white/40'}`}>{day.name}</span>
            <span className={`text-lg font-bold leading-none ${selectedDay === day.date ? 'text-black' : 'text-white'}`}>{day.date}</span>
          </button>
        ))}
      </div>

      {/* Filter Tabs */}
      <div className="px-6 mb-8 shrink-0">
        <div className="bg-transparent border border-white/10 p-1.5 rounded-[32px] flex relative shrink-0">
          <div className="absolute top-1.5 bottom-1.5 left-1.5 rounded-[32px] bg-white transition-all duration-300 ease-out shadow-lg" style={{ width: `calc((100% - 12px) / ${filters.length})`, transform: `translateX(${activeIndex * 100}%)` }} />
          {filters.map((filter) => (
            <button key={filter} onClick={() => setActiveFilter(filter)} className={`relative z-10 flex-1 py-3 text-[9px] font-bold uppercase tracking-[0.15em] transition-colors duration-300 ${activeFilter === filter ? 'text-[#0C0C0E]' : 'text-white/50 hover:text-white'}`}>{filter}</button>
          ))}
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-6 space-y-5">
        {loading ? (
            <div className="py-20 flex justify-center"><div className="size-8 border-2 border-white border-t-transparent rounded-full animate-spin"></div></div>
        ) : filteredReservations.length > 0 ? (
            filteredReservations.map((res: any) => {
              const localNow = new Date();
              const todayStr = `${localNow.getFullYear()}-${String(localNow.getMonth() + 1).padStart(2, '0')}-${String(localNow.getDate()).padStart(2, '0')}`;
              const isToday = res.date === todayStr;
              return (
                <div key={res.id} className="bg-transparent border border-white/10 p-6 rounded-2xl shadow-2xl animate-view-open">
                    <div className="flex justify-between items-start mb-6">
                        <div className="flex items-center gap-4">
                            <div className="size-12 rounded-full overflow-hidden border border-white/10 bg-white/5 flex items-center justify-center shadow-md">
                                {res.avatar ? <img src={res.avatar} className="w-full h-full object-cover" /> : <span className="material-symbols-outlined text-white/50">person</span>}
                            </div>
                            <div>
                                <h3 className="text-lg font-bold text-white leading-tight">{res.name}</h3>
                                <p className="text-[10px] font-bold text-white/50 uppercase tracking-widest mt-1">{res.location}</p>
                            </div>
                        </div>
                        {res.status === 'COMPLETED' ? (
                          <div className="flex items-center gap-1 text-[9px] font-black tracking-widest uppercase text-white/50">
                             <span className="material-symbols-outlined text-[10px] font-bold">check</span> COMPLETED
                          </div>
                        ) : (
                          <div className={`text-[9px] font-black tracking-widest uppercase ${res.status === 'CONFIRMED' ? 'text-white' : res.status === 'PENDING' ? 'text-white/70' : 'text-white/40'}`}>{res.status}</div>
                        )}
                    </div>
                    
                    <div className="flex items-center gap-8 mb-6">
                        <div className="flex items-center gap-2.5 text-white/50">
                            <span className="material-symbols-outlined text-base">calendar_month</span>
                            <div><p className="text-[7px] font-bold uppercase text-white/60 tracking-wider">TIME</p><p className="text-xs font-semibold text-white">{res.time}</p></div>
                        </div>
                        <div className="flex items-center gap-2.5 text-white/50">
                            <span className="material-symbols-outlined text-base">group</span>
                            <div><p className="text-[7px] font-bold uppercase text-white/60 tracking-wider">PARTY</p><p className="text-xs font-semibold text-white">{res.partySize} Guests</p></div>
                        </div>
                    </div>

                    <div className="flex gap-2">
                        {res.status === 'CONFIRMED' && (
                            <>
                                {isToday ? (
                                    <button onClick={() => handleViewDetails(res)} className="flex-1 h-12 bg-white text-[#0C0C0E] hover:bg-white/80 rounded-xl font-bold uppercase tracking-widest text-[11px] shadow-md active:scale-95 transition-all flex justify-center items-center gap-2"><span className="material-symbols-outlined text-[16px]">qr_code_scanner</span> SCAN PASS</button>
                                ) : (
                                    <button onClick={() => handleViewDetails(res)} className="flex-1 h-12 border border-white/20 hover:bg-white/10 text-white rounded-xl font-bold uppercase tracking-widest text-[11px] shadow-md active:scale-95 transition-all">Details</button>
                                )}
                                <button onClick={() => onChatClick?.(res.userId)} className="size-12 rounded-xl border border-white/10 flex items-center justify-center text-white/50 hover:text-white transition-colors bg-white/5"><span className="material-symbols-outlined fill-1">chat</span></button>
                                <button onClick={() => setManagingReservation(res)} className="size-12 rounded-xl border border-white/10 flex items-center justify-center text-white/50 hover:text-white transition-colors bg-white/5"><span className="material-symbols-outlined">more_horiz</span></button>
                            </>
                        )}
                        {res.status === 'PENDING' && (
                            <>
                                <button onClick={() => handleConfirm(res.id)} className="flex-1 h-12 bg-white text-[#0C0C0E] hover:bg-white/80 rounded-xl font-bold uppercase tracking-widest text-[11px] active:scale-95 transition-all">Accept</button>
                                <button onClick={() => handleDecline(res.id)} className="flex-1 h-12 border border-white/20 text-white hover:bg-white/10 rounded-xl font-bold uppercase tracking-widest text-[11px] bg-transparent transition-all">Decline</button>
                            </>
                        )}
                    </div>
                </div>
            )})
        ) : (
            <div className="py-32 text-center flex flex-col items-center opacity-60">
                <span className="material-symbols-outlined text-4xl mb-4 text-white">event_busy</span>
                <p className="text-sm font-bold text-white uppercase tracking-widest hover:text-white transition-colors">No {dynamicTitle.toLowerCase()} found</p>
            </div>
        )}
      </div>
    </div>
  );
};

export default PartnerScheduleView;
