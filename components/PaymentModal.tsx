import React, { useState, useEffect } from 'react';
import { DynamicPriceDisplay } from './DynamicPriceDisplay';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPay: () => void;
  amount: number;
  currency: string;
  itemName: string;
}

const PaymentModal: React.FC<PaymentModalProps> = ({ isOpen, onClose, onPay, amount, currency, itemName }) => {
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [name, setName] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [step, setStep] = useState<'card' | 'processing' | 'success'>('card');
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    if(isOpen) {
        setIsExiting(false);
        setStep('card');
        setCardNumber('');
        setExpiry('');
        setCvc('');
        setName('');
        setIsProcessing(false);
    }
  }, [isOpen]);

  const handleClose = () => {
      setIsExiting(true);
      setTimeout(() => {
          onClose();
          setIsExiting(false); // Reset for next time (though unmounted usually)
      }, 400); // Matches animation duration
  };

  if (!isOpen) return null;

  const handlePay = () => {
    if (!cardNumber || !expiry || !cvc || !name) {
        alert("Please fill in all card details");
        return;
    }
    
    // Prevent double clicking
    if (isProcessing || step !== 'card') return;
    
    setStep('processing');
    setIsProcessing(true);

    // Simulate Network Request
    setTimeout(() => {
        setStep('success');
        setTimeout(() => {
            onPay();
            handleClose();
        }, 1500);
    }, 2000);
  };

  // Format Card Number
  const handleCardInput = (e: React.ChangeEvent<HTMLInputElement>) => {
      let val = e.target.value.replace(/\D/g, '').substring(0, 16);
      val = val.match(/.{1,4}/g)?.join(' ') || val;
      setCardNumber(val);
  };

  // Format Expiry
  const handleExpiryInput = (e: React.ChangeEvent<HTMLInputElement>) => {
      let val = e.target.value.replace(/\D/g, '').substring(0, 4);
      if (val.length >= 3) {
          val = `${val.substring(0,2)}/${val.substring(2,4)}`;
      }
      setExpiry(val);
  };

  return (
    <div className={`fixed inset-0 z-[7000] bg-black/90 backdrop-blur-md flex items-center justify-center p-6 ${isExiting ? 'animate-view-close' : 'animate-view-open'}`}>
      <div className="w-full max-w-sm relative">
        
        {step === 'processing' && (
            <div className="bg-surface-dark border border-zinc-200 dark:border-white/10 rounded-[2.5rem] p-10 flex flex-col items-center justify-center text-center shadow-2xl h-[400px]">
                <div className="size-20 border-4 border-primary border-t-transparent rounded-full animate-spin mb-6"></div>
                <h3 className="text-xl font-black text-zinc-900 dark:text-white animate-pulse">Processing Payment...</h3>
                <p className="text-xs text-zinc-500 mt-2 font-bold uppercase tracking-widest">Securing transaction</p>
            </div>
        )}

        {step === 'success' && (
            <div className="bg-surface-dark border border-accent-green/20 rounded-[2.5rem] p-10 flex flex-col items-center justify-center text-center shadow-2xl h-[400px]">
                <div className="size-20 bg-accent-green rounded-full flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(134,227,168,0.4)] animate-view-open">
                    <span className="material-symbols-outlined text-4xl text-black font-black">check</span>
                </div>
                <h3 className="text-2xl font-black text-zinc-900 dark:text-white">Payment Successful!</h3>
                <p className="text-xs text-zinc-500 mt-2 font-bold uppercase tracking-widest">Booking Confirmed</p>
            </div>
        )}

        {step === 'card' && (
            <div className="bg-surface-dark border border-zinc-200 dark:border-white/10 rounded-[2.5rem] p-6 shadow-2xl relative overflow-hidden">
                {/* Close Button Inside Card */}
                <button 
                    onClick={handleClose} 
                    className="absolute top-5 right-5 size-8 rounded-full bg-zinc-100 dark:bg-white/10 flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white active:scale-90 transition-all z-20"
                >
                    <span className="material-symbols-outlined text-lg">close</span>
                </button>

                <div className="mb-6 text-center mt-2">
                    <p className="text-[10px] font-black uppercase tracking-widest text-zinc-500 mb-1">Total Amount</p>
                    <div className="flex justify-center">
                        <DynamicPriceDisplay priceGEL={amount} layout="detail" className="items-center" />
                    </div>
                    <p className="text-xs text-primary font-bold mt-1">{itemName}</p>
                </div>

                {/* Visual Card - Always Dark for Premium Look */}
                <div className="bg-gradient-to-br from-zinc-800 to-black border border-white/10 rounded-2xl p-5 mb-6 shadow-lg relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10">
                        <span className="material-symbols-outlined text-6xl text-white force-text-white">contactless</span>
                    </div>
                    <div className="flex justify-between items-start mb-8">
                        <span className="material-symbols-outlined text-2xl text-white/80 force-text-white">credit_card</span>
                        <span className="text-[10px] font-black text-white/50 force-text-white uppercase tracking-widest">Debit</span>
                    </div>
                    <p className="text-xl font-mono text-white force-text-white tracking-widest mb-4 shadow-black drop-shadow-md">
                        {cardNumber || '•••• •••• •••• ••••'}
                    </p>
                    <div className="flex justify-between items-end">
                        <div>
                            <p className="text-[7px] font-black text-white/40 force-text-white uppercase tracking-widest mb-0.5">Card Holder</p>
                            <p className="text-xs font-bold text-white force-text-white uppercase tracking-wider">{name || 'YOUR NAME'}</p>
                        </div>
                        <div>
                            <p className="text-[7px] font-black text-white/40 force-text-white uppercase tracking-widest mb-0.5">Expires</p>
                            <p className="text-[10px] font-bold text-white force-text-white">{expiry || 'MM/YY'}</p>
                        </div>
                    </div>
                </div>

                {/* Inputs */}
                <div className="space-y-4">
                    <input 
                        value={cardNumber}
                        onChange={handleCardInput}
                        placeholder="0000 0000 0000 0000"
                        className="w-full h-12 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/5 rounded-xl px-4 text-zinc-900 dark:text-white text-sm font-bold outline-none focus:border-primary/50 transition-all placeholder:text-zinc-400 dark:placeholder:text-zinc-700"
                    />
                    <div className="grid grid-cols-2 gap-4">
                        <input 
                            value={expiry}
                            onChange={handleExpiryInput}
                            placeholder="MM/YY"
                            className="w-full h-12 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/5 rounded-xl px-4 text-zinc-900 dark:text-white text-sm font-bold outline-none focus:border-primary/50 transition-all placeholder:text-zinc-400 dark:placeholder:text-zinc-700"
                        />
                        <input 
                            value={cvc}
                            onChange={(e) => setCvc(e.target.value.replace(/\D/g, '').substring(0,3))}
                            placeholder="CVC"
                            className="w-full h-12 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/5 rounded-xl px-4 text-zinc-900 dark:text-white text-sm font-bold outline-none focus:border-primary/50 transition-all placeholder:text-zinc-400 dark:placeholder:text-zinc-700"
                        />
                    </div>
                    <input 
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Cardholder Name"
                        className="w-full h-12 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/5 rounded-xl px-4 text-zinc-900 dark:text-white text-sm font-bold outline-none focus:border-primary/50 transition-all placeholder:text-zinc-400 dark:placeholder:text-zinc-700"
                    />
                </div>

                <button 
                    onClick={handlePay}
                    disabled={isProcessing}
                    className="w-full h-14 bg-primary text-white rounded-2xl font-black uppercase tracking-widest shadow-xl shadow-primary/20 active:scale-95 transition-all mt-6 flex items-center justify-center gap-2 force-text-white disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <span className="material-symbols-outlined text-lg">lock</span>
                    {isProcessing ? 'Processing...' : 'Pay Securely'}
                </button>
                
                <div className="flex justify-center items-center gap-2 mt-4 opacity-40">
                    <span className="material-symbols-outlined text-[10px] text-zinc-400">verified_user</span>
                    <p className="text-[9px] font-bold text-zinc-400">End-to-end encrypted</p>
                </div>
            </div>
        )}
      </div>
    </div>
  );
};

export default PaymentModal;