import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Notification, Tour, BusinessSpot, Booking } from '../types';
import { useLanguage } from '../contexts/LanguageContext';

interface NotificationsViewProps {
  currentUserId?: string;
  notifications: Notification[];
  tours: Tour[];
  partners: BusinessSpot[];
  bookings: Booking[];
  markAsRead: (notificationId?: string) => void;
  clearAll: () => void;
  onBack: () => void;
  onAction?: (notification: Notification) => void;
  onViewTour?: (tourId: string) => void;
  onAcceptReschedule?: (bookingId: string, proposedDate: string, proposedTime: string) => Promise<void>;
  onDeclineReschedule?: (bookingId: string) => Promise<void>;
}

let hasInitiallyLoaded = false;

export const resetNotificationsState = () => {
    hasInitiallyLoaded = false;
};

const NotificationsView: React.FC<NotificationsViewProps> = ({ 
  currentUserId,
  notifications = [], 
  markAsRead, 
  clearAll, 
  onBack, 
  onAction, 
  onViewTour,
  tours = [],
  partners = [],
  bookings = [],
  onAcceptReschedule,
  onDeclineReschedule
}) => {
  const { t, language } = useLanguage();
  const [isExiting, setIsExiting] = useState(false);
  const [expandedRescheduleId, setExpandedRescheduleId] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'reservations' | 'messages'>('reservations');
  const [filterStatus, setFilterStatus] = useState<'All' | 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled'>('All');
  const [isVisualLoading, setIsVisualLoading] = useState(!hasInitiallyLoaded);

  React.useEffect(() => {
    if (!hasInitiallyLoaded) {
      setIsVisualLoading(true);
      const timer = setTimeout(() => {
        setIsVisualLoading(false);
        hasInitiallyLoaded = true;
      }, 1000); // 1s hydration phase
      return () => clearTimeout(timer);
    }
  }, []);

  const getTranslatedText = (key: string) => {
    if (!key) return '';
    const normalizedKey = key.trim().replace('!', '');
    
    switch (normalizedKey) {
      case 'Inbox': return t('nav_inbox') || 'Inbox';
      case 'Reservations': return t('nav_bookings') || 'Bookings';
      case 'Messages': return t('messages_header') || 'Messages';
      case 'Configure Reschedule Request':
      case 'ჯავშნის გადატანის მოთხოვნა':
      case 'Запрос на перенос':
        return language === 'ka' ? 'ჯავშნის გადატანის მოთხოვნა' : language === 'ru' ? 'Запрос на перенос' : 'Configure Reschedule Request';
      case 'Original Schedule':
      case 'თავდაპირველი დრო':
      case 'Исходное время':
        return language === 'ka' ? 'თავდაპირველი დრო' : language === 'ru' ? 'Исходное время' : 'Original Schedule';
      case 'Proposed':
      case 'შემოთავაზებული':
      case 'Предложенное':
        return language === 'ka' ? 'შემოთავაზებული' : language === 'ru' ? 'Предложенное' : 'Proposed';
      case 'Pending Date':
      case 'თარიღი მოლოდინშია':
      case 'Ожидание даты':
        return language === 'ka' ? 'თარიღი მოლოდინშია' : language === 'ru' ? 'Ожидание даты' : 'Pending Date';
      case 'Accept Change':
      case 'ცვლილების მიღება':
      case 'Принять':
        return language === 'ka' ? 'ცვლილების მიღება' : language === 'ru' ? 'Принять' : 'Accept Change';
      case 'Keep Original':
      case 'თავდაპირველის დატოვება':
      case 'Оставить':
        return language === 'ka' ? 'თავდაპირველის დატოვება' : language === 'ru' ? 'Оставить' : 'Keep Original';
      case 'Booking Details':
      case 'ჯავშნის დეტალები':
      case 'Детали брони':
        return language === 'ka' ? 'ჯავშნის დეტალები' : language === 'ru' ? 'Детали брони' : 'Booking Details';
      case 'No updates found.':
      case 'სიახლეები არ არის.':
      case 'Нет обновлений.':
        return language === 'ka' ? 'სიახლეები არ არის.' : language === 'ru' ? 'Нет обновлений.' : 'No updates found.';
      case 'All': return t('partners_type_all') || 'All';
      case 'Pending': return t('bookings_status_pending') || 'Pending';
      case 'Confirmed': return t('bookings_status_confirmed') || 'Confirmed';
      case 'Completed': return t('bookings_status_ended') || 'Completed';
      case 'Cancelled': return t('bookings_status_cancelled') || 'Cancelled';
      case 'ახალი ჯავშანი':
      case 'New Booking':
      case 'Новое бронирование':
        return language === 'ka' ? 'ახალი ჯავშანი!' : language === 'ru' ? 'Новое бронирование!' : 'New Booking!';
      case 'ჯავშანი შეცვლილია':
      case 'ჯავშანი შეიცვალა':
      case 'Booking Updated':
        return language === 'ka' ? 'ჯავშანი შეიცვალა!' : language === 'ru' ? 'Бронирование обновлено!' : 'Booking Updated!';
      case 'ჯავშანზე უარი თქვით':
      case 'Booking Declined':
        return language === 'ka' ? 'ჯავშანზე უარი თქვით' : language === 'ru' ? 'Бронирование отклонено' : 'Booking Declined';
      case 'ჯავშანი გაუქმდა':
      case 'Booking Cancelled':
        return language === 'ka' ? 'ჯავშანი გაუქმდა' : language === 'ru' ? 'Бронирование отменено' : 'Booking Cancelled';
      case 'Reschedule Requested':
      case 'დროის შეცვლის მოთხოვნა':
      case 'Запрос на изменение времени':
        return language === 'ka' ? 'დროის შეცვლის მოთხოვნა' : language === 'ru' ? 'Запрос на изменение времени' : 'Reschedule Requested';
      case 'Reschedule Approved':
      case 'დროის შეცვლა დაშვებულია':
      case 'Изменение времени одобрено':
        return language === 'ka' ? 'დროის შეცვლა დაშვებულია!' : language === 'ru' ? 'Изменение времени одобрено!' : 'Reschedule Approved!';
      case 'Reschedule Declined':
      case 'დროის შეცვლა უარყოფილია':
      case 'Изменение времени отклонено':
        return language === 'ka' ? 'დროის შეცვლა უარყოფილია' : language === 'ru' ? 'Изменение времени отклонено' : 'Reschedule Declined';
      case 'მოთხოვნა გაგზავნილია':
      case 'Request Sent':
      case 'Запрос отправлен':
        return language === 'ka' ? 'მოთხოვნა გაგზავნილია' : language === 'ru' ? 'Запрос отправлен' : 'Request Sent';
      case 'ჯავშანი დადასტურებულია':
      case 'Booking Confirmed':
      case 'Бронирование подтверждено':
        return language === 'ka' ? 'ჯავშანი დადასტურებულია!' : language === 'ru' ? 'Бронирование подтверждено!' : 'Booking Confirmed!';
      case 'ჯავშანი უარყოფილია':
      case 'Booking Rejected':
      case 'Бронирование отклонено':
        return language === 'ka' ? 'ჯავშანი უარყოფილია' : language === 'ru' ? 'Бронирование отклонено' : 'Booking Declined';
      case 'ახალი გამოხმაურება':
      case 'New Review':
      case 'Новый отзыв':
         return language === 'ka' ? 'ახალი გამოხმაურება' : language === 'ru' ? 'Новый отзыв' : 'New Review';
      default: return key;
    }
  };

  const handleAcceptRescheduleLocal = async (bookingId: string, proposedDate: string, proposedTime: string, notificationId: string) => {
    if (!onAcceptReschedule) return;
    setActionLoadingId(notificationId);
    try {
      await onAcceptReschedule(bookingId, proposedDate, proposedTime);
      setExpandedRescheduleId(null);
    } catch (e) {
      console.error(e);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDeclineRescheduleLocal = async (bookingId: string, notificationId: string) => {
    if (!onDeclineReschedule) return;
    setActionLoadingId(notificationId);
    try {
      await onDeclineReschedule(bookingId);
      setExpandedRescheduleId(null);
    } catch (e) {
      console.error(e);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Try to load initial notifications from the prop or the localStorage cache for instant 0ms hydration
  const [localNotifications, setLocalNotifications] = useState<Notification[]>(() => {
    if (notifications && notifications.length > 0) {
      return notifications;
    }
    if (currentUserId) {
      try {
        const cachedStr = localStorage.getItem(`appData_${currentUserId}`);
        if (cachedStr) {
          const parsed = JSON.parse(cachedStr);
          if (Array.isArray(parsed.notifications) && parsed.notifications.length > 0) {
            return parsed.notifications;
          }
        }
      } catch (e) {
        console.error('[NotificationsView] Cache read failed:', e);
      }
    }
    return notifications || [];
  });

  React.useEffect(() => {
    setLocalNotifications(notifications);
  }, [notifications]);

  // 🚀 ENRICH NOTIFICATIONS LOCALLY (Link missing images from global state)
  const enrichedNotifications = useMemo(() => {
    return localNotifications.map(n => {
      let image = "";
      
      // 1. Priority: Manual Lookup in Tours if tour_id exists
      if (n.tour_id) {
        const tour = tours.find(t => String(t.id) === String(n.tour_id));
        if (tour) image = tour.image;
      } 
      
      // 2. Priority: Manual Lookup in Partners if business_spot_id exists
      if (!image && n.business_spot_id) {
        const spot = partners.find(p => String(p.id) === String(n.business_spot_id));
        if (spot) image = spot.image;
      }

      // 3. Last Resort: Placeholder
      if (!image && n.type === 'booking') {
        image = "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&q=80&w=800";
      }

      return { ...n, bannerImage: image };
    });
  }, [localNotifications, tours, partners]);

  const filteredNotifications = useMemo(() => {
    let filtered = enrichedNotifications.filter(n => {
      const isBooking = n.type === 'booking' || n.type === 'reschedule';
      const isMessage = n.type === 'message';
      if (activeTab === 'reservations' && !isBooking) return false;
      if (activeTab === 'messages' && !isMessage) return false;
      return true;
    });

    if (activeTab === 'reservations' && filterStatus !== 'All') {
      filtered = filtered.filter(n => {
        const bObj = bookings.find(bk => String(bk.id) === String(n.booking_id));
        const bookingStatus = bObj ? bObj.status : null;
        
        let inferredStatus = 'Pending';
        const bStatus = (bookingStatus || '').toLowerCase();
        const titleLower = (n.title || '').toLowerCase();
        const msgLower = (n.message || '').toLowerCase();

        if (
          bStatus === 'confirmed' || 
          bStatus === 'paid' || 
          bStatus === 'in_progress' ||
          titleLower.includes('confirmed') || 
          msgLower.includes('confirmed') || 
          titleLower.includes('დადასტურებულია') || 
          titleLower.includes('დადასტურდა') ||
          msgLower.includes('დადასტურდა') ||
          msgLower.includes('დადასტურებულია')
        ) {
          inferredStatus = 'Confirmed';
        } else if (
          bStatus === 'cancelled' || 
          bStatus === 'declined' || 
          titleLower.includes('declined') || 
          msgLower.includes('declined') || 
          titleLower.includes('cancelled') || 
          msgLower.includes('cancelled') ||
          titleLower.includes('გაუქმებულია') || 
          titleLower.includes('უარყოფილია') ||
          msgLower.includes('გაუქმებულია') ||
          msgLower.includes('უარყოფილია')
        ) {
          inferredStatus = 'Cancelled';
        } else if (
          bStatus === 'completed' || 
          titleLower.includes('completed') || 
          msgLower.includes('completed') ||
          titleLower.includes('დასრულდა') || 
          msgLower.includes('დასრულდა')
        ) {
          inferredStatus = 'Completed';
        } else if (
          bStatus === 'pending' || 
          bStatus === 'requested' || 
          titleLower.includes('pending') ||
          msgLower.includes('pending') ||
          titleLower.includes('მოლოდინშია') ||
          msgLower.includes('მოლოდინშია') ||
          titleLower.includes('მოთხოვნა') ||
          msgLower.includes('მოთხოვნა') ||
          titleLower.includes('request') ||
          msgLower.includes('request')
        ) {
          inferredStatus = 'Pending';
        } else {
          inferredStatus = 'Pending';
        }

        return inferredStatus === filterStatus;
      });
    }

    return filtered;
  }, [enrichedNotifications, activeTab, filterStatus, bookings]);

  const handleBack = () => {
    onBack();
  };

  const renderNotificationItem = (n: any) => {
    const isBooking = n.type === 'booking' || n.type === 'reschedule';
    const isMessage = n.type === 'message';

    const bObj = bookings.find(bk => String(bk.id) === String(n.booking_id));
    const tourId = bObj?.tour_id || n.tour_id;
    const spotId = bObj?.business_spot_id || n.business_spot_id;
    const tour = tourId ? tours.find(t => String(t.id) === String(tourId)) : null;
    const partner = spotId ? partners.find(p => String(p.id) === String(spotId)) : null;
    const listingObj = tour || partner;
    
    // Fallback extraction for missing end_date
    let msgStartDate = bObj?.date;
    let msgEndDate = bObj?.end_date;
    
    // Look for format like "(2026-06-20 - 2026-06-25)" or just dates in message
    if (n.message) {
        const stayDateMatch = n.message.match(/(\d{4}-\d{2}-\d{2})\s*(?:-|—)\s*(\d{4}-\d{2}-\d{2})/);
        if (stayDateMatch) {
            msgStartDate = msgStartDate || stayDateMatch[1];
            msgEndDate = msgEndDate || stayDateMatch[2];
        } else if (!msgStartDate) {
            const singleDateMatch = n.message.match(/(\d{4}-\d{2}-\d{2})/);
            if (singleDateMatch) msgStartDate = singleDateMatch[1];
        }
    }

    // Comprehensive Stay Detection
    const tourCategory = (listingObj?.category || '').toLowerCase();
    const tourType = (listingObj?.type || '').toLowerCase();
    const tourBizType = ((listingObj as any)?.business_type || (listingObj as any)?.businessType || '').toLowerCase();
    
    // A stay MUST have an end date or stay-related keywords with two dates
    const isStay = !!msgEndDate && (
                   tourCategory.includes('stay') || 
                   tourCategory.includes('hotel') || 
                   tourBizType.includes('accommodation') ||
                   tourBizType.includes('hotel') ||
                   tourType === 'stay' || 
                   bObj?.booking_type === 'stay' || 
                   (listingObj?.title || (listingObj as any)?.name || '').toLowerCase().includes('hotel') ||
                   (bObj?.title || '').toLowerCase().includes('hotel'));

    const guestDetails = bObj?.guest_details || {};
    const adults = guestDetails?.adults || bObj?.adults || (bObj?.guests ? bObj.guests - (bObj.children || 0) : 1);
    const children = guestDetails?.children || bObj?.children || 0;
    const guestCountTotal = adults + children;

    const bookingStatus = bObj ? bObj.status : null;
    let inferredStatus = 'Pending';
    const bStatus = (bookingStatus || '').toLowerCase();
    const titleLower = (n.title || '').toLowerCase();
    const msgLower = (n.message || '').toLowerCase();

    if (
      bStatus === 'confirmed' || 
      bStatus === 'paid' || 
      bStatus === 'in_progress' ||
      titleLower.includes('confirmed') || 
      msgLower.includes('confirmed') || 
      titleLower.includes('დადასტურებულია') || 
      titleLower.includes('დადასტურდა') ||
      msgLower.includes('დადასტურდა') ||
      msgLower.includes('დადასტურებულია')
    ) {
      inferredStatus = 'Confirmed';
    } else if (
      bStatus === 'cancelled' || 
      bStatus === 'declined' || 
      titleLower.includes('declined') || 
      msgLower.includes('declined') || 
      titleLower.includes('cancelled') || 
      msgLower.includes('cancelled') ||
      titleLower.includes('გაუქმებულია') || 
      titleLower.includes('უარყოფილია') ||
      msgLower.includes('გაუქმებულია') ||
      msgLower.includes('უარყოფილია')
    ) {
      inferredStatus = 'Cancelled';
    } else if (
      bStatus === 'completed' || 
      titleLower.includes('completed') || 
      msgLower.includes('completed') ||
      titleLower.includes('დასრულდა') || 
      msgLower.includes('დასრულდა')
    ) {
      inferredStatus = 'Completed';
    } else if (
      bStatus === 'pending' || 
      bStatus === 'requested' || 
      titleLower.includes('pending') ||
      msgLower.includes('pending') ||
      titleLower.includes('მოლოდინშია') ||
      msgLower.includes('მოლოდინშია') ||
      titleLower.includes('მოთხოვნა') ||
      msgLower.includes('მოთხოვნა') ||
      titleLower.includes('request') ||
      msgLower.includes('request')
    ) {
      inferredStatus = 'Pending';
    } else {
      inferredStatus = 'Pending';
    }

    let statusClasses = 'border border-white/40 text-white font-medium';
    if (inferredStatus === 'Confirmed' || inferredStatus === 'Completed') {
        statusClasses = 'bg-white text-black font-bold border-transparent';
    }

    const avatarFallback = n.sender_name?.substring(0, 2).toUpperCase() || 'GH';
    
    const dateObj = new Date(n.created_at);
    let displayDateStr = '';
    let nightsBadge = null;

    const locale = language === 'ka' ? 'ka-GE' : language === 'ru' ? 'ru-RU' : 'en-US';

    if (msgStartDate) {
        const checkIn = new Date(msgStartDate);
        if (isStay && msgEndDate) {
            const checkOut = new Date(msgEndDate);
            const d1 = checkIn.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
            const d2 = checkOut.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
            displayDateStr = `${d1} — ${d2}`;
            
            const timeDiff = checkOut.getTime() - checkIn.getTime();
            const nights = Math.max(1, Math.round(timeDiff / (1000 * 3600 * 24)));
            nightsBadge = `(${nights} Night${nights > 1 ? 's' : ''})`;
        } else {
            const displayDate = checkIn.toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric'});
            const displayTime = bObj?.time || (msgStartDate.includes(' ') ? msgStartDate.split(' ')[1] : dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
            displayDateStr = `${displayDate}${bObj?.time ? ` - ${displayTime}` : ''}`;
        }
    } else {
       displayDateStr = dateObj.toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric'}) + ' - ' + dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    const propertyName = bObj?.title || tour?.title || null;

    return (
        <div 
            key={n.id} 
            className="bg-white dark:bg-[#0C0C0E] rounded-[32px] border border-zinc-200 dark:border-white/10 p-5 mb-4 group cursor-pointer active:scale-[0.99] transition-all relative overflow-hidden flex flex-col gap-4 shadow-sm dark:shadow-xl"
            onClick={async () => {
                if (actionLoadingId === n.id) return;
                
                if (n.type === 'reschedule') {
                    setExpandedRescheduleId(expandedRescheduleId === n.id ? null : n.id);
                } else {
                    if (onAction) {
                        setActionLoadingId(n.id);
                        try {
                            await onAction(n);
                        } finally {
                            setActionLoadingId(null);
                        }
                    }
                }
            }}
        >
            <div className="flex justify-between items-start gap-4">
               <h4 className="text-lg font-bold text-zinc-900 dark:text-white leading-tight line-clamp-2 pr-2">{getTranslatedText(n.title)}</h4>
               {(isBooking || n.type === 'listing_status') && (
                 <span className={`text-[10px] uppercase tracking-wider px-3 py-1.5 rounded-full shrink-0 ${statusClasses}`}>
                    {getTranslatedText(inferredStatus)}
                 </span>
               )}
            </div>

            {propertyName && (
                <p className="text-zinc-500 dark:text-zinc-400 text-sm font-bold mt-[-8px] leading-tight mb-1">{propertyName}</p>
            )}

            {(isStay && msgEndDate) ? (
                <div className="flex flex-col gap-0.5 mt-[-4px] mb-1">
                    <p className="text-[11px] font-black text-zinc-900 dark:text-white uppercase tracking-widest flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-white/40"></span>
                        {language === 'ka' ? 'მიღება' : language === 'ru' ? 'Заезд' : 'Check-in'}: {msgStartDate ? new Date(msgStartDate).toLocaleDateString(locale, { month: 'short', day: 'numeric' }) : displayDateStr.split(' - ')[0]} {language === 'ka' ? '14:00-ის შემდეგ' : language === 'ru' ? 'после 14:00' : 'after 14:00'}
                    </p>
                    <p className="text-[11px] font-black text-zinc-900 dark:text-white uppercase tracking-widest flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-white/40"></span>
                        {language === 'ka' ? 'გაწერა' : language === 'ru' ? 'Выезд' : 'Check-out'}: {new Date(msgEndDate).toLocaleDateString(locale, { month: 'short', day: 'numeric' })} {language === 'ka' ? '12:00-მდე' : language === 'ru' ? 'до 12:00' : 'before 12:00'}
                    </p>
                </div>
            ) : (msgStartDate || n.created_at) && (
                <div className="flex items-center gap-1.5 text-zinc-500 dark:text-white/40 text-[10px] font-black uppercase tracking-widest mt-[-6px] mb-1">
                    {displayDateStr}
                </div>
            )}

            {n.type === 'reschedule' && expandedRescheduleId === n.id && bObj && (
                <div className="mt-2 p-5 bg-zinc-100 dark:bg-black/40 border border-zinc-200 dark:border-white/10 rounded-2xl space-y-4 animate-view-open" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center gap-2 text-zinc-900 dark:text-white">
                        <span className="material-symbols-outlined text-xl">event_repeat</span>
                        <p className="text-[11px] font-black uppercase tracking-wider">{getTranslatedText('Configure Reschedule Request')}</p>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-3 py-3 px-4 bg-white dark:bg-[#0C0C0E] mx-auto rounded-2xl border border-zinc-200 dark:border-white/5">
                        <div>
                        <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-1">{getTranslatedText('Original Schedule')}</p>
                        <p className="text-xs font-bold text-zinc-400 line-through truncate">
                            {bObj.date}
                        </p>
                        <p className="text-[11px] font-medium text-zinc-500 line-through">
                            at {bObj.time}
                        </p>
                        </div>
                        <div className="border-l border-zinc-200 dark:border-white/5 pl-4">
                        <p className="text-[9px] font-black text-zinc-900 dark:text-white uppercase tracking-widest mb-1">{getTranslatedText('Proposed')}</p>
                        <p className="text-xs font-black text-zinc-900 dark:text-white truncate">
                            {bObj.proposed_date ? new Date(bObj.proposed_date).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) : getTranslatedText('Pending Date')}
                        </p>
                        <p className="text-[11px] font-bold text-zinc-900 dark:text-white">
                            at {bObj.proposed_time || bObj.time}
                        </p>
                        </div>
                    </div>

                    <div className="flex gap-2">
                        <button
                        disabled={actionLoadingId === n.id}
                        onClick={() => handleAcceptRescheduleLocal(bObj.id, bObj.proposed_date || bObj.date, bObj.proposed_time || bObj.time, n.id)}
                        className="flex-1 h-10 bg-zinc-900 dark:bg-white hover:bg-black dark:hover:bg-white/90 disabled:opacity-50 text-white dark:text-black rounded-xl font-bold text-[11px] uppercase tracking-wider flex items-center justify-center gap-1 active:scale-95 transition-all"
                        >
                        {actionLoadingId === n.id ? (
                            <div className="size-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                        ) : (
                            getTranslatedText('Accept Change')
                        )}
                        </button>
                        <button
                        disabled={actionLoadingId === n.id}
                        onClick={() => handleDeclineRescheduleLocal(bObj.id, n.id)}
                        className="flex-1 h-10 bg-transparent hover:bg-zinc-100 dark:hover:bg-white/5 border border-zinc-300 dark:border-white/20 hover:border-zinc-400 dark:hover:border-white text-zinc-900 dark:text-white rounded-xl font-bold text-[11px] uppercase tracking-wider flex items-center justify-center gap-1 active:scale-95 transition-all"
                        >
                        {actionLoadingId === n.id ? (
                            <div className="size-4 border-2 border-white/35 border-t-white rounded-full animate-spin" />
                        ) : (
                            getTranslatedText('Keep Original')
                        )}
                        </button>
                    </div>
                </div>
            )}

            {isMessage && (
               <p className="text-sm text-zinc-600 dark:text-zinc-400 italic leading-relaxed line-clamp-2">
                  "{n.message}"
               </p>
            )}

            {!isBooking && !isMessage && n.type !== 'listing_status' && (
                <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed mt-1">{getTranslatedText(n.message)}</p>
            )}

            <div className="flex items-center justify-between mt-2 pt-4 border-t border-zinc-200 dark:border-white/5">
                <div className="flex items-center gap-3">
                    <div className="size-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-[10px] font-black text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 overflow-hidden shadow-inner">
                        {n.sender_avatar ? <img src={n.sender_avatar} className="w-full h-full object-cover" /> : avatarFallback}
                    </div>
                    {isBooking && (
                        <div className="bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 text-zinc-900 dark:text-white text-[11px] font-medium px-3 py-1.5 rounded-full flex items-center gap-1">
                            {isStay ? (
                                <>👤 {guestCountTotal} Guests</>
                            ) : (
                                n.message?.match(/(\d+)\s*(guests|people|person|pax|guest)/i)?.[0] || getTranslatedText('Booking Details')
                            )}
                        </div>
                    )}
                    {isMessage && (
                        <div className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                            {n.sender_name}
                        </div>
                    )}
                </div>
                
                <span className="material-symbols-outlined text-zinc-400 dark:text-white/40 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">
                    {actionLoadingId === n.id && n.type !== 'reschedule' ? (
                        <div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                        "chevron_right"
                    )}
                </span>
            </div>
        </div>
    );
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 30 }}
      animate={isExiting ? { opacity: 0, y: 30 } : { opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
      className="fixed inset-0 z-[5000] bg-white dark:bg-[#09090b] flex flex-col font-sans text-black dark:text-white"
    >
      <header className="pt-14 px-6 pb-4 shrink-0">
        <div className="flex justify-between items-center mb-6">
           <h1 className="text-[28px] font-black tracking-tight leading-tight">{getTranslatedText('Inbox')}</h1>
           <button onClick={handleBack} className="p-1 text-zinc-400 hover:text-black dark:hover:text-white active:scale-95 transition-all">
              <span className="material-symbols-outlined text-2xl">close</span>
           </button>
        </div>

        {/* Top Toggle */}
        <div className="flex bg-zinc-200 dark:bg-[#09090b] p-1 rounded-full border border-zinc-300 dark:border-white/10 mb-4 h-12 relative">
            <motion.button 
                whileTap={{ scale: 0.95 }}
                onClick={() => setActiveTab('reservations')}
                className={`flex-1 rounded-full text-sm font-bold transition-colors relative z-10 flex items-center justify-center ${activeTab === 'reservations' ? 'text-black dark:text-black' : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white/80'}`}
            >
                {activeTab === 'reservations' && (
                    <motion.div
                        layoutId="activeTabIndicator"
                        className="absolute inset-0 bg-white rounded-full -z-10 shadow-sm"
                        transition={{ type: "spring", stiffness: 500, damping: 30 }}
                    />
                )}
                {getTranslatedText('Reservations')}
            </motion.button>
            <motion.button 
                whileTap={{ scale: 0.95 }}
                onClick={() => setActiveTab('messages')}
                className={`flex-1 rounded-full text-sm font-bold transition-colors relative z-10 flex items-center justify-center ${activeTab === 'messages' ? 'text-black dark:text-black' : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white/80'}`}
            >
                {activeTab === 'messages' && (
                    <motion.div
                        layoutId="activeTabIndicator"
                        className="absolute inset-0 bg-white rounded-full -z-10 shadow-sm"
                        transition={{ type: "spring", stiffness: 500, damping: 30 }}
                    />
                )}
                {getTranslatedText('Messages')}
            </motion.button>
        </div>

        {/* Filter Pills */}
        <div className="flex overflow-x-auto no-scrollbar gap-2 -mx-6 px-6 pb-2">
            {['All', 'Pending', 'Confirmed', 'Completed', 'Cancelled'].map((status) => (
                <motion.button
                    whileTap={{ scale: 0.95 }}
                    key={status}
                    onClick={() => setFilterStatus(status as any)}
                    className={`relative shrink-0 px-5 py-2 rounded-full text-xs font-bold transition-colors border z-10 ${
                        filterStatus === status 
                        ? 'text-zinc-900 dark:text-black border-transparent' 
                        : 'bg-transparent text-zinc-500 border-zinc-200 dark:border-white/10 dark:text-zinc-400 hover:border-zinc-300 dark:hover:border-white/20'
                    }`}
                >
                    {filterStatus === status && (
                        <motion.div
                            layoutId="activeFilterIndicator"
                            className="absolute inset-0 bg-zinc-200 dark:bg-white rounded-full -z-10 shadow-sm"
                            transition={{ type: "spring", stiffness: 500, damping: 30 }}
                        />
                    )}
                    {getTranslatedText(status)}
                </motion.button>
            ))}
        </div>
      </header>

      <main className="flex-1 overflow-y-auto no-scrollbar px-6 pb-8 pt-2">
          <div className="space-y-4">
              {isVisualLoading ? (
                  <>
                      {[1, 2, 3].map(i => (
                          <div key={i} className="bg-white dark:bg-[#0C0C0E] rounded-[32px] border border-zinc-200 dark:border-white/10 p-5 w-full h-[140px] animate-pulse shadow-sm dark:shadow-xl">
                              <div className="flex justify-between">
                                  <div className="h-6 w-3/4 bg-zinc-200 dark:bg-white/10 rounded-full"></div>
                                  <div className="h-6 w-16 bg-zinc-200 dark:bg-white/10 rounded-full"></div>
                              </div>
                              <div className="h-4 w-1/2 bg-zinc-200 dark:bg-white/10 rounded-full mt-3"></div>
                              <div className="flex items-center gap-3 mt-6">
                                  <div className="size-8 rounded-full bg-zinc-200 dark:bg-white/10"></div>
                                  <div className="h-6 w-20 bg-zinc-200 dark:bg-white/10 rounded-full"></div>
                              </div>
                          </div>
                      ))}
                  </>
              ) : filteredNotifications.length > 0 ? (
                  filteredNotifications.map(renderNotificationItem)
              ) : (
                  <div className="text-center py-20">
                      <span className="material-symbols-outlined text-4xl text-zinc-300 dark:text-zinc-700 mb-3">inbox</span>
                      <p className="text-sm font-medium text-zinc-400">{getTranslatedText('No updates found.')}</p>
                  </div>
              )}
          </div>
      </main>
    </motion.div>
  );
};

export default NotificationsView;