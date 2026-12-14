import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { CompanyDriverConnection, DriverProfile, UserRole, Booking, TransportListing } from '../types';
import { Bell } from '@phosphor-icons/react';
import AddDriverModal from '../components/AddDriverModal';
import DriverDetailModal from '../components/DriverDetailModal';
import AssignDriverModal from '../components/AssignDriverModal';
import ChatView from './ChatView';
import MessagesListView from './MessagesListView';
import ReservationModal from '../components/ReservationModal';
import ConfirmModal from '../components/ConfirmModal';
import DriverNetworkView from './DriverNetworkView';
import CreateDriverListing from './CreateDriverListing';

interface TransportCompanyDashboardProps {
  profileName: string;
  userAvatar?: string;
  onLogout: () => void;
  bookings: Booking[];
  notifications: any[];
  connections: any[];
  fleet: any[];
  currentUserId: string;
  onRefresh?: () => void;
}

type Tab = 'dashboard' | 'jobs' | 'network' | 'messages' | 'account';

const getTimeAgo = (dateString: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const now = new Date();
    const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
    
    let interval = seconds / 31536000;
    if (interval > 1) return Math.floor(interval) + "y ago";
    interval = seconds / 2592000;
    if (interval > 1) return Math.floor(interval) + "mo ago";
    interval = seconds / 86400;
    if (interval > 1) return Math.floor(interval) + "d ago";
    interval = seconds / 3600;
    if (interval > 1) return Math.floor(interval) + "h ago";
    interval = seconds / 60;
    if (interval > 1) return Math.floor(interval) + "m ago";
    return "Just now";
};

const TransportCompanyDashboard: React.FC<TransportCompanyDashboardProps> = ({ 
    profileName, userAvatar, onLogout, 
    bookings = [], notifications = [], 
    connections: propConnections = [], fleet: propFleet = [],
    currentUserId,
    onRefresh
}) => {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  
  // Derived state from props
  const companyJobs = React.useMemo(() => {
    return bookings
        .filter(b => b.company_id === currentUserId && b.status !== 'CANCELLED')
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [bookings, currentUserId]);

  const connections = React.useMemo(() => propConnections.filter(c => c.status === 'active'), [propConnections]);
  const invites = React.useMemo(() => propConnections.filter(c => c.status === 'pending'), [propConnections]);
  const fleetListings = propFleet;

  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [isManualJobOpen, setIsManualJobOpen] = useState(false);
  const [assignJobId, setAssignJobId] = useState<string | null>(null);
  const [jobsFilter, setJobsFilter] = useState<'all' | 'active' | 'draft'>('all');
  const [jobToDelete, setJobToDelete] = useState<string | null>(null);
  const [selectedDriverConnection, setSelectedDriverConnection] = useState<CompanyDriverConnection | null>(null);
  const [selectedDriverVehicle, setSelectedDriverVehicle] = useState<DriverProfile | null>(null);
  const [loadingVehicle, setLoadingVehicle] = useState(false);
  const [chatTargetId, setChatTargetId] = useState<string | null>(null);

  const stats = React.useMemo(() => {
      const activeJobsCount = companyJobs.filter(j => j.status === 'IN_PROGRESS' || j.status === 'CONFIRMED').length;
      const pendingRequests = companyJobs.filter(j => j.status === 'PENDING').length;
      
      const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000);
      const activeNow = connections.filter((c: any) => {
          if (!c.driver?.last_seen_at) return false;
          return new Date(c.driver.last_seen_at) >= fifteenMinsAgo;
      }).length;

      return {
          totalDrivers: connections.length,
          activeDrivers: activeNow,
          pendingRequests,
          activeJobs: activeJobsCount,
          driversChange: '+5%', // Simplified
          jobsChange: '+12%'   // Simplified
      };
  }, [companyJobs, connections]);

  const recentActivity = React.useMemo(() => companyJobs.slice(0, 5), [companyJobs]);
  const unreadCount = notifications.filter(n => !n.is_read).length;

  // Fleet & Listing State
  const [isCreatingListing, setIsCreatingListing] = useState(false);
  const [selectedListing, setSelectedListing] = useState<TransportListing | null>(null);
  const [isEditingListing, setIsEditingListing] = useState(false); 
  
  // Jobs View State
  const [jobsView, setJobsView] = useState<'operations' | 'listings'>('listings');

  useEffect(() => {
      // Data is managed by App.tsx
  }, []);

  const handleInviteDriver = async (driverData: { email?: string, id?: string }) => {
      let currentUid = currentUserId;
      if (!currentUid) return;

      let targetUserId = driverData.id;
      if (!targetUserId && driverData.email) {
          const { data: profiles } = await supabase.from('profiles').select('id').eq('email', driverData.email).single();
          if (profiles) targetUserId = profiles.id;
          else return alert("Driver not found with this email.");
      }

      if (targetUserId) {
          /* 
          // Disabled because table company_driver_connections does not exist
          await supabase.from('company_driver_connections').upsert({
              company_id: currentUid,
              driver_id: targetUserId,
              status: 'pending'
          });
          onRefresh?.();
          */
          alert("Invite feature is currently disabled (table missing).");
          setIsInviteOpen(false);
      }
  };

  const handleCreateManualJob = async (date: string, time: string, guests: number, notes: string, location?: string) => {
      if (!currentUserId) return;
      await supabase.from('bookings').insert({
          company_id: currentUserId,
          user_id: currentUserId,
          title: 'Dispatch Order',
          date, time, guests, notes,
          status: 'PENDING',
          meeting_point: location || 'TBD',
          amount: 0
      });
      onRefresh?.();
      setIsManualJobOpen(false);
  };

  const handleAssignDriver = async (driverId: string) => {
      if (!assignJobId || !currentUserId) return;
      await supabase.from('bookings').update({ guide_id: driverId, status: 'OFFERED' }).eq('id', assignJobId);
      onRefresh?.();
      setAssignJobId(null);
  };

  const executeDeleteJob = async () => {
      if (!jobToDelete) return;
      await supabase.from('bookings').update({ status: 'CANCELLED' }).eq('id', jobToDelete);
      onRefresh?.();
      setJobToDelete(null);
  };

  const handleMessageDriver = (driverId: string) => {
      setChatTargetId(driverId);
  };

  // --- REUSABLE COMPONENTS ---
  const Header = ({ title, subtitle, actionLabel, onAction }: any) => (
      <div className="px-6 mb-8 flex justify-between items-start pt-12">
          <div>
              <h1 className="text-3xl font-black text-white leading-tight">{title}</h1>
              <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mt-1">{subtitle}</p>
          </div>
          {actionLabel && onAction && (
            <button 
                onClick={onAction}
                className="bg-[#297a76] hover:bg-[#236864] text-white px-5 py-3 rounded-2xl text-[13px] font-bold flex items-center gap-2 transition-all shadow-xl shadow-[#297a76]/20 active:scale-95"
            >
                <span className="material-symbols-outlined text-lg">add</span>
                {actionLabel}
            </button>
          )}
      </div>
  );

  const Tabs = () => (
      <div className="px-6 mb-8 flex gap-8 border-b border-white/5">
          <button 
              onClick={() => setJobsView('operations')}
              className={`pb-4 text-[13px] font-black uppercase tracking-wider transition-all relative ${jobsView === 'operations' ? 'text-[#297a76]' : 'text-zinc-500'}`}
          >
              Operational
              {jobsView === 'operations' && <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#297a76] rounded-full"></div>}
          </button>
          <button 
              onClick={() => setJobsView('listings')}
              className={`pb-4 text-[13px] font-black uppercase tracking-wider transition-all relative ${jobsView === 'listings' ? 'text-[#297a76]' : 'text-zinc-500'}`}
          >
              Public View
              {jobsView === 'listings' && <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#297a76] rounded-full"></div>}
          </button>
      </div>
  );

  // --- RENDERERS ---

  const renderDashboard = () => {
    return (
        <div className="pt-10 px-6 animate-view-open pb-32">
            {/* Header */}
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-3xl font-black text-white leading-tight">Overview</h1>
                    <p className="text-zinc-500 text-sm font-medium mt-1">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</p>
                </div>
                <div className="flex gap-4 items-center">
                    <button className="size-12 rounded-2xl bg-[#1C1C1E] border border-white/5 flex items-center justify-center text-zinc-400 hover:text-white transition-colors relative">
                        <Bell size={24} />
                        {/* Red Dot if active (mocked for UI consistency with image) */}
                        <div className="absolute top-3 right-3 size-2 bg-red-500 rounded-full border-2 border-[#1C1C1E]"></div>
                    </button>
                    <div className="size-12 rounded-2xl bg-[#1C1C1E] border border-white/5 p-0.5 overflow-hidden">
                        <img src={userAvatar || "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&q=80&w=100"} className="w-full h-full rounded-xl object-cover" />
                    </div>
                </div>
            </div>

            {/* Stats Grid 2x2 */}
            <div className="grid grid-cols-2 gap-4 mb-8">
                {/* Total Drivers */}
                <div className="bg-[#1C1C1E] p-5 rounded-[2rem] border border-white/5 flex flex-col justify-between h-40 relative group overflow-hidden">
                    <div className="flex justify-between items-start">
                        <div className="size-10 rounded-xl bg-zinc-900 flex items-center justify-center text-zinc-500 border border-white/5">
                            <span className="material-symbols-outlined text-lg">groups</span>
                        </div>
                        <span className={`text-[10px] font-bold ${stats.driversChange.startsWith('+') ? 'text-accent-green' : 'text-zinc-500'}`}>{stats.driversChange}</span>
                    </div>
                    <div>
                        <h2 className="text-4xl font-black text-white">{stats.totalDrivers}</h2>
                        <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mt-1">Total Drivers</p>
                    </div>
                </div>

                {/* Active Now */}
                <div className="bg-[#1C1C1E] p-5 rounded-[2rem] border border-white/5 flex flex-col justify-between h-40 relative group overflow-hidden">
                    <div className="flex justify-between items-start">
                        <div className="size-10 rounded-xl bg-zinc-900 flex items-center justify-center text-zinc-500 border border-white/5">
                            <span className="material-symbols-outlined text-lg">sensors</span>
                        </div>
                        <div className={`size-2 rounded-full ${stats.activeDrivers > 0 ? 'bg-accent-green shadow-[0_0_10px_rgba(74,222,128,0.5)]' : 'bg-zinc-700'}`}></div>
                    </div>
                    <div>
                        <h2 className="text-4xl font-black text-white">{stats.activeDrivers}</h2>
                        <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mt-1">Active Now</p>
                    </div>
                </div>

                {/* Pending Req */}
                <div className="bg-[#1C1C1E] p-5 rounded-[2rem] border border-white/5 flex flex-col justify-between h-40 relative group overflow-hidden">
                    <div className="flex justify-between items-start">
                        <div className="size-10 rounded-xl bg-zinc-900 flex items-center justify-center text-orange-500 border border-white/5 bg-orange-500/10">
                            <span className="material-symbols-outlined text-lg">pending_actions</span>
                        </div>
                    </div>
                    <div>
                        <h2 className="text-4xl font-black text-white">{stats.pendingRequests}</h2>
                        <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mt-1">Pending Req</p>
                    </div>
                </div>

                {/* Active Jobs */}
                <div className="bg-[#1C1C1E] p-5 rounded-[2rem] border border-white/5 flex flex-col justify-between h-40 relative group overflow-hidden">
                    <div className="flex justify-between items-start">
                        <div className="size-10 rounded-xl bg-zinc-900 flex items-center justify-center text-primary border border-white/5 bg-primary/10">
                            <span className="material-symbols-outlined text-lg">local_shipping</span>
                        </div>
                        <span className={`text-[10px] font-bold ${stats.jobsChange.startsWith('+') ? 'text-accent-green' : 'text-zinc-500'}`}>{stats.jobsChange}</span>
                    </div>
                    <div>
                        <h2 className="text-4xl font-black text-white">{stats.activeJobs}</h2>
                        <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mt-1">Active Jobs</p>
                    </div>
                </div>
            </div>

            {/* Recent Activity */}
            <div className="flex justify-between items-end mb-6 px-1">
                <h3 className="text-sm font-black text-zinc-400 uppercase tracking-widest">Recent Activity</h3>
                <button className="text-[10px] font-bold text-[#297a76] hover:text-white transition-colors">View All</button>
            </div>

            <div className="bg-[#1C1C1E] rounded-[2.5rem] border border-white/5 p-6">
                <div className="space-y-8 relative">
                    {/* Vertical Line */}
                    <div className="absolute top-2 bottom-2 left-[7px] w-0.5 bg-zinc-800"></div>

                    {recentActivity.length === 0 ? (
                        <div className="pl-8 py-2 text-zinc-500 text-xs font-bold">No recent activity.</div>
                    ) : (
                        recentActivity.map((job) => {
                            let title = '';
                            let desc = '';
                            let dotColor = 'bg-zinc-500';

                            switch(job.status) {
                                case 'PENDING':
                                    title = 'New service request';
                                    desc = `Request received from ${job.user_name || 'Guest'}`;
                                    dotColor = 'bg-orange-500';
                                    break;
                                case 'IN_PROGRESS':
                                    title = `Trip in Progress`;
                                    desc = `Route: ${job.meetingPoint} → ${job.title}`;
                                    dotColor = 'bg-accent-green';
                                    break;
                                case 'CONFIRMED':
                                    title = 'Booking Confirmed';
                                    desc = `Scheduled for ${job.date} at ${job.time}`;
                                    dotColor = 'bg-blue-500';
                                    break;
                                case 'COMPLETED':
                                    title = 'Trip Completed';
                                    desc = `Job #${job.id.substring(0,4)} completed`;
                                    dotColor = 'bg-zinc-400';
                                    break;
                                case 'CANCELLED':
                                    title = 'Order Cancelled';
                                    desc = `Booking #${job.id.substring(0,4)} was cancelled`;
                                    dotColor = 'bg-red-500';
                                    break;
                                default:
                                    title = `Status Update: ${job.status}`;
                                    desc = `Job #${job.id.substring(0,4)} updated`;
                            }

                            return (
                                <div key={job.id} className="relative pl-8">
                                    <div className="absolute left-0 top-1.5 size-4 rounded-full bg-[#1C1C1E] border-4 border-zinc-800 flex items-center justify-center">
                                        <div className={`size-1.5 rounded-full ${dotColor}`}></div>
                                    </div>
                                    <div className="flex justify-between items-start">
                                        <div>
                                            <h4 className="text-sm font-bold text-white">{title}</h4>
                                            <p className="text-xs text-zinc-500 mt-1">{desc}</p>
                                        </div>
                                        <span className="text-[9px] font-bold text-zinc-600 text-right min-w-[40px] leading-tight">
                                            {getTimeAgo(job.created_at || new Date().toISOString())}
                                        </span>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            </div>
        </div>
    );
  };

  const renderPublicListings = () => {
      const activeListings = fleetListings.filter(l => l.status === 'published');
      const draftListings = fleetListings.filter(l => l.status === 'draft');
      
      let displayListings = fleetListings;
      if (jobsFilter === 'active') displayListings = activeListings;
      if (jobsFilter === 'draft') displayListings = draftListings;

      return (
        <div className="pb-40">
          <Header 
              title="Public Listings" 
              subtitle="MARKETING VIEW" 
          />
          <Tabs />

          {/* Filter Chips */}
          <div className="px-6 mb-8 flex gap-3 overflow-x-auto no-scrollbar">
            <button 
              onClick={() => setJobsFilter('all')}
              className={`px-5 py-2 rounded-full text-[12px] font-bold transition-all border ${jobsFilter === 'all' ? 'bg-[#297a76] border-[#297a76] text-white' : 'bg-zinc-900 border-white/10 text-zinc-400'}`}
            >
              All Vehicles
            </button>
            <button 
              onClick={() => setJobsFilter('active')}
              className={`px-5 py-2 rounded-full text-[12px] font-bold transition-all border flex items-center gap-2 ${jobsFilter === 'active' ? 'bg-zinc-900 border-white/10 text-white' : 'bg-zinc-900 border-white/10 text-zinc-400'}`}
            >
              <div className="size-2 rounded-full bg-accent-green"></div>
              Active ({activeListings.length})
            </button>
            <button 
              onClick={() => setJobsFilter('draft')}
              className={`px-5 py-2 rounded-full text-[12px] font-bold transition-all border ${jobsFilter === 'draft' ? 'bg-zinc-900 border-white/10 text-white' : 'bg-zinc-900 border-white/10 text-zinc-400'}`}
            >
              Drafts ({draftListings.length})
            </button>
          </div>

          {/* Cards List */}
          <div className="px-6 space-y-8">
            {displayListings.length === 0 ? (
                <div className="py-20 text-center opacity-30 border-2 border-dashed border-white/5 rounded-[2.5rem]">
                    <p className="font-bold">No listings to show</p>
                </div>
            ) : (
                displayListings.map(listing => {
                    const isDraft = listing.status === 'draft';
                    return (
                        <div 
                            key={listing.id} 
                            onClick={() => { setSelectedListing(listing); setIsEditingListing(false); }} // OPEN DETAIL VIEW
                            className="bg-[#1C1C1E] rounded-[2.5rem] p-3 border border-white/5 shadow-2xl transition-transform active:scale-[0.99] cursor-pointer hover:border-white/10"
                        >
                            {/* Visual Area */}
                            <div className="relative aspect-[16/10] rounded-[2rem] overflow-hidden mb-5 bg-zinc-800">
                                <img src={listing.photos?.[0]} className="w-full h-full object-cover" alt={listing.title} />
                                
                                {/* Status Badge Top-Left */}
                                <div className="absolute top-4 left-4 px-4 py-1.5 bg-black/40 backdrop-blur-md rounded-xl border border-white/10">
                                    <p className={`text-[10px] font-black uppercase tracking-widest ${isDraft ? 'text-zinc-400' : 'text-accent-green'}`}>
                                        {isDraft ? 'DRAFT' : 'ACTIVE'}
                                    </p>
                                </div>

                                {/* Price Tag Overlay Bottom-Right */}
                                <div className="absolute bottom-4 right-4 bg-black/80 backdrop-blur-md px-5 py-2.5 rounded-2xl border border-white/10 shadow-2xl">
                                    <p className="text-lg font-black text-white">₾{listing.pricing?.base_price} <span className="text-[10px] text-zinc-500 font-bold ml-0.5">/ride</span></p>
                                </div>
                            </div>

                            {/* Content Area */}
                            <div className="px-3 pb-4">
                                <div className="flex justify-between items-start mb-6">
                                    <div>
                                        <h3 className="text-2xl font-black text-white leading-tight">{listing.vehicle_make} {listing.vehicle_model}</h3>
                                        <p className="text-zinc-500 text-sm font-medium mt-1">{listing.title || 'Premium Chauffeur'}</p>
                                    </div>
                                    <button 
                                      onClick={(e) => { e.stopPropagation(); setSelectedListing(listing); setIsEditingListing(true); }}
                                      className="p-2 text-zinc-600 hover:text-white transition-colors"
                                    >
                                        <span className="material-symbols-outlined">edit</span>
                                    </button>
                                </div>

                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-5">
                                        <div className="flex items-center gap-2 text-zinc-400">
                                            <span className="material-symbols-outlined text-lg">group</span>
                                            <span className="text-xs font-bold">{listing.capacity_pax} Seats</span>
                                        </div>
                                        <div className="flex items-center gap-2 text-zinc-400">
                                            <span className="material-symbols-outlined text-lg">luggage</span>
                                            <span className="text-xs font-bold">{listing.capacity_luggage} Bags</span>
                                        </div>
                                    </div>
                                    
                                    <div className="flex items-center gap-1.5">
                                        <span className="material-symbols-outlined text-accent-gold fill-1 text-sm">star</span>
                                        <span className="text-sm font-black text-white">{listing.driver_rating?.toFixed(1) || '4.9'}</span>
                                        <span className="text-[10px] text-zinc-500 font-bold ml-1">({listing.total_trips || 0})</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })
            )}
          </div>

          {/* Floating Create Listing Button - Smaller Size */}
          <div className="fixed bottom-28 right-6 z-50">
            <button 
                onClick={() => setIsCreatingListing(true)}
                className="flex items-center gap-2 bg-[#297a76] text-white pl-4 pr-5 py-4 rounded-[2rem] shadow-2xl shadow-[#297a76]/40 active:scale-95 transition-all transform-gpu"
            >
                <span className="material-symbols-outlined font-black text-xl">add_circle</span>
                <span className="text-[10px] font-black tracking-widest uppercase">Create Listing</span>
            </button>
          </div>
        </div>
      );
  };

  const renderOperations = () => (
      <div className="pb-32">
          {/* Header & Tabs - MATCHING PUBLIC VIEW DESIGN */}
          <Header 
              title="Operations" 
              subtitle="OPERATIONAL VIEW" 
          />
          <Tabs />

          <div className="px-6 space-y-8">
              {companyJobs.length === 0 ? (
                  <div className="py-20 text-center opacity-30 border-2 border-dashed border-white/5 rounded-[2.5rem]">
                      <p className="font-bold">No active jobs</p>
                  </div>
              ) : (
                  companyJobs.map(job => (
                      <div key={job.id} onClick={(e) => !job.guideId && setAssignJobId(job.id)} className="bg-[#1C1C1E] rounded-[2.5rem] p-6 border border-white/5 relative overflow-hidden group hover:border-white/10 transition-all cursor-pointer">
                          <div className="flex justify-between items-start mb-6">
                              <div>
                                  <p className="text-[10px] font-black text-[#297a76] uppercase tracking-widest mb-1.5">
                                      {new Date(job.date).toLocaleDateString('en-GB', {month:'short', day:'numeric'}).toUpperCase()} • {job.time}
                                  </p>
                                  <h3 className="text-2xl font-black text-white leading-tight">{job.meetingPoint}</h3>
                                  <p className="text-zinc-500 text-sm font-medium mt-1">To: {job.title}</p>
                              </div>
                              <div className={`px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest border ${job.status === 'IN_PROGRESS' ? 'bg-[#297a76]/10 border-[#297a76]/20 text-[#297a76]' : 'bg-zinc-800/50 border-white/5 text-zinc-500'}`}>
                                  {job.status}
                              </div>
                          </div>
                          
                          <div className="flex justify-between items-center pt-6 border-t border-white/5">
                              <div className="flex items-center gap-4">
                                  <div className="flex items-center gap-2 text-zinc-400">
                                      <span className="material-symbols-outlined text-lg">group</span>
                                      <span className="text-xs font-bold">{job.guests} Passengers</span>
                                  </div>
                                  <div className="flex items-center gap-2 text-zinc-400">
                                      <span className="material-symbols-outlined text-lg">person</span>
                                      <span className={`text-xs font-bold ${job.guideId ? 'text-accent-green' : 'text-orange-500 italic'}`}>
                                          {job.guideId ? 'Driver Assigned' : 'Unassigned'}
                                      </span>
                                  </div>
                              </div>
                              <div className="text-right">
                                  <p className="text-sm font-black text-white">₾{job.amount || 'TBD'}</p>
                              </div>
                          </div>
                      </div>
                  ))
              )}
          </div>

          {/* Floating New Order Button - Smaller Size */}
          <div className="fixed bottom-28 right-6 z-50">
            <button 
                onClick={() => setIsManualJobOpen(true)}
                className="flex items-center gap-2 bg-[#297a76] text-white pl-4 pr-5 py-4 rounded-[2rem] shadow-2xl shadow-[#297a76]/40 active:scale-95 transition-all transform-gpu"
            >
                <span className="material-symbols-outlined font-black text-xl">add_circle</span>
                <span className="text-[10px] font-black tracking-widest uppercase">New Order</span>
            </button>
          </div>
      </div>
  );

  const renderListingDetail = () => {
      if (!selectedListing) return null;
      
      const images = selectedListing.photos || [];
      const cover = images[0] || 'https://via.placeholder.com/800';
      const allImages = images.length > 0 ? images : [cover];

      // Feature Icons configuration
      const features = [
          { icon: 'group', label: `${selectedListing.capacity_pax} Passengers`, desc: 'Spacious seating for large groups and comfortable travel.' },
          { icon: 'luggage', label: `${selectedListing.capacity_luggage} Luggage`, desc: 'Ample trunk space for your bags and equipment.' },
          { icon: 'ac_unit', label: 'Climate Control', desc: 'Advanced multi-zone air conditioning for all rows.' },
          { icon: 'wifi', label: 'Complimentary Internet', desc: 'High-speed 5G WiFi to keep you connected on the go.' }
      ];

      return (
          <div className="fixed inset-0 z-[5000] bg-[#0C0C0E] overflow-y-auto animate-view-open font-sans text-white">
              {/* Header Controls (Fixed) */}
              <div className="fixed top-0 left-0 right-0 p-6 flex justify-between items-center z-[5010] pointer-events-none">
                  <button 
                    onClick={() => setSelectedListing(null)}
                    className="size-10 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center text-white active:scale-90 transition-all border border-white/10 hover:bg-black/60 pointer-events-auto"
                  >
                      <span className="material-symbols-outlined text-lg">arrow_back</span>
                  </button>
                  <div className="flex gap-3 pointer-events-auto">
                      <button className="size-10 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center text-white active:scale-90 transition-all border border-white/10">
                          <span className="material-symbols-outlined text-lg">share</span>
                      </button>
                      <button className="size-10 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center text-white active:scale-90 transition-all border border-white/10">
                          <span className="material-symbols-outlined text-lg">favorite</span>
                      </button>
                  </div>
              </div>

              {/* Scrollable Content Wrapper */}
              <div className="relative w-full pb-32">
                  {/* 1. Hero Image Section */}
                  <div className="relative h-[45vh] w-full">
                      <div className="flex h-full w-full overflow-x-auto snap-x snap-mandatory no-scrollbar">
                          {allImages.map((img, idx) => (
                              <div key={idx} className="h-full w-full flex-none snap-center relative">
                                  <img src={img} className="w-full h-full object-cover" alt={`${selectedListing.vehicle_model} - ${idx}`} />
                                  <div className="absolute inset-0 bg-gradient-to-t from-[#0C0C0E] via-transparent to-transparent opacity-90"></div>
                              </div>
                          ))}
                      </div>
                      {/* Pagination Dots */}
                      <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-20 flex gap-2">
                          {allImages.map((_, i) => (
                              <div key={i} className={`h-1.5 rounded-full transition-all duration-300 ${i === 0 ? 'w-6 bg-white' : 'w-1.5 bg-white/30'}`} />
                          ))}
                      </div>
                  </div>

                  {/* 2. Content */}
                  <div className="px-6 pt-6 -mt-6 relative z-10 bg-[#0C0C0E] rounded-t-[2rem]">
                      {/* Badge */}
                      <p className="text-[#297a76] text-[10px] font-black uppercase tracking-[0.2em] mb-2">
                          {selectedListing.vehicle_type === 'Minivan' ? 'VIP VAN' : selectedListing.vehicle_type.toUpperCase()}
                      </p>
                      
                      {/* Title & Rating */}
                      <h1 className="text-3xl font-black text-white leading-tight mb-2">
                          {selectedListing.vehicle_make} {selectedListing.vehicle_model}
                      </h1>
                      <div className="flex items-center gap-2 mb-8">
                          <span className="material-symbols-outlined text-accent-gold text-sm fill-1">star</span>
                          <span className="text-sm font-bold text-white">{selectedListing.driver_rating?.toFixed(1) || '4.9'}</span>
                          <span className="text-zinc-500 text-xs font-medium">({selectedListing.total_trips || 0} reviews)</span>
                      </div>

                      <div className="h-px bg-white/10 w-full mb-8" />

                      {/* Features List */}
                      <div className="space-y-8">
                          {features.map((feature, idx) => (
                              <div key={idx} className="flex gap-5">
                                  <div className="text-[#297a76] mt-1 shrink-0">
                                      <span className="material-symbols-outlined text-3xl">{feature.icon}</span>
                                  </div>
                                  <div>
                                      <h4 className="text-base font-bold text-white mb-1">{feature.label}</h4>
                                      <p className="text-sm text-zinc-400 leading-relaxed font-medium">
                                          {feature.desc}
                                      </p>
                                  </div>
                              </div>
                          ))}
                      </div>

                      <div className="h-px bg-white/10 w-full my-8" />

                      {/* Service Provider (Company) */}
                      <div>
                          <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-6">Service Provider</p>
                          <div className="flex items-center justify-between">
                              <div className="flex items-center gap-4">
                                  <div className="size-14 rounded-full bg-[#f3f4f6] flex items-center justify-center overflow-hidden border-2 border-white/10">
                                      {userAvatar ? (
                                          <img src={userAvatar} className="w-full h-full object-cover" />
                                      ) : (
                                          <span className="material-symbols-outlined text-2xl text-zinc-800">business</span>
                                      )}
                                  </div>
                                  <div>
                                      <h4 className="text-lg font-bold text-white">{profileName}</h4>
                                      <div className="flex items-center gap-1.5 mt-0.5">
                                          <span className="material-symbols-outlined text-[12px] text-accent-gold fill-1">star</span>
                                          <span className="text-xs font-bold text-white">4.8</span>
                                          <span className="text-[10px] text-zinc-500 font-medium ml-1">Verified Fleet</span>
                                      </div>
                                  </div>
                              </div>
                              <button className="size-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white hover:bg-white/10 transition-colors">
                                  <span className="material-symbols-outlined text-xl">chat_bubble</span>
                              </button>
                          </div>
                      </div>

                      <div className="mt-8">
                          <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-4">Vehicle Details</p>
                          <p className="text-zinc-400 text-sm leading-relaxed font-medium whitespace-pre-wrap">
                              {selectedListing.description || "Experience the ultimate in group travel with our premium vehicle. Perfect for families or business groups, featuring comfortable seating and a quiet cabin for a smooth transfer."}
                          </p>
                      </div>
                  </div>
              </div>

              {/* 3. Footer (Fixed) */}
              <div className="fixed bottom-0 left-0 right-0 px-6 py-5 bg-[#0C0C0E] border-t border-white/10 z-50 flex items-center justify-between">
                  <div>
                      <p className="text-[9px] font-black uppercase text-zinc-500 mb-0.5 tracking-wider">Total Price</p>
                      <div className="flex items-baseline gap-1">
                          <span className="text-3xl font-black text-white">₾{selectedListing.pricing?.base_price}</span>
                          <span className="text-xs font-medium text-zinc-500">/trip</span>
                      </div>
                  </div>
                  <button 
                      onClick={() => setIsEditingListing(true)}
                      className="bg-[#297a76] hover:bg-[#236864] text-white px-8 py-4 rounded-2xl font-bold text-sm uppercase tracking-widest active:scale-95 transition-all shadow-lg shadow-[#297a76]/20"
                  >
                      Edit Listing
                  </button>
              </div>
          </div>
      );
  };

  // Logic to open CreateListing in edit mode or create mode, or View Detail
  if (isCreatingListing && currentUserId) {
      return (
          <CreateDriverListing 
              onBack={() => { setIsCreatingListing(false); setSelectedListing(null); }}
              onPublish={() => { setIsCreatingListing(false); setSelectedListing(null); onRefresh?.(); }}
              userId={currentUserId}
              creationType="company" 
          />
      );
  }

  if (selectedListing && currentUserId) {
      if (isEditingListing) {
          return (
            <CreateDriverListing 
                onBack={() => { setIsEditingListing(false); }} // Back to Detail View
                onPublish={() => { setIsEditingListing(false); setSelectedListing(null); onRefresh?.(); }}
                userId={currentUserId}
                creationType="company" 
                existingListing={selectedListing}
            />
          );
      }
      return renderListingDetail();
  }

  if (chatTargetId) {
      return (
          <ChatView 
            key={chatTargetId}
            id={chatTargetId} tours={[]} onBack={() => setChatTargetId(null)} 
            viewerRole={UserRole.BUSINESS_PARTNER} onMessagesRead={() => onRefresh?.()}
          />
      );
  }

  return (
    <div className="bg-background-dark min-h-screen text-white font-sans flex flex-col selection:bg-primary/30">
        <main className="flex-1 overflow-y-auto no-scrollbar">
            {activeTab === 'dashboard' && renderDashboard()}

            {activeTab === 'jobs' && (
                <div className="animate-view-open">
                    {jobsView === 'operations' ? renderOperations() : renderPublicListings()}
                </div>
            )}
            
            {activeTab === 'network' && currentUserId && (
                <DriverNetworkView companyId={currentUserId} onChatClick={handleMessageDriver} onInvite={() => setIsInviteOpen(true)} />
            )}

            {activeTab === 'messages' && currentUserId && (
                <div className="h-full pt-8 px-4 overflow-hidden relative">
                    <MessagesListView currentUserId={currentUserId} onChatClick={(id) => setChatTargetId(id)} variant="embedded" />
                </div>
            )}

            {activeTab === 'account' && (
                <div className="pt-16 px-6 animate-view-open">
                    <h2 className="text-3xl font-black mb-8">Account</h2>
                    <div className="bg-[#1C1C1E] p-8 rounded-[2.5rem] text-center border border-white/5 mb-8">
                        <div className="size-24 rounded-full border-4 border-zinc-800 mx-auto mb-4 overflow-hidden shadow-2xl">
                             <img src={userAvatar || "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&q=80&w=100"} className="w-full h-full object-cover" />
                        </div>
                        <h3 className="text-2xl font-black">{profileName}</h3>
                        <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mt-1">Fleet Management</p>
                    </div>
                    <button onClick={onLogout} className="w-full py-5 rounded-[2rem] border border-red-500/20 text-red-500 font-black uppercase tracking-widest hover:bg-red-500/5 transition-all">Sign Out</button>
                </div>
            )}
        </main>

        {/* BOTTOM NAV */}
        <nav className="fixed bottom-0 left-0 right-0 z-[500] bg-background-dark pb-8 pt-4 px-4 border-t border-white/5 shadow-2xl">
            <div className="max-w-md mx-auto flex justify-between items-center">
                {[
                    { id: 'dashboard', icon: 'grid_view', label: 'Dashboard' },
                    { id: 'jobs', icon: 'local_taxi', label: 'Jobs' },
                    { id: 'network', icon: 'groups', label: 'Network' },
                    { id: 'messages', icon: 'chat_bubble', label: 'Inbox', badge: unreadCount },
                    { id: 'account', icon: 'account_circle', label: 'Account' }
                ].map(item => {
                    const isActive = activeTab === item.id;
                    return (
                        <button key={item.id} onClick={() => setActiveTab(item.id as Tab)} className={`flex flex-col items-center gap-1 flex-1 transition-all ${isActive ? 'text-[#297a76]' : 'text-zinc-600'}`}>
                            <div className="relative">
                                <span className={`material-symbols-outlined text-[26px] ${isActive ? 'fill-1 scale-110' : ''}`}>{item.icon}</span>
                                {item.badge! > 0 && <div className="absolute -top-1 -right-1 size-4 bg-red-500 rounded-full border-2 border-background-dark flex items-center justify-center text-[8px] font-black text-white">{item.badge}</div>}
                            </div>
                            <span className="text-[9px] font-black uppercase tracking-widest">{item.label}</span>
                        </button>
                    )
                })}
            </div>
        </nav>

        <AddDriverModal isOpen={isInviteOpen} onClose={() => setIsInviteOpen(false)} onSave={handleInviteDriver} existingConnections={[...connections, ...invites]} />
        <DriverDetailModal isOpen={!!selectedDriverConnection} onClose={() => setSelectedDriverConnection(null)} connection={selectedDriverConnection} vehicle={selectedDriverVehicle} isLoading={loadingVehicle} onRemove={() => {}} onMessage={() => selectedDriverConnection && handleMessageDriver(selectedDriverConnection.driver_id)} />
        <AssignDriverModal isOpen={!!assignJobId} onClose={() => setAssignJobId(null)} drivers={connections} onAssign={handleAssignDriver} jobTitle="Assign Trip" />
        <ReservationModal isOpen={isManualJobOpen} onClose={() => setIsManualJobOpen(false)} onSubmit={handleCreateManualJob} businessName="Manual Dispatch" type="Transport" />
        <ConfirmModal isOpen={!!jobToDelete} onClose={() => setJobToDelete(null)} onConfirm={executeDeleteJob} title="Delete Order" message="Permanently remove this order?" confirmText="Delete" cancelText="Keep" isDestructive={true} />
    </div>
  );
};

export default TransportCompanyDashboard;


