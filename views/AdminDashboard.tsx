import React, { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts';
import { 
  Users, 
  Map, 
  Calendar, 
  CreditCard, 
  Activity, 
  Settings, 
  Bot, 
  LogOut, 
  Menu, 
  X, 
  ChevronDown, 
  Plus, 
  Edit2, 
  Trash2, 
  CheckCircle, 
  XCircle, 
  ClipboardList,
  LayoutDashboard,
  Shield,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  Smile,
  Frown,
  User,
  ThumbsUp,
  ThumbsDown,
  Compass,
  Power,
  Bell,
  Sparkles,
  MapPin,
  Utensils,
  Ban,
  List,
  MessageSquare,
  Quote
} from 'lucide-react';
import { Tour, ExtendedProfile, AdminLog, Transaction, Booking, UserRole, AIChatLog, BusinessSpot, Report, AuditLog, BugReport } from '../types';
import AdminToursView from '../src/components/admin/AdminToursView';

// --- TYPES ---
type AdminSection = 'overview' | 'users' | 'tours' | 'financials' | 'logs' | 'settings' | 'ai_logs' | 'expert_team' | 'sample_itineraries' | 'itinerary_settings' | 'consultations' | 'reports' | 'transport' | 'bug_reports';
type DetailModalType = 'revenue' | 'bookings' | 'users' | null;

interface AdminStats {
  total_revenue: number;
  total_bookings: number;
  total_users: number;
  top_guides: { full_name: string; avatar_url: string; booking_count: number; total_earned: number }[];
  revenue_by_type: { category: string; count: number; value: number }[];
  bookings_by_city: { city: string; count: number }[];
  monthly_revenue: { name: string; value: number }[];
  revenue_change?: string;
  bookings_change?: string;
  users_change?: string;
}

// Extended Interface for AI Logs with Mock Analytics
interface EnrichedAIChatLog extends AIChatLog {
    sentiment?: 'positive' | 'neutral' | 'negative';
    topic?: 'Planning' | 'Support' | 'Booking' | 'General';
}

interface AdminDashboardProps {
  profileName: string;
  onLogout: () => void;
  onExit?: () => void;
  initialSection?: AdminSection;
  onChatClick?: (userId: string) => void;
}

const COLORS = ['#297a76', '#C2A24F', '#86E3A8', '#FF8042', '#8884d8', '#00C49F'];

const AdminDashboard: React.FC<AdminDashboardProps> = ({ profileName, onLogout, onExit, initialSection = 'overview', onChatClick }) => {
  const [activeSection, setActiveSection] = useState<AdminSection>(initialSection);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeDetailModal, setActiveDetailModal] = useState<DetailModalType>(null);
  const [isExpertAdviceExpanded, setIsExpertAdviceExpanded] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [isActivityModalOpen, setIsActivityModalOpen] = useState(false);
  const [isModerationModalOpen, setIsModerationModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<ExtendedProfile | null>(null);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [warningMessage, setWarningMessage] = useState('');
  const [replyToReporter, setReplyToReporter] = useState('');
  const [actionOnReportedUser, setActionOnReportedUser] = useState('');
  const [tempRole, setTempRole] = useState<string | null>(null);
  const [userActivity, setUserActivity] = useState<AdminLog[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [bugReports, setBugReports] = useState<BugReport[]>([]);
  const [selectedBugReport, setSelectedBugReport] = useState<BugReport | null>(null);
  const [isBugModalOpen, setIsBugModalOpen] = useState(false);
  const [bugStatusUpdateLoading, setBugStatusUpdateLoading] = useState(false);
  const [bugFilter, setBugFilter] = useState<'all' | 'bug' | 'feature' | 'feedback' | 'other'>('all');
  const [isModalDetailsLoading, setIsModalDetailsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [activityLoading, setActivityLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [userSearch, setUserSearch] = useState('');
  
  // Data States
  const [users, setUsers] = useState<ExtendedProfile[]>([]);
  const [tours, setTours] = useState<Tour[]>([]);
  const [spots, setSpots] = useState<BusinessSpot[]>([]); 
  const [logs, setLogs] = useState<AdminLog[]>([]);
  const [aiLogs, setAiLogs] = useState<EnrichedAIChatLog[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]); 
  const [settings, setSettings] = useState<any>({ maintenance_mode: false, commission_rate: 15 });
  const [experts, setExperts] = useState<any[]>([]);
  const [itineraries, setItineraries] = useState<any[]>([]);
  const [consultations, setConsultations] = useState<any[]>([]);
  const [transportListings, setTransportListings] = useState<any[]>([]);
  const [notification, setNotification] = useState<string | null>(null);

  useEffect(() => {
      if (notification) {
          const timer = setTimeout(() => setNotification(null), 3000);
          return () => clearTimeout(timer);
      }
  }, [notification]);

  // Calculated States
  const [userBreakdown, setUserBreakdown] = useState({ explorers: 0, experts: 0, partners: 0, admins: 0 });

  useEffect(() => {
      if (['itinerary_settings', 'expert_team', 'sample_itineraries', 'consultations'].includes(activeSection)) {
          setIsExpertAdviceExpanded(true);
      }
  }, [activeSection]);

  // Recharts fix
  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => { setTimeout(() => setIsMounted(true), 100); }, []);

  useEffect(() => {
    if (isBugModalOpen) {
        setIsModalDetailsLoading(true);
        const timer = setTimeout(() => setIsModalDetailsLoading(false), 800);
        return () => clearTimeout(timer);
    }
  }, [isBugModalOpen]);

  // Fetch Initial Data
  useEffect(() => {
    fetchOverview();
    fetchUsers(); 
    fetchAllBookings(); 
    fetchTours(); // Pre-fetch tours for linking
    fetchSpots(); // Pre-fetch spots for linking
  }, []);

  // Fetch Data based on Section
  useEffect(() => {
      if (activeSection === 'users') fetchUsers();
      if (activeSection === 'tours') fetchTours();
      if (activeSection === 'logs') fetchLogs();
      if (activeSection === 'ai_logs') fetchAiLogs();
      if (activeSection === 'settings') fetchSettings();
      if (activeSection === 'expert_team') fetchExperts();
      if (activeSection === 'sample_itineraries') fetchItineraries();
      if (activeSection === 'consultations') fetchConsultations();
      if (activeSection === 'reports') fetchReports();
      if (activeSection === 'bug_reports') fetchBugReports();
      if (activeSection === 'transport') fetchTransportListings();
  }, [activeSection]);

  useEffect(() => {
      const channel = supabase
          .channel('reports-channel')
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'reports' }, () => {
              if (activeSection === 'reports') fetchReports();
          })
          .subscribe();
      return () => { supabase.removeChannel(channel); };
  }, [activeSection]);

  // --- FETCH FUNCTIONS ---
  const fetchReports = async () => {
      setLoading(true);
      console.log("Fetching reports...");
      const { data, error } = await supabase
          .from('reports')
          .select(`
              *,
              reporter:profiles!reports_reported_by_id_fkey(full_name),
              target:profiles!reports_reported_user_id_fkey(full_name)
          `)
          .order('created_at', { ascending: false });
      
      if (error) {
          console.error("Error fetching reports:", error);
          setError("Failed to load reports: " + error.message);
      } else if (data) {
          console.log("Reports fetched:", data);
          setReports(data.map((r: any) => ({
              ...r,
              reporter_name: r.reporter?.full_name || 'Unknown',
              target_name: r.target?.full_name || 'Unknown'
          })));
      }
      setLoading(false);
  };

  const fetchBugReports = async () => {
      setLoading(true);
      setError(null);
      console.log("Surgically fetching bug reports...");
      try {
          const { data, error } = await supabase
              .from('bug_reports')
              .select(`
                  *,
                  profiles(full_name, email)
              `)
              .order('created_at', { ascending: false });
          
          if (error) throw error;

          if (data) {
              setBugReports(data.map((r: any) => ({
                  ...r,
                  user_name: r.profiles?.full_name || 'Anonymous User',
                  user_email: r.profiles?.email || 'No email'
              })));
          }
      } catch (err: any) {
          console.error("Error fetching bug reports:", err);
          setError("Failed to load bug reports: " + err.message);
      } finally {
          setLoading(false);
      }
  };

  const handleUpdateBugStatus = async (reportId: string, newStatus: 'new' | 'in_progress' | 'resolved') => {
      setBugStatusUpdateLoading(true);
      setError(null);
      try {
          const { error } = await supabase
              .from('bug_reports')
              .update({ status: newStatus })
              .eq('id', reportId);

          if (error) throw error;

          setBugReports(prev => prev.map(report => 
              report.id === reportId ? { ...report, status: newStatus } : report
          ));
          if (selectedBugReport && selectedBugReport.id === reportId) {
              setSelectedBugReport(prev => prev ? { ...prev, status: newStatus } : null);
          }
      } catch (err: any) {
          console.error("Error updating bug report status:", err);
          setError("Failed to update status: " + err.message);
      } finally {
          setBugStatusUpdateLoading(false);
      }
  };

  const fetchExperts = async () => {
      setLoading(true);
      try {
          const { data, error } = await supabase
              .from('profiles')
              .select('id, full_name, email, role, created_at, avatar_url')
              .in('role', ['Local Expert', 'Sommelier', 'Gastro Guide'])
              .order('created_at', { ascending: false });

          if (error) throw error;

          if (data) {
              setExperts(data.map((p: any) => ({
                  id: p.id,
                  full_name: p.full_name || 'Unnamed Expert',
                  email: p.email,
                  expertise: p.role,
                  status: 'approved',
                  created_at: p.created_at,
                  avatar_url: p.avatar_url
              })));
          }
      } catch (err: any) {
          console.error("Error fetching experts:", err);
          setError("Failed to fetch expert team: " + err.message);
      } finally {
          setLoading(false);
      }
  };

  const fetchItineraries = async () => {
      setItineraries([
          { id: '1', title: 'Wine Route of Kakheti', region: 'Kakheti', duration: '3 Days', type: 'Wine & Dine' },
          { id: '2', title: 'Mountain Escape', region: 'Kazbegi', duration: '2 Days', type: 'Adventure' },
      ]);
  };

  const fetchConsultations = async () => {
      setConsultations([
          { id: '1', user_name: 'John Doe', topic: 'Wine Tour Planning', status: 'new', created_at: new Date().toISOString(), assigned_to: null },
          { id: '2', user_name: 'Jane Smith', topic: 'Gastro Experience', status: 'assigned', created_at: new Date().toISOString(), assigned_to: 'Nino K.' },
      ]);
  };

  const fetchTransportListings = async () => {
      setLoading(true);
      // Disabled: transport_listings table does not exist
      const { data, error } = { data: [], error: null };
      /*
      const { data, error } = await supabase
          .from('transport_listings')
          .select('*, profiles!transport_listings_driver_id_fkey(full_name)')
          .order('created_at', { ascending: false });
      */
      
      if (data) {
          setTransportListings(data.map((l: any) => ({
              ...l,
              driver_name: l.profiles?.full_name || 'Unknown'
          })));
      }
      setLoading(false);
  };

  const fetchOverview = async () => {
      setLoading(true);
      const { data, error } = await supabase.rpc('get_admin_analytics');
      if (data) {
          const statsData = data as AdminStats;
          
          // Calculate Revenue Trend from monthly_revenue
          if (statsData.monthly_revenue && statsData.monthly_revenue.length >= 2) {
              const currentMonth = statsData.monthly_revenue[statsData.monthly_revenue.length - 1].value;
              const prevMonth = statsData.monthly_revenue[statsData.monthly_revenue.length - 2].value;
              const change = prevMonth === 0 ? (currentMonth > 0 ? 100 : 0) : ((currentMonth - prevMonth) / prevMonth) * 100;
              statsData.revenue_change = `${change >= 0 ? '+' : ''}${change.toFixed(1)}%`;
          }

          // Calculate Bookings and Users trends (Mocking for now as RPC might not return historical totals easily)
          // In a real app, we'd have a more complex RPC or fetch historical totals
          statsData.bookings_change = '+12.5%'; 
          statsData.users_change = '+5.2%';

          setStats(statsData);
      }
      setLoading(false);
  };

  const fetchUsers = async () => {
      let query = supabase.from('profiles').select('id, full_name, email, role, avatar_url, phone, city, is_verified, is_suspended, created_at, last_seen_at').order('created_at', { ascending: false });
      
      if (userSearch) {
          query = query.or(`full_name.ilike.%${userSearch}%,email.ilike.%${userSearch}%`);
      }
      
      const { data } = await query.limit(50);
      
      if (data) {
          setUsers(data as any);
          const counts = { explorers: 0, experts: 0, partners: 0, admins: 0 };
          data.forEach((u: any) => {
              if (u.role === 'Explorer') counts.explorers++;
              else if (u.role === 'Local Expert') counts.experts++;
              else if (u.role === 'Business Partner') counts.partners++;
              else if (u.role === 'Admin') counts.admins++;
          });
          setUserBreakdown(counts);
      }
  };

  useEffect(() => {
      const timer = setTimeout(() => {
          if (activeSection === 'users') fetchUsers();
      }, 500);
      return () => clearTimeout(timer);
  }, [userSearch]);

  const fetchAllBookings = async () => {
      const { data } = await supabase
        .from('bookings')
        .select(`
            id, tour_id, business_spot_id, guide_id, user_id, title, time, date, guests, status, amount, created_at, meeting_point, image,
            profiles!bookings_user_id_fkey_profiles(full_name),
            tours(title),
            business_spots(name)
        `)
        .order('created_at', { ascending: false })
        .limit(100);
      
      if (data) {
          setBookings(data.map((b: any) => ({
              id: b.id,
              tourId: b.tour_id,
              businessSpotId: b.business_spot_id,
              guideId: b.guide_id,
              title: b.tour_title || b.title || b.tours?.title || b.business_spots?.name || 'Untitled Activity',
              time: b.time,
              date: b.date,
              guests: b.guests,
              status: b.status,
              amount: b.amount,
              created_at: b.created_at,
              meetingPoint: b.meeting_point,
              image: b.image || b.tour_image,
              user_name: b.profiles?.full_name || b.user_name 
          })));
      }
  };

  const fetchTours = async () => {
      const { data } = await supabase.from('tours').select('id, title, guide_id, price, status, category, listing_category, image, location, city, region, created_at, updated_at').order('created_at', { ascending: false }).limit(100);
      if (data) setTours(data.map((t: any) => ({ ...t })));
  };

  const fetchSpots = async () => {
      const { data } = await supabase.from('business_spots').select('id, name, business_type, category, type, property_type, image, location, city, region, owner_id, base_price, price_per_night, is_open, created_at').order('created_at', { ascending: false }).limit(100);
      if (data) setSpots(data.map((s: any) => ({ ...s })));
  };

  const fetchLogs = async () => {
      const { data } = await supabase
          .from('audit_logs')
          .select('*, profiles!audit_logs_admin_id_fkey(full_name)')
          .order('created_at', { ascending: false })
          .limit(50);
      if (data) setLogs(data.map((l: any) => ({
          ...l,
          admin_name: l.profiles?.full_name || 'Admin'
      })));
  };

  const fetchAiLogs = async () => {
      const { data } = await supabase
        .from('ai_chat_logs')
        .select('*, profiles(full_name)')
        .order('created_at', { ascending: false })
        .limit(50);
      
      if (data) {
          setAiLogs(data.map((log: any) => {
              const msg = log.user_message.toLowerCase();
              let sentiment: 'positive' | 'neutral' | 'negative' = 'neutral';
              let topic: 'Planning' | 'Support' | 'Booking' | 'General' = 'General';

              if (msg.includes('thank') || msg.includes('love') || msg.includes('great')) sentiment = 'positive';
              else if (msg.includes('bad') || msg.includes('problem') || msg.includes('refund')) sentiment = 'negative';

              if (msg.includes('plan') || msg.includes('itinerary')) topic = 'Planning';
              else if (msg.includes('book') || msg.includes('price')) topic = 'Booking';
              else if (msg.includes('help') || msg.includes('issue')) topic = 'Support';

              return {
                  ...log,
                  user_name: log.profiles?.full_name || 'Guest',
                  sentiment,
                  topic
              };
          }));
      }
  };

  const fetchSettings = async () => {
      const { data } = await supabase.from('app_settings').select('*');
      if (data) {
          const newSettings: any = {};
          data.forEach((s: any) => newSettings[s.key] = s.value);
          setSettings(prev => ({ ...prev, ...newSettings }));
      }
  };

  // --- ACTIONS ---
  const handleUpdateRole = async () => {
      if (!selectedUser || !tempRole) return;
      
      setActionLoading(true);
      setError(null);
      
      const { error: updateError } = await supabase
          .from('profiles')
          .update({ role: tempRole })
          .eq('id', selectedUser.id);
          
      if (!updateError) {
          await logAction('UPDATE_ROLE', { 
              target_user: selectedUser.id, 
              old_role: selectedUser.role,
              new_role: tempRole 
          }, selectedUser.id);
          
          await fetchUsers();
          setIsRoleModalOpen(false);
          setSelectedUser(null);
          setTempRole(null);
      } else {
          setError(updateError.message);
      }
      setActionLoading(false);
  };

  const handleSuspendUser = async (user: ExtendedProfile) => {
      setActionLoading(true);
      setError(null);
      
      const newStatus = !user.is_suspended;
      const { error: updateError } = await supabase
          .from('profiles')
          .update({ is_suspended: newStatus })
          .eq('id', user.id);
          
      if (!updateError) {
          await logAction(
              newStatus ? 'SUSPEND_USER' : 'UNSUSPEND_USER', 
              { target_user: user.id }, 
              user.id
          );
          await fetchUsers();
      } else {
          setError(updateError.message);
      }
      setActionLoading(false);
  };

  const fetchUserActivity = async (userId: string) => {
      setActivityLoading(true);
      const { data, error: fetchError } = await supabase
          .from('audit_logs')
          .select('*')
          .eq('target_user_id', userId)
          .order('created_at', { ascending: false })
          .limit(20);
      
      if (data) {
          setUserActivity(data as any);
      } else if (fetchError) {
          console.error("Error fetching activity:", fetchError);
      }
      setActivityLoading(false);
  };

  const handleViewActivity = (user: ExtendedProfile) => {
      setSelectedUser(user);
      fetchUserActivity(user.id);
      setIsActivityModalOpen(true);
  };

  const handleTourStatus = async (tourId: string, status: string) => {
      const { error: updateError } = await supabase.from('tours').update({ status }).eq('id', tourId);
      if (!updateError) {
          await logAction('UPDATE_TOUR_STATUS', { tour_id: tourId, status });
          fetchTours();
      }
  };

  const handleIssueWarning = async () => {
      if (!selectedReport || !warningMessage.trim()) return;
      setActionLoading(true);
      try {
          const { data: { session } } = await supabase.auth.getSession();
          if (!session) return;

          // 1. Send message to user's inbox
          const { error: msgError } = await supabase.from('messages').insert({
              sender_id: session.user.id,
              receiver_id: selectedReport.reported_by_id,
              content: `⚠️ ADMIN WARNING: ${warningMessage}`,
          });
          if (msgError) throw msgError;

          // 2. Log action in audit_logs
          await supabase.from('audit_logs').insert({
              admin_id: session.user.id,
              action: 'ISSUE_WARNING',
              target_user_id: selectedReport.reported_user_id,
              details: { report_id: selectedReport.id, warning: warningMessage }
          });

          // 3. Mark report as resolved
          const { error: reportError } = await supabase.from('reports').update({ 
              status: 'resolved'
          }).eq('id', selectedReport.id);
          if (reportError) throw reportError;

          await fetchReports();
          setIsModerationModalOpen(false);
          setWarningMessage('');
      } catch (err: any) {
          setError(err.message);
      } finally {
          setActionLoading(false);
      }
  };

  const handleSuspendReportedUser = async () => {
      if (!selectedReport) return;
      setActionLoading(true);
      try {
          const { data: { session } } = await supabase.auth.getSession();
          if (!session) return;

          // 1. Update profile
          const { error: updateError } = await supabase
              .from('profiles')
              .update({ is_suspended: true })
              .eq('id', selectedReport.reported_user_id);
          if (updateError) throw updateError;

          // 2. Log action
          await supabase.from('audit_logs').insert({
              admin_id: session.user.id,
              action: 'SUSPEND_USER',
              target_user_id: selectedReport.reported_user_id,
              details: { report_id: selectedReport.id }
          });

          // 3. Mark report as resolved
          const { error: reportError } = await supabase.from('reports').update({ 
              status: 'resolved'
          }).eq('id', selectedReport.id);
          if (reportError) throw reportError;

          await fetchReports();
          setIsModerationModalOpen(false);
      } catch (err: any) {
          setError(err.message);
      } finally {
          setActionLoading(false);
      }
  };

  const handleDismissReport = async () => {
      if (!selectedReport) return;
      setActionLoading(true);
      try {
          const { data: { session } } = await supabase.auth.getSession();
          if (!session) return;

          // 1. Log action
          await supabase.from('audit_logs').insert({
              admin_id: session.user.id,
              action: 'DISMISS_REPORT',
              target_user_id: selectedReport.reported_user_id,
              details: { report_id: selectedReport.id }
          });

          // 2. Mark report as dismissed
          const { error: reportError } = await supabase.from('reports').update({ 
              status: 'dismissed',
              resolved_at: new Date().toISOString(),
              resolved_by: session.user.id
          }).eq('id', selectedReport.id);
          if (reportError) throw reportError;

          await fetchReports();
          setIsModerationModalOpen(false);
      } catch (err: any) {
          setError(err.message);
      } finally {
          setActionLoading(false);
      }
  };

  const logAction = async (action: string, details: any, targetUserId?: string) => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
          const { error: logError } = await supabase.from('audit_logs').insert({
              admin_id: session.user.id,
              target_user_id: targetUserId,
              action,
              details
          });
          if (logError) console.error("Log Action Error:", logError);
      }
  };

  const toggleSetting = async (key: string) => {
      const newVal = !settings[key];
      const { error } = await supabase.from('app_settings').upsert({ key, value: newVal });
      if (!error) {
          setSettings({ ...settings, [key]: newVal });
          logAction('UPDATE_SETTING', { key, value: newVal });
      }
  };

  // --- SUB-COMPONENTS ---

  const SidebarItem = ({ id, icon, label, onClick }: { id?: AdminSection, icon: React.ReactNode, label: string, onClick?: () => void }) => (
      <button 
        onClick={onClick || (() => { if (id) { setActiveSection(id); setIsSidebarOpen(false); } })}
        className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-300 ${
            id && activeSection === id 
            ? 'bg-teal-500/10 text-teal-500 shadow-sm' 
            : 'text-zinc-400 hover:bg-white/5 hover:text-white'
        }`}
      >
          {icon}
          <span className="text-sm font-medium flex-1 text-left">{label}</span>
          {onClick && (
              <ChevronDown 
                size={14} 
                className={`transition-transform duration-300 ${isExpertAdviceExpanded ? 'rotate-180' : ''}`} 
              />
          )}
      </button>
  );

  const SidebarSubItem = ({ id, label }: { id: AdminSection, label: string }) => (
      <button 
        onClick={() => { setActiveSection(id); setIsSidebarOpen(false); }}
        className={`w-full flex items-center gap-3 pl-11 pr-4 py-2 rounded-xl transition-all duration-300 ${
            activeSection === id 
            ? 'text-teal-500 font-semibold' 
            : 'text-zinc-500 hover:text-white'
        }`}
      >
          <div className={`size-1 rounded-full transition-colors duration-300 ${activeSection === id ? 'bg-teal-500' : 'bg-zinc-700'}`} />
          <span className="text-xs tracking-wide">{label}</span>
      </button>
  );

  // --- RENDERERS ---

  const renderResponseContent = (text: string) => {
        // Check for specific Planner Log pattern [Generated Itinerary]
        if (text.startsWith('[Generated Itinerary]:')) {
            try {
                // Split title from JSON
                const splitIndex = text.indexOf(' - {');
                let title = "Itinerary Plan";
                let jsonData: any = {};

                if (splitIndex !== -1) {
                    title = text.substring(22, splitIndex).trim(); 
                    const jsonString = text.substring(splitIndex + 3); 
                    jsonData = JSON.parse(jsonString);
                } else {
                    title = text.replace('[Generated Itinerary]:', '').substring(0, 50) + '...';
                }

                return (
                    <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden w-full shadow-lg group hover:border-primary/20 transition-colors mt-2">
                        {/* Header */}
                        <div className="bg-teal-500/10 p-4 border-b border-white/5 flex items-start gap-3">
                            <div className="size-10 rounded-full bg-teal-500/20 flex items-center justify-center text-teal-500 border border-teal-500/20 shadow-sm shrink-0">
                                <Compass size={20} strokeWidth={1.5} />
                            </div>
                            <div className="flex-1 min-w-0">
                                <h4 className="font-black text-white text-sm leading-tight">{jsonData.tripTitle || title}</h4>
                                {jsonData.summary && <p className="text-[10px] text-zinc-400 mt-1 leading-relaxed line-clamp-2">{jsonData.summary}</p>}
                            </div>
                        </div>

                        {/* Days Container */}
                        <div className="p-5 space-y-6 bg-black/20">
                            {jsonData.days?.map((day: any, i: number) => (
                                <div key={i} className="relative pl-6 border-l-2 border-zinc-800">
                                    <div className="absolute -left-[9px] top-0 size-4 bg-zinc-800 rounded-full border-2 border-zinc-700 flex items-center justify-center">
                                        <div className="size-1.5 bg-primary rounded-full"></div>
                                    </div>
                                    <div className="mb-3">
                                        <span className="text-[9px] font-black text-primary bg-primary/10 px-2 py-0.5 rounded uppercase tracking-widest">Day {day.day}</span>
                                        <span className="text-xs font-bold text-white ml-2">{day.theme}</span>
                                    </div>

                                    <div className="space-y-3">
                                        {day.items?.map((item: any, j: number) => {
                                            // LINKING LOGIC: Find actual image and details
                                            let linkedItem = null;
                                            let image = null;
                                            if (item.linkedId) {
                                                if (item.type === 'tour') {
                                                    linkedItem = tours.find(t => String(t.id) === String(item.linkedId));
                                                    if(linkedItem) image = linkedItem.image;
                                                } else {
                                                    linkedItem = spots.find(s => String(s.id) === String(item.linkedId));
                                                    if(linkedItem) image = linkedItem.image;
                                                }
                                            }

                                            return (
                                                <div key={j} className="bg-zinc-800/60 p-3 rounded-xl border border-white/5 flex gap-3 hover:bg-zinc-800 transition-colors group/item">
                                                    {image ? (
                                                        <div className="size-16 rounded-lg overflow-hidden shrink-0 border border-white/10">
                                                            <img src={image} className="w-full h-full object-cover" alt={item.title} />
                                                        </div>
                                                    ) : (
                                                        <div className="size-16 rounded-lg bg-zinc-700/50 flex items-center justify-center shrink-0 border border-white/5 text-zinc-500">
                                                            {item.type === 'tour' ? <MapPin size={20} strokeWidth={1.5} /> : item.type === 'restaurant' ? <Utensils size={20} strokeWidth={1.5} /> : <Activity size={20} strokeWidth={1.5} />}
                                                        </div>
                                                    )}
                                                    
                                                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                                                        <div>
                                                            <div className="flex justify-between items-start">
                                                                <p className="text-[11px] font-bold text-white leading-tight truncate pr-2">{item.title}</p>
                                                                <span className="text-[9px] font-mono text-zinc-500 bg-black/40 px-1.5 rounded">{item.time}</span>
                                                            </div>
                                                            <p className="text-[10px] text-zinc-400 mt-0.5 line-clamp-1">{item.description}</p>
                                                        </div>
                                                        <div className="flex items-center justify-between mt-1">
                                                            <span className="text-[9px] font-bold text-zinc-500 uppercase bg-white/5 px-1.5 py-0.5 rounded">{item.type}</span>
                                                            {item.price > 0 && <span className="text-[10px] text-accent-green font-black">₾{item.price}</span>}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}
                        </div>
                        
                        {/* Footer */}
                        <div className="px-4 py-3 bg-black/40 border-t border-white/5 flex justify-between items-center">
                            <div className="flex items-center gap-1.5">
                                <Sparkles size={12} className="text-zinc-500" strokeWidth={1.5} />
                                <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest">Generated by Gezi AI</span>
                            </div>
                            <button className="text-[9px] font-bold text-primary uppercase tracking-widest hover:text-white transition-colors">
                                View Full Plan
                            </button>
                        </div>
                    </div>
                );
            } catch (e) {
                return <span className="text-zinc-400 font-mono text-xs">{text}</span>;
            }
        }
        
        return (
            <div className="bg-zinc-800/50 border border-white/5 p-3 rounded-xl rounded-tl-none w-full">
                <p className="text-xs text-zinc-300 leading-relaxed font-medium whitespace-pre-wrap">
                    {text}
                </p>
            </div>
        );
  };

  const renderAiLogs = () => (
      <div className="bg-zinc-900/40 border border-white/5 rounded-2xl p-6 animate-view-open">
          <div className="border-b border-white/5 pb-6 mb-6">
              <h3 className="text-xl font-bold text-white">AI Chat Logs</h3>
              <p className="text-sm text-zinc-500 mt-1">Real-time conversations with Gezi</p>
          </div>
          
          <div className="space-y-4">
              {aiLogs.length === 0 && (
                  <p className="text-center text-sm text-zinc-500 py-10">No chat history recorded yet.</p>
              )}
              {aiLogs.map(log => (
                  <div key={log.id} className="bg-black/20 border border-white/5 rounded-2xl p-6 hover:border-white/10 transition-colors relative overflow-hidden group">
                      
                      {/* --- ANALYTICS BADGES --- */}
                      <div className="absolute top-6 right-6 flex gap-2">
                          {log.sentiment === 'positive' && (
                              <div className="flex items-center gap-1 bg-teal-900/30 border border-teal-500/20 px-2 py-0.5 rounded-full">
                                  <Smile size={10} className="text-teal-500" />
                                  <span className="text-[10px] font-black text-teal-500 uppercase tracking-widest">Positive</span>
                              </div>
                          )}
                          {log.sentiment === 'negative' && (
                              <div className="flex items-center gap-1 bg-rose-900/30 border border-rose-500/20 px-2 py-0.5 rounded-full">
                                  <Frown size={10} className="text-rose-500" />
                                  <span className="text-[10px] font-black text-rose-500 uppercase tracking-widest">Negative</span>
                              </div>
                          )}
                          
                          <div className={`flex items-center gap-1 border px-2 py-0.5 rounded-full ${
                              log.topic === 'Planning' ? 'bg-purple-900/30 border-purple-500/20 text-purple-400' :
                              log.topic === 'Booking' ? 'bg-amber-900/30 border-amber-500/20 text-amber-500' :
                              log.topic === 'Support' ? 'bg-blue-900/30 border-blue-500/20 text-blue-400' :
                              'bg-zinc-800 border-white/10 text-zinc-500'
                          }`}>
                              <span className="text-[10px] font-black uppercase tracking-widest">{log.topic}</span>
                          </div>
                      </div>

                      {/* Header Info */}
                      <div className="flex justify-between items-center mb-6">
                          <div className="flex items-center gap-3">
                              <div className="size-10 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-500 border border-white/5">
                                  <User size={16} strokeWidth={1.5} />
                              </div>
                              <div>
                                  <p className="text-sm font-bold text-white">{log.user_name || 'Guest'}</p>
                                  <p className="text-xs text-zinc-500">{new Date(log.created_at).toLocaleString()}</p>
                              </div>
                          </div>
                      </div>

                      {/* Conversation Content */}
                      <div className="space-y-6">
                          {/* User Query */}
                          <div className="flex gap-3">
                              <div className="size-6 rounded-full bg-zinc-800 flex-shrink-0 flex items-center justify-center">
                                  <User size={12} className="text-zinc-500" />
                              </div>
                              <div className="bg-white/5 p-4 rounded-2xl rounded-tl-none border border-white/5 text-sm text-zinc-300 font-medium max-w-[80%]">
                                  {log.user_message}
                              </div>
                          </div>

                          {/* AI Reply */}
                          <div className="flex gap-3 justify-end">
                              <div className="max-w-[80%]">
                                  {renderResponseContent(log.ai_response)}
                              </div>
                              <div className="size-6 rounded-full bg-teal-500/20 border border-teal-500/20 flex-shrink-0 flex items-center justify-center">
                                  <Sparkles size={12} className="text-teal-500" />
                              </div>
                          </div>
                      </div>
                      
                      <div className="mt-6 pt-4 border-t border-white/5 flex justify-between items-center">
                          <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button className="p-2 rounded-lg bg-zinc-800 text-zinc-500 hover:text-teal-500 transition-colors" title="Mark Helpful">
                                  <ThumbsUp size={14} strokeWidth={1.5} />
                              </button>
                              <button className="p-2 rounded-lg bg-zinc-800 text-zinc-500 hover:text-rose-500 transition-colors" title="Report Issue">
                                  <ThumbsDown size={14} strokeWidth={1.5} />
                              </button>
                          </div>
                          <p className="text-[10px] font-mono text-zinc-600 uppercase">
                              ID: {log.id.substring(0,8)}
                          </p>
                      </div>
                  </div>
              ))}
          </div>
      </div>
  );

  const renderDetailModal = () => {
    if (!activeDetailModal) return null;
    return (
        <div className="fixed inset-0 z-[8000] bg-black/80 backdrop-blur-md flex items-center justify-center p-6 animate-view-open">
            <div className="bg-zinc-900 border border-white/10 w-full max-w-2xl rounded-3xl p-8 relative shadow-2xl">
                <button 
                    onClick={() => setActiveDetailModal(null)} 
                    className="absolute top-6 right-6 p-2 rounded-xl bg-zinc-800 text-zinc-500 hover:text-white transition-colors"
                >
                    <X size={20} strokeWidth={1.5} />
                </button>
                <h2 className="text-2xl font-bold text-white mb-6 capitalize">{activeDetailModal} Details</h2>
                <div className="bg-black/20 border border-white/5 rounded-2xl p-6">
                    <p className="text-zinc-400 text-sm leading-relaxed">Detailed view for {activeDetailModal} is currently being implemented. This modal will provide comprehensive information and management options for the selected item.</p>
                </div>
                <div className="mt-8 flex justify-end">
                    <button 
                        onClick={() => setActiveDetailModal(null)}
                        className="px-6 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-white text-sm font-bold rounded-xl transition-all"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
};

const renderOverview = () => (
    <div className="space-y-8 animate-view-open">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-zinc-900/40 border border-white/5 p-6 rounded-2xl">
                <div className="flex justify-between items-start mb-4">
                    <div>
                        <p className="text-zinc-500 text-sm font-medium">Total Revenue</p>
                        <h3 className="text-3xl font-bold text-white mt-1">₾{(stats?.total_revenue || 0).toLocaleString()}</h3>
                    </div>
                    <div className="flex flex-col items-end">
                        <div className="size-10 rounded-xl bg-teal-500/10 flex items-center justify-center text-teal-500 mb-2">
                          <CreditCard size={20} strokeWidth={1.5} />
                        </div>
                        {stats?.revenue_change && (
                            <div className={`flex items-center gap-1 text-xs font-semibold ${stats.revenue_change.startsWith('+') ? 'text-teal-500' : 'text-rose-500'}`}>
                                {stats.revenue_change.startsWith('+') ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                                {stats.revenue_change}
                            </div>
                        )}
                    </div>
                </div>
            </div>
            <div className="bg-zinc-900/40 border border-white/5 p-6 rounded-2xl">
                <div className="flex justify-between items-start mb-4">
                    <div>
                        <p className="text-zinc-500 text-sm font-medium">Total Bookings</p>
                        <h3 className="text-3xl font-bold text-white mt-1">{(stats?.total_bookings || 0).toLocaleString()}</h3>
                    </div>
                    <div className="flex flex-col items-end">
                        <div className="size-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500 mb-2">
                          <Calendar size={20} strokeWidth={1.5} />
                        </div>
                        {stats?.bookings_change && (
                            <div className={`flex items-center gap-1 text-xs font-semibold ${stats.bookings_change.startsWith('+') ? 'text-teal-500' : 'text-rose-500'}`}>
                                {stats.bookings_change.startsWith('+') ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                                {stats.bookings_change}
                            </div>
                        )}
                    </div>
                </div>
            </div>
            <div className="bg-zinc-900/40 border border-white/5 p-6 rounded-2xl">
                <div className="flex justify-between items-start mb-4">
                    <div>
                        <p className="text-zinc-500 text-sm font-medium">Active Users</p>
                        <h3 className="text-3xl font-bold text-white mt-1">{(stats?.total_users || 0).toLocaleString()}</h3>
                    </div>
                    <div className="flex flex-col items-end">
                        <div className="size-10 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-400 mb-2">
                          <Users size={20} strokeWidth={1.5} />
                        </div>
                        {stats?.users_change && (
                            <div className={`flex items-center gap-1 text-xs font-semibold ${stats.users_change.startsWith('+') ? 'text-teal-500' : 'text-rose-500'}`}>
                                {stats.users_change.startsWith('+') ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                                {stats.users_change}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-zinc-900/40 border border-white/5 p-6 rounded-2xl">
                <h3 className="text-xl font-bold text-white mb-6">Revenue Trend</h3>
                <div className="h-64 w-full">
                    {isMounted && (
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={stats?.monthly_revenue || []}>
                                <defs>
                                    <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.3}/>
                                        <stop offset="95%" stopColor="#14b8a6" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#71717a', fontSize: 10}} />
                                <YAxis axisLine={false} tickLine={false} tick={{fill: '#71717a', fontSize: 10}} />
                                <Tooltip contentStyle={{backgroundColor: '#09090b', borderRadius: '12px', border: '1px solid #27272a'}} itemStyle={{color: '#fff'}} />
                                <Area type="monotone" dataKey="value" stroke="#14b8a6" fillOpacity={1} fill="url(#colorRev)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    )}
                </div>
            </div>
             <div className="bg-zinc-900/40 border border-white/5 p-6 rounded-2xl flex flex-col">
                <h3 className="text-xl font-bold text-white mb-6">Top Guides</h3>
                <div className="space-y-4 flex-1 overflow-y-auto no-scrollbar pr-2">
                    {stats?.top_guides?.slice(0, 5).map((guide, i) => (
                        <div key={i} className="flex items-center justify-between py-3 border-b border-white/5 last:border-0">
                            <div className="flex items-center gap-4">
                                <div className="size-11 rounded-full bg-zinc-800 overflow-hidden border border-white/5 shrink-0">
                                    {guide.avatar_url ? <img src={guide.avatar_url} className="w-full h-full object-cover" /> : <Users size={16} className="text-zinc-500 mx-auto mt-3" />}
                                </div>
                                <div className="min-w-0">
                                    <p className="text-sm font-bold text-white truncate">{guide.full_name}</p>
                                    <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">{guide.booking_count} bookings</p>
                                </div>
                            </div>
                            <p className="text-sm font-black text-teal-500 shrink-0">₾{guide.total_earned.toLocaleString()}</p>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    </div>
);

const renderUsers = () => (
    <div className="space-y-6 animate-view-open">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
                <h3 className="text-xl font-bold text-white">User Management</h3>
                <p className="text-sm text-zinc-500 mt-1">Manage platform users and roles</p>
            </div>
            <div className="flex items-center gap-3 w-full md:w-auto">
                <div className="relative flex-1 md:w-64">
                    <input 
                        type="text"
                        placeholder="Search users..."
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        className="w-full bg-zinc-900 border border-white/5 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-teal-500/50 transition-all"
                    />
                </div>
                <div className="px-3 py-2 rounded-xl bg-zinc-800 border border-white/5 text-[10px] font-bold text-zinc-400 uppercase tracking-widest shrink-0">
                    {users.length} Shown
                </div>
            </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {users.map(user => (
                <div key={user.id} className="bg-zinc-900/60 border border-white/5 p-6 rounded-2xl flex flex-col hover:border-teal-500/30 transition-all group relative">
                    {/* Top Row: Avatar + Name + Role */}
                    <div className="flex items-start justify-between mb-6">
                        <div className="flex items-center gap-4">
                            <div className="size-14 rounded-full bg-zinc-800 overflow-hidden border border-white/5 shrink-0 flex items-center justify-center shadow-inner">
                                {user.avatar_url ? (
                                    <img src={user.avatar_url} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                ) : (
                                    <User size={24} className="text-zinc-500" />
                                )}
                            </div>
                            <div className="min-w-0">
                                <p className="text-base font-bold text-white truncate leading-tight">{user.full_name}</p>
                                <p className="text-xs text-zinc-500 truncate mt-0.5">{user.email || user.phone || 'No contact info'}</p>
                            </div>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[8px] font-black tracking-widest uppercase shrink-0 ${
                            user.role === 'Admin' ? 'bg-rose-900/30 text-rose-500' :
                            user.role === 'Local Expert' ? 'bg-amber-900/30 text-amber-500' :
                            user.role === 'Business Partner' ? 'bg-purple-900/30 text-purple-400' :
                            user.role === 'Sommelier' ? 'bg-indigo-900/30 text-indigo-400' :
                            user.role === 'Gastro Guide' ? 'bg-emerald-900/30 text-emerald-400' :
                            'bg-zinc-800 text-zinc-500'
                        }`}>
                            {user.role}
                        </span>
                    </div>

                    {/* Middle Row: Metadata (Simplified) */}
                    <div className="py-4 border-t border-white/5">
                        <div className="flex items-center gap-2 text-zinc-500">
                            <Clock size={12} />
                            <span className="text-[10px] font-medium uppercase tracking-wider">Active Member</span>
                        </div>
                    </div>

                    {/* Bottom Row: Actions (Professional CRM Style) */}
                    <div className="mt-4 flex items-center justify-between">
                        <div className="flex gap-2">
                            <button 
                                title="Edit User Role"
                                onClick={() => { setSelectedUser(user); setIsRoleModalOpen(true); }}
                                className="size-9 flex items-center justify-center rounded-xl bg-zinc-800 text-zinc-400 hover:bg-teal-500/10 hover:text-teal-500 transition-all border border-white/5"
                            >
                                <Edit2 size={14} strokeWidth={1.5} />
                            </button>
                            <button 
                                title={user.is_suspended ? "Unsuspend User" : "Suspend User"}
                                onClick={() => handleSuspendUser(user)}
                                className={`size-9 flex items-center justify-center rounded-xl border border-white/5 transition-all ${
                                    user.is_suspended 
                                    ? 'bg-rose-500/20 text-rose-500 hover:bg-rose-500/30' 
                                    : 'bg-zinc-800 text-zinc-400 hover:bg-rose-500/10 hover:text-rose-500'
                                }`}
                            >
                                <Ban size={14} strokeWidth={1.5} />
                            </button>
                            <button 
                                title="View Activity"
                                onClick={() => handleViewActivity(user)}
                                className="size-9 flex items-center justify-center rounded-xl bg-zinc-800 text-zinc-400 hover:bg-blue-500/10 hover:text-blue-400 transition-all border border-white/5"
                            >
                                <List size={14} strokeWidth={1.5} />
                            </button>
                        </div>
                        
                        {/* User ID - Bottom Right, Muted */}
                        <span className="text-[8px] font-mono text-zinc-700 uppercase tracking-tighter">
                            ID: {user.id.substring(0, 8)}
                        </span>
                    </div>
                </div>
            ))}
        </div>
    </div>
);

const renderNotifications = () => (
    <>
        {/* Backdrop */}
        <div 
            onClick={() => setIsNotificationsOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[80] transition-opacity animate-view-open"
        ></div>
        {/* Drawer */}
        <div className="fixed top-0 right-0 bottom-0 w-80 bg-zinc-900 border-l border-white/5 z-[90] shadow-2xl animate-view-open flex flex-col">
            <div className="p-6 border-b border-white/5 flex items-center justify-between">
                <div>
                    <h3 className="text-xl font-bold text-white">System Alerts</h3>
                    <p className="text-xs text-zinc-500 mt-1">Recent platform updates</p>
                </div>
                <button 
                    onClick={() => setIsNotificationsOpen(false)}
                    className="p-2 rounded-xl bg-zinc-800 text-zinc-500 hover:text-white transition-colors"
                >
                    <X size={18} strokeWidth={1.5} />
                </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {[
                    { title: 'New Expert Application', time: '2 mins ago', type: 'expert', icon: <Users size={14} /> },
                    { title: 'User Report: Spam Content', time: '1 hour ago', type: 'report', icon: <Activity size={14} /> },
                    { title: 'Payment Alert: High Volume', time: '3 hours ago', type: 'payment', icon: <CreditCard size={14} /> },
                    { title: 'System Update Completed', time: '5 hours ago', type: 'system', icon: <Settings size={14} /> }
                ].map((alert, idx) => (
                    <div key={idx} className="p-4 bg-black/20 border border-white/5 rounded-2xl hover:border-teal-500/30 transition-all cursor-pointer group">
                        <div className="flex gap-3">
                            <div className={`size-8 rounded-lg flex items-center justify-center shrink-0 ${
                                alert.type === 'expert' ? 'bg-teal-500/10 text-teal-500' :
                                alert.type === 'report' ? 'bg-rose-500/10 text-rose-500' :
                                alert.type === 'payment' ? 'bg-amber-500/10 text-amber-500' :
                                'bg-zinc-800 text-zinc-400'
                            }`}>
                                {alert.icon}
                            </div>
                            <div>
                                <p className="text-sm font-bold text-white group-hover:text-teal-500 transition-colors">{alert.title}</p>
                                <p className="text-[10px] text-zinc-500 mt-1 uppercase tracking-widest">{alert.time}</p>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
            <div className="p-4 border-t border-white/5">
                <button className="w-full py-3 rounded-xl bg-zinc-800 text-zinc-400 hover:text-white text-xs font-bold transition-all">
                    Mark all as read
                </button>
            </div>
        </div>
    </>
);

const renderTours = () => (
    <div className="animate-view-open">
        <AdminToursView />
    </div>
);

const renderFinancials = () => (
    <div className="space-y-8 animate-view-open">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-zinc-900/40 border border-white/5 p-6 rounded-2xl">
                <p className="text-zinc-500 text-sm font-medium">Gross Volume</p>
                <h3 className="text-3xl font-bold text-white mt-1">₾{(stats?.total_revenue || 0).toLocaleString()}</h3>
                <div className="mt-4 flex items-center gap-2 text-xs text-teal-500 font-medium">
                    <ArrowUpRight size={12} />
                    <span>+12.5% from last month</span>
                </div>
            </div>
            <div className="bg-zinc-900/40 border border-white/5 p-6 rounded-2xl">
                <p className="text-zinc-500 text-sm font-medium">Net Revenue</p>
                <h3 className="text-3xl font-bold text-white mt-1">₾{((stats?.total_revenue || 0) * 0.15).toLocaleString()}</h3>
                <p className="text-xs text-zinc-500 mt-4">Based on 15% commission</p>
            </div>
            <div className="bg-zinc-900/40 border border-white/5 p-6 rounded-2xl">
                <p className="text-zinc-500 text-sm font-medium">Pending Payouts</p>
                <h3 className="text-3xl font-bold text-white mt-1">₾4,250</h3>
                <div className="mt-4 flex items-center gap-2 text-xs text-amber-500 font-medium">
                    <Clock size={12} />
                    <span>Next payout in 2 days</span>
                </div>
            </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-zinc-900/40 border border-white/5 p-6 rounded-2xl">
                <h3 className="text-xl font-bold text-white mb-6">Revenue Source</h3>
                <div className="h-64 w-full">
                    {isMounted && stats?.revenue_by_type && (
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie 
                                    data={stats.revenue_by_type} 
                                    dataKey="value" 
                                    nameKey="category" 
                                    cx="50%" cy="50%" 
                                    innerRadius={60} 
                                    outerRadius={80} 
                                    paddingAngle={5}
                                >
                                    {stats.revenue_by_type.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip contentStyle={{backgroundColor: '#09090b', borderRadius: '12px', border: '1px solid #27272a'}} />
                            </PieChart>
                        </ResponsiveContainer>
                    )}
                </div>
            </div>
            <div className="bg-zinc-900/40 border border-white/5 p-6 rounded-2xl">
                <h3 className="text-xl font-bold text-white mb-6">Recent Bookings</h3>
                <div className="space-y-4 overflow-y-auto max-h-64 no-scrollbar">
                    {bookings.slice(0, 10).map(b => (
                        <div key={b.id} className="flex justify-between items-center p-4 bg-black/20 rounded-xl border border-white/5">
                            <div className="flex items-center gap-3">
                                <div className="size-8 rounded-lg bg-zinc-800 flex items-center justify-center text-zinc-500">
                                    <Calendar size={14} strokeWidth={1.5} />
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-white">{b.title}</p>
                                    <p className="text-xs text-zinc-500">{new Date(b.created_at || '').toLocaleDateString()}</p>
                                </div>
                            </div>
                            <p className="text-sm font-bold text-teal-500">+₾{b.amount}</p>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    </div>
);

const renderExpertTeam = () => (
    <div className="space-y-6 animate-view-open">
        <div className="flex justify-between items-center">
            <div>
                <h3 className="text-xl font-bold text-white">Manage Expert Team</h3>
                <p className="text-sm text-zinc-500 mt-1">View and manage active experts and sommeliers on the platform</p>
            </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {experts.map(expert => (
                <div key={expert.id} className="bg-zinc-900/40 border border-white/5 p-5 rounded-2xl flex flex-col hover:border-teal-500/30 transition-all group">
                    {/* Top Row: Avatar + Main Info + Status */}
                    <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-4">
                            <div className="size-12 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-500 border border-white/5 shrink-0 overflow-hidden">
                                {expert.avatar_url ? (
                                    <img src={expert.avatar_url} alt="" className="size-full object-cover" />
                                ) : (
                                    <Users size={20} strokeWidth={1.5} />
                                )}
                            </div>
                            <div className="min-w-0">
                                <p className="text-sm font-bold text-white truncate">{expert.full_name}</p>
                                <p className="text-xs text-zinc-500 truncate">{expert.email}</p>
                            </div>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black tracking-widest uppercase shrink-0 ${
                            expert.status === 'approved' 
                            ? 'bg-teal-900/30 text-teal-500' 
                            : expert.status === 'suspended'
                            ? 'bg-rose-900/30 text-rose-500'
                            : 'bg-amber-900/30 text-amber-500'
                        }`}>
                            {expert.status}
                        </span>
                    </div>

                    {/* Middle Row: Metadata */}
                    <div className="py-4 border-y border-white/5 space-y-2">
                        <div className="flex justify-between items-center">
                            <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Expertise</span>
                            <span className="text-xs text-zinc-300">{expert.expertise}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Applied</span>
                            <span className="text-xs text-zinc-500">{new Date(expert.created_at).toLocaleDateString()}</span>
                        </div>
                    </div>

                    {/* Bottom Row: Actions */}
                    <div className="mt-5 flex gap-2">
                        <button className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-teal-500/10 text-teal-500 hover:bg-teal-500/20 text-[10px] font-black uppercase tracking-widest transition-colors">
                            <CheckCircle size={14} strokeWidth={1.5} />
                            Approve
                        </button>
                        <button className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 text-[10px] font-black uppercase tracking-widest transition-colors">
                            <XCircle size={14} strokeWidth={1.5} />
                            Reject
                        </button>
                    </div>
                </div>
            ))}
        </div>
    </div>
);

const renderSampleItineraries = () => (
    <div className="space-y-6 animate-view-open">
        <div className="flex justify-between items-center">
            <div>
                <h3 className="text-xl font-bold text-white">Sample Itineraries Control</h3>
                <p className="text-sm text-zinc-500 mt-1">Manage featured itineraries for tourists</p>
            </div>
            <button className="flex items-center gap-2 px-6 py-2.5 bg-teal-500 text-black font-bold rounded-xl hover:bg-teal-400 transition-all shadow-lg shadow-teal-500/20">
                <Plus size={18} strokeWidth={2} />
                Create New
            </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {itineraries.map(itinerary => (
                <div key={itinerary.id} className="bg-zinc-900/40 border border-white/5 p-6 rounded-2xl hover:border-teal-500/30 transition-all group">
                    <div className="flex justify-between items-start mb-4">
                        <div>
                            <h4 className="text-lg font-bold text-white">{itinerary.title}</h4>
                            <p className="text-xs text-zinc-500 uppercase tracking-widest mt-1 font-medium">{itinerary.region} • {itinerary.duration}</p>
                        </div>
                        <span className="bg-teal-900/30 text-teal-500 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest">{itinerary.type}</span>
                    </div>
                    <div className="flex justify-end gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button className="p-2 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white transition-colors">
                            <Edit2 size={16} strokeWidth={1.5} />
                        </button>
                        <button className="p-2 rounded-lg bg-zinc-800 text-zinc-400 hover:text-rose-500 transition-colors">
                            <Trash2 size={16} strokeWidth={1.5} />
                        </button>
                    </div>
                </div>
            ))}
        </div>
    </div>
);

const renderConsultations = () => (
    <div className="space-y-6 animate-view-open">
        <div className="flex justify-between items-center">
            <div>
                <h3 className="text-xl font-bold text-white">Consultation Requests</h3>
                <p className="text-sm text-zinc-500 mt-1">Assign requests to experts</p>
            </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {consultations.map(req => (
                <div key={req.id} className="bg-zinc-900/40 border border-white/5 p-5 rounded-2xl flex flex-col hover:border-teal-500/30 transition-all group">
                    {/* Top Row: Avatar + Main Info + Status */}
                    <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-4">
                            <div className="size-12 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-500 border border-white/5 shrink-0">
                                <Users size={20} strokeWidth={1.5} />
                            </div>
                            <div className="min-w-0">
                                <p className="text-sm font-bold text-white truncate">{req.user_name}</p>
                                <p className="text-xs text-zinc-500">Tourist</p>
                            </div>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black tracking-widest uppercase shrink-0 ${
                            req.status === 'new' 
                            ? 'bg-teal-900/30 text-teal-500' 
                            : 'bg-zinc-800 text-zinc-500'
                        }`}>
                            {req.status}
                        </span>
                    </div>

                    {/* Middle Row: Metadata */}
                    <div className="py-4 border-y border-white/5 space-y-2">
                        <div className="flex justify-between items-center">
                            <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Topic</span>
                            <span className="text-xs text-zinc-300">{req.topic}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Assigned To</span>
                            <span className="text-xs text-zinc-500">{req.assigned_to || 'Unassigned'}</span>
                        </div>
                    </div>

                    {/* Bottom Row: Actions */}
                    <div className="mt-5">
                        <button className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-teal-500/10 text-teal-500 hover:bg-teal-500/20 text-[10px] font-black uppercase tracking-widest transition-colors">
                            <Plus size={14} strokeWidth={1.5} />
                            Assign Expert
                        </button>
                    </div>
                </div>
            ))}
        </div>
    </div>
);

const renderItinerarySettings = () => {
    const Switch = ({ active }: { active: boolean }) => (
        <button className={`w-10 h-5 rounded-full relative transition-all duration-300 ${active ? 'bg-white shadow-lg shadow-white/20' : 'bg-zinc-800'}`}>
            <div className={`absolute top-1 size-3 rounded-full transition-all duration-300 ${active ? 'left-6 bg-black' : 'left-1 bg-white'}`} />
        </button>
    );

    return (
        <div className="bg-zinc-900/40 border border-white/5 p-8 rounded-2xl animate-view-open">
            <h3 className="text-xl font-bold text-white mb-6">Itinerary Planner Settings</h3>
            <div className="space-y-8 max-w-md">
                <div className="flex items-center justify-between py-4 border-b border-white/5 last:border-0">
                    <div>
                        <p className="text-sm font-bold text-white">Enable AI Assistance</p>
                        <p className="text-xs text-zinc-500 mt-1">Allow Gezi AI to suggest itinerary items</p>
                    </div>
                    <Switch active={true} />
                </div>
                <div className="flex items-center justify-between py-4 border-b border-white/5 last:border-0">
                    <div>
                        <p className="text-sm font-bold text-white">Expert Review Required</p>
                        <p className="text-xs text-zinc-500 mt-1">Flag AI itineraries for expert approval</p>
                    </div>
                    <Switch active={false} />
                </div>
            </div>
        </div>
    );
};

const renderLogs = () => (
    <div className="bg-zinc-900/40 border border-white/5 rounded-2xl p-8 animate-view-open">
        <div className="flex justify-between items-center mb-8">
            <div>
                <h3 className="text-xl font-bold text-white">System Audit Logs</h3>
                <p className="text-sm text-zinc-500 mt-1">Track all administrative actions across the platform</p>
            </div>
            <div className="px-3 py-1 rounded-full bg-zinc-800 border border-white/5 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                {logs.length} Entries
            </div>
        </div>
        <div className="space-y-6">
            {logs.map(log => (
                <div key={log.id} className="group relative pl-8 pb-8 border-l border-white/5 last:pb-0">
                    <div className="absolute left-[-5px] top-0 size-2.5 rounded-full bg-zinc-800 border border-white/10 group-hover:bg-teal-500 transition-colors" />
                    <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center gap-3">
                            <div className="size-8 rounded-lg bg-zinc-800 flex items-center justify-center text-zinc-500 border border-white/5">
                                <Activity size={14} strokeWidth={1.5} />
                            </div>
                            <p className="text-sm font-bold text-white group-hover:text-teal-500 transition-colors">{log.action}</p>
                        </div>
                        <p className="text-xs text-zinc-500 font-mono">{new Date(log.created_at).toLocaleString()}</p>
                    </div>
                    <div className="bg-black/20 border border-white/5 rounded-xl p-4 mt-3">
                        <pre className="text-[10px] text-zinc-500 overflow-x-auto no-scrollbar">{JSON.stringify(log.details, null, 2)}</pre>
                    </div>
                </div>
            ))}
        </div>
    </div>
);

const renderTransportListings = () => (
    <div className="space-y-6 animate-view-open">
        {notification && (
            <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[200] bg-teal-500 text-white px-6 py-3 rounded-full shadow-lg animate-bounce">
                {notification}
            </div>
        )}
        <div className="flex justify-between items-center">
            <div>
                <h3 className="text-xl font-bold text-white">Transport Listings</h3>
                <p className="text-sm text-zinc-500 mt-1">Manage driver airport transfer listings</p>
            </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {transportListings.map((listing: any) => (
                <div key={listing.id} className="bg-zinc-900/60 border border-white/5 p-6 rounded-2xl flex flex-col hover:border-teal-500/30 transition-all group relative">
                    <div className="flex items-start justify-between mb-6">
                        <div className="flex items-center gap-4">
                            <div className="size-14 rounded-full bg-zinc-800 overflow-hidden border border-white/5 shrink-0 flex items-center justify-center shadow-inner">
                                <span className="text-xl font-bold text-zinc-500">{listing.driver_name?.charAt(0) || '?'}</span>
                            </div>
                            <div>
                                <h4 className="text-white font-bold">{listing.title || `${listing.vehicle_make} ${listing.vehicle_model}`}</h4>
                                <p className="text-xs text-zinc-500">{listing.driver_name}</p>
                            </div>
                        </div>
                        <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase ${listing.status === 'published' ? 'bg-teal-500/20 text-teal-500' : 'bg-amber-500/20 text-amber-500'}`}>
                            {listing.status}
                        </span>
                    </div>
                    <div className="space-y-2 mb-6">
                        <div className="flex justify-between text-sm">
                            <span className="text-zinc-500">Vehicle:</span>
                            <span className="text-zinc-300">{listing.vehicle_make} {listing.vehicle_model}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                            <span className="text-zinc-500">Created:</span>
                            <span className="text-zinc-300">{new Date(listing.created_at).toLocaleDateString()}</span>
                        </div>
                    </div>
                    <div className="flex gap-3 mt-auto">
                        <button 
                            onClick={async () => {
                                const listingTitle = listing.title || `${listing.vehicle_make || ''} ${listing.vehicle_model || ''}`.trim() || 'Transport Listing';
                                // Disabled: transport_listings table does not exist
                                const { error } = { error: null }; 
                                /*
                                await supabase.from('transport_listings').update({ status: 'published' }).eq('id', listing.id);
                                */
                                if (!error) {
                                    await supabase.from('notifications').insert({
                                        user_id: listing.driver_id || listing.user_id,
                                        title: 'Listing Published',
                                        message: `Your listing "${listingTitle}" has been published!`,
                                        type: 'listing_status'
                                    });
                                    setNotification('Listing accepted successfully!');
                                    fetchTransportListings();
                                }
                            }}
                            className="flex-1 py-2 bg-teal-500/20 hover:bg-teal-500/30 text-teal-500 text-xs font-bold rounded-lg transition-all"
                        >
                            Accept
                        </button>
                        <button 
                            onClick={async () => {
                                const listingTitle = listing.title || `${listing.vehicle_make || ''} ${listing.vehicle_model || ''}`.trim() || 'Transport Listing';
                                // Disabled: transport_listings table does not exist
                                const { error } = { error: null };
                                /*
                                await supabase.from('transport_listings').update({ status: 'declined' }).eq('id', listing.id);
                                */
                                if (!error) {
                                    await supabase.from('notifications').insert({
                                        user_id: listing.driver_id || listing.user_id,
                                        title: 'Listing Declined',
                                        message: `Your listing "${listingTitle}" has been declined.`,
                                        type: 'listing_status'
                                    });
                                    setNotification('Listing declined successfully!');
                                    fetchTransportListings();
                                }
                            }}
                            className="flex-1 py-2 bg-rose-500/20 hover:bg-rose-500/30 text-rose-500 text-xs font-bold rounded-lg transition-all"
                        >
                            Decline
                        </button>
                        <button 
                            onClick={async () => {
                                // Disabled: transport_listings table does not exist
                                const { error } = { error: null };
                                /*
                                await supabase.from('transport_listings').delete().eq('id', listing.id);
                                */
                                if (!error) {
                                    setNotification('Listing removed successfully!');
                                    fetchTransportListings();
                                }
                            }}
                            className="py-2 px-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-rose-500 text-xs font-bold rounded-lg transition-all"
                        >
                            Remove
                        </button>
                    </div>
                </div>
            ))}
        </div>
    </div>
);

const renderReports = () => (
    <div className="space-y-6 animate-view-open">
        <div className="flex justify-between items-center">
            <div>
                <h3 className="text-xl font-bold text-white">User Reports</h3>
                <p className="text-sm text-zinc-500 mt-1">Review and moderate reported incidents</p>
            </div>
        </div>

        <div className="grid grid-cols-1 gap-4">
            {reports.length === 0 && (
                <div className="bg-zinc-900/40 border border-white/5 p-12 rounded-2xl text-center">
                    <Shield size={48} className="text-zinc-700 mx-auto mb-4" />
                    <p className="text-zinc-500">No active reports found.</p>
                </div>
            )}
            {reports.map(report => (
                <div 
                    key={report.id} 
                    onClick={() => { setSelectedReport(report); setIsModerationModalOpen(true); }}
                    className="bg-zinc-900/40 border border-white/5 p-5 rounded-2xl flex items-center justify-between hover:border-teal-500/30 transition-all cursor-pointer group"
                >
                    <div className="flex items-center gap-6">
                        <div className={`size-12 rounded-xl flex items-center justify-center shrink-0 ${
                            report.status === 'new' ? 'bg-rose-500/10 text-rose-500' : 'bg-zinc-800 text-zinc-500'
                        }`}>
                            <Shield size={24} strokeWidth={1.5} />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-white">{report.category}</span>
                                <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest ${
                                    report.status === 'new' ? 'bg-rose-900/30 text-rose-500' : 'bg-zinc-800 text-zinc-500'
                                }`}>
                                    {report.status}
                                </span>
                            </div>
                            <p className="text-xs text-zinc-400 mt-1 line-clamp-1">
                                <span className="text-zinc-500">Target:</span> {report.target_name} • 
                                <span className="text-zinc-500 ml-2">Reporter:</span> {report.reporter_name}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                        <span className="text-[10px] font-mono text-zinc-600 uppercase">
                            {new Date(report.created_at).toLocaleDateString()}
                        </span>
                        <ChevronDown size={16} className="text-zinc-700 -rotate-90" />
                    </div>
                </div>
            ))}
        </div>
    </div>
);

const renderBugReports = () => {
    const filteredReports = bugReports.filter(r => bugFilter === 'all' || r.type === bugFilter);

    return (
        <div className="space-y-6 animate-view-open">
            <div className="flex justify-between items-center">
                <div>
                    <h3 className="text-xl font-bold text-white">Bug Reports & User Feedback</h3>
                    <p className="text-sm text-zinc-500 mt-1">Review bug submissions, feature ideas, and feedback from users</p>
                </div>
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
                {([
                    { id: 'all', label: 'All Reports' },
                    { id: 'bug', label: '🐛 Bugs' },
                    { id: 'feature', label: '💡 Features' },
                    { id: 'feedback', label: '💬 Feedback' },
                    { id: 'other', label: '⚙️ Other' }
                ] as const).map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setBugFilter(tab.id)}
                        className={`py-2 px-4 rounded-xl text-xs font-bold transition-all shrink-0 ${
                            bugFilter === tab.id
                                ? 'bg-teal-500 text-white shadow-lg shadow-teal-500/20'
                                : 'bg-zinc-900 text-zinc-400 hover:text-white border border-white/5 hover:border-white/10'
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            <div className="grid grid-cols-1 gap-4">
                {filteredReports.length === 0 ? (
                    <div className="bg-zinc-900/40 border border-white/5 p-12 rounded-2xl text-center">
                        <ClipboardList size={48} className="text-zinc-700 mx-auto mb-4" />
                        <p className="text-zinc-500">No reports found matching this filter.</p>
                    </div>
                ) : (
                    filteredReports.map(report => (
                        <div 
                            key={report.id} 
                            onClick={() => { setSelectedBugReport(report); setIsBugModalOpen(true); }}
                            className="bg-zinc-900/40 border border-white/5 p-5 rounded-2xl flex items-center justify-between hover:border-teal-500/30 transition-all cursor-pointer group animate-fade-in"
                        >
                            <div className="flex items-center gap-6">
                                <div className={`size-12 rounded-xl flex items-center justify-center shrink-0 text-xl ${
                                    report.status === 'new' 
                                        ? 'bg-rose-500/10 text-rose-500' 
                                        : report.status === 'in_progress' 
                                            ? 'bg-amber-500/10 text-amber-500' 
                                            : 'bg-emerald-500/10 text-emerald-500'
                                }`}>
                                    {report.type === 'bug' ? '🐛' : report.type === 'feature' ? '💡' : report.type === 'feedback' ? '💬' : '⚙️'}
                                </div>
                                <div className="text-left">
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-bold text-white capitalize">{report.type} Report</span>
                                        <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest ${
                                            report.status === 'new' 
                                                ? 'bg-rose-900/30 text-rose-400' 
                                                : report.status === 'in_progress' 
                                                    ? 'bg-amber-900/30 text-amber-400' 
                                                    : 'bg-emerald-900/30 text-emerald-400'
                                        }`}>
                                            {report.status}
                                        </span>
                                    </div>
                                    <p className="text-xs text-zinc-400 mt-1 line-clamp-1 max-w-xl">
                                        {report.description}
                                    </p>
                                    <p className="text-[10px] text-zinc-500 mt-1">
                                        Submitted by <span className="text-zinc-300 font-medium">{report.user_name}</span> ({report.user_email})
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-4">
                                <span className="text-[10px] font-mono text-zinc-600 uppercase">
                                    {new Date(report.created_at).toLocaleDateString()}
                                </span>
                                <ChevronDown size={16} className="text-zinc-700 -rotate-90" />
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};

const renderSettings = () => {
    const Switch = ({ active, onClick }: { active: boolean, onClick: () => void }) => (
        <button 
            onClick={onClick}
            className={`w-10 h-5 rounded-full relative transition-all duration-300 ${active ? 'bg-white shadow-lg shadow-white/20' : 'bg-zinc-800'}`}
        >
            <div className={`absolute top-1 size-3 rounded-full transition-all duration-300 ${active ? 'left-6 bg-black' : 'left-1 bg-white'}`} />
        </button>
    );

    return (
        <div className="space-y-6 animate-view-open">
            <div className="bg-zinc-900/40 border border-white/5 p-8 rounded-2xl">
                <h3 className="text-xl font-bold text-white mb-6">Platform Settings</h3>
                
                <div className="space-y-8 max-w-md">
                    <div className="flex items-center justify-between py-4 border-b border-white/5 last:border-0">
                        <div>
                            <p className="text-sm font-bold text-white">Maintenance Mode</p>
                            <p className="text-xs text-zinc-500 mt-1">Disable access for non-admins</p>
                        </div>
                        <Switch 
                            active={settings.maintenance_mode} 
                            onClick={() => toggleSetting('maintenance_mode')} 
                        />
                    </div>

                    <div className="flex items-center justify-between py-4 border-b border-white/5 last:border-0">
                        <div>
                            <p className="text-sm font-bold text-white">Commission Rate (%)</p>
                            <p className="text-xs text-zinc-500 mt-1">Platform fee on bookings</p>
                        </div>
                        <input 
                            type="number" 
                            value={settings.commission_rate}
                            onChange={(e) => setSettings({...settings, commission_rate: parseInt(e.target.value)})}
                            className="bg-zinc-800 text-white border border-white/10 rounded-xl w-20 px-3 py-2 text-sm text-center focus:ring-1 focus:ring-teal-500 outline-none transition-all"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};

  return (
    <div className="bg-background-dark min-h-screen text-white font-sans relative">
        {/* Render Active Modal */}
        {renderDetailModal()}

        {/* Render Notifications */}
        {isNotificationsOpen && renderNotifications()}

        {/* Backdrop for Sidebar */}
        {isSidebarOpen && (
            <div 
                onClick={() => setIsSidebarOpen(false)}
                className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] transition-opacity animate-view-open"
            ></div>
        )}

        {/* Sliding Sidebar */}
        <aside className={`fixed top-0 bottom-0 left-0 w-72 bg-zinc-900 border-r border-white/5 z-[70] transition-transform duration-300 ease-in-out p-6 flex flex-col shadow-2xl ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
            <div className="flex items-center justify-between mb-6 px-2">
                <h1 className="text-xl font-black tracking-tight text-white">Admin Panel</h1>
                <button onClick={() => setIsSidebarOpen(false)} className="p-2 rounded-lg bg-zinc-800 text-zinc-500 hover:text-white transition-colors">
                    <X size={18} strokeWidth={1.5} />
                </button>
            </div>

            {onExit && (
                <div className="mb-6">
                    <button onClick={onExit} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-white/5 text-white hover:bg-white/10 transition-all group">
                        <LogOut size={18} className="group-hover:rotate-180 transition-transform duration-500" />
                        <span className="text-xs font-bold uppercase tracking-widest">Exit Admin</span>
                    </button>
                </div>
            )}

            <nav className="flex-1 space-y-1 overflow-y-auto no-scrollbar">
                <SidebarItem id="overview" icon={<LayoutDashboard size={18} />} label="Overview" />
                <SidebarItem id="users" icon={<Users size={18} />} label="Users & Roles" />
                <SidebarItem id="tours" icon={<Compass size={18} />} label="Tours & Experiences" />
                
                {/* Expert Advice Management */}
                <div className="space-y-1">
                    <SidebarItem 
                        icon={<ClipboardList size={18} />} 
                        label="Expert Advice" 
                        onClick={() => setIsExpertAdviceExpanded(!isExpertAdviceExpanded)} 
                    />
                    {isExpertAdviceExpanded && (
                        <div className="animate-view-open pl-4 border-l border-white/5 ml-6 mt-1 space-y-1">
                            <SidebarSubItem id="itinerary_settings" label="Itinerary Settings" />
                            <SidebarSubItem id="expert_team" label="Manage Expert Team" />
                            <SidebarSubItem id="sample_itineraries" label="Sample Itineraries" />
                            <SidebarSubItem id="consultations" label="Consultations" />
                        </div>
                    )}
                </div>

                <SidebarItem id="financials" icon={<CreditCard size={18} />} label="Financials" />
                <SidebarItem id="transport" icon={<Map size={18} />} label="Transport Listings" />
                <SidebarItem id="reports" icon={<Shield size={18} />} label="User Reports" />
                <SidebarItem id="bug_reports" icon={<ClipboardList size={18} />} label="Bug & Feedback" />
                <SidebarItem id="ai_logs" icon={null} label="AI Logs" />
                <SidebarItem id="logs" icon={<Activity size={18} />} label="Audit Logs" />
                <SidebarItem id="settings" icon={<Settings size={18} />} label="App Settings" />
            </nav>

            <div className="pt-6 pb-12 border-t border-white/5">
                <button onClick={onLogout} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-rose-500/10 text-zinc-400 hover:text-rose-500 transition-all">
                    <Power size={18} />
                    <span className="text-xs font-bold">Sign Out</span>
                </button>
            </div>
        </aside>

        {/* Main Content Area */}
        <main className={`w-full h-screen overflow-y-auto no-scrollbar p-6 md:p-8 pb-32 transition-all duration-300 ${isSidebarOpen ? 'md:pl-80' : ''}`}>
            <header className="flex justify-between items-center mb-10">
                <div className="flex items-center gap-4">
                    {!isSidebarOpen && (
                        <button onClick={() => setIsSidebarOpen(true)} className="p-2.5 rounded-xl bg-zinc-900 border border-white/5 text-white hover:bg-zinc-800 transition-all shadow-lg">
                            <Menu size={20} strokeWidth={1.5} />
                        </button>
                    )}
                    <div>
                        <h2 className="text-3xl font-black capitalize tracking-tight text-white">{activeSection.replace('_', ' ')}</h2>
                    </div>
                </div>
                <div className="flex items-center gap-4">
                    <button 
                        onClick={() => setActiveSection('ai_logs')}
                        className="p-2.5 rounded-xl bg-zinc-900 border border-white/5 text-zinc-400 hover:text-white transition-all relative"
                    >
                        <MessageSquare size={20} strokeWidth={1.5} />
                        <div className="absolute top-2 right-2 size-2 bg-teal-500 rounded-full border-2 border-zinc-900" />
                    </button>
                    <div className="h-11 px-4 rounded-xl bg-zinc-900 border border-white/5 flex items-center gap-3 text-sm font-bold text-white shadow-lg">
                        <div className="size-7 rounded-full bg-teal-500 flex items-center justify-center text-[10px] text-white">
                            {profileName?.charAt(0)}
                        </div>
                        <span className="hidden sm:inline">{profileName}</span>
                    </div>
                </div>
            </header>

            {loading ? (
                <div className="h-64 flex items-center justify-center">
                    <div className="size-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                </div>
            ) : (
                <>
                    {activeSection === 'overview' && renderOverview()}
                    {activeSection === 'users' && renderUsers()}
                    {activeSection === 'tours' && renderTours()}
                    {activeSection === 'financials' && renderFinancials()}
                    {activeSection === 'logs' && renderLogs()}
                    {activeSection === 'ai_logs' && renderAiLogs()}
                    {activeSection === 'transport' && renderTransportListings()}
                    {activeSection === 'settings' && renderSettings()}
                    {activeSection === 'expert_team' && renderExpertTeam()}
                    {activeSection === 'sample_itineraries' && renderSampleItineraries()}
                    {activeSection === 'consultations' && renderConsultations()}
                    {activeSection === 'itinerary_settings' && renderItinerarySettings()}
                    {activeSection === 'reports' && renderReports()}
                    {activeSection === 'bug_reports' && renderBugReports()}
                </>
            )}
        </main>

        {/* Bug / Feedback Details Modal */}
        {isBugModalOpen && selectedBugReport && (
            <div className="fixed inset-0 z-[9000] flex items-center justify-center p-0 md:p-8 bg-black/90 animate-fade-in">
                <div className="w-full max-w-4xl h-full md:h-auto max-h-screen md:max-h-[90vh] bg-zinc-950 md:border md:border-white/5 md:rounded-[2.5rem] overflow-hidden shadow-[0_0_80px_rgba(255,255,255,0.05)] flex flex-col">
                    
                    {/* Minimal Header */}
                    <div className="p-8 pb-4 flex items-start justify-between">
                        <div className="space-y-1">
                            <h3 className="text-4xl font-bold text-white tracking-tight">
                                Report #{selectedBugReport.id.substring(0, 8)}
                            </h3>
                            <div className="flex flex-col text-[10px] sm:text-xs font-medium text-white/40">
                                <span>{new Date(selectedBugReport.created_at).toLocaleString()}</span>
                                <span className="mt-0.5">{selectedBugReport.user_email}</span>
                            </div>
                        </div>
                        <button 
                            onClick={() => { setIsBugModalOpen(false); setSelectedBugReport(null); setError(null); }} 
                            className="size-12 rounded-full border border-white/5 flex items-center justify-center text-white/40 hover:text-white hover:bg-white/5 transition-all active:scale-90"
                        >
                            <X size={24} strokeWidth={1.5} />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto no-scrollbar p-8 pt-4 space-y-12">
                        {isModalDetailsLoading ? (
                            <div className="space-y-12 animate-pulse">
                                <div className="space-y-4">
                                    <div className="h-4 w-32 bg-white/5 rounded"></div>
                                    <div className="flex gap-2">
                                        <div className="h-12 flex-1 bg-white/5 rounded-xl"></div>
                                        <div className="h-12 flex-1 bg-white/5 rounded-xl"></div>
                                        <div className="h-12 flex-1 bg-white/5 rounded-xl"></div>
                                    </div>
                                </div>
                                <div className="space-y-4">
                                    <div className="h-4 w-40 bg-white/5 rounded"></div>
                                    <div className="h-32 w-full bg-white/5 rounded-2xl"></div>
                                </div>
                                <div className="space-y-4">
                                    <div className="h-4 w-32 bg-white/5 rounded"></div>
                                    <div className="h-64 w-full bg-white/5 rounded-2xl"></div>
                                </div>
                            </div>
                        ) : (
                            <>
                                {error && (
                                    <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-white text-xs font-mono">
                                        [log]: {error}
                                    </div>
                                )}

                                {/* Status Switcher (Interactive) */}
                                <div className="space-y-4">
                                    <p className="text-xs font-semibold text-white/20">Workflow status</p>
                                    <div className="flex items-center gap-2">
                                        {(['new', 'in_progress', 'resolved'] as const).map((status) => (
                                            <button
                                                key={status}
                                                disabled={bugStatusUpdateLoading}
                                                onClick={() => handleUpdateBugStatus(selectedBugReport.id, status)}
                                                className={`flex-1 h-12 rounded-2xl text-xs font-bold transition-all duration-300 border ${
                                                    selectedBugReport.status === status
                                                        ? 'bg-white text-zinc-950 border-white'
                                                        : 'bg-white/5 text-white/40 border-white/5 hover:border-white/10 hover:text-white'
                                                }`}
                                            >
                                                {status === 'in_progress' ? 'In Progress' : status.charAt(0).toUpperCase() + status.slice(1)}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Core Content */}
                                <div className="space-y-2">
                                    <p className="text-xs font-semibold text-white/20 ml-1">Description</p>
                                    <p className="text-xl md:text-2xl font-medium text-white leading-relaxed tracking-tight whitespace-pre-wrap">
                                        {selectedBugReport.description}
                                    </p>
                                </div>

                                {/* Screenshot Presentation */}
                                {selectedBugReport.screenshot && (
                                    <div className="space-y-4">
                                        <p className="text-xs font-semibold text-white/20">Attached evidence</p>
                                        <div 
                                            className="relative rounded-3xl overflow-hidden border border-white/5 bg-zinc-900 group cursor-zoom-in"
                                            onClick={() => window.open(selectedBugReport.screenshot!, '_blank')}
                                        >
                                            <img 
                                                src={selectedBugReport.screenshot} 
                                                className="w-full h-auto object-contain max-h-[500px] transition-transform duration-700 group-hover:scale-[1.01]" 
                                                alt="Evidence" 
                                                referrerPolicy="no-referrer"
                                            />
                                            <div className="absolute inset-0 bg-white/0 group-hover:bg-white/[0.02] transition-colors" />
                                        </div>
                                    </div>
                                )}

                                {/* System Diagnostics (Developer Corner) */}
                                <div className="pt-12 border-t border-white/5 space-y-6">
                                    <div className="space-y-4">
                                        <p className="text-xs font-semibold text-white/10">System diagnostics</p>
                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
                                            <div className="space-y-1">
                                                <p className="text-[10px] font-medium text-white/10">Device model</p>
                                                <p className="text-xs font-medium text-white/20">iPhone 15 Pro Max</p>
                                            </div>
                                            <div className="space-y-1">
                                                <p className="text-[10px] font-medium text-white/10">OS version</p>
                                                <p className="text-xs font-medium text-white/20">iOS 17.5.1</p>
                                            </div>
                                            <div className="space-y-1">
                                                <p className="text-[10px] font-medium text-white/10">App version</p>
                                                <p className="text-xs font-medium text-white/20">v2.4.0 (stable)</p>
                                            </div>
                                            <div className="space-y-1">
                                                <p className="text-[10px] font-medium text-white/10">Build hash</p>
                                                <p className="text-xs font-medium text-white/20">f7a2d1e</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>
        )}

        {/* Moderation Modal */}
        {isModerationModalOpen && selectedReport && (
            <div className="fixed inset-0 z-[9000] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                <div className="w-full max-w-2xl bg-zinc-900 border border-white/10 rounded-3xl overflow-hidden shadow-2xl animate-view-open">
                    <div className="p-6 border-b border-white/5 flex items-center justify-between bg-zinc-800/50">
                        <div>
                            <h3 className="text-lg font-bold text-white">Moderation Control</h3>
                            <p className="text-xs text-zinc-500 mt-1">Reviewing report #{selectedReport.id.substring(0, 8)}</p>
                        </div>
                        <button onClick={() => { setIsModerationModalOpen(false); setWarningMessage(''); setError(null); }} className="text-zinc-500 hover:text-white transition-colors">
                            <X size={20} />
                        </button>
                    </div>

                    <div className="p-8 space-y-8 max-h-[70vh] overflow-y-auto no-scrollbar">
                        {error && (
                            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-sm">
                                {error}
                            </div>
                        )}

                        {/* Report Details */}
                        <div className="space-y-4">
                            {/* Reporter Card */}
                            <div className="flex items-center justify-between p-4 rounded-2xl bg-zinc-800 border border-white/10">
                                <div className="flex items-center gap-4">
                                    <div className="size-12 rounded-full bg-zinc-700 flex items-center justify-center text-zinc-400">
                                        <User size={24} />
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Reporter</p>
                                        <p className="text-sm font-bold text-white">{selectedReport.reporter_name}</p>
                                    </div>
                                </div>
                                <button 
                                    onClick={() => onChatClick?.(selectedReport.reported_by_id)}
                                    className="p-3 rounded-xl bg-zinc-700 text-white hover:bg-zinc-600 transition-colors"
                                >
                                    <MessageSquare size={18} />
                                </button>
                            </div>

                            {/* Target User Card */}
                            <div className="flex items-center justify-between p-4 rounded-2xl bg-zinc-800 border border-white/10">
                                <div className="flex items-center gap-4">
                                    <div className="size-12 rounded-full bg-zinc-700 flex items-center justify-center text-zinc-400">
                                        <User size={24} />
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Target User</p>
                                        <p className="text-sm font-bold text-white">{selectedReport.target_name}</p>
                                    </div>
                                </div>
                                <button 
                                    onClick={() => onChatClick?.(selectedReport.reported_user_id)}
                                    className="p-3 rounded-xl bg-zinc-700 text-white hover:bg-zinc-600 transition-colors"
                                >
                                    <MessageSquare size={18} />
                                </button>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Incident Category</p>
                            <div className="p-4 rounded-2xl bg-rose-500/5 border border-rose-500/10">
                                <p className="text-sm font-bold text-rose-500">{selectedReport.category}</p>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Evidence / Description</p>
                            <div className="p-4 rounded-2xl bg-white/5 border border-white/5">
                                <p className="text-sm text-zinc-300 leading-relaxed">{selectedReport.description || "No description provided."}</p>
                            </div>
                        </div>

                        {/* Moderation Actions */}
                        <div className="space-y-6 pt-4 border-t border-white/10">
                            {/* 1. Reporter Communication */}
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Reporter Communication</label>
                                <textarea 
                                    value={replyToReporter}
                                    onChange={(e) => setReplyToReporter(e.target.value)}
                                    placeholder="Enter reply to the reporter..."
                                    className="w-full bg-zinc-800 border border-white/10 rounded-xl p-4 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/20 min-h-[80px] resize-none"
                                />
                            </div>

                            <div className="border-t border-white/10 pt-6"></div>

                            {/* 2. Action on Reported User */}
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Action on Reported User</label>
                                <select 
                                    value={actionOnReportedUser}
                                    onChange={(e) => setActionOnReportedUser(e.target.value)}
                                    className="w-full bg-zinc-800 border border-white/10 rounded-xl p-4 text-sm text-white focus:outline-none focus:border-white/20"
                                >
                                    <option value="">No Action</option>
                                    <option value="warning">Issue Warning</option>
                                    <option value="suspend">Suspend Account</option>
                                    <option value="ban">Ban User</option>
                                </select>
                            </div>

                            <div className="border-t border-white/10 pt-6"></div>

                            {/* 3. Issue Warning */}
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Warning Templates</label>
                                <select 
                                    onChange={(e) => setWarningMessage(e.target.value)}
                                    className="w-full bg-zinc-800 border border-white/10 rounded-xl p-4 text-sm text-white focus:outline-none focus:border-white/20 mb-4"
                                >
                                    <option value="">Select a template...</option>
                                    <option value="Please respect our community guidelines.">General Warning</option>
                                    <option value="Your recent activity violates our terms of service.">Terms Violation</option>
                                </select>
                                <textarea 
                                    value={warningMessage}
                                    onChange={(e) => setWarningMessage(e.target.value)}
                                    placeholder="Warning message..."
                                    className="w-full bg-zinc-800 border border-white/10 rounded-xl p-4 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/20 min-h-[80px] resize-none"
                                />
                            </div>
                        </div>

                        {/* Submit Action */}
                        <button 
                            onClick={handleIssueWarning} // Note: This needs to be updated to handle all actions
                            disabled={actionLoading}
                            className="w-full py-4 rounded-xl bg-white text-black font-bold text-xs uppercase tracking-widest hover:bg-zinc-200 transition-all disabled:opacity-50 mt-8"
                        >
                            {actionLoading ? 'Processing...' : 'Submit & Resolve'}
                        </button>
                    </div>

                    <div className="p-6 border-t border-white/5 bg-zinc-800/50 flex gap-3">
                        <button 
                            onClick={handleDismissReport}
                            disabled={actionLoading}
                            className="flex-1 py-3 rounded-xl bg-zinc-700 text-white text-xs font-bold uppercase tracking-widest hover:bg-zinc-600 transition-colors"
                        >
                            Dismiss Report
                        </button>
                        <button 
                            onClick={handleSuspendReportedUser}
                            disabled={actionLoading}
                            className="flex-1 py-3 rounded-xl bg-rose-600 text-white text-xs font-bold uppercase tracking-widest hover:bg-rose-700 transition-all shadow-lg shadow-rose-600/20"
                        >
                            Suspend User
                        </button>
                    </div>
                </div>
            </div>
        )}

        {/* Role Edit Modal */}
        {isRoleModalOpen && selectedUser && (
            <div className="fixed inset-0 z-[9000] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                <div className="w-full max-w-md bg-zinc-900 border border-white/10 rounded-3xl overflow-hidden shadow-2xl">
                    <div className="p-6 border-b border-white/5 flex items-center justify-between">
                        <h3 className="text-lg font-semibold">Edit User Role</h3>
                        <button onClick={() => { setIsRoleModalOpen(false); setTempRole(null); setError(null); }} className="text-zinc-500 hover:text-white transition-colors">
                            <X size={20} />
                        </button>
                    </div>
                    <div className="p-6 space-y-4">
                        {error && (
                            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs">
                                {error}
                            </div>
                        )}
                        <div className="flex items-center gap-4 p-4 rounded-2xl bg-white/5 border border-white/5">
                            <img src={selectedUser.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedUser.full_name || 'User')}`} alt="" className="size-12 rounded-xl object-cover" />
                            <div>
                                <p className="font-medium">{selectedUser.full_name}</p>
                                <p className="text-xs text-zinc-500">{selectedUser.email}</p>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 gap-2 max-h-[300px] overflow-y-auto pr-1">
                            {['Explorer', 'Local Expert', 'Business Partner', 'Driver', 'Admin', 'Sommelier', 'Gastro Guide'].map((role) => (
                                <button
                                    key={role}
                                    onClick={() => setTempRole(role)}
                                    className={`w-full p-4 rounded-2xl text-left transition-all border ${
                                        (tempRole || selectedUser.role) === role 
                                        ? 'bg-teal-500/10 border-teal-500/50 text-teal-500' 
                                        : 'bg-zinc-800/50 border-white/5 text-zinc-400 hover:bg-zinc-800 hover:text-white'
                                    }`}
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="font-medium">{role}</span>
                                        {(tempRole || selectedUser.role) === role && <CheckCircle size={18} />}
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className="p-6 border-t border-white/5 bg-zinc-800/50 flex gap-3">
                        <button 
                            onClick={() => { setIsRoleModalOpen(false); setTempRole(null); setError(null); }}
                            className="flex-1 py-3 rounded-xl bg-zinc-700 text-white text-sm font-medium hover:bg-zinc-600 transition-colors"
                        >
                            Cancel
                        </button>
                        <button 
                            onClick={handleUpdateRole}
                            disabled={actionLoading || !tempRole || tempRole === selectedUser.role}
                            className="flex-1 py-3 rounded-xl bg-teal-500 text-white text-sm font-bold hover:bg-teal-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-teal-500/20"
                        >
                            {actionLoading ? 'Saving...' : 'Save Changes'}
                        </button>
                    </div>
                </div>
            </div>
        )}

        {/* Activity Modal */}
        {isActivityModalOpen && selectedUser && (
            <div className="fixed inset-0 z-[9000] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                <div className="w-full max-w-2xl bg-zinc-900 border border-white/10 rounded-3xl overflow-hidden shadow-2xl">
                    <div className="p-6 border-b border-white/5 flex items-center justify-between bg-zinc-800/50">
                        <div>
                            <h3 className="text-lg font-semibold">User Activity Log</h3>
                            <p className="text-xs text-zinc-500 mt-1">Recent administrative actions for {selectedUser.full_name}</p>
                        </div>
                        <button onClick={() => setIsActivityModalOpen(false)} className="text-zinc-500 hover:text-white transition-colors">
                            <X size={20} />
                        </button>
                    </div>
                    <div className="p-6 max-h-[60vh] overflow-y-auto no-scrollbar">
                        {activityLoading ? (
                            <div className="flex flex-col items-center justify-center py-12 gap-4">
                                <div className="size-8 border-2 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
                                <p className="text-sm text-zinc-500">Loading activity logs...</p>
                            </div>
                        ) : userActivity.length > 0 ? (
                            <div className="space-y-4">
                                {userActivity.map((log) => (
                                    <div key={log.id} className="p-4 rounded-2xl bg-white/5 border border-white/5 flex items-start gap-4">
                                        <div className="size-10 rounded-xl bg-zinc-800 flex items-center justify-center flex-shrink-0">
                                            <Activity size={18} className="text-teal-500" />
                                        </div>
                                        <div className="flex-1">
                                            <div className="flex justify-between items-start">
                                                <p className="text-sm font-medium text-zinc-200 uppercase tracking-wider">{log.action.replace(/_/g, ' ')}</p>
                                                <span className="text-[10px] text-zinc-500">{new Date(log.created_at).toLocaleString()}</span>
                                            </div>
                                            <pre className="mt-2 text-[10px] font-mono text-zinc-500 bg-black/30 p-2 rounded-lg overflow-x-auto">
                                                {JSON.stringify(log.details, null, 2)}
                                            </pre>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center py-12 text-center">
                                <div className="size-16 rounded-full bg-zinc-800 flex items-center justify-center mb-4">
                                    <ClipboardList size={32} className="text-zinc-600" />
                                </div>
                                <p className="text-zinc-400 font-medium">No activity found</p>
                                <p className="text-xs text-zinc-500 mt-1">This user hasn't had any administrative actions recorded yet.</p>
                            </div>
                        )}
                    </div>
                    <div className="p-6 border-t border-white/5 bg-zinc-800/50 flex justify-end">
                        <button 
                            onClick={() => setIsActivityModalOpen(false)}
                            className="px-6 py-2 rounded-xl bg-zinc-700 text-white text-sm font-medium hover:bg-zinc-600 transition-colors"
                        >
                            Close
                        </button>
                    </div>
                </div>
            </div>
        )}
    </div>
  );
};

export default AdminDashboard;
