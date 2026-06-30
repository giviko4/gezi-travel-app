import React, { useEffect, useState, useMemo } from 'react';
import { motion } from 'motion/react';
import { BarChart, Bar, ResponsiveContainer, XAxis, Tooltip, Line, ComposedChart } from 'recharts';
import { supabase } from '../supabase';
import { Booking, Notification, Tour } from '../types';
import { Bell } from '@phosphor-icons/react';
import { useLanguage } from '../contexts/LanguageContext';

interface GuideDashboardProps {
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

const GuideDashboard: React.FC<GuideDashboardProps> = ({ 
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

  // Filter data for the current guide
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
  const avgRating = avgRatingValue > 0 ? avgRatingValue.toFixed(1) : t('rating_no_reviews');

  // Upcoming change: compare upcoming today vs upcoming yesterday (or similar)
  // Let's just use a simple "this week" vs "last week" for upcoming trend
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

  // Chart Data (Revenue by day for last 7 days)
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

  const upcomingToday = myBookings.filter(b => {
    const todayStr = new Date().toISOString().split('T')[0];
    return b.date === todayStr && ['CONFIRMED', 'PAID', 'PENDING'].includes(b.status);
  });

  const StatCard = ({ icon, label, value, change, changeColor }: any) => (
    <div className="bg-[#161618] border border-white/5 p-5 rounded-[1.5rem] relative flex flex-col justify-between h-36">
      <div className="flex justify-between items-start">
        <span className="material-symbols-outlined text-[#297a76] text-xl">{icon}</span>
        {change && (
          <div className={`px-2 py-0.5 rounded-lg text-[9px] font-black ${changeColor} bg-opacity-10 border border-current`}>
            {change}
          </div>
        )}
      </div>
      <div>
        <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest mb-1">{label}</p>
        <h3 className="text-3xl font-black text-white tracking-tighter">{value}</h3>
      </div>
    </div>
  );

  if (loading) return null;

  return (
    <div className="bg-[#09090b] min-h-screen text-white font-sans pb-32 animate-view-open">
      {/* Header */}
      <header className="pt-10 px-6 pb-4 bg-[#09090b] border-b border-white/5 flex items-center justify-between sticky top-0 z-[100]">
        <h1 className="text-[25px] font-black text-white tracking-tight">
          Dashboard
        </h1>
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
      </header>

      <main className="px-6 space-y-6 pt-6">
        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-4">
          <StatCard 
            icon="confirmation_number" 
            label="Total Bookings" 
            value={totalBookings.toLocaleString()} 
            change={bookingsChange} 
            changeColor={thisMonthBookings >= lastMonthBookings ? "text-accent-green" : "text-red-500"} 
          />
          <StatCard 
            icon="calendar_month" 
            label="Upcoming Tours" 
            value={upcomingToursCount.toString()} 
            change={upcomingChange} 
            changeColor={thisWeekBookings >= lastWeekBookings ? "text-accent-green" : "text-red-500"} 
          />
          <StatCard 
            icon="payments" 
            label="Monthly Earnings" 
            value={`₾${monthlyEarnings.toLocaleString()}`} 
            change={earningsChange} 
            changeColor={monthlyEarnings >= lastMonthEarnings ? "text-accent-green" : "text-red-500"} 
          />
          <StatCard 
            icon="star" 
            label="Avg Rating" 
            value={avgRating} 
            change="+0.0" 
            changeColor="text-accent-green" 
          />
        </div>

        {/* Revenue Overview */}
        <section className="bg-[#161618] border border-white/5 rounded-[2rem] p-6">
          <div className="flex justify-between items-center mb-8">
            <h3 className="text-lg font-black text-white">Revenue Overview</h3>
            <div className="flex bg-black/40 rounded-xl p-1 border border-white/5">
              <button 
                onClick={() => setChartRange('7d')}
                className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${chartRange === '7d' ? 'bg-[#297a76] text-white shadow-lg' : 'text-zinc-500'}`}
              >7d</button>
              <button 
                onClick={() => setChartRange('30d')}
                className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${chartRange === '30d' ? 'bg-[#297a76] text-white shadow-lg' : 'text-zinc-500'}`}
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
                    tick={{fill: '#71717a', fontSize: 10, fontWeight: 'black'}} 
                    dy={10}
                  />
                  <Tooltip 
                    cursor={{fill: 'transparent'}}
                    contentStyle={{backgroundColor: '#1C1C1E', border: 'none', borderRadius: '12px'}}
                  />
                  <Bar 
                    dataKey="value" 
                    fill="#297a76" 
                    radius={[4, 4, 0, 0]} 
                    barSize={8}
                    opacity={0.3}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="value" 
                    stroke="#297a76" 
                    strokeWidth={3} 
                    dot={false}
                    animationDuration={1500}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Upcoming Today */}
        <section>
          <div className="flex justify-between items-end mb-5 px-1">
            <h3 className="text-lg font-black text-white">Upcoming Today</h3>
            <button onClick={() => onNavigate('bookings')} className="text-[11px] font-bold text-accent-green uppercase tracking-widest">View all</button>
          </div>
          <div className="space-y-3">
            {upcomingToday.length > 0 ? upcomingToday.map((item, i) => (
              <div key={i} className="bg-[#161618] border border-white/5 p-4 rounded-[1.5rem] flex items-center gap-4 group active:scale-[0.98] transition-all">
                <div className="size-16 rounded-2xl overflow-hidden relative shrink-0">
                  <img src={item.image} className="size-full object-cover opacity-60" />
                  <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                    <p className="text-[9px] font-black text-white text-center leading-tight">
                      {item.time}
                    </p>
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-black text-white leading-tight mb-1 truncate">{item.title}</h4>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1 text-zinc-500">
                      <span className="material-symbols-outlined text-[14px]">group</span>
                      <span className="text-[10px] font-bold">{item.guests} Guests</span>
                    </div>
                    <div className="flex items-center gap-1 text-zinc-500">
                      <span className="material-symbols-outlined text-[14px]">location_on</span>
                      <span className="text-[10px] font-bold truncate">{item.meetingPoint}</span>
                    </div>
                  </div>
                </div>
                <span className="material-symbols-outlined text-zinc-700">chevron_right</span>
              </div>
            )) : (
              <div className="bg-[#161618] border border-white/5 p-8 rounded-[1.5rem] text-center">
                <p className="text-zinc-500 text-sm font-medium">No tours scheduled for today</p>
              </div>
            )}
          </div>
        </section>

        {/* Recent Reviews */}
        <section>
          <div className="flex justify-between items-end mb-5 px-1">
            <h3 className="text-lg font-black text-white">Recent Reviews</h3>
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
};

export default GuideDashboard;