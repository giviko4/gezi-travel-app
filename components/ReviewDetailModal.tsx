
import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Star, Maximize2 } from 'lucide-react';
import { Review } from '../types';
import { useLanguage } from '../contexts/LanguageContext';

interface ReviewDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  review: Review | null;
  onImageZoom?: (image: string) => void;
}

const ReviewDetailModal: React.FC<ReviewDetailModalProps> = ({ 
  isOpen, 
  onClose, 
  review,
  onImageZoom 
}) => {
  const { t } = useLanguage();
  
  if (!review) return null;

  let displayText = review.content;
  let reviewImage: string | undefined = undefined;
  
  if (review.content && review.content.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(review.content);
      displayText = parsed.text || '';
      reviewImage = parsed.image || undefined;
    } catch (e) {
      // fallback to plain content
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ type: 'spring', damping: 25, stiffness: 280 }}
          className="fixed inset-0 z-[7000] bg-zinc-50 dark:bg-zinc-950 flex flex-col items-center overflow-y-auto overflow-x-hidden overscroll-contain text-zinc-900 dark:text-white"
        >
          <div className="w-full min-h-full flex flex-col max-w-3xl mx-auto px-6 py-8">
            {/* Top Bar */}
            <div className="flex justify-end w-full mb-10">
              <button 
                onClick={onClose}
                className="size-10 rounded-full bg-zinc-200 dark:bg-white/10 hover:bg-zinc-300 dark:hover:bg-white/20 flex items-center justify-center transition-colors"
                aria-label="Close"
              >
                <X className="size-6" />
              </button>
            </div>

            {/* Author Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-12">
              <div className="flex items-center gap-5">
                <div className="size-14 rounded-full border border-zinc-200 dark:border-white/20 overflow-hidden shrink-0 flex items-center justify-center bg-zinc-200 dark:bg-white/5 text-zinc-500 dark:text-white/50 text-xl font-bold">
                  {review.userAvatar ? (
                    <img src={review.userAvatar} className="w-full h-full object-cover" alt={review.userName} />
                  ) : (
                    <span className="uppercase">{review.userName.charAt(0)}</span>
                  )}
                </div>
                <div>
                  <h3 className="text-xl font-bold leading-tight mb-1">{review.userName}</h3>
                  <p className="text-sm font-medium tracking-wide text-zinc-500 dark:text-white/40">
                    {new Date(review.createdAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}
                  </p>
                </div>
              </div>
            </div>
              
            {/* Rating and Title Section */}
            <div className="flex flex-col gap-4 mb-8">
              <div className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star 
                    key={s} 
                    className={`size-5 ${s <= review.rating ? 'fill-amber-400 text-amber-400' : 'text-zinc-300 dark:text-white/20'}`} 
                  />
                ))}
              </div>
              {review.title && (
                <h4 className="text-2xl font-bold leading-tight">
                  {review.title}
                </h4>
              )}
            </div>

            {/* Content Section */}
            <div className="px-2 sm:px-4 mb-10">
              <p className="text-lg leading-relaxed whitespace-pre-wrap font-medium text-zinc-800 dark:text-zinc-200">
                {displayText}
              </p>
            </div>

            {/* Media Section */}
            {reviewImage && (
              <div className="w-full flex justify-center mb-10">
                <img 
                  src={reviewImage} 
                  className="max-w-full max-h-[500px] rounded-2xl object-contain border border-zinc-200 dark:border-white/10 shadow-lg" 
                  alt="Review media" 
                />
              </div>
            )}
            
            <div className="mt-16 pb-12" />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ReviewDetailModal;
