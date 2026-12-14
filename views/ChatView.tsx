import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import { PaperPlaneTilt } from "@phosphor-icons/react";
import { supabase } from '../supabase';
import { UserRole, Tour } from '../types';
import { Check, CheckCheck } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  created_at: string;
  is_read?: boolean;
  clientId?: string;
}

interface ChatViewProps {
  id: string;
  tours: Tour[];
  onBack: () => void;
  viewerRole: UserRole;
  isGroup?: boolean;
  onMessagesRead?: () => void;
  onSync?: () => void;
  initialProfile?: { full_name: string; avatar_url: string | null };
}

const ChatView: React.FC<ChatViewProps> = ({ 
  id: otherUserId, 
  onBack, 
  onMessagesRead, 
  onSync,
  initialProfile 
}) => {
  const { t } = useLanguage();
  const [isExiting, setIsExiting] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [myId, setMyId] = useState<string | null>(null);
  const [otherUserName, setOtherUserName] = useState(initialProfile?.full_name || 'User');
  const [otherUserAvatar, setOtherUserAvatar] = useState<string | null>(initialProfile?.avatar_url || null);
  const [recipientLastSeenAt, setRecipientLastSeenAt] = useState<string | null>(null);
  const setupInProgressRef = useRef<string | null>(null);
  const [initialScrolled, setInitialScrolled] = useState(false);
  const [isOtherUserTyping, setIsOtherUserTyping] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null);
  const [showMenu, setShowMenu] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportCategory, setReportCategory] = useState('');
  const [reportDescription, setReportDescription] = useState('');
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const [reportSuccess, setReportSuccess] = useState(false);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastBroadcastRef = useRef<number>(0);
  
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Handle safe localStorage setting
  const safeSetChatCache = (key: string, value: string) => {
    // Step 3: Size check (2MB)
    if (value.length > 2000000) {
      console.warn(`Chat data too large. Skipping cache.`);
      return;
    }

    try {
      localStorage.setItem(key, value);
    } catch (e) {
      if (e instanceof DOMException && (
        e.name === 'QuotaExceededError' ||
        e.name === 'NS_ERROR_DOM_QUOTA_REACHED'
      )) {
        console.error('Cache cleared due to limit');
        localStorage.clear();
        
        try {
          localStorage.setItem(key, value);
        } catch (retryError) {
          console.error('Chat cache still failing after clear', retryError);
        }
      }
    }
  };

  // Update cache when messages change (limiting to 50 for safety)
  useEffect(() => {
    if (myId && otherUserId && messages.length > 0) {
      const cacheKey = `chat_messages_${myId}_${otherUserId}`;
      const toCache = messages.slice(-50); // Hard limit of 50 messages for cache
      safeSetChatCache(cacheKey, JSON.stringify(toCache));
    }
  }, [messages, myId, otherUserId]);

  // Mark messages as read
  const markAsRead = async (userId: string) => {
    if (!userId || !otherUserId) return;
    
    console.log(`markAsRead: Attempting to mark messages as read. Receiver: ${userId}, Sender: ${otherUserId}`);
    
    // First, update local state optimistically
    setMessages(prev => {
      let changed = false;
      const updated = prev.map(m => {
        if (m.sender_id === otherUserId && m.receiver_id === userId && !m.is_read) {
          changed = true;
          return { ...m, is_read: true };
        }
        return m;
      });
      return changed ? updated : prev;
    });

    const { data, error } = await supabase
      .from('messages')
      .update({ is_read: true })
      .eq('sender_id', otherUserId)
      .eq('receiver_id', userId)
      .eq('is_read', false)
      .select();
    
    if (error) {
      console.error('markAsRead: Error updating messages in DB:', error);
    } else {
      console.log('markAsRead: DB update successful. Count:', data?.length || 0);
      if (data && data.length > 0) {
        if (onMessagesRead) onMessagesRead();
      }
    }
  };

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({
        top: scrollContainerRef.current.scrollHeight,
        behavior: behavior
      });
    }
  };

  useLayoutEffect(() => {
    if (messages.length > 0 && scrollContainerRef.current) {
      const scroll = () => {
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
        }
      };

      if (!initialScrolled) {
        // Initial scroll - use requestAnimationFrame to ensure layout is ready
        requestAnimationFrame(scroll);
        setInitialScrolled(true);
      } else if (!isLoading && initialScrolled) {
        // After DB sync is complete
        requestAnimationFrame(scroll);
      }
    }
  }, [messages.length, initialScrolled, isLoading]);

  // Initial setup: Get My ID
  useEffect(() => {
    const getMyId = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        setMyId(session.user.id);
      }
    };
    getMyId();
  }, []);

  // Chat logic: Fetch messages and setup subscription
  useEffect(() => {
    if (!myId) return;

    // Prevention of duplicate setup for the same session/user
    const setupId = `${myId}-${otherUserId}`;
    if (setupInProgressRef.current === setupId) return;
    setupInProgressRef.current = setupId;

    const controller = new AbortController();

    const setupChat = async () => {
      // 1. Load Cache
      const cacheKey = `chat_messages_${myId}_${otherUserId}`;
      const saved = localStorage.getItem(cacheKey);
      let initialMessages: Message[] = [];
      if (saved) {
        try {
          initialMessages = JSON.parse(saved);
          setMessages(initialMessages);
        } catch (e) {
          console.error("Error parsing cached messages", e);
        }
      }

      // 2. Surgical Fetch Profile always for last_seen_at
      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name, avatar_url, last_seen_at')
        .eq('id', otherUserId)
        .maybeSingle();
      
      if (profile && !controller.signal.aborted) {
          if (!initialProfile || !initialProfile.full_name) {
              setOtherUserName(profile.full_name);
              setOtherUserAvatar(profile.avatar_url);
          }
          setRecipientLastSeenAt(profile.last_seen_at);
      }

      // 3. Fetch Latest Messages from DB (Sync)
      if (controller.signal.aborted) return;
      
      const { data: dbMsgs, error: fetchError } = await supabase
        .from('messages')
        .select('id, sender_id, receiver_id, content, is_read, created_at')
        .or(`and(sender_id.eq.${myId},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${myId})`)
        .order('created_at', { ascending: false })
        .limit(50);

      if (fetchError) {
        console.error("Error fetching messages:", fetchError);
      }

      if (dbMsgs && !controller.signal.aborted) {
        const sortedDbMsgs = [...dbMsgs].reverse();
        setMessages(prev => {
            const messageMap = new Map();
            prev.forEach(m => messageMap.set(m.id, m));
            sortedDbMsgs.forEach(dbMsg => {
                const existing = messageMap.get(dbMsg.id);
                if (existing) {
                    messageMap.set(dbMsg.id, { ...existing, ...dbMsg });
                } else {
                    messageMap.set(dbMsg.id, dbMsg);
                }
            });
            return Array.from(messageMap.values())
                .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
        });
        
        // 4. Mark as read
        await markAsRead(myId);
      }
      
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    };

    setupChat();

    // Real-time subscription setup
    console.log('Setting up real-time subscription for messages...');
    const chatRoomId = [myId, otherUserId].sort().join('-');
    const channel = supabase
      .channel(`chat-room-${chatRoomId}`) 
      .on('postgres_changes', { 
        event: 'INSERT', 
        schema: 'public', 
        table: 'messages',
        filter: `receiver_id=eq.${myId}`
      }, (payload) => {
        console.log('Real-time message INSERT received:', payload);
        const newMsg = payload.new as Message;
        
        if (newMsg.sender_id === otherUserId) {
            markAsRead(myId);
            setMessages(prev => {
                const exists = prev.some(m => m.id === newMsg.id);
                if (exists) return prev;
                return [...prev, newMsg].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
            });
            setTimeout(() => scrollToBottom('smooth'), 100);
        }
      })
      .on('postgres_changes', { 
        event: 'INSERT', 
        schema: 'public', 
        table: 'messages',
        filter: `sender_id=eq.${myId}`
      }, (payload) => {
        console.log('Real-time MY message INSERT received:', payload);
        const newMsg = payload.new as Message;
        if (newMsg.receiver_id === otherUserId) {
            setMessages(prev => {
                const exists = prev.some(m => m.id === newMsg.id);
                if (exists) return prev;
                const optimisticMatchIndex = prev.findIndex(m => 
                  m.id.startsWith('temp-') && m.content === newMsg.content
                );
                if (optimisticMatchIndex !== -1) {
                  const updated = [...prev];
                  updated[optimisticMatchIndex] = { ...newMsg, clientId: updated[optimisticMatchIndex].id };
                  return updated;
                }
                return [...prev, newMsg].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
            });
        }
      })
      .on('postgres_changes', { 
        event: 'UPDATE', 
        schema: 'public', 
        table: 'messages'
      }, (payload) => {
        const updatedMsg = payload.new as Message;
        const isRelated = updatedMsg.sender_id === myId || updatedMsg.receiver_id === myId;
        if (!isRelated) return;
        
        setMessages(prev => {
          const index = prev.findIndex(m => m.id === updatedMsg.id);
          if (index !== -1) {
            const newMessages = [...prev];
            newMessages[index] = { ...newMessages[index], ...updatedMsg };
            return newMessages;
          }
          return prev;
        });
      })
      .on('broadcast', { event: 'typing' }, (payload) => {
        if (payload.payload.userId === otherUserId) {
          setIsOtherUserTyping(true);
          if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
          typingTimeoutRef.current = setTimeout(() => {
            setIsOtherUserTyping(false);
          }, 3000);
        }
      })
      .subscribe((status) => {
        console.log('Real-time subscription status:', status);
      });

    // Handle typing broadcast
    const broadcastTyping = () => {
      const now = Date.now();
      if (now - lastBroadcastRef.current > 2000) {
        channel.send({
          type: 'broadcast',
          event: 'typing',
          payload: { userId: myId }
        });
        lastBroadcastRef.current = now;
      }
    };

    // Expose typing function via ref or window for the input effect
    (window as any).broadcastTyping = broadcastTyping;

    // Add window focus listener
    const handleFocus = () => {
      console.log('Window focused, marking messages as read...');
      markAsRead(myId);
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      console.log('Cleaning up real-time subscription and listeners...');
      controller.abort();
      setupInProgressRef.current = null;
      supabase.removeChannel(channel);
      window.removeEventListener('focus', handleFocus);
    };
  }, [otherUserId, myId, initialProfile]);

  // Safety net: mark messages as read if they appear in the list as unread
  useEffect(() => {
    if (!myId || isLoading) return;
    const hasUnread = messages.some(m => m.receiver_id === myId && !m.is_read);
    if (hasUnread) {
      console.log('Safety net: found unread messages, marking as read');
      markAsRead(myId);
    }
  }, [messages.length, myId, isLoading]);

  const handleBack = () => {
    onBack();
  };

  // Broadcast typing status when input changes
  useEffect(() => {
    if (inputValue.trim() && (window as any).broadcastTyping) {
      (window as any).broadcastTyping();
    }
  }, [inputValue]);

  const lastScrollPosRef = useRef<number>(0);
  const lastMessageCountRef = useRef<number>(0);
  const messageReceivedRef = useRef<boolean>(false);

  // Scroll to bottom when typing starts, and back when it ends
  useEffect(() => {
    if (isOtherUserTyping) {
      // Save current scroll position before scrolling to bottom
      if (scrollContainerRef.current) {
        lastScrollPosRef.current = scrollContainerRef.current.scrollTop;
      }
      
      setTimeout(() => {
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTo({
            top: scrollContainerRef.current.scrollHeight,
            behavior: 'smooth'
          });
        }
      }, 100);
    } else {
      // Return to previous scroll position when typing stops, 
      // but ONLY if no new message was received in the meantime
      if (scrollContainerRef.current && lastScrollPosRef.current > 0 && !messageReceivedRef.current) {
        scrollContainerRef.current.scrollTo({
          top: lastScrollPosRef.current,
          behavior: 'smooth'
        });
      }
      // Reset the flag after the typing indicator check
      messageReceivedRef.current = false;
    }
  }, [isOtherUserTyping]);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (messages.length > 0 && scrollContainerRef.current) {
      const isInitialLoad = lastMessageCountRef.current === 0;
      
      if (messages.length > lastMessageCountRef.current) {
        messageReceivedRef.current = true;
      }

      // Update the ref for the next check
      lastMessageCountRef.current = messages.length;

      // Only do smooth scroll for new messages arriving after initial load
      if (!isInitialLoad && !isLoading) {
        setTimeout(() => {
          if (scrollContainerRef.current) {
            scrollContainerRef.current.scrollTo({
              top: scrollContainerRef.current.scrollHeight,
              behavior: 'smooth'
            });
          }
        }, 100);
      }
    }
  }, [messages.length, isLoading]);

  const handleSendMessage = async (imageContent?: string | any) => {
    const content = typeof imageContent === 'string' ? imageContent : inputValue.trim();
    if (!content || !myId) return;

    if (!imageContent) setInputValue(''); 

    // 1. Optimistic Update
    const tempId = `temp-${Date.now()}`;
    const optimisticMsg: Message = {
        id: tempId,
        sender_id: myId,
        receiver_id: otherUserId,
        content: content,
        created_at: new Date().toISOString(),
        is_read: false,
        clientId: tempId
    };

    setMessages(prev => [...prev, optimisticMsg]);
    
    // Use requestAnimationFrame for smoother scroll start
    requestAnimationFrame(() => {
      scrollToBottom('smooth');
    });

    // 2. Send to Database
    console.log("Sending message:", { sender_id: myId, receiver_id: otherUserId, content });
    const { data, error } = await supabase
      .from('messages')
      .insert([{ sender_id: myId, receiver_id: otherUserId, content, is_read: false }])
      .select()
      .single();

    if (error) {
        console.error("Error sending message:", error.message);
        setMessages(prev => prev.filter(m => m.id !== tempId));
    } else if (data) {
        // Keep the clientId to maintain the same key in React
        setMessages(prev => {
          // Check if the message was already added by the real-time INSERT event
          const alreadyAdded = prev.some(m => m.id === data.id && m.id !== tempId);
          if (alreadyAdded) {
            // Remove the temporary message since the real one is already there
            return prev.filter(m => m.id !== tempId);
          }
          // Otherwise, update the temporary message
          return prev.map(m => m.id === tempId ? { ...data, clientId: tempId } : m);
        });
        if (onSync) onSync();
    }
  };

  const handleImageClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !myId) return;

    setIsUploading(true);
    try {
      // Image Compression
      const compressImage = async (file: File): Promise<Blob> => {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.readAsDataURL(file);
          reader.onload = (event) => {
            const img = new Image();
            img.src = event.target?.result as string;
            img.onload = () => {
              const canvas = document.createElement('canvas');
              let width = img.width;
              let height = img.height;

              // Max dimension for compression
              const MAX_DIM = 1200;
              if (width > height) {
                if (width > MAX_DIM) {
                  height *= MAX_DIM / width;
                  width = MAX_DIM;
                }
              } else {
                if (height > MAX_DIM) {
                  width *= MAX_DIM / height;
                  height = MAX_DIM;
                }
              }

              canvas.width = width;
              canvas.height = height;
              const ctx = canvas.getContext('2d');
              ctx?.drawImage(img, 0, 0, width, height);
              
              // Quality adjustment to stay under 1MB
              canvas.toBlob(
                (blob) => {
                  if (blob) resolve(blob);
                  else reject(new Error('Compression failed'));
                },
                'image/jpeg',
                0.7
              );
            };
          };
          reader.onerror = (err) => reject(err);
        });
      };

      const compressedBlob = await compressImage(file);
      const fileExt = 'jpg'; // We convert to jpeg for better compression
      const fileName = `${Math.random()}.${fileExt}`;
      const filePath = `${myId}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('images')
        .upload(filePath, compressedBlob, {
          contentType: 'image/jpeg'
        });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('images')
        .getPublicUrl(filePath);

      await handleSendMessage(publicUrl);
    } catch (error) {
      console.error('Error uploading image:', error);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const isImageUrl = (content: any) => {
    if (typeof content !== 'string') return false;
    return content.startsWith('https://') && 
           (content.includes('.supabase.co/storage/v1/object/public/images/') || 
            content.match(/\.(jpeg|jpg|gif|png|webp)$/i));
  };

  useEffect(() => {
    if (!otherUserId) return;

    const fetchLastSeen = async () => {
      if (document.visibilityState === 'hidden') return;
      const { data } = await supabase
        .from('profiles')
        .select('last_seen_at')
        .eq('id', otherUserId)
        .maybeSingle();
      if (data?.last_seen_at) {
        setRecipientLastSeenAt(data.last_seen_at);
      }
    };

    const intervalId = setInterval(fetchLastSeen, 60000);
    return () => clearInterval(intervalId);
  }, [otherUserId]);

  const isOnline = () => {
    if (!recipientLastSeenAt) return false;
    const lastSeen = new Date(recipientLastSeenAt).getTime();
    const now = new Date().getTime();
    return (now - lastSeen) < (5 * 60 * 1000); // 5 minutes
  };

  const getOfflineText = () => {
    if (!recipientLastSeenAt) return 'Offline';
    const lastSeen = new Date(recipientLastSeenAt);
    const now = new Date();
    const diff = now.getTime() - lastSeen.getTime();
    
    // Very basic time formatting
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `Last seen ${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `Last seen ${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `Last seen ${days}d ago`;
  };

  return (
    <div className={`bg-[#0C0C0E] fixed inset-0 z-[8000] font-sans flex flex-col transform-gpu ${isExiting ? 'animate-view-close' : 'animate-view-open'}`}>
      
      {/* 
          --- HEADER --- 
      */}
      <header className="bg-[#0C0C0E] border-b border-white/5 px-4 pt-[51px] pb-4 flex items-center gap-3 sticky top-0 z-[110] shrink-0">
        <button 
            onClick={handleBack} 
            className="p-2 -ml-2 text-zinc-400 active:scale-90 transition-all hover:text-white"
        >
          <span className="material-symbols-outlined text-2xl">chevron_left</span>
        </button>
        
        <div className="relative">
            <div className="size-10 rounded-full border border-white/10 bg-zinc-800 flex items-center justify-center overflow-hidden">
                {otherUserAvatar ? (
                    <img src={otherUserAvatar} className="w-full h-full object-cover" alt={otherUserName} />
                ) : (
                    <span className="material-symbols-outlined text-zinc-500">person</span>
                )}
            </div>
            {isOnline() && (
                <div className="absolute bottom-0 right-0 size-2.5 bg-[#22c55e] border-2 border-[#0C0C0E] rounded-full"></div>
            )}
        </div>

        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-base truncate text-white">{otherUserName}</h3>
          {isOnline() ? (
            <p className="text-[10px] text-white/80 font-bold">Online</p>
          ) : (
            <p className="text-[10px] text-white/40 font-normal">{getOfflineText()}</p>
          )}
        </div>
        
        <div className="relative">
          <button 
              onClick={() => setShowMenu(!showMenu)} 
              className="p-2 -mr-2 text-zinc-400 active:scale-90 transition-all hover:text-white"
          >
            <span className="material-symbols-outlined text-2xl">more_vert</span>
          </button>
          
          <AnimatePresence>
            {showMenu && (
              <>
                {/* Backdrop to close menu */}
                <div 
                  className="fixed inset-0 z-[115]" 
                  onClick={() => setShowMenu(false)}
                />
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95, y: -10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -10 }}
                  className="absolute right-0 top-full mt-1 w-32 bg-zinc-900 border border-white/10 rounded-xl shadow-2xl py-1 z-[120] overflow-hidden"
                >
                  <button 
                    className="w-full px-4 py-2.5 text-left text-sm text-red-400 hover:bg-white/5 transition-colors flex items-center gap-2 active:bg-white/10"
                    onClick={() => {
                      setShowReportModal(true);
                      setShowMenu(false);
                    }}
                  >
                    <span className="material-symbols-outlined text-lg">report</span>
                    {t('chat_report') || 'Report'}
                  </button>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div> 
      </header>

      {/* --- MESSAGES AREA --- */}
      <main 
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto px-4 py-6 space-y-2 no-scrollbar bg-[#0C0C0E]"
        style={{ scrollBehavior: 'auto' }}
      >
        {isLoading ? (
          <div className="flex justify-center py-20 opacity-50">
            <div className="size-6 border-2 border-zinc-600 border-t-[#297a76] rounded-full animate-spin"></div>
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center py-20 opacity-30">
            <span className="material-symbols-outlined text-4xl mb-3 text-zinc-600">chat</span>
            <p className="text-xs font-bold uppercase tracking-widest text-zinc-500">Start the conversation</p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {messages.map((msg, index) => {
              const isMe = msg.sender_id === myId;
              const showTime = index === messages.length - 1 || messages[index+1]?.sender_id !== msg.sender_id;
              const isLastMessage = index === messages.length - 1;

              return (
                <motion.div 
                  key={msg.clientId || msg.id} 
                  layout="position"
                  initial={{ opacity: 0, y: 20, scale: 0.8, originX: isMe ? 1 : 0 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ 
                    type: "spring",
                    stiffness: 400,
                    damping: 30,
                    mass: 0.8
                  }}
                  className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} mb-1`}
                >
                  <div 
                      className={`max-w-[75%] shadow-sm break-words ${
                          isImageUrl(msg.content) 
                          ? 'bg-transparent cursor-pointer' 
                          : (isMe ? 'bg-[#2C2C2E] text-white rounded-2xl rounded-tr-sm' : 'bg-white text-zinc-900 rounded-2xl rounded-tl-sm')
                      } ${isImageUrl(msg.content) ? 'p-0' : 'px-4 py-3 text-sm font-medium leading-relaxed'}`}
                      onClick={() => isImageUrl(msg.content) && setSelectedImageUrl(msg.content)}
                  >
                    {isImageUrl(msg.content) ? (
                        <motion.img 
                            layoutId={`chat-img-${msg.id}`}
                            src={msg.content} 
                            alt="Sent image" 
                            className="rounded-xl max-w-full h-auto object-cover"
                            referrerPolicy="no-referrer"
                            onLoad={() => {
                              // Scroll to bottom if we are at the bottom or it's initial load
                              if (scrollContainerRef.current) {
                                const container = scrollContainerRef.current;
                                const isAtBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 100;
                                if (isAtBottom || !initialScrolled) {
                                  container.scrollTop = container.scrollHeight;
                                }
                              }
                            }}
                        />
                    ) : (
                        msg.content
                    )}
                  </div>
                  {showTime && (
                      <div className="flex items-center gap-1 mt-1 px-1">
                          <p className="text-[9px] font-bold text-zinc-600">
                              {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                          {isMe && (
                              msg.is_read === true ? (
                                  <CheckCheck className="size-3 text-sky-400/70" />
                              ) : (
                                  <Check className="size-3 text-zinc-500" />
                              )
                          )}
                      </div>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
        <div className="h-10"></div>
        
        {/* Typing Indicator (Instagram Style) */}
        <AnimatePresence>
          {isOtherUserTyping && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8, x: -10 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.8, x: -10 }}
              className="flex items-end gap-2 mb-4 ml-2"
            >
              <div className="bg-[#2C2C2E] px-3 py-2.5 rounded-2xl rounded-bl-none flex gap-1 items-center shadow-sm">
                <motion.span 
                  animate={{ opacity: [0.4, 1, 0.4] }}
                  transition={{ repeat: Infinity, duration: 1.2, delay: 0 }}
                  className="size-1.5 bg-zinc-400 rounded-full"
                ></motion.span>
                <motion.span 
                  animate={{ opacity: [0.4, 1, 0.4] }}
                  transition={{ repeat: Infinity, duration: 1.2, delay: 0.2 }}
                  className="size-1.5 bg-zinc-400 rounded-full"
                ></motion.span>
                <motion.span 
                  animate={{ opacity: [0.4, 1, 0.4] }}
                  transition={{ repeat: Infinity, duration: 1.2, delay: 0.4 }}
                  className="size-1.5 bg-zinc-400 rounded-full"
                ></motion.span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* --- INPUT AREA --- */}
      <div className="sticky bottom-0 left-0 right-0 p-4 bg-[#0C0C0E] border-t border-white/5 z-[110] pb-8">
        <input 
            type="file" 
            ref={fileInputRef} 
            className="hidden" 
            accept="image/*"
            onChange={handleFileChange}
        />
        <div className="flex items-center gap-3">
            <div className="flex-1 bg-zinc-900 border border-white/5 rounded-full pl-5 pr-1.5 py-1.5 flex items-center gap-2">
                <input 
                    type="text" 
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                    placeholder="Message..."
                    className="flex-1 bg-transparent border-none outline-none focus:outline-none focus:ring-0 text-sm text-white placeholder:text-zinc-600 h-8"
                />
                
                <div className="flex items-center gap-1">
                    <button 
                        onClick={handleImageClick}
                        disabled={isUploading}
                        className="size-8 rounded-full flex items-center justify-center text-zinc-500 hover:text-white transition-colors hover:bg-white/5"
                    >
                        {isUploading ? (
                            <div className="size-4 border-2 border-zinc-600 border-t-white rounded-full animate-spin"></div>
                        ) : (
                            <span className="material-symbols-outlined text-xl">image</span>
                        )}
                    </button>

                    <button 
                        onClick={() => handleSendMessage()}
                        disabled={!inputValue.trim()}
                        className={`size-8 rounded-full flex items-center justify-center transition-all ${
                            inputValue.trim() 
                            ? 'bg-[#297a76] text-white shadow-[0_0_10px_rgba(41,122,118,0.3)] active:scale-90' 
                            : 'bg-zinc-800 text-zinc-600'
                        }`}
                    >
                        <PaperPlaneTilt size={18} weight="fill" />
                    </button>
                </div>
            </div>
        </div>
      </div>
      {/* --- LIGHTBOX --- */}
      <AnimatePresence>
        {selectedImageUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9000] bg-black/95 flex items-center justify-center overflow-hidden"
            onClick={() => setSelectedImageUrl(null)}
          >
            <motion.button
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="absolute top-10 right-6 z-[9010] text-white hover:text-primary transition-colors"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedImageUrl(null);
              }}
            >
              <span className="material-symbols-outlined text-4xl">close</span>
            </motion.button>
            
            <div className="w-full h-full" onClick={(e) => e.stopPropagation()}>
              <TransformWrapper
                initialScale={1}
                minScale={1}
                maxScale={8}
                centerOnInit={true}
              >
                <TransformComponent
                  wrapperStyle={{ width: "100%", height: "100%" }}
                  contentStyle={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyCenter: "center" }}
                >
                  <motion.img
                    layoutId={`chat-img-${messages.find(m => m.content === selectedImageUrl)?.id}`}
                    src={selectedImageUrl}
                    className="max-w-full max-h-full object-contain rounded-lg shadow-2xl mx-auto"
                    referrerPolicy="no-referrer"
                    style={{ touchAction: 'none' }}
                  />
                </TransformComponent>
              </TransformWrapper>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- REPORT MODAL --- */}
      <AnimatePresence>
        {showReportModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[10000] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-zinc-900 border border-white/10 w-full max-w-md rounded-3xl overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {reportSuccess ? (
                <div className="p-8 text-center space-y-4">
                  <div className="size-16 bg-green-500/20 text-green-500 rounded-full flex items-center justify-center mx-auto">
                    <span className="material-symbols-outlined text-4xl">check_circle</span>
                  </div>
                  <h3 className="text-xl font-bold text-white">Report Submitted</h3>
                  <p className="text-zinc-400 text-sm">
                    Report submitted. Our team will review it within 24 hours.
                  </p>
                </div>
              ) : (
                <>
                  <div className="p-6 border-b border-white/5 flex items-center justify-between">
                    <h3 className="text-lg font-bold text-white">Report Issue</h3>
                    <button 
                      onClick={() => setShowReportModal(false)}
                      className="text-zinc-500 hover:text-white transition-colors"
                    >
                      <span className="material-symbols-outlined">close</span>
                    </button>
                  </div>
                  
                  <div className="p-6 space-y-6">
                    <div className="space-y-3">
                      <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Select Category</p>
                      <div className="grid grid-cols-1 gap-2">
                        {['Inappropriate Behavior', 'Fraud', 'Spam', 'Safety Concern', 'Other'].map((cat) => (
                          <label 
                            key={cat}
                            className={`flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                              reportCategory === cat 
                              ? 'bg-[#297a76]/10 border-[#297a76]/50 text-white' 
                              : 'bg-white/5 border-transparent text-zinc-400 hover:bg-white/10'
                            }`}
                          >
                            <input 
                              type="radio" 
                              name="reportCategory" 
                              value={cat}
                              checked={reportCategory === cat}
                              onChange={(e) => setReportCategory(e.target.value)}
                              className="hidden"
                            />
                            <div className={`size-5 rounded-full border-2 flex items-center justify-center transition-all ${
                              reportCategory === cat ? 'border-[#297a76]' : 'border-zinc-700'
                            }`}>
                              {reportCategory === cat && <div className="size-2.5 bg-[#297a76] rounded-full" />}
                            </div>
                            <span className="text-sm font-medium">{cat}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest">
                        Detailed Description {reportCategory === 'Other' && <span className="text-red-500">*</span>}
                      </p>
                      <textarea 
                        value={reportDescription}
                        onChange={(e) => setReportDescription(e.target.value)}
                        placeholder="Please provide more details about the issue..."
                        className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#297a76]/50 min-h-[120px] resize-none"
                      />
                    </div>

                    <button
                      onClick={async () => {
                        if (!reportCategory || (reportCategory === 'Other' && !reportDescription.trim())) return;
                        
                        setIsSubmittingReport(true);
                        try {
                          const { error } = await supabase
                            .from('reports')
                            .insert({
                              reported_by_id: myId,
                              reported_user_id: otherUserId,
                              category: reportCategory,
                              description: reportDescription,
                              status: 'new'
                            });
                            
                          if (error) throw error;
                          
                          // Notify Admins
                          const { data: reporterProfile } = await supabase
                            .from('profiles')
                            .select('full_name')
                            .eq('id', myId)
                            .single();

                          const reporterName = reporterProfile?.full_name || 'A user';

                          const { data: admins } = await supabase
                            .from('profiles')
                            .select('id')
                            .eq('role', 'Admin');
                            
                          if (admins && admins.length > 0) {
                            const notifications = admins.map(admin => ({
                              user_id: admin.id,
                              title: '🚨 New User Report',
                              message: `${reporterName} reported ${otherUserName} for "${reportCategory}".${reportDescription ? `\n\nDescription: ${reportDescription}` : ''}`,
                              type: 'system',
                              is_read: false
                            }));
                            
                            await supabase.from('notifications').insert(notifications);
                          }
                          
                          setReportSuccess(true);
                          setTimeout(() => {
                            setShowReportModal(false);
                            setReportSuccess(false);
                            setReportCategory('');
                            setReportDescription('');
                          }, 3000);
                          
                        } catch (error) {
                          console.error('Error submitting report:', error);
                        } finally {
                          setIsSubmittingReport(false);
                        }
                      }}
                      disabled={isSubmittingReport || !reportCategory || (reportCategory === 'Other' && !reportDescription.trim())}
                      className="w-full bg-[#ef4444] text-white font-bold py-4 rounded-2xl shadow-lg shadow-red-500/20 active:scale-95 transition-all disabled:opacity-50 disabled:active:scale-100"
                    >
                      {isSubmittingReport ? (
                        <div className="size-5 border-2 border-white/30 border-t-white rounded-full animate-spin mx-auto" />
                      ) : (
                        'Submit Report'
                      )}
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ChatView;