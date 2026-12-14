import React, { useEffect, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ResponsiveContainer, XAxis, YAxis, Tooltip, Line, ComposedChart } from 'recharts';
import { Booking, Notification, ExtendedProfile } from '../types';
import { Bell } from '@phosphor-icons/react';
import ReservationDetailsModal from '../components/ReservationDetailsModal';
import { useLanguage } from '../contexts/LanguageContext';

interface PartnerDashboardProps {
  userProfile: ExtendedProfile;
  profileName: string;
  userAvatar?: string;
  onNotificationsClick: () => void;
  onCheckInClick: (booking: any) => void; 
  onChatClick: (userId: string) => void; 
  onViewScheduleClick: () => void; 
  onNavigate?: (view: string, data?: any) => void;
  notifications?: Notification[];
  onRefresh?: () => Promise<void>;
  bookings: Booking[];
  partners: any[];
  tours?: any[];
}

const PartnerDashboard: React.FC<PartnerDashboardProps> = ({ 
  userProfile,
  profileName, 
  userAvatar, 
  onCheckInClick,
  onChatClick,
  onViewScheduleClick,
  onNotificationsClick,
  onNavigate,
  notifications = [],
  onRefresh,
  bookings = [],
  partners = [],
  tours = []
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

  const myBookings = bookings;
  
  const myListings = partners.filter(p => p.ownerId === userProfile.id);
  const hasListing = myListings.length > 0;
  const primaryType = hasListing ? myListings[0]?.type : null;

  let upcomingLabelStr = 'Upcoming Visits';
  let totalBookingsStr = 'Total Bookings';
  let dynamicIcon = 'local_activity';

  if (hasListing) {
      if (primaryType === 'Boutique Stay') {
         upcomingLabelStr = 'Upcoming Check-ins';
         dynamicIcon = 'hotel';
      } else if (['Restaurant', 'Wine Bar', 'Cafe'].includes(primaryType || '')) {
         upcomingLabelStr = 'Table Reservations';
         dynamicIcon = 'restaurant';
      } else if (primaryType === 'Boutique Shop') {
         upcomingLabelStr = 'Visit Requests';
         totalBookingsStr = 'Profile Views';
         dynamicIcon = 'storefront';
      }
  }

  const reviews = useMemo(() => {
    // Collect all reviews from partners if any (just mockup for now)
    return [];
  }, [partners]);

  useEffect(() => {
    const timer = setTimeout(() => setIsMounted(true), 100);
    setLoading(false);
    return () => clearTimeout(timer);
  }, []);

  const totalBookings = myBookings.length;
  const upcomingTastingsCount = myBookings.filter(b => {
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

  const thisMonthBookings = myBookings.filter(b => {
    const bDate = new Date(b.date);
    return bDate.getMonth() === thisMonth && bDate.getFullYear() === thisYear;
  }).length;

  const lastMonthBookings = myBookings.filter(b => {
    const bDate = new Date(b.date);
    return bDate.getMonth() === lastMonth && bDate.getFullYear() === lastMonthYear;
  }).length;

  const avgRatingValue = myListings.length > 0 
    ? (myListings.reduce((sum, t) => sum + (t.rating || 0), 0) / myListings.length)
    : 0;
  const avgRating = avgRatingValue > 0 ? avgRatingValue.toFixed(1) : '0.0';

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
      color: percent > 0 ? 'text-[#297a76]' : 'text-red-500',
      isNegative: percent < 0
    };
  };

  const bTrend = formatTrend(bookingsTrendPercent);
  const uTrend = formatTrend(upcomingTrendPercent);
  const eTrend = formatTrend(earningsTrendPercent);

  const [activeMenu, setActiveMenu] = useState<{ id: string; label: string } | null>(null);

  const StatCard = ({ icon, labelRaw, value, change, trendText, trendColor, isNegative }: any) => (
    <div className="bg-transparent border border-white/10 p-6 rounded-2xl flex flex-col gap-6 shadow-2xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl bg-white/5 flex items-center justify-center">
            <span className="material-symbols-outlined text-white text-lg font-light">{icon}</span>
          </div>
          <span className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest">{labelRaw}</span>
        </div>
        <button 
          onClick={() => setActiveMenu({ id: labelRaw, label: labelRaw })}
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
            <span className="text-zinc-700 uppercase tracking-widest">{trendText}</span>
          </div>
        )}
        {change === '0%' && (
          <div className="flex items-center gap-2 text-[9px] font-bold text-zinc-700">
             <span className="uppercase tracking-widest">{trendText}</span>
          </div>
        )}
      </div>
    </div>
  );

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
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'Gezi_Partner_Report.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const nav = (view: string, data?: any) => {
    // Correct technical typo/alias: 'my_listings' -> 'listings'
    const target = (view === 'my_listings' || view === 'myListings') ? 'listings' : view;
    if (onNavigate) {
      onNavigate(target, data);
    } else {
      if (target === 'schedule') onViewScheduleClick();
    }
  };

  const setActiveTab = (tab: string) => {
    const target = (tab === 'my_listings' || tab === 'myListings') ? 'listings' : tab;
    nav(target);
  };

  const fetchSpots = async () => {
    if (onRefresh) {
      await onRefresh();
    }
  };

  const menuOptions: Record<string, { label: string; icon: string; action: () => void }[]> = {
    'db_total_bookings': [
      { label: 'db_view_history', icon: 'history', action: () => nav('bookings') },
      { label: 'db_download_csv', icon: 'download', action: () => exportToCSV() }
    ],
    'db_upcoming_tastings': [
      { label: 'db_view_schedule', icon: 'event', action: () => nav('schedule') },
      { label: 'db_manage_listing', icon: 'edit_note', action: () => nav('listings') }
    ],
    'db_monthly_earnings': [
      { label: 'db_view_transactions', icon: 'receipt_long', action: () => nav('payments') },
      { label: 'db_payout_settings', icon: 'payments', action: () => nav('profile') }
    ],
    'db_avg_rating': [
      { label: 'db_read_reviews', icon: 'reviews', action: () => console.log('Read Reviews') },
      { label: 'db_share', icon: 'share', action: () => {
        if (navigator.share) {
          navigator.share({ title: 'My Partner Rating', text: `My rating is ${avgRating}`, url: window.location.href });
        }
      }}
    ]
  };

  const handleBookingClick = (mockBooking: any) => {
      // Find matching spot or tour to enrich category if missing
      const matchingSpot = partners?.find(p => String(p.id) === String(mockBooking.businessSpotId || mockBooking.business_spot_id));
      const matchingTour = tours?.find(t => String(t.id) === String(mockBooking.tourId || mockBooking.tour_id));
      const category = mockBooking.tour_category || mockBooking.category || matchingTour?.category || matchingSpot?.category || (matchingSpot?.businessType === 'Food & Drink' ? 'Dining' : matchingSpot?.businessType === 'Accommodation' ? 'Boutique Stay' : 'Stays');

      const mappedBooking: Booking = {
          id: mockBooking.id,
          title: mockBooking.title || mockBooking.listingName, 
          time: mockBooking.time,
          date: mockBooking.date,
          guests: mockBooking.guests,
          status: mockBooking.status,
          image: mockBooking.image || mockBooking.guestAvatar, 
          meetingPoint: mockBooking.meetingPoint || mockBooking.listingName,
          user_name: mockBooking.user_name || mockBooking.guestName, 
          user_avatar: mockBooking.user_avatar || mockBooking.guestAvatar,
          seating: mockBooking.seating,
          table: mockBooking.table,
          tourId: mockBooking.tour_id || mockBooking.tourId,
          businessSpotId: mockBooking.business_spot_id || mockBooking.businessSpotId,
          // @ts-ignore
          user_id: mockBooking.user_id || mockBooking.userId,
          amount: mockBooking.amount,
          end_date: mockBooking.end_date,
          adults: mockBooking.adults,
          children: mockBooking.children,
          // @ts-ignore
          guest_details: mockBooking.guest_details,
          // @ts-ignore
          category: category
      };
      setSelectedBooking(mappedBooking);
  };

  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);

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
              Dashboard
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <button 
              onClick={onNotificationsClick}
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
        {!hasListing && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center text-center px-4 py-10 bg-transparent border border-white/10 rounded-[2rem] shadow-2xl mb-8"
          >
             <div className="size-16 bg-white/5 rounded-full flex items-center justify-center mb-6 border border-white/10">
               <span className="material-symbols-outlined text-zinc-300 text-3xl">storefront</span>
             </div>
             <h2 className="text-xl font-bold text-white mb-2">Welcome to your Dashboard</h2>
             <p className="text-sm text-zinc-400 mb-8 max-w-sm">Create your first listing to start tracking metrics.</p>
             <button onClick={() => nav('create_listing')} className="w-full max-w-[240px] py-4 bg-white text-[#0C0C0E] font-bold text-xs uppercase tracking-widest rounded-2xl hover:bg-zinc-200 transition-colors">
                Create First Listing
             </button>
          </motion.div>
        )}

        {hasBookingTomorrow && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-3 py-3 px-4 rounded-xl bg-[#297a76]/10 border border-[#297a76]/20"
          >
            <span className="material-symbols-outlined text-[#297a76] text-sm">notifications_active</span>
            <p className="text-[10px] font-medium text-[#297a76]/80 uppercase tracking-wider">
              You receive a booking for tomorrow!
            </p>
          </motion.div>
        )}
 
        <div className="flex flex-col gap-6">
          <StatCard 
            icon="book_online" 
            labelRaw={totalBookingsStr} 
            value={totalBookings.toLocaleString()} 
            change={bTrend.text} 
            trendText={bookingsTrendPercent === 0 ? "No change" : "vs last month"}
            trendColor={bTrend.color} 
            isNegative={bTrend.isNegative}
          />
          <StatCard 
            icon={dynamicIcon} 
            labelRaw={upcomingLabelStr} 
            value={upcomingTastingsCount.toString()} 
            change={uTrend.text} 
            trendText={upcomingTrendPercent === 0 ? "No change" : "vs last week"}
            trendColor={uTrend.color} 
            isNegative={uTrend.isNegative}
          />
          <StatCard 
            icon="payments" 
            labelRaw="Monthly Earnings" 
            value={`₾${monthlyEarnings.toLocaleString()}`} 
            change={eTrend.text} 
            trendText={earningsTrendPercent === 0 ? "No change" : "vs last month"}
            trendColor={eTrend.color} 
            isNegative={eTrend.isNegative}
          />
          <StatCard 
            icon="star" 
            labelRaw="Average Rating" 
            value={avgRating} 
            change="0%" 
            trendText="No change"
            trendColor="text-zinc-500" 
            isNegative={false}
          />

          {/* Quick Stats: My Listings Card */}
          <div className="bg-[#121215] border border-white/10 p-5 rounded-2xl flex flex-col gap-3 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
                  <span className="material-symbols-outlined text-white text-lg font-light">storefront</span>
                </div>
                <div>
                  <span className="text-zinc-400 text-[11px] font-bold uppercase tracking-wider block">My Listings</span>
                  <span className="text-white text-sm font-black">{myListings.length} {myListings.length === 1 ? 'Listing' : 'Listings'}</span>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => nav('listings')}
                className="text-xs font-bold text-white bg-white/10 hover:bg-white/20 active:scale-95 transition-all px-3 py-1.5 rounded-xl border border-white/10"
              >
                View All
              </button>
            </div>
            {myListings.length > 0 && (
              <div className="grid grid-cols-1 gap-2 pt-2 border-t border-white/5">
                {myListings.slice(0, 2).map((spot) => (
                  <div 
                    key={spot.id} 
                    onClick={() => nav('listings')} 
                    className="flex items-center justify-between p-2 rounded-xl bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img src={spot.image} alt={spot.name} className="size-8 rounded-lg object-cover" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">{spot.name}</p>
                        <p className="text-[10px] text-zinc-400 truncate">
                          {spot.property_details?.property_definition || spot.propertyType || spot.type || 'Spot'}
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-zinc-400">Manage</span>
                  </div>
                ))}
              </div>
            )}
          </div>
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
                  <YAxis 
                    tickFormatter={(value) => `₾${value}`}
                    axisLine={false} 
                    tickLine={false} 
                    tick={{fill: '#3f3f46', fontSize: 8, fontWeight: 'bold'}} 
                    width={40}
                  />
                  <Tooltip 
                    cursor={{stroke: 'rgba(255,255,255,0.05)', strokeWidth: 1}}
                    contentStyle={{backgroundColor: '#0C0C0E', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', fontSize: '10px'}}
                    formatter={(value: number) => [`₾${value}`, 'GEL']}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="value" 
                    stroke="#ffffff" 
                    strokeWidth={1.5} 
                    dot={false}
                    animationDuration={2000}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section>
          <div className="flex justify-between items-end mb-5 px-1">
            <h3 className="text-lg font-black text-white">{t('db_recent_reviews')}</h3>
          </div>
          <div className="space-y-4">
            {reviews.length > 0 ? reviews.map((review: any, i: number) => (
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

        <section>
          <div className="flex justify-between items-end mb-6 px-1">
            <h3 className="text-sm font-bold text-zinc-400">Upcoming Today</h3>
            <button onClick={() => nav('bookings')} className="text-[10px] font-medium text-zinc-500 hover:text-white transition-colors">View All</button>
          </div>
          <div className="space-y-4">
            {upcomingToday.length > 0 ? upcomingToday.map((item, i) => (
              <div 
                key={i} 
                onClick={() => handleBookingClick(item)}
                className="py-4 border-b border-white/5 flex items-center gap-6 group active:opacity-70 transition-all cursor-pointer"
              >
                <div className="size-14 rounded-full overflow-hidden shrink-0 opacity-80 group-hover:opacity-100 transition-all duration-300">
                  <img src={item.image} className="size-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="text-sm font-medium text-white truncate">{item.title}</h4>
                    {(item as any).end_date ? (
                        <div className="flex flex-col items-end">
                             <span className="text-xs font-bold text-white whitespace-nowrap">
                                  {new Date(item.date).toLocaleDateString([], { month: 'short', day: 'numeric' })} - {new Date((item as any).end_date).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                             </span>
                             <span className="text-[9px] font-medium text-zinc-500 uppercase">
                                  {Math.max(1, Math.ceil((new Date((item as any).end_date).getTime() - new Date(item.date).getTime()) / (1000 * 60 * 60 * 24)))} Nights
                             </span>
                        </div>
                    ) : (
                        <span className="text-[10px] font-black text-zinc-500">{item.time}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-4 text-zinc-600">
                    <div className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[12px]">group</span>
                      <span className="text-[9px] font-bold uppercase tracking-wider">{item.guests} Guests</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[12px]">location_on</span>
                      <span className="text-[9px] font-bold uppercase tracking-wider truncate max-w-[120px]">{item.meetingPoint}</span>
                    </div>
                  </div>
                </div>
                <div 
                  onClick={(e) => { e.stopPropagation(); onCheckInClick({ id: item.id }); }}
                  className="shrink-0 flex items-center justify-center p-2 rounded-full border border-white/10 text-white hover:bg-white/10 transition-colors" title="Scan Guest Pass">
                  <span className="material-symbols-outlined text-[16px]">qr_code_scanner</span>
                </div>
              </div>
            )) : (
              <div className="py-12 border border-dashed border-white/5 rounded-3xl flex flex-col items-center justify-center text-center px-8">
                <span className="material-symbols-outlined text-zinc-800 text-3xl mb-4 font-extralight">event</span>
                <p className="text-zinc-500 text-xs font-light leading-relaxed max-w-[200px]">
                  No upcoming bookings for today
                </p>
              </div>
            )}
          </div>
        </section>
      </main>
      <nav className="fixed bottom-0 left-0 right-0 z-50 bg-[#0C0C0E]/80 backdrop-blur-xl border-t border-white/5 px-8 pt-4 pb-10">
        <div className="flex items-baseline justify-between max-w-md mx-auto">
          {[
            { id: 'dashboard', icon: 'grid_view' },
            { id: 'listings', icon: 'storefront' },
            { id: 'schedule', icon: 'calendar_today' },
            { id: 'messages', icon: 'chat_bubble' },
            { id: 'profile', icon: 'person' }
          ].map(item => (
            <button
              key={item.id}
              onClick={() => nav(item.id)}
              className="group flex flex-col items-center gap-1.5"
            >
              <span className={`material-symbols-outlined text-xl transition-all duration-300 ${
                item.id === 'dashboard' ? 'text-[#297a76] font-variation-fill' : 'text-zinc-700 group-hover:text-zinc-500'
              }`}>
                {item.icon}
              </span>
              <div className={`size-1 rounded-full transition-all duration-500 ${
                item.id === 'dashboard' ? 'bg-[#297a76] scale-100' : 'bg-transparent scale-0'
              }`} />
            </button>
          ))}
        </div>
      </nav>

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

      <ReservationDetailsModal 
          isOpen={!!selectedBooking} 
          onClose={() => setSelectedBooking(null)} 
          booking={selectedBooking} 
          onReply={(uid) => {
              if (uid) onChatClick(uid);
              setSelectedBooking(null);
          }} 
          onCheckIn={(id) => onCheckInClick({ id })} 
      />
    </div>
  );
};

export default PartnerDashboard;
