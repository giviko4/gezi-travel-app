import React, { useState, useEffect } from 'react';
import { AreaChart, Area, ResponsiveContainer, Tooltip } from 'recharts';
import { Tour, Notification, Booking } from '../types';
import { Bell } from '@phosphor-icons/react';
import { supabase } from '../supabase';

interface GuidePerformanceProps {
  tours: Tour[];
  bookings: Booking[];
  currentUserId: string;
  profileName: string;
  userAvatar?: string;
  notifications?: Notification[];
  onNotificationsClick: () => void;
  balance?: number;
  newGuestsCount?: number;
  earningsHistory?: {name: string, value: number}[];
  trendPercentage?: number;
  onWithdraw?: () => void;
}

// Mock Data generators for different ranges to simulate interactivity (For the Chart only)
const MOCK_DATA = {
  '7D': [
    { name: 'Mon', value: 120 },
    { name: 'Tue', value: 180 },
    { name: 'Wed', value: 150 },
    { name: 'Thu', value: 250 },
    { name: 'Fri', value: 300 },
    { name: 'Sat', value: 420 },
    { name: 'Sun', value: 380 },
  ],
  '30D': [
    { name: 'W1', value: 800 },
    { name: 'W2', value: 1200 },
    { name: 'W3', value: 950 },
    { name: 'W4', value: 1500 },
  ],
  '6M': [
    { name: 'Jan', value: 3000 },
    { name: 'Feb', value: 2500 },
    { name: 'Mar', value: 4000 },
    { name: 'Apr', value: 3800 },
    { name: 'May', value: 5200 },
    { name: 'Jun', value: 6100 },
  ]
};

const GuidePerformance: React.FC<GuidePerformanceProps> = ({ 
  tours, bookings, currentUserId, profileName, userAvatar, notifications = [], onNotificationsClick, balance = 1450.50, newGuestsCount = 12, earningsHistory = [], trendPercentage = 15, onWithdraw
}) => {
  const activeToursCount = tours.filter(t => t.guideId === currentUserId && (t.status === 'published' || t.status === 'Active')).length;
  const rangeOptions: ('7D' | '30D' | '6M')[] = ['7D', '30D', '6M'];
  
  // Local state for the range selector
  const [activeRange, setActiveRange] = useState<'7D' | '30D' | '6M'>('7D');
  const [chartData, setChartData] = useState(MOCK_DATA['7D']);
  
  // State for Real Activity derived from props
  const recentActivity = React.useMemo(() => {
    return bookings
      .filter(b => b.guideId === currentUserId && b.status !== 'CANCELLED')
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 5);
  }, [bookings, currentUserId]);

  const [loadingActivity, setLoadingActivity] = useState(false);

  const unreadCount = notifications.filter(n => !n.is_read).length;
  
  // Fix for Recharts width(-1) error: Only render chart after mount
  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsMounted(true), 100);
    return () => clearTimeout(timer);
  }, []);

  // Update chart data when range changes
  useEffect(() => {
    setChartData(MOCK_DATA[activeRange]);
  }, [activeRange]);

  return (
    <div className="bg-background-dark text-white min-h-screen">
      <header className="sticky top-0 z-40 glass-effect border-b border-border-light px-6 py-5">
        <div className="flex items-center justify-between max-w-lg mx-auto relative">
          <div className="flex items-center gap-4">
            <div className="size-11 shrink-0 rounded-2xl border-2 border-primary overflow-hidden shadow-lg bg-zinc-900 flex items-center justify-center">
               {userAvatar ? (
                 <img src={userAvatar} className="w-full h-full object-cover" alt="Guide" />
               ) : (
                 <span className="material-symbols-outlined text-primary text-2xl">person</span>
               )}
            </div>
            <div>
              <p className="text-[10px] uppercase font-black tracking-widest text-primary leading-none mb-1">Local Expert</p>
              <h2 className="text-base font-bold text-white leading-tight">{profileName}</h2>
            </div>
          </div>
          <button 
            onClick={onNotificationsClick}
            className="size-11 flex items-center justify-center rounded-2xl bg-surface-dark border border-border-light text-zinc-400 relative active:scale-95 transition-all"
          >
            <Bell size={24} />
            {unreadCount > 0 && (
              <div className="absolute top-2.5 right-2.5 size-2.5 bg-red-500 rounded-full border-2 border-zinc-900 animate-pulse shadow-[0_0_10px_rgba(239,68,68,0.5)]"></div>
            )}
          </button>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-6 pt-10 pb-32">
        <div className="flex justify-between items-end mb-8">
          <h1 className="text-4xl font-black tracking-tight">Wallet</h1>
          <button 
            onClick={onWithdraw}
            className="px-6 py-2 bg-accent-gold text-zinc-900 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-accent-gold/20 active:scale-95 transition-all"
          >
            Withdraw
          </button>
        </div>
        
        <div className="stat-card mb-6">
          <div className="flex justify-between items-start mb-6">
            <div>
              <p className="text-zinc-500 text-[10px] font-black uppercase tracking-[0.2em] mb-1">Available Payout</p>
              <p className="text-4xl font-black tracking-tighter">
                ₾{balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
            <div className={`px-3 py-1 rounded-xl flex items-center gap-1.5 border ${trendPercentage >= 0 ? 'bg-accent-green/10 border-accent-green/20 text-accent-green' : 'bg-red-500/10 border-red-500/20 text-red-500'}`}>
              <span className="material-symbols-outlined text-sm font-black">
                {trendPercentage >= 0 ? 'trending_up' : 'trending_down'}
              </span>
              <span className="text-xs font-black">
                {trendPercentage >= 0 ? '+' : ''}{trendPercentage}%
              </span>
            </div>
          </div>

          <div className="flex bg-black/40 rounded-xl p-1 mb-8 border border-white/5">
             {rangeOptions.map(range => (
               <button
                 key={range}
                 onClick={() => setActiveRange(range)}
                 className={`flex-1 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${activeRange === range ? 'bg-zinc-800 text-primary shadow-inner' : 'text-zinc-500 hover:text-zinc-400'}`}
               >
                 {range}
               </button>
             ))}
          </div>
          
          {/* Added outline-none to remove white box on click/focus */}
          <div className="h-44 w-full outline-none focus:outline-none" tabIndex={-1}>
            {isMounted ? (
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart data={chartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                    <defs>
                    <linearGradient id="colorVal" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#297a76" stopOpacity={0.4}/>
                        <stop offset="100%" stopColor="#297a76" stopOpacity={0}/>
                    </linearGradient>
                    </defs>
                    <Area 
                        type="monotone" 
                        dataKey="value" 
                        stroke="#297a76" 
                        strokeWidth={4} 
                        fillOpacity={1} 
                        fill="url(#colorVal)" 
                        animationDuration={500}
                    />
                    <Tooltip 
                    contentStyle={{backgroundColor: '#161618', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', outline: 'none'}} 
                    itemStyle={{color: '#fff'}}
                    cursor={{ stroke: 'rgba(255,255,255,0.1)', strokeWidth: 1 }}
                    formatter={(value: number) => [`₾${value.toLocaleString()}`, 'Earnings']}
                    />
                </AreaChart>
                </ResponsiveContainer>
            ) : (
                <div className="w-full h-full bg-white/5 animate-pulse rounded-xl"></div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-5 mb-8">
          <div className="stat-card">
            <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary mb-4">
              <span className="material-symbols-outlined font-bold">explore</span>
            </div>
            <p className="text-[10px] font-black uppercase tracking-widest text-zinc-600">Active Tours</p>
            <p className="text-3xl font-black text-white mt-1">{activeToursCount.toString().padStart(2, '0')}</p>
          </div>
          <div className="stat-card">
            <div className="size-10 rounded-xl bg-accent-gold/10 flex items-center justify-center text-accent-gold mb-4">
              <span className="material-symbols-outlined font-bold">group</span>
            </div>
            <p className="text-[10px] font-black uppercase tracking-widest text-zinc-600">New Guests</p>
            <p className="text-3xl font-black text-white mt-1">{newGuestsCount}</p>
          </div>
        </div>

        <section>
          <h3 className="text-xl font-black tracking-tight mb-6">Recent Activity</h3>
          <div className="space-y-4">
            {loadingActivity ? (
                <div className="text-center py-8 text-zinc-500 text-xs">Loading activity...</div>
            ) : recentActivity.length > 0 ? (
                recentActivity.map((activity, i) => (
                <div key={activity.id} className="flex items-center gap-4 bg-surface-dark border border-border-light p-4 rounded-2xl animate-view-open">
                    <div className="size-11 rounded-xl bg-zinc-800 flex items-center justify-center text-zinc-400">
                    <span className="material-symbols-outlined">
                        {activity.status === 'PAID' || activity.status === 'CONFIRMED' ? 'payments' : 'pending'}
                    </span>
                    </div>
                    <div className="flex-1 overflow-hidden">
                    <p className="text-sm font-bold text-white truncate">{activity.tour_title}</p>
                    <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">
                        {activity.user_name || 'Guest'} • {new Date(activity.created_at).toLocaleDateString()}
                    </p>
                    </div>
                    <p className="text-base font-black text-accent-green">+₾{(activity.amount || 0).toFixed(2)}</p>
                </div>
                ))
            ) : (
                <div className="text-center py-8 bg-surface-dark border border-white/5 rounded-2xl border-dashed">
                    <p className="text-zinc-500 text-xs font-bold">No recent earnings</p>
                </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};

export default GuidePerformance;