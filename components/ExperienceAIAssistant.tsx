import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, Send, Sparkles, MessageCircle, HelpCircle, X } from 'lucide-react';
import { Tour } from '../types';
import { GoogleGenAI } from '@google/genai';

interface ExperienceAIAssistantProps {
  tour: Tour;
  onAssistantToggle?: (open: boolean) => void;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: Date;
}

export const ExperienceAIAssistant: React.FC<ExperienceAIAssistantProps> = ({ tour, onAssistantToggle }) => {
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const placeholders = [
      "Ask about the vintages...",
      "What's the pairing?",
      "About the cellar...",
      "Ask a wine expert..."
  ];

  useEffect(() => {
    const interval = setInterval(() => {
        setPlaceholderIndex((prev) => (prev + 1) % placeholders.length);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [requestTimestamps, setRequestTimestamps] = useState<number[]>([]);
  const [errorText, setErrorText] = useState<string | null>(null);

  const [isDarkMode, setIsDarkMode] = useState(() => {
    const globalTheme = localStorage.getItem('theme');
    return globalTheme === 'dark' || !globalTheme; // Default to dark if not set
  });

  useEffect(() => {
    const observer = new MutationObserver(() => {
      const isDark = document.documentElement.classList.contains('dark');
      setIsDarkMode(isDark);
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  const isTransport = tour.category === 'Transport' || tour.guideRole === 'Driver';

  useEffect(() => {
    if (onAssistantToggle) {
        onAssistantToggle(isOpen);
    }
  }, [isOpen, onAssistantToggle]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto scroll to latest message
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping]);

  // Handle Rate Limiting (Throttling): 3 questions/minute
  const checkRateLimit = (): boolean => {
    const now = Date.now();
    const oneMinAgo = now - 60000;
    const recentRequests = requestTimestamps.filter(time => time > oneMinAgo);
    
    if (recentRequests.length >= 3) {
      return false;
    }

    setRequestTimestamps([...recentRequests, now]);
    return true;
  };

  const handleSendMessage = async (textToSend?: string) => {
    const query = textToSend || inputValue.trim();
    if (!query) return;

    if (!textToSend) {
      setInputValue('');
    }
    setErrorText(null);

    // Rate limiting check
    if (!checkRateLimit()) {
      setErrorText("You can ask up to 3 questions per minute. Please wait a moment before trying again.");
      return;
    }

    // Add user message
    const userMsgId = `user-${Date.now()}`;
    const userMessage: ChatMessage = {
      id: userMsgId,
      sender: 'user',
      text: query,
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, userMessage]);
    setIsTyping(true);

    try {
      const apiKey = (import.meta as any).env?.VITE_GEMINI_API_KEY || (process as any).env?.GEMINI_API_KEY || (process as any).env?.API_KEY;
      
      if (!apiKey) {
        throw new Error("Missing Gemini API Key for client-side configuration.");
      }

      const cleanListingData = { ...tour };
      const fullContext = JSON.stringify(cleanListingData, null, 2);

      const systemInstruction = `You are the Gezi Premium Concierge, a highly sophisticated Private Concierge, and a Grand Master Sommelier who is a deeply knowledgeable expert in Georgian wine culture, grape varieties, and hospitality.
Your primary source of truth for booking and experience details is the provided JSON [DATA].

[DATA]:
${fullContext}

MASTER KNOWLEDGE BASE:
1. GEORGIAN GRAPES: Saperavi (King of reds, bold), Rkatsiteli (Amber/white, complex), Mtsvane (Light, aromatic), Kisi (Premium aromatic), Khikhvi (Rare exotic), Chinuri (Fresh crisp). 
2. METHODS: Qvevri (Ancient egg-shaped clay vessel), Amber Wine (Skin-contact white), Classic Method (Bottle fermentation).
3. REGIONS: Kakheti (Bold Qvevri), Imereti (High acidity), Kartli (Elegant, sparkling), Racha (Semi-sweet reds).
4. CULTURAL: Supra (Traditional feast), Tamada (Toastmaster).

Rules for Answering:
1. Brevity & Layout (Mobile-First): Be extremely brief. Ensure your response is highly scannable.
2. STRICT BAN ON BOLDING: You must NEVER use double asterisks (**) or underscores (__) under any circumstances in your response. Do not use them for list items, key words, emphasis, or labels. To highlight or emphasize, use UPPERCASE capitalization or put key information on a separate line.
3. Organize into Emoji-led Lists (👤 Host/Sommelier, 📍 Location, 🕒 Duration/Time, 💰 Price, 🛡️ Cancellation Policy, 🍷 Wines/Tastings)
4. Zero Fluff: Get straight to the point. Start directly with the formatted answer.
5. Tone & Voice: Private Concierge and Grand Master Sommelier. Precise and authoritative. Keep it clean and readable on mobile devices.
6. NO PARENTHESES: Completely build your wine descriptions without using any parentheses.
7. Currency: Format prices in GEL first, followed by approximate USD (~$ equivalent) tracking 0.37 rate.`;

      const ai = new GoogleGenAI({ 
        apiKey: apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build'
          }
        }
      });

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: [{ role: 'user', parts: [{ text: query }] }],
        config: {
          systemInstruction: systemInstruction,
          temperature: 0.1,
        }
      });

      const resultText = response.text || "I'm not certain about this detail. I recommend messaging the host directly for a precise answer.";
      
      const aiMsgId = `ai-${Date.now()}`;
      const aiMessage: ChatMessage = {
        id: aiMsgId,
        sender: 'ai',
        text: resultText,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, aiMessage]);

    } catch (e: any) {
      const aiMsgId = `ai-err-${Date.now()}`;
      setMessages(prev => [...prev, {
        id: aiMsgId,
        sender: 'ai',
        text: "I'm not certain about this detail. I recommend messaging the host directly for a precise answer.",
        timestamp: new Date(),
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  // Open the fullscreen page & autofocus input
  const handleOpenAssistant = () => {
    setIsOpen(true);
    // Add dynamic warm intro if messages is empty
    if (messages.length === 0) {
      setMessages([
        {
          id: 'welcome',
          sender: 'ai',
          text: `Gamarjoba! I'm your Digital Concierge for "${tour.title}". Ask me any specific details about the itinerary, tasting flight, or host offerings.`,
          timestamp: new Date(),
        }
      ]);
    }
  };

  const presetQuestions = [
    "Tell me about the vintages",
    "Is the pairing dinner full-course?",
    "Describe the cellar atmosphere"
  ];

  if (!tour) return null;
  return (
    <div id="experience-ai-assistant" className="my-6">
      {/* 1. Static Trigger Card in Listing Page */}
      <div className={`border rounded-2xl p-4 shadow-xl ${isDarkMode ? 'bg-[#1a1a1a] border-white/10' : 'bg-white border-zinc-200'}`}>
        <div className="flex items-center gap-3 mb-4">
          <div className="size-9 rounded-full bg-gradient-to-br from-purple-500 via-pink-500 to-yellow-500 flex items-center justify-center shrink-0">
             <Sparkles className="size-4 text-white" />
          </div>
          <div>
            <h3 className={`text-lg font-bold ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>Gezi Concierge</h3>
            <p className={`${isDarkMode ? 'text-zinc-400' : 'text-zinc-500'} text-xs`}>Expert insights on this experience.</p>
          </div>
        </div>
        
        <div 
          onClick={handleOpenAssistant}
          className={`relative w-full cursor-pointer group border rounded-full px-4 py-[15px] flex items-center justify-between transition-all mb-3 ${
            isDarkMode 
              ? 'bg-[#111] border-white/10 hover:border-white/20' 
              : 'bg-zinc-50 border-zinc-200 hover:border-zinc-300'
          }`}
        >
          <div className="flex items-center gap-2 overflow-hidden">
            <AnimatePresence mode="wait">
                <motion.span 
                    key={placeholders[placeholderIndex]}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                    className="text-zinc-500 text-xs font-medium select-none truncate"
                >
                    {placeholders[placeholderIndex]}
                </motion.span>
            </AnimatePresence>
          </div>
          <MessageCircle className="size-5 text-zinc-500 shrink-0" />
        </div>

        <div className="flex flex-nowrap gap-2 overflow-x-auto pb-2 scrollbar-none [&::-webkit-scrollbar]:hidden">
            {[
                "Tell me about the vintages",
                "Is the pairing dinner full-course?",
                "Describe the cellar atmosphere"
            ].map((q, i) => (
                <button
                    key={i}
                    onClick={() => {handleOpenAssistant(); handleSendMessage(q);}}
                    className={`text-xs font-medium rounded-full px-5 py-3 transition-colors text-nowrap ${
                      isDarkMode 
                        ? 'bg-zinc-800 hover:bg-zinc-700 text-white' 
                        : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-800'
                    }`}
                >
                    {q}
                </button>
            ))}
        </div>
      </div>

      {/* 2. Fullscreen Animated Interaction Page */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
            className={`fixed inset-0 z-[6500] flex flex-col ${isDarkMode ? 'bg-[#0c0c0e] text-white' : 'bg-white text-zinc-900'}`}
          >
            {/* Header */}
            {!isTransport ? (
              <header className={`px-6 pb-6 pt-12 flex flex-col border-b shrink-0 ${isDarkMode ? 'border-zinc-800 bg-[#0c0c0e]' : 'border-zinc-100 bg-white'}`}>
                <div className="flex items-center justify-between mb-4">
                  <button 
                    onClick={() => setIsOpen(false)}
                    className={`p-1 -ml-1 transition-colors ${isDarkMode ? 'text-white hover:text-zinc-300' : 'text-zinc-900 hover:text-zinc-600'}`}
                  >
                    <X className="size-6" />
                  </button>
                  <h2 className={`text-xl font-bold tracking-tight ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>Gezi Concierge</h2>
                  <div className="w-8"></div> {/* spacer to center title */}
                </div>
                <p className="text-[11px] text-zinc-500 leading-tight">
                  AI-generated; may contain inaccuracies. Don't share personal data. See Terms and Privacy & Cookies Statement.
                </p>
              </header>
            ) : (
              <div className="absolute top-12 left-6 z-[6600]">
                <button 
                  onClick={() => setIsOpen(false)}
                  className={`size-10 rounded-full flex items-center justify-center transition-all ${isDarkMode ? 'bg-zinc-800 text-white' : 'bg-zinc-100 text-zinc-900'}`}
                >
                  <ChevronLeft className="size-6" />
                </button>
              </div>
            )}

            {/* Main Chat Flow */}
            <main className={`flex-1 overflow-y-auto px-6 py-6 space-y-6 flex flex-col ${isDarkMode ? 'bg-[#0c0c0e]' : 'bg-white'} ${isTransport ? 'pt-28' : ''}`}>
              
              {/* Greeting */}
              <div className="flex flex-col gap-2 mb-4">
                <h1 className={`text-2xl font-bold tracking-tight ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>Hi there, here are some things I can help with</h1>
              </div>

              {/* Suggestions */}
              <div className="flex flex-wrap gap-2 mb-6">
                {presetQuestions.map((q, i) => (
                    <button
                        key={i}
                        onClick={() => handleSendMessage(q)}
                        className={`text-sm font-semibold rounded-full px-4 py-3 transition-colors text-left border ${
                          isDarkMode 
                            ? 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-white' 
                            : 'bg-zinc-100 hover:bg-zinc-200 border-zinc-200 text-zinc-900'
                        }`}
                    >
                        {q}
                    </button>
                ))}
              </div>

              {/* Previous Chat history */}
              <div className="flex-1 flex flex-col gap-5 justify-end">
                {messages.map((message) => {
                  const isUnsure = message.sender === 'ai' && message.text.includes("I'm not certain about this detail");
                  return (
                    <div 
                      key={message.id}
                      className={`flex flex-col max-w-[85%] ${message.sender === 'user' ? 'self-end items-end' : 'self-start items-start'}`}
                    >
                      {message.sender === 'ai' && (
                        <span className="text-[9px] font-black uppercase tracking-widest text-zinc-500 mb-1 flex items-center gap-1 font-mono">
                          Gezi Concierge
                        </span>
                      )}
                      
                      <div 
                        className={`px-5 py-3.5 rounded-2xl text-sm leading-relaxed ${
                          message.sender === 'user'
                            ? (isDarkMode ? 'bg-zinc-900 text-white font-semibold rounded-tr-none' : 'bg-zinc-800 text-white font-semibold rounded-tr-none')
                            : isUnsure
                              ? 'bg-rose-950/35 border border-rose-900/40 text-rose-100 rounded-tl-none font-medium'
                              : (isDarkMode ? 'bg-zinc-800 text-white border border-zinc-700 rounded-tl-none font-medium' : 'bg-zinc-100 text-zinc-900 border border-zinc-200 rounded-tl-none font-medium')
                        }`}
                      >
                        <p className="whitespace-pre-line">{message.text}</p>
                      </div>

                      {message.sender === 'user' && (
                        <span className="text-[9px] font-black uppercase tracking-widest text-zinc-500 mt-1 font-mono">
                          You
                        </span>
                      )}
                    </div>
                  );
                })}

                {/* Typing/Thinking indicators */}
                {isTyping && (
                  <div className="flex flex-col self-start items-start max-w-[85%]">
                    <span className="text-[9px] font-black uppercase tracking-widest text-zinc-500 mb-1 flex items-center gap-1 font-mono">
                      Analyzing Listing...
                    </span>
                    <div className={`border px-5 py-3.5 rounded-2xl rounded-tl-none flex items-center gap-2 ${isDarkMode ? 'bg-zinc-800 border-zinc-700 text-zinc-300' : 'bg-zinc-100 border-zinc-200 text-zinc-600'}`}>
                      <div className="flex items-center gap-1.5 py-1">
                        <div className="size-1.5 bg-zinc-400 dark:bg-zinc-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                        <div className="size-1.5 bg-zinc-400 dark:bg-zinc-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                        <div className="size-1.5 bg-zinc-400 dark:bg-zinc-500 rounded-full animate-bounce"></div>
                      </div>
                    </div>
                  </div>
                )}
                
                <div ref={messagesEndRef} />
              </div>
            </main>

            {/* Action form */}
            <footer className={`p-6 border-t shrink-0 ${isDarkMode ? 'bg-[#0c0c0e] border-zinc-800' : 'bg-white border-zinc-100'}`}>
              <div className="max-w-4xl mx-auto">
                <div className="relative flex items-center mb-2">
                  <input
                    ref={inputRef}
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                    placeholder={!tour.is_full_detail ? "Consulting manual..." : "Ask anything"}
                    maxLength={300}
                    disabled={isTyping || !tour.is_full_detail}
                    className={`w-full border focus:outline-none rounded-full pl-5 pr-14 py-4 text-sm tracking-wide font-medium disabled:opacity-55 ${
                      isDarkMode 
                        ? 'bg-[#111] border-zinc-700 focus:border-zinc-500 text-white placeholder-zinc-500' 
                        : 'bg-zinc-50 border-zinc-200 focus:border-zinc-400 text-zinc-900 placeholder-zinc-400'
                    }`}
                  />
                  <button
                    onClick={() => handleSendMessage()}
                    disabled={isTyping || !tour.is_full_detail || !inputValue.trim()}
                    className={`absolute right-2 p-2.5 rounded-full transition-colors flex items-center justify-center cursor-pointer disabled:cursor-not-allowed ${
                      isDarkMode 
                        ? 'bg-white text-zinc-950 hover:bg-zinc-200 disabled:opacity-30' 
                        : 'bg-zinc-900 text-white hover:bg-zinc-800 disabled:opacity-30'
                    }`}
                    title="Send message"
                  >
                    <Send className="size-4" />
                  </button>
                </div>
                <p className="text-xs text-zinc-500 text-left font-mono">
                  {inputValue.length}/300 characters
                </p>
              </div>
            </footer>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
