import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Navigation, X, MapPin, Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export interface RouteStop {
  id?: string;
  locationName: string;
  durationMinutes: number;
  description: string;
  isTicketRequired: boolean;
  isScenic?: boolean; // Optional flag for photo opportunities
  lat?: number;
  lng?: number;
  imageUrl?: string;
}

interface RouteTimelineProps {
  stops: RouteStop[];
  type?: 'tour' | 'transfer';
  showImages?: boolean;
}

const TimelineList: React.FC<{ stops: RouteStop[]; onStopClick: (index: number) => void; showImages?: boolean }> = ({ stops, onStopClick, showImages = true }) => (
  <div className={`relative ${showImages ? 'pl-7' : 'pl-1'} space-y-8`}>
    {/* Vertical Line */}
    <div className="absolute left-0 top-0 bottom-0 w-px bg-zinc-200 dark:bg-zinc-800" />
    
    {stops.map((stop, index) => {
      // Calculate a mock time based on index for demonstration if actual time isn't available
      // In a real app, this would be calculated based on start time + previous durations
      const mockStartTime = new Date();
      mockStartTime.setHours(10, 0, 0, 0);
      const stopTime = new Date(mockStartTime.getTime() + index * 60 * 60 * 1000);
      const timeString = stopTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      return (
        <div key={stop.id || index} className={`relative ${showImages ? 'pl-10' : 'pl-4'} min-h-[56px] group`}>
          {/* Thumbnail or Dot */}
          {showImages ? (
            <div 
              onClick={() => stop.imageUrl && onStopClick(index)}
              className="absolute -left-7 top-0 w-14 h-14 rounded-xl overflow-hidden bg-zinc-900 flex items-center justify-center border border-white/10 z-10 cursor-zoom-in active:scale-95 transition-transform"
            >
              {stop.imageUrl ? (
                <img src={stop.imageUrl} alt={stop.locationName} className="w-full h-full object-cover" />
              ) : (
                <MapPin className="size-6 text-zinc-600" />
              )}
            </div>
          ) : null}
          
          {/* Details */}
          <div className="pt-0.5 pb-2">
            <h4 className="text-lg font-bold text-zinc-900 dark:text-white mb-1">
              {stop.locationName}
            </h4>
            
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-2">
              {timeString} • {stop.durationMinutes} mins
            </p>
            
            {stop.description && (
              <p className="text-sm text-zinc-500 dark:text-zinc-500 leading-relaxed max-w-md">
                {stop.description}
              </p>
            )}
          </div>
        </div>
      );
    })}
  </div>
);

export const RouteTimeline: React.FC<RouteTimelineProps> = ({ stops, type = 'tour', showImages = true }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedStopIndex, setSelectedStopIndex] = useState<number | null>(null);

  useEffect(() => {
    if (isModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isModalOpen]);

  if (!stops || stops.length === 0) return null;

  const previewStops = stops.slice(0, 3);
  const hasMore = stops.length > 3;

  return (
    <div className="">
      <div className="flex items-center gap-2 mb-6">
        <Navigation className="size-5 text-zinc-900 dark:text-white" />
        <div>
          <h3 className="font-bold text-lg text-zinc-900 dark:text-white tracking-tight">Route & Destinations</h3>
          <p className="text-xs text-zinc-500 font-medium mt-0.5">
            {type === 'transfer' ? 'Start -> Stop -> End' : 'Sequential timeline of activities'}
          </p>
        </div>
      </div>

      <TimelineList stops={previewStops} onStopClick={setSelectedStopIndex} showImages={showImages} />

      {hasMore && (
        <button 
          onClick={() => setIsModalOpen(true)}
          className="mt-6 w-full py-3 px-4 bg-zinc-100 dark:bg-zinc-800 rounded-xl text-sm font-bold text-zinc-900 dark:text-white hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
        >
          View all stops
        </button>
      )}

      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {isModalOpen && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="fixed inset-0 z-[99999] bg-white/90 dark:bg-zinc-950/90 backdrop-blur-3xl overflow-y-auto"
            >
              <div className="min-h-screen px-6 py-12 max-w-2xl mx-auto">
                {/* Header */}
                <div className="flex items-center justify-between mb-10">
                  <div>
                    <h2 className="text-2xl font-black text-zinc-900 dark:text-white tracking-tight">Full Itinerary</h2>
                    <p className="text-sm text-zinc-500 mt-1">{stops.length} stops total</p>
                  </div>
                  <button 
                    onClick={() => setIsModalOpen(false)}
                    className="size-10 rounded-full bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center text-zinc-900 dark:text-white hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
                  >
                    <X className="size-5" />
                  </button>
                </div>

                {/* Full Timeline */}
                <TimelineList stops={stops} onStopClick={setSelectedStopIndex} showImages={showImages} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* LIGHTBOX */}
      <AnimatePresence>
        {selectedStopIndex !== null && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100000] bg-black/90 backdrop-blur-xl flex items-center justify-center overflow-hidden"
          >
            <div 
              className="absolute inset-0 cursor-zoom-out"
              onClick={() => setSelectedStopIndex(null)}
            />
            
            <motion.button 
              initial={{ scale: 0, rotate: -90 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0, rotate: 90 }}
              onClick={() => setSelectedStopIndex(null)}
              className="absolute top-8 right-8 size-12 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center text-white border border-white/10 hover:bg-white/20 transition-colors z-[100010]"
            >
              <X className="size-6" />
            </motion.button>

            {/* Carousel Container */}
            <div className="relative w-full h-full flex items-center justify-center">
              <div 
                className="flex w-full h-full overflow-x-auto snap-x snap-mandatory no-scrollbar"
                onScroll={(e) => {
                  const container = e.currentTarget;
                  const width = container.offsetWidth;
                  const scrollLeft = container.scrollLeft;
                  if (width > 0) {
                    const index = Math.round(scrollLeft / width);
                    if (index !== selectedStopIndex) {
                      setSelectedStopIndex(index);
                    }
                  }
                }}
                ref={(el) => {
                  if (el && selectedStopIndex !== null) {
                    const cardWidth = el.offsetWidth;
                    // Only scroll on initial open to avoid fighting with user scroll
                    if (el.dataset.initialized !== 'true') {
                      el.scrollLeft = selectedStopIndex * cardWidth;
                      el.dataset.initialized = 'true';
                    }
                  }
                }}
              >
                {stops.map((stop, idx) => (
                  <div key={idx} className="w-full h-full flex-none snap-center flex items-center justify-center p-6">
                    <motion.div 
                      initial={{ scale: 0.8, opacity: 0, y: 20 }}
                      animate={{ scale: 1, opacity: 1, y: 0 }}
                      exit={{ scale: 0.8, opacity: 0, y: 20 }}
                      transition={{ type: "spring", damping: 25, stiffness: 300 }}
                      className="bg-white dark:bg-[#1c1c1e] w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl border border-zinc-200 dark:border-white/10 cursor-default"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="aspect-video w-full overflow-hidden">
                        <img 
                          src={stop.imageUrl} 
                          className="w-full h-full object-cover"
                          alt={stop.locationName}
                        />
                      </div>
                      <div className="p-8">
                        <div className="flex items-center justify-between mb-4">
                          <h3 className="text-2xl font-black text-zinc-900 dark:text-white tracking-tight">{stop.locationName}</h3>
                          <span className="px-3 py-1 bg-zinc-100 dark:bg-white/10 text-zinc-900 dark:text-white rounded-full text-xs font-bold uppercase tracking-wider">
                            {stop.durationMinutes} min
                          </span>
                        </div>
                        <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed mb-6">
                          {stop.description}
                        </p>
                        <div className="flex items-center gap-2 text-zinc-500 text-sm font-medium">
                          <Clock className="size-4" />
                          <span>Activity Stop</span>
                        </div>
                      </div>
                    </motion.div>
                  </div>
                ))}
              </div>

              {/* Navigation Indicators */}
              <div className="absolute bottom-10 left-0 right-0 flex justify-center gap-2 z-[100010]">
                {stops.map((_, idx) => (
                  <div 
                    key={idx} 
                    className={`size-1.5 rounded-full transition-all duration-300 ${idx === selectedStopIndex ? 'w-6 bg-zinc-900 dark:bg-white' : 'bg-zinc-900/20 dark:bg-white/20'}`}
                  />
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
