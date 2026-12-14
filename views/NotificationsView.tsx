import React, { useState, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Notification, Tour, BusinessSpot, Booking } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { formatNotificationCopy } from '../services/notificationLocalization';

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
  onAcceptBooking?: (bookingId: string) => Promise<void> | void;
  onDeclineBooking?: (bookingId: string) => Promise<void> | void;
}

let hasInitiallyLoaded = false;

export const resetNotificationsState = () => {
  hasInitiallyLoaded = false;
};

type FilterStatusType = 'All' | 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled';
type InferredStatusType = 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled';

interface BookingEntry {
  notification: Notification & { bannerImage?: string };
  booking?: Booking;
  inferredStatus: InferredStatusType;
  guestCount: number;
  guestName: string;
  guestAvatar?: string;
  displayDateStr: string;
  isStay: boolean;
  msgStartDate?: string;
  msgEndDate?: string;
}

interface GroupedTourBooking {
  groupKey: string;
  tourId?: string;
  spotId?: string;
  listingTitle: string;
  coverImage: string;
  items: BookingEntry[];
  bookedPeopleCount: number;
  bookingsCount: number;
  latestDateLabel: string;
  statusCounts: Record<InferredStatusType, number>;
  primaryStatus: InferredStatusType;
  avatars: { name: string; avatar?: string }[];
  totalAmount: number;
}

const formatBookedPeopleText = (count: number, language: string): string => {
  if (count <= 0) {
    if (language === 'ka') return 'ჯავშნები გაუქმებულია';
    if (language === 'ru') return 'Бронирования отменены';
    return 'Bookings cancelled';
  }
  if (language === 'ka') {
    const suffix = count % 10 === 8 || count % 10 === 9 ? 'მ' : 'მა';
    return `დაჯავშნა ${count}-${suffix} ადამიანმა`;
  }
  if (language === 'ru') {
    return `Забронировано: ${count} чел.`;
  }
  return `Booked by ${count} ${count === 1 ? 'person' : 'people'}`;
};

const formatBookingsCountText = (count: number, language: string): string => {
  if (language === 'ka') {
    return `${count} ჯავშანი`;
  }
  if (language === 'ru') {
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) return `${count} бронирование`;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} бронирования`;
    return `${count} бронирований`;
  }
  return `${count} ${count === 1 ? 'booking' : 'bookings'}`;
};

const parseSafeDate = (raw?: string): Date | null => {
  if (!raw) return null;
  const clean = raw.split(' ')[0];
  const parts = clean.split('-').map(Number);
  if (parts.length === 3 && !parts.some(Number.isNaN)) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
};

const inferBookingStatus = (
  n: Notification,
  bObj?: Booking,
  cancelledBookingIds?: Set<string>,
  confirmedBookingIds?: Set<string>,
  localStatusOverrides?: Record<string, { status: InferredStatusType; date?: string; time?: string }>
): InferredStatusType => {
  if (n.booking_id && localStatusOverrides?.[String(n.booking_id)]) {
    return localStatusOverrides[String(n.booking_id)].status;
  }
  if (localStatusOverrides?.[n.id]) {
    return localStatusOverrides[n.id].status;
  }
  if (n.booking_id && cancelledBookingIds?.has(String(n.booking_id))) {
    return 'Cancelled';
  }

  const bStatus = (bObj?.status || '').toLowerCase();
  const titleLower = (n.title || '').toLowerCase();
  const msgLower = (n.message || '').toLowerCase();

  if (
    bStatus === 'cancelled' ||
    bStatus === 'declined' ||
    bStatus === 'refunded' ||
    titleLower.includes('declined') ||
    msgLower.includes('declined') ||
    titleLower.includes('cancelled') ||
    msgLower.includes('cancelled') ||
    titleLower.includes('გაუქმებულია') ||
    titleLower.includes('გაუქმდა') ||
    titleLower.includes('უარყოფილია') ||
    titleLower.includes('უარი თქვით') ||
    msgLower.includes('გაუქმებულია') ||
    msgLower.includes('გაუქმდა') ||
    msgLower.includes('უარყოფილია')
  ) {
    return 'Cancelled';
  }
  if (
    (n.booking_id && confirmedBookingIds?.has(String(n.booking_id))) ||
    bStatus === 'confirmed' ||
    bStatus === 'paid' ||
    bStatus === 'started' ||
    bStatus === 'in_progress' ||
    titleLower.includes('confirmed') ||
    msgLower.includes('confirmed') ||
    titleLower.includes('დადასტურებულია') ||
    titleLower.includes('დადასტურდა') ||
    msgLower.includes('დადასტურდა') ||
    msgLower.includes('დადასტურებულია')
  ) {
    return 'Confirmed';
  }
  if (
    bStatus === 'completed' ||
    titleLower.includes('completed') ||
    msgLower.includes('completed') ||
    titleLower.includes('დასრულდა') ||
    msgLower.includes('დასრულდა')
  ) {
    return 'Completed';
  }
  return 'Pending';
};

const popupVariants = {
  enter: (direction: number) => ({
    x: direction === 0 ? 0 : direction > 0 ? 60 : -60,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (direction: number) => ({
    x: direction > 0 ? -60 : 60,
    opacity: 0,
  }),
};

const NotificationsView: React.FC<NotificationsViewProps> = ({
  currentUserId,
  notifications = [],
  markAsRead,
  onBack,
  onAction,
  onViewTour,
  tours = [],
  partners = [],
  bookings = [],
  onAcceptReschedule,
  onDeclineReschedule,
  onAcceptBooking,
  onDeclineBooking,
}) => {
  const { t, language } = useLanguage();
  const locale = language === 'ka' ? 'ka-GE' : language === 'ru' ? 'ru-RU' : 'en-US';

  const [selectedGroupKey, setSelectedGroupKey] = useState<string | null>(null);
  const [localStatusOverrides, setLocalStatusOverrides] = useState<
    Record<string, { status: InferredStatusType; date?: string; time?: string }>
  >({});
  const [localBookings, setLocalBookings] = useState<Booking[]>(bookings);

  React.useEffect(() => {
    setLocalBookings(bookings);
  }, [bookings]);

  const [[popupFilterStatus, popupDirection], setPopupFilterState] = useState<[FilterStatusType, number]>(['All', 0]);
  const filterSequence: FilterStatusType[] = ['All', 'Pending', 'Confirmed', 'Completed', 'Cancelled'];
  const [expandedRescheduleId, setExpandedRescheduleId] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'reservations' | 'messages'>('reservations');
  const [filterStatus, setFilterStatus] = useState<FilterStatusType>('All');
  const [isVisualLoading, setIsVisualLoading] = useState(!hasInitiallyLoaded);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  React.useEffect(() => {
    if (!hasInitiallyLoaded) {
      setIsVisualLoading(true);
      const timer = setTimeout(() => {
        setIsVisualLoading(false);
        hasInitiallyLoaded = true;
      }, 600);
      return () => clearTimeout(timer);
    }
  }, []);

  React.useEffect(() => {
    if (notifications.some((n) => !n.is_read)) {
      markAsRead();
    }
  }, [notifications, markAsRead]);

  const getTranslatedText = (key: string) => {
    if (!key) return '';
    const normalizedKey = key.trim().replace('!', '');

    switch (normalizedKey) {
      case 'Inbox':
        return t('nav_inbox') || 'Inbox';
      case 'Reservations':
        return t('nav_bookings') || 'Bookings';
      case 'Messages':
        return t('messages_header') || 'Messages';
      case 'Configure Reschedule Request':
      case 'ჯავშნის გადატანის მოთხოვნა':
      case 'Запрос на перенос':
        return language === 'ka'
          ? 'ჯავშნის გადატანის მოთხოვნა'
          : language === 'ru'
          ? 'Запрос на перенос'
          : 'Configure Reschedule Request';
      case 'Original Schedule':
      case 'თავდაპირველი დრო':
      case 'Исходное время':
        return language === 'ka'
          ? 'თავდაპირველი დრო'
          : language === 'ru'
          ? 'Исходное время'
          : 'Original Schedule';
      case 'Proposed':
      case 'შემოთავაზებული':
      case 'Предложенное':
        return language === 'ka'
          ? 'შემოთავაზებული'
          : language === 'ru'
          ? 'Предложенное'
          : 'Proposed';
      case 'Pending Date':
      case 'თარიღი მოლოდინშია':
      case 'Ожидание даты':
        return language === 'ka'
          ? 'თარიღი მოლოდინშია'
          : language === 'ru'
          ? 'Ожидание даты'
          : 'Pending Date';
      case 'Accept Change':
      case 'ცვლილების მიღება':
      case 'Принять':
        return language === 'ka'
          ? 'ცვლილების მიღება'
          : language === 'ru'
          ? 'Принять'
          : 'Accept Change';
      case 'Keep Original':
      case 'თავდაპირველის დატოვება':
      case 'Оставить':
        return language === 'ka'
          ? 'თავდაპირველის დატოვება'
          : language === 'ru'
          ? 'Оставить'
          : 'Keep Original';
      case 'Booking Details':
      case 'ჯავშნის დეტალები':
      case 'Детали брони':
        return language === 'ka'
          ? 'ჯავშნის დეტალები'
          : language === 'ru'
          ? 'Детали брони'
          : 'Booking Details';
      case 'No updates found.':
      case 'სიახლეები არ არის.':
      case 'Нет обновлений.':
        return language === 'ka'
          ? 'სიახლეები არ არის.'
          : language === 'ru'
          ? 'Нет обновлений.'
          : 'No updates found.';
      case 'All':
        return t('partners_type_all') || 'All';
      case 'Pending':
        return t('bookings_status_pending') || 'Pending';
      case 'Confirmed':
        return t('bookings_status_confirmed') || 'Confirmed';
      case 'Completed':
        return t('bookings_status_ended') || 'Completed';
      case 'Cancelled':
        return t('bookings_status_cancelled') || 'Cancelled';
      case 'ახალი ჯავშანი':
      case 'New Booking':
      case 'Новое бронирование':
        return language === 'ka'
          ? 'ახალი ჯავშანი!'
          : language === 'ru'
          ? 'Новое бронирование!'
          : 'New Booking!';
      case 'ჯავშანი შეცვლილია':
      case 'ჯავშანი შეიცვალა':
      case 'Booking Updated':
        return language === 'ka'
          ? 'ჯავშანი შეიცვალა!'
          : language === 'ru'
          ? 'Бронирование обновлено!'
          : 'Booking Updated!';
      case 'ჯავშანზე უარი თქვით':
      case 'Booking Declined':
        return language === 'ka'
          ? 'ჯავშანზე უარი თქვით'
          : language === 'ru'
          ? 'Бронирование отклонено'
          : 'Booking Declined';
      case 'ჯავშანი გაუქმდა':
      case 'Booking Cancelled':
        return language === 'ka'
          ? 'ჯავშანი გაუქმდა'
          : language === 'ru'
          ? 'Бронирование отменено'
          : 'Booking Cancelled';
      case 'Reschedule Requested':
      case 'დროის შეცვლის მოთხოვნა':
      case 'Запрос на изменение времени':
        return language === 'ka'
          ? 'დროის შეცვლის მოთხოვნა'
          : language === 'ru'
          ? 'Запрос на изменение времени'
          : 'Reschedule Requested';
      case 'Reschedule Approved':
      case 'დროის შეცვლა დაშვებულია':
      case 'Изменение времени одобрено':
        return language === 'ka'
          ? 'დროის შეცვლა დაშვებულია!'
          : language === 'ru'
          ? 'Изменение времени одобрено!'
          : 'Reschedule Approved!';
      case 'Reschedule Declined':
      case 'დროის შეცვლა უარყოფილია':
      case 'Изменение времени отклонено':
        return language === 'ka'
          ? 'დროის შეცვლა უარყოფილია'
          : language === 'ru'
          ? 'Изменение времени отклонено'
          : 'Reschedule Declined';
      case 'მოთხოვნა გაგზავნილია':
      case 'Request Sent':
      case 'Запрос отправлен':
        return language === 'ka'
          ? 'მოთხოვნა გაგზავნილია'
          : language === 'ru'
          ? 'Запрос отправлен'
          : 'Request Sent';
      case 'ჯავშანი დადასტურებულია':
      case 'Booking Confirmed':
      case 'Бронирование подтверждено':
        return language === 'ka'
          ? 'ჯავშანი დადასტურებულია!'
          : language === 'ru'
          ? 'Бронирование подтверждено!'
          : 'Booking Confirmed!';
      case 'ჯავშანი უარყოფილია':
      case 'Booking Rejected':
      case 'Бронирование отклонено':
        return language === 'ka'
          ? 'ჯავშანი უარყოფილია'
          : language === 'ru'
          ? 'Бронирование отклонено'
          : 'Booking Declined';
      case 'ახალი გამოხმაურება':
      case 'New Review':
      case 'Новый отзыв':
        return language === 'ka'
          ? 'ახალი გამოხმაურება'
          : language === 'ru'
          ? 'Новый отзыв'
          : 'New Review';
      default:
        return key;
    }
  };

  const handleAcceptRescheduleLocal = async (
    bookingId: string,
    proposedDate: string,
    proposedTime: string,
    notificationId: string
  ) => {
    setActionLoadingId(notificationId);
    setLocalStatusOverrides((prev) => ({
      ...prev,
      [bookingId]: { status: 'Confirmed', date: proposedDate, time: proposedTime },
      [notificationId]: { status: 'Confirmed', date: proposedDate, time: proposedTime },
    }));
    setLocalBookings((prev) =>
      prev.map((b) =>
        String(b.id) === String(bookingId)
          ? {
              ...b,
              status: 'CONFIRMED',
              date: proposedDate,
              time: proposedTime,
              proposed_date: undefined,
              proposed_time: undefined,
            }
          : b
      )
    );
    setExpandedRescheduleId(null);
    try {
      if (onAcceptReschedule) {
        await onAcceptReschedule(bookingId, proposedDate, proposedTime);
      }
    } catch (e) {
      console.error('[NotificationsView] Accept reschedule failed:', e);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDeclineRescheduleLocal = async (
    bookingId: string,
    notificationId: string
  ) => {
    setActionLoadingId(notificationId);
    setLocalStatusOverrides((prev) => ({
      ...prev,
      [bookingId]: { status: 'Confirmed' },
      [notificationId]: { status: 'Confirmed' },
    }));
    setLocalBookings((prev) =>
      prev.map((b) =>
        String(b.id) === String(bookingId)
          ? {
              ...b,
              status: 'CONFIRMED',
              proposed_date: undefined,
              proposed_time: undefined,
            }
          : b
      )
    );
    setExpandedRescheduleId(null);
    try {
      if (onDeclineReschedule) {
        await onDeclineReschedule(bookingId);
      }
    } catch (e) {
      console.error('[NotificationsView] Decline reschedule failed:', e);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleAcceptBookingLocal = async (
    bookingId: string,
    notificationId?: string
  ) => {
    if (notificationId) setActionLoadingId(notificationId);
    setLocalStatusOverrides((prev) => ({
      ...prev,
      [bookingId]: { status: 'Confirmed' },
      ...(notificationId ? { [notificationId]: { status: 'Confirmed' } } : {}),
    }));
    setLocalBookings((prev) =>
      prev.map((b) =>
        String(b.id) === String(bookingId)
          ? { ...b, status: 'CONFIRMED' }
          : b
      )
    );
    try {
      if (onAcceptBooking) {
        await onAcceptBooking(bookingId);
      }
    } catch (e) {
      console.error('[NotificationsView] Accept booking failed:', e);
    } finally {
      if (notificationId) setActionLoadingId(null);
    }
  };

  const handleDeclineBookingLocal = async (
    bookingId: string,
    notificationId?: string
  ) => {
    if (notificationId) setActionLoadingId(notificationId);
    setLocalStatusOverrides((prev) => ({
      ...prev,
      [bookingId]: { status: 'Cancelled' },
      ...(notificationId ? { [notificationId]: { status: 'Cancelled' } } : {}),
    }));
    setLocalBookings((prev) =>
      prev.map((b) =>
        String(b.id) === String(bookingId)
          ? { ...b, status: 'DECLINED' }
          : b
      )
    );
    try {
      if (onDeclineBooking) {
        await onDeclineBooking(bookingId);
      }
    } catch (e) {
      console.error('[NotificationsView] Decline booking failed:', e);
    } finally {
      if (notificationId) setActionLoadingId(null);
    }
  };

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

  const enrichedNotifications = useMemo(() => {
    return localNotifications.map((n) => {
      const bObj = n.booking_id
        ? localBookings.find((bk) => String(bk.id) === String(n.booking_id))
        : undefined;
      const tourId = bObj?.tourId || (bObj as any)?.tour_id || n.tour_id;
      const spotId =
        bObj?.businessSpotId ||
        (bObj as any)?.business_spot_id ||
        n.business_spot_id;

      let image = '';
      if (tourId) {
        const tour = tours.find((item) => String(item.id) === String(tourId));
        if (tour?.image) image = tour.image;
      }
      if (!image && spotId) {
        const spot = partners.find((p) => String(p.id) === String(spotId));
        if (spot?.image) image = spot.image;
      }
      if (!image && bObj?.image) {
        image = bObj.image;
      }

      return { ...n, bannerImage: image };
    });
  }, [localNotifications, tours, partners, localBookings]);

  const filteredMessageNotifications = useMemo(() => {
    return enrichedNotifications.filter((n) => n.type === 'message');
  }, [enrichedNotifications]);

  const allGroupedBookingCards = useMemo<GroupedTourBooking[]>(() => {
    const cancelledBookingIds = new Set<string>();
    const confirmedBookingIds = new Set<string>();
    localBookings.forEach((bk) => {
      const s = String(bk.status || '').toLowerCase();
      if (s === 'cancelled' || s === 'declined' || s === 'refunded') {
        cancelledBookingIds.add(String(bk.id));
      } else if (
        s === 'confirmed' ||
        s === 'paid' ||
        s === 'started' ||
        s === 'in_progress'
      ) {
        confirmedBookingIds.add(String(bk.id));
      }
    });

    for (const [id, override] of Object.entries(localStatusOverrides)) {
      if (override.status === 'Confirmed') {
        confirmedBookingIds.add(String(id));
        cancelledBookingIds.delete(String(id));
      } else if (override.status === 'Cancelled') {
        cancelledBookingIds.add(String(id));
        confirmedBookingIds.delete(String(id));
      }
    }

    enrichedNotifications.forEach((n) => {
      if (!n.booking_id) return;
      if (n.type === 'cancellation') {
        cancelledBookingIds.add(String(n.booking_id));
      }
    });

    const bookingNotifs = enrichedNotifications.filter(
      (n) => n.type === 'booking' || n.type === 'reschedule'
    );

    const groupsMap = new Map<
      string,
      {
        groupKey: string;
        tourId?: string;
        spotId?: string;
        listingTitle: string;
        coverImage: string;
        seenBookingIds: Set<string>;
        entries: BookingEntry[];
      }
    >();

    for (const n of bookingNotifs) {
      const rawBooking = n.booking_id
        ? localBookings.find((bk) => String(bk.id) === String(n.booking_id))
        : undefined;

      const override =
        (n.booking_id && localStatusOverrides[String(n.booking_id)]) ||
        localStatusOverrides[n.id];

      const bObj: Booking | undefined = rawBooking
        ? {
            ...rawBooking,
            ...(override?.status ? { status: override.status === 'Confirmed' ? 'CONFIRMED' : 'DECLINED' } : {}),
            ...(override?.date ? { date: override.date, proposed_date: undefined } : {}),
            ...(override?.time ? { time: override.time, proposed_time: undefined } : {}),
          }
        : undefined;

      const inferredStatus = inferBookingStatus(
        n,
        bObj,
        cancelledBookingIds,
        confirmedBookingIds,
        localStatusOverrides
      );

      const tourId = bObj?.tourId || (bObj as any)?.tour_id || n.tour_id;
      const spotId =
        bObj?.businessSpotId ||
        (bObj as any)?.business_spot_id ||
        n.business_spot_id;

      const tour = tourId
        ? tours.find((item) => String(item.id) === String(tourId))
        : undefined;
      const partner = spotId
        ? partners.find((p) => String(p.id) === String(spotId))
        : undefined;
      const listingObj = tour || partner;

      const localizedCopy = formatNotificationCopy(
        n.title,
        n.message,
        language,
        n.sender_name
      );

      const listingTitle =
        tour?.title ||
        partner?.name ||
        bObj?.title ||
        getTranslatedText(localizedCopy.title);

      const coverImage =
        tour?.image || partner?.image || bObj?.image || n.bannerImage || '';

      const groupKey = tourId
        ? `tour:${String(tourId)}`
        : spotId
        ? `spot:${String(spotId)}`
        : bObj?.title
        ? `title:${String(bObj.title).trim().toLowerCase()}`
        : `notif:${String(n.id)}`;

      let msgStartDate = override?.date || bObj?.date;
      let msgEndDate = bObj?.end_date;

      if (n.message && !override?.date) {
        const stayDateMatch = n.message.match(
          /(\d{4}-\d{2}-\d{2})\s*(?:-|—)\s*(\d{4}-\d{2}-\d{2})/
        );
        if (stayDateMatch) {
          msgStartDate = msgStartDate || stayDateMatch[1];
          msgEndDate = msgEndDate || stayDateMatch[2];
        } else if (!msgStartDate) {
          const singleDateMatch = n.message.match(/(\d{4}-\d{2}-\d{2})/);
          if (singleDateMatch) msgStartDate = singleDateMatch[1];
        }
      }

      const tourCategory = (listingObj?.category || '').toLowerCase();
      const tourType = ((listingObj as any)?.type || '').toLowerCase();
      const tourBizType = (
        (listingObj as any)?.business_type ||
        (listingObj as any)?.businessType ||
        ''
      ).toLowerCase();

      const isStay =
        !!msgEndDate &&
        (tourCategory.includes('stay') ||
          tourCategory.includes('hotel') ||
          tourBizType.includes('accommodation') ||
          tourBizType.includes('hotel') ||
          tourType === 'stay' ||
          (bObj as any)?.booking_type === 'stay' ||
          ((listingObj as any)?.title || (listingObj as any)?.name || '')
            .toLowerCase()
            .includes('hotel') ||
          (bObj?.title || '').toLowerCase().includes('hotel'));

      const guestDetails = bObj?.guest_details || {};
      const adults =
        guestDetails?.adults ||
        bObj?.adults ||
        (bObj?.guests ? Math.max(1, bObj.guests - (bObj.children || 0)) : 0);
      const children = guestDetails?.children || bObj?.children || 0;
      const msgGuestMatch = n.message?.match(
        /(\d+)\s*(?:guests|people|person|pax|guest|სტუმ|ადამ|чел|гост)/i
      );
      const guestCount =
        Number(bObj?.guests || 0) ||
        adults + children ||
        (msgGuestMatch ? Number(msgGuestMatch[1]) : 0) ||
        1;

      const dateObj = new Date(n.created_at);
      let displayDateStr = '';
      if (msgStartDate) {
        const checkIn = parseSafeDate(msgStartDate);
        if (checkIn) {
          if (isStay && msgEndDate) {
            const checkOut = parseSafeDate(msgEndDate);
            const d1 = checkIn.toLocaleDateString(locale, {
              month: 'short',
              day: 'numeric',
            });
            const d2 = checkOut
              ? checkOut.toLocaleDateString(locale, {
                  month: 'short',
                  day: 'numeric',
                })
              : '';
            displayDateStr = d2 ? `${d1} — ${d2}` : d1;
          } else {
            const displayDate = checkIn.toLocaleDateString(locale, {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            });
            const displayTime =
              override?.time ||
              bObj?.time ||
              (msgStartDate.includes(' ') ? msgStartDate.split(' ')[1] : '');
            displayDateStr = `${displayDate}${displayTime ? ` · ${displayTime}` : ''}`;
          }
        }
      }
      if (!displayDateStr) {
        displayDateStr = dateObj.toLocaleDateString(locale, {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        });
      }

      const guestName =
        bObj?.user_name ||
        (bObj as any)?.profiles?.full_name ||
        n.sender_name ||
        (language === 'ka' ? 'სტუმარი' : language === 'ru' ? 'Гость' : 'Guest');
      const guestAvatar =
        bObj?.user_avatar ||
        (bObj as any)?.profiles?.avatar_url ||
        n.sender_avatar;

      let existingGroup = groupsMap.get(groupKey);
      if (!existingGroup) {
        existingGroup = {
          groupKey,
          tourId: tourId ? String(tourId) : undefined,
          spotId: spotId ? String(spotId) : undefined,
          listingTitle,
          coverImage,
          seenBookingIds: new Set<string>(),
          entries: [],
        };
        groupsMap.set(groupKey, existingGroup);
      } else {
        if (!existingGroup.coverImage && coverImage) {
          existingGroup.coverImage = coverImage;
        }
        if (!existingGroup.tourId && tourId) {
          existingGroup.tourId = String(tourId);
        }
      }

      const dedupeKey = n.booking_id ? String(n.booking_id) : `notif:${n.id}`;
      if (existingGroup.seenBookingIds.has(dedupeKey)) {
        continue;
      }
      existingGroup.seenBookingIds.add(dedupeKey);

      existingGroup.entries.push({
        notification: n,
        booking: bObj,
        inferredStatus,
        guestCount,
        guestName,
        guestAvatar,
        displayDateStr,
        isStay,
        msgStartDate,
        msgEndDate,
      });
    }

    const result: GroupedTourBooking[] = [];

    groupsMap.forEach((group) => {
      const statusCounts: Record<InferredStatusType, number> = {
        Pending: 0,
        Confirmed: 0,
        Completed: 0,
        Cancelled: 0,
      };
      let activeBookingsCount = 0;
      let totalAmount = 0;

      const activeBookerMap = new Map<string, { name: string; avatar?: string }>();
      const allBookerMap = new Map<string, { name: string; avatar?: string }>();

      group.entries.forEach((entry) => {
        statusCounts[entry.inferredStatus] += 1;

        const personKey = String(
          entry.booking?.user_id ||
            entry.notification.sender_id ||
            entry.guestName
        );
        const personInfo = {
          name: entry.guestName,
          avatar: entry.guestAvatar,
        };

        if (!allBookerMap.has(personKey)) {
          allBookerMap.set(personKey, personInfo);
        }

        if (entry.inferredStatus !== 'Cancelled') {
          activeBookingsCount += 1;
          totalAmount += Number(entry.booking?.amount || 0);
          if (!activeBookerMap.has(personKey)) {
            activeBookerMap.set(personKey, personInfo);
          }
        }
      });

      const bookedPeopleCount = activeBookerMap.size;

      let primaryStatus: InferredStatusType = 'Pending';
      if (statusCounts.Pending > 0) primaryStatus = 'Pending';
      else if (statusCounts.Confirmed > 0) primaryStatus = 'Confirmed';
      else if (statusCounts.Completed > 0) primaryStatus = 'Completed';
      else if (statusCounts.Cancelled > 0) primaryStatus = 'Cancelled';

      result.push({
        groupKey: group.groupKey,
        tourId: group.tourId,
        spotId: group.spotId,
        listingTitle: group.listingTitle,
        coverImage: group.coverImage,
        items: group.entries,
        bookedPeopleCount,
        bookingsCount:
          activeBookingsCount > 0 ? activeBookingsCount : group.entries.length,
        latestDateLabel: group.entries[0]?.displayDateStr || '',
        statusCounts,
        primaryStatus,
        avatars:
          activeBookerMap.size > 0
            ? Array.from(activeBookerMap.values())
            : Array.from(allBookerMap.values()),
        totalAmount,
      });
    });

    return result;
  }, [
    enrichedNotifications,
    localBookings,
    localStatusOverrides,
    tours,
    partners,
    language,
    locale,
  ]);

  const groupedBookingCards = useMemo(() => {
    if (filterStatus === 'All') return allGroupedBookingCards;
    return allGroupedBookingCards.filter(
      (group) => group.statusCounts[filterStatus] > 0
    );
  }, [allGroupedBookingCards, filterStatus]);

  const selectedGroupedTour = useMemo<GroupedTourBooking | null>(() => {
    if (!selectedGroupKey) return null;
    return allGroupedBookingCards.find((g) => g.groupKey === selectedGroupKey) || null;
  }, [allGroupedBookingCards, selectedGroupKey]);

  const handleNotificationItemClick = async (n: Notification) => {
    if (actionLoadingId === n.id) return;
    if (n.type === 'reschedule') {
      setExpandedRescheduleId((prev) => (prev === n.id ? null : n.id));
      return;
    }
    if (onAction) {
      setActionLoadingId(n.id);
      try {
        await onAction(n);
      } finally {
        setActionLoadingId(null);
      }
    }
  };

  const renderGroupedTourCard = (group: GroupedTourBooking) => {
    const hasCoverImage = Boolean(group.coverImage) && !brokenImages[group.groupKey];

    const statusParts: string[] = [];
    if (group.statusCounts.Pending > 0) {
      statusParts.push(
        `${group.statusCounts.Pending} ${getTranslatedText('Pending')}`
      );
    }
    if (group.statusCounts.Confirmed > 0) {
      statusParts.push(
        `${group.statusCounts.Confirmed} ${getTranslatedText('Confirmed')}`
      );
    }
    if (group.statusCounts.Completed > 0) {
      statusParts.push(
        `${group.statusCounts.Completed} ${getTranslatedText('Completed')}`
      );
    }
    if (statusParts.length === 0 && group.statusCounts.Cancelled > 0) {
      statusParts.push(
        `${group.statusCounts.Cancelled} ${getTranslatedText('Cancelled')}`
      );
    }

    const statusLine = statusParts.join(' · ');

    return (
      <div
        key={group.groupKey}
        className="rounded-[28px] overflow-hidden border border-zinc-200 dark:border-white/10 bg-[#121215] shadow-md dark:shadow-2xl"
      >
        {/* Full-Bleed Cover Card */}
        <button
          type="button"
          onClick={() => {
            setPopupFilterState(['All', 0]);
            setSelectedGroupKey(group.groupKey);
          }}
          className="relative w-full min-h-[224px] p-5 flex flex-col justify-between text-left overflow-hidden cursor-pointer group active:scale-[0.995] transition-transform"
        >
          {hasCoverImage ? (
            <img
              src={group.coverImage}
              alt={group.listingTitle}
              referrerPolicy="no-referrer"
              onError={() =>
                setBrokenImages((prev) => ({ ...prev, [group.groupKey]: true }))
              }
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#1f3d3a] via-[#131718] to-[#09090b] flex items-center justify-end pr-6 pb-10">
              <span className="material-symbols-outlined text-white/10 text-7xl">
                explore
              </span>
            </div>
          )}

          {/* Measured contrast scrim */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/50 to-black/35" />

          {/* Top Bar inside Cover */}
          <div className="relative z-10 flex items-center justify-between gap-3 w-full">
            <span
              className={`text-[11px] font-bold uppercase tracking-wider truncate ${
                group.primaryStatus === 'Pending'
                  ? 'text-amber-300'
                  : group.primaryStatus === 'Confirmed'
                  ? 'text-[#86E3A8]'
                  : 'text-white/80'
              }`}
            >
              {statusLine}
            </span>

            <span className="material-symbols-outlined text-white/85 text-xl shrink-0">
              chevron_right
            </span>
          </div>

          {/* Bottom Content inside Cover */}
          <div className="relative z-10 space-y-2.5 w-full pt-10">
            <div className="flex items-center gap-3">
              <div className="flex items-center -space-x-2 shrink-0">
                {group.avatars.slice(0, 4).map((person, idx) => (
                  <div
                    key={`${person.name}-${idx}`}
                    className="size-8 rounded-full bg-zinc-800 ring-2 ring-black/80 overflow-hidden flex items-center justify-center text-[11px] font-bold text-white"
                  >
                    {person.avatar && !brokenImages[`av_${group.groupKey}_${idx}`] ? (
                      <img
                        src={person.avatar}
                        alt={person.name}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenImages((prev) => ({
                            ...prev,
                            [`av_${group.groupKey}_${idx}`]: true,
                          }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>{person.name.charAt(0).toUpperCase()}</span>
                    )}
                  </div>
                ))}
              </div>

              <p
                className={`text-sm font-extrabold tracking-tight tabular-nums drop-shadow-sm ${
                  group.bookedPeopleCount > 0 ? 'text-[#86E3A8]' : 'text-zinc-400'
                }`}
              >
                {formatBookedPeopleText(group.bookedPeopleCount, language)}
              </p>
            </div>

            <h3 className="text-xl font-black text-white leading-tight tracking-tight line-clamp-2 drop-shadow-sm">
              {group.listingTitle}
            </h3>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-white/75 tabular-nums">
              <span>{formatBookingsCountText(group.bookingsCount, language)}</span>
              {group.latestDateLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{group.latestDateLabel}</span>
                </>
              )}
              {group.totalAmount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-white/90 font-semibold">
                    ₾{group.totalAmount.toLocaleString()}
                  </span>
                </>
              )}
            </div>
          </div>
        </button>
      </div>
    );
  };

  const renderMessageItem = (n: Notification) => {
    const localizedCopy = formatNotificationCopy(
      n.title,
      n.message,
      language,
      n.sender_name
    );
    const avatarFallback = n.sender_name?.substring(0, 2).toUpperCase() || 'GH';
    const dateObj = new Date(n.created_at);
    const displayDateStr =
      dateObj.toLocaleDateString(locale, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }) +
      ' · ' +
      dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    return (
      <div
        key={n.id}
        onClick={() => void handleNotificationItemClick(n)}
        className="bg-white dark:bg-[#0C0C0E] rounded-[28px] border border-zinc-200 dark:border-white/10 p-5 mb-4 group cursor-pointer active:scale-[0.99] transition-all flex flex-col gap-3 shadow-sm dark:shadow-xl"
      >
        <div className="flex justify-between items-start gap-3">
          <h4 className="text-base font-bold text-zinc-900 dark:text-white leading-tight line-clamp-2">
            {getTranslatedText(localizedCopy.title)}
          </h4>
          <span className="text-[11px] text-zinc-500 shrink-0 tabular-nums">
            {displayDateStr}
          </span>
        </div>

        <p className="text-sm text-zinc-600 dark:text-zinc-400 italic leading-relaxed line-clamp-2">
          "{n.message}"
        </p>

        <div className="flex items-center justify-between pt-3 border-t border-zinc-200 dark:border-white/5">
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-[10px] font-black text-zinc-900 dark:text-white border border-zinc-200 dark:border-white/10 overflow-hidden">
              {n.sender_avatar && !brokenImages[`msg_${n.id}`] ? (
                <img
                  src={n.sender_avatar}
                  alt={n.sender_name || 'Sender'}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setBrokenImages((prev) => ({
                      ...prev,
                      [`msg_${n.id}`]: true,
                    }))
                  }
                  className="w-full h-full object-cover"
                />
              ) : (
                avatarFallback
              )}
            </div>
            <span className="text-xs font-semibold text-zinc-500">
              {n.sender_name}
            </span>
          </div>

          <span className="material-symbols-outlined text-zinc-400 dark:text-white/40 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">
            chevron_right
          </span>
        </div>
      </div>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
      className="fixed inset-0 z-[5000] bg-white dark:bg-[#09090b] flex flex-col font-sans text-black dark:text-white"
    >
      <header className="pt-[max(3rem,calc(var(--safe-area-top)+0.75rem))] px-6 pb-4 shrink-0">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-[28px] font-black tracking-tight leading-tight">
            {getTranslatedText('Inbox')}
          </h1>
          <button
            type="button"
            onClick={onBack}
            aria-label={t('cancel')}
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-zinc-400 hover:text-black dark:hover:text-white active:scale-95 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-2xl">close</span>
          </button>
        </div>

        {/* Top Toggle */}
        <div className="flex bg-zinc-200 dark:bg-[#09090b] p-1 rounded-full border border-zinc-300 dark:border-white/10 mb-4 h-12 relative">
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => setActiveTab('reservations')}
            className={`flex-1 rounded-full text-sm font-bold transition-colors relative z-10 flex items-center justify-center cursor-pointer ${
              activeTab === 'reservations'
                ? 'text-black dark:text-black'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white/80'
            }`}
          >
            {activeTab === 'reservations' && (
              <motion.div
                layoutId="activeTabIndicator"
                className="absolute inset-0 bg-white rounded-full -z-10 shadow-sm"
                transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              />
            )}
            {getTranslatedText('Reservations')}
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => setActiveTab('messages')}
            className={`flex-1 rounded-full text-sm font-bold transition-colors relative z-10 flex items-center justify-center cursor-pointer ${
              activeTab === 'messages'
                ? 'text-black dark:text-black'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white/80'
            }`}
          >
            {activeTab === 'messages' && (
              <motion.div
                layoutId="activeTabIndicator"
                className="absolute inset-0 bg-white rounded-full -z-10 shadow-sm"
                transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              />
            )}
            {getTranslatedText('Messages')}
          </motion.button>
        </div>

        {/* Filter Pills (only in Bookings tab) */}
        {activeTab === 'reservations' && (
          <div className="flex overflow-x-auto no-scrollbar gap-2 -mx-6 px-6 pb-2">
            {(['All', 'Pending', 'Confirmed', 'Completed', 'Cancelled'] as const).map(
              (status) => (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  key={status}
                  onClick={() => setFilterStatus(status)}
                  className={`relative shrink-0 px-5 py-2 rounded-full text-xs font-bold transition-colors border z-10 cursor-pointer whitespace-nowrap ${
                    filterStatus === status
                      ? 'text-zinc-900 dark:text-black border-transparent'
                      : 'bg-transparent text-zinc-500 border-zinc-200 dark:border-white/10 dark:text-zinc-400 hover:border-zinc-300 dark:hover:border-white/20'
                  }`}
                >
                  {filterStatus === status && (
                    <motion.div
                      layoutId="activeFilterIndicator"
                      className="absolute inset-0 bg-zinc-200 dark:bg-white rounded-full -z-10 shadow-sm"
                      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                    />
                  )}
                  {getTranslatedText(status)}
                </motion.button>
              )
            )}
          </div>
        )}
      </header>

      <main className="flex-1 overflow-y-auto no-scrollbar px-6 pb-[max(2rem,calc(var(--safe-area-bottom)+1rem))] pt-2">
        <div className="space-y-4">
          {isVisualLoading ? (
            <>
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="bg-zinc-200 dark:bg-[#121215] rounded-[28px] border border-zinc-200 dark:border-white/10 p-5 w-full h-[220px] animate-pulse flex flex-col justify-between"
                >
                  <div className="h-4 w-24 bg-zinc-300 dark:bg-white/10 rounded-full" />
                  <div className="space-y-2.5">
                    <div className="h-4 w-40 bg-zinc-300 dark:bg-white/10 rounded-full" />
                    <div className="h-6 w-3/4 bg-zinc-300 dark:bg-white/10 rounded-full" />
                    <div className="h-3.5 w-1/3 bg-zinc-300 dark:bg-white/10 rounded-full" />
                  </div>
                </div>
              ))}
            </>
          ) : activeTab === 'reservations' ? (
            groupedBookingCards.length > 0 ? (
              groupedBookingCards.map(renderGroupedTourCard)
            ) : (
              <div className="text-center py-20">
                <span className="material-symbols-outlined text-4xl text-zinc-300 dark:text-zinc-700 mb-3">
                  inbox
                </span>
                <p className="text-sm font-medium text-zinc-400">
                  {getTranslatedText('No updates found.')}
                </p>
              </div>
            )
          ) : filteredMessageNotifications.length > 0 ? (
            filteredMessageNotifications.map(renderMessageItem)
          ) : (
            <div className="text-center py-20">
              <span className="material-symbols-outlined text-4xl text-zinc-300 dark:text-zinc-700 mb-3">
                inbox
              </span>
              <p className="text-sm font-medium text-zinc-400">
                {getTranslatedText('No updates found.')}
              </p>
            </div>
          )}
        </div>
      </main>

      {/* Smooth Popup Modal for Grouped Bookings */}
      <AnimatePresence>
        {selectedGroupedTour && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                setSelectedGroupKey(null);
                setPopupFilterState(['All', 0]);
              }}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[6000]"
            />
            <motion.div
              initial={{ opacity: 0, y: "100%" }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: "100%" }}
              transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
              className="fixed bottom-0 left-0 right-0 z-[6001] bg-[#121215] rounded-t-[2.5rem] border-t border-white/10 pb-[max(3rem,calc(var(--safe-area-bottom)+1.5rem))] pt-5 px-6 h-[88vh] flex flex-col shadow-2xl"
            >
              <div className="w-full flex items-center justify-between mb-4 px-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-0.5">
                    {formatBookingsCountText(selectedGroupedTour.bookingsCount, language)}
                  </p>
                  <h3 className="text-base font-black text-white truncate">
                    {selectedGroupedTour.listingTitle}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedGroupKey(null);
                    setPopupFilterState(['All', 0]);
                  }}
                  aria-label={t('cancel')}
                  className="size-10 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-zinc-400 hover:text-white transition-colors cursor-pointer shrink-0"
                >
                  <span className="material-symbols-outlined text-xl">close</span>
                </button>
              </div>

              {/* Popup Filter Pills */}
              <div className="flex overflow-x-auto no-scrollbar gap-2 px-2 pb-3 mb-2 border-b border-white/5">
                {filterSequence.map((status) => (
                  <button
                    type="button"
                    key={status}
                    onClick={() => {
                      if (status === popupFilterStatus) return;
                      const prevIdx = filterSequence.indexOf(popupFilterStatus);
                      const nextIdx = filterSequence.indexOf(status);
                      const dir = nextIdx > prevIdx ? 1 : -1;
                      setPopupFilterState([status, dir]);
                    }}
                    className={`relative shrink-0 px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      popupFilterStatus === status
                        ? 'bg-white text-black'
                        : 'bg-white/5 text-zinc-400 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {getTranslatedText(status)}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar relative">
                <AnimatePresence custom={popupDirection} mode="popLayout" initial={false}>
                  <motion.div
                    key={popupFilterStatus}
                    custom={popupDirection}
                    variants={popupVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
                    className="w-full divide-y divide-white/5 space-y-2 pb-6"
                  >
                    {selectedGroupedTour.items.filter(
                      (entry) => popupFilterStatus === 'All' || entry.inferredStatus === popupFilterStatus
                    ).length === 0 ? (
                      <div className="py-16 text-center text-xs text-zinc-500 font-medium">
                        {language === 'ka'
                          ? 'ამ სტატუსით ჯავშნები არ არის'
                          : language === 'ru'
                          ? 'Нет бронирований с этим статусом'
                          : 'No bookings with this status'}
                      </div>
                    ) : (
                      selectedGroupedTour.items
                        .filter((entry) => popupFilterStatus === 'All' || entry.inferredStatus === popupFilterStatus)
                        .map((entry, idx) => {
                          const n = entry.notification;
                          const bObj = entry.booking;
                          const isReschedule =
                            n.type === 'reschedule' &&
                            !((bObj && localStatusOverrides[String(bObj.id)]) || localStatusOverrides[n.id]) &&
                            Boolean(bObj?.proposed_date || bObj?.proposed_time);
                          const isPendingBooking =
                            entry.inferredStatus === 'Pending' && !isReschedule && Boolean(bObj);
                          const isLoading = actionLoadingId === n.id;

                          return (
                    <div key={n.id || idx} className="py-3.5 space-y-3 first:pt-0">
                      <button
                        type="button"
                        onClick={() => void handleNotificationItemClick(n)}
                        className="w-full flex items-center gap-3.5 text-left cursor-pointer group/row min-h-[44px]"
                      >
                        <div className="size-11 rounded-full bg-zinc-800 border border-white/10 overflow-hidden flex items-center justify-center text-xs font-bold text-white shrink-0">
                          {entry.guestAvatar && !brokenImages[`popup_row_${n.id}`] ? (
                            <img
                              src={entry.guestAvatar}
                              alt={entry.guestName}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenImages((prev) => ({
                                  ...prev,
                                  [`popup_row_${n.id}`]: true,
                                }))
                              }
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span>{entry.guestName.charAt(0).toUpperCase()}</span>
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-sm font-bold text-white truncate">
                              {entry.guestName}
                            </h4>
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                                entry.inferredStatus === 'Pending'
                                  ? 'text-amber-400'
                                  : entry.inferredStatus === 'Confirmed'
                                  ? 'text-[#86E3A8]'
                                  : entry.inferredStatus === 'Cancelled'
                                  ? 'text-red-400'
                                  : 'text-zinc-400'
                              }`}
                            >
                              {getTranslatedText(entry.inferredStatus)}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-400 mt-0.5 truncate tabular-nums">
                            {entry.displayDateStr} · {entry.guestCount}{' '}
                            {t('db_guests_suffix')}
                            {bObj?.amount ? ` · ₾${Number(bObj.amount).toLocaleString()}` : ''}
                          </p>
                        </div>

                        <span className="material-symbols-outlined text-zinc-500 group-hover/row:text-white transition-colors shrink-0">
                          {isLoading && !isReschedule ? (
                            <span className="inline-block size-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          ) : (
                            'chevron_right'
                          )}
                        </span>
                      </button>

                      {isReschedule && expandedRescheduleId === n.id && bObj && (
                        <div
                          className="p-4 bg-black/60 border border-white/10 rounded-2xl space-y-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center gap-2 text-white">
                            <span className="material-symbols-outlined text-lg">
                              event_repeat
                            </span>
                            <p className="text-[11px] font-black uppercase tracking-wider">
                              {getTranslatedText('Configure Reschedule Request')}
                            </p>
                          </div>

                          <div className="grid grid-cols-2 gap-3 py-2.5 px-3 bg-[#0C0C0E] rounded-xl border border-white/5">
                            <div>
                              <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-1">
                                {getTranslatedText('Original Schedule')}
                              </p>
                              <p className="text-xs font-bold text-zinc-400 line-through truncate">
                                {bObj.date}
                              </p>
                              <p className="text-[11px] text-zinc-500 line-through">
                                {bObj.time}
                              </p>
                            </div>
                            <div className="border-l border-white/10 pl-3">
                              <p className="text-[9px] font-black text-white uppercase tracking-widest mb-1">
                                {getTranslatedText('Proposed')}
                              </p>
                              <p className="text-xs font-black text-white truncate">
                                {bObj.proposed_date
                                  ? new Date(bObj.proposed_date).toLocaleDateString(
                                      locale,
                                      { weekday: 'short', month: 'short', day: 'numeric' }
                                    )
                                  : getTranslatedText('Pending Date')}
                              </p>
                              <p className="text-[11px] font-bold text-white">
                                {bObj.proposed_time || bObj.time}
                              </p>
                            </div>
                          </div>

                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={actionLoadingId === n.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAcceptRescheduleLocal(
                                  bObj.id,
                                  bObj.proposed_date || bObj.date,
                                  bObj.proposed_time || bObj.time,
                                  n.id
                                );
                              }}
                              className="flex-1 min-h-[40px] bg-white hover:bg-white/90 disabled:opacity-50 text-black rounded-xl font-bold text-[11px] uppercase tracking-wider flex items-center justify-center cursor-pointer"
                            >
                              {getTranslatedText('Accept Change')}
                            </button>
                            <button
                              type="button"
                              disabled={actionLoadingId === n.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeclineRescheduleLocal(bObj.id, n.id);
                              }}
                              className="flex-1 min-h-[40px] bg-transparent hover:bg-white/5 border border-white/20 text-white rounded-xl font-bold text-[11px] uppercase tracking-wider flex items-center justify-center cursor-pointer"
                            >
                              {getTranslatedText('Keep Original')}
                            </button>
                          </div>
                        </div>
                      )}

                      {isPendingBooking && bObj && (
                        <div className="flex gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            disabled={actionLoadingId === n.id}
                            onClick={() => handleAcceptBookingLocal(bObj.id, n.id)}
                            className="flex-1 min-h-[38px] bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black rounded-xl font-bold text-[11px] uppercase tracking-wider flex items-center justify-center cursor-pointer transition-colors shadow-sm"
                          >
                            {language === 'ka' ? 'დადასტურება' : language === 'ru' ? 'Принять' : 'Accept'}
                          </button>
                          <button
                            type="button"
                            disabled={actionLoadingId === n.id}
                            onClick={() => handleDeclineBookingLocal(bObj.id, n.id)}
                            className="flex-1 min-h-[38px] bg-transparent hover:bg-white/5 border border-red-500/30 hover:border-red-500/50 text-red-400 rounded-xl font-bold text-[11px] uppercase tracking-wider flex items-center justify-center cursor-pointer transition-colors"
                          >
                            {language === 'ka' ? 'უარყოფა' : language === 'ru' ? 'Отклонить' : 'Decline'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}

                    {selectedGroupedTour.tourId && onViewTour && (
                      <div className="pt-4 pb-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            const tId = selectedGroupedTour.tourId!;
                            setSelectedGroupKey(null);
                            setPopupFilterState(['All', 0]);
                            onViewTour(tId);
                          }}
                          className="text-xs font-semibold text-[#86E3A8] hover:underline flex items-center gap-1 py-1 cursor-pointer"
                        >
                          <span>{t('db_details')}</span>
                          <span className="material-symbols-outlined text-sm">
                            arrow_forward
                          </span>
                        </button>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default NotificationsView;
