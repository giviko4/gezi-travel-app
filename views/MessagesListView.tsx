import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useMotionValue, useTransform } from 'motion/react';
import { ChevronLeft, MessageCircle, MessageSquare, User, Trash2, X, AlertTriangle } from 'lucide-react';
import { ChatsCircle } from '@phosphor-icons/react';
import { supabase } from '../supabase';
import { useLanguage } from '../contexts/LanguageContext';

interface Conversation {
  other_user_id: string;
  other_user_name: string;
  other_user_avatar?: string;
  last_message: string;
  last_message_time: string;
  unread_count: number;
  is_online?: boolean;
}

interface MessagesListViewProps {
  onChatClick: (otherUserId: string) => void;
  currentUserId: string;
  variant?: 'fullscreen' | 'embedded';
  onBack?: () => void;
  cachedConversations?: Conversation[];
  onCacheUpdate?: (data: Conversation[]) => void;
  onRefresh?: () => void;
}

const MessagesListView: React.FC<MessagesListViewProps> = ({ 
  onChatClick, 
  currentUserId, 
  variant = 'fullscreen', 
  onBack,
  cachedConversations = [],
  onCacheUpdate,
  onRefresh
}) => {
  const { t } = useLanguage();
  
  // Try to load initial conversations from cachedConversations prop or localStorage cache for instant 0ms hydration
  const [conversations, setConversations] = useState<Conversation[]>(() => {
    if (cachedConversations && cachedConversations.length > 0) {
      return cachedConversations;
    }
    if (currentUserId) {
      try {
        const cachedStr = localStorage.getItem(`appData_${currentUserId}`);
        if (cachedStr) {
          const parsed = JSON.parse(cachedStr);
          if (Array.isArray(parsed.messages) && parsed.messages.length > 0) {
            return parsed.messages;
          }
        }
      } catch (e) {
        console.error('[MessagesListView] Cache read failed:', e);
      }
    }
    return cachedConversations || [];
  });

  // Only show the loading spinner if we have absolutely zero conversations in memory, otherwise background revalidate in silence
  const [isLoading, setIsLoading] = useState(() => {
    const hasData = conversations && conversations.length > 0;
    return !hasData && !!onRefresh;
  });

  useEffect(() => {
    if (onRefresh) {
      const hasDataOnMount = conversations && conversations.length > 0;
      if (!hasDataOnMount) {
        setIsLoading(true);
      }
      onRefresh();
    }
  }, []);
  
  useEffect(() => {
      if (cachedConversations && cachedConversations.length > 0) {
          setConversations(cachedConversations);
          setIsLoading(false);
      } else if (cachedConversations) {
          // Keep in sync with empty parents if needed, but our sub-wipe fix guarantees this is deliberate
          setConversations(cachedConversations);
          setIsLoading(false);
      }
  }, [cachedConversations]);
  
  // Scroll State
  const [isScrolled, setIsScrolled] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Delete State
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [swipedId, setSwipedId] = useState<string | null>(null);

  const handleDeleteConversation = async (otherId: string) => {
    try {
      const { error } = await supabase
        .from('messages')
        .delete()
        .or(`and(sender_id.eq.${currentUserId},receiver_id.eq.${otherId}),and(sender_id.eq.${otherId},receiver_id.eq.${currentUserId})`);

      if (error) throw error;

      setConversations(prev => prev.filter(c => c.other_user_id !== otherId));
      if (onCacheUpdate) onCacheUpdate(conversations.filter(c => c.other_user_id !== otherId));
      setDeletingId(null);
      setSwipedId(null);
    } catch (err) {
      console.error("Error deleting conversation:", err);
      setDeletingId(null);
    }
  };

  // --- OPTIMIZED SCROLL LISTENER ---
  useEffect(() => {
    let ticking = false;
    
    const handleScroll = (e: Event) => {
        if (!ticking) {
            window.requestAnimationFrame(() => {
                const target = e.target as HTMLElement;
                const y = target.scrollTop;
                
                if (y > 10 && !isScrolled) {
                    setIsScrolled(true);
                } else if (y <= 10 && isScrolled) {
                    setIsScrolled(false);
                }
                ticking = false;
            });
            ticking = true;
        }
    };
    
    const container = scrollContainerRef.current;
    if (container) {
        container.addEventListener('scroll', handleScroll, { passive: true });
    }
    return () => container?.removeEventListener('scroll', handleScroll);
  }, [isScrolled]);

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (diffDays === 1) {
      return 'Yesterday';
    } else if (diffDays < 7) {
      return date.toLocaleDateString([], { weekday: 'short' });
    } else {
      return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }
  };

  const isImageUrl = (content: string) => {
    return content.startsWith('https://') && 
           (content.includes('.supabase.co/storage/v1/object/public/images/') || 
            content.match(/\.(jpeg|jpg|gif|png|webp)$/i));
  };

  return (
    // Fixed height container
    <div className={`bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-white font-sans flex flex-col animate-view-open transition-colors duration-300 ${
      variant === 'embedded' 
        ? 'relative w-full h-full' 
        : 'fixed inset-0 h-screen w-full z-[50]'
    }`}>
      
      <AnimatePresence>
        {deletingId && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 sm:p-0">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeletingId(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative bg-zinc-900 border border-white/10 rounded-[2rem] p-8 max-w-sm w-full shadow-2xl overflow-hidden"
            >
              <div className="flex flex-col items-center text-center">
                <div className="size-16 rounded-3xl bg-red-500/10 flex items-center justify-center mb-6">
                  <AlertTriangle className="size-8 text-red-500" />
                </div>
                <h3 className="text-xl font-black text-white mb-2">Delete Conversation?</h3>
                <p className="text-sm text-zinc-400 mb-8 leading-relaxed">
                  This will permanently delete all messages with {conversations.find(c => c.other_user_id === deletingId)?.other_user_name}. This action cannot be undone.
                </p>
                <div className="flex flex-col w-full gap-3">
                  <button 
                    onClick={() => handleDeleteConversation(deletingId)}
                    className="w-full py-4 bg-red-500 hover:bg-red-600 text-white rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] transition-all"
                  >
                    Delete forever
                  </button>
                  <button 
                    onClick={() => setDeletingId(null)}
                    className="w-full py-4 bg-zinc-800 hover:bg-zinc-700 text-white rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] transition-all"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      
      {/* --- HEADER --- */}
      <header className="pt-12 px-6 pb-4 bg-zinc-50 dark:bg-zinc-950 border-b border-zinc-200 dark:border-white/5 flex items-center justify-between sticky top-0 z-[100] transition-colors duration-300">
          <div className="flex items-center gap-4">
              {onBack && (
                  <button 
                      onClick={onBack}
                      className="p-2 -ml-2 rounded-full hover:bg-zinc-100 dark:hover:bg-white/10 active:scale-90 transition-all text-zinc-900 dark:text-white"
                  >
                      <ChevronLeft className="size-6" />
                  </button>
              )}
              <h1 className="text-[26px] font-black text-zinc-900 dark:text-white tracking-tight whitespace-nowrap">
                  Messages
              </h1>
          </div>
          {onRefresh && (
              <button 
                onClick={() => {
                  setIsLoading(true);
                  onRefresh();
                  setTimeout(() => setIsLoading(false), 1000);
                }}
                className={`p-2 rounded-full hover:bg-zinc-100 dark:hover:bg-white/10 transition-all ${isLoading ? 'animate-spin' : ''}`}
              >
                <span className="material-symbols-outlined text-zinc-500">refresh</span>
              </button>
          )}
      </header>

      <main 
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto no-scrollbar pb-32"
      >
        <div className="pt-2">
            {isLoading ? (
                // SKELETON LOADER (Replaces Spinner)
                <div className="space-y-0">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                        <div key={i} className="w-full flex items-center gap-4 py-5 px-6 border-b border-zinc-200 dark:border-white/5">
                            <div className="size-14 rounded-full bg-zinc-200 dark:bg-zinc-800 shrink-0 animate-pulse"></div>
                            <div className="flex-1 min-w-0 space-y-3">
                                <div className="flex justify-between items-center">
                                    <div className="h-4 bg-zinc-200 dark:bg-zinc-800 rounded-md w-1/3 animate-pulse"></div>
                                    <div className="h-2.5 bg-zinc-200 dark:bg-zinc-800 rounded-md w-12 animate-pulse"></div>
                                </div>
                                <div className="h-3 bg-zinc-200 dark:bg-zinc-800 rounded-md w-3/4 animate-pulse"></div>
                            </div>
                        </div>
                    ))}
                </div>
            ) : conversations.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-24 text-center">
                    <ChatsCircle size={64} className="text-zinc-600 dark:text-zinc-500 mb-6" />
                    <h3 className="text-lg font-black text-white mb-2">No messages yet</h3>
                    <p className="text-sm text-zinc-500 max-w-[200px]">Your conversations with clients will appear here.</p>
                </div>
            ) : (
            <div className="space-y-2">
                {conversations.map((conv) => {
                  const isUnread = conv.unread_count > 0;
                  const isSwiped = swipedId === conv.other_user_id;

                  return (
                    <div key={conv.other_user_id} className="relative overflow-hidden">
                      {/* Swipe Delete Background */}
                      <button 
                        onClick={() => setDeletingId(conv.other_user_id)}
                        className="absolute inset-0 bg-red-500 flex items-center justify-end px-8 text-white"
                      >
                        <div className="flex flex-col items-center gap-1">
                          <Trash2 className="size-6" />
                          <span className="text-[10px] font-black uppercase tracking-widest">Delete</span>
                        </div>
                      </button>

                      <motion.div
                        drag="x"
                        dragConstraints={{ left: -100, right: 0 }}
                        dragElastic={{ left: 0.05, right: 0 }}
                        onDragEnd={(e, info) => {
                          if (info.offset.x < -40) {
                            setSwipedId(conv.other_user_id);
                          } else {
                            setSwipedId(null);
                          }
                        }}
                        style={{ x: isSwiped ? -100 : 0 }}
                        animate={{ x: isSwiped ? -100 : 0 }}
                        transition={{ type: "tween", ease: "easeOut", duration: 0.2 }}
                        className="relative z-10 bg-zinc-50 dark:bg-zinc-950"
                      >
                        <button 
                          onClick={() => {
                            if (isSwiped) {
                              setSwipedId(null);
                            } else {
                              onChatClick(conv.other_user_id);
                            }
                          }}
                          className={`w-full flex items-center gap-4 py-5 px-6 border-b border-zinc-200 dark:border-white/5 hover:bg-zinc-100/50 dark:hover:bg-white/5 transition-all group`}
                        >
                          <div className="relative shrink-0">
                            <div className="size-14 rounded-full bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center text-zinc-500 overflow-hidden border border-zinc-200 dark:border-white/5">
                                {conv.other_user_avatar ? (
                                    <img src={conv.other_user_avatar} className="w-full h-full object-cover" alt={conv.other_user_name} />
                                ) : (
                                    <User className="size-7" />
                                )}
                            </div>
                            {conv.is_online && (
                                <div className="absolute bottom-0 right-0 size-3.5 bg-emerald-500 rounded-full border-[3px] border-zinc-50 dark:border-zinc-950"></div>
                            )}
                          </div>

                          <div className="flex-1 min-w-0 text-left">
                            <div className="flex justify-between items-baseline mb-1">
                              <h3 className="text-base font-black text-zinc-900 dark:text-white truncate pr-2">
                                  {conv.other_user_name}
                              </h3>
                              <span className={`text-[10px] font-black whitespace-nowrap uppercase tracking-widest ${isUnread ? 'text-primary' : 'text-zinc-400'}`}>
                                  {formatTime(conv.last_message_time)}
                              </span>
                            </div>
                            
                            <div className="flex items-center justify-between gap-4">
                              <p className={`text-sm truncate leading-relaxed ${isUnread ? 'text-zinc-900 dark:text-white font-bold' : 'text-zinc-500'}`}>
                                  {isImageUrl(conv.last_message) ? 'Sent a photo' : conv.last_message}
                              </p>
                              
                              {isUnread && (
                                  <div className="px-2 py-0.5 rounded-full bg-primary text-[10px] text-white font-black">
                                    {conv.unread_count}
                                  </div>
                              )}
                            </div>
                          </div>
                        </button>
                      </motion.div>
                    </div>
                  );
                })}
            </div>
            )}
        </div>
      </main>
    </div>
  );
};

export default MessagesListView;