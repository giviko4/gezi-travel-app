
import React, { useState, useEffect } from 'react';
import { PaymentMethod, Transaction, UserRole } from '../types';

interface PaymentsViewProps {
  onBack: () => void;
  onAddCard?: () => void;
  cards: PaymentMethod[];
  transactions: Transaction[];
  role: UserRole;
  balance: number;
}

const PaymentsView: React.FC<PaymentsViewProps> = ({ onBack, onAddCard, cards, transactions, role, balance }) => {
  const [isExiting, setIsExiting] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  // --- SCROLL LISTENER ---
  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const y = Math.max(0, window.scrollY);
          if (y > 20 && !isScrolled) setIsScrolled(true);
          else if (y <= 20 && isScrolled) setIsScrolled(false);
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isScrolled]);

  const handleBack = () => {
    onBack();
  };

  const isSeller = role !== UserRole.EXPLORER;

  return (
    <div className={`bg-background-dark min-h-screen text-zinc-900 dark:text-white font-sans selection:bg-primary/30 flex flex-col ${isExiting ? 'animate-view-close' : 'animate-view-open'}`}>
      
      {/* --- ANIMATED HEADER --- */}
      <header className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] h-[88px] flex items-center px-6 ${
          isScrolled 
          ? 'bg-background-dark' 
          : 'bg-transparent'
      }`}>
        <div className="relative w-full h-full">
            
            {/* Back Button - Kept at 60% */}
            <button 
                onClick={handleBack}
                className={`absolute left-0 top-[60%] -translate-y-1/2 p-2 -ml-2 rounded-full hover:bg-zinc-100 dark:hover:bg-white/10 active:scale-90 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] text-zinc-900 dark:text-white bg-transparent ${
                    isScrolled ? 'opacity-0 -translate-x-4 pointer-events-none' : 'opacity-100 translate-x-0'
                }`}
            >
                <span className="material-symbols-outlined text-xl">arrow_back</span>
            </button>

            {/* Title - Large Title raised to 100%, Small Title kept at 60% */}
            <h1 className={`font-black text-zinc-900 dark:text-white tracking-tight absolute transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] origin-left ${
                isScrolled 
                ? 'text-2xl left-0 top-[60%] -translate-y-1/2' 
                : 'text-3xl left-0 top-[100%] -translate-y-6'
            }`}>
                Payments & Payouts
            </h1>
        </div>
      </header>

      <main className="flex-1 px-6 pt-44 pb-32 space-y-10 overflow-y-auto no-scrollbar">
        {/* Wallet Section for Sellers */}
        {isSeller && (
          <section className="bg-primary/5 border border-primary/20 rounded-[2.2rem] p-6">
            <div className="flex items-center gap-4 mb-4">
              <div className="size-12 rounded-2xl bg-primary flex items-center justify-center text-white shadow-lg shadow-primary/20">
                <span className="material-symbols-outlined font-black">wallet</span>
              </div>
              <div>
                <h4 className="font-black text-zinc-900 dark:text-white text-sm">Available Balance</h4>
                <p className="text-2xl font-black text-zinc-900 dark:text-white mt-0.5">₾{balance.toFixed(2)}</p>
              </div>
            </div>
            <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest leading-relaxed mb-6">
              Net earnings after 15% platform commission. Payouts are processed instantly.
            </p>
          </section>
        )}

        {/* Payment Methods Section */}
        <section>
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-[10px] font-black uppercase tracking-[0.25em] text-zinc-600 ml-1">Saved Methods</h3>
            {role === UserRole.EXPLORER && (
              <button 
                onClick={onAddCard}
                className="text-[10px] font-black text-primary uppercase tracking-widest bg-primary/10 px-3 py-1.5 rounded-lg active:scale-95 transition-all"
              >
                + Add Card
              </button>
            )}
          </div>
          
          <div className="flex overflow-x-auto no-scrollbar gap-4 -mx-6 px-6 pb-2">
            {cards.length > 0 ? cards.map(card => (
              <div key={card.id} className={`${card.brand === 'Visa' ? 'bg-primary' : 'bg-zinc-800'} min-w-[280px] h-44 rounded-3xl p-6 flex flex-col justify-between shadow-2xl relative overflow-hidden group border border-white/5 transition-transform hover:scale-[1.02]`}>
                <div className="absolute top-0 right-0 size-32 bg-white/5 rounded-full -mr-16 -mt-16 blur-3xl"></div>
                <div className="flex justify-between items-start">
                   <div className="size-10 bg-white/10 rounded-lg flex items-center justify-center">
                     <span className="material-symbols-outlined text-white/40">credit_card</span>
                   </div>
                   <p className="text-xs font-black uppercase tracking-widest text-white">{card.brand}</p>
                </div>
                <div>
                   <p className="text-xl font-black tracking-[0.2em] mb-4 text-white">•••• {card.last4}</p>
                   <div className="flex justify-between items-end text-white">
                      <div>
                        <p className="text-[8px] uppercase font-black text-white/40 mb-1 tracking-widest">Card Holder</p>
                        <p className="text-[10px] font-bold uppercase">ALEX JOHNSON</p>
                      </div>
                      <div>
                        <p className="text-[8px] uppercase font-black text-white/40 mb-1 tracking-widest">Expires</p>
                        <p className="text-[10px] font-bold">{card.expiry}</p>
                      </div>
                   </div>
                </div>
              </div>
            )) : (
              <div className="w-full py-12 bg-white dark:bg-surface-dark/50 border border-dashed border-zinc-200 dark:border-white/10 rounded-3xl flex flex-col items-center justify-center text-zinc-600">
                <span className="material-symbols-outlined text-4xl mb-3">add_card</span>
                <p className="text-xs font-bold uppercase tracking-widest">No cards added yet</p>
              </div>
            )}
          </div>
        </section>

        {/* Transactions Section */}
        <section>
          <h3 className="text-[10px] font-black uppercase tracking-[0.25em] text-zinc-600 mb-6 ml-1">Transaction History</h3>
          <div className="space-y-3">
            {transactions.length > 0 ? transactions.map(tx => (
              <div key={tx.id} className="bg-white dark:bg-surface-dark/50 border border-zinc-200 dark:border-white/5 p-5 rounded-3xl flex items-center gap-4 group active:scale-[0.98] transition-all">
                <div className={`size-12 rounded-2xl flex items-center justify-center transition-colors ${tx.type === 'WITHDRAWAL' ? 'bg-accent-gold/10 text-accent-gold' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 group-hover:text-primary'}`}>
                  <span className="material-symbols-outlined">{tx.type === 'WITHDRAWAL' ? 'account_balance' : 'receipt_long'}</span>
                </div>
                <div className="flex-1 overflow-hidden">
                   <p className="text-sm font-bold text-zinc-900 dark:text-white mb-0.5 truncate">{tx.serviceTitle}</p>
                   <p className="text-[10px] text-zinc-600 font-bold uppercase tracking-widest">
                     {new Date(tx.createdAt).toLocaleDateString()} • {tx.status}
                   </p>
                </div>
                <div className="text-right">
                  <p className={`text-sm font-black ${tx.type === 'WITHDRAWAL' ? 'text-accent-gold' : (tx.amount < 0 ? 'text-red-400' : 'text-zinc-900 dark:text-white')}`}>
                    {tx.type === 'WITHDRAWAL' ? '-' : (isSeller ? '+' : '-')}₾{Math.abs(tx.amount).toFixed(2)}
                  </p>
                  {isSeller && tx.type === 'PAYMENT' && (
                    <p className="text-[8px] text-zinc-600 font-black uppercase mt-1">Net: ₾{tx.netAmount.toFixed(2)}</p>
                  )}
                </div>
              </div>
            )) : (
              <div className="py-20 text-center opacity-40">
                <span className="material-symbols-outlined text-5xl mb-4">history</span>
                <p className="text-xs font-bold uppercase tracking-widest">No activity found</p>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};

export default PaymentsView;
