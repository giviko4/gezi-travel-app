import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ResponsiveContainer, XAxis, Tooltip, Line, ComposedChart } from 'recharts';
import { Bell } from '@phosphor-icons/react';
import { toast } from 'sonner';
import { Booking, BookingStatus, Notification, Tour } from '../types';
import { useLanguage } from '../contexts/LanguageContext';

interface GuideDashboardProps {
  profileName: string;
  userAvatar?: string;
  currentUserId: string;
  onNavigate: (view: string, data?: any) => void;
  notifications?: Notification[];
  tours: Tour[];
  bookings: Booking[];
  reviews?: any[];
  onRefresh?: () => Promise<void>;
  onAcceptBooking?: (bookingId: string) => Promise<void>;
  onDeclineBooking?: (bookingId: string) => Promise<void>;
  onAcceptReschedule?: (
    bookingId: string,
    proposedDate: string,
    proposedTime: string
  ) => Promise<void>;
  onDeclineReschedule?: (bookingId: string) => Promise<void>;
  onUpdateBookingStatus?: (
    bookingId: string,
    status: BookingStatus
  ) => Promise<void>;
}

const toLocalDateStr = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const parseBookingDate = (dateStr?: string): Date | null => {
  if (!dateStr) return null;
  const parts = dateStr.split('-').map(Number);
  if (parts.length === 3 && !parts.some(Number.isNaN)) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  const parsed = new Date(dateStr);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const parseRescheduleProposal = (
  booking: Booking
): { date: string; time: string } => {
  if (booking.proposed_date && booking.proposed_time) {
    return { date: booking.proposed_date, time: booking.proposed_time };
  }
  const notes = booking.notes || '';
  const match = notes.match(/\[RESCHEDULE_REQUESTED:([^\s\]]+)\s+([^\]]+)\]/);
  if (match) {
    return { date: match[1], time: match[2] };
  }
  return {
    date: booking.proposed_date || booking.date,
    time: booking.proposed_time || booking.time || '10:00',
  };
};

const GuideDashboard: React.FC<GuideDashboardProps> = ({
  profileName,
  currentUserId,
  onNavigate,
  notifications = [],
  tours = [],
  bookings = [],
  reviews: allReviews = [],
  onAcceptBooking,
  onDeclineBooking,
  onAcceptReschedule,
  onDeclineReschedule,
  onUpdateBookingStatus,
}) => {
  const { t, language } = useLanguage();
  const locale = language === 'ka' ? 'ka-GE' : language === 'ru' ? 'ru-RU' : 'en-US';
  const reviewsRef = useRef<HTMLElement | null>(null);

  const [isMounted, setIsMounted] = useState(false);
  const [chartRange, setChartRange] = useState<'7d' | '30d'>('7d');
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeMenu, setActiveMenu] = useState<{ id: string; label: string } | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const timer = setTimeout(() => setIsMounted(true), 100);
    return () => clearTimeout(timer);
  }, [currentUserId]);

  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const y = Math.max(0, window.scrollY);
          if (y > 10 && !isScrolled) setIsScrolled(true);
          else if (y <= 10 && isScrolled) setIsScrolled(false);
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isScrolled]);

  const myTours = useMemo(
    () =>
      tours.filter(
        (tour) =>
          String(tour.guideId || (tour as any).guide_id) === String(currentUserId)
      ),
    [tours, currentUserId]
  );

  const tourById = useMemo(() => {
    const map = new Map<string, Tour>();
    myTours.forEach((tour) => map.set(String(tour.id), tour));
    return map;
  }, [myTours]);

  const myBookings = useMemo(() => {
    return bookings
      .filter((b) => {
        const gId = b.guideId || (b as any).guide_id;
        const tId = b.tourId || (b as any).tour_id;
        return (
          String(gId) === String(currentUserId) ||
          (tId && tourById.has(String(tId)))
        );
      })
      .map((b) => {
        const linkedTour = tourById.get(String(b.tourId || (b as any).tour_id));
        const profile = (b as any).profiles;
        return {
          ...b,
          title: b.title || linkedTour?.title || (b as any).tours?.title || 'Tour',
          image: b.image || linkedTour?.image || (b as any).tours?.image || '',
          meetingPoint:
            b.meetingPoint ||
            (b as any).meeting_point ||
            linkedTour?.meetingPoint ||
            linkedTour?.location ||
            'Tbilisi',
          user_name: b.user_name || profile?.full_name || 'Guest',
          user_avatar: b.user_avatar || profile?.avatar_url,
          user_id: b.user_id || (b as any).userId,
          amount: Number(b.amount ?? (b as any).total_price ?? 0),
          guests: Number(b.guests ?? 1),
          status: String(b.status || 'PENDING').toUpperCase() as BookingStatus,
        };
      });
  }, [bookings, currentUserId, tourById]);

  const reviews = useMemo(() => {
    if (tourById.size === 0) return [];
    return allReviews
      .filter((r) => tourById.has(String(r.tour_id)))
      .sort(
        (a, b) =>
          new Date(b.created_at || b.createdAt || 0).getTime() -
          new Date(a.created_at || a.createdAt || 0).getTime()
      )
      .slice(0, 5);
  }, [allReviews, tourById]);

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayStr = toLocalDateStr(todayStart);

  const tomorrowDate = new Date(todayStart);
  tomorrowDate.setDate(todayStart.getDate() + 1);
  const tomorrowStr = toLocalDateStr(tomorrowDate);

  const totalBookings = useMemo(
    () =>
      myBookings.filter(
        (b) => !['CANCELLED', 'DECLINED', 'REFUNDED'].includes(b.status)
      ).length,
    [myBookings]
  );

  const upcomingToursCount = useMemo(
    () =>
      myBookings.filter((b) => {
        const bDate = parseBookingDate(b.date);
        return (
          bDate &&
          bDate >= todayStart &&
          ['CONFIRMED', 'PAID', 'PENDING', 'REQUESTED', 'STARTED', 'IN_PROGRESS'].includes(
            b.status
          )
        );
      }).length,
    [myBookings, todayStart]
  );

  const thisMonth = now.getMonth();
  const thisYear = now.getFullYear();
  const lastMonth = thisMonth === 0 ? 11 : thisMonth - 1;
  const lastMonthYear = thisMonth === 0 ? thisYear - 1 : thisYear;

  const monthlyEarnings = useMemo(
    () =>
      myBookings
        .filter((b) => {
          const bDate = parseBookingDate(b.date);
          return (
            bDate &&
            bDate.getMonth() === thisMonth &&
            bDate.getFullYear() === thisYear &&
            ['PAID', 'COMPLETED'].includes(b.status)
          );
        })
        .reduce((sum, b) => sum + (b.amount || 0), 0),
    [myBookings, thisMonth, thisYear]
  );

  const lastMonthEarnings = useMemo(
    () =>
      myBookings
        .filter((b) => {
          const bDate = parseBookingDate(b.date);
          return (
            bDate &&
            bDate.getMonth() === lastMonth &&
            bDate.getFullYear() === lastMonthYear &&
            ['PAID', 'COMPLETED'].includes(b.status)
          );
        })
        .reduce((sum, b) => sum + (b.amount || 0), 0),
    [myBookings, lastMonth, lastMonthYear]
  );

  const matchingReviews = useMemo(
    () => allReviews.filter((r) => tourById.has(String(r.tour_id))),
    [allReviews, tourById]
  );

  const avgRatingValue = useMemo(() => {
    if (matchingReviews.length > 0) {
      return (
        matchingReviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) /
        matchingReviews.length
      );
    }
    const ratedTours = myTours.filter((tour) => (tour.rating || 0) > 0);
    if (ratedTours.length > 0) {
      return (
        ratedTours.reduce((sum, tour) => sum + (tour.rating || 0), 0) /
        ratedTours.length
      );
    }
    return 0;
  }, [matchingReviews, myTours]);

  const avgRating = avgRatingValue > 0 ? avgRatingValue.toFixed(1) : '0.0';

  const chartData = useMemo(() => {
    const days = chartRange === '7d' ? 7 : 30;
    const data: { name: string; value: number }[] = [];
    const base = new Date();
    base.setHours(0, 0, 0, 0);

    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(base);
      d.setDate(base.getDate() - i);
      const dateStr = toLocalDateStr(d);
      const dayName = d
        .toLocaleDateString(locale, { weekday: 'short' })
        .toUpperCase();

      const dayRevenue = myBookings
        .filter(
          (b) => b.date === dateStr && ['PAID', 'COMPLETED'].includes(b.status)
        )
        .reduce((sum, b) => sum + (b.amount || 0), 0);

      data.push({
        name: days === 7 ? dayName : String(d.getDate()),
        value: dayRevenue,
      });
    }
    return data;
  }, [myBookings, chartRange, locale]);

  const hasBookingTomorrow = useMemo(
    () =>
      myBookings.some(
        (b) =>
          b.date === tomorrowStr &&
          ['CONFIRMED', 'PAID'].includes(String(b.status).toUpperCase())
      ),
    [myBookings, tomorrowStr]
  );

  const pendingRequests = useMemo(
    () =>
      myBookings
        .filter((b) =>
          ['PENDING', 'REQUESTED', 'RESCHEDULE_REQUESTED'].includes(
            String(b.status).toUpperCase()
          )
        )
        .sort((a, b) => (a.date || '').localeCompare(b.date || '')),
    [myBookings]
  );

  const upcomingToday = useMemo(
    () =>
      myBookings
        .filter(
          (b) =>
            b.date === todayStr &&
            ['CONFIRMED', 'PAID', 'PENDING', 'STARTED', 'IN_PROGRESS'].includes(
              String(b.status).toUpperCase()
            )
        )
        .sort((a, b) => (a.time || '').localeCompare(b.time || '')),
    [myBookings, todayStr]
  );

  const thirtyDaysAgo = new Date(todayStart);
  thirtyDaysAgo.setDate(todayStart.getDate() - 30);
  const sixtyDaysAgo = new Date(todayStart);
  sixtyDaysAgo.setDate(todayStart.getDate() - 60);

  const current30DayBookings = myBookings.filter((b) => {
    const d = new Date(b.created_at || b.date);
    return !Number.isNaN(d.getTime()) && d >= thirtyDaysAgo && d <= now;
  }).length;

  const previous30DayBookings = myBookings.filter((b) => {
    const d = new Date(b.created_at || b.date);
    return !Number.isNaN(d.getTime()) && d >= sixtyDaysAgo && d < thirtyDaysAgo;
  }).length;

  const bookingsTrendPercent =
    previous30DayBookings === 0
      ? current30DayBookings > 0
        ? 100
        : 0
      : ((current30DayBookings - previous30DayBookings) / previous30DayBookings) *
        100;

  const sevenDaysFromNow = new Date(todayStart);
  sevenDaysFromNow.setDate(todayStart.getDate() + 7);
  const sevenDaysAgo = new Date(todayStart);
  sevenDaysAgo.setDate(todayStart.getDate() - 7);

  const next7DaysCount = myBookings.filter((b) => {
    const d = parseBookingDate(b.date);
    return (
      d &&
      d >= todayStart &&
      d <= sevenDaysFromNow &&
      ['CONFIRMED', 'PAID', 'PENDING', 'STARTED', 'IN_PROGRESS'].includes(b.status)
    );
  }).length;

  const past7DaysCount = myBookings.filter((b) => {
    const d = parseBookingDate(b.date);
    return (
      d &&
      d < todayStart &&
      d >= sevenDaysAgo &&
      ['CONFIRMED', 'PAID', 'COMPLETED'].includes(b.status)
    );
  }).length;

  const upcomingTrendPercent =
    past7DaysCount === 0
      ? next7DaysCount > 0
        ? 100
        : 0
      : ((next7DaysCount - past7DaysCount) / past7DaysCount) * 100;

  const earningsTrendPercent =
    lastMonthEarnings === 0
      ? monthlyEarnings > 0
        ? 100
        : 0
      : ((monthlyEarnings - lastMonthEarnings) / lastMonthEarnings) * 100;

  const formatTrend = (percent: number) => {
    if (percent === 0) {
      return { text: '0%', color: 'text-zinc-700', isNegative: false };
    }
    const sign = percent > 0 ? '+' : '-';
    return {
      text: `${sign}${Math.abs(percent).toFixed(1)}%`,
      color: percent > 0 ? 'text-emerald-500' : 'text-red-500',
      isNegative: percent < 0,
    };
  };

  const bTrend = formatTrend(bookingsTrendPercent);
  const uTrend = formatTrend(upcomingTrendPercent);
  const eTrend = formatTrend(earningsTrendPercent);

  const exportToCSV = () => {
    if (myBookings.length === 0) {
      toast(t('db_no_tours_day'));
      return;
    }
    const headers = [
      'ID',
      'Date',
      'Time',
      'Tour Title',
      'Guest Name',
      'Guests Count',
      'Amount (GEL)',
      'Status',
    ];
    const rows = myBookings.map((b) => [
      b.id,
      b.date,
      b.time || '',
      `"${String(b.title || '').replace(/"/g, '""')}"`,
      `"${String(b.user_name || 'Guest').replace(/"/g, '""')}"`,
      b.guests,
      b.amount || 0,
      b.status,
    ]);
    const csvContent =
      '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Gezi_Local_Expert_Report_${todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(t('db_export_csv'));
  };

  const handleBookingDecision = async (
    booking: Booking,
    decision: 'accept' | 'decline'
  ) => {
    if (processingId) return;
    setProcessingId(booking.id);
    try {
      const isReschedule =
        String(booking.status).toUpperCase() === 'RESCHEDULE_REQUESTED';
      if (isReschedule) {
        if (decision === 'accept' && onAcceptReschedule) {
          const proposal = parseRescheduleProposal(booking);
          await onAcceptReschedule(booking.id, proposal.date, proposal.time);
        } else if (decision === 'decline' && onDeclineReschedule) {
          await onDeclineReschedule(booking.id);
        }
      } else {
        if (decision === 'accept' && onAcceptBooking) {
          await onAcceptBooking(booking.id);
        } else if (decision === 'decline' && onDeclineBooking) {
          await onDeclineBooking(booking.id);
        }
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleStatusTransition = async (
    bookingId: string,
    nextStatus: BookingStatus
  ) => {
    if (!onUpdateBookingStatus || processingId) return;
    setProcessingId(bookingId);
    try {
      await onUpdateBookingStatus(bookingId, nextStatus);
      toast.success(
        nextStatus === 'STARTED' ? t('db_live_now') : t('db_complete_tour')
      );
    } finally {
      setProcessingId(null);
    }
  };

  const handleShareProfile = async () => {
    const shareData = {
      title: `${profileName || 'Local Expert'} · Gezi`,
      text: `${profileName || 'Local Expert'} · ${avgRating} ★`,
      url: window.location.href,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareData.url);
        toast.success(t('db_share'));
      }
    } catch {
      // User dismissed share sheet
    }
  };

  const scrollToReviews = () => {
    if (reviewsRef.current) {
      reviewsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      onNavigate('tours');
    }
  };

  const menuOptions: Record<
    string,
    { label: string; icon: string; action: () => void }[]
  > = {
    db_total_bookings: [
      {
        label: 'db_view_history',
        icon: 'history',
        action: () => onNavigate('bookings'),
      },
      {
        label: 'db_download_csv',
        icon: 'download',
        action: () => exportToCSV(),
      },
    ],
    db_upcoming_tours: [
      {
        label: 'db_view_schedule',
        icon: 'event',
        action: () => onNavigate('schedule'),
      },
      {
        label: 'db_manage_listing',
        icon: 'edit_note',
        action: () => onNavigate('tours'),
      },
      {
        label: 'db_quick_new_tour',
        icon: 'add_location_alt',
        action: () => onNavigate('create_tour'),
      },
    ],
    db_monthly_earnings: [
      {
        label: 'db_view_transactions',
        icon: 'receipt_long',
        action: () => onNavigate('payments'),
      },
      {
        label: 'db_payout_settings',
        icon: 'payments',
        action: () => onNavigate('profile'),
      },
    ],
    db_avg_rating: [
      {
        label: 'db_read_reviews',
        icon: 'reviews',
        action: () => scrollToReviews(),
      },
      {
        label: 'db_share',
        icon: 'share',
        action: () => {
          void handleShareProfile();
        },
      },
    ],
  };

  const StatCard = ({
    icon,
    label,
    value,
    change,
    trendText,
    trendColor,
    isNegative,
    onCardClick,
  }: {
    icon: string;
    label: string;
    value: string;
    change: string;
    trendText: string;
    trendColor: string;
    isNegative: boolean;
    onCardClick?: () => void;
  }) => (
    <div
      onClick={onCardClick}
      className="bg-transparent border border-white/10 p-6 rounded-2xl flex flex-col gap-6 shadow-2xl active:scale-[0.99] transition-transform cursor-pointer"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl bg-white/5 flex items-center justify-center">
            <span className="material-symbols-outlined text-white text-lg font-light">
              {icon}
            </span>
          </div>
          <span className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest">
            {t(label as any)}
          </span>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setActiveMenu({ id: label, label: t(label as any) });
          }}
          aria-label={t(label as any)}
          className="text-zinc-600 hover:text-zinc-300 transition-colors h-10 w-10 flex items-center justify-center -mr-2 cursor-pointer"
        >
          <span className="material-symbols-outlined text-xl">more_horiz</span>
        </button>
      </div>
      <div className="space-y-2">
        <h3 className="text-3xl font-bold text-white tracking-tight tabular-nums">
          {value}
        </h3>
        {change && change !== '0%' && (
          <div className="flex items-center gap-2 text-[9px] font-bold">
            <span className={`flex items-center gap-0.5 tabular-nums ${trendColor}`}>
              <span className="material-symbols-outlined text-[12px] font-black">
                {isNegative ? 'south' : 'north'}
              </span>
              {change.replace('+', '').replace('-', '')}
            </span>
            <span className="text-zinc-700 uppercase tracking-widest">
              {t(trendText as any)}
            </span>
          </div>
        )}
        {change === '0%' && (
          <div className="flex items-center gap-2 text-[9px] font-bold text-zinc-700">
            <span className="uppercase tracking-widest">{t(trendText as any)}</span>
          </div>
        )}
      </div>
    </div>
  );

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="bg-[#09090b] min-h-screen text-white font-sans pb-32 animate-view-open">
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] bg-[#09090b]/90 backdrop-blur-xl ${
          isScrolled
            ? 'pt-[max(2rem,calc(var(--safe-area-top)+0.5rem))] pb-3'
            : 'pt-[max(3rem,calc(var(--safe-area-top)+1rem))] pb-6'
        }`}
      >
        <div className="px-6 flex items-center justify-between">
          <div className="flex flex-col">
            <h1
              className={`font-bold text-white tracking-tight transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                isScrolled ? 'text-lg' : 'text-2xl'
              }`}
            >
              {t('nav_dashboard')}
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              aria-label="Notifications"
              className="flex items-center justify-center text-zinc-400 hover:text-white transition-colors relative min-h-[44px] min-w-[44px] -mr-2 cursor-pointer"
            >
              <Bell size={24} />
              {unreadCount > 0 && (
                <div className="absolute top-2.5 right-2.5 size-2 bg-red-500 rounded-full border-2 border-[#09090b]" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="px-6 space-y-12 pt-[max(7rem,calc(var(--safe-area-top)+5.5rem))]">
        {myTours.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-transparent border border-white/10 p-6 rounded-2xl flex flex-col gap-5"
          >
            <div className="flex items-start gap-3">
              <div className="size-10 rounded-xl bg-white/5 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[#86E3A8] text-lg font-light">
                  explore
                </span>
              </div>
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-white">
                  {t('db_create_first_title')}
                </h2>
                <p className="text-xs text-zinc-500 leading-relaxed">
                  {t('db_create_first_desc')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('create_tour')}
              className="w-full min-h-[44px] py-3 rounded-xl bg-[#297a76] hover:bg-[#318b86] text-white text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">add</span>
              <span>{t('db_create_first_cta')}</span>
            </button>
          </motion.div>
        )}

        {hasBookingTomorrow && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            onClick={() => onNavigate('schedule')}
            className="w-full flex items-center gap-3 py-3 px-4 rounded-xl bg-[#297a76]/10 border border-[#297a76]/25 text-left cursor-pointer active:scale-[0.99] transition-transform"
          >
            <span className="material-symbols-outlined text-[#86E3A8] text-sm">
              notifications_active
            </span>
            <p className="text-[10px] font-medium text-[#86E3A8]/90 uppercase tracking-wider">
              {t('db_guide_reminder')}
            </p>
          </motion.button>
        )}

        {pendingRequests.length > 0 && (
          <section className="space-y-4">
            <div className="flex justify-between items-end px-1">
              <h3 className="text-sm font-bold text-zinc-400">
                {t('db_pending_requests')}
              </h3>
              <span className="text-[10px] font-bold text-amber-400 tabular-nums">
                {pendingRequests.length}
              </span>
            </div>

            <div className="flex flex-col gap-4">
              {pendingRequests.map((req) => {
                const isReschedule =
                  String(req.status).toUpperCase() === 'RESCHEDULE_REQUESTED';
                const proposal = isReschedule
                  ? parseRescheduleProposal(req)
                  : null;
                const isBusy = processingId === req.id;

                return (
                  <div
                    key={req.id}
                    className="bg-transparent border border-white/10 p-5 rounded-2xl space-y-4"
                  >
                    <button
                      type="button"
                      onClick={() => onNavigate('reservation_detail', req)}
                      className="w-full flex items-center gap-4 text-left cursor-pointer"
                    >
                      <div className="size-12 rounded-full overflow-hidden bg-zinc-800 shrink-0 border border-white/10 flex items-center justify-center">
                        {req.user_avatar && !brokenImages[`req_${req.id}`] ? (
                          <img
                            src={req.user_avatar}
                            alt={req.user_name || 'Guest'}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenImages((prev) => ({
                                ...prev,
                                [`req_${req.id}`]: true,
                              }))
                            }
                            className="size-full object-cover"
                          />
                        ) : (
                          <span className="text-xs font-bold text-zinc-300">
                            {(req.user_name || 'G').charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-sm font-semibold text-white truncate">
                            {req.user_name}
                          </h4>
                          {req.amount > 0 && (
                            <span className="text-xs font-bold text-white tabular-nums shrink-0">
                              ₾{req.amount.toLocaleString()}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-zinc-400 truncate mt-0.5">
                          {req.title}
                        </p>
                        <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider mt-1 tabular-nums">
                          {req.date}
                          {req.time ? ` · ${req.time}` : ''} · {req.guests}{' '}
                          {t('db_guests_suffix')}
                        </p>
                        {isReschedule && proposal && (
                          <p className="text-[11px] font-medium text-amber-400 mt-1 tabular-nums">
                            {t('db_reschedule_request', {
                              date: proposal.date,
                              time: proposal.time,
                            })}
                          </p>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center gap-2 pt-3 border-t border-white/5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleBookingDecision(req, 'accept')}
                        className="flex-1 min-h-[40px] rounded-xl bg-[#297a76] hover:bg-[#318b86] disabled:opacity-50 text-white text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-sm">
                          check
                        </span>
                        <span>{t('db_accept')}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleBookingDecision(req, 'decline')}
                        className="flex-1 min-h-[40px] rounded-xl bg-white/5 hover:bg-red-500/20 hover:text-red-300 disabled:opacity-50 text-zinc-300 text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-sm">
                          close
                        </span>
                        <span>{t('db_decline')}</span>
                      </button>
                      {req.user_id && (
                        <button
                          type="button"
                          onClick={() => onNavigate('chat', req.user_id)}
                          aria-label={t('db_chat')}
                          className="min-h-[40px] min-w-[40px] rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 flex items-center justify-center active:scale-[0.98] transition-all cursor-pointer shrink-0"
                        >
                          <span className="material-symbols-outlined text-base">
                            chat_bubble
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <div className="flex flex-col gap-6">
          <StatCard
            icon="book_online"
            label="db_total_bookings"
            value={totalBookings.toLocaleString()}
            change={bTrend.text}
            trendText={
              bookingsTrendPercent === 0 ? 'db_no_change' : 'db_than_last_month'
            }
            trendColor={bTrend.color}
            isNegative={bTrend.isNegative}
            onCardClick={() => onNavigate('bookings')}
          />
          <StatCard
            icon="explore"
            label="db_upcoming_tours"
            value={upcomingToursCount.toString()}
            change={uTrend.text}
            trendText={
              upcomingTrendPercent === 0 ? 'db_no_change' : 'db_than_last_week'
            }
            trendColor={uTrend.color}
            isNegative={uTrend.isNegative}
            onCardClick={() => onNavigate('schedule')}
          />
          <StatCard
            icon="payments"
            label="db_monthly_earnings"
            value={`₾${monthlyEarnings.toLocaleString()}`}
            change={eTrend.text}
            trendText={
              earningsTrendPercent === 0 ? 'db_no_change' : 'db_than_last_month'
            }
            trendColor={eTrend.color}
            isNegative={eTrend.isNegative}
            onCardClick={() => onNavigate('payments')}
          />
          <StatCard
            icon="star"
            label="db_avg_rating"
            value={avgRating}
            change="0%"
            trendText="db_no_change"
            trendColor="text-zinc-500"
            isNegative={false}
            onCardClick={scrollToReviews}
          />
        </div>

        <section className="p-6">
          <div className="flex justify-between items-center mb-8">
            <h3 className="text-sm font-bold text-zinc-400">
              {t('db_revenue_overview')}
            </h3>
            <div className="flex gap-4">
              <button
                type="button"
                onClick={() => setChartRange('7d')}
                className={`text-[9px] font-black uppercase tracking-widest transition-all cursor-pointer py-1 ${
                  chartRange === '7d' ? 'text-white' : 'text-zinc-700'
                }`}
              >
                7d
              </button>
              <button
                type="button"
                onClick={() => setChartRange('30d')}
                className={`text-[9px] font-black uppercase tracking-widest transition-all cursor-pointer py-1 ${
                  chartRange === '30d' ? 'text-white' : 'text-zinc-700'
                }`}
              >
                30d
              </button>
            </div>
          </div>

          <div className="h-48 w-full">
            {isMounted && (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData}>
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#3f3f46', fontSize: 8, fontWeight: 'bold' }}
                    dy={10}
                  />
                  <Tooltip
                    cursor={{ stroke: 'rgba(255,255,255,0.05)', strokeWidth: 1 }}
                    contentStyle={{
                      backgroundColor: '#0C0C0E',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '12px',
                      fontSize: '10px',
                    }}
                    formatter={(val: any) => [`₾${Number(val || 0).toLocaleString()}`, t('db_earned_label')]}
                  />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke="#297a76"
                    strokeWidth={1.5}
                    dot={false}
                    animationDuration={1500}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="px-6">
          <div className="flex justify-between items-end mb-6 px-1">
            <h3 className="text-sm font-bold text-zinc-400">
              {t('db_upcoming_today')}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('bookings')}
              className="text-[10px] font-medium text-zinc-500 hover:text-white transition-colors cursor-pointer"
            >
              {t('db_view_all')}
            </button>
          </div>
          <div className="space-y-4">
            {upcomingToday.length > 0 ? (
              upcomingToday.map((item) => {
                const statusUpper = String(item.status).toUpperCase();
                const canStart =
                  statusUpper === 'CONFIRMED' || statusUpper === 'PAID';
                const canComplete =
                  statusUpper === 'STARTED' || statusUpper === 'IN_PROGRESS';
                const isBusy = processingId === item.id;

                return (
                  <div
                    key={item.id}
                    onClick={() => onNavigate('reservation_detail', item)}
                    className="py-4 border-b border-white/5 flex items-center gap-5 group active:opacity-70 transition-all cursor-pointer"
                  >
                    <div className="size-14 rounded-full overflow-hidden shrink-0 bg-zinc-900 opacity-85 group-hover:opacity-100 transition-all duration-300 flex items-center justify-center">
                      {item.image && !brokenImages[`today_${item.id}`] ? (
                        <img
                          src={item.image}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImages((prev) => ({
                              ...prev,
                              [`today_${item.id}`]: true,
                            }))
                          }
                          className="size-full object-cover"
                        />
                      ) : (
                        <span className="material-symbols-outlined text-zinc-600 text-xl">
                          explore
                        </span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1 gap-2">
                        <h4 className="text-sm font-medium text-white truncate">
                          {item.title}
                        </h4>
                        <span className="text-[10px] font-black text-zinc-500 tabular-nums shrink-0">
                          {item.time || '—'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-4 text-zinc-600 min-w-0">
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="material-symbols-outlined text-[12px]">
                              group
                            </span>
                            <span className="text-[9px] font-bold uppercase tracking-wider tabular-nums">
                              {item.guests} {t('db_guests_suffix')}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="material-symbols-outlined text-[12px] shrink-0">
                              location_on
                            </span>
                            <span className="text-[9px] font-bold uppercase tracking-wider truncate max-w-[120px]">
                              {item.meetingPoint}
                            </span>
                          </div>
                        </div>

                        {canStart && onUpdateBookingStatus && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleStatusTransition(item.id, 'STARTED');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#297a76]/20 border border-[#297a76]/40 text-[#86E3A8] text-[10px] font-bold uppercase tracking-wider shrink-0 cursor-pointer disabled:opacity-50"
                          >
                            {t('db_start_tour')}
                          </button>
                        )}
                        {canComplete && onUpdateBookingStatus && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleStatusTransition(item.id, 'COMPLETED');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#86E3A8]/20 border border-[#86E3A8]/40 text-[#86E3A8] text-[10px] font-bold uppercase tracking-wider shrink-0 cursor-pointer disabled:opacity-50"
                          >
                            {t('db_complete_tour')}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-12 border border-dashed border-white/5 rounded-3xl flex flex-col items-center justify-center text-center px-8">
                <span className="material-symbols-outlined text-zinc-800 text-3xl mb-4 font-extralight">
                  explore
                </span>
                <p className="text-zinc-500 text-xs font-light leading-relaxed max-w-[220px]">
                  {t('db_route_ready')} <br />
                  <span className="text-zinc-600 italic">
                    {t('db_waiting_guests')}
                  </span>
                </p>
              </div>
            )}
          </div>
        </section>

        <section id="reviews" ref={reviewsRef} className="scroll-mt-28">
          <div className="flex justify-between items-end mb-5 px-1">
            <h3 className="text-lg font-black text-white">
              {t('db_recent_reviews')}
            </h3>
          </div>
          <div className="space-y-4">
            {reviews.length > 0 ? (
              reviews.map((review, i) => {
                const reviewerName = review.profiles?.full_name || 'Guest';
                const reviewerAvatar = review.profiles?.avatar_url;
                const reviewText = review.content || review.comment || '';
                const reviewDate = review.created_at || review.createdAt;

                return (
                  <button
                    key={review.id || i}
                    type="button"
                    onClick={() => {
                      if (review.tour_id) onNavigate('tour_detail', review.tour_id);
                    }}
                    className="w-full text-left bg-[#161618] border border-white/5 p-6 rounded-[2rem] shadow-xl active:scale-[0.99] transition-transform cursor-pointer"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex items-center gap-3">
                        <div className="size-10 rounded-full bg-zinc-800 flex items-center justify-center overflow-hidden border border-[#297a76]/30 shrink-0">
                          {reviewerAvatar && !brokenImages[`rev_${i}`] ? (
                            <img
                              src={reviewerAvatar}
                              alt={reviewerName}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenImages((prev) => ({
                                  ...prev,
                                  [`rev_${i}`]: true,
                                }))
                              }
                              className="size-full object-cover"
                            />
                          ) : (
                            <span className="text-[10px] font-black text-[#86E3A8] uppercase">
                              {reviewerName.charAt(0)}
                            </span>
                          )}
                        </div>
                        <div>
                          <h4 className="text-sm font-black text-white">
                            {reviewerName}
                          </h4>
                          <div className="flex gap-0.5 mt-0.5">
                            {Array.from({ length: 5 }).map((_, s) => (
                              <span
                                key={s}
                                className={`material-symbols-outlined text-[10px] ${
                                  s < Number(review.rating || 0)
                                    ? 'text-accent-gold fill-1'
                                    : 'text-zinc-700'
                                }`}
                              >
                                star
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                      {reviewDate && (
                        <span className="text-[10px] font-bold text-zinc-600 tabular-nums">
                          {new Date(reviewDate).toLocaleDateString(locale)}
                        </span>
                      )}
                    </div>
                    {reviewText && (
                      <p className="text-xs font-medium text-zinc-400 leading-relaxed italic opacity-80">
                        "{reviewText}"
                      </p>
                    )}
                  </button>
                );
              })
            ) : (
              <div className="bg-[#161618] border border-white/5 p-8 rounded-[2rem] text-center">
                <p className="text-zinc-500 text-sm font-medium">
                  {t('tour_no_reviews')}
                </p>
              </div>
            )}
          </div>
        </section>
      </main>

      <AnimatePresence>
        {activeMenu && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveMenu(null)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[1000]"
            />
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="fixed bottom-0 left-0 right-0 z-[1001] bg-[#121214] rounded-t-[2.5rem] border-t border-white/5 pb-[max(3rem,calc(var(--safe-area-bottom)+1.5rem))] pt-4 px-6 shadow-2xl"
            >
              <div className="w-full">
                <div className="flex justify-between items-center mb-6 px-4">
                  <h3 className="text-zinc-500 text-sm font-bold tracking-[0.05em]">
                    {activeMenu.label}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveMenu(null)}
                    aria-label={t('cancel')}
                    className="flex items-center justify-center text-zinc-500 hover:text-white transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-xl">
                      close
                    </span>
                  </button>
                </div>
                <div className="space-y-1">
                  {menuOptions[activeMenu.id]?.map((option, idx, arr) => (
                    <button
                      key={option.label}
                      type="button"
                      onClick={() => {
                        option.action();
                        setActiveMenu(null);
                      }}
                      className={`w-full py-5 flex items-center gap-4 px-4 transition-all active:bg-white/5 rounded-2xl group cursor-pointer ${
                        idx !== arr.length - 1 ? 'border-b border-white/5' : ''
                      }`}
                    >
                      <div className="size-10 rounded-xl bg-white/5 flex items-center justify-center group-active:scale-95 transition-transform">
                        <span className="material-symbols-outlined text-zinc-400 text-lg">
                          {option.icon}
                        </span>
                      </div>
                      <span className="text-sm font-medium text-zinc-200">
                        {t(option.label as any)}
                      </span>
                      <span className="material-symbols-outlined ml-auto text-zinc-800 group-hover:text-zinc-500 transition-colors">
                        chevron_right
                      </span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setActiveMenu(null)}
                  className="w-full mt-6 py-4 rounded-2xl bg-zinc-900/50 text-zinc-400 text-xs font-bold uppercase tracking-widest hover:bg-white/5 transition-all cursor-pointer"
                >
                  {t('cancel')}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

export default GuideDashboard;