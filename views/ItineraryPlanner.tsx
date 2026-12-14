import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';

interface ItineraryPlannerProps {
  onBack: () => void;
  onStartPlanning: () => void;
  onViewSample: () => void;
}

const ItineraryPlanner: React.FC<ItineraryPlannerProps> = ({ onBack, onStartPlanning, onViewSample }) => {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      className="p-6 pt-12 min-h-screen bg-zinc-50 dark:bg-zinc-950 pb-32"
    >
      <button onClick={onBack} className="mb-8 text-zinc-500 hover:text-zinc-900 dark:hover:text-white">
        <span className="material-symbols-outlined">arrow_back</span>
      </button>

      <div className="max-w-md mx-auto text-center space-y-6">
        <h1 className="text-4xl font-black text-primary tracking-tight">
          The Personal Itinerary Planner
        </h1>
        
        <p className="text-zinc-600 dark:text-zinc-400 text-lg leading-relaxed">
          Plan your dream trip with experts. Get personalized itineraries, restaurant reservations, and local tips.
        </p>

        <div className="flex flex-col gap-3">
          <button 
            onClick={onStartPlanning}
            className="w-full bg-primary text-white font-black py-4 rounded-2xl shadow-lg hover:bg-primary/90 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
          >
            Start Planning
            <ArrowRight size={20} />
          </button>
          
          <button 
            onClick={onViewSample}
            className="w-full bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white font-bold py-4 rounded-2xl hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-all"
          >
            View Sample Itinerary
          </button>
        </div>
      </div>
    </motion.div>
  );
};

export default ItineraryPlanner;
