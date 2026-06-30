import React from 'react';
import { motion } from 'motion/react';
import { FileText, MapPin, Coffee, Wine, Utensils } from 'lucide-react';

interface SampleItineraryProps {
  onBack: () => void;
}

const SampleItinerary: React.FC<SampleItineraryProps> = ({ onBack }) => {
  const itinerary = {
    title: 'Premium Kakheti Wine & Gastronomy Journey',
    days: [
      {
        day: 1,
        title: 'The Heart of Winemaking',
        activities: [
          { time: '09:00', icon: MapPin, title: 'Departure from Tbilisi', description: 'Private transfer to Kakheti region.' },
          { time: '11:00', icon: Wine, title: 'Exclusive Winery Visit', description: 'Guided tour of a historic Qvevri winery with tasting.' },
          { time: '13:30', icon: Utensils, title: 'Traditional Kakhetian Lunch', description: 'Farm-to-table lunch at a local family estate.' },
          { time: '16:00', icon: Coffee, title: 'Sighnaghi City Walk', description: 'Stroll through the City of Love with panoramic views.' }
        ]
      },
      {
        day: 2,
        title: 'Heritage & Flavors',
        activities: [
          { time: '10:00', icon: MapPin, title: 'Tsinandali Estate', description: 'Visit the historic house museum and gardens.' },
          { time: '12:30', icon: Utensils, title: 'Masterclass', description: 'Churchkhela making masterclass.' }
        ]
      }
    ]
  };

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

      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-black text-zinc-900 dark:text-white mb-8">{itinerary.title}</h1>
        
        <div className="space-y-8">
          {itinerary.days.map((day) => (
            <div key={day.day} className="bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-zinc-200 dark:border-white/5">
              <h2 className="text-xl font-bold text-primary mb-4">Day {day.day}: {day.title}</h2>
              <div className="space-y-4">
                {day.activities.map((activity, idx) => (
                  <div key={idx} className="flex gap-4 items-start">
                    <div className="bg-zinc-100 dark:bg-zinc-800 p-2 rounded-lg text-zinc-500">
                      <activity.icon size={20} />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-zinc-400">{activity.time}</p>
                      <h4 className="font-bold text-zinc-900 dark:text-white">{activity.title}</h4>
                      <p className="text-sm text-zinc-600 dark:text-zinc-400">{activity.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
};

export default SampleItinerary;
