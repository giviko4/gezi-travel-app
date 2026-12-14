
import React from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, MapPin, Calendar, Clock, Users, MessageSquare, CalendarPlus, XCircle, Navigation, ExternalLink, Shield } from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Booking } from '../types';
import { format } from 'date-fns';
import { useLanguage } from '../contexts/LanguageContext';

interface BookingVoucherViewProps {
  booking: Booking;
  cancellationPolicy?: string;
  onBack: () => void;
  onChatClick: (id: string) => void;
  onCancelBooking: (id: string) => void;
  onViewTicket?: (booking: Booking) => void;
  userName?: string;
}

const BookingVoucherView: React.FC<BookingVoucherViewProps> = ({ booking, cancellationPolicy, onBack, onChatClick, onCancelBooking, onViewTicket, userName }) => {
  const { t, language } = useLanguage();

  // Fix for default marker icon in leaflet
  React.useEffect(() => {
    delete (L.Icon.Default.prototype as any)._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
      iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
      shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
    });
  }, []);

  const isCancellable = React.useMemo(() => {
    const bDate = new Date(`${booking.date}T${booking.time || '10:00'}`);
    const now = new Date();
    const diffTime = bDate.getTime() - now.getTime();
    const diffHours = diffTime / (1000 * 60 * 60);
    const diffDays = diffHours / 24;

    const policy = (cancellationPolicy || '').toLowerCase();
    
    if (policy === 'strict') return diffDays >= 5;
    if (policy === 'moderate') return diffHours >= 48;
    if (policy === 'flexible') return diffHours >= 24;
    
    // Default to 24h if unknown
    return diffHours >= 24;
  }, [booking, cancellationPolicy]);

  const safeFormat = (dateStr: string) => {
    try {
      return format(new Date(dateStr), 'MMM d');
    } catch (e) {
      return dateStr;
    }
  };

  const formattedDate = React.useMemo(() => safeFormat(booking.date), [booking.date]);

  const isStarted = React.useMemo(() => {
    return ['started', 'in_progress'].includes(booking.status?.toLowerCase() || '');
  }, [booking.status]);

  const handleCancelClick = () => {
    if (!isCancellable) {
       alert("This booking is within the restricted cancellation window. Please contact the host directly.");
       return;
    }
    if (confirm("Are you sure you want to cancel this booking?")) {
        onCancelBooking(booking.id);
    }
  };
  const handleGetDirections = () => {
    const query = encodeURIComponent(booking.meetingPoint || booking.title);
    window.open(`https://www.google.com/maps/search/?api=1&query=${query}`, '_blank');
  };

  const handleAddToCalendar = () => {
    const start = new Date(`${booking.date}T${booking.time || '10:00'}`);
    const end = new Date(start.getTime() + 3 * 60 * 60 * 1000); // Default 3 hours
    
    const fmt = (d: Date) => d.toISOString().replace(/-|:|\.\d\d\d/g, '');
    const url = `https://www.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(booking.title)}&dates=${fmt(start)}/${fmt(end)}&details=${encodeURIComponent('Booking for ' + booking.title)}&location=${encodeURIComponent(booking.meetingPoint)}&sf=true&output=xml`;
    
    window.open(url, '_blank');
  };

  const getPolicyDetails = (policy: string) => {
    const p = (policy || '').toLowerCase();
    if (p === 'strict') return {
      label: 'Strict Policy',
      desc: 'Full refund only if cancelled 5 days before. Best for multi-day private bookings.'
    };
    if (p === 'moderate') return {
      label: 'Moderate Policy',
      desc: 'Full refund up to 48 hours before start. Recommended for city-to-city trips.'
    };
    return {
      label: 'Flexible Policy',
      desc: 'Full refund up to 24 hours before the ride. Ideal for airport transfers.'
    };
  };

  const policyInfo = getPolicyDetails(cancellationPolicy || '');

  return (
    <div className="min-h-screen bg-[#0C0C0E] text-white font-sans animate-view-open">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-[#0C0C0E] px-6 pt-10 pb-3 flex items-center justify-between border-b border-white/5">
        <button onClick={onBack} className="p-2 -ml-2 text-white/80 hover:text-white transition-colors flex items-center">
          <ChevronLeft size={32} />
        </button>
        <div className="bg-white text-black px-4 py-1.5 rounded-full">
           <p className="text-[10px] font-black leading-none">
             {isStarted 
               ? (language === 'ka' ? 'მიმდინარე' : 'In Progress') 
               : (booking.status === 'PENDING' || booking.status === 'REQUESTED' 
                 ? (language === 'ka' ? 'მოლოდინში' : 'Pending') 
                 : (language === 'ka' ? 'დადასტურებული' : 'Confirmed'))}
           </p>
        </div>
      </header>

      <main className="pt-28 px-6 pb-40 max-w-lg mx-auto">
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative"
        >
          {/* Listing Summary */}
          <div className="pb-10 border-b border-white/10">
             <div className="flex gap-6 items-center">
                <div className="size-24 rounded-3xl overflow-hidden shrink-0 border border-white/10">
                   <img src={booking.image} className="w-full h-full object-cover" alt={booking.title} />
                </div>
                <div className="min-w-0">
                   <p className="text-[11px] font-bold text-white/40 mb-1">Experience</p>
                   <h2 className="text-xl font-black text-white leading-tight mb-2 truncate">{booking.title}</h2>
                   <div className="flex flex-wrap gap-3">
                      <div className="flex items-center gap-1.5 text-white/80">
                         <Calendar size={12} strokeWidth={3} />
                         <span className="text-[11px] font-semibold">{formattedDate}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-white/80">
                         <Clock size={12} strokeWidth={3} />
                         <span className="text-[11px] font-semibold">{booking.time || '10:00'}</span>
                      </div>
                   </div>
                </div>
             </div>
          </div>

          {/* Logistics Section */}
          <div className="py-12 space-y-12">
              {/* Cancellation Policy Section */}
              <div className="p-6 bg-white/5 border border-white/5 rounded-[30px]">
                <div className="flex items-center gap-2 mb-3">
                  <Shield size={14} className="text-white/40" />
                  <p className="text-[11px] font-bold text-white/40 uppercase tracking-widest">{t('cancellation_title')}</p>
                </div>
                <h4 className="text-sm font-black text-white mb-1.5">{policyInfo.label}</h4>
                <p className="text-[11px] font-medium text-white/60 leading-relaxed">
                  "{policyInfo.desc}"
                </p>
              </div>

              {/* Waiting Time Section for Drivers */}
              {((booking as any).host_role === 'Driver' || (booking as any).listing_category === 'Transport') && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Clock size={14} className="text-white/40" />
                    <p className="text-[11px] font-bold text-white/40 uppercase tracking-widest">{t('waiting_time')}</p>
                  </div>
                  <p className="text-[13px] font-black text-white">{t('waiting_time_driver_desc')}</p>
                  <p className="text-[11px] font-medium text-white/40 leading-relaxed">
                    {language === 'ka' 
                      ? 'მძღოლი დაგელოდებათ მითითებულ დროში. გთხოვთ შეატყობინოთ რეისის დაგვიანების შემთხვევაში.' 
                      : 'Standard complimentary waiting period included. Please coordinate with your driver for flight delays.'}
                  </p>
                </div>
              )}

              {/* Map Section */}
             <div>
                <p className="text-[11px] font-bold text-white/40 mb-6">The Tasting Venue</p>
                <div 
                   className="aspect-video w-full rounded-[30px] bg-white/5 border border-white/5 overflow-hidden relative"
                >
                   <div className="w-full h-full opacity-90">
                      <MapContainer 
                        center={[41.7166, 44.7833]} 
                        zoom={13} 
                        scrollWheelZoom={false}
                        className="w-full h-full z-10"
                        zoomControl={false}
                      >
                        <TileLayer
                          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        />
                        <Marker position={[41.7166, 44.7833]}>
                          <Popup>
                            {booking.title}
                          </Popup>
                        </Marker>
                      </MapContainer>
                   </div>
                   <button
                      onClick={handleGetDirections}
                      className="absolute bottom-6 right-6 z-20 bg-white text-black px-5 py-3 rounded-2xl flex items-center gap-2 shadow-2xl active:scale-95 transition-transform"
                   >
                      <Navigation size={14} fill="currentColor" />
                      <span className="text-[10px] font-black tracking-tight">Open in Maps</span>
                   </button>
                </div>
             </div>

              {/* Meeting Instructions */}
             <div>
                <p className="text-[11px] font-bold text-white/40 mb-6">Meeting Instructions</p>
                <div className="p-0">
                   <p className="text-sm font-medium text-white/90 leading-relaxed italic">
                      "{booking.meetingPoint || 'Exact location will be coordinated with the host.'}"
                   </p>
                </div>
             </div>

             {/* Guest Breakdown */}
             <div>
                <p className="text-[11px] font-bold text-white/40 mb-6">Guest Breakdown</p>
                <div className="flex items-center gap-6">
                   <div className="size-12 rounded-2xl bg-white text-black flex items-center justify-center">
                      <Users size={20} />
                   </div>
                   <div>
                      <p className="text-base font-black text-white">{booking.guests} {booking.guests === 1 ? 'Guest' : 'Guests'}</p>
                      <p className="text-[11px] text-white/50 font-bold">
                         {booking.adults || booking.guests} Adults {booking.children ? `• ${booking.children} Children` : ''}
                      </p>
                   </div>
                </div>
             </div>
          </div>
        </motion.div>

        {/* Action Buttons */}
        <div className="mt-10 space-y-4">
           {isStarted ? (
             <div className="w-full p-8 bg-zinc-900/50 border border-white/5 rounded-[40px] flex flex-col gap-6 text-center shadow-2xl mb-4">
               <div className="space-y-2">
                 <h3 className="text-xl font-black text-white tracking-tight">
                   {language === 'ka' 
                     ? `ისიამოვნეთ თქვენი გამოცდილებით, ${userName || booking.user_name || 'სტუმარო'}! 🍷`
                     : `Enjoy your experience, ${userName || booking.user_name || 'Guest'}! 🍷`}
                 </h3>
                 <p className="text-xs font-normal text-zinc-400 leading-relaxed">
                   {language === 'ka'
                     ? `თქვენ ამჟამად ხართ ${booking.sellerName || 'მასპინძელთან'} ერთად: ${booking.meetingPoint || 'საქართველო'}.`
                     : `You are currently with ${booking.sellerName || 'Host'} in ${booking.meetingPoint || 'Georgia'}.`}
                 </p>
               </div>
               
               <button 
                 onClick={() => {
                   const event = new CustomEvent('open-gezi-concierge', {
                     detail: {
                       message: `I am currently on my tour with ${booking.sellerName || 'Host'} and have a question...`
                     }
                   });
                   window.dispatchEvent(event);
                 }}
                 className="w-full h-16 bg-white hover:bg-zinc-100 text-black rounded-3xl flex items-center justify-center gap-3 font-black text-sm active:scale-95 transition-all shadow-xl"
               >
                 <span className="material-symbols-outlined text-black font-semibold text-2xl animate-pulse">support_agent</span>
                 <span>{language === 'ka' ? 'კონსიერჟის მხარდაჭერა' : 'Concierge Support'}</span>
               </button>
             </div>
           ) : booking.status === 'PENDING' || booking.status === 'REQUESTED' ? (
               <div className="w-full p-6 bg-zinc-900 border border-white/10 rounded-3xl mb-4">
                   <p className="text-center text-[13px] font-bold text-white/60 leading-relaxed">
                       Waiting for host to accept your request. Your digital ticket will appear once confirmed.
                   </p>
               </div>
           ) : onViewTicket && (
              <button 
                onClick={() => onViewTicket(booking)}
                className="w-full h-16 bg-white hover:bg-zinc-100 text-black rounded-3xl flex items-center justify-center gap-3 font-black text-sm active:scale-95 transition-all shadow-xl"
              >
                 <span className="material-symbols-outlined text-black font-semibold text-2xl">qr_code_2</span>
                 <span>{language === 'ka' ? 'ბარკოდის / QR კოდის ჩვენება' : 'Show Ticket & QR Code'}</span>
              </button>
           )}
           <button 
             onClick={() => booking.guideId && onChatClick(booking.guideId)}
             className="w-full h-16 bg-[#222] border border-white/10 text-white rounded-3xl flex items-center justify-center gap-3 font-black text-sm active:scale-95 transition-all shadow-xl"
           >
              <MessageSquare size={18} fill="currentColor" />
              Message Host
           </button>
           <button 
             onClick={handleAddToCalendar}
             className="w-full h-16 bg-[#222] border border-white/10 text-white rounded-3xl flex items-center justify-center gap-3 font-black text-sm active:scale-95 transition-all"
           >
              <CalendarPlus size={18} />
              Add to Calendar
           </button>
           
           <div className="pt-10 flex justify-center">
              <button 
                onClick={handleCancelClick}
                className="text-[11px] font-bold text-white/30 hover:text-red-400 transition-colors flex items-center gap-2"
              >
                 <XCircle size={14} />
                 {isCancellable ? 'Cancel Booking' : 'Cancellation Restricted'}
              </button>
           </div>
        </div>

        {/* Booking ID Footer */}
        <div className="mt-12 text-center pb-20">
           <p className="text-[10px] font-black text-zinc-800">
             #{ (booking.id || '').substring(0, 16) }
           </p>
        </div>
      </main>
    </div>
  );
};

export default BookingVoucherView;
