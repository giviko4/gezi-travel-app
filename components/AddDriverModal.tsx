
import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { ExtendedProfile, CompanyDriverConnection } from '../types';

interface AddDriverModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (driverData: any) => void;
  existingConnections?: CompanyDriverConnection[];
}

const AddDriverModal: React.FC<AddDriverModalProps> = ({ isOpen, onClose, onSave, existingConnections = [] }) => {
  const [activeTab, setActiveTab] = useState<'list' | 'manual'>('list');
  const [drivers, setDrivers] = useState<ExtendedProfile[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [invitedIds, setInvitedIds] = useState<Set<string>>(new Set());

  // Manual Form State
  const [formData, setFormData] = useState({
    email: '',
    fullName: ''
  });

  useEffect(() => {
    if (isOpen && activeTab === 'list') {
        fetchDrivers();
    }
  }, [isOpen, activeTab]);

  const fetchDrivers = async () => {
      setIsLoading(true);
      // Fetch users who are Drivers and Individual (not companies)
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'Driver')
        .eq('driver_type', 'individual')
        .limit(50);

      if (data) {
          setDrivers(data as ExtendedProfile[]);
      }
      setIsLoading(false);
  };

  const handleInviteClick = async (driver: ExtendedProfile) => {
      // Optimistic UI update
      setInvitedIds(prev => new Set(prev).add(driver.id));
      
      // Trigger parent save
      onSave({ email: driver.email, id: driver.id });
  };

  const handleManualSubmit = () => {
      if(!formData.email) return;
      onSave(formData);
      onClose();
  };

  const filteredDrivers = drivers.filter(d => {
      const matchSearch = d.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          d.email?.toLowerCase().includes(searchQuery.toLowerCase());
      return matchSearch;
  });

  // Check if driver is already connected
  const isAlreadyConnected = (driverId: string) => {
      return existingConnections.some(c => c.driver_id === driverId);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[7000] bg-black/80 backdrop-blur-md flex items-center justify-center p-6 animate-view-open">
      <div className="bg-surface-dark border border-white/10 w-full max-w-md rounded-[2.5rem] p-6 shadow-2xl relative overflow-hidden flex flex-col max-h-[85vh]">
        
        {/* Header */}
        <div className="flex justify-between items-center mb-6 shrink-0">
            <div>
                <h3 className="text-xl font-black text-white">Find Drivers</h3>
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Expand your fleet</p>
            </div>
            <button onClick={onClose} className="size-8 rounded-full bg-white/5 flex items-center justify-center text-zinc-400 hover:text-white transition-all">
                <span className="material-symbols-outlined text-lg">close</span>
            </button>
        </div>

        {/* Tabs */}
        <div className="flex p-1 bg-zinc-900 rounded-xl mb-6 shrink-0 border border-white/5">
            <button 
                onClick={() => setActiveTab('list')}
                className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'list' ? 'bg-zinc-800 text-white shadow-md' : 'text-zinc-500 hover:text-zinc-300'}`}
            >
                Registered Drivers
            </button>
            <button 
                onClick={() => setActiveTab('manual')}
                className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'manual' ? 'bg-zinc-800 text-white shadow-md' : 'text-zinc-500 hover:text-zinc-300'}`}
            >
                Invite by Email
            </button>
        </div>

        {activeTab === 'list' ? (
            <>
                <div className="relative mb-4 shrink-0">
                    <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500">search</span>
                    <input 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full h-12 bg-zinc-900 border border-white/5 rounded-2xl pl-12 pr-4 text-white text-sm focus:ring-1 focus:ring-primary/50 outline-none transition-all placeholder:text-zinc-600"
                        placeholder="Search by name or email..."
                    />
                </div>

                <div className="flex-1 overflow-y-auto no-scrollbar space-y-3 pr-1">
                    {isLoading ? (
                        <div className="flex justify-center py-10">
                            <div className="size-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                        </div>
                    ) : filteredDrivers.length > 0 ? (
                        filteredDrivers.map(driver => {
                            const connected = isAlreadyConnected(driver.id);
                            const justInvited = invitedIds.has(driver.id);
                            
                            return (
                                <div key={driver.id} className="flex items-center gap-3 p-3 rounded-2xl bg-zinc-900/50 border border-white/5 hover:border-white/10 transition-colors">
                                    <div className="size-10 rounded-full bg-zinc-800 border border-white/5 overflow-hidden flex items-center justify-center shrink-0">
                                        {driver.avatar_url ? (
                                            <img src={driver.avatar_url} className="w-full h-full object-cover" />
                                        ) : (
                                            <span className="material-symbols-outlined text-zinc-500 text-lg">person</span>
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <h4 className="text-sm font-bold text-white truncate">{driver.full_name || 'Unknown User'}</h4>
                                        <p className="text-[10px] text-zinc-500 truncate">{driver.email}</p>
                                    </div>
                                    
                                    {connected ? (
                                        <span className="text-[9px] font-black text-accent-green uppercase tracking-wider px-3">Connected</span>
                                    ) : justInvited ? (
                                        <span className="text-[9px] font-black text-zinc-500 uppercase tracking-wider px-3">Sent</span>
                                    ) : (
                                        <button 
                                            onClick={() => handleInviteClick(driver)}
                                            className="size-8 rounded-xl bg-primary text-white flex items-center justify-center shadow-lg active:scale-90 transition-all hover:bg-primary/80"
                                        >
                                            <span className="material-symbols-outlined text-lg">add</span>
                                        </button>
                                    )}
                                </div>
                            );
                        })
                    ) : (
                        <div className="text-center py-10 opacity-50">
                            <span className="material-symbols-outlined text-4xl mb-2">person_search</span>
                            <p className="text-xs font-bold">No drivers found</p>
                        </div>
                    )}
                </div>
            </>
        ) : (
            <div className="space-y-4">
                <p className="text-xs text-zinc-400 leading-relaxed bg-zinc-900/50 p-4 rounded-2xl border border-white/5">
                    If the driver is not registered in the app yet, you can send an invitation to their email address.
                </p>
                <div className="space-y-2">
                    <label className="text-[9px] font-black uppercase tracking-widest text-zinc-500 ml-1">Email Address</label>
                    <input 
                        value={formData.email}
                        onChange={(e) => setFormData({...formData, email: e.target.value})}
                        className="w-full h-12 bg-zinc-900 border border-white/5 rounded-2xl px-4 text-white text-sm font-bold focus:ring-1 focus:ring-primary/50 outline-none transition-all placeholder:text-zinc-600"
                        placeholder="driver@example.com"
                    />
                </div>
                <button
                    onClick={handleManualSubmit}
                    disabled={!formData.email}
                    className="w-full h-14 bg-white text-black rounded-2xl font-black uppercase tracking-widest shadow-lg disabled:opacity-50 active:scale-95 transition-all mt-4"
                >
                    Send Invite
                </button>
            </div>
        )}
      </div>
    </div>
  );
};

export default AddDriverModal;
