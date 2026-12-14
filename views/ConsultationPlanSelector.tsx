import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Check, ArrowRight } from 'lucide-react';

interface Plan {
  id: string;
  name: string;
  price: number;
  features: string[];
  description: string;
}

const PLANS: Plan[] = [
  {
    id: 'essential',
    name: 'Essential',
    price: 150,
    description: 'Perfect for quick trip planning.',
    features: ['Custom Itinerary', 'Local Tips', 'Email Support']
  },
  {
    id: 'curated',
    name: 'Curated',
    price: 300,
    description: 'Everything in Essential + more.',
    features: ['Everything in Essential', 'Priority Support', 'Restaurant Reservations']
  },
  {
    id: 'signature',
    name: 'Signature',
    price: 500,
    description: 'The ultimate premium experience.',
    features: ['Everything in Curated', '24/7 Concierge', 'Private Driver Access']
  }
];

interface ConsultationPlanSelectorProps {
  onBack: () => void;
  onComplete: (plan: Plan) => void;
}

const ConsultationPlanSelector: React.FC<ConsultationPlanSelectorProps> = ({ onBack, onComplete }) => {
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handlePay = () => {
    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      setIsSuccess(true);
    }, 3000);
  };

  if (isProcessing) {
    return (
      <div className="fixed inset-0 bg-zinc-950 z-50 flex items-center justify-center">
        <div className="text-white text-2xl font-bold animate-pulse">Processing...</div>
      </div>
    );
  }

  if (isSuccess) {
    return (
      <div className="fixed inset-0 bg-zinc-950 z-50 flex flex-col items-center justify-center p-6">
        <h2 className="text-2xl font-black text-white mb-2 text-center">Thank you! Your request is received.</h2>
        <p className="text-zinc-400 mb-8 text-center">Our expert is already working on your plan.</p>
        <div className="flex flex-wrap items-center justify-center gap-2 text-sm text-zinc-400 mb-12">
          <span className="bg-zinc-800 px-3 py-1 rounded-full">📋 მიღებულია</span>
          <span className="text-zinc-600">----</span>
          <span className="text-zinc-600">✍️ ექსპერტი მუშაობს</span>
          <span className="text-zinc-600">----</span>
          <span className="text-zinc-600">✅ გეგმა მზადაა</span>
        </div>
        <button 
          onClick={() => {/* Navigate to chat */}}
          className="w-full max-w-md bg-teal-500 text-white font-black text-lg py-5 px-8 rounded-2xl shadow-xl hover:bg-teal-600 transition-all"
        >
          Chat with Expert
        </button>
      </div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className="p-6 pt-12 min-h-screen bg-zinc-50 dark:bg-zinc-950 pb-48"
    >
      <button onClick={onBack} className="mb-8 text-zinc-500 hover:text-zinc-900 dark:hover:text-white">
        <span className="material-symbols-outlined">arrow_back</span>
      </button>

      <div className="max-w-5xl mx-auto">
        <h1 className="text-3xl font-black text-zinc-900 dark:text-white mb-2 text-center">Choose Your Plan</h1>
        <p className="text-zinc-500 text-center mb-12">Select the level of support that fits your travel style.</p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          {PLANS.map((plan) => (
            <div 
              key={plan.id}
              className={`bg-zinc-900 rounded-2xl border p-6 flex flex-col transition-all ${selectedPlan?.id === plan.id ? 'border-white ring-2 ring-white/20' : 'border-white/10'}`}
            >
              <h3 className="text-xl font-bold text-white mb-2">{plan.name}</h3>
              <p className="text-zinc-400 text-sm mb-4">{plan.description}</p>
              <div className="text-3xl font-black text-white mb-6">₾{plan.price}</div>
              
              <ul className="space-y-3 mb-8 flex-grow">
                {plan.features.map((feature, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-zinc-300">
                    <Check size={16} className="text-white" />
                    {feature}
                  </li>
                ))}
              </ul>

              <button 
                onClick={() => setSelectedPlan(plan)}
                className={`w-full py-3 rounded-xl font-bold transition-all ${selectedPlan?.id === plan.id ? 'bg-white text-zinc-900' : 'bg-zinc-800 text-white hover:bg-zinc-700'}`}
              >
                {selectedPlan?.id === plan.id ? 'Selected' : 'Select Plan'}
              </button>
            </div>
          ))}
        </div>

        {selectedPlan && (
          <motion.div 
            initial={{ opacity: 0, y: 100 }}
            animate={{ opacity: 1, y: 0 }}
            className="fixed bottom-20 left-0 right-0 p-6 z-50"
          >
            <div className="max-w-md mx-auto">
              <button 
                onClick={handlePay}
                className="w-full bg-white text-zinc-900 font-bold py-3 px-6 rounded-xl shadow-lg hover:bg-zinc-100 transition-all flex items-center justify-center gap-2"
              >
                Pay & Start Planning
                <ArrowRight size={20} />
              </button>
            </div>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
};

export default ConsultationPlanSelector;
