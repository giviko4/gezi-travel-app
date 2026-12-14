import React, { useState } from 'react';
import { Booking } from '../types';
import { supabase } from '../supabase';

interface ActiveExperienceViewProps {
  booking: Booking;
  onFinish: (bookingId: string) => void;
}

const ActiveExperienceView: React.FC<ActiveExperienceViewProps> = ({ booking, onFinish }) => {
  const [isFinishing, setIsFinishing] = useState(false);

  // Fallback for names and avatars
  const guestName = booking.user_name || (booking as any).guestName || 'Guest';
  const guestAvatar = (booking as any).user_avatar || (booking as any).guestAvatar || 'https://i.pravatar.cc/150?u=' + booking.id;
  
  const dietary = (booking as any).dietary || [];
  const adultCount = (booking as any).guests || 2; // Defaulting if guests not given

  const handleFinish = async () => {
    setIsFinishing(true);
    try {
        const { error } = await supabase
            .from('bookings')
            .update({ status: 'completed' })
            .eq('id', booking.id);
            
        if (error) {
            console.error('Error completing booking:', error);
        }
    } catch (err) {
        console.error(err);
    } finally {
        setIsFinishing(false);
        onFinish(booking.id);
    }
  };

  const openApp = (url: string) => {
    window.open(url, '_blank', 'noreferrer');
  };

  return (
    <div className="bg-black w-full min-h-screen text-white flex flex-col relative overflow-hidden font-sans">
      
      {/* Active Pulse Background Indicator */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
         <div className="absolute top-0 right-0 w-96 h-96 bg-white/5 rounded-full blur-[100px] animate-pulse"></div>
      </div>

      <div className="relative z-10 flex-col flex h-full justify-between pb-8">
          
        {/* Header Section */}
        <div>
           <div className="px-6 pt-12 pb-6 border-b border-white/10">
               <div className="flex items-center justify-between mb-8">
                   <div className="flex items-center gap-2">
                       <span className="relative flex h-3 w-3">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-3 w-3 bg-white"></span>
                        </span>
                       <span className="text-xs uppercase tracking-[0.2em] font-bold text-white/50">In Progress</span>
                   </div>
               </div>

               <div className="flex items-center gap-6">
                   <img src={guestAvatar} alt={guestName} className="size-20 rounded-full border border-white/20 object-cover" />
                   <div>
                       <h1 className="text-3xl font-bold tracking-tight text-white mb-1">{guestName}</h1>
                       <div className="flex items-center gap-2 text-white/60">
                           <span className="material-symbols-outlined text-[18px]">group</span>
                           <span className="text-sm font-medium">{adultCount} Guests</span>
                       </div>
                   </div>
               </div>
           </div>

           {/* Health & Safety */}
           <div className="px-6 py-8 border-b border-white/10">
               <h2 className="text-xs uppercase tracking-[0.2em] font-bold text-white/40 mb-4">Health & Safety</h2>
               {dietary.length > 0 ? (
                   <div className="flex flex-wrap gap-2">
                       {dietary.map((d: string, i: number) => (
                           <div key={i} className="px-4 py-2 border border-white text-white rounded-lg text-sm font-bold bg-white/5 uppercase tracking-wider">
                               {d}
                           </div>
                       ))}
                   </div>
               ) : (
                   <div className="text-white/60 italic text-sm">No dietary preferences or allergies specified.</div>
               )}
           </div>

           {/* Quick Actions */}
           <div className="px-6 py-8">
               <h2 className="text-xs uppercase tracking-[0.2em] font-bold text-white/40 mb-4">Quick Actions</h2>
               <div className="grid grid-cols-2 gap-4">
                   <button 
                      onClick={() => openApp(`tel:+1234567890`)} /* Dummy number */
                      className="h-14 border border-white/20 rounded-2xl flex items-center justify-center gap-2 text-white hover:bg-white hover:text-black transition-colors"
                   >
                       <span className="material-symbols-outlined">call</span>
                       <span className="font-bold text-sm tracking-wide">Call Guest</span>
                   </button>
                   <button 
                      onClick={() => openApp(`https://wa.me/1234567890`)}
                      className="h-14 border border-white/20 rounded-2xl flex items-center justify-center gap-2 text-white hover:bg-white hover:text-black transition-colors"
                   >
                       <span className="material-symbols-outlined">chat</span>
                       <span className="font-bold text-sm tracking-wide">WhatsApp</span>
                   </button>
               </div>
           </div>
        </div>

        {/* Footer Area with Finish Button */}
        <div className="px-6 mt-12 w-full mt-auto mb-6">
            <button 
               onClick={handleFinish}
               disabled={isFinishing}
               className="w-full h-16 bg-white text-black text-[15px] font-black uppercase tracking-widest rounded-[2rem] hover:bg-zinc-200 active:scale-95 transition-all flex items-center justify-center gap-2"
            >
                {isFinishing ? (
                    <div className="w-5 h-5 border-2 border-black/20 border-t-black rounded-full animate-spin" />
                ) : (
                   <>
                      <span className="material-symbols-outlined text-2xl font-light">stop_circle</span>
                      Finish Experience
                   </>
                )}
            </button>
        </div>

      </div>
    </div>
  );
};

export default ActiveExperienceView;
