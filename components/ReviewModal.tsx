
import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Star, Camera, Check } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

interface ReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (rating: number, text: string, title?: string) => Promise<void>;
  title: string;
  initialRating?: number;
  initialText?: string;
  initialTitle?: string;
}

const ReviewModal: React.FC<ReviewModalProps> = ({ isOpen, onClose, onSubmit, title, initialRating = 0, initialText = '', initialTitle = '' }) => {
  const { t } = useLanguage();
  const [rating, setRating] = useState(initialRating);
  const [hoverRating, setHoverRating] = useState(0);
  const [text, setText] = useState('');
  const [reviewTitle, setReviewTitle] = useState('');
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  
  const [isPrivate, setIsPrivate] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const compressImage = (base64Str: string, maxKb: number = 100): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.src = base64Str;
      img.onload = () => {
        const MAX_WIDTH = 640;
        const MAX_HEIGHT = 640;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(base64Str);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.6;
        let compressed = canvas.toDataURL('image/jpeg', quality);
        
        while (compressed.length * 0.75 > maxKb * 1024 && quality > 0.15) {
          quality -= 0.05;
          compressed = canvas.toDataURL('image/jpeg', quality);
        }
        
        resolve(compressed);
      };
      img.onerror = () => {
        resolve(base64Str);
      };
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsCompressing(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64 = event.target?.result as string;
      if (base64) {
        const compressed = await compressImage(base64, 100);
        setUploadedImage(compressed);
      }
      setIsCompressing(false);
    };
    reader.onerror = () => {
      setIsCompressing(false);
    };
    reader.readAsDataURL(file);
  };

  const triggerFileUpload = () => {
    fileInputRef.current?.click();
  };

  const removePhoto = () => {
    setUploadedImage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  useEffect(() => {
    if (isOpen) {
      setRating(initialRating);
      setReviewTitle(initialTitle);
      
      if (initialText && initialText.trim().startsWith('{')) {
        try {
          const parsed = JSON.parse(initialText);
          setText(parsed.text || '');
          setUploadedImage(parsed.image || null);
        } catch {
          setText(initialText);
          setUploadedImage(null);
        }
      } else {
        setText(initialText);
        setUploadedImage(null);
      }
      
      setIsSuccess(false);
      setIsSubmitting(false);
      setIsPrivate(false);
    }
  }, [isOpen, initialRating, initialText]);

  const handleSubmit = async () => {
    if (rating === 0 || isCompressing || !reviewTitle.trim()) return;
    setIsSubmitting(true);
    
    const finalPayload = uploadedImage 
      ? JSON.stringify({ text, image: uploadedImage })
      : text;
    
    await onSubmit(rating, finalPayload, reviewTitle);
    
    setIsSubmitting(false);
    setIsSuccess(true);
    
    // Close after animation
    setTimeout(() => {
      onClose();
      setIsSuccess(false);
    }, 2000);
  };

  const getRatingLabel = (r: number) => {
    if (r === 0) return t('review_modal_tap_to_rate');
    const key = `review_rating_${r}`;
    // @ts-ignore
    return t(key);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[6000] bg-zinc-950 flex flex-col overflow-hidden text-white"
        >
          {isSuccess ? (
            <div className="flex flex-col items-center justify-center p-8 h-full flex-1">
              <motion.div 
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", bounce: 0.5 }}
                className="size-20 bg-white/10 rounded-full flex items-center justify-center mb-6 border border-white/20"
              >
                <Check className="size-10 text-white" />
              </motion.div>
              <motion.h3 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="text-2xl font-black text-white tracking-tight text-center"
              >
                {t('review_modal_thanks')}
              </motion.h3>
              <motion.p 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="text-white/60 mt-2 text-center"
              >
                {t('review_modal_published')}
              </motion.p>
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="flex items-center justify-between px-6 pt-12 pb-4 border-b border-white/10 shrink-0">
                <h2 className="text-xl font-bold text-white tracking-tight">{t('review_modal_title')}</h2>
                <button 
                  onClick={onClose}
                  className="size-8 rounded-full bg-white/10 flex items-center justify-center text-white/60 hover:text-white hover:bg-white/20 transition-colors"
                >
                  <X className="size-4" />
                </button>
              </div>

              {/* Scrollable Content */}
              <div className="p-6 md:p-8 overflow-y-auto custom-scrollbar flex-1 max-w-2xl mx-auto w-full">
                
                {/* Overall Rating */}
                <div className="flex flex-col items-center justify-center mb-10">
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(0)}
                        onClick={() => setRating(star)}
                        className="relative group transition-transform active:scale-90 p-1"
                      >
                        <Star 
                          className={`size-10 transition-all duration-300 ${
                            star <= (hoverRating || rating) 
                              ? 'fill-white text-white drop-shadow-[0_0_12px_rgba(255,255,255,0.4)]' 
                              : 'fill-transparent text-white/20'
                          }`}
                          strokeWidth={1.5}
                        />
                      </button>
                    ))}
                  </div>
                  <p className="text-sm text-white/50 mt-4 font-mono font-medium uppercase tracking-widest">
                    {getRatingLabel(hoverRating || rating)}
                  </p>
                </div>

                {/* Text Area & Media */}
                <div className="mb-8 space-y-4">
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={reviewTitle}
                      onChange={(e) => setReviewTitle(e.target.value)}
                      placeholder="Summarize your experience (e.g. Incredible Wine!)"
                      className="w-full bg-zinc-900 border border-white/20 text-white rounded-2xl text-lg placeholder:text-white/30 focus:border-white focus:ring-0 outline-none p-4 font-bold"
                    />
                  </div>

                  <textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder={t('review_modal_placeholder')}
                    rows={6}
                    className="w-full bg-zinc-900 border border-white/20 text-white rounded-2xl text-lg placeholder:text-white/30 focus:border-white focus:ring-0 outline-none resize-none leading-relaxed p-4"
                  />
                  
                  <div className="mt-4 flex flex-col gap-3">
                    <input 
                      type="file" 
                      ref={fileInputRef} 
                      onChange={handleFileChange} 
                      accept="image/*" 
                      className="hidden" 
                    />
                    
                    <div className="flex flex-wrap gap-3 items-center">
                      <button 
                        type="button"
                        onClick={triggerFileUpload}
                        disabled={isCompressing || isSubmitting}
                        className="flex items-center gap-2 px-4 py-2 rounded-full border border-white/15 text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white transition-all disabled:opacity-50"
                      >
                        {isCompressing ? (
                          <div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                        ) : (
                          <Camera className="size-4" />
                        )}
                        {isCompressing ? 'Compressing...' : t('review_modal_add_photos')}
                      </button>

                      {uploadedImage && (
                        <div className="relative size-16 rounded-xl overflow-hidden border border-white/20 group">
                          <img src={uploadedImage} className="w-full h-full object-cover" alt="Compressed Preview" />
                          <button
                            type="button"
                            onClick={removePhoto}
                            className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                          >
                            <X className="size-5 text-white" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Private Feedback Toggle */}
                <div className="mb-4 p-5 rounded-2xl bg-zinc-900 border border-white/10">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-bold text-white">{t('review_modal_private_label')}</span>
                    <button 
                      onClick={() => setIsPrivate(!isPrivate)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${isPrivate ? 'bg-white' : 'bg-white/15'}`}
                    >
                      <span className={`inline-block h-4 w-4 transform rounded-full transition-transform ${isPrivate ? 'bg-black translate-x-6' : 'bg-white translate-x-1'}`} />
                    </button>
                  </div>
                  <p className="text-xs text-white/40 leading-relaxed">
                    {t('review_modal_private_desc')}
                  </p>
                </div>

              </div>

              {/* Footer / Submit */}
              <div className="p-6 border-t border-white/10 bg-zinc-950 shrink-0 max-w-2xl mx-auto w-full">
                <button
                  onClick={handleSubmit}
                  disabled={isSubmitting || isCompressing || rating === 0 || !reviewTitle.trim()}
                  className="w-full py-4 bg-white hover:bg-white/90 text-black rounded-xl font-bold text-lg disabled:opacity-30 disabled:cursor-not-allowed active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <div className="size-5 border-2 border-black/30 border-t-black rounded-full animate-spin"></div>
                  ) : (
                    t('review_modal_submit')
                  )}
                </button>
              </div>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ReviewModal;
