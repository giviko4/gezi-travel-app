import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ResponsiveContainer, XAxis, Tooltip, Line, ComposedChart } from 'recharts';
import { supabase } from '../supabase';
import { DriverProfile, Booking, UserRole, Tour, Notification } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { shouldFetch } from '../lib/stealthEngine';
import ChatView from './ChatView';
import MessagesListView from './MessagesListView';
import { Gauge as GaugePhosphor, User as UserPhosphor, Car as CarPhosphor, Bell as BellPhosphor } from '@phosphor-icons/react';
import { 
    LayoutDashboard, 
    Car, 
    MessageCircle, 
    User, 
    Star, 
    Wallet, 
    Bell, 
    Users, 
    Briefcase, 
    ChevronRight, 
    Settings, 
    LogOut, 
    MapPin, 
    Clock, 
    X, 
    Check,
    Compass,
    Plus,
    List
} from 'lucide-react';
import CreateDriverListingWizard from './CreateDriverListingWizard';
import DriverListingsView from './DriverListingsView';
import NotificationsView from './NotificationsView';
import ProfileView from './ProfileView';

type DriverTab = 'dashboard' | 'jobs' | 'listings' | 'messages' | 'account' | 'notifications';
type RidesSubTab = 'requests' | 'upcoming' | 'past';

interface DriverDashboardProps {
  profileName: string;
  driverId: string;
  userAvatar?: string;
  onLogout: () => void;
  onCreateListing?: () => void;
  onViewListing?: (listing: any) => void;
  onPersonalInfoClick?: () => void;
  onSecurityClick?: () => void;
  onPaymentsClick?: () => void;
  appMode?: 'hosting' | 'exploring';
  setAppMode?: (mode: 'hosting' | 'exploring') => void;
  setRootView?: (view: string) => void;
  onRefresh?: (backgroundOnly?: boolean) => Promise<void>;
  bookings: any[];
  notifications: any[];
  tours?: Tour[];
  reviews?: any[];
  onNavigate?: (view: string, data?: any) => void;
}

const DriverDashboard: React.FC<DriverDashboardProps> = ({ 
    profileName, 
    driverId, 
    userAvatar, 
    onLogout, 
    onCreateListing, 
    onViewListing,
    onPersonalInfoClick, 
    onSecurityClick, 
    onPaymentsClick,
    appMode,
    setAppMode,
    setRootView,
    onRefresh,
    bookings: initialBookings = [],
    notifications: initialNotifications = [],
    tours = [],
    reviews: allReviews = [],
    onNavigate
}) => {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [isMounted, setIsMounted] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const onRefreshRef = useRef(onRefresh);
  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);

  const handleRefresh = async (backgroundOnly = false) => {
    if (!onRefreshRef.current || isRefreshing) return;
    setIsRefreshing(true);
    await onRefreshRef.current(backgroundOnly);
    setTimeout(() => setIsRefreshing(false), 1000);
  };

  const [activeTab, setActiveTab] = useState<DriverTab>('dashboard');
  const [ridesSubTab, setRidesSubTab] = useState<RidesSubTab>('requests');
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    const fetchOnlineStatus = async () => {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('is_online')
          .eq('id', driverId)
          .maybeSingle();
        if (data && !error && data.is_online !== undefined) {
          setIsOnline(!!data.is_online);
        }
      } catch (err) {
        console.error("Failed to fetch initial online status:", err);
      }
    };
    if (driverId) {
      fetchOnlineStatus();
    }
  }, [driverId]);

  const handleToggleOnline = async () => {
    const nextState = !isOnline;
    setIsOnline(nextState);
    if (!driverId) return;
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ is_online: nextState })
        .eq('id', driverId);
      if (error) {
        console.error("Error updating online status in profiles:", error);
      }
    } catch (err) {
      console.error("Failed to update is_online status:", err);
    }
  };

  const [isCreatingListing, setIsCreatingListing] = useState(false);
  const [chartRange, setChartRange] = useState<'7d' | '30d'>('7d');
  const [isScrolled, setIsScrolled] = useState(false);
  
  const [bookings, setBookings] = useState<any[]>(initialBookings);
  const [notifications, setNotifications] = useState<any[]>(initialNotifications);
  
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<any>(null);

  const nextUpcomingRide = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const upcoming = bookings
      .filter(b => b.date >= todayStr && ['CONFIRMED', 'PAID', 'PENDING'].includes(b.status))
      .sort((a, b) => {
        const dateDiff = a.date.localeCompare(b.date);
        if (dateDiff !== 0) return dateDiff;
        return (a.time || '').localeCompare(b.time || '');
      });
    return upcoming[0] || null;
  }, [bookings]);

  const handleScanPass = () => {
    const todayStr = new Date().toISOString().split('T')[0];
    const scannedRide = bookings.find(b => b.date === todayStr && ['CONFIRMED', 'PAID', 'PENDING', 'IN_PROGRESS'].includes(b.status));
    if (scannedRide) {
      setScanResult({
        success: true,
        message: 'GUEST PASS VERIFIED',
        guestName: scannedRide.sellerName || 'Passenger',
        rideTitle: scannedRide.title,
        time: scannedRide.time
      });
    } else {
      setScanResult({
        success: false,
        message: 'NO RIDE SCHEDULED TODAY'
      });
    }
  };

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

  useEffect(() => {
    setBookings(initialBookings);
  }, [initialBookings]);

  useEffect(() => {
    setNotifications(initialNotifications);
  }, [initialNotifications]);

  useEffect(() => {
    const timer = setTimeout(() => setIsMounted(true), 100);
    setLoading(false);
    return () => clearTimeout(timer);
  }, [driverId]);

  // 15-second dynamic sync and Thaw & Resume logic for Driver's Rides list
  useEffect(() => {
    if (!driverId) return;

    // 60-second dynamic interval sync (bookings & notifications only)
    const syncInterval = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      if (shouldFetch('driverSync')) {
        console.log('[Sync] 🔄 Running 60-second dynamic sync for driver rides...');
        handleRefresh(true);
      }
    }, 60000);

    // Thaw & Resume custom visibility listener
    const handleVisibilityChange = () => {
      if (!document.hidden && shouldFetch('driverSync')) {
        console.log('[Sync] ☀️ Tab became active — Thaw & Resume: check ride updates.');
        handleRefresh(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(syncInterval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [driverId]);

  const reviews = useMemo(() => {
    const myBookingIds = bookings.map(b => b.id);
    const myTourIds = tours.filter(t => t.guide_id === driverId).map(t => t.id);
    return allReviews
      .filter(r => myTourIds.includes(r.tour_id) || (r.booking_id && myBookingIds.includes(r.booking_id)))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 5);
  }, [allReviews, bookings, tours, driverId]);

  const totalBookings = bookings.length;
  const upcomingTastingsCount = bookings.filter(b => {
    const bDate = new Date(b.date);
    const today = new Date();
    today.setHours(0,0,0,0);
    return bDate >= today && ['CONFIRMED', 'PAID', 'PENDING'].includes(b.status);
  }).length;

  const now = new Date();
  const thisMonth = now.getMonth();
  const thisYear = now.getFullYear();
  const lastMonth = thisMonth === 0 ? 11 : thisMonth - 1;
  const lastMonthYear = thisMonth === 0 ? thisYear - 1 : thisYear;

  const monthlyEarnings = bookings
    .filter(b => {
      const bDate = new Date(b.date);
      return bDate.getMonth() === thisMonth && bDate.getFullYear() === thisYear && ['PAID', 'COMPLETED'].includes(b.status);
    })
    .reduce((sum, b) => sum + (Number(b.amount) || 0), 0);

  const lastMonthEarnings = bookings
    .filter(b => {
      const bDate = new Date(b.date);
      return bDate.getMonth() === lastMonth && bDate.getFullYear() === lastMonthYear && ['PAID', 'COMPLETED'].includes(b.status);
    })
    .reduce((sum, b) => sum + (Number(b.amount) || 0), 0);

  const earningsChange = lastMonthEarnings === 0 
    ? (monthlyEarnings > 0 ? '+100%' : '0%')
    : `${monthlyEarnings >= lastMonthEarnings ? '+' : ''}${(((monthlyEarnings - lastMonthEarnings) / lastMonthEarnings) * 100).toFixed(0)}%`;

  const thisMonthBookings = bookings.filter(b => {
    const bDate = new Date(b.date);
    return bDate.getMonth() === thisMonth && bDate.getFullYear() === thisYear;
  }).length;

  const lastMonthBookings = bookings.filter(b => {
    const bDate = new Date(b.date);
    return bDate.getMonth() === lastMonth && bDate.getFullYear() === lastMonthYear;
  }).length;

  const bookingsChange = lastMonthBookings === 0
    ? (thisMonthBookings > 0 ? '+100%' : '0%')
    : `${thisMonthBookings >= lastMonthBookings ? '+' : ''}${(((thisMonthBookings - lastMonthBookings) / lastMonthBookings) * 100).toFixed(0)}%`;

  const avgRating = "4.9";

  const oneWeekAgo = new Date();
  oneWeekAgo.setDate(now.getDate() - 7);
  const twoWeeksAgo = new Date();
  twoWeeksAgo.setDate(now.getDate() - 14);

  const thisWeekBookings = bookings.filter(b => new Date(b.created_at || b.date) >= oneWeekAgo).length;
  const lastWeekBookings = bookings.filter(b => {
    const d = new Date(b.created_at || b.date);
    return d >= twoWeeksAgo && d < oneWeekAgo;
  }).length;

  const upcomingChange = lastWeekBookings === 0
    ? (thisWeekBookings > 0 ? '+100%' : '0%')
    : `${thisWeekBookings >= lastWeekBookings ? '+' : ''}${(((thisWeekBookings - lastWeekBookings) / lastWeekBookings) * 100).toFixed(0)}%`;

  const chartData = useMemo(() => {
    const days = chartRange === '7d' ? 7 : 30;
    const data = [];
    const now = new Date();
    
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(now.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const dayName = d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
      
      const dayRevenue = bookings
         .filter(b => b.date === dateStr && ['PAID', 'COMPLETED'].includes(b.status))
         .reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
        
      data.push({ name: days === 7 ? dayName : dateStr.split('-')[2], value: dayRevenue });
    }
    return data;
  }, [bookings, chartRange]);

  const tomorrow = new Date();
  tomorrow.setDate(now.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];

  const hasBookingTomorrow = bookings.some(b => 
    b.date === tomorrowStr && ['CONFIRMED', 'PAID'].includes(b.status)
  );

  const upcomingToday = bookings.filter(b => {
    const todayStr = new Date().toISOString().split('T')[0];
    return b.date === todayStr && ['CONFIRMED', 'PAID', 'PENDING', 'IN_PROGRESS'].includes(b.status);
  });

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(now.getDate() - 30);
  const sixtyDaysAgo = new Date();
  sixtyDaysAgo.setDate(now.getDate() - 60);

  const current30DayBookings = bookings.filter(b => {
    const d = new Date(b.created_at || b.date);
    return d >= thirtyDaysAgo && d <= now;
  }).length;

  const previous30DayBookings = bookings.filter(b => {
    const d = new Date(b.created_at || b.date);
    return d >= sixtyDaysAgo && d < thirtyDaysAgo;
  }).length;

  const bookingsTrendPercent = previous30DayBookings === 0 
    ? (current30DayBookings > 0 ? 100 : 0)
    : ((current30DayBookings - previous30DayBookings) / previous30DayBookings) * 100;

  const sevenDaysFromNow = new Date();
  sevenDaysFromNow.setDate(now.getDate() + 7);
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(now.getDate() - 7);

  const next7DaysCount = bookings.filter(b => {
    const d = new Date(b.date);
    return d >= now && d <= sevenDaysFromNow && ['CONFIRMED', 'PAID', 'PENDING'].includes(b.status);
  }).length;

  const past7DaysCount = bookings.filter(b => {
    const d = new Date(b.date);
    return d < now && d >= sevenDaysAgo && ['CONFIRMED', 'PAID', 'COMPLETED'].includes(b.status);
  }).length;

  const upcomingTrendPercent = past7DaysCount === 0
    ? (next7DaysCount > 0 ? 100 : 0)
    : ((next7DaysCount - past7DaysCount) / past7DaysCount) * 100;

  const earningsTrendPercent = lastMonthEarnings === 0
    ? (monthlyEarnings > 0 ? 100 : 0)
    : ((monthlyEarnings - lastMonthEarnings) / lastMonthEarnings) * 100;

  const formatTrend = (percent: number) => {
    if (percent === 0) return { text: '0%', color: 'text-zinc-700', isNegative: false };
    const sign = percent > 0 ? '+' : '-';
    return {
      text: `${sign}${Math.abs(percent).toFixed(1)}%`,
      color: percent > 0 ? 'text-emerald-500' : 'text-red-500',
      isNegative: percent < 0
    };
  };

  const bTrend = formatTrend(bookingsTrendPercent);
  const uTrend = formatTrend(upcomingTrendPercent);
  const eTrend = formatTrend(earningsTrendPercent);

  const exportToCSV = () => {
    if (bookings.length === 0) {
      alert('No data to export');
      return;
    }
    const headers = ['ID', 'Date', 'Route/Service', 'Client Name', 'Passengers', 'Amount (GEL)', 'Status'];
    const rows = bookings.map(b => [
      b.id,
      b.date,
      `"${b.title.replace(/"/g, '""')}"`,
      `"${(b.customer_name || b.user_name || 'Guest').replace(/"/g, '""')}"`,
      b.passengers || b.guests || 1,
      b.amount || 0,
      b.status
    ]);
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'Gezi_Driver_Report.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const [activeMenu, setActiveMenu] = useState<{ id: string; label: string } | null>(null);

  const menuOptions: Record<string, { label: string; icon: string; action: () => void }[]> = {
    'db_total_bookings': [
      { label: 'db_view_history', icon: 'history', action: () => setActiveTab('jobs') },
      { label: 'db_download_csv', icon: 'download', action: () => exportToCSV() }
    ],
    'db_upcoming_tastings': [
      { label: 'db_view_schedule', icon: 'event', action: () => setActiveTab('jobs') },
      { label: 'db_manage_listing', icon: 'edit_note', action: () => setActiveTab('listings') }
    ],
    'db_monthly_earnings': [
      { label: 'db_view_transactions', icon: 'receipt_long', action: () => onPaymentsClick?.() },
      { label: 'db_payout_settings', icon: 'payments', action: () => setActiveTab('account') }
    ],
    'db_avg_rating': [
      { label: 'db_read_reviews', icon: 'reviews', action: () => console.log('Read Reviews') },
      { label: 'db_share', icon: 'share', action: () => {
        if (navigator.share) {
          navigator.share({ title: 'My Driver Rating', text: `My rating is ${avgRating}`, url: window.location.href });
        }
      }}
    ]
  };

  const StatCard = ({ icon, label, value, change, trendText, trendColor, isNegative }: any) => (
    <div className="bg-transparent border border-white/10 p-6 rounded-2xl flex flex-col gap-6 shadow-2xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl bg-white/5 flex items-center justify-center">
            <span className="material-symbols-outlined text-white text-lg font-light">{icon}</span>
          </div>
          <span className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest">{t(label as any)}</span>
        </div>
        <button 
          onClick={() => setActiveMenu({ id: label, label: t(label as any) })}
          className="text-zinc-800 hover:text-zinc-500 transition-colors h-10 w-10 flex items-center justify-center -mr-2"
        >
          <span className="material-symbols-outlined text-xl">more_horiz</span>
        </button>
      </div>
      <div className="space-y-2">
        <h3 className="text-3xl font-bold text-white tracking-tight">{value}</h3>
        {change && change !== '0%' && (
          <div className="flex items-center gap-2 text-[9px] font-bold">
            <span className={`flex items-center gap-0.5 ${trendColor}`}>
              <span className="material-symbols-outlined text-[12px] font-black">{isNegative ? 'south' : 'north'}</span>
              {change.replace('+', '').replace('-', '')}
            </span>
            <span className="text-zinc-700 uppercase tracking-widest">{t(trendText as any)}</span>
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

  const [chatTargetId, setChatTargetId] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    // Realtime subscription: append new notifications incrementally instead of re-fetching all
    const channel = supabase
        .channel(`driver-notifications-${driverId}`)
        .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${driverId}` },
            (payload) => {
                if (isMounted && payload.new) {
                    setNotifications(prev => [payload.new as any, ...prev]);
                }
            }
        )
        .subscribe();

    return () => {
        isMounted = false;
        supabase.removeChannel(channel);
    };
  }, [driverId]);

  // Filtered bookings for tabs
  const requests = bookings.filter(b => b.status === 'PENDING');
  const upcoming = bookings.filter(b => ['CONFIRMED', 'PAID', 'IN_PROGRESS'].includes(b.status));
  const past = bookings.filter(b => ['COMPLETED', 'CANCELLED'].includes(b.status));

  const getActiveRides = () => {
      if (ridesSubTab === 'requests') return requests;
      if (ridesSubTab === 'upcoming') return upcoming;
      return past;
  };

  const renderRideCard = (ride: any) => (
    <div key={ride.id} className="bg-zinc-900 border border-white/5 rounded-[2.5rem] p-6 shadow-xl relative overflow-hidden group hover:border-white/10 transition-all">
        <div className="flex justify-between items-start mb-6">
            <div className="flex items-center gap-4">
                <div className="size-12 rounded-2xl bg-zinc-950 flex items-center justify-center text-zinc-500 border border-white/5 group-hover:text-primary transition-colors">
                    <User className="size-6" />
                </div>
                <div>
                    <h3 className="text-base font-black text-white">{ride.customer_name || 'Guest'}</h3>
                    <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mt-0.5">#{ride.id.slice(0, 8)} • Premium Chauffeur</p>
                </div>
            </div>
            <button className="text-zinc-600 hover:text-white transition-colors"><Settings className="size-5" /></button>
        </div>
        
        <div className="relative pl-8 mb-8">
            <div className="absolute left-[3px] top-1.5 bottom-1.5 w-0.5 bg-zinc-800 border-l border-dashed border-zinc-700"></div>
            <div className="mb-8 relative">
                <div className="absolute -left-[32.5px] top-1 size-3 rounded-full border-2 border-primary bg-zinc-950"></div>
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Pick-up • {ride.time || 'TBD'}</p>
                <p className="text-sm font-black text-white mt-1">{ride.pickup_location || 'Tbilisi Airport (TBS)'}</p>
            </div>
            <div className="relative">
                <div className="absolute -left-[32.5px] top-1 size-3 rounded-full bg-primary border-2 border-primary"></div>
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Drop-off</p>
                <p className="text-sm font-black text-white mt-1">{ride.dropoff_location || 'Stamba Hotel, Tbilisi'}</p>
            </div>
        </div>

        <div className="flex items-center gap-6 mb-6">
            <div className="flex items-center gap-2 text-zinc-400">
                <Users className="size-4" />
                <span className="text-[11px] font-bold">{ride.passengers || 2} Passengers</span>
            </div>
            <div className="flex items-center gap-2 text-zinc-400">
                <Briefcase className="size-4" />
                <span className="text-[11px] font-bold">{ride.bags || 2} Bags</span>
            </div>
        </div>

        {ridesSubTab === 'requests' ? (
            <div className="flex gap-3 pt-5 border-t border-white/5">
                <button className="flex-1 py-3 bg-primary text-white rounded-2xl text-xs font-black uppercase tracking-widest active:scale-95 transition-all">
                    Accept
                </button>
                <button className="flex-1 py-3 border border-zinc-800 text-zinc-400 rounded-2xl text-xs font-black uppercase tracking-widest active:scale-95 transition-all">
                    Decline
                </button>
            </div>
        ) : (
            <div className="flex justify-between items-center pt-5 border-t border-white/5">
                <div className="flex items-center gap-2 text-zinc-500">
                    <Clock className="size-4" />
                    <span className="text-[10px] font-black uppercase tracking-widest">{new Date(ride.date).toLocaleDateString()}</span>
                </div>
                <span className={`px-4 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest ${
                    ride.status === 'COMPLETED' ? 'bg-zinc-800 text-zinc-400 border border-white/5' : 'bg-primary/10 text-primary border border-primary/20'
                }`}>
                    {ride.status}
                </span>
            </div>
        )}
    </div>
  );

  const renderDashboard = () => (
    <div className="animate-view-open pb-32">
      <header className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] bg-zinc-50/90 dark:bg-[#0C0C0E]/90 backdrop-blur-xl ${
          isScrolled 
          ? 'pt-8 pb-3' 
          : 'pt-12 pb-6'
      }`}>
        <div className="px-6 flex items-center justify-between">
          <div className="flex flex-col">
            <h1 className={`font-bold text-zinc-900 dark:text-white tracking-tight transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${
              isScrolled ? 'text-lg' : 'text-2xl'
            }`}>
              {t('nav_dashboard')}
            </h1>
          </div>
          <div className="flex items-center gap-4">
            {/* Monochrome Toggle Switch */}
            <div className="flex items-center gap-2 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/5 py-1 px-3 rounded-full">
              <span className="text-[10px] font-bold tracking-wider uppercase text-zinc-500 dark:text-zinc-400">
                {isOnline ? 'ONLINE' : 'OFFLINE'}
              </span>
              <button
                onClick={handleToggleOnline}
                className={`relative w-8 h-4 rounded-full transition-colors duration-300 ${
                  isOnline ? 'bg-zinc-900 dark:bg-white' : 'bg-zinc-300 dark:bg-zinc-800'
                }`}
              >
                <div
                  className={`absolute top-0.5 left-0.5 size-3 rounded-full transition-transform duration-300 ${
                    isOnline ? 'translate-x-4 bg-zinc-100 dark:bg-black' : 'translate-x-0 bg-zinc-100 dark:bg-white/60'
                  }`}
                />
              </button>
            </div>

            <button 
              onClick={() => setIsCreatingListing(true)}
              className="flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
            >
              <Plus className="size-6" />
            </button>

            <button 
              onClick={() => setActiveTab('notifications')}
              className="flex items-center justify-center text-zinc-400 relative"
            >
              <BellPhosphor size={24} />
              {notifications.length > 0 && (
                <div className="absolute -top-1 -right-1 size-2 bg-red-500 rounded-full border-2 border-[#0C0C0E]"></div>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="px-6 space-y-12 pt-28">
        {!isOnline && (
          <motion.div 
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/5 py-4 px-5 rounded-2xl flex items-center gap-3 shadow-sm"
          >
            <span className="material-symbols-outlined text-zinc-500 dark:text-zinc-400 text-lg">visibility_off</span>
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              You are currently Offline. Guests cannot see you on the map.
            </span>
          </motion.div>
        )}

        {/* --- TODAY'S SCHEDULE & NEXT RIDE SUMMARY --- */}
        <div className="space-y-6">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/5 p-6 rounded-[2rem] flex flex-col gap-6 shadow-sm">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Today's Schedule</p>
                <h4 className="text-xl font-bold mt-1 text-zinc-900 dark:text-white">
                  {upcomingToday.length === 0 
                    ? "No rides scheduled for today" 
                    : `${upcomingToday.length} Ride${upcomingToday.length > 1 ? 's' : ''} Scheduled`}
                </h4>
              </div>
              <div className="size-10 rounded-full bg-zinc-100 dark:bg-white/5 flex items-center justify-center">
                <span className="material-symbols-outlined text-zinc-500 dark:text-zinc-400">calendar_today</span>
              </div>
            </div>

            {upcomingToday.length > 0 && (
              <button 
                onClick={() => setIsScanning(true)}
                className="w-full bg-zinc-900 dark:bg-zinc-50 text-white dark:text-black py-4 rounded-2xl flex items-center justify-center gap-2 font-bold text-xs uppercase tracking-widest hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-all active:scale-[0.98]"
              >
                <span className="material-symbols-outlined text-sm">qr_code_scanner</span>
                Scan Guest Pass
              </button>
            )}
          </div>

          {/* Next upcoming ride card */}
          {nextUpcomingRide && (
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/5 p-6 rounded-[2rem] flex flex-col gap-4 shadow-sm">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Next Upcoming Ride</p>
                  <h4 className="text-lg font-bold text-zinc-900 dark:text-white mt-1 truncate max-w-[200px]">
                    {nextUpcomingRide.title || 'Premium Ride'}
                  </h4>
                </div>
                <div className="px-3 py-1 rounded-full bg-zinc-800 border border-white/5 text-[9px] font-bold tracking-wider text-green-400 uppercase">
                  {nextUpcomingRide.status}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 border-t border-white/5 pt-4">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-zinc-500 text-sm">schedule</span>
                  <div>
                    <p className="text-[8px] font-bold text-zinc-600 uppercase tracking-wider">Date & Time</p>
                    <p className="text-xs font-semibold text-zinc-300 mt-0.5">
                      {nextUpcomingRide.date} • {nextUpcomingRide.time}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-zinc-500 text-sm">person</span>
                  <div>
                    <p className="text-[8px] font-bold text-zinc-600 uppercase tracking-wider">Guest Name</p>
                    <p className="text-xs font-semibold text-zinc-300 mt-0.5 truncate max-w-[100px]">
                      {nextUpcomingRide.sellerName || nextUpcomingRide.profiles?.full_name || 'Passenger'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {hasBookingTomorrow && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-3 py-3 px-4 rounded-xl bg-purple-500/5 border border-purple-500/10"
          >
            <span className="material-symbols-outlined text-purple-500 text-sm">notifications_active</span>
            <p className="text-[10px] font-medium text-purple-500/80 uppercase tracking-wider">
              {t('db_driver_reminder')}
            </p>
          </motion.div>
        )}

        <div className="flex flex-col gap-6">
          <StatCard 
            icon="book_online" 
            label="db_total_bookings" 
            value={totalBookings.toLocaleString()} 
            change={bTrend.text} 
            trendText={bookingsTrendPercent === 0 ? "db_no_change" : "db_than_last_month"}
            trendColor={bTrend.color} 
            isNegative={bTrend.isNegative}
          />
          <StatCard 
            icon="local_taxi" 
            label="db_upcoming_rides" 
            value={upcomingTastingsCount.toString()} 
            change={uTrend.text} 
            trendText={upcomingTrendPercent === 0 ? "db_no_change" : "db_than_last_week"}
            trendColor={uTrend.color} 
            isNegative={uTrend.isNegative}
          />
          <StatCard 
            icon="payments" 
            label="db_monthly_earnings" 
            value={`₾${monthlyEarnings.toLocaleString()}`} 
            change={eTrend.text} 
            trendText={earningsTrendPercent === 0 ? "db_no_change" : "db_than_last_month"}
            trendColor={eTrend.color} 
            isNegative={eTrend.isNegative}
          />
          <StatCard 
            icon="star" 
            label="db_avg_rating" 
            value={avgRating} 
            change="0%" 
            trendText="db_no_change"
            trendColor="text-zinc-500" 
            isNegative={false}
          />
        </div>

        <section className="p-6">
          <div className="flex justify-between items-center mb-8">
            <h3 className="text-sm font-bold text-zinc-400">{t('db_revenue_overview')}</h3>
            <div className="flex gap-4">
              <button 
                onClick={() => setChartRange('7d')}
                className={`text-[9px] font-black uppercase tracking-widest transition-all ${chartRange === '7d' ? 'text-white' : 'text-zinc-700'}`}
              >7d</button>
              <button 
                onClick={() => setChartRange('30d')}
                className={`text-[9px] font-black uppercase tracking-widest transition-all ${chartRange === '30d' ? 'text-white' : 'text-zinc-700'}`}
              >30d</button>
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
                    tick={{fill: '#3f3f46', fontSize: 8, fontWeight: 'bold'}} 
                    dy={10}
                  />
                  <Tooltip 
                    cursor={{stroke: 'rgba(255,255,255,0.05)', strokeWidth: 1}}
                    contentStyle={{backgroundColor: '#0C0C0E', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', fontSize: '10px'}}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="value" 
                    stroke="#a855f7" 
                    strokeWidth={1.5} 
                    dot={false}
                    animationDuration={2000}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="px-6">
          <div className="flex justify-between items-end mb-6 px-1">
            <h3 className="text-sm font-bold text-zinc-400">{t('db_upcoming_today')}</h3>
            <button onClick={() => setActiveTab('jobs')} className="text-[10px] font-medium text-zinc-500 hover:text-white transition-colors">{t('db_view_all')}</button>
          </div>
          <div className="space-y-4">
            {upcomingToday.length > 0 ? upcomingToday.map((item, i) => (
              <div 
                key={i} 
                onClick={() => onNavigate?.('reservation_detail', item)}
                className="py-4 border-b border-white/5 flex items-center gap-6 group active:opacity-70 transition-all cursor-pointer"
              >
                <div className="size-14 rounded-full overflow-hidden shrink-0 opacity-80 group-hover:opacity-100 transition-all duration-300 bg-zinc-800 flex items-center justify-center">
                  {item.image ? (
                    <img src={item.image} className="size-full object-cover" />
                  ) : (
                    <span className="material-symbols-outlined text-zinc-600">local_taxi</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="text-sm font-medium text-white truncate">{item.title}</h4>
                    <span className="text-[10px] font-black text-zinc-500">{item.time}</span>
                  </div>
                  <div className="flex items-center gap-4 text-zinc-600">
                    <div className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[12px]">group</span>
                      <span className="text-[9px] font-bold uppercase tracking-wider">{item.guests || item.passengers} {t('db_guests_suffix')}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[12px]">location_on</span>
                      <span className="text-[9px] font-bold uppercase tracking-wider truncate max-w-[120px]">{item.pickup_location || item.meetingPoint || 'Transfer'}</span>
                    </div>
                  </div>
                </div>
              </div>
            )) : (
              <div className="py-12 border border-dashed border-white/5 rounded-3xl flex flex-col items-center justify-center text-center px-8">
                <span className="material-symbols-outlined text-zinc-800 text-3xl mb-4 font-extralight">local_taxi</span>
                <p className="text-zinc-500 text-xs font-light leading-relaxed max-w-[220px]">
                  Your road is clear today. Go Online to accept new transfer requests.
                </p>
              </div>
            )}
          </div>
        </section>

        <section>
          <div className="flex justify-between items-end mb-5 px-1">
            <h3 className="text-lg font-black text-white">{t('db_recent_reviews')}</h3>
          </div>
          <div className="space-y-4">
            {reviews.length > 0 ? reviews.map((review, i) => (
              <div key={i} className="bg-[#161618] border border-white/5 p-6 rounded-[2rem] shadow-xl">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-full bg-zinc-800 flex items-center justify-center overflow-hidden border border-primary/20">
                      {review.profiles?.avatar_url ? (
                        <img src={review.profiles.avatar_url} className="size-full object-cover" />
                      ) : (
                        <span className="text-[10px] font-black text-primary uppercase">{review.profiles?.full_name?.charAt(0) || 'U'}</span>
                      )}
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-white">{review.profiles?.full_name || 'Anonymous'}</h4>
                      <div className="flex gap-0.5 mt-0.5">
                        {Array.from({ length: 5 }).map((_, s) => (
                          <span key={s} className={`material-symbols-outlined text-[10px] ${s < review.rating ? 'text-accent-gold fill-1' : 'text-zinc-700'}`}>star</span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-zinc-600">
                    {new Date(review.created_at).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-xs font-medium text-zinc-400 leading-relaxed italic opacity-80">"{review.content}"</p>
              </div>
            )) : (
              <div className="bg-[#161618] border border-white/5 p-8 rounded-[2rem] text-center">
                <p className="text-zinc-500 text-sm font-medium">{t('tour_no_reviews')}</p>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );

  const renderRides = () => (
    <div className="animate-view-open pb-32">
        <header className="pt-12 px-6 mb-4">
            <div className="flex justify-between items-center mb-8">
                <h1 className="text-4xl font-black text-zinc-900 dark:text-white tracking-tight uppercase">Rides</h1>
                <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-zinc-500 dark:text-zinc-400">Online</span>
                    <button 
                        onClick={handleToggleOnline}
                        className={`w-12 h-6 rounded-full relative transition-all duration-300 ${isOnline ? 'bg-zinc-900 dark:bg-zinc-50' : 'bg-zinc-200 dark:bg-zinc-800'}`}
                    >
                        <div className={`absolute top-1 size-4 rounded-full bg-white dark:bg-zinc-900 transition-all duration-300 ${isOnline ? 'left-7' : 'left-1'}`}></div>
                    </button>
                    <button onClick={() => setIsCreatingListing(true)} className="size-12 bg-zinc-900 dark:bg-zinc-50 text-white dark:text-black rounded-full flex items-center justify-center ml-2 shadow-xl active:scale-95 transition-all">
                        <Plus className="size-6" />
                    </button>
                </div>
            </div>

            {!isOnline && (
                <div className="mb-6 py-2.5 px-4 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/5 rounded-2xl flex items-center gap-2 shadow-sm animate-fade-in">
                    <span className="material-symbols-outlined text-zinc-500 dark:text-zinc-400 text-sm">visibility_off</span>
                    <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-bold uppercase tracking-wider">Offline — Not currently visible to guests on the map</span>
                </div>
            )}

            <div className="flex gap-8 border-b border-white/5">
                {(['requests', 'upcoming', 'past'] as RidesSubTab[]).map(tab => (
                    <button
                        key={tab}
                        onClick={() => setRidesSubTab(tab)}
                        className={`pb-3 text-sm font-black uppercase tracking-widest transition-all relative ${ridesSubTab === tab ? 'text-primary' : 'text-zinc-600 hover:text-zinc-400'}`}
                    >
                        {tab}
                        {ridesSubTab === tab && <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary rounded-full shadow-[0_-2px_10px_rgba(41,122,118,0.5)]"></div>}
                    </button>
                ))}
            </div>
        </header>

        <div className="px-6 space-y-4 mt-6">
            {getActiveRides().length > 0 ? getActiveRides().map(ride => renderRideCard(ride)) : (
                <div className="bg-zinc-900 border border-white/5 p-12 rounded-[2.5rem] text-center">
                    <p className="text-zinc-500 font-medium">No rides found in this category</p>
                </div>
            )}
        </div>
    </div>
  );

  const handleMessageUser = (userId: string) => {
      setChatTargetId(userId);
  };

  if (chatTargetId) {
      return (
        <ChatView 
            key={chatTargetId}
            id={chatTargetId} 
            tours={[]} 
            onBack={() => setChatTargetId(null)} 
            viewerRole={UserRole.DRIVER} 
        />
      );
  }

  if (loading) return null;

  return (
    <div className="bg-zinc-50 dark:bg-[#09090b] h-screen text-zinc-900 dark:text-white font-sans flex flex-col selection:bg-purple-500/30 overflow-hidden transition-colors duration-300">
        <main className={`flex-1 no-scrollbar bg-zinc-50 dark:bg-[#09090b] ${['messages', 'notifications'].includes(activeTab) ? 'overflow-hidden' : 'overflow-y-auto'}`}>
            {activeTab === 'dashboard' && renderDashboard()}
            {activeTab === 'jobs' && renderRides()}
            {activeTab === 'listings' && <DriverListingsView driverId={driverId} onViewListing={onViewListing} />}
            {activeTab === 'messages' && (
                <MessagesListView currentUserId={driverId} onChatClick={handleMessageUser} variant="embedded" />
            )}
            {activeTab === 'notifications' && (
                <NotificationsView 
                    notifications={notifications} 
                    markAsRead={() => setNotifications([])} 
                    clearAll={() => setNotifications([])} 
                    onBack={() => setActiveTab('dashboard')}
                    tours={[]}
                    partners={[]}
                />
            )}
            {activeTab === 'account' && (
                <div className="animate-view-open">
                    <ProfileView 
                        role={UserRole.DRIVER}
                        profileName={profileName}
                        userAvatar={userAvatar}
                        currentUserId={driverId}
                        onProfileUpdate={() => onRefresh?.()}
                        onPersonalInfoClick={onPersonalInfoClick}
                        onPaymentsClick={onPaymentsClick}
                        onSecurityClick={onSecurityClick}
                        onSignOut={onLogout}
                        appMode={appMode || 'hosting'}
                        setAppMode={setAppMode || (() => {})}
                        setRootView={setRootView || (() => {})}
                        notifications={notifications}
                        onNotificationsClick={() => setActiveTab('notifications')}
                    />
                </div>
            )}
        </main>

        {/* --- BOTTOM NAVIGATION --- */}
        <nav className="fixed bottom-0 left-0 right-0 z-50 bg-zinc-50 dark:bg-[#09090b] border-t border-zinc-200 dark:border-white/5 px-4 pt-2 pb-8">
            <div className="max-w-md mx-auto flex justify-between items-center relative">
                {[
                    { id: 'dashboard', icon: GaugePhosphor, label: t('nav_dashboard') || 'Dashboard', isPhosphor: true },
                    { id: 'jobs', icon: CarPhosphor, label: t('nav_bookings') || 'Rides', isPhosphor: true },
                    { id: 'listings', icon: List, label: t('nav_listings') || 'Listings', isPhosphor: false },
                    { id: 'messages', icon: MessageCircle, label: t('nav_inbox') || 'Inbox', isPhosphor: false },
                    { id: 'account', icon: UserPhosphor, label: t('nav_profile') || 'Profile', isPhosphor: true }
                ].map(item => {
                    const isActive = activeTab === item.id;
                    const IconComponent = item.icon;
                    return (
                        <button
                            key={item.id}
                            onClick={() => setActiveTab(item.id as DriverTab)}
                            className="relative flex flex-col items-center gap-1 flex-1 py-1 group"
                        >
                            <IconComponent 
                                className={`size-5 transition-colors duration-300 ${
                                    isActive ? 'text-zinc-900 dark:text-white' : 'text-zinc-600 dark:text-zinc-400 group-hover:text-zinc-800 dark:group-hover:text-zinc-300'
                                }`}
                                weight={item.isPhosphor ? (isActive ? "bold" : "regular") : undefined}
                                strokeWidth={!item.isPhosphor ? (isActive ? 2.5 : 2) : undefined}
                            />
                            <span className={`text-[9px] font-medium tracking-widest normal-case z-10 transition-colors duration-300 ${
                                isActive ? 'text-zinc-900 dark:text-white' : 'text-zinc-600 dark:text-zinc-400 group-hover:text-zinc-800 dark:group-hover:text-zinc-300'
                            }`}>
                                {item.label}
                            </span>
                        </button>
                    );
                })}
            </div>
        </nav>

      <AnimatePresence>
        {isScanning && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black z-[1002] flex flex-col justify-between py-12 px-6"
          >
            <header className="flex justify-between items-center">
              <h3 className="text-sm font-bold tracking-widest text-zinc-400 uppercase">SCANNER ACTIVE</h3>
              <button 
                onClick={() => { setIsScanning(false); setScanResult(null); }}
                className="size-10 rounded-full bg-zinc-900 flex items-center justify-center text-white"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </header>

            <div className="flex-1 flex flex-col items-center justify-center gap-8">
              {!scanResult ? (
                <>
                  <div className="relative size-64 rounded-3xl border-2 border-white/20 p-2 overflow-hidden flex items-center justify-center">
                    {/* Neon laser green scanning line */}
                    <div className="absolute top-0 left-0 right-0 h-1 bg-green-500 brightness-150 animate-pulse shadow-[0_0_15px_rgba(34,197,94,0.8)]" />
                    <span className="material-symbols-outlined text-white/10 text-8xl">qr_code_scanner</span>
                  </div>
                  <div className="text-center space-y-2">
                    <p className="text-sm font-semibold text-white">Align guest QR code inside the frame</p>
                    <p className="text-xs text-zinc-500 max-w-[240px]">This will instantly check in the passenger and begin the active transfer trip</p>
                  </div>
                  <button 
                    onClick={handleScanPass}
                    className="bg-white text-black font-bold uppercase text-xs tracking-widest px-6 py-3 rounded-full hover:bg-zinc-200 active:scale-95 transition-all mt-4"
                  >
                    SIMULATE SCAN
                  </button>
                </>
              ) : (
                <div className="text-center space-y-6 max-w-sm">
                  <div className={`size-20 rounded-full mx-auto flex items-center justify-center border-4 ${
                    scanResult.success ? 'bg-green-500/10 border-green-500 text-green-500' : 'bg-red-500/10 border-red-500 text-red-500'
                  }`}>
                    <span className="material-symbols-outlined text-3xl">
                      {scanResult.success ? 'check_circle' : 'error'}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-lg font-black tracking-wider text-white">{scanResult.message}</h4>
                    {scanResult.success && (
                      <div className="bg-zinc-900 border border-white/5 rounded-3xl p-6 space-y-3 transition-all text-left">
                        <div>
                          <p className="text-[8px] font-bold text-zinc-600 uppercase tracking-widest">Passenger</p>
                          <p className="text-sm font-semibold text-white">{scanResult.guestName}</p>
                        </div>
                        <div>
                          <p className="text-[8px] font-bold text-zinc-600 uppercase tracking-widest">Route / Service</p>
                          <p className="text-xs text-zinc-300">{scanResult.rideTitle}</p>
                        </div>
                        <div>
                          <p className="text-[8px] font-bold text-zinc-600 uppercase tracking-widest">Scheduled Time</p>
                          <p className="text-xs text-zinc-300">{scanResult.time}</p>
                        </div>
                      </div>
                    )}
                  </div>

                  <button 
                    onClick={() => { setIsScanning(false); setScanResult(null); }}
                    className="w-full bg-white text-black font-bold uppercase text-xs tracking-widest py-4 rounded-2xl hover:bg-zinc-200 active:scale-95 transition-all"
                  >
                    CONTINUE
                  </button>
                </div>
              )}
            </div>

            <div className="text-center">
              <p className="text-[9px] font-bold tracking-widest uppercase text-zinc-600">PASSENGER TICKET VERIFICATION V1.0</p>
            </div>
          </motion.div>
        )}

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
              className="fixed bottom-0 left-0 right-0 z-[1001] bg-[#121214] rounded-t-[2.5rem] border-t border-white/5 pb-12 pt-4 px-6 shadow-2xl"
            >
              <div className="w-full">
                <div className="flex justify-between items-center mb-6 px-4">
                  <h3 className="text-zinc-500 text-sm font-bold tracking-[0.05em]">{activeMenu.label}</h3>
                  <button 
                    onClick={() => setActiveMenu(null)}
                    className="flex items-center justify-center text-zinc-500 hover:text-white transition-colors"
                  >
                    <span className="material-symbols-outlined text-xl">close</span>
                  </button>
                </div>
                  <div className="space-y-1">
                    {menuOptions[activeMenu.id]?.map((option, idx, arr) => (
                      <button
                        key={option.label}
                        onClick={() => {
                          option.action();
                          setActiveMenu(null);
                        }}
                        className={`w-full py-5 flex items-center gap-4 px-4 transition-all active:bg-white/5 rounded-2xl group ${
                          idx !== arr.length - 1 ? 'border-b border-white/5' : ''
                        }`}
                      >
                        <div className="size-10 rounded-xl bg-white/5 flex items-center justify-center group-active:scale-95 transition-transform">
                          <span className="material-symbols-outlined text-zinc-400 text-lg">{option.icon}</span>
                        </div>
                        <span className="text-sm font-medium text-zinc-200">{t(option.label as any)}</span>
                        <span className="material-symbols-outlined ml-auto text-zinc-800 group-hover:text-zinc-500 transition-colors">chevron_right</span>
                      </button>
                    ))}
                  </div>
                  <button 
                    onClick={() => setActiveMenu(null)}
                    className="w-full mt-6 py-4 rounded-2xl bg-zinc-900/50 text-zinc-400 text-xs font-bold uppercase tracking-widest hover:bg-white/5 transition-all"
                  >
                    {t('cancel')}
                  </button>
                </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {isCreatingListing && (
        <CreateDriverListingWizard 
          onClose={() => setIsCreatingListing(false)} 
          onSuccess={() => setIsCreatingListing(false)} 
          driverId={driverId}
        />
      )}
    </div>
  );
};

export default DriverDashboard;

