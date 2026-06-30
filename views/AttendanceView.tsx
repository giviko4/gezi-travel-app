
import React, { useState } from 'react';
import { Tour } from '../types';

interface AttendanceViewProps {
  tour: Tour;
  onBack: () => void;
}

const AttendanceView: React.FC<AttendanceViewProps> = ({ tour, onBack }) => {
  const [isExiting, setIsExiting] = useState(false);
  
  // Mock guest list for the specific slot
  const [guests, setGuests] = useState([
    { id: 'u1', name: 'Alexander Wright', guests: 2, status: 'PENDING', avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&q=80&w=100' },
    { id: 'u2', name: 'Sophia Martinez', guests: 1, status: 'CHECKED_IN', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=100' },
    { id: 'u3', name: 'Michael Scott', guests: 4, status: 'PENDING', avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&q=80&w=100' }
  ]);

  const handleBack = () => {
    onBack();
  };

  const toggleCheckIn = (id: string) => {
    setGuests(prev => prev.map(g => 
      g.id === id ? { ...g, status: g.status === 'CHECKED_IN' ? 'PENDING' : 'CHECKED_IN' } : g
    ));
  };

  const totalArrived = guests.filter(g => g.status === 'CHECKED_IN').reduce((acc, g) => acc + g.guests, 0);
  const totalExpected = guests.reduce((acc, g) => acc + g.guests, 0);

  return (
    <div className={`bg-background-dark min-h-screen text-white font-sans flex flex-col ${isExiting ? 'animate-view-close' : 'animate-view-open'}`}>
      <header className="pt-12 px-6 pb-6 sticky top-0 z-50 glass-effect border-b border-white/5">
        <div className="flex items-center gap-4">
          <button onClick={handleBack} className="size-10 rounded-xl bg-zinc-900 border border-white/5 flex items-center justify-center text-zinc-400 active:scale-90 transition-all">
            <span className="material-symbols-outlined text-lg">arrow_back_ios_new</span>
          </button>
          <div>
            <h1 className="text-xl font-black text-white tracking-tight">Guest <span className="text-primary italic font-serif font-normal">Check-in</span></h1>
            <p className="text-[9px] font-black uppercase tracking-widest text-zinc-500 truncate max-w-[200px]">{tour.title}</p>
          </div>
        </div>
      </header>

      <main className="flex-1 px-6 pt-8 pb-32 overflow-y-auto no-scrollbar">
        {/* Status Dashboard */}
        <div className="grid grid-cols-2 gap-4 mb-10">
           <div className="bg-surface-dark border border-white/5 p-5 rounded-3xl">
              <p className="text-[9px] font-black text-zinc-600 uppercase tracking-widest mb-1">Total Present</p>
              <p className="text-3xl font-black text-primary">{totalArrived}<span className="text-zinc-700 text-lg">/{totalExpected}</span></p>
           </div>
           <div className="bg-surface-dark border border-white/5 p-5 rounded-3xl">
              <p className="text-[9px] font-black text-zinc-600 uppercase tracking-widest mb-1">Group Status</p>
              <div className="flex items-center gap-2 mt-1">
                 <div className={`size-2 rounded-full ${totalArrived === totalExpected ? 'bg-accent-green' : 'bg-accent-gold animate-pulse'}`}></div>
                 <p className="text-[10px] font-black uppercase text-white tracking-widest">
                   {totalArrived === totalExpected ? 'All Here' : 'Waiting...'}
                 </p>
              </div>
           </div>
        </div>

        {/* Guest List */}
        <div className="space-y-4">
          <h3 className="text-[10px] font-black uppercase tracking-[0.25em] text-zinc-600 ml-1">Arrival List</h3>
          
          {guests.map((guest) => (
            <div 
              key={guest.id} 
              onClick={() => toggleCheckIn(guest.id)}
              className={`p-5 rounded-3xl border transition-all flex items-center gap-4 active:scale-[0.98] ${
                guest.status === 'CHECKED_IN' 
                ? 'bg-primary/10 border-primary/30' 
                : 'bg-surface-dark border-white/5'
              }`}
            >
              <div className="size-12 rounded-2xl overflow-hidden shrink-0">
                <img src={guest.avatar} className="w-full h-full object-cover" />
              </div>
              <div className="flex-1">
                <h4 className={`text-sm font-bold transition-colors ${guest.status === 'CHECKED_IN' ? 'text-white' : 'text-zinc-400'}`}>
                  {guest.name}
                </h4>
                <p className="text-[10px] font-black uppercase text-zinc-600 tracking-widest">{guest.guests} Guests</p>
              </div>
              <div className={`size-8 rounded-xl flex items-center justify-center transition-all ${
                guest.status === 'CHECKED_IN' 
                ? 'bg-primary text-white scale-110' 
                : 'bg-zinc-900 text-zinc-700 border border-white/5'
              }`}>
                <span className="material-symbols-outlined text-lg">
                  {guest.status === 'CHECKED_IN' ? 'check_circle' : 'circle'}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Action Button */}
        <div className="mt-10">
           <button className="w-full bg-zinc-900 border border-white/10 h-16 rounded-3xl flex items-center justify-center gap-3 active:scale-95 transition-all text-zinc-400">
              <span className="material-symbols-outlined">qr_code_scanner</span>
              <span className="text-[11px] font-black uppercase tracking-widest">Scan Next Ticket</span>
           </button>
        </div>
      </main>

      <div className="fixed bottom-0 left-0 right-0 p-6 glass-effect border-t border-white/5 z-50 flex gap-3 rounded-t-[2.5rem]">
        <button 
          onClick={handleBack}
          className="w-full bg-primary text-white h-14 rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-xl shadow-primary/20 active:scale-95 transition-all"
        >
          Close & Return to Agenda
        </button>
      </div>
    </div>
  );
};

export default AttendanceView;
