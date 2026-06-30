import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, MessageCircle } from 'lucide-react';
import { supabase } from '../supabase';
import { useExchangeRate } from '../src/hooks/useExchangeRate';

interface Expert {
  id: string;
  name: string;
  role: string;
  specialization: string;
  image: string;
}

const EXPERTS: Expert[] = [
  {
    id: '1',
    name: 'Marcello Rossi',
    role: 'Sommelier',
    specialization: 'Wine Regions',
    image: 'https://images.unsplash.com/photo-1599566150163-29194dcaad36?auto=format&fit=crop&q=80&w=200&h=200'
  },
  {
    id: '2',
    name: 'Nina Tskhadadze',
    role: 'Guide',
    specialization: 'Historical Routes',
    image: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=200&h=200'
  },
  {
    id: '3',
    name: 'Giorgi Kapanadze',
    role: 'Chef',
    specialization: 'Gourmet Tours',
    image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=200&h=200'
  }
];

interface ExpertDiscoveryProps {
  onBack: () => void;
  onMessageExpert: (id: string) => void;
}

const ExpertDiscovery: React.FC<ExpertDiscoveryProps> = ({ onBack, onMessageExpert }) => {
  const [experts, setExperts] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const { convertPrice, currencySymbol, currency } = useExchangeRate();

  React.useEffect(() => {
    const fetchExperts = async () => {
      const { data } = await supabase
        .from('profiles')
        .select('id, full_name, role, avatar_url, base_clients_count, hourly_rate')
        .in('role', ['Sommelier', 'Local Expert', 'Gastro Guide'])
        .limit(10);
      
      if (data) {
        setExperts(data.map(d => ({
            id: d.id,
            name: d.full_name,
            role: d.role,
            specialization: d.role === 'Sommelier' ? 'Wine Regions' : 'Historical Routes',
            image: d.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(d.full_name || 'Expert')}&background=random&color=fff`,
            base_clients_count: d.base_clients_count,
            hourly_rate: d.hourly_rate
        })));
      }
      setLoading(false);
    };
    fetchExperts();
  }, []);

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className="p-6 pt-12 min-h-screen bg-zinc-50 dark:bg-black"
    >
      <button onClick={onBack} className="mb-8 text-zinc-500 hover:text-zinc-900 dark:hover:text-white">
        <span className="material-symbols-outlined">arrow_back</span>
      </button>

      <h1 className="text-3xl font-black text-zinc-900 dark:text-white mb-8">Expert Discovery</h1>
      
      <div className="space-y-4">
        {loading ? (
            <p className="text-zinc-500 text-center py-10 font-bold uppercase tracking-widest text-[10px]">Loading Experts...</p>
        ) : experts.length > 0 ? (
          experts.map(expert => (
            <div key={expert.id} className="bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-zinc-200 dark:border-white/5 flex items-center gap-4 shadow-sm">
              <img src={expert.image} alt={expert.name} className="size-16 rounded-full object-cover" referrerPolicy="no-referrer" />
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-bold text-zinc-900 dark:text-white">{expert.name}</h3>
                  <span className="bg-primary/10 text-primary text-[10px] font-bold px-2 py-0.5 rounded-full uppercase italic">
                    {expert.base_clients_count || 0} Clients
                  </span>
                  {expert.hourly_rate > 0 && (
                    <span className="bg-emerald-500/10 text-emerald-500 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">
                      {currency === 'GEL' 
                        ? `${currencySymbol}${convertPrice(expert.hourly_rate).toFixed(0)}/hr`
                        : `${currencySymbol}${convertPrice(expert.hourly_rate).toFixed(0)}/hr (Approx)`
                      }
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-zinc-500 mb-2 font-black uppercase tracking-widest">{expert.role}</p>
                <button 
                  onClick={() => onMessageExpert(expert.id)}
                  className="text-xs font-bold text-primary flex items-center gap-1 hover:underline"
                >
                  <MessageCircle size={14} />
                  Message {expert.name.split(' ')[0]}
                </button>
              </div>
            </div>
          ))
        ) : (
            <p className="text-center py-10 text-zinc-500">No experts found at the moment.</p>
        )}
      </div>
    </motion.div>
  );
};

export default ExpertDiscovery;
