import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronRight, Calendar, DollarSign, Heart, Zap, User, Map, Utensils, Clock, CheckCircle } from 'lucide-react';
import { supabase } from '../supabase';
import { useExchangeRate } from '../src/hooks/useExchangeRate';

interface Expert {
  id: string;
  name: string;
  specialty: string;
  experience: string;
  fee: string;
  avatar: string;
}

const EXPERTS: Expert[] = [
  { id: '1', name: 'Luka Beridze', specialty: 'Historical & Cultural', experience: '10+ years', fee: '$50', avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=200' },
  { id: '2', name: 'Elena Kvaratskhelia', specialty: 'Food & Wine', experience: '8+ years', fee: '$65', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=200' },
];

const ExpertAdviceLanding: React.FC = () => {
  const [step, setStep] = useState(0);
  const [experts, setExperts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { convertPrice, currencySymbol, currency } = useExchangeRate();

  useEffect(() => {
    const fetchExperts = async () => {
      const { data } = await supabase
        .from('profiles')
        .select('id, full_name, role, avatar_url, base_clients_count, hourly_rate')
        .in('role', ['Sommelier', 'Local Expert', 'Gastro Guide'])
        .limit(5);

      if (data) {
        setExperts(data.map(d => ({
          id: d.id,
          name: d.full_name,
          specialty: d.role,
          experience: d.base_clients_count ? `${d.base_clients_count} clients` : 'Expert',
          fee: d.hourly_rate ? `₾${d.hourly_rate}` : 'Inquire',
          avatar: d.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(d.full_name || 'Expert')}&background=random&color=fff`,
          base_clients_count: d.base_clients_count,
          hourly_rate: d.hourly_rate
        })));
      }
      setLoading(false);
    };
    fetchExperts();
  }, []);

  const steps = [
    { title: 'Duration', icon: Calendar },
    { title: 'Budget', icon: DollarSign },
    { title: 'Interests', icon: Heart },
    { title: 'Tempo', icon: Zap },
  ];

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-6 font-sans">
      {/* Header */}
      <header className="mb-10">
        <h1 className="text-4xl font-bold tracking-tighter mb-2">Expert Advice</h1>
        <p className="text-zinc-400">Plan your perfect Georgian journey with local experts.</p>
      </header>

      {/* Planner Form */}
      <section className="mb-12">
        <div className="bg-zinc-900 rounded-2xl p-6 border border-zinc-800 shadow-xl">
          <h2 className="text-xl font-semibold mb-6">Itinerary Planner</h2>
          
          <div className="flex justify-between mb-8">
            {steps.map((s, i) => (
              <div key={s.title} className={`flex flex-col items-center ${i <= step ? 'text-teal-500' : 'text-zinc-600'}`}>
                <s.icon size={24} className="mb-2" />
                <span className="text-[10px] uppercase font-bold tracking-widest">{s.title}</span>
              </div>
            ))}
          </div>

          <div className="h-48 flex items-center justify-center border-2 border-dashed border-zinc-800 rounded-xl mb-6">
            <p className="text-zinc-500">Form Step {step + 1} Content</p>
          </div>

          <button 
            onClick={() => setStep((prev) => (prev + 1) % steps.length)}
            className="w-full bg-teal-600 hover:bg-teal-500 text-white font-bold py-4 rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            {step === steps.length - 1 ? 'Start Planning' : 'Next Step'}
            <ChevronRight size={20} />
          </button>
        </div>
      </section>

      {/* Consultant Marketplace */}
      <section className="mb-12">
        <h2 className="text-xl font-semibold mb-6">Itinerary Planners</h2>
        <div className="grid grid-cols-1 gap-4">
          {loading ? (
             <p className="text-zinc-500 text-center py-4">Loading experts...</p>
          ) : experts.length > 0 ? (
            experts.map((expert) => (
              <div key={expert.id} className="bg-zinc-900 p-4 rounded-2xl border border-zinc-800 flex items-center gap-4">
                <img src={expert.avatar} alt={expert.name} className="w-16 h-16 rounded-full object-cover" referrerPolicy="no-referrer" />
                <div className="flex-grow">
                  <h3 className="font-bold">{expert.name}</h3>
                  <p className="text-xs text-zinc-400">{expert.specialty}</p>
                  <div className="flex gap-4 mt-2 text-xs text-zinc-500">
                    <span className="bg-teal-500/10 text-teal-500 px-2 py-0.5 rounded-full font-black uppercase text-[8px] tracking-widest">
                        {expert.base_clients_count || 0} Clients
                    </span>
                    <span className="font-bold text-teal-500">
                        {expert.hourly_rate > 0 ? (
                            currency === 'GEL'
                            ? `${currencySymbol}${convertPrice(expert.hourly_rate).toFixed(0)}/hr`
                            : `${currencySymbol}${convertPrice(expert.hourly_rate).toFixed(0)}/hr (Approx)`
                        ) : 'Inquire'}
                    </span>
                  </div>
                </div>
                <button className="text-zinc-400 hover:text-white"><User size={20} /></button>
              </div>
            ))
          ) : (
            <p className="text-zinc-500 text-center py-4">No planners available.</p>
          )}
        </div>
      </section>

      {/* Tailor-made Promise */}
      <section className="mb-12 bg-zinc-900 rounded-2xl p-6 border border-zinc-800">
        <h2 className="text-xl font-semibold mb-4">The Tailor-made Promise</h2>
        <p className="text-zinc-400 text-sm mb-6">
          Get a day-by-day plan including hidden gems, restaurant bookings, and transport tips.
        </p>
        <div className="grid grid-cols-2 gap-4 text-xs text-zinc-300">
          <div className="flex items-center gap-2"><Map size={16} className="text-teal-500" /> Custom Map</div>
          <div className="flex items-center gap-2"><Utensils size={16} className="text-teal-500" /> Restaurant Bookings</div>
          <div className="flex items-center gap-2"><Clock size={16} className="text-teal-500" /> Daily Schedule</div>
          <div className="flex items-center gap-2"><CheckCircle size={16} className="text-teal-500" /> Transport Tips</div>
        </div>
      </section>
    </div>
  );
};

export default ExpertAdviceLanding;
