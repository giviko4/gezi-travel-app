import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface LightboxProps {
  images: string[];
  index: number | null;
  onClose: () => void;
}

export const Lightbox: React.FC<LightboxProps> = React.memo(({ images, index, onClose }) => {
  const [zoom, setZoom] = useState(1);
  const [initialDistance, setInitialDistance] = useState(0);
  const [initialZoom, setInitialZoom] = useState(1);
  const [currentIndex, setCurrentIndex] = useState<number | null>(index);
  const scrollRef = useRef<HTMLDivElement>(null);

  const isInitialSet = useRef(false);

  useEffect(() => {
    if (index !== null) {
      setCurrentIndex(index);
      isInitialSet.current = false; // Reset to allow setting initial scroll
    }
  }, [index]);

  useEffect(() => {
    if (currentIndex !== null && scrollRef.current && !isInitialSet.current) {
        const container = scrollRef.current;
        container.scrollLeft = currentIndex * container.offsetWidth;
        isInitialSet.current = true;
    }
  }, [currentIndex]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      setInitialDistance(Math.sqrt(dx * dx + dy * dy));
      setInitialZoom(zoom);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && initialDistance > 0) {
      e.preventDefault();
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const newZoom = initialZoom * (distance / initialDistance);
      const clampedZoom = Math.max(1, Math.min(newZoom, 4));
      setZoom(clampedZoom);
    }
  };

  const handleTouchEnd = () => {
    setInitialDistance(0);
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const container = e.currentTarget;
    const scrollLeft = container.scrollLeft;
    const width = container.offsetWidth;
    
    const newIndex = Math.round(scrollLeft / width);
    if (newIndex !== currentIndex) {
      setCurrentIndex(newIndex);
      if (zoom !== 1) setZoom(1);
    }
  };

  return (
    <AnimatePresence>
      {index !== null && (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[5000] bg-black flex flex-col items-center justify-center overflow-hidden touch-none transform-gpu" 
          style={{ perspective: '1200px' }}
        >
          {/* Header */}
          <div className="absolute top-0 left-0 right-0 z-[5010] flex items-center justify-end px-6 pt-12 pb-6">
            <button 
              className="size-8 rounded-full bg-white/10 backdrop-blur-xl flex items-center justify-center text-white/90 active:scale-75 transition-all border border-white/10" 
              onClick={(e) => { e.stopPropagation(); onClose(); }}
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>

          {/* Image Container */}
          <div 
            ref={scrollRef} 
            onScroll={handleScroll} 
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className="w-full h-full flex overflow-x-auto snap-x snap-mandatory no-scrollbar will-change-transform" 
            style={{ WebkitOverflowScrolling: 'touch' }}
          >
            {images.map((img, idx) => (
              <motion.div 
                key={idx} 
                className="h-full w-full flex-none snap-center snap-always flex items-center justify-center relative m-0 overflow-hidden bg-black" 
                style={{ scrollSnapStop: 'always' }} 
                onClick={() => onClose()}
              >
                <div className="parallax-img-wrapper relative flex items-center justify-center w-full h-full transform-gpu">
                  <img
                    src={img}
                    className="parallax-img max-w-[95%] max-h-[85vh] w-auto h-auto object-contain rounded-[2rem] shadow-2xl shadow-black/80 will-change-transform"
                    style={{ transform: idx === currentIndex ? `scale(${zoom})` : 'scale(1)' }}
                    alt={`Photo ${idx}`}
                    onClick={(e) => e.stopPropagation()}
                  />
                </div>
              </motion.div>
            ))}
          </div>

          {/* Dots Pagination with Scroll Effect */}
          <div className="absolute bottom-12 left-0 right-0 flex items-center justify-center z-[5010] pointer-events-none px-6">
            <div className="flex items-center justify-center w-full max-w-[140px] overflow-hidden">
                <div 
                  className="flex items-center gap-2 transition-transform duration-500 ease-[0.22, 1, 0.36, 1] transform-gpu" 
                  style={{ 
                    transform: images.length > 5 
                      ? `translateX(${(Math.max(0, Math.min(currentIndex || 0, images.length - 1) - 2)) * -14}px)` 
                      : 'none' 
                  }}
                >
                    {images.map((_, idx) => (
                        <div 
                          key={idx} 
                          className={`rounded-full transition-all duration-500 ease-[0.22, 1, 0.36, 1] flex-shrink-0 ${
                            idx === currentIndex 
                              ? 'w-4 h-1.5 bg-white shadow-[0_0_12px_rgba(255,255,255,0.7)]' 
                              : 'w-1.5 h-1.5 bg-white/20'
                          }`}
                        />
                    ))}
                </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});
