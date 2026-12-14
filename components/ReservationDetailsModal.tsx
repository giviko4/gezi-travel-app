import React, { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { User } from '@phosphor-icons/react';
import { Scanner } from '@yudiel/react-qr-scanner';
import { Booking, UserRole } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { supabase } from '../supabase';
import Lottie from 'lottie-react';
import { motion } from 'motion/react';
import { Capacitor } from '@capacitor/core';
import { BarcodeScanner } from '@capacitor-community/barcode-scanner';
import { toast } from 'sonner';

interface ReservationDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onClosing?: () => void; // New prop to signal animation start
  booking: Booking | null;
  onReply: (userId: string) => void;
  onCheckIn?: (bookingId: string) => void;
  onAcceptBooking?: (bookingId: string) => void;
  onDeclineBooking?: (bookingId: string) => void;
  onAcceptReschedule?: (bookingId: string, proposedDate: string, proposedTime: string) => Promise<void>;
  onDeclineReschedule?: (bookingId: string) => Promise<void>;
  onStartExperience?: (booking: Booking) => void;
  onFinishExperience?: (booking: Booking) => void;
  userRole?: UserRole | string;
}

const formatDietaryText = (dietary: string[]): React.ReactNode => {
  if (!dietary || dietary.length === 0) {
    return 'The guest has no specific dietary requirements.';
  }

  const phrases = dietary.map((req, idx) => {
    const lowerReq = req.toLowerCase();
    if (lowerReq === 'vegan' || lowerReq === 'vegetarian') {
      return <span key={idx}>follows a <strong className="font-bold text-white">{lowerReq}</strong> diet</span>;
    } else if (lowerReq.includes('allergy') || lowerReq.includes('intolerance')) {
      return <span key={idx}>has a <strong className="font-bold text-white">{lowerReq}</strong></span>;
    } else {
      return <span key={idx}>has a <strong className="font-bold text-white">{lowerReq}</strong> requirement</span>;
    }
  });

  if (phrases.length === 1) return <span>The guest {phrases[0]}.</span>;
  if (phrases.length === 2) return <span>The guest {phrases[0]} and {phrases[1]}.</span>;
  
  const last = phrases.pop();
  return <span>The guest {phrases.map((phrase, i) => <span key={i}>{phrase}, </span>)}and {last}.</span>;
};

const ReservationDetailsModal: React.FC<ReservationDetailsModalProps> = ({ 
  isOpen, onClose, onClosing, booking, onReply, onCheckIn, onAcceptBooking, onDeclineBooking, onAcceptReschedule, onDeclineReschedule, onStartExperience, onFinishExperience, userRole
}) => {
  const { t, language } = useLanguage();
  const locale = language === 'ka' ? 'ka-GE' : language === 'ru' ? 'ru-RU' : 'en-US';
  const [isVisible, setIsVisible] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);
  const isClosingRef = React.useRef(false);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isNativeScanning, setIsNativeScanning] = useState(false);
  const [isWebScanning, setIsWebScanning] = useState(false);
  const [scanResult, setScanResult] = useState<string | null>(null);
  const [showSuccessOverlay, setShowSuccessOverlay] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);
  const [lottieAnimation, setLottieAnimation] = useState<any>(null);
  const [localStatus, setLocalStatus] = useState<string | null>(null);
  const [resolvedRole, setResolvedRole] = useState<string | undefined>(
    userRole ? String(userRole) : undefined
  );

  useEffect(() => {
    if (userRole) {
      setResolvedRole(String(userRole));
      return;
    }
    if (!isOpen) return;

    let cancelled = false;
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const uid = session?.user?.id;
        if (!uid || cancelled) return;

        let cachedRole: string | undefined;
        try {
          const raw = localStorage.getItem(`appData_${uid}`);
          if (raw) {
            cachedRole = JSON.parse(raw)?.userProfile?.role;
          }
        } catch {
          // Ignore cache parse error
        }

        const role = cachedRole || session?.user?.user_metadata?.role;
        if (role) {
          if (!cancelled) setResolvedRole(String(role));
          return;
        }

        const { data } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', uid)
          .maybeSingle();
        if (!cancelled && data?.role) {
          setResolvedRole(String(data.role));
        }
      } catch {
        // Keep default fallback
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, userRole]);

  const normalizedRole = String(userRole || resolvedRole || '').toLowerCase().trim();
  const isLocalGuide =
    normalizedRole === 'local expert' ||
    normalizedRole === 'local_expert' ||
    normalizedRole === 'localexpert' ||
    normalizedRole === 'local guide' ||
    normalizedRole === 'local_guide' ||
    normalizedRole === 'localguide';

  useEffect(() => {
    if (booking && localStatus === booking.status) {
      setLocalStatus(null);
    }
  }, [booking?.status]);

  const currentStatus = localStatus || booking?.status || '';

  const isToday = (dateStr: string) => {
    if (!dateStr) return false;
    try {
      const today = new Date();
      const localDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      
      // Parse YYYY-MM-DD
      const [year, month, day] = dateStr.split('-').map(Number);
      const bookingDate = new Date(year, month - 1, day);
      
      return localDate.getTime() === bookingDate.getTime();
    } catch (e) {
      return false;
    }
  };

  const bookingIsToday = booking ? isToday(booking.date) : false;

  const stopScannerUI = async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        await BarcodeScanner.stopScan();
        await BarcodeScanner.showBackground();
      } catch (e) {
        console.error(e);
      }
    }
    document.documentElement.classList.remove('scanner-active');
    document.body.classList.remove('scanner-active');
    document.body.style.backgroundColor = "";
    setIsNativeScanning(false);
    setIsWebScanning(false);
  };

  // Cleanup native scanner active classes on unmount
  useEffect(() => {
    return () => {
      stopScannerUI();
    };
  }, []);

  // Load custom checkmark Lottie from public root if it exists
  useEffect(() => {
    fetch('/checkmark.json')
      .then(res => {
        if (res.ok) return res.json();
        throw new Error('Not found');
      })
      .then(data => setLottieAnimation(data))
      .catch(() => {
        // Genuinely fail-safe fallback
      });
  }, []);

  const handleAcceptRescheduleLocal = async () => {
    if (!booking || !onAcceptReschedule) return;
    setIsActionLoading(true);
    try {
      await onAcceptReschedule(booking.id, booking.proposed_date || booking.date, booking.proposed_time || booking.time);
      handleClose();
    } catch (e) {
      console.error(e);
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleDeclineRescheduleLocal = async () => {
    if (!booking || !onDeclineReschedule) return;
    setIsActionLoading(true);
    try {
      await onDeclineReschedule(booking.id);
      handleClose();
    } catch (e) {
      console.error(e);
    } finally {
      setIsActionLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && booking) {
      if (isClosingRef.current) return;
      setShouldRender(true);
      setIsActionLoading(false);
      // Small delay to ensure initial state is applied before animate starts
      const timer = setTimeout(() => {
        if (!isClosingRef.current) {
          setIsVisible(true);
        }
      }, 30);
      return () => clearTimeout(timer);
    } else {
      isClosingRef.current = false;
      setIsVisible(false);
      const timer = setTimeout(() => {
        setShouldRender(false);
      }, 320);
      return () => clearTimeout(timer);
    }
  }, [isOpen, booking?.id]);

  if (!shouldRender || !booking) return null;

  const handleClose = () => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    setIsVisible(false);
    if (onClosing) onClosing(); // Signal immediately
    setTimeout(() => {
      onClose();
      isClosingRef.current = false;
    }, 320);
  };

  const handleCheckIn = () => {
      if (onCheckIn) onCheckIn(booking.id);
      handleClose();
  };

  const handleAccept = async () => {
      if (onAcceptBooking && booking) {
          setIsActionLoading(true);
          setLocalStatus('CONFIRMED');
          await onAcceptBooking(booking.id);
          setIsActionLoading(false);
      }
      // UI transitions automatically via prop update; do not close modal yet
  };

  const handleDecline = async () => {
      if (onDeclineBooking && booking) {
          setIsActionLoading(true);
          setLocalStatus('CANCELLED');
          await onDeclineBooking(booking.id);
          setIsActionLoading(false);
      }
      // UI transitions automatically via prop update; do not close modal yet
  };

  const handleStartTour = async () => {
      if (!booking) return;

      // Stop native scanner UI so background goes back to normal immediately on success
      await stopScannerUI();

      setIsActionLoading(true);
      setLocalStatus('STARTED');

      // Surgically update the Supabase bookings table
      try {
        const { error } = await supabase
            .from('bookings')
            .update({ status: 'started' })
            .eq('id', booking.id);
            
        if (error) console.error("Error setting status to started:", error);
      } catch (err) {
        console.error(err);
      }
      
      // Provide a haptic "double-thump" vibration
      if ('vibrate' in navigator) {
          navigator.vibrate([100, 50, 100]);
      }
      
      setIsActionLoading(false);

      // Trigger scan success animation
      setScanResult(guestName);
      setShowSuccessOverlay(true);
      setIsFadingOut(false);
      
      // Start fading out smoothly after 1300ms
      setTimeout(() => {
          setIsFadingOut(true);
      }, 1300);

      // Completely close scanner and finalize state after the 500ms fade animation completes (1300ms + 500ms)
      setTimeout(() => {
          setIsScannerOpen(false);
          setShowSuccessOverlay(false);
          setIsFadingOut(false);
          if (onStartExperience) {
              onStartExperience(booking);
          } else {
              handleClose();
          }
      }, 1800);
  };

  const handleStartScan = async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        let isGranted = false;
        
        // 1. Request Permissions
        if (typeof (BarcodeScanner as any).checkPermissions === 'function') {
          const checkRes = await (BarcodeScanner as any).checkPermissions();
          if (checkRes.camera === 'granted') {
            isGranted = true;
          } else if (typeof (BarcodeScanner as any).requestPermissions === 'function') {
            const reqRes = await (BarcodeScanner as any).requestPermissions();
            if (reqRes.camera === 'granted') {
              isGranted = true;
            }
          }
        } else {
          // Fallback to community checkPermission
          const status = await BarcodeScanner.checkPermission({ force: true });
          if (status.granted) {
            isGranted = true;
          }
        }

        // 2. Conditional Logic: Sonner toast if denied
        if (!isGranted) {
          toast("Camera permission is required to scan passes.", {
            style: {
              background: '#000000',
              color: '#FFFFFF',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              borderRadius: '1.5rem',
              padding: '16px',
              fontSize: '13px',
              fontWeight: 'bold',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              fontFamily: 'monospace'
            }
          });
          return;
        }

        // 3. Android Lifecycle Handling: make transparent & active
        document.documentElement.classList.add('scanner-active');
        document.body.classList.add('scanner-active');
        await BarcodeScanner.hideBackground();
        
        setIsNativeScanning(true);
        setIsScannerOpen(true);

        const result = await BarcodeScanner.startScan();

        // Cleanup Native Scanner explicitly so UI comes back instantly
        await stopScannerUI();

        if (result.hasContent) {
          if (currentStatus === 'PENDING' || currentStatus === 'REQUESTED') {
            setIsScannerOpen(false); // Close now
            toast("Please accept the request before checking in the guest.", {
              style: {
                background: '#000000',
                color: '#FFFFFF',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                borderRadius: '1.5rem',
                padding: '16px',
                fontSize: '13px',
                fontWeight: 'bold',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                fontFamily: 'monospace'
              }
            });
          } else {
            // Success! Leave isScannerOpen=true so handleStartTour can show the overlay!
            handleStartTour();
          }
        } else {
          // If no content (e.g. cancelled), close it
          setIsScannerOpen(false);
        }
      } catch (err) {
        console.error("Native scanner failed, falling back to web camera:", err);
        setIsNativeScanning(false);
        setIsWebScanning(true);
        setIsScannerOpen(true);
      }
    } else {
      // Browser platform
      setIsNativeScanning(false);
      setIsWebScanning(true);
      setIsScannerOpen(true);
    }
  };

  const guestName = booking.user_name || (booking as any).guestName || 'Guest';
  // Prioritize user_avatar/guestAvatar and DON'T fallback to booking.image (which is the listing photo)
  const guestAvatar = (booking as any).user_avatar || (booking as any).guestAvatar;
  
  const listingName = booking.title || (booking as any).tours?.title || (booking as any).business_spots?.name || '';
  const listingImage = booking.image || (booking as any).tours?.image || (booking as any).business_spots?.image || '';
  const listingAmount = Number(booking.amount ?? (booking as any).total_price ?? 0);
  const totalGuestsCount = Number(booking.guests || 1);
  const tableNumber = (booking as any).table || 'Table 12';
  const dietary = (booking as any).dietary || [];
  const notes = booking.notes || booking.message_to_host || "No special requirements shared by the guest.";
  
  const dateObj = new Date(booking.date);
  const formattedDate = dateObj.toLocaleDateString(locale, { weekday: 'long', month: 'short', day: 'numeric' });
  
  const isStayType = ((booking as any).category === 'Boutique Stay' || (booking as any).category === 'Stays' || (booking as any).category === 'hotel' || (booking as any).category === 'Hotel' || (booking as any).category === 'Accommodation') || (typeof listingName === 'string' && listingName.toLowerCase().includes('hotel'));
  const isStay = isStayType;
  
  let endDateObj = null;
  if (isStay) {
      endDateObj = (booking as any).end_date ? new Date((booking as any).end_date) : new Date(dateObj.getTime() + 24 * 60 * 60 * 1000);
  }
  const stayNights = endDateObj ? Math.max(1, Math.ceil((endDateObj.getTime() - dateObj.getTime()) / (1000 * 60 * 60 * 24))) : 0;
  
  const guestDetails = (booking as any).guest_details || {};
  const adults = guestDetails?.adults || booking.adults || (booking.guests ? booking.guests - (booking.children || 0) : 1);
  const children = guestDetails?.children || booking.children || 0;

  return (
    <div className="fixed inset-0 z-[6000] flex items-end sm:items-center justify-center pointer-events-none">
      
      {/* Backdrop */}
      <motion.div 
        onClick={handleClose}
        initial={{ opacity: 0 }}
        animate={isVisible ? { opacity: 1 } : { opacity: 0 }}
        transition={{ duration: 0.3, ease: "easeInOut" }}
        className={`absolute inset-0 bg-[#0C0C0E]/90 backdrop-blur-sm pointer-events-auto ${isNativeScanning ? 'opacity-0 pointer-events-none hidden' : ''}`}
      ></motion.div>

      {/* Modal Container */}
      <motion.div 
        initial={{ y: "100%" }}
        animate={isVisible ? { y: 0 } : { y: "100%" }}
        transition={{ 
          duration: 0.32, 
          ease: [0.32, 0.72, 0, 1] 
        }}
        className={`bg-[#0C0C0E] w-full h-full sm:max-w-md sm:h-[95vh] rounded-none sm:rounded-[3xl] sm:border sm:border-white/20 relative overflow-hidden flex flex-col pointer-events-auto will-change-transform transform-gpu ${isNativeScanning ? 'opacity-0 pointer-events-none hidden' : ''}`}
      >
        
        {/* Navigation Bar */}
        <div className="flex justify-between items-center px-6 pt-14 pb-4 shrink-0">
            <div className="size-10"></div>
            
            <h2 className="text-[11px] font-bold text-white/50 tracking-widest uppercase">
              {(currentStatus.toUpperCase() === 'PENDING' || currentStatus.toUpperCase() === 'REQUESTED') ? (language === 'ka' ? 'ახალი მოთხოვნა' : language === 'ru' ? 'Новый запрос' : 'New Request') : currentStatus}
            </h2>
            
            <button 
                onClick={handleClose}
                className="size-10 flex items-center justify-center text-white active:scale-90 transition-transform hover:text-white/70"
            >
                <span className="material-symbols-outlined text-2xl">keyboard_arrow_down</span>
            </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto no-scrollbar px-6 pt-6 pb-32">
            
            {/* Center Profile */}
            <div className="flex flex-col items-center mb-10">
                <div className="relative mb-6">
                    <div className="size-36 rounded-full overflow-hidden bg-[#0C0C0E] border border-white/20 flex items-center justify-center">
                        {guestAvatar ? (
                            <img 
                                src={guestAvatar} 
                                className="w-full h-full object-cover" 
                                alt={guestName} 
                            />
                        ) : (
                            <User size={64} className="text-white/40" weight="bold" />
                        )}
                    </div>
                </div>
                
                <h1 className="text-3xl font-black text-white mb-1.5 tracking-tight">{guestName}</h1>
                
                <button 
                    onClick={() => onReply((booking as any).user_id)}
                    className="mt-2 mb-2 px-4 py-1.5 rounded-full border border-white/20 flex items-center justify-center gap-2 active:scale-95 transition-all text-white hover:bg-white hover:text-black hover:border-white group"
                >
                    <MessageCircle className="w-3.5 h-3.5 stroke-[1.5px]" />
                    <span className="text-xs font-medium">Message</span>
                </button>
            </div>

            {/* Booked Listing / Tour Summary Card */}
            {(listingName || listingImage) && (
                <div className="mb-8 p-4 rounded-2xl bg-white/[0.04] border border-white/15 flex items-center gap-4">
                    <div className="size-16 rounded-xl overflow-hidden bg-zinc-900 border border-white/10 shrink-0 flex items-center justify-center">
                        {listingImage ? (
                            <img
                                src={listingImage}
                                alt={listingName || 'Listing'}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                            />
                        ) : (
                            <span className="material-symbols-outlined text-white/40 text-2xl">explore</span>
                        )}
                    </div>
                    <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-bold text-white leading-snug line-clamp-2">
                            {listingName}
                        </h3>
                        <div className="flex items-center gap-2 mt-1.5 text-xs font-semibold text-white/70 tabular-nums">
                            <span>{totalGuestsCount} {t('db_guests_suffix')}</span>
                            {listingAmount > 0 && (
                                <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-[#86E3A8] font-bold">₾{listingAmount.toLocaleString()}</span>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Prominent Reschedule Request Alert */}
            {['reschedule_requested', 'RESCHEDULE_REQUESTED'].includes(currentStatus) && (
                <div className="mb-8 p-6 bg-amber-500/10 border border-amber-500/20 rounded-[2rem] text-center">
                    <span className="material-symbols-outlined text-amber-500 text-3xl mb-2">event_repeat</span>
                    <h3 className="text-sm font-black text-amber-500 uppercase tracking-wider mb-1">Reschedule Requested</h3>
                    <p className="text-xs text-zinc-300 leading-relaxed mb-4">
                        The guest is requesting to change this booking's date/time.
                    </p>
                    <div className="py-4 px-4 bg-black/40 rounded-2xl mb-2 border border-white/5 space-y-2">
                        <div>
                            <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-0.5">Original Date</p>
                            <p className="text-sm font-bold text-zinc-400 line-through">{booking.date} @ {booking.time}</p>
                        </div>
                        <div className="border-t border-white/5 pt-2">
                            <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest mb-0.5">Proposed Date</p>
                            <p className="text-base font-black text-white">
                                {booking.proposed_date ? new Date(booking.proposed_date).toLocaleDateString(locale, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' }) : 'Unknown Date'}
                                {` @ ${booking.proposed_time || booking.time}`}
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {/* Info Cards Minimalist-Style */}
            <div className="space-y-0 border-t border-white/20 mt-8">
                <div className="py-6 border-b border-white/20 flex items-center">
                    <div className="flex-1">
                        <p className="text-sm font-medium text-white/60 mb-1">{isStay ? 'Stay Dates' : 'Schedule'}</p>
                        <div className="flex items-center gap-2">
                            <p className="text-[15px] font-bold text-white tracking-wide">
                                {isStay ? `${dateObj.toLocaleDateString(locale, { month: 'short', day: 'numeric' })} — ${endDateObj?.toLocaleDateString(locale, { month: 'short', day: 'numeric' })}` : `${formattedDate} • ${booking.time}`}
                            </p>
                            {isStay && <span className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest px-2 py-0.5 bg-white/5 rounded-full">({stayNights} Nights)</span>}
                        </div>
                    </div>
                </div>

                <div className="py-6 border-b border-white/20 flex items-center">
                    <div className="flex-1">
                        <p className="text-sm font-medium text-white/60 mb-2">Guests</p>
                        <div className="flex items-center gap-2 text-[15px] font-bold text-white tracking-wide">
                            <span className="material-symbols-outlined text-[18px] text-white/60">group</span>
                            <span>
                                {isStay
                                    ? `${adults} Adults${children > 0 ? `, ${children} Child${children > 1 ? 'ren' : ''}` : ''}`
                                    : `${totalGuestsCount} ${t('db_guests_suffix')}`}
                            </span>
                        </div>
                    </div>
                </div>

                {dietary && dietary.length > 0 && (
                    <div className="py-6 border-b border-white/20 flex items-center">
                        <div className="flex-1">
                            <p className="text-sm font-medium text-white/60 mb-2">Dietary Preferences</p>
                            <p className="text-[13px] font-medium text-white/70 leading-relaxed">
                                {formatDietaryText(dietary)}
                            </p>
                        </div>
                    </div>
                )}

                <div className="py-6 border-b border-white/20 flex flex-col gap-4">
                    <div className="flex items-center">
                        <div className="flex-1">
                            <p className="text-sm font-medium text-white/60 mb-1">Guest Message</p>
                            {notes ? (
                                <p className="text-sm font-medium text-white leading-relaxed italic">"{notes}"</p>
                            ) : (
                                <p className="text-sm font-medium text-white/40 italic">No notes provided</p>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <div className="mt-8 px-1 mb-8">
                <p className="text-sm font-medium text-white/60 mb-4">Recent Activity</p>
                <div className="relative pl-6 space-y-4">
                    <div className="relative">
                        <div className="absolute -left-6 top-1.5 size-1.5 rounded-full bg-white ring-4 ring-[#0C0C0E]"></div>
                        <p className="text-[11px] font-medium text-white/60">
                            Reservation created on {new Date(booking.created_at || booking.date).toLocaleDateString(locale, { month: 'short', day: 'numeric' })}, {booking.time}
                        </p>
                    </div>
                    {isStay && endDateObj && (
                        <>
                            <div className="relative">
                                <div className="absolute -left-6 top-1.5 size-1.5 rounded-full bg-white/40 ring-4 ring-[#0C0C0E]"></div>
                                <p className="text-[11px] font-bold text-white uppercase tracking-wider">
                                    Check-in: {dateObj.toLocaleDateString(locale, { month: 'short', day: 'numeric' })} after 14:00
                                </p>
                            </div>
                            <div className="relative">
                                <div className="absolute -left-6 top-1.5 size-1.5 rounded-full bg-white/40 ring-4 ring-[#0C0C0E]"></div>
                                <p className="text-[11px] font-bold text-white uppercase tracking-wider">
                                    Check-out: {endDateObj.toLocaleDateString(locale, { month: 'short', day: 'numeric' })} before 12:00
                                </p>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>

        <div className="px-6 py-6 bg-[#0C0C0E] border-t border-white/20 flex gap-3 pointer-events-auto shrink-0 w-full">
            {/* PENDING / REQUESTED Logic */}
            {(currentStatus.toUpperCase() === 'PENDING' || currentStatus.toUpperCase() === 'REQUESTED') && (
                <div className="w-full flex gap-3">
                    <button 
                        onClick={handleAccept}
                        disabled={isActionLoading}
                        className="flex-1 h-14 bg-white hover:bg-white/90 disabled:opacity-50 active:scale-95 transition-all rounded-2xl flex items-center justify-center gap-2 group border border-white text-black"
                    >
                        {isActionLoading ? (
                            <div className="size-5 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                        ) : (
                            <>
                                <span className="material-symbols-outlined font-thin text-xl">check</span>
                                <span className="text-[15px] font-bold">Accept</span>
                            </>
                        )}
                    </button>
                    <button 
                        onClick={handleDecline}
                        disabled={isActionLoading}
                        className="flex-1 h-14 bg-transparent border border-white/20 hover:bg-white/5 hover:border-white disabled:opacity-50 active:scale-95 transition-all rounded-2xl flex items-center justify-center gap-2 text-white group"
                    >
                        <span className="material-symbols-outlined font-thin text-xl">close</span>
                        <span className="text-[15px] font-bold">Decline</span>
                    </button>
                </div>
            )}

            {/* RESCHEDULE Logic */}
            {['reschedule_requested', 'RESCHEDULE_REQUESTED'].includes(currentStatus) && (
                <div className="w-full flex gap-3">
                    <button 
                        onClick={handleAcceptRescheduleLocal}
                        disabled={isActionLoading}
                        className="flex-1 h-14 bg-white hover:bg-white/90 disabled:opacity-50 active:scale-95 transition-all rounded-2xl flex items-center justify-center gap-2 group border border-white text-black font-bold text-sm"
                    >
                        {isActionLoading ? (
                            <div className="size-5 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                        ) : (
                            language === 'ka' ? 'ცვლილების მიღება' : language === 'ru' ? 'Принять' : 'Accept Change'
                        )}
                    </button>
                    <button 
                        onClick={handleDeclineRescheduleLocal}
                        disabled={isActionLoading}
                        className="flex-1 h-14 bg-transparent border border-white/20 hover:bg-white/5 hover:border-white disabled:opacity-50 active:scale-95 transition-all rounded-2xl flex items-center justify-center gap-2 text-white font-bold text-sm"
                    >
                        {language === 'ka' ? 'თავდაპირველის დატოვება' : language === 'ru' ? 'Оставить' : 'Keep Original'}
                    </button>
                </div>
            )}

            {/* CONFIRMED / PAID Logic */}
            {(currentStatus.toUpperCase() === 'CONFIRMED' || currentStatus.toUpperCase() === 'PAID') && (
                <div className="w-full">
                    {bookingIsToday ? (
                        <button 
                            onClick={handleStartScan}
                            className="w-full h-16 bg-white text-black hover:bg-white/90 active:scale-95 transition-all rounded-2xl flex items-center justify-center gap-2 group font-bold"
                        >
                            <span className="material-symbols-outlined font-thin text-2xl">qr_code_scanner</span>
                            <span className="text-[15px] uppercase tracking-widest">
                                {language === 'ka' ? 'QR კოდის სკანირება' : language === 'ru' ? 'Сканировать QR' : 'Scan QR Code'}
                            </span>
                        </button>
                    ) : (
                        <div className="w-full py-6 border border-white/10 bg-white/5 rounded-3xl flex flex-col items-center justify-center gap-2 text-white/60">
                            <div className="flex items-center gap-2">
                                <span className="material-symbols-outlined text-white/40 text-xl">verified</span>
                                <span className="text-[14px] font-black tracking-[0.2em] uppercase text-white/80">
                                    {language === 'ka' ? 'დადასტურებულია' : language === 'ru' ? 'ПОДТВЕРЖДЕНО' : 'CONFIRMED'}
                                </span>
                            </div>
                            <span className="text-[10px] font-medium text-white/30 text-center px-8 leading-relaxed italic">
                                {language === 'ka'
                                  ? (isLocalGuide
                                      ? 'Check-in სკანირება ხელმისაწვდომი იქნება ტურის ჩატარების დღეს.'
                                      : 'Check-in სკანირება ხელმისაწვდომი იქნება გამოცდილების დღეს.')
                                  : language === 'ru' ? 'Сканирование будет доступно в день бронирования.' : 
                                 'Check-in scanning will be available on the day of the experience.'}
                            </span>
                        </div>
                    )}
                </div>
            )}

            {/* ACTIVE / STARTED Logic */}
            {(currentStatus.toUpperCase() === 'STARTED' || currentStatus.toUpperCase() === 'IN_PROGRESS') && (
                <div className="w-full flex flex-col gap-3">
                    <div className="w-full py-4 border border-white/10 bg-white/5 rounded-2xl flex items-center justify-center gap-3 text-white">
                        <span className="material-symbols-outlined text-white font-black">check_circle</span>
                        <span className="text-[13px] font-black tracking-[0.2em] uppercase">
                            {language === 'ka' ? 'სტუმარი დარეგისტრირდა' : language === 'ru' ? 'Гость зарегистрирован' : 'Guest Checked In'}
                        </span>
                    </div>
                    
                    <div className="text-center text-[10px] text-white/40 tracking-wider font-bold uppercase">
                        {language === 'ka' ? 'ტური ავტომატურად დასრულდება' : language === 'ru' ? 'ТУР ЗАВЕРШИТСЯ АВТОМАТИЧЕСКИ' : 'TOUR AUTOMATICALLY COMPLETES AT END TIME'}
                    </div>

                    <button 
                        onClick={() => {
                            if (onFinishExperience) onFinishExperience(booking);
                            else handleClose();
                        }}
                        className="w-full h-12 bg-transparent text-white/40 border border-white/10 hover:bg-white/5 hover:text-white transition-all rounded-2xl flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider"
                    >
                        {language === 'ka' ? 'დასრულება' : language === 'ru' ? 'Завершить вручную' : 'Finish Manually'}
                    </button>
                </div>
            )}

            {/* OTHER Statuses Logic */}
            {currentStatus.toUpperCase() !== 'PENDING' && 
             currentStatus.toUpperCase() !== 'REQUESTED' &&
             !['reschedule_requested', 'RESCHEDULE_REQUESTED'].includes(currentStatus) && 
             currentStatus.toUpperCase() !== 'STARTED' && 
             currentStatus.toUpperCase() !== 'IN_PROGRESS' && 
             currentStatus.toUpperCase() !== 'CONFIRMED' && 
             currentStatus.toUpperCase() !== 'PAID' && (
                <div className="w-full flex items-center justify-center py-4">
                    <span className="text-[14px] font-black text-white/40 uppercase tracking-[0.2em]">{currentStatus}</span>
                </div>
            )}
        </div>

      </motion.div>

      {/* QR SCANNER UI OVERLAY */}
      {isScannerOpen && (
        <div className={`fixed inset-0 z-[7000] flex flex-col items-center justify-center overflow-hidden transition-opacity duration-500 ${isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100 animate-view-open'}`}>
            {/* Full-screen Camera Background */}
            <div className={`absolute inset-0 z-0 ${isNativeScanning ? 'bg-transparent' : 'bg-black'}`}>
                {isWebScanning && !showSuccessOverlay && (
                    <Scanner 
                        onScan={(result) => {
                            if (result && result.length > 0) {
                                if (currentStatus === 'PENDING' || currentStatus === 'REQUESTED') {
                                    alert("Please accept the request before checking in the guest.");
                                    setIsScannerOpen(false);
                                } else {
                                    handleStartTour();
                                }
                            }
                        }} 
                        formats={['qr_code']}
                        components={{
                             audio: false,
                             finder: false
                        }}
                        styles={{
                            container: { width: '100%', height: '100%' },
                            video: { width: '100%', height: '100%', objectFit: 'cover' }
                        }}
                    />
                )}
            </div>

            {/* Close Scanner */}
            <button 
                onClick={async (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    
                    // Stop scanning immediately
                    if (isNativeScanning && Capacitor.isNativePlatform()) {
                        try {
                            await BarcodeScanner.stopScan();
                        } catch (err) {
                            console.error(err);
                        }
                    }
                    
                    await stopScannerUI();
                    setIsScannerOpen(false);
                }}
                className="absolute top-14 right-6 size-12 flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 rounded-full z-[9000] pointer-events-auto cursor-pointer"
            >
                <span className="material-symbols-outlined text-3xl">close</span>
            </button>

            {/* Scanning Area */}
            <div className="relative size-64 rounded-[2rem] z-10 shadow-[0_0_0_9999px_rgba(0,0,0,0.65)] pointer-events-none">
                {/* Scanner Frame corners - set to high z-index so they sit above the laser line */}
                <div className="absolute top-0 left-0 size-8 border-t-2 border-l-2 border-white rounded-tl-[2rem] z-30 pointer-events-none"></div>
                <div className="absolute top-0 right-0 size-8 border-t-2 border-r-2 border-white rounded-tr-[2rem] z-30 pointer-events-none"></div>
                <div className="absolute bottom-0 left-0 size-8 border-b-2 border-l-2 border-white rounded-bl-[2rem] z-30 pointer-events-none"></div>
                <div className="absolute bottom-0 right-0 size-8 border-b-2 border-r-2 border-white rounded-br-[2rem] z-30 pointer-events-none"></div>

                {/* Inner clipped area so the scanner visual doesn't spill past the rounded border */}
                <div className="absolute inset-0 rounded-[2rem] overflow-hidden z-10 pointer-events-none">
                    {/* Modern Fade-out Scanning Overlay with laser line and blue gradient beneath */}
                    <div className="absolute left-0 right-0 h-44 z-10 pointer-events-none animate-scanner-laser flex flex-col">
                        {/* Stark white solid scan line */}
                        <div className="w-full h-[2.5px] bg-white shadow-[0_0_12px_rgba(255,255,255,1)]" />
                        
                        {/* Soft translucent sky-blue overlay that trails immediately beneath the white line */}
                        <div className="w-full h-full bg-gradient-to-b from-sky-400/40 via-sky-500/10 to-transparent" />
                    </div>
                </div>
            </div>

            <p className="mt-8 text-sm font-medium text-white/60 tracking-wider z-20 pointer-events-none">Position QR code within frame</p>

            {/* Simulated success trigger button for easy visual verification */}
            <button
                onClick={handleStartTour}
                className="mt-6 px-6 py-3.5 bg-emerald-500 hover:bg-emerald-600 rounded-full text-white font-black text-sm tracking-wide shadow-lg hover:scale-105 active:scale-95 transition-all z-30 pointer-events-auto cursor-pointer"
            >
                Simulate Successful Scan
            </button>

            {/* Success Overlay */}
            {showSuccessOverlay && (
                <div className="absolute inset-0 z-[8000] bg-[#0C0C0E] flex flex-col items-center justify-center animate-view-open">
                    <div className="size-36 flex items-center justify-center mb-6">
                        {lottieAnimation ? (
                            <Lottie 
                                animationData={lottieAnimation} 
                                loop={false} 
                                style={{ width: 140, height: 140 }} 
                            />
                        ) : (
                            <div className="size-28 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                                <svg className="w-16 h-16 text-emerald-400" viewBox="0 0 52 52">
                                    <motion.circle
                                        cx="26"
                                        cy="26"
                                        r="24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="3.5"
                                        initial={{ pathLength: 0 }}
                                        animate={{ pathLength: 1 }}
                                        transition={{ duration: 0.5, ease: "easeOut" }}
                                    />
                                    <motion.path
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="4.5"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        d="M16 27l7 7 14-14"
                                        initial={{ pathLength: 0 }}
                                        animate={{ pathLength: 1 }}
                                        transition={{ duration: 0.4, delay: 0.3, ease: "easeOut" }}
                                    />
                                </svg>
                            </div>
                        )}
                    </div>
                    <h2 className="text-2xl font-black text-white mb-1 tracking-tight">Guest Verified</h2>
                </div>
            )}
        </div>
      )}
    </div>
  );
};

export default ReservationDetailsModal;