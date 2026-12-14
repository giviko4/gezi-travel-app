
import React, { useState, useEffect } from 'react';
import { Booking } from '../types';
import { supabase } from '../supabase';

interface CompanyDriverDashboardProps {
  profileName: string;
  driverId: string;
  companyId?: string;
  onLogout: () => void;
}

type Tab = 'schedule' | 'active_job' | 'vehicle' | 'performance';

const CompanyDriverDashboard: React.FC<CompanyDriverDashboardProps> = ({ profileName, driverId, companyId, onLogout }) => {
  const [activeTab, setActiveTab] = useState<Tab>('schedule');
  const [isOnline, setIsOnline] = useState(false);
  const [assignedVehicle, setAssignedVehicle] = useState<any>(null);
  const [myJobs, setMyJobs] = useState<Booking[]>([]);
  
  // Mock Fetch
  useEffect(() => {
      // Simulate data fetching
      setAssignedVehicle({
          model: 'Mercedes V-Class',
          plate: 'GG-777-WP',
          status: 'Good Condition'
      });

      setMyJobs([
          { id: 'j1', title: 'Airport Transfer', date: '2024-06-15', time: '14:00', meetingPoint: 'TBS Airport', status: 'CONFIRMED', guests: 3, notes: 'VIP Guest', amount: 0, image: '' },
          { id: 'j2', title: 'City Tour', date: '2024-06-16', time: '10:00', meetingPoint: 'Marriott Hotel', status: 'PENDING', guests: 2, amount: 0, image: '' }
      ]);
  }, []);

  const handleStatusUpdate = (jobId: string, newStatus: any) => {
      setMyJobs(prev => prev.map(j => j.id === jobId ? { ...j, status: newStatus } : j));
  };

  const renderSchedule = () => (
      <div className="space-y-6 animate-view-open">
          <div className="flex justify-between items-center">
              <h2 className="text-xl font-black text-white">My Schedule</h2>
              <div className={`px-3 py-1 rounded-full border flex items-center gap-2 ${isOnline ? 'bg-green-500/10 border-green-500/20 text-green-500' : 'bg-zinc-800 border-zinc-700 text-zinc-500'}`}>
                  <div className={`size-2 rounded-full ${isOnline ? 'bg-green-500 animate-pulse' : 'bg-zinc-500'}`}></div>
                  <button onClick={() => setIsOnline(!isOnline)} className="text-[10px] font-black uppercase tracking-widest">
                      {isOnline ? 'On Duty' : 'Off Duty'}
                  </button>
              </div>
          </div>

          <div className="space-y-4">
              {myJobs.length === 0 ? (
                  <div className="py-20 text-center border-2 border-dashed border-zinc-800 rounded-3xl">
                      <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest">No assigned jobs</p>
                  </div>
              ) : (
                  myJobs.map(job => (
                      <div key={job.id} className="bg-surface-dark border border-white/5 p-5 rounded-3xl relative overflow-hidden group">
                          {job.status === 'PENDING' && <div className="absolute top-0 right-0 w-1.5 h-full bg-orange-500"></div>}
                          
                          <div className="flex justify-between items-start mb-4">
                              <div>
                                  <h4 className="font-bold text-white text-sm">{job.title}</h4>
                                  <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mt-1">
                                      {job.date} • {job.time}
                                  </p>
                              </div>
                              <span className={`px-2 py-1 rounded text-[9px] font-black uppercase tracking-widest ${
                                  job.status === 'PENDING' ? 'bg-orange-500/10 text-orange-500' : 
                                  job.status === 'CONFIRMED' ? 'bg-blue-500/10 text-blue-500' : 
                                  'bg-accent-green/10 text-accent-green'
                              }`}>
                                  {job.status}
                              </span>
                          </div>

                          <div className="bg-zinc-900/50 p-3 rounded-xl border border-white/5 mb-4">
                              <div className="flex items-center gap-2 text-zinc-400 mb-1">
                                  <span className="material-symbols-outlined text-sm">pin_drop</span>
                                  <p className="text-xs font-bold">{job.meetingPoint}</p>
                              </div>
                              {job.notes && (
                                  <div className="flex items-center gap-2 text-accent-gold mt-2">
                                      <span className="material-symbols-outlined text-sm">info</span>
                                      <p className="text-[10px] font-bold uppercase tracking-wider">{job.notes}</p>
                                  </div>
                              )}
                          </div>

                          {job.status === 'PENDING' ? (
                              <div className="grid grid-cols-2 gap-3">
                                  <button onClick={() => handleStatusUpdate(job.id, 'DECLINED')} className="h-10 bg-zinc-800 rounded-xl text-[10px] font-black uppercase tracking-widest text-zinc-400 hover:text-white">Decline</button>
                                  <button onClick={() => handleStatusUpdate(job.id, 'CONFIRMED')} className="h-10 bg-primary text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-primary/20">Accept</button>
                              </div>
                          ) : (
                              <button className="w-full h-12 bg-zinc-800 rounded-xl text-[10px] font-black uppercase tracking-widest text-white hover:bg-zinc-700 flex items-center justify-center gap-2">
                                  <span className="material-symbols-outlined text-sm">navigation</span>
                                  Start Navigation
                              </button>
                          )}
                      </div>
                  ))
              )}
          </div>
      </div>
  );

  const renderVehicle = () => (
      <div className="space-y-6 animate-view-open">
          <h2 className="text-xl font-black text-white">Assigned Vehicle</h2>
          
          {assignedVehicle ? (
              <div className="bg-surface-dark border border-white/5 p-6 rounded-[2.5rem]">
                  <div className="size-24 bg-zinc-900 rounded-full border border-white/5 flex items-center justify-center mx-auto mb-6">
                      <span className="material-symbols-outlined text-5xl text-zinc-600">directions_car</span>
                  </div>
                  <div className="text-center mb-8">
                      <h3 className="text-2xl font-black text-white">{assignedVehicle.model}</h3>
                      <p className="text-sm text-zinc-500 font-mono mt-1 bg-black/30 px-3 py-1 rounded-lg inline-block">{assignedVehicle.plate}</p>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 mb-6">
                      <div className="bg-zinc-900/50 p-4 rounded-2xl border border-white/5 text-center">
                          <p className="text-[9px] font-black text-zinc-600 uppercase tracking-widest mb-1">Status</p>
                          <p className="text-accent-green font-bold text-sm">Operational</p>
                      </div>
                      <div className="bg-zinc-900/50 p-4 rounded-2xl border border-white/5 text-center">
                          <p className="text-[9px] font-black text-zinc-600 uppercase tracking-widest mb-1">Cleanliness</p>
                          <p className="text-white font-bold text-sm">Checked</p>
                      </div>
                  </div>

                  <button className="w-full py-4 bg-zinc-800 rounded-2xl text-[10px] font-black uppercase tracking-widest text-zinc-400 hover:text-white transition-colors">
                      Report Issue
                  </button>
              </div>
          ) : (
              <div className="py-20 text-center border-2 border-dashed border-zinc-800 rounded-3xl">
                  <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest">No vehicle assigned</p>
                  <p className="text-[10px] text-zinc-600 mt-2">Contact your company admin</p>
              </div>
          )}
      </div>
  );

  return (
    <div className="bg-background-dark min-h-screen text-white font-sans flex flex-col pb-24">
        {/* Header */}
        <header className="pt-12 px-6 pb-6 sticky top-0 z-40 glass-effect border-b border-white/5">
            <div className="flex items-center gap-4">
                <div className="size-12 rounded-2xl bg-zinc-800 border border-white/10 overflow-hidden flex items-center justify-center shadow-lg">
                    <span className="material-symbols-outlined text-zinc-500 text-2xl">badge</span>
                </div>
                <div>
                    <p className="text-[9px] font-black uppercase tracking-widest text-zinc-500 mb-0.5">Company Driver</p>
                    <h1 className="text-lg font-black text-white leading-tight">{profileName || 'Driver'}</h1>
                </div>
            </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-6 pt-6 overflow-y-auto no-scrollbar">
            {activeTab === 'schedule' && renderSchedule()}
            {activeTab === 'vehicle' && renderVehicle()}
            {activeTab === 'performance' && (
                <div className="text-center py-20 animate-view-open">
                    <div className="size-20 bg-zinc-800 rounded-full flex items-center justify-center mx-auto mb-4">
                        <span className="material-symbols-outlined text-3xl text-zinc-500">insights</span>
                    </div>
                    <h3 className="text-lg font-bold text-white">Performance Stats</h3>
                    <p className="text-xs text-zinc-500 mt-2">Rating: 5.0 • Completion: 100%</p>
                </div>
            )}
        </main>

        {/* Bottom Navigation */}
        <nav className="fixed bottom-0 left-0 right-0 z-[110] bg-background-dark pb-6 pt-4 px-4 rounded-t-[2.5rem] border-t border-white/5 shadow-[0_-10px_40px_rgba(0,0,0,0.6),inset_0_1px_0_0_rgba(255,255,255,0.1)]">
            <div className="max-w-md mx-auto flex justify-between items-center relative">
                {[
                    { id: 'schedule', icon: 'calendar_month', label: 'My Jobs' },
                    { id: 'vehicle', icon: 'directions_car', label: 'Vehicle' },
                    { id: 'performance', icon: 'trending_up', label: 'Stats' },
                    { id: 'logout', icon: 'logout', label: 'Exit' }
                ].map(item => (
                    <button
                        key={item.id}
                        onClick={() => item.id === 'logout' ? onLogout() : setActiveTab(item.id as Tab)}
                        className={`relative flex flex-col items-center gap-1 transition-all duration-300 flex-1 ${
                            activeTab === item.id 
                            ? 'text-primary' 
                            : 'text-zinc-500 hover:text-zinc-300'
                        }`}
                    >
                        <span className={`material-symbols-outlined text-[26px] transition-transform duration-300 ${activeTab === item.id ? 'fill-1' : ''}`}>
                            {item.icon}
                        </span>
                        <span className={`text-[9px] font-bold uppercase tracking-widest transition-opacity duration-300 ${activeTab === item.id ? 'opacity-100' : 'opacity-70'}`}>
                            {item.label}
                        </span>
                    </button>
                ))}
            </div>
        </nav>
    </div>
  );
};

export default CompanyDriverDashboard;
