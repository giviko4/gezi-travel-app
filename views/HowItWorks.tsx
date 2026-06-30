import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, ClipboardList, MessageCircle, FileText } from 'lucide-react';

interface HowItWorksProps {
  onBack: () => void;
  onContinue: () => void;
}

const HowItWorks: React.FC<HowItWorksProps> = ({ onBack, onContinue }) => {
  const steps = [
    {
      icon: ClipboardList,
      title: 'Fill in details',
      description: 'Specify your trip duration, budget, and interests.'
    },
    {
      icon: MessageCircle,
      title: 'Talk to an expert',
      description: 'Refine your itinerary details directly in chat.'
    },
    {
      icon: FileText,
      title: 'Get the plan',
      description: 'Receive a PDF itinerary and book everything with one click.'
    }
  ];

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className="p-6 pt-12 min-h-screen bg-zinc-50 dark:bg-zinc-950 pb-32"
    >
      <button onClick={onBack} className="mb-8 text-zinc-500 hover:text-zinc-900 dark:hover:text-white">
        <span className="material-symbols-outlined">arrow_back</span>
      </button>

      <h1 className="text-3xl font-black text-zinc-900 dark:text-white mb-8">How it Works</h1>
      
      <div className="space-y-6 mb-12">
        {steps.map((step, index) => (
          <div key={index} className="flex gap-4 items-start">
            <div className="bg-primary/10 p-3 rounded-2xl text-primary">
              <step.icon size={24} />
            </div>
            <div>
              <h3 className="font-bold text-zinc-900 dark:text-white">{step.title}</h3>
              <p className="text-sm text-zinc-500">{step.description}</p>
            </div>
          </div>
        ))}
      </div>

      <button 
        onClick={onContinue}
        className="w-full bg-primary text-white font-black py-4 rounded-2xl shadow-lg hover:bg-primary/90 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
      >
        Continue
        <ArrowRight size={20} />
      </button>
    </motion.div>
  );
};

export default HowItWorks;
