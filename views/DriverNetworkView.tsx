
import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { CompanyDriverConnection, ExtendedProfile, DriverProfile } from '../types';

interface DriverNetworkViewProps {
  companyId: string;
  onChatClick: (driverId: string) => void;
  onInvite: () => void;
}

const DriverNetworkView: React.FC<DriverNetworkViewProps> = ({ companyId, onChatClick, onInvite }) => {
  const [activeTab, setActiveTab] = useState<'drivers' | 'requests' | 'discover'>('drivers');
  const [connections, setConnections] = useState<CompanyDriverConnection[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Real-time listener setup is handled by parent or previous implementation, 
  // but let's ensure we fetch initially.
  useEffect(() => {
    // Disabled because table company_driver_connections does not exist
    /*
    fetchConnections();
    const channel = supabase.channel(`company-network-${companyId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'company_driver_connections', filter: `company_id=eq.${companyId}` }, () => {
          fetchConnections();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
    */
  }, [companyId]);

  const fetchConnections = async () => {
      /*
      const { data } = await supabase
        .from('company_driver_connections')
        .select('*, driver:profiles!driver_id(*)')
        .eq('company_id', companyId);
      
      if (data) {
          // Fetch vehicle data for drivers
          const driverIds = data.map((c:any) => c.driver_id);
          const { data: vehicles } = await supabase.from('driver_profiles').select('*').in('id', driverIds);
          
          const enriched = data.map((c:any) => ({
              ...c,
              vehicle: vehicles?.find((v:any) => v.id === c.driver_id)
          }));
          setConnections(enriched);
      }
      */
  };

  const activeDrivers = connections.filter(c => c.status === 'active');
  const pendingRequests = connections.filter(c => c.status === 'pending');

  const filteredList = (activeTab === 'drivers' ? activeDrivers : activeTab === 'requests' ? pendingRequests : [])
    .filter(c => c.driver?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()));

  // Render Logic
  return (
    <div className="pt-12 pb-32 animate-view-open px-6">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
            <h1 className="text-3xl font-black text-white">Network</h1>
            <button 
                onClick={onInvite}
                className="bg-[#297a76] hover:bg-[#236864] text-white px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition-all shadow-lg shadow-[#297a76]/20 active:scale-95"
            >
                <span className="material-symbols-outlined text-lg">person_add</span>
                Invite
            </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-8 mb-6 border-b border-white/5 relative">
            {['My Drivers', 'Requests', 'Discover'].map((tab) => {
                const id = tab.toLowerCase().replace(' ', '_') === 'my_drivers' ? 'drivers' : tab.toLowerCase();
                const isActive = activeTab === id;
                return (
                    <button 
                        key={tab}
                        onClick={() => setActiveTab(id as any)} 
                        className={`pb-3 text-sm font-bold transition-all relative ${isActive ? 'text-[#297a76]' : 'text-zinc-500 hover:text-white'}`}
                    >
                        {tab}
                        {isActive && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#297a76] rounded-full"></div>}
                    </button>
                )
            })}
        </div>

        {/* Search */}
        <div className="relative mb-6">
            <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500">search</span>
            <input 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-12 bg-[#1C1C1E] border border-white/5 rounded-2xl pl-12 pr-4 text-white text-sm focus:ring-1 focus:ring-[#297a76]/50 outline-none transition-all placeholder:text-zinc-600 font-medium"
                placeholder="Search drivers in network..."
            />
        </div>

        {/* List Content */}
        <div className="space-y-3">
            {filteredList.length > 0 ? (
                filteredList.map((conn) => {
                    const vehicle = (conn as any).vehicle;
                    const isOnline = vehicle?.is_active; // Or use profile.last_seen_at logic
                    
                    return (
                        <div key={conn.id} className="bg-[#1C1C1E] p-4 rounded-3xl flex items-center gap-4 mb-3 border border-white/5 hover:border-white/10 transition-colors group cursor-pointer active:scale-[0.99]">
                            <div className="relative">
                                <div className="size-14 rounded-full bg-zinc-800 flex items-center justify-center overflow-hidden border border-white/5">
                                    {conn.driver?.avatar_url ? (
                                        <img src={conn.driver.avatar_url} className="w-full h-full object-cover" />
                                    ) : (
                                        <span className="material-symbols-outlined text-zinc-500 text-2xl">person</span>
                                    )}
                                </div>
                                <div className={`absolute bottom-0 right-0 size-3.5 border-2 border-[#1C1C1E] rounded-full ${isOnline ? 'bg-[#297a76]' : 'bg-zinc-500'}`}></div>
                            </div>
                            
                            <div className="flex-1 min-w-0">
                                <h4 className="text-white font-bold text-base truncate">{conn.driver?.full_name || 'Unknown Driver'}</h4>
                                <div className="flex items-center gap-2 text-zinc-500 text-xs mt-0.5">
                                    <span className="text-accent-gold flex items-center gap-0.5 font-bold">
                                        <span className="material-symbols-outlined text-[14px] fill-1">star</span> 
                                        4.9
                                    </span>
                                    <span className="text-zinc-600">•</span>
                                    <span className="truncate">{vehicle?.vehicle_type || 'Standard'} {vehicle?.vehicle_make ? `- ${vehicle.vehicle_make}` : ''}</span>
                                </div>
                                <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mt-1">
                                    {isOnline ? 'ACTIVE: TBILISI, CENTER' : 'LAST SEEN: 2H AGO'}
                                </p>
                            </div>
                            
                            <div className="flex items-center gap-1">
                                <button 
                                    onClick={(e) => { e.stopPropagation(); onChatClick(conn.driver_id); }}
                                    className="size-10 flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/5 transition-all"
                                >
                                    <span className="material-symbols-outlined">chat_bubble</span>
                                </button>
                                <button 
                                    className="size-10 flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/5 transition-all"
                                >
                                    <span className="material-symbols-outlined">more_vert</span>
                                </button>
                            </div>
                        </div>
                    );
                })
            ) : (
                <div className="py-20 text-center opacity-50">
                    <span className="material-symbols-outlined text-4xl mb-2 text-zinc-600">groups</span>
                    <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest">No drivers found</p>
                </div>
            )}
        </div>

        {/* View All Button */}
        {activeTab === 'drivers' && filteredList.length > 5 && (
            <div className="mt-8 flex justify-center">
                <button className="px-8 py-3 rounded-full border border-[#297a76] text-[#297a76] text-[10px] font-black uppercase tracking-widest hover:bg-[#297a76]/10 transition-colors">
                    View All Network
                </button>
            </div>
        )}
    </div>
  );
};

export default DriverNetworkView;
