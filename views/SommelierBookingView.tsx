import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Button } from 'glisse';
import { 
  X, 
  ChevronRight, 
  ChevronLeft, 
  Check, 
  Users, 
  Calendar, 
  CreditCard, 
  ShieldCheck, 
  AlertCircle 
} from 'lucide-react';
import { Tour } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { RefundPolicyModal } from '../components/LegalDocumentsModal';

interface SommelierBookingViewProps {
  tourId: string;
  tours: Tour[];
  onBack: () => void;
  onComplete: (details: BookingDetails) => void;
}

interface BookingDetails {
  date: string;
  guests: number;
  message: string;
  dietaryRequirements: string[];
  confirmedAdult: boolean;
}

const SommelierBookingView: React.FC<SommelierBookingViewProps> = ({ tourId, tours, onBack, onComplete }) => {
  const { t, language } = useLanguage();
  const tour = tours.find(t => t.id === tourId);
  
  const [step, setStep] = useState(1);
  const [guests, setGuests] = useState(2);
  const [date, setDate] = useState(new Date(Date.now() + 86400000).toISOString().split('T')[0]); // Tomorrow
  const [message, setMessage] = useState('');
  const [dietaryRequirements, setDietaryRequirements] = useState<string[]>([]);
  const [confirmedAdult, setConfirmedAdult] = useState(false);
  const [showPriceDetails, setShowPriceDetails] = useState(false);
  const [showRefundModal, setShowRefundModal] = useState(false);

  // Modification state
  const [editingField, setEditingField] = useState<'guests' | 'datetime' | null>(null);
  const [startDate, setStartDate] = useState<number | null>(null);
  const [endDate, setEndDate] = useState<number | null>(null);

  if (!tour) return <div className="p-8 text-white">{t('no_tours_found_v2')}</div>;

  const pricePerPerson = tour.price;
  const serviceFee = Math.round(pricePerPerson * guests * 0.1);
  const totalAmount = pricePerPerson * guests + serviceFee;

  // Formatting date for display
  const displayDate = new Date(date).toLocaleDateString(language === 'ka' ? 'ka-GE' : language === 'ru' ? 'ru-RU' : 'en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const cancellationDeadline = new Date(new Date(date).getTime() - 48 * 60 * 60 * 1000).toLocaleDateString(language === 'ka' ? 'ka-GE' : language === 'ru' ? 'ru-RU' : 'en-US', { month: 'short', day: 'numeric' });

  const dietaryOptions = [
    { id: 'vegetarian', label: 'Vegetarian' },
    { id: 'vegan', label: 'Vegan' },
    { id: 'gluten-free', label: 'Gluten Free' },
    { id: 'nut-allergy', label: 'Nut Allergy' },
    { id: 'dairy-free', label: 'Dairy Free' },
  ];

  const handleToggleDietary = (id: string) => {
    setDietaryRequirements(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const nextStep = () => {
    if (step === 2 && !confirmedAdult) {
      alert(language === 'ka' ? 'გთხოვთ დაადასტუროთ, რომ ყველა მონაწილე არის 18+ წლის.' : 'Please confirm that all participants are 18+ years old.');
      return;
    }
    setStep(prev => prev + 1);
  };

  const prevStep = () => setStep(prev => prev - 1);

  const handleFinalConfirm = () => {
    onComplete({
      date,
      guests,
      message,
      dietaryRequirements,
      confirmedAdult
    });
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-[#0A0A0B] text-white flex flex-col font-sans overflow-hidden">
      {/* Header */}
      <header className="px-6 py-4 flex items-center justify-between border-b border-white/5 pt-12 shrink-0 bg-[#0A0A0B]/80 backdrop-blur-xl sticky top-0 z-10">
        <button 
          onClick={onBack}
          className="p-2 rounded-full hover:bg-white/5 text-zinc-400 transition-colors"
        >
          <X className="size-6" />
        </button>
        <div className="flex flex-col items-center">
          <h2 className="text-sm font-black uppercase tracking-widest text-zinc-500">
            {step === 1 ? t('review_and_continue') : step === 2 ? t('customize') : t('confirm')}
          </h2>
        </div>
        <div className="size-10" /> {/* Spacer */}
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-6 py-8 no-scrollbar pb-32">
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div 
              key="step1"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-10"
            >
              {/* Experience Card */}
              <div className="flex gap-4 items-start">
                <div className="size-24 rounded-2xl overflow-hidden shrink-0 border border-white/5 shadow-2xl">
                  <img src={tour.image} className="size-full object-cover" alt={tour.title} />
                </div>
                <div className="flex flex-col pt-1">
                  <h3 className="font-black text-white text-xl leading-tight mb-1">{tour.title}</h3>
                  <div className="flex items-center gap-1.5">
                    <span className="text-white text-xs">★</span>
                    <span className="text-xs font-bold text-white">{Number(tour.rating || 4.8).toFixed(1)}</span>
                    <span className="text-xs text-zinc-500 font-medium">({tour.reviews}) • Sommelier Reserve</span>
                  </div>
                </div>
              </div>

              <div className="h-px bg-white/5 w-full" />

              {/* Details Section */}
              <div className="space-y-8">
                {/* Date & Time */}
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <h4 className="text-sm font-black text-white">{t('nav_schedule')}</h4>
                    <p className="text-sm text-zinc-400 font-medium">{displayDate} • 14:00</p>
                  </div>
                  <button 
                    onClick={() => setEditingField('datetime')}
                    className="text-[11px] font-black text-white uppercase tracking-widest bg-white/5 px-4 py-2 rounded-xl active:scale-95 transition-all"
                  >
                    {t('change')}
                  </button>
                </div>

                {/* Guests */}
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <h4 className="text-sm font-black text-white">{t('adults')}</h4>
                    <p className="text-sm text-zinc-400 font-medium">{guests} {t('person')}</p>
                  </div>
                  <button 
                    onClick={() => setEditingField('guests')}
                    className="text-[11px] font-black text-white uppercase tracking-widest bg-white/5 px-4 py-2 rounded-xl active:scale-95 transition-all"
                  >
                    {t('change')}
                  </button>
                </div>

                {/* Total Price */}
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <h4 className="text-sm font-black text-white">{t('total_price')}</h4>
                    <p className="text-sm text-zinc-400 font-medium">₾{totalAmount}</p>
                  </div>
                  <button 
                    onClick={() => setShowPriceDetails(!showPriceDetails)}
                    className="text-[11px] font-black text-white uppercase tracking-widest bg-white/5 px-4 py-2 rounded-xl active:scale-95 transition-all"
                  >
                    {t('details')}
                  </button>
                </div>

                {/* Optional Price Breakdown */}
                <AnimatePresence>
                  {showPriceDetails && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="bg-white/5 rounded-3xl p-6 border border-white/5 space-y-4">
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-zinc-500 font-medium">{t('price_person_x', { price: pricePerPerson, count: guests })}</span>
                          <span className="font-bold text-white">₾{pricePerPerson * guests}</span>
                        </div>
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-zinc-500 font-medium">{t('gezi_service_fee')} (10%)</span>
                          <span className="font-bold text-white">₾{serviceFee}</span>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="h-px bg-white/5 w-full" />

              {/* Safety & Policy Section */}
              <div className="space-y-6">
                {/* Safety Note */}
                <div className="flex items-center gap-3 text-zinc-400 px-1">
                  <ShieldCheck className="size-4 text-white" />
                  <span className="text-xs font-bold">{t('age_confirmation')}</span>
                </div>

                {/* Cancellation Policy */}
                <div className="space-y-3">
                  <h4 className="text-sm font-black text-white pb-1">{t('cancellation_policy_title')}</h4>
                  <p className="text-xs text-zinc-400 font-medium leading-relaxed">
                    {t('cancel_before_deadline', { date: cancellationDeadline })}. {t('non_refundable_booking')}.
                  </p>
                </div>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div 
              key="step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-8"
            >
              <div>
                <h1 className="text-2xl font-black tracking-tight mb-2">{t('customize_trip')}</h1>
                <p className="text-zinc-500 text-sm">{t('customize_trip_desc')}</p>
              </div>

              {/* Message to Sommelier */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black text-zinc-500 uppercase tracking-[0.2em]">{t('message_to_host')}</h4>
                  <span className="text-[10px] text-zinc-600 font-bold uppercase tracking-tight">Optional</span>
                </div>
                <textarea 
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={t('message_placeholder_gastro')}
                  className="w-full h-32 bg-white/5 border border-white/5 rounded-3xl p-5 text-sm font-medium text-white placeholder:text-zinc-600 focus:outline-none focus:border-primary/50 transition-colors resize-none"
                />
              </div>

              {/* Dietary Requirements */}
              <div className="space-y-4">
                <h4 className="text-xs font-black text-zinc-500 uppercase tracking-[0.2em]">{t('dietary_requirements')}</h4>
                <div className="grid grid-cols-2 gap-3">
                  {dietaryOptions.map((option) => (
                    <button
                      key={option.id}
                      onClick={() => handleToggleDietary(option.id)}
                      className={`flex items-center gap-3 p-4 rounded-2xl border transition-all ${
                        dietaryRequirements.includes(option.id)
                        ? 'bg-white/5 border-white text-white'
                        : 'bg-transparent border-white/10 text-zinc-500'
                      }`}
                    >
                      <div className={`size-5 rounded-md border flex items-center justify-center transition-all ${
                        dietaryRequirements.includes(option.id)
                        ? 'bg-white border-white text-black'
                        : 'bg-transparent border-white/20'
                      }`}>
                        {dietaryRequirements.includes(option.id) && <Check className="size-3.5 stroke-[4px]" />}
                      </div>
                      <span className="text-xs font-black uppercase tracking-tight">{option.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Legal Confirmation */}
              <div className="pt-4">
                <button
                  onClick={() => setConfirmedAdult(!confirmedAdult)}
                  className={`w-full flex items-start gap-4 p-5 rounded-[2rem] border transition-all text-left ${
                    confirmedAdult
                    ? 'bg-white/5 border-white/30'
                    : 'bg-transparent border-white/10'
                  }`}
                >
                  <div className={`size-6 rounded-lg border mt-0.5 flex items-center justify-center transition-all shrink-0 ${
                    confirmedAdult
                    ? 'bg-white border-white text-black shadow-[0_0_15px_rgba(255,255,255,0.2)]'
                    : 'bg-transparent border-white/20'
                  }`}>
                    {confirmedAdult && <Check className="size-4 stroke-[4px]" />}
                  </div>
                  <div>
                    <p className={`text-sm font-bold ${confirmedAdult ? 'text-white' : 'text-zinc-500'}`}>{t('age_confirmation')}</p>
                    <p className="text-xs text-zinc-500 mt-1 leading-relaxed">{t('age_confirmation_alcohol')}</p>
                  </div>
                </button>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div 
              key="step3"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-8"
            >
              <div>
                <h1 className="text-2xl font-black tracking-tight mb-2">{t('confirm_and_pay')}</h1>
                <p className="text-zinc-500 text-sm">{t('payment_desc')}</p>
              </div>

              {/* Card Selection */}
              <div className="space-y-4">
                <h4 className="text-xs font-black text-zinc-500 uppercase tracking-[0.2em]">{t('payment_title')}</h4>
                <div className="bg-transparent border border-white/20 rounded-[2rem] p-5 flex items-center justify-between shadow-[0_0_20px_rgba(255,255,255,0.05)]">
                  <div className="flex items-center gap-4">
                    <div className="size-12 rounded-xl bg-zinc-900 flex items-center justify-center overflow-hidden border border-white/10">
                      <CreditCard className="size-6 text-white" />
                    </div>
                    <div>
                      <p className="text-sm font-black text-white">•••• •••• •••• 4242</p>
                      <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Visa &middot; Expires 12/26</p>
                    </div>
                  </div>
                  <ChevronRight className="size-5 text-zinc-700" />
                </div>
                <button className="w-full py-4 border border-dashed border-white/10 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 hover:text-white hover:border-white/20 transition-all">
                  {t('add_new_payment')}
                </button>
              </div>

              {/* Cancellation Policy */}
              <div className="space-y-4">
                <h4 className="text-xs font-black text-zinc-500 uppercase tracking-[0.2em]">{t('cancellation_policy_title')}</h4>
                <div className="bg-zinc-900/50 rounded-[2rem] p-6 border border-white/5 space-y-4">
                  <div className="flex items-start gap-4">
                    <div className="size-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500 shrink-0">
                      <AlertCircle className="size-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-white mb-1">{t('refund_eligibility')}</p>
                      <ul className="text-xs text-zinc-500 space-y-2 list-disc pl-4">
                        <li>{t('full_refund_desc', { hours: 48 })}</li>
                        <li>{t('non_refundable_policy_desc', { hours: 24, host: t('sommelier_label') })}</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>

              {/* Final Summary */}
              <div className="bg-white/5 border border-white/10 rounded-[2rem] p-6 space-y-2">
                <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">{t('amount_to_pay')}</p>
                <div className="flex items-end gap-2">
                  <span className="text-3xl font-black text-white">₾{totalAmount}</span>
                  <span className="text-sm font-bold text-zinc-500 mb-1.5 uppercase">{t('full_payment')}</span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Progress & Navigation Footer */}
      <footer className="fixed bottom-0 left-0 right-0 px-6 py-6 bg-[#0A0A0B]/95 backdrop-blur-xl border-t border-white/5 z-50 space-y-5">
        {/* 3-Segment Progress Indicator */}
        <div className="flex gap-2 px-1">
          {[1, 2, 3].map((s) => (
            <div 
              key={s} 
              className={`h-1 flex-1 rounded-full transition-all duration-500 ${
                s <= step ? 'bg-white shadow-[0_0_10px_rgba(255,255,255,0.3)]' : 'bg-white/10'
              }`}
            />
          ))}
        </div>

        <div className="flex gap-3 items-center">
          {step > 1 && (
            <button 
              onClick={prevStep}
              className="size-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white active:scale-95 transition-all shrink-0"
            >
              <ChevronLeft className="size-5" />
            </button>
          )}
          
          <button 
            onClick={step === 3 ? handleFinalConfirm : nextStep}
            className="flex-1 h-14 bg-white text-black font-black uppercase tracking-[0.2em] text-[12px] rounded-3xl active:scale-[0.98] transition-all flex items-center justify-center shadow-2xl shadow-white/5"
          >
            {step === 1 ? t('continue') : step === 3 ? t('confirm_and_pay') : t('continue')}
          </button>
        </div>

        {step === 3 && (
          <p className="text-[11px] text-zinc-400 text-center leading-relaxed">
            {language === 'ka' ? (
              <>
                დაჯავშნით თქვენ ეთანხმებით{' '}
                <button
                  type="button"
                  onClick={() => setShowRefundModal(true)}
                  className="underline font-semibold text-white hover:text-primary transition-colors"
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
                  className="underline font-semibold text-white hover:text-primary transition-colors"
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
                  className="underline font-semibold text-white hover:text-primary transition-colors"
                >
                  Refund Policy
                </button>
              </>
            )}
          </p>
        )}
      </footer>
      <AnimatePresence>
        {editingField && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[2000] bg-black/80 backdrop-blur-sm flex items-end justify-center"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="bg-[#0A0A0B] w-full rounded-t-[2.5rem] border-t border-white/10 p-6 space-y-6"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-black text-white capitalize">{editingField}</h3>
                <button onClick={() => setEditingField(null)} className="p-2 text-zinc-500 hover:text-white">
                  <X className="size-5" />
                </button>
              </div>

              {editingField === 'guests' && (
                <div className="space-y-6">
                  <div>
                    <p className="text-white font-bold">Number of guests</p>
                    <p className="text-zinc-500 text-sm">This experience has a maximum of {tour.maxParticipants || 10} guests.</p>
                    <p className="text-zinc-500 text-sm mt-1">Please note: All participants must be 18 or older.</p>
                  </div>
                  
                  <div className="flex items-center justify-between bg-white/5 p-4 rounded-2xl border border-white/10">
                    <span className="text-white font-bold">Adults</span>
                    <div className="flex items-center gap-4">
                      <button 
                        onClick={() => setGuests(Math.max(1, guests - 1))} 
                        disabled={guests <= 1}
                        className="size-10 rounded-full border border-white/20 text-white flex items-center justify-center disabled:opacity-30"
                      >-</button>
                      <span className="text-xl font-black">{guests}</span>
                      <button 
                        onClick={() => setGuests(Math.min(tour.maxParticipants || 10, guests + 1))} 
                        disabled={guests >= (tour.maxParticipants || 10)}
                        className="size-10 rounded-full border border-white/20 text-white flex items-center justify-center disabled:opacity-30"
                      >+</button>
                    </div>
                  </div>
                </div>
              )}

              {editingField === 'datetime' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-zinc-500 text-sm">{t('select_dates')}</p>
                    {startDate && (
                      <p className="text-white text-sm font-bold">
                        {endDate ? t('nights_count', { count: endDate - (startDate || 0) }) : t('select_end_date')}
                      </p>
                    )}
                  </div>
                  
                  <div className="h-96 overflow-y-auto">
                    {/* Sticky Header */}
                    <div className="grid grid-cols-7 gap-2 text-center text-sm text-zinc-500 font-bold mb-2 sticky top-0 bg-[#0A0A0B] py-2 z-10">
                      {[
                        t('day_su')[0], 
                        t('day_mo')[0], 
                        t('day_tu')[0], 
                        t('day_we')[0], 
                        t('day_th')[0], 
                        t('day_fr')[0], 
                        t('day_sa')[0]
                      ].map((day, i) => <div key={i}>{day}</div>)}
                    </div>
                    
                    {/* Months Mapping */}
                    {[
                      { name: 'April 2026', days: 30 },
                      { name: 'May 2026', days: 31 },
                      { name: 'June 2026', days: 30 },
                    ].map((month, mIdx) => (
                      <div key={mIdx}>
                        <div className="text-white font-bold text-lg mt-4 mb-2">{month.name}</div>
                        <div className="grid grid-cols-7 gap-2 text-center text-white">
                          {Array.from({ length: month.days }, (_, i) => i + 1).map(day => {
                            const isSelected = day === startDate || day === endDate;
                            const isInRange = startDate && endDate && day > startDate && day < endDate;
                            
                            return (
                              <button 
                                key={`${month.name}-${day}`}
                                onClick={() => {
                                  if (!startDate || (startDate && endDate)) {
                                    setStartDate(day);
                                    setEndDate(null);
                                  } else if (day < startDate) {
                                    setStartDate(day);
                                  } else if (day > startDate) {
                                    setEndDate(day);
                                  } else {
                                    setStartDate(null);
                                  }
                                }}
                                className={`size-10 rounded-full flex items-center justify-center font-bold transition-colors ${
                                  isSelected ? 'bg-white text-black' : 
                                  isInRange ? 'bg-white/20' : 
                                  'hover:bg-white/10'
                                }`}
                              >
                                {day}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-3">
                <button 
                  onClick={() => { setStartDate(null); setEndDate(null); }}
                  className="flex-1 h-12 bg-white/5 text-white font-black uppercase tracking-[0.2em] text-[12px] rounded-3xl"
                >
                  Clear dates
                </button>
                <button 
                  onClick={() => setEditingField(null)}
                  className="flex-1 h-12 bg-white text-black font-black uppercase tracking-[0.2em] text-[12px] rounded-3xl"
                >
                  Save
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <RefundPolicyModal
        isOpen={showRefundModal}
        onClose={() => setShowRefundModal(false)}
      />
    </div>
  );
};

export default SommelierBookingView;
