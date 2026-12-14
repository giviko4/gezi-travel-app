import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, Search, Star, Flag } from 'lucide-react';
import { Review } from '../types';
import { useLanguage } from '../contexts/LanguageContext';

interface AllReviewsModalProps {
  isOpen: boolean;
  onClose: () => void;
  reviews: Review[];
  title: string;
  targetReviewId?: string | null;
}

const AllReviewsModal: React.FC<AllReviewsModalProps> = ({ isOpen, onClose, reviews, title, targetReviewId }) => {
  const { t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');

  // Stats calculation
  const stats = useMemo(() => {
    const total = reviews.length;
    let sum = 0;
    const dist = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    
    reviews.forEach(r => {
      sum += r.rating;
      if (dist[r.rating as keyof typeof dist] !== undefined) {
        dist[r.rating as keyof typeof dist]++;
      }
    });

    const average = total > 0 ? (sum / total).toFixed(1) : '0.0';
    
    return {
      total,
      average,
      distribution: [5, 4, 3, 2, 1].map(stars => ({
        stars,
        count: dist[stars as keyof typeof dist],
        percentage: total > 0 ? (dist[stars as keyof typeof dist] / total) * 100 : 0
      }))
    };
  }, [reviews]);

  // Filtering & Search
  const filteredReviews = useMemo(() => {
    return reviews.filter(r => {
      let text = r.content;
      if (text && text.trim().startsWith('{')) {
        try {
          const parsed = JSON.parse(text);
          text = parsed.text || '';
        } catch { }
      }
      if (searchQuery && !text.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      return true;
    });
  }, [reviews, searchQuery]);

  const [zoomImage, setZoomImage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && targetReviewId) {
      const timer = setTimeout(() => {
        const element = document.getElementById(`review-${targetReviewId}`);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen, targetReviewId]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 200 }}
          className="fixed inset-0 z-[6000] bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-white flex flex-col overflow-hidden overscroll-contain"
        >
          {/* Header */}
          <div className="flex items-center gap-4 px-4 pt-12 pb-4 sm:pt-6 sm:pb-4 border-b border-zinc-100 dark:border-white/5 sticky top-0 bg-zinc-50 dark:bg-zinc-950 z-20">
            <button
              onClick={onClose}
              className="size-10 flex items-center justify-center rounded-full hover:bg-zinc-200 dark:hover:bg-white/10 transition-colors active:scale-95"
            >
              <ChevronLeft className="size-7" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto w-full custom-scrollbar overscroll-contain">
            <div className="px-6 py-8 space-y-10 max-w-2xl mx-auto">
              
              {/* Search Bar */}
              <div className="relative mb-8">
                <Search className="absolute left-5 top-1/2 -translate-y-1/2 size-4 text-zinc-400 dark:text-white/40" />
                <input 
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search e.g. Guide"
                  className="w-full bg-transparent border border-zinc-200 dark:border-white/20 rounded-full py-2.5 pl-12 pr-6 text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-white/40 focus:outline-none focus:border-zinc-900 dark:focus:border-white transition-all text-base font-medium"
                />
              </div>

              {/* Rating Summary Header */}
              <div className="space-y-8">
                <div className="space-y-4">
                  <div className="text-4xl font-bold">{stats.average}</div>
                  <div className="flex gap-0.5">
                    {[1, 2, 3, 4, 5].map(s => (
                      <Star 
                        key={s} 
                        className={`size-5 ${s <= Math.round(Number(stats.average)) ? 'fill-amber-400 text-amber-400' : 'fill-zinc-200 dark:fill-white/10 text-zinc-200 dark:text-white/10'}`} 
                      />
                    ))}
                  </div>
                  <div className="text-base font-bold">
                    {stats.total} Reviews
                  </div>
                </div>

                {/* Distribution Chart */}
                <div className="space-y-2">
                  {stats.distribution.map(d => (
                    <div key={d.stars} className="flex items-center gap-4 text-sm font-bold">
                      <span className="w-14 shrink-0">{d.stars} stars</span>
                      <div className="flex-1 h-1 bg-zinc-200 dark:bg-white/5 rounded-full overflow-hidden flex">
                        <div 
                          className="h-full bg-zinc-900 dark:bg-white rounded-full transition-all duration-1000"
                          style={{ width: `${d.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-2">
                  <p className="text-sm font-bold underline decoration-zinc-300 dark:decoration-white/20 underline-offset-4">
                    We perform checks on reviews
                  </p>
                </div>
              </div>

              {/* Reviews List */}
              <div className="space-y-12">
                {filteredReviews.length === 0 ? (
                  <div className="text-center py-20 text-zinc-500 dark:text-white/40 font-medium font-mono text-sm uppercase tracking-widest bg-white dark:bg-white/5 rounded-3xl border border-zinc-200 dark:border-white/10">
                    <p>No matches found</p>
                  </div>
                ) : (
                  filteredReviews.map(rev => {
                    let displayText = rev.content;
                    let reviewImage: string | null = null;
                    
                    if (rev.content && rev.content.trim().startsWith('{')) {
                      try {
                        const parsed = JSON.parse(rev.content);
                        displayText = parsed.text || '';
                        reviewImage = parsed.image || null;
                      } catch (e) {}
                    }

                    return (
                      <div id={`review-${rev.id}`} key={rev.id} className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-both">
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map(i => (
                            <Star 
                              key={i} 
                              className={`size-4 ${i <= rev.rating ? 'fill-amber-400 text-amber-400' : 'fill-zinc-200 dark:fill-white/10 text-zinc-200 dark:text-white/10'}`} 
                            />
                          ))}
                        </div>
                        
                        <div className="flex flex-col md:flex-row gap-6">
                          <div className="flex-1 space-y-2">
                            {rev.title && (
                              <h4 className="text-base font-bold leading-tight">
                                {rev.title}
                              </h4>
                            )}
                            <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed font-bold">
                              {displayText}
                            </p>
                          </div>
                          
                          {reviewImage && (
                            <div 
                              onClick={() => setZoomImage(reviewImage)}
                              className="w-48 aspect-video rounded-xl overflow-hidden border border-zinc-200 dark:border-white/10 cursor-pointer shrink-0"
                            >
                              <img src={reviewImage} className="w-full h-full object-cover" alt="Review" />
                            </div>
                          )}
                        </div>
                        
                        <div className="flex items-center justify-between pt-1">
                          <div className="flex items-center gap-3">
                            <div className="size-10 rounded-full bg-zinc-200 dark:bg-white/10 flex items-center justify-center font-bold text-sm overflow-hidden shrink-0 border border-zinc-200 dark:border-white/10">
                              {rev.userAvatar ? (
                                <img src={rev.userAvatar} className="w-full h-full object-cover" alt={rev.userName} />
                              ) : (
                                rev.userName.charAt(0).toUpperCase()
                              )}
                            </div>
                            <div className="space-y-0.5">
                              <p className="text-sm font-bold">{rev.userName}</p>
                              <p className="text-xs font-bold text-zinc-500 dark:text-white/40">
                                {new Date(rev.createdAt).toLocaleDateString(undefined, { 
                                  month: 'short', 
                                  year: 'numeric' 
                                })}
                              </p>
                            </div>
                          </div>
                          <button className="size-8 flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors">
                            <Flag className="size-4" />
                          </button>
                        </div>
                        
                        <div className="h-px bg-zinc-100 dark:bg-white/5 w-full mt-6" />
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Zoom Image Lightbox */}
          <AnimatePresence>
            {zoomImage && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setZoomImage(null)}
                className="fixed inset-0 z-[7000] bg-black/90 flex items-center justify-center p-6 cursor-zoom-out"
              >
                <motion.img
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.9, opacity: 0 }}
                  src={zoomImage}
                  className="max-w-full max-h-[80vh] rounded-2xl object-contain shadow-2xl border border-white/10"
                  alt="Zoomed"
                />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default AllReviewsModal;

