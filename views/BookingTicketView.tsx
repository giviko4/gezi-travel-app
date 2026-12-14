
import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, Share2, Download, Copy, Check, X, Phone } from 'lucide-react';
import { toast } from 'sonner';
import { Booking } from '../types';
import { format } from 'date-fns';
import { useLanguage } from '../contexts/LanguageContext';

interface BookingTicketViewProps {
  booking: Booking;
  onBack: () => void;
  onChatClick: (id: string) => void;
}

const BookingTicketView: React.FC<BookingTicketViewProps> = ({ booking, onBack, onChatClick }) => {
  const { t, language } = useLanguage();
  const [copied, setCopied] = useState(false);
  const isStarted = ['started', 'in_progress'].includes(booking.status?.toLowerCase() || '');
  
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=BOOKING-${booking.id}`;

  const handleCopy = () => {
    try {
      navigator.clipboard.writeText(booking.id || '');
      toast.success('Link copied to clipboard');
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  // Safe Date Formatting
  const getFormattedDate = () => {
    try {
      if (!booking.date) return 'TBD';
      return format(new Date(booking.date), 'MM/dd/yyyy');
    } catch (e) {
      return booking.date || 'TBD';
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F4F5] dark:bg-zinc-950 text-zinc-900 dark:text-white pb-32">
      {/* Precision Header matching requested design exactly */}
      <div className="fixed top-0 left-0 right-0 z-50 bg-[#F4F4F5]/80 dark:bg-zinc-950/80 backdrop-blur-md px-6 pt-12 pb-4 flex items-center justify-between">
        <button 
          onClick={onBack} 
          className="size-11 rounded-full bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white flex items-center justify-center border border-zinc-200/50 dark:border-white/5 shadow-sm active:scale-95 transition-all"
          aria-label="Back"
        >
          <X size={20} />
        </button>
        
        <h1 className="text-[17px] font-black tracking-tight text-zinc-900 dark:text-zinc-100">
          My QR
        </h1>

        <button 
          className="size-11 rounded-full bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white flex items-center justify-center border border-zinc-200/50 dark:border-white/5 shadow-sm active:scale-95 transition-all"
          aria-label="Share"
        >
          <Share2 size={18} />
        </button>
      </div>

      <div className="pt-28 px-5 max-w-sm mx-auto">
        {/* Ticket Container */}
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="w-full"
        >
          {isStarted ? (
            /* Redeemed Welcome Support Card */
            <div className="w-full bg-white dark:bg-zinc-900 rounded-[2.5rem] border border-zinc-100 dark:border-white/5 px-6 pt-10 pb-10 flex flex-col items-center text-center shadow-[0_20px_50px_rgba(0,0,0,0.04)]">
              <div className="size-16 rounded-full bg-emerald-500/10 flex items-center justify-center mb-6">
                <Check size={32} className="text-emerald-500" />
              </div>

              <h2 className="text-xl font-black text-zinc-900 dark:text-white tracking-tight px-2 leading-tight">
                {language === 'ka' 
                  ? `ისიამოვნეთ გამოცდილებით, ${booking.user_name || 'სტუმარო'}! 🍷`
                  : `Enjoy your experience, ${booking.user_name || 'Guest'}! 🍷`}
              </h2>

              <p className="text-xs font-normal text-zinc-400 dark:text-zinc-500 mt-3 max-w-[250px] leading-relaxed">
                {language === 'ka'
                  ? `თქვენ ამჟამად ხართ ${booking.sellerName || 'მასპინძელთან'} ერთად: ${booking.meetingPoint || 'საქართველო'}.`
                  : `You are currently with ${booking.sellerName || 'Host'} in ${booking.meetingPoint || 'Georgia'}.`}
              </p>

              <button 
                onClick={() => {
                  const event = new CustomEvent('open-gezi-concierge', {
                    detail: {
                      message: `I am currently on my tour with ${booking.sellerName || 'Host'} and have a question...`
                    }
                  });
                  window.dispatchEvent(event);
                }}
                className="w-full mt-8 h-14 bg-zinc-900 hover:bg-zinc-850 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-black rounded-2xl flex items-center justify-center gap-3 font-bold text-sm active:scale-95 transition-all shadow-xl"
              >
                <span className="material-symbols-outlined text-sm font-semibold animate-pulse">support_agent</span>
                <span>{language === 'ka' ? 'კონსიერჟის მხარდაჭერა' : 'Concierge Support'}</span>
              </button>
            </div>
          ) : (
            /* Main Rounded Card matching image */
            <div className="w-full bg-white dark:bg-zinc-900 rounded-[2.5rem] border border-zinc-100 dark:border-white/5 px-6 pt-8 pb-10 flex flex-col items-center text-center shadow-[0_20px_50px_rgba(0,0,0,0.04)]">
              
              {/* QR Code with clean high contrast inside rounded block */}
              <div className="p-6 bg-zinc-50 dark:bg-zinc-800/50 rounded-[2rem] w-full flex items-center justify-center max-w-[240px] aspect-square">
                <img src={qrCodeUrl} className="w-full h-full object-contain" alt="Booking QR Code" />
              </div>

              {/* Custom styled Title matching mockup details */}
              <h2 className="text-[17px] font-black text-zinc-900 dark:text-white mt-8 tracking-tight">
                Your QR Code
              </h2>

              {/* Expansive elegant help text */}
              <p className="text-xs font-normal text-zinc-400 dark:text-zinc-500 mt-2 max-w-[250px] leading-relaxed">
                {t('please_present_qr') || 'Use your unique QR code to present at the entrance for verification'}
              </p>

              {/* Copy Button styled perfectly as requested */}
              <button 
                onClick={handleCopy}
                className="mt-8 rounded-full bg-zinc-100/70 hover:bg-zinc-150 active:scale-95 dark:bg-zinc-800 dark:hover:bg-zinc-750 text-zinc-800 dark:text-zinc-200 text-xs font-semibold py-3 px-6 flex items-center justify-center gap-2 border border-zinc-200/40 dark:border-white/5 transition-all shadow-sm"
              >
                <span>{copied ? 'Copied to clipboard' : 'Copy Ticket ID'}</span>
                {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} className="opacity-70" />}
              </button>
            </div>
          )}
        </motion.div>

        {/* Additional Logistics Section immediately underneath card */}
        <div className="mt-8 space-y-4 px-2">
          {/* Card meta data in subtle elegance */}
          <div className="flex flex-col items-center gap-1.5 py-4 border-b border-zinc-200/50 dark:border-white/5">
            <p className="text-[11px] font-bold tracking-widest text-zinc-400 dark:text-zinc-500 uppercase">
              {booking.title}
            </p>
            <p className="text-xs font-black text-zinc-950 dark:text-zinc-100">
              {getFormattedDate()} at {booking.time || '6:00 PM'}
            </p>
          </div>

          {((booking as any).sellerPhone || (booking as any).user_phone) && (
            <a 
              href={`tel:${(booking as any).sellerPhone || (booking as any).user_phone}`}
              className="w-full h-12 bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white border border-zinc-200/50 dark:border-white/5 rounded-2xl flex items-center justify-center gap-2 font-black uppercase tracking-widest text-[9px] active:scale-95 transition-all shadow-sm hover:bg-zinc-50"
            >
              <Phone size={11} strokeWidth={3} />
              {t('call_host')}
            </a>
          )}

          {/* Booking ID Footer */}
          <div className="pt-2 text-center">
            <p className="text-[9px] font-black uppercase tracking-[0.4em] text-zinc-400 dark:text-zinc-600">
              Booking ID: {booking.id?.substring(0, 12).toUpperCase()}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BookingTicketView;
