import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { CompanyDriverConnection, ExtendedProfile } from '../types';
import AllCompaniesView from './AllCompaniesView';

interface PartnerNetworkViewProps {
  driverId: string;
  onChatClick: (companyId: string) => void;
}

const PartnerNetworkView: React.FC<PartnerNetworkViewProps> = ({ driverId, onChatClick }) => {
  const [activeTab, setActiveTab] = useState<'connected' | 'requests' | 'discover'>('connected');
  const [connections, setConnections] = useState<CompanyDriverConnection[]>([]);
  const [discoverCompanies, setDiscoverCompanies] = useState<ExtendedProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllCompanies, setShowAllCompanies] = useState(false);

  useEffect(() => {
    fetchConnections();
    
    const channel = supabase.channel(`driver-network-${driverId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'company_driver_connections', filter: `driver_id=eq.${driverId}` }, () => {
          fetchConnections();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [driverId]);

  useEffect(() => {
      if (activeTab === 'discover') {
          fetchCompanies();
      }
  }, [activeTab]);

  const fetchConnections = async () => {
      const { data } = await supabase
        .from('company_driver_connections')
        .select('*, company:profiles!company_id(*)')
        .eq('driver_id', driverId);
      
      if (data) {
          setConnections(data);
      }
  };

  const fetchCompanies = async () => {
      setLoading(true);
      // Fetch ONLY real companies
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('business_category', 'Transport Company');
      
      if (data) {
          const connectedIds = connections.map(c => c.company_id);
          const filtered = data.filter((c: any) => !connectedIds.includes(c.id));
          setDiscoverCompanies(filtered);
      }
      setLoading(false);
  };

  const activeConnections = connections.filter(c => c.status === 'active');
  const pendingRequests = connections.filter(c => c.status === 'pending');

  const getFilteredList = () => {
      let list: any[] = [];
      if (activeTab === 'connected') list = activeConnections.map(c => ({ ...c.company, connectionId: c.id, status: 'Connected' }));
      else if (activeTab === 'requests') list = pendingRequests.map(c => ({ ...c.company, connectionId: c.id, status: c.initiated_by === 'company' ? 'Incoming Request' : 'Sent Request', isRequest: true }));
      else list = discoverCompanies.map(c => ({ ...c, status: 'Not Connected' }));

      return list.filter(item => 
          item.full_name?.toLowerCase().includes(searchQuery.toLowerCase())
      );
  };

  const listItems = getFilteredList();

  if (showAllCompanies) {
      return (
          <AllCompaniesView 
            onBack={() => setShowAllCompanies(false)} 
            onChatClick={onChatClick}
            currentUserId={driverId}
          />
      );
  }

  return (
    <div className="animate-view-open pb-32 pt-12 px-6">
        {/* --- HEADER --- */}
        <header className="flex justify-between items-center mb-8">
            <h1 className="text-4xl font-black text-white tracking-tight">Network</h1>
            <button 
                onClick={() => setActiveTab('discover')}
                className="bg-primary/20 hover:bg-primary/30 text-primary px-5 py-2.5 rounded-2xl font-black text-xs flex items-center gap-2 transition-all active:scale-95 border border-primary/20 shadow-lg shadow-primary/5"
            >
                <span className="material-symbols-outlined text-lg">storefront</span>
                Connect
            </button>
        </header>

        {/* --- TABS --- */}
        <div className="flex gap-8 border-b border-white/5 mb-8">
            {['Connected', 'Requests', 'Discover'].map(tab => {
                const key = tab.toLowerCase() as any;
                const isActive = activeTab === key;
                return (
                    <button 
                        key={key}
                        onClick={() => setActiveTab(key)}
                        className={`pb-3 text-sm font-black uppercase tracking-widest transition-all relative ${isActive ? 'text-primary' : 'text-zinc-600 hover:text-zinc-400'}`}
                    >
                        {tab}
                        {isActive && <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary rounded-full shadow-[0_-2px_10px_rgba(41,122,118,0.5)]"></div>}
                    </button>
                )
            })}
        </div>

        {/* --- SEARCH --- */}
        <div className="relative mb-8">
            <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-zinc-600">search</span>
            <input 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-14 bg-surface-dark border border-white/5 rounded-2xl pl-12 pr-4 text-white text-sm font-bold focus:ring-1 focus:ring-primary/50 outline-none transition-all placeholder:text-zinc-700"
                placeholder="Search companies..."
            />
        </div>

        {/* --- LIST CONTENT --- */}
        <div className="space-y-4">
            {listItems.length > 0 ? (
                listItems.map((item) => (
                        <div key={item.id} className="bg-surface-dark p-5 rounded-[2.5rem] border border-white/5 flex items-center gap-5 relative group hover:border-white/10 transition-all shadow-xl">
                            {/* Avatar */}
                            <div className="relative shrink-0">
                                <div className="size-16 rounded-2xl bg-zinc-800 flex items-center justify-center overflow-hidden border border-white/5 shadow-inner">
                                    {item.avatar_url ? (
                                        <img src={item.avatar_url} className="w-full h-full object-cover" alt={item.full_name} />
                                    ) : (
                                        <span className="material-symbols-outlined text-zinc-600 text-3xl">corporate_fare</span>
                                    )}
                                </div>
                            </div>

                            {/* Info */}
                            <div className="flex-1 min-w-0">
                                <h4 className="font-black text-white text-lg truncate leading-tight">{item.full_name || 'Logistics Co.'}</h4>
                                <div className="flex items-center gap-2 text-xs text-zinc-500 mt-1 font-bold">
                                    <span className="text-zinc-600">Transport Company</span>
                                </div>
                                <p className="text-[10px] font-black text-zinc-600 uppercase tracking-[0.2em] mt-2">
                                    {item.status}
                                </p>
                            </div>

                            {/* Actions */}
                            <div className="flex items-center gap-1">
                                <button 
                                    onClick={() => onChatClick(item.id)}
                                    className="size-11 rounded-2xl flex items-center justify-center text-zinc-500 hover:text-white hover:bg-white/5 transition-all active:scale-90"
                                >
                                    <span className="material-symbols-outlined text-2xl">chat_bubble</span>
                                </button>
                            </div>
                        </div>
                    ))
            ) : (
                <div className="py-20 text-center opacity-30">
                    <span className="material-symbols-outlined text-5xl mb-4">hub</span>
                    <p className="font-bold">No connections found</p>
                </div>
            )}
        </div>

        {/* --- VIEW ALL BUTTON --- */}
        <div className="mt-12 flex justify-center">
            <button 
                onClick={() => setShowAllCompanies(true)}
                className="px-10 py-4 rounded-full border border-zinc-800 text-zinc-600 text-[10px] font-black uppercase tracking-[0.3em] hover:bg-white/5 hover:text-white transition-all active:scale-95"
            >
                VIEW ALL COMPANIES
            </button>
        </div>
    </div>
  );
};

export default PartnerNetworkView;
