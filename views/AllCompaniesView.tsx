
import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { ExtendedProfile } from '../types';

interface AllCompaniesViewProps {
  onBack: () => void;
  onChatClick: (id: string) => void;
  currentUserId: string;
}

const AllCompaniesView: React.FC<AllCompaniesViewProps> = ({ onBack, onChatClick, currentUserId }) => {
  const [companies, setCompanies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilters, setActiveFilters] = useState<string[]>([]);

  useEffect(() => {
    fetchCompanies();
  }, []);

  const fetchCompanies = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, avatar_url, business_category, city, region, bio')
      .eq('business_category', 'Transport Company')
      .limit(50);
    
    // MOCK DATA FOR TESTING VISUALS
    const MOCK_COMPANIES = [
        {
            id: 'mock-comp-1',
            full_name: 'Georgian Logistics Group',
            avatar_url: 'https://images.unsplash.com/photo-1621929747188-0b4b8a308647?auto=format&fit=crop&q=80&w=200',
            rating: 4.9,
            vehicles: 145,
            region: 'Tbilisi HQ',
            tags: ['INTERNATIONAL', 'HEAVY LOAD', 'LOGISTICS']
        },
        {
            id: 'mock-comp-2',
            full_name: 'FastTrack Delivery',
            avatar_url: 'https://images.unsplash.com/photo-1580674684081-7617fbf3d745?auto=format&fit=crop&q=80&w=200',
            rating: 4.7,
            vehicles: 32,
            region: 'Batumi',
            tags: ['LAST MILE', 'EXPRESS']
        },
        {
            id: 'mock-comp-3',
            full_name: 'Silk Road Trans',
            avatar_url: 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&q=80&w=200',
            rating: 5.0,
            vehicles: 210,
            region: 'Nationwide',
            tags: ['FREIGHT', 'WAREHOUSING', 'COLD CHAIN']
        },
        {
            id: 'mock-comp-4',
            full_name: 'EcoMove Georgia',
            avatar_url: 'https://images.unsplash.com/photo-1532635241-17e820acc59f?auto=format&fit=crop&q=80&w=200',
            rating: 4.8,
            vehicles: 15,
            region: 'Kutaisi',
            tags: ['ECO-FRIENDLY', 'EV FLEET']
        }
    ];

    let finalCompanies = [...MOCK_COMPANIES];

    if (data && data.length > 0) {
        // Enriching real data with mock stats if needed
        const enriched = data.map((c: any, idx: number) => ({
            ...c,
            rating: c.rating || (4.0 + (idx % 10) / 10),
            vehicles: c.vehicles || (10 + (idx * 5)),
            region: c.region || (idx % 2 === 0 ? 'Tbilisi' : 'Batumi'),
            tags: c.tags || (idx % 2 === 0 ? ['TRANSPORT'] : ['LOGISTICS'])
        }));
        finalCompanies = [...enriched, ...MOCK_COMPANIES];
    }
    
    setCompanies(finalCompanies);
    setLoading(false);
  };

  const handleRequestPartnership = async (companyId: string) => {
      // Check if it's a mock ID
      if (companyId.startsWith('mock-')) {
          alert('Request sent to mock company (Simulation)');
          return;
      }

      const { error } = await supabase.from('company_driver_connections').insert({
          company_id: companyId,
          driver_id: currentUserId,
          status: 'pending',
          initiated_by: 'driver'
      });
      if (error) alert('Error sending request: ' + error.message);
      else alert('Partnership request sent!');
  };

  const filteredCompanies = companies.filter(c => 
    c.full_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-[200] bg-background-dark flex flex-col animate-view-open overflow-hidden">
        {/* --- HEADER --- */}
        <header className="pt-12 px-6 pb-4 flex items-center gap-4 shrink-0">
            <button 
                onClick={onBack}
                className="size-12 rounded-full bg-white/5 border border-white/5 flex items-center justify-center text-white active:scale-90 transition-all shadow-lg"
            >
                <span className="material-symbols-outlined text-2xl">arrow_back_ios_new</span>
            </button>
            <h1 className="text-2xl font-black text-white tracking-tight">All Companies</h1>
        </header>

        {/* --- SEARCH & FILTERS --- */}
        <div className="px-6 space-y-4 shrink-0 mt-4">
            <div className="relative group">
                <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500 group-focus-within:text-primary transition-colors">search</span>
                <input 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full h-14 bg-white/5 border border-white/5 rounded-2xl pl-12 pr-4 text-white text-sm font-bold focus:ring-1 focus:ring-primary/50 outline-none transition-all placeholder:text-zinc-600"
                    placeholder="Search by name or service..."
                />
            </div>

            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                {[
                    { id: 'rating', label: 'Rating', icon: 'expand_more' },
                    { id: 'region', label: 'Region', icon: 'expand_more' },
                    { id: 'fleet', label: 'Fleet Size', icon: 'expand_more' },
                    { id: 'services', label: 'Services', icon: 'expand_more' }
                ].map(filter => (
                    <button 
                        key={filter.id}
                        className="px-4 py-2 rounded-full border border-primary/20 bg-primary/5 text-primary text-[11px] font-black uppercase tracking-widest flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition-all"
                    >
                        {filter.label}
                        <span className="material-symbols-outlined text-sm">{filter.icon}</span>
                    </button>
                ))}
            </div>
        </div>

        {/* --- LIST CONTENT --- */}
        <main className="flex-1 overflow-y-auto no-scrollbar px-6 pt-6 pb-32 space-y-4">
            <div className="h-px bg-white/5 w-full mb-2 opacity-50"></div>
            
            {loading ? (
                <div className="flex justify-center py-20"><div className="size-8 border-2 border-primary border-t-transparent rounded-full animate-spin"></div></div>
            ) : filteredCompanies.length > 0 ? (
                filteredCompanies.map((company, idx) => (
                    <div key={company.id} className="bg-surface-dark border border-white/5 rounded-[2.2rem] p-6 shadow-2xl animate-view-open">
                        <div className="flex justify-between items-start mb-6">
                            <div className="flex items-center gap-4">
                                <div className="size-16 rounded-full bg-zinc-800 border-2 border-white/5 overflow-hidden flex items-center justify-center shrink-0 shadow-inner">
                                    {company.avatar_url ? (
                                        <img src={company.avatar_url} className="w-full h-full object-cover" />
                                    ) : (
                                        <span className="material-symbols-outlined text-zinc-600 text-3xl">corporate_fare</span>
                                    )}
                                </div>
                                <div>
                                    <h4 className="text-xl font-black text-white leading-tight">{company.full_name || 'Transport Ltd'}</h4>
                                    <p className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest mt-1">
                                        {company.region} • {company.vehicles} Vehicles
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-1 text-primary">
                                <span className="material-symbols-outlined text-sm fill-1">star</span>
                                <span className="text-sm font-black text-white">{company.rating?.toFixed(1)}</span>
                            </div>
                        </div>

                        {/* Tags */}
                        <div className="flex flex-wrap gap-2 mb-8">
                            {company.tags?.map((tag: string) => (
                                <span key={tag} className="px-3 py-1 bg-zinc-800/80 rounded-lg text-[9px] font-black text-zinc-400 uppercase tracking-[0.1em] border border-white/5">
                                    {tag}
                                </span>
                            ))}
                        </div>

                        {/* Actions */}
                        <div className="flex gap-3">
                            <button 
                                onClick={() => handleRequestPartnership(company.id)}
                                className="flex-1 h-14 bg-primary text-white rounded-full font-black text-xs uppercase tracking-[0.15em] shadow-lg shadow-primary/20 active:scale-95 transition-all hover:bg-primary/90"
                            >
                                Request Partnership
                            </button>
                            <button 
                                onClick={() => onChatClick(company.id)}
                                className="size-14 rounded-2xl bg-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white transition-all active:scale-90 border border-white/5"
                            >
                                <span className="material-symbols-outlined text-2xl">chat_bubble</span>
                            </button>
                        </div>
                    </div>
                ))
            ) : (
                <div className="py-20 text-center opacity-30">
                    <span className="material-symbols-outlined text-5xl mb-4">business</span>
                    <p className="font-bold">No companies found</p>
                </div>
            )}
        </main>
    </div>
  );
};

export default AllCompaniesView;
