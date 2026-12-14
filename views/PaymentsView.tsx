
import React from 'react';
import { ChevronLeft } from 'lucide-react';
import { motion } from 'motion/react';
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
  const handleBack = () => {
    onBack();
  };

  const isSeller = role !== UserRole.EXPLORER;

  return (
    <motion.div 
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 30 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-[6000] bg-white dark:bg-[#09090b] flex flex-col overflow-y-auto selection:bg-primary/30"
    >
      
      {/* --- HEADER --- */}
      <header className="pt-12 px-6 pb-4 bg-white dark:bg-[#09090b] flex items-center justify-between sticky top-0 z-[100] border-b border-gray-100 dark:border-white/5">
        <div className="flex items-center gap-3">
          <button 
            onClick={handleBack}
            className="p-1.5 -ml-1 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 active:scale-90 transition-all text-zinc-900 dark:text-white bg-transparent flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="size-6" />
          </button>

          <h1 className="font-bold text-[18px] text-zinc-900 dark:text-white tracking-tight">
            Payments & Payouts
          </h1>
        </div>
      </header>

      <main className="flex-1 px-6 pt-6 pb-32 space-y-8 overflow-y-auto">
        {/* Wallet Section for Sellers */}
        {isSeller && (
          <section className="bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-white/5 rounded-2xl p-5 sm:p-6">
            <div className="flex items-center gap-4 mb-3">
              <div className="size-11 rounded-xl bg-primary flex items-center justify-center text-white shadow-md shadow-primary/20">
                <span className="material-symbols-outlined text-xl">account_balance_wallet</span>
              </div>
              <div>
                <h4 className="font-bold text-zinc-500 dark:text-zinc-400 text-xs">Available Balance</h4>
                <p className="text-2xl font-bold text-zinc-900 dark:text-white mt-0.5">₾{balance.toFixed(2)}</p>
              </div>
            </div>
            <p className="text-zinc-400 dark:text-zinc-500 text-xs leading-relaxed">
              Net earnings after platform commission. Payouts are processed securely.
            </p>
          </section>
        )}

        {/* Payment Methods Section */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 ml-1">Saved Methods</h3>
            {role === UserRole.EXPLORER && (
              <button 
                onClick={onAddCard}
                className="text-xs font-bold text-zinc-900 dark:text-white bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 px-3 py-1.5 rounded-lg active:scale-95 transition-all cursor-pointer"
              >
                + Add Card
              </button>
            )}
          </div>
          
          <div className="flex overflow-x-auto no-scrollbar gap-4 -mx-6 px-6 pb-2">
            {cards.length > 0 ? cards.map(card => (
              <div key={card.id} className={`${card.brand === 'Visa' ? 'bg-zinc-900 text-white dark:bg-zinc-800' : 'bg-zinc-800 text-white'} min-w-[280px] h-44 rounded-2xl p-5 flex flex-col justify-between shadow-md relative overflow-hidden group border border-zinc-800 dark:border-white/10 transition-transform hover:scale-[1.01]`}>
                <div className="absolute top-0 right-0 size-32 bg-white/5 rounded-full -mr-16 -mt-16 blur-2xl"></div>
                <div className="flex justify-between items-start">
                   <div className="size-9 bg-white/10 rounded-lg flex items-center justify-center">
                     <span className="material-symbols-outlined text-white/60 text-lg">credit_card</span>
                   </div>
                   <p className="text-xs font-bold tracking-wider text-white/80">{card.brand}</p>
                </div>
                <div>
                   <p className="text-lg font-bold tracking-widest mb-3 text-white">•••• {card.last4}</p>
                   <div className="flex justify-between items-end text-white">
                      <div>
                        <p className="text-[10px] uppercase font-medium text-white/50 mb-0.5 tracking-wider">Card Holder</p>
                        <p className="text-xs font-semibold uppercase">Alex Johnson</p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase font-medium text-white/50 mb-0.5 tracking-wider">Expires</p>
                        <p className="text-xs font-semibold">{card.expiry}</p>
                      </div>
                   </div>
                </div>
              </div>
            )) : (
              <div className="w-full py-10 bg-zinc-50/50 dark:bg-zinc-900/30 border border-dashed border-zinc-200 dark:border-white/10 rounded-2xl flex flex-col items-center justify-center text-zinc-400 dark:text-zinc-500">
                <span className="material-symbols-outlined text-3xl mb-2 text-zinc-400">add_card</span>
                <p className="text-xs font-semibold">No cards added yet</p>
              </div>
            )}
          </div>
        </section>

        {/* Transactions Section */}
        <section>
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-3 ml-1">Transaction History</h3>
          <div className="space-y-2.5">
            {transactions.length > 0 ? transactions.map(tx => (
              <div key={tx.id} className="bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-white/5 p-4 sm:p-5 rounded-2xl flex items-center gap-4 group active:scale-[0.98] transition-all">
                <div className={`size-11 rounded-xl flex items-center justify-center transition-colors ${tx.type === 'WITHDRAWAL' ? 'bg-amber-500/10 text-amber-500' : 'bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 group-hover:text-primary'}`}>
                  <span className="material-symbols-outlined text-xl">{tx.type === 'WITHDRAWAL' ? 'account_balance' : 'receipt_long'}</span>
                </div>
                <div className="flex-1 overflow-hidden">
                   <p className="text-sm font-bold text-zinc-900 dark:text-white mb-0.5 truncate">{tx.serviceTitle}</p>
                   <p className="text-xs text-zinc-500 dark:text-zinc-400">
                     {new Date(tx.createdAt).toLocaleDateString()} • {tx.status}
                   </p>
                </div>
                <div className="text-right">
                  <p className={`text-sm font-bold ${tx.type === 'WITHDRAWAL' ? 'text-amber-500' : (tx.amount < 0 ? 'text-red-500' : 'text-zinc-900 dark:text-white')}`}>
                    {tx.type === 'WITHDRAWAL' ? '-' : (isSeller ? '+' : '-')}₾{Math.abs(tx.amount).toFixed(2)}
                  </p>
                  {isSeller && tx.type === 'PAYMENT' && (
                    <p className="text-[10px] text-zinc-400 dark:text-zinc-500 font-medium mt-0.5">Net: ₾{tx.netAmount.toFixed(2)}</p>
                  )}
                </div>
              </div>
            )) : (
              <div className="py-14 text-center text-zinc-400 dark:text-zinc-500">
                <span className="material-symbols-outlined text-4xl mb-2">history</span>
                <p className="text-xs font-semibold">No activity found</p>
              </div>
            )}
          </div>
        </section>
      </main>
    </motion.div>
  );
};

export default PaymentsView;
