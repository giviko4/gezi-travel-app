import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, Calendar, Users, MessageSquare, ShieldCheck, Info } from 'lucide-react';
import { BusinessSpot, Booking } from '../types';
import { format, differenceInDays } from 'date-fns';
import { useLanguage } from '../contexts/LanguageContext';
import { RefundPolicyModal } from '../components/LegalDocumentsModal';

interface CheckoutViewProps {
  spot: BusinessSpot;
  startDate: Date;
  endDate: Date;
  adults: number;
  children: number;
  onBack: () => void;
  onConfirm: (message: string) => void;
  isSubmitting?: boolean;
}

const CheckoutView: React.FC<CheckoutViewProps> = ({ 
  spot, startDate, endDate, adults, children, onBack, onConfirm, isSubmitting 
}) => {
  const { t, language } = useLanguage();
  const [message, setMessage] = useState('');
  const [showRefundModal, setShowRefundModal] = useState(false);
  const nights = differenceInDays(endDate, startDate);
  const pricePerNight = spot.pricePerNight || 0;
  const subtotal = pricePerNight * nights;
  const serviceFee = Math.round(subtotal * 0.1); // 10% service fee example
  const total = subtotal + serviceFee;

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-white pb-32">
      {/* Header */}
      <div className="fixed top-0 left-0 right-0 z-50 bg-zinc-50 dark:bg-zinc-950 border-b border-zinc-200 dark:border-white/10 px-6 pt-12 pb-4 flex items-center gap-4">
        <button onClick={onBack} className="size-10 rounded-full bg-zinc-100 dark:bg-white/5 flex items-center justify-center active:scale-90 transition-all">
          <ChevronLeft size={20} />
        </button>
        <h1 className="text-lg font-black uppercase tracking-widest">{t('confirm_and_pay')}</h1>
      </div>

      <div className="pt-32 px-6 max-w-2xl mx-auto space-y-8">
        {/* Trip Summary Card */}
        <div className="bg-white dark:bg-zinc-900 rounded-[2.5rem] p-6 shadow-sm border border-zinc-100 dark:border-white/5 flex gap-4">
          <img src={spot.image} className="size-24 rounded-2xl object-cover" alt={spot.name} />
          <div className="flex-1">
            <p className="text-[10px] font-black uppercase tracking-widest text-zinc-500">{spot.propertyType || t('category_stay')}</p>
            <h2 className="text-lg font-bold leading-tight mb-1">{spot.name}</h2>
            <div className="flex items-center gap-1 text-zinc-500">
              <span className="material-symbols-outlined text-sm">star</span>
              <span className="text-xs font-bold text-zinc-900 dark:text-white">{Number(spot.rating || 0).toFixed(1)}</span>
              <span className="text-xs">({spot.bookedCount} {t('reviews_count', { count: spot.bookedCount })})</span>
            </div>
          </div>
        </div>

        {/* Trip Details */}
        <div className="space-y-6">
          <h3 className="text-xl font-black uppercase tracking-widest">{t('your_trip')}</h3>
          
          <div className="flex justify-between items-center">
            <div>
              <h4 className="font-bold">{t('nav_schedule')}</h4>
              <p className="text-sm text-zinc-500">{format(startDate, 'MMM d')} – {format(endDate, 'MMM d, yyyy')}</p>
            </div>
            <button onClick={onBack} className="text-sm font-bold underline">{t('change')}</button>
          </div>

          <div className="flex justify-between items-center">
            <div>
              <h4 className="font-bold">{t('guests')}</h4>
              <p className="text-sm text-zinc-500">{adults + children} {t('person')} ({adults} {t('adults')}{children > 0 ? `, ${children} ${t('children')}` : ''})</p>
            </div>
            <button onClick={onBack} className="text-sm font-bold underline">{t('change')}</button>
          </div>
        </div>

        <hr className="border-zinc-200 dark:border-white/5" />

        {/* Price Breakdown */}
        <div className="space-y-4">
          <h3 className="text-xl font-black uppercase tracking-widest">{t('price_details')}</h3>
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-zinc-500">{t('nights_x_price', { price: pricePerNight, count: nights })}</span>
              <span className="font-bold">₾{subtotal}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-zinc-500 underline">{t('gezi_service_fee')}</span>
              <span className="font-bold">₾{serviceFee}</span>
            </div>
            <div className="flex justify-between text-base pt-2 border-t border-zinc-200 dark:border-white/5">
              <span className="font-black uppercase tracking-widest">{t('total_gel')}</span>
              <span className="font-black">₾{total}</span>
            </div>
          </div>
        </div>

        <hr className="border-zinc-200 dark:border-white/5" />

        {/* Message to Host */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquare size={20} className="text-primary" />
            <h3 className="text-xl font-black uppercase tracking-widest">{t('message_the_host')}</h3>
          </div>
          <p className="text-xs text-zinc-500">{t('customize_trip_desc')}</p>
          <textarea 
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t('message_placeholder_checkout')}
            className="w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/5 rounded-[2rem] p-6 text-sm font-medium outline-none focus:border-primary transition-colors min-h-[150px] resize-none shadow-sm"
          />
        </div>

        <hr className="border-zinc-200 dark:border-white/5" />

        {/* Cancellation Policy */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck size={20} className="text-green-500" />
            <h3 className="text-xl font-black uppercase tracking-widest">{t('cancellation_policy_title')}</h3>
          </div>
          <div className="bg-green-500/5 border border-green-500/10 rounded-3xl p-6">
            <p className="text-sm font-bold text-green-600 dark:text-green-400 mb-2">
              {spot.cancellationPolicy === 'Strict' ? 'Strict Policy' : spot.cancellationPolicy === 'Moderate' ? 'Moderate Policy' : 'Flexible Policy'}
            </p>
            <p className="text-xs text-zinc-500 leading-relaxed">
              {spot.cancellationPolicy === 'Strict' 
                ? 'Full refund only if cancelled 5 days before. Best for multi-day private bookings.' 
                : spot.cancellationPolicy === 'Moderate' 
                  ? 'Full refund up to 48 hours before start. Recommended for city-to-city trips.' 
                  : 'Full refund up to 24 hours before the ride. Ideal for airport transfers.'}
            </p>
          </div>
        </div>

        {/* Ground Rules */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Info size={20} className="text-zinc-400" />
            <h3 className="text-xl font-black uppercase tracking-widest">{t('ground_rules')}</h3>
          </div>
          <div className="text-xs text-zinc-500 leading-relaxed">
            {t('refund_eligibility_desc')}
            <ul className="list-disc ml-4 mt-2 space-y-1">
              <li>{t('house_rules_follow')}</li>
              <li>{t('treat_host_home')}</li>
            </ul>
          </div>
        </div>

        {/* Confirm Button */}
        <div className="fixed bottom-0 left-0 right-0 px-6 pt-3 pb-4 bg-zinc-50/95 dark:bg-zinc-950/95 backdrop-blur-md border-t border-zinc-200/70 dark:border-white/5 z-50">
          <button 
            onClick={() => onConfirm(message)}
            disabled={!message.trim() || isSubmitting}
            className={`w-full h-14 rounded-2xl font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-3 border ${!message.trim() || isSubmitting ? 'bg-zinc-50 dark:bg-zinc-800 text-zinc-400 border-zinc-100 dark:border-zinc-700 cursor-not-allowed' : 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white border-zinc-200 dark:border-white/10 shadow-sm hover:bg-zinc-50 dark:hover:bg-zinc-800 active:scale-95'}`}
          >
            {isSubmitting ? (
              <div className="size-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <span>{spot.instantBooking ? t('confirm') : t('send_request')}</span>
                <span className="material-symbols-outlined">chevron_right</span>
              </>
            )}
          </button>

          <p className="mt-2.5 text-[11px] text-zinc-500 dark:text-zinc-400 text-center leading-relaxed">
            {language === 'ka' ? (
              <>
                დაჯავშნით თქვენ ეთანხმებით{' '}
                <button
                  type="button"
                  onClick={() => setShowRefundModal(true)}
                  className="underline font-semibold text-zinc-800 dark:text-zinc-200 hover:text-primary transition-colors"
                >
                  თანხის დაბრუნების პირობებს (Refund Policy)
                </button>
              </>
            ) : language === 'ru' ? (
              <>
                Бронируя, вы соглашаетесь с{' '}
                <button
                  type="button"
                  onClick={() => setShowRefundModal(true)}
                  className="underline font-semibold text-zinc-800 dark:text-zinc-200 hover:text-primary transition-colors"
                >
                  Политикой возврата (Refund Policy)
                </button>
              </>
            ) : (
              <>
                By booking, you agree to the{' '}
                <button
                  type="button"
                  onClick={() => setShowRefundModal(true)}
                  className="underline font-semibold text-zinc-800 dark:text-zinc-200 hover:text-primary transition-colors"
                >
                  Refund Policy
                </button>
              </>
            )}
          </p>
        </div>
      </div>

      <RefundPolicyModal
        isOpen={showRefundModal}
        onClose={() => setShowRefundModal(false)}
      />
    </div>
  );
};

export default CheckoutView;
