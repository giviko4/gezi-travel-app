import React, { useEffect, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { BarChart, Bar, ResponsiveContainer, XAxis, Tooltip, Line, ComposedChart } from 'recharts';
import { supabase } from '../supabase';
import { Booking, Notification, Tour } from '../types';
import { Bell } from '@phosphor-icons/react';
import { useLanguage } from '../contexts/LanguageContext';

interface GastroGuideDashboardProps {
  profileName: string;
  userAvatar?: string;
  currentUserId: string;
  onNavigate: (view: string) => void;
  notifications?: Notification[];
  tours: Tour[];
  bookings: Booking[];
  reviews: any[];
  onRefresh?: () => Promise<void>;
}

const GastroGuideDashboard: React.FC<GastroGuideDashboardProps> = ({ 
  profileName, 
  userAvatar, 
  currentUserId, 
  onNavigate, 
  notifications = [],
  tours = [],
  bookings = [],
  reviews: allReviews = [],
  onRefresh
}) => {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [isMounted, setIsMounted] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    if (!onRefresh || isRefreshing) return;
    setIsRefreshing(true);
    await onRefresh();
    setTimeout(() => setIsRefreshing(false), 1000);
  };

  const [chartRange, setChartRange] = useState<'7d' | '30d'>('7d');
  const [isScrolled, setIsScrolled] = useState(false);

  // --- SCROLL LISTENER ---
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

  // Filter data for the current gastro guide
  const myTours = tours.filter(t => t.guideId === currentUserId);
  const myBookings = bookings.filter(b => b.guideId === currentUserId);
  const myTourIds = myTours.map(t => t.id);

  const reviews = useMemo(() => {
    if (myTourIds.length === 0) return [];
    return allReviews
      .filter(r => myTourIds.includes(r.tour_id))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 5);
  }, [allReviews, myTourIds]);

  useEffect(() => {
    const timer = setTimeout(() => setIsMounted(true), 100);
    setLoading(false);
    return () => clearTimeout(timer);
  }, [currentUserId]);

  // Calculate Stats
  const totalBookings = myBookings.length;
  const upcomingToursCount = myBookings.filter(b => {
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

  const monthlyEarnings = myBookings
    .filter(b => {
      const bDate = new Date(b.date);
      return bDate.getMonth() === thisMonth && bDate.getFullYear() === thisYear && ['PAID', 'COMPLETED'].includes(b.status);
    })
    .reduce((sum, b) => sum + (b.amount || 0), 0);

  const lastMonthEarnings = myBookings
    .filter(b => {
      const bDate = new Date(b.date);
      return bDate.getMonth() === lastMonth && bDate.getFullYear() === lastMonthYear && ['PAID', 'COMPLETED'].includes(b.status);
    })
    .reduce((sum, b) => sum + (b.amount || 0), 0);

  const earningsChange = lastMonthEarnings === 0 
    ? (monthlyEarnings > 0 ? '+100%' : '0%')
    : `${monthlyEarnings >= lastMonthEarnings ? '+' : ''}${(((monthlyEarnings - lastMonthEarnings) / lastMonthEarnings) * 100).toFixed(0)}%`;

  const thisMonthBookings = myBookings.filter(b => {
    const bDate = new Date(b.date);
    return bDate.getMonth() === thisMonth && bDate.getFullYear() === thisYear;
  }).length;

  const lastMonthBookings = myBookings.filter(b => {
    const bDate = new Date(b.date);
    return bDate.getMonth() === lastMonth && bDate.getFullYear() === lastMonthYear;
  }).length;

  const bookingsChange = lastMonthBookings === 0
    ? (thisMonthBookings > 0 ? '+100%' : '0%')
    : `${thisMonthBookings >= lastMonthBookings ? '+' : ''}${(((thisMonthBookings - lastMonthBookings) / lastMonthBookings) * 100).toFixed(0)}%`;

  const avgRatingValue = myTours.length > 0 
    ? (myTours.reduce((sum, t) => sum + (t.rating || 0), 0) / myTours.length)
    : 0;
  const avgRating = avgRatingValue > 0 ? avgRatingValue.toFixed(1) : '0.0';

  const oneWeekAgo = new Date();
  oneWeekAgo.setDate(now.getDate() - 7);
  const twoWeeksAgo = new Date();
  twoWeeksAgo.setDate(now.getDate() - 14);

  const thisWeekBookings = myBookings.filter(b => new Date(b.created_at || b.date) >= oneWeekAgo).length;
  const lastWeekBookings = myBookings.filter(b => {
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
      
      const dayRevenue = myBookings
        .filter(b => b.date === dateStr && ['PAID', 'COMPLETED'].includes(b.status))
        .reduce((sum, b) => sum + (b.amount || 0), 0);
        
      data.push({ name: days === 7 ? dayName : dateStr.split('-')[2], value: dayRevenue });
    }
    return data;
  }, [myBookings, chartRange]);

  const tomorrow = new Date();
  tomorrow.setDate(now.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];

  const hasBookingTomorrow = myBookings.some(b => 
    b.date === tomorrowStr && ['CONFIRMED', 'PAID'].includes(b.status)
  );

  const upcomingToday = myBookings.filter(b => {
    const todayStr = new Date().toISOString().split('T')[0];
    return b.date === todayStr && ['CONFIRMED', 'PAID', 'PENDING'].includes(b.status);
  });

  // --- CALCULATE DYNAMIC TRENDS ---
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(now.getDate() - 30);
  const sixtyDaysAgo = new Date();
  sixtyDaysAgo.setDate(now.getDate() - 60);

  const current30DayBookings = myBookings.filter(b => {
    const d = new Date(b.created_at || b.date);
    return d >= thirtyDaysAgo && d <= now;
  }).length;

  const previous30DayBookings = myBookings.filter(b => {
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

  const next7DaysCount = myBookings.filter(b => {
    const d = new Date(b.date);
    return d >= now && d <= sevenDaysFromNow && ['CONFIRMED', 'PAID', 'PENDING'].includes(b.status);
  }).length;

  const past7DaysCount = myBookings.filter(b => {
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
    if (myBookings.length === 0) {
      alert('No data to export');
      return;
    }

    const headers = ['ID', 'Date', 'Experience Title', 'Guest Name', 'Guests Count', 'Amount (GEL)', 'Status'];
    const rows = myBookings.map(b => [
      b.id,
      b.date,
      `"${b.title.replace(/"/g, '""')}"`,
      `"${(b.user_name || 'Guest').replace(/"/g, '""')}"`,
      b.guests,
      b.amount || 0,
      b.status
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(r => r.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'Gezi_Bookings_Report.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const [activeMenu, setActiveMenu] = useState<{ id: string; label: string } | null>(null);

  const menuOptions: Record<string, { label: string; icon: string; action: () => void }[]> = {
    'db_total_bookings': [
      { label: 'db_view_history', icon: 'history', action: () => onNavigate('bookings') },
      { label: 'db_download_csv', icon: 'download', action: () => exportToCSV() }
    ],
    'db_upcoming_tours': [
      { label: 'db_view_schedule', icon: 'event', action: () => onNavigate('schedule') },
      { label: 'db_manage_listing', icon: 'edit_note', action: () => onNavigate('listings') }
    ],
    'db_monthly_earnings': [
      { label: 'db_view_transactions', icon: 'receipt_long', action: () => onNavigate('payments') },
      { label: 'db_payout_settings', icon: 'payments', action: () => onNavigate('profile') }
    ],
    'db_avg_rating': [
      { label: 'db_read_reviews', icon: 'reviews', action: () => console.log('Read Reviews') },
      { label: 'db_share_social', icon: 'share', action: () => {
        if (navigator.share) {
          navigator.share({ title: 'My Gastro Rating', text: `My rating is ${avgRating}`, url: window.location.href });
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

  if (loading) return null;

  return (
    <div className="bg-[#09090b] min-h-screen text-white font-sans pb-32 animate-view-open">
      <header className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] bg-[#09090b]/90 backdrop-blur-xl ${
          isScrolled 
          ? 'pt-8 pb-3' 
          : 'pt-12 pb-6'
      }`}>
        <div className="px-6 flex items-center justify-between">
          <div className="flex flex-col">
            <h1 className={`font-bold text-white tracking-tight transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${
              isScrolled ? 'text-lg' : 'text-2xl'
            }`}>
              {t('nav_dashboard')}
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <button 
              onClick={() => onNavigate('notifications')}
              className="flex items-center justify-center text-zinc-400 relative"
            >
              <Bell size={24} />
              {notifications.filter(n => !n.is_read).length > 0 && (
                <div className="absolute -top-1 -right-1 size-2 bg-red-500 rounded-full border-2 border-[#0C0C0E]"></div>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="px-6 space-y-12 pt-28">
        {hasBookingTomorrow && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-3 py-3 px-4 rounded-xl bg-teal-500/5 border border-teal-500/10"
          >
            <span className="material-symbols-outlined text-teal-500 text-sm">notifications_active</span>
            <p className="text-[10px] font-medium text-teal-500/80 uppercase tracking-wider">
              {t('db_gastro_reminder')}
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
            icon="calendar_month" 
            label="db_upcoming_tours" 
            value={upcomingToursCount.toString()} 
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
                    stroke="#14b8a6" 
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
            <button onClick={() => onNavigate('bookings')} className="text-[10px] font-medium text-zinc-500 hover:text-white transition-colors">{t('db_view_all')}</button>
          </div>
          <div className="space-y-4">
            {upcomingToday.length > 0 ? upcomingToday.map((item, i) => (
              <div 
                key={i} 
                onClick={() => onNavigate('reservation_detail', item)}
                className="py-4 border-b border-white/5 flex items-center gap-6 group active:opacity-70 transition-all cursor-pointer"
              >
                <div className="size-14 rounded-full overflow-hidden shrink-0 opacity-80 group-hover:opacity-100 transition-all duration-300">
                  <img src={item.image} className="size-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="text-sm font-medium text-white truncate">{item.title}</h4>
                    <span className="text-[10px] font-black text-zinc-500">{item.time}</span>
                  </div>
                  <div className="flex items-center gap-4 text-zinc-600">
                    <div className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[12px]">group</span>
                      <span className="text-[9px] font-bold uppercase tracking-wider">{item.guests} {t('db_guests_suffix')}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[12px]">location_on</span>
                      <span className="text-[9px] font-bold uppercase tracking-wider truncate max-w-[120px]">{item.meetingPoint}</span>
                    </div>
                  </div>
                </div>
              </div>
            )) : (
              <div className="py-12 border border-dashed border-white/5 rounded-3xl flex flex-col items-center justify-center text-center px-8">
                <span className="material-symbols-outlined text-zinc-800 text-3xl mb-4 font-extralight">restaurant_menu</span>
                <p className="text-zinc-500 text-xs font-light leading-relaxed max-w-[200px]">
                  {t('db_culinary_set')} <br/>
                  <span className="text-zinc-600 italic">{t('db_waiting_first')}</span>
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
      <nav className="fixed bottom-0 left-0 right-0 z-50 bg-[#0C0C0E]/80 backdrop-blur-xl border-t border-white/5 px-8 pt-4 pb-10">
        <div className="flex items-baseline justify-between max-w-md mx-auto">
          {[
            { id: 'dashboard', icon: 'grid_view' },
            { id: 'listings', icon: 'restaurant_menu' },
            { id: 'schedule', icon: 'calendar_today' },
            { id: 'messages', icon: 'chat_bubble' },
            { id: 'profile', icon: 'person' }
          ].map(item => (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className="group flex flex-col items-center gap-1.5"
            >
              <span className={`material-symbols-outlined text-xl transition-all duration-300 ${
                item.id === 'dashboard' ? 'text-teal-500 font-variation-fill' : 'text-zinc-700 group-hover:text-zinc-500'
              }`}>
                {item.icon}
              </span>
              <div className={`size-1 rounded-full transition-all duration-500 ${
                item.id === 'dashboard' ? 'bg-teal-500 scale-100' : 'bg-transparent scale-0'
              }`} />
            </button>
          ))}
        </div>
      </nav>

      {/* Bottom Sheet Menu */}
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
    </div>
  );
};

export default GastroGuideDashboard;
