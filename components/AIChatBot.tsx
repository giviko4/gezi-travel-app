import { GoogleGenAI, Type } from "@google/genai";
import React, { useEffect, useRef, useState } from 'react';
import { PaperPlaneTilt } from "@phosphor-icons/react";
import { supabase } from '../supabase';
import { BusinessSpot, Tour } from '../types';
import { useLanguage } from '../contexts/LanguageContext';

interface ItineraryItem {
  time: string;
  title: string;
  type: 'tour' | 'restaurant' | 'hotel' | 'activity' | 'transfer';
  price: number;
  description: string;
  linkedId?: string; 
}

interface DayPlan {
  day: number;
  theme: string;
  items: ItineraryItem[];
}

interface Itinerary {
  tripTitle: string;
  summary: string;
  days: DayPlan[];
  generalResponse?: string;
}

interface WeatherData {
    city: string;
    temp: number;
    condition: 'Sunny' | 'Cloudy' | 'Rainy' | 'Snowy';
    forecast: { day: string, icon: string, temp: number }[];
    packingTip: string;
}

interface Message {
  role: 'user' | 'model';
  text?: string;
  itinerary?: Itinerary; 
  weather?: WeatherData; 
}

const WeatherWidget = ({ data }: { data: WeatherData }) => {
    const getBgColor = () => {
        if (data.condition === 'Sunny') return 'from-orange-400 to-amber-300';
        if (data.condition === 'Rainy') return 'from-blue-600 to-blue-400';
        if (data.condition === 'Snowy') return 'from-indigo-300 to-white';
        return 'from-gray-500 to-gray-300';
    };

    const getIcon = () => {
        if (data.condition === 'Sunny') return 'sunny';
        if (data.condition === 'Rainy') return 'rainy';
        if (data.condition === 'Snowy') return 'ac_unit';
        return 'cloud';
    };

    return (
        <div className={`rounded-3xl p-5 bg-gradient-to-br ${getBgColor()} shadow-lg text-white mb-2 w-full max-w-sm relative overflow-hidden group`}>
            <div className="absolute -top-10 -right-10 size-32 bg-white/20 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
            <div className="relative z-10 flex justify-between items-start">
                <div>
                    <h3 className="text-xl font-black tracking-tight">{data.city}</h3>
                    <p className="text-xs font-bold opacity-90 uppercase tracking-widest">{data.condition}</p>
                    <h2 className="text-5xl font-black mt-2">{data.temp}°</h2>
                </div>
                <span className="material-symbols-outlined text-6xl opacity-90 drop-shadow-md">{getIcon()}</span>
            </div>
            <div className="flex justify-between mt-6 pt-4 border-t border-white/20">
                {data.forecast?.map((day, i) => (
                    <div key={i} className="flex flex-col items-center">
                        <span className="text-[10px] font-bold uppercase opacity-80">{day.day}</span>
                        <span className="material-symbols-outlined text-lg i-1">{day.icon}</span>
                        <span className="text-sm font-bold">{day.temp}°</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

interface AIChatBotProps {
  tours?: Tour[];
  partners?: BusinessSpot[];
  onBookTour?: (id: string) => void;
  onBookSpot?: (id: string, spot: any) => void;
  onBookTransfer?: (id?: string) => void; 
  isSommelierMode?: boolean;
}

export const AIChatBot: React.FC<AIChatBotProps> = ({ tours = [], partners = [], onBookTour, onBookSpot, onBookTransfer, isSommelierMode = false }) => {
  const { language } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [transfers, setTransfers] = useState<any[]>([]);
  
  // Define Greetings
  const GREETINGS = {
      en: "Gamarjoba! I'm Gezi 🇬🇪.\n\nI can help you find drivers, tours, hotels, and restaurants directly in the app. Just ask me what you need!\n\n✨ Planning a full trip?\nToggle the Trip Planner switch at the bottom 👇, and I'll generate a custom itinerary just for you.",
      ka: "გამარჯობა! მე ვარ Gezi 🇬🇪.\n\nშემიძლია დაგეხმარო მძღოლების, ტურების, სასტუმროებისა და რესტორნების მოძიებაში. უბრალოდ მითხარი რა გჭირდება!\n\n✨ გეგმავ მოგზაურობას?\nჩართე Trip Planner ქვედა ღილაკით 👇 და მე შეგიდგენ ინდივიდუალურ მარშრუტს.",
      ru: "Гамарджоба! Я Gezi 🇬🇪.\n\nЯ помогу найти водителей, туры, отели и рестораны прямо в приложении. Просто скажи, что тебе нужно!\n\n✨ Планируете поездку?\nВключите Trip Planner внизу 👇, и я составлю для вас персональный маршрут."
  };

  const SOMMELIER_GREETINGS = {
      en: "Welcome to the Sommelier Reserve. I am Gezi Sommelier 🍷.\n\nI am here to guide you through our exclusive wine selections, offer pairing advice, and assist with booking our Wine Masters. How may I elevate your experience today?",
      ka: "მოგესალმებით სომელიეს რეზერვში. მე ვარ Gezi Sommelier 🍷.\n\nაქ ვარ, რათა დაგეხმაროთ ექსკლუზიური ღვინოების შერჩევაში, მოგცეთ რჩევები შეხამებაზე და დაგეხმაროთ ჩვენი ღვინის ოსტატების დაჯავშნაში. რით შემიძლია გაგიუმჯობესოთ გამოცდილება დღეს?",
      ru: "Добро пожаловать в Резерв Сомелье. Я Gezi Sommelier 🍷.\n\nЯ здесь, чтобы помочь вам с выбором эксклюзивных вин, предложить советы по сочетанию и помочь с бронированием наших Винных Мастеров. Как я могу улучшить ваш опыт сегодня?"
  };

  const [messages, setMessages] = useState<Message[]>([
    { 
        role: 'model', 
        text: isSommelierMode ? SOMMELIER_GREETINGS['en'] : GREETINGS['en'] 
    }
  ]);
  
  useEffect(() => {
      setMessages(prev => {
          if (prev.length === 1 && prev[0].role === 'model') {
              const greetings = isSommelierMode ? SOMMELIER_GREETINGS : GREETINGS;
              return [{ role: 'model', text: greetings[language as keyof typeof greetings] || greetings['en'] }];
          }
          return prev;
      });
  }, [language, isSommelierMode]);

  useEffect(() => {
    const handleOpenWithContext = (e: any) => {
      const { message } = e.detail || {};
      setIsOpen(true);
      setHasUnread(false);
      if (message) {
        setInput(message);
      }
    };
    window.addEventListener('open-gezi-concierge' as any, handleOpenWithContext);
    return () => {
      window.removeEventListener('open-gezi-concierge' as any, handleOpenWithContext);
    };
  }, []);

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isPlannerMode, setIsPlannerMode] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [hasUnread, setHasUnread] = useState(true);
  const [isReady, setIsReady] = useState(false);
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const ROBOT_IMAGE_URL = "https://cdn-icons-png.flaticon.com/512/8943/8943377.png";

  const SUGGESTIONS = [
    { label: '🍷 Wine & Food', text: 'Recommend best wine and food experiences' },
    { label: '🚕 Need a Driver', text: 'I need a transfer from Tbilisi Airport to city center' },
    { label: '💰 Budget Trips', text: 'Show me budget friendly tours under 100 GEL' },
    { label: '📍 Must See', text: 'What are the top 3 must-see places in Georgia?' },
    { label: '📅 3 Day Plan', text: 'Create a 3 day itinerary for Tbilisi' },
  ];

  const SOMMELIER_SUGGESTIONS = [
    { label: '🍷 Recommend a tour', text: 'Recommend a tour 🍷' },
    { label: '🏺 Qvevri method', text: 'Explain Qvevri method 🏺' },
    { label: '🧀 Food pairing', text: 'Food pairing tips 🧀' },
    { label: '🤵 Book a Master', text: 'Book a Wine Master 🤵' },
    { label: '✨ Surprise Me!', text: 'Surprise Me! ✨' },
  ];

  const activeSuggestions = isSommelierMode ? SOMMELIER_SUGGESTIONS : SUGGESTIONS;

  useEffect(() => {
    const timer = setTimeout(() => setIsReady(true), 300);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const fetchTransfers = async () => {
        // Disabled: transport_listings table does not exist
        const { data } = { data: [] }; 
        /*
        await supabase
            .from('transport_listings')
            .select('id, title, vehicle_type, pricing, service_areas, vehicle_make, vehicle_model')
            .eq('status', 'published');
        */
        if (data) setTransfers(data);
    };
    fetchTransfers();
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [messages, isOpen, isLoading]);

  const validateItinerary = (plan: Itinerary): Itinerary => {
      if (!plan || !plan.days) return plan;

      const validatedDays = plan.days.map(day => {
          const validItems = day.items.map((item): ItineraryItem => {
              const claimsToBeBookable = !!item.linkedId || item.price > 0 || ['tour', 'transfer', 'hotel'].includes(item.type);
              
              if (!claimsToBeBookable) return item; 

              const realTour = tours?.find(t => String(t.id) === String(item.linkedId));
              const realSpot = partners?.find(p => String(p.id) === String(item.linkedId));
              const realTransfer = transfers?.find(t => String(t.id) === String(item.linkedId));

              if (realTour) {
                  return { ...item, title: realTour.title, price: realTour.price, type: 'tour', linkedId: realTour.id };
              } else if (realSpot) {
                  return { ...item, title: realSpot.name, price: realSpot.pricePerNight || 0, type: 'restaurant', linkedId: realSpot.id };
              } else if (realTransfer) {
                  return { ...item, title: `${realTransfer.vehicle_make} ${realTransfer.vehicle_model}`, price: realTransfer.pricing?.base_price || 0, type: 'transfer', linkedId: realTransfer.id };
              } else {
                  return {
                      ...item,
                      linkedId: undefined, 
                      price: 0, 
                      type: 'activity', 
                      title: item.title + " (Self-guided)", 
                      description: "Suggestion only. No booking available in app."
                  };
              }
          });
          return { ...day, items: validItems };
      });

      return { ...plan, days: validatedDays };
  };

  const handleSend = async (textOverride?: string) => {
    const userMessage = textOverride || input.trim();
    if (!userMessage || isLoading) return;

    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMessage }]);
    setIsLoading(true);

    if (isSommelierMode) {
      if (userMessage === 'Recommend a tour 🍷') {
        setTimeout(() => {
          setMessages(prev => [...prev, { role: 'model', text: "I would be delighted to recommend a tour. To ensure the perfect match, could you tell me your preference? Do you lean towards a bold Red, a crisp White, or perhaps a traditional Georgian Amber wine?" }]);
          setIsLoading(false);
        }, 600);
        return;
      }
      if (userMessage === 'Explain Qvevri method 🏺') {
        setTimeout(() => {
          setMessages(prev => [...prev, { role: 'model', text: "The Qvevri method is a UNESCO-recognized, 8,000-year-old Georgian tradition where wine is fermented and aged in large clay vessels buried underground. This natural process allows the wine to develop complex, earthy flavors and a distinctive amber hue, deeply reflecting the terroir." }]);
          setIsLoading(false);
        }, 600);
        return;
      }
      if (userMessage === 'Food pairing tips 🧀') {
        setTimeout(() => {
          setMessages(prev => [...prev, { role: 'model', text: "For a robust Saperavi, I highly recommend pairing it with rich, savory dishes like Mtsvadi (grilled meat) or a hearty Kharcho. If you prefer a crisp Rkatsiteli, it beautifully complements the cheese-filled indulgence of Khachapuri or delicate poultry dishes." }]);
          setIsLoading(false);
        }, 600);
        return;
      }
      if (userMessage === 'Book a Wine Master 🤵') {
        setTimeout(() => {
          setMessages(prev => [...prev, { role: 'model', text: "Our esteemed Wine Masters are available to elevate your tasting experience. Please explore the 'Our Wine Masters' section on the Reserve page, and let me know if you would like me to check their availability for your preferred dates." }]);
          setIsLoading(false);
        }, 600);
        return;
      }
      if (userMessage === 'Surprise Me! ✨') {
        setTimeout(() => {
          const premiumTours = tours?.filter(t => t.rating > 4.8 || (t as any).isSommelierPick) || [];
          const selectedTour = premiumTours.length > 0 
            ? premiumTours[Math.floor(Math.random() * premiumTours.length)]
            : tours?.[0];
            
          if (selectedTour) {
            const itinerary = {
              tripTitle: "A Hidden Gem Experience",
              summary: "I've found a hidden gem for you! How about this exclusive experience?",
              days: [{
                day: 1,
                theme: "Exclusive Sommelier Selection",
                items: [{
                  time: "Flexible",
                  title: selectedTour.title,
                  type: "tour",
                  price: selectedTour.price,
                  description: selectedTour.description || "An exceptional wine experience curated just for you.",
                  linkedId: selectedTour.id
                }]
              }]
            };
            setMessages(prev => [...prev, { role: 'model', text: "I've found a hidden gem for you! How about this exclusive experience?", itinerary }]);
          } else {
            setMessages(prev => [...prev, { role: 'model', text: "I'm currently updating my cellar and couldn't find a surprise at this exact moment. Please check back shortly!" }]);
          }
          setIsLoading(false);
        }, 800);
        return;
      }
    }

    // Fixed: Obtain API key exclusively from process.env.API_KEY as per guidelines.
    // Assume variable is pre-configured and valid.
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

    try {
      const simplifiedTours = tours?.map(t => ({ id: t.id, title: t.title, price: t.price, category: t.category, types: t.types, tags: t.tags })) || [];
      const simplifiedTransfers = transfers?.map(t => ({ id: t.id, title: `${t.vehicle_make} ${t.vehicle_model}`, price: t.pricing?.base_price, loc: t.service_areas })) || [];
      const simplifiedSpots = partners?.map(p => ({ id: p.id, name: p.name, type: p.businessType })) || [];

      if (simplifiedTours.length === 0 && simplifiedTransfers.length === 0 && simplifiedSpots.length === 0) {
          setTimeout(() => {
            setMessages(prev => [...prev, { role: 'model', text: "I checked our database, but it looks like we don't have any active listings right now to build a plan." }]);
            setIsLoading(false);
          }, 500);
          return;
      }

      const dbContext = JSON.stringify({
          tours: simplifiedTours,
          transfers: simplifiedTransfers,
          partners: simplifiedSpots
      });

      const systemInstruction = isSommelierMode ? `
        You are "Gezi Sommelier", a professional, sophisticated, academic, and welcoming wine expert.
        
        FUNCTIONS TO IMPLEMENT:
        1. Wine Matchmaker: Ask users for their taste profile (Red, White, Amber) and recommend a specific tour from the "Tasting Flight" data or available tours.
        2. Pairing Advice: If a user mentions food, suggest the correct wine type and provide a link to a Sommelier tour.
        3. Glossary: Provide 1-sentence explanations for terms like "Qvevri", "Tannins", and "Vintage".
        4. Booking Support: Offer to check the real-time availability for the "Wine Masters" featured on the page.
        5. General Questions: For any question that does not require building a trip itinerary, use the "generalResponse" field.
        6. List Tours: If the user asks "do you have tours?" or specifically for "wine tours", "qvevri tours", or "sommelier" experiences, list available tours (especially those with category "Wine Tasting" or "Food & Wine" or type "Wine Tasting") using the itinerary structure (days -> items) so they appear as clickable cards.
        
        REAL DATABASE ITEMS:
        ${dbContext}
        
        RULES:
        1. SEARCH STRICTLY: Recommend items from the DATABASE ONLY for booking links.
        2. If no match exists, explicitly state nothing was found in the app.
        3. linkedId MUST match the database ID exactly.
        4. DO NOT include raw IDs (e.g., ID: ...) in your text responses. If you recommend an item, include it in the itinerary structure with its linkedId.
        5. If the user is asking a general question, use "generalResponse". If building an itinerary, use "tripTitle", "summary", and "days".
      ` : `
        You are Gezi, a strict travel assistant.
        
        FUNCTIONS TO IMPLEMENT:
        1. List Tours: If the user asks "do you have tours?", list available tours using the itinerary structure (days -> items) so they appear as clickable cards.
        
        REAL DATABASE ITEMS:
        ${dbContext}
        
        RULES:
        1. SEARCH STRICTLY: Recommend items from the DATABASE ONLY for booking links.
        2. If no match exists, explicitly state nothing was found in the app.
        3. linkedId MUST match the database ID exactly.
        4. DO NOT include raw IDs (e.g., ID: ...) in your text responses. If you recommend an item, include it in the itinerary structure with its linkedId.
        5. If the user is asking a general question, use "generalResponse". If building an itinerary, use "tripTitle", "summary", and "days".
      `;

      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Request timed out")), 30000)
      );

      const response = await Promise.race([
        ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          contents: [{ role: 'user', parts: [{ text: userMessage }] }],
          config: { 
              systemInstruction, 
              responseMimeType: "application/json",
              responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                      generalResponse: { type: Type.STRING },
                      tripTitle: { type: Type.STRING },
                      summary: { type: Type.STRING },
                      days: {
                      type: Type.ARRAY,
                      items: {
                          type: Type.OBJECT,
                          properties: {
                          day: { type: Type.NUMBER },
                          theme: { type: Type.STRING },
                          items: {
                              type: Type.ARRAY,
                              items: {
                              type: Type.OBJECT,
                              properties: {
                                  time: { type: Type.STRING },
                                  title: { type: Type.STRING },
                                  type: { type: Type.STRING },
                                  price: { type: Type.NUMBER },
                                  description: { type: Type.STRING },
                                  linkedId: { type: Type.STRING }
                              }
                              }
                          }
                          }
                      }
                      }
                  }
              }
          }
        }),
        timeoutPromise
      ]) as any;

      const rawPlan = JSON.parse(response.text || "{}") as Itinerary;
      
      if (rawPlan.generalResponse) {
          setMessages(prev => [...prev, { role: 'model', text: rawPlan.generalResponse }]);
      } else {
          const validatedPlan = validateItinerary(rawPlan);
          const hasContent = validatedPlan?.days?.length > 0;
          let summaryText = (validatedPlan.summary || "I couldn't find matches in our app.").replace(/\*/g, '');

          setMessages(prev => [...prev, { 
              role: 'model', 
              text: hasContent ? `Here is what I found: ${validatedPlan.tripTitle.replace(/\*/g, '')}` : summaryText,
              itinerary: hasContent ? validatedPlan : undefined 
          }]);
      }

    } catch (error: any) {
      console.error("AI Chatbot Error Details:", error);
      setMessages(prev => [...prev, { role: 'model', text: `I encountered an error processing your request: ${error.message}. Please check your connection.` }]);
    } finally {
      setIsLoading(false); 
    }
  };

  const handleShare = (itinerary: Itinerary, index: number) => {
      let text = `🇬🇪 Trip Plan: ${itinerary.tripTitle}\n\n`;
      itinerary.days?.forEach(day => {
          text += `📅 Day ${day.day}: ${day.theme}\n`;
          day.items?.forEach(item => text += `• ${item.time} - ${item.title} ${item.price > 0 ? `(${item.price} GEL)` : ''}\n`);
          text += '\n';
      });
      navigator.clipboard.writeText(text);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
  };

  if (true) return null; // Component removed as per user request
  return (
    <>
      <style>{`
        @keyframes messageEnter { from { opacity: 0; transform: translateY(15px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
        .message-enter { animation: messageEnter 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
      `}</style>

      <div className={`fixed bottom-24 right-6 z-[9000] flex flex-col items-end gap-2 transition-all duration-500 ${isOpen ? 'pointer-events-none' : ''}`}>
        <button onClick={() => { setIsOpen(true); setHasUnread(false); }} className={`group relative transition-all duration-500 ${isOpen ? 'scale-0 opacity-0' : 'scale-100 opacity-100 hover:-translate-y-1'}`}>
            <div className="relative size-16 bg-white dark:bg-zinc-900 rounded-full border border-zinc-200 dark:border-white/10 flex items-center justify-center shadow-2xl overflow-hidden group-active:scale-95 transition-all">
                {isSommelierMode ? (
                    <span className="material-symbols-outlined text-3xl text-primary relative z-10 transition-transform duration-300 group-hover:scale-110">wine_bar</span>
                ) : (
                    <img src={ROBOT_IMAGE_URL} className="size-10 relative z-10 transition-transform duration-300 group-hover:scale-110" alt="AI" />
                )}
            </div>
            {!isOpen && hasUnread && (
                <span className="absolute -top-1 -right-1 flex h-6 w-6 z-50">
                    <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isSommelierMode ? 'bg-primary' : 'bg-red-400'}`}></span>
                    <span className={`relative inline-flex rounded-full h-6 w-6 border-2 border-white dark:border-zinc-900 items-center justify-center text-[10px] font-black text-white ${isSommelierMode ? 'bg-primary' : 'bg-red-600'}`}>1</span>
                </span>
            )}
        </button>
      </div>

      <div className={`fixed inset-0 bg-black/60 backdrop-blur-sm z-[9001] transition-opacity duration-500 ${isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`} onClick={() => setIsOpen(false)} />

      <div className={`fixed z-[9002] flex flex-col ease-[cubic-bezier(0.32,0.72,0,1)] overflow-hidden bg-zinc-50 dark:bg-zinc-900 inset-x-0 bottom-0 top-0 rounded-none sm:top-auto sm:left-auto sm:right-6 sm:bottom-6 sm:w-[400px] sm:h-[700px] sm:rounded-[2.5rem] shadow-2xl ${isReady ? 'transition-transform duration-500' : ''} ${isOpen ? 'translate-y-0' : 'translate-y-[110%]'}`}>
        
        <div className="px-5 pb-5 pt-16 sm:pt-6 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-white/5 flex justify-between items-center shrink-0 absolute top-0 left-0 right-0 z-10 shadow-sm sm:shadow-none">
          <div className="flex items-center gap-4">
            <div className={`size-12 rounded-full p-0.5 bg-gradient-to-tr ${isSommelierMode ? 'from-primary to-accent-green' : 'from-primary to-accent-green'}`}>
              <div className="size-full bg-white dark:bg-zinc-900 rounded-full flex items-center justify-center overflow-hidden">
                 {isSommelierMode ? (
                     <span className="material-symbols-outlined text-2xl text-primary">wine_bar</span>
                 ) : (
                     <img src={ROBOT_IMAGE_URL} className="size-full object-cover scale-90" alt="Gezi" />
                 )}
              </div>
            </div>
            <div>
              <h3 className="font-black text-zinc-900 dark:text-white text-lg tracking-tight">{isPlannerMode ? 'Trip Planner' : (isSommelierMode ? 'Gezi Sommelier' : 'Gezi Assistant')}</h3>
              <p className={`text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 ${isSommelierMode ? 'text-primary' : 'text-accent-green'}`}>Online</p>
            </div>
          </div>
          <button onClick={() => setIsOpen(false)} className="size-10 rounded-full bg-zinc-100 dark:bg-white/5 flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-all active:scale-90"><span className="material-symbols-outlined text-xl">close</span></button>
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 pt-48 sm:pt-40 pb-6 space-y-6 no-scrollbar bg-zinc-50 dark:bg-zinc-900">
          {messages.map((msg, idx) => {
            const isModel = msg.role === 'model';
            return (
              <div key={idx} className={`flex flex-col gap-2 message-enter ${isModel ? 'items-start' : 'items-end'}`}>
                {msg.text && !msg.weather && (
                    <div className={`flex gap-3 max-w-[90%] ${isModel ? '' : 'flex-row-reverse'}`}>
                        {isModel && (
                            <div className="size-8 rounded-full bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-white/10 flex items-center justify-center shrink-0 mt-auto mb-1 overflow-hidden p-1 shadow-sm">
                                {isSommelierMode ? (
                                    <span className="material-symbols-outlined text-lg text-primary">wine_bar</span>
                                ) : (
                                    <img src={ROBOT_IMAGE_URL} className="size-full object-contain" alt="Bot" />
                                )}
                            </div>
                        )}
                        <div className={`p-4 rounded-3xl text-sm font-medium leading-relaxed shadow-sm ${
                            isModel 
                            ? 'bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 rounded-bl-none border border-zinc-200 dark:border-white/5' 
                            : (isSommelierMode ? 'bg-primary text-white force-text-white rounded-br-none shadow-lg' : 'bg-primary text-white force-text-white rounded-br-none shadow-lg')
                        }`}>
                            <div style={{ whiteSpace: 'pre-wrap' }}>{msg.text}</div>
                            {msg.itinerary?.summary && (
                                <div className="mt-3 pt-3 border-t border-zinc-100 dark:border-white/10 text-xs text-accent-gold font-bold italic">"{msg.itinerary.summary.replace(/\*/g, '')}"</div>
                            )}
                        </div>
                    </div>
                )}
                {msg.weather && (
                    <div className="w-full pl-11 pr-2 animate-view-open">
                        <WeatherWidget data={msg.weather} />
                    </div>
                )}
                {msg.itinerary && (
                    <div className="w-full pl-11 pr-2 space-y-6 mt-2">
                        <div className="flex justify-between items-end mb-4">
                            <h2 className="text-xl font-black text-zinc-900 dark:text-white">{msg.itinerary.tripTitle.replace(/\*/g, '')}</h2>
                            <button onClick={() => handleShare(msg.itinerary!, idx)} className="flex items-center gap-2 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors">
                                <span className="text-[10px] font-bold uppercase tracking-widest">{copiedIndex === idx ? 'Copied!' : 'Share'}</span>
                                <div className={`size-8 rounded-full bg-zinc-200 dark:bg-white/5 border border-zinc-300 dark:border-white/10 flex items-center justify-center ${copiedIndex === idx ? 'bg-accent-green/20 text-accent-green' : ''}`}>
                                    <span className="material-symbols-outlined text-sm">{copiedIndex === idx ? 'check' : 'ios_share'}</span>
                                </div>
                            </button>
                        </div>
                        {msg.itinerary.days?.map((day, dIdx) => (
                            <div key={dIdx} className="relative">
                                <div className="flex items-center gap-3 mb-3">
                                    <div className="size-8 rounded-full bg-accent-green text-zinc-900 font-black flex items-center justify-center text-sm shadow-lg">{day.day}</div>
                                    <span className="text-xs font-bold text-accent-green uppercase tracking-widest bg-accent-green/10 px-3 py-1 rounded-lg border border-accent-green/20">{day.theme.replace(/\*/g, '')}</span>
                                </div>
                                <div className="space-y-3 pl-4 border-l-2 border-zinc-200 dark:border-zinc-800 ml-4">
                                    {day.items?.map((item, iIdx) => {
                                        const hasLink = !!item.linkedId && (tours?.some(t => String(t.id) === String(item.linkedId)) || partners?.some(p => String(p.id) === String(item.linkedId)) || transfers?.some(t => String(t.id) === String(item.linkedId)));
                                        
                                        return (
                                            <div 
                                                key={iIdx} 
                                                onClick={() => { 
                                                    if (hasLink) { 
                                                        setIsOpen(false); 
                                                        const isTour = tours?.some(t => String(t.id) === String(item.linkedId));
                                                        const isSpot = partners?.some(p => String(p.id) === String(item.linkedId));
                                                        
                                                        if (isTour) onBookTour?.(item.linkedId!); 
                                                        else if (isSpot) onBookSpot?.(item.linkedId!, {}); 
                                                        else onBookTransfer?.(item.linkedId!);
                                                    } 
                                                }} 
                                                className={`bg-white dark:bg-zinc-800 p-3 rounded-2xl border border-zinc-200 dark:border-white/5 relative group transition-all shadow-sm ${hasLink ? `cursor-pointer ${isSommelierMode ? 'hover:border-primary/50' : 'hover:border-primary/50'} dark:hover:border-white/20` : 'opacity-90'}`}
                                            >
                                                <div className="flex justify-between items-start mb-1">
                                                    <span className="text-[10px] font-black text-zinc-500 bg-zinc-100 dark:bg-black/20 px-2 py-0.5 rounded">{item.time}</span>
                                                    <span className={`text-[10px] font-black uppercase ${item.type === 'transfer' ? 'text-accent-gold' : 'text-zinc-500'}`}>{item.type}</span>
                                                </div>
                                                <h4 className="font-bold text-zinc-900 dark:text-white text-sm leading-tight">{item.title.replace(/\*/g, '')}</h4>
                                                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 line-clamp-2">{item.description.replace(/\*/g, '')}</p>
                                                
                                                {hasLink ? (
                                                    <div className="flex justify-between items-center mt-3 pt-2 border-t border-zinc-100 dark:border-white/5">
                                                        <span className={`text-xs font-black ${isSommelierMode ? 'text-primary' : 'text-primary'}`}>₾{item.price}</span>
                                                        <button className={`text-white px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest shadow-lg flex items-center gap-1 pointer-events-none ${isSommelierMode ? 'bg-primary' : 'bg-primary'}`}>
                                                            Book <span className="material-symbols-outlined text-[10px]">arrow_forward</span>
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <div className="mt-2 pt-2 border-t border-zinc-100 dark:border-white/5">
                                                        <span className="text-[9px] font-bold text-zinc-400 dark:text-zinc-600 uppercase tracking-widest">Suggested Activity</span>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
              </div>
            );
          })}
          {isLoading && (
            <div className="flex gap-3 justify-start message-enter pl-3">
               <div className="bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-white/5 p-4 rounded-3xl rounded-bl-none flex gap-1.5 items-center h-12 shadow-sm">
                <div className="size-1.5 bg-zinc-400 dark:bg-zinc-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                <div className="size-1.5 bg-zinc-400 dark:bg-zinc-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                <div className="size-1.5 bg-zinc-400 dark:bg-zinc-500 rounded-full animate-bounce"></div>
              </div>
            </div>
          )}
        </div>

        <div className="p-4 bg-white dark:bg-zinc-900 border-t border-zinc-200 dark:border-white/5 shrink-0 pb-8 sm:pb-4 rounded-t-[2.5rem] z-20 shadow-[0_-5px_20px_rgba(0,0,0,0.05)] dark:shadow-none">
          {!isLoading && messages[messages.length - 1].role !== 'user' && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-3 px-1">
                {activeSuggestions.map((chip, idx) => (
                    <button key={idx} onClick={() => handleSend(chip.text)} className={`whitespace-nowrap px-3 py-2 rounded-xl text-[10px] font-bold transition-all active:scale-95 shadow-sm ${isSommelierMode ? 'bg-zinc-950 border border-zinc-800 text-zinc-300 hover:bg-zinc-900 hover:text-white' : 'bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-white/10 border border-zinc-200 dark:border-white/5 text-zinc-600 dark:text-zinc-300'}`}>
                        {chip.label}
                    </button>
                ))}
            </div>
          )}
          <div className={`flex items-center gap-2 border rounded-[2rem] p-2 pl-2 transition-all ${isPlannerMode ? 'bg-accent-gold/10 border-accent-gold/30' : 'bg-zinc-100 dark:bg-black/40 border-zinc-200 dark:border-white/10'}`}>
            <button onClick={() => setIsPlannerMode(!isPlannerMode)} className={`h-10 w-10 rounded-full flex items-center justify-center transition-all active:scale-95 ${isPlannerMode ? 'bg-white dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400' : 'bg-gradient-to-r from-accent-gold to-orange-500 text-black shadow-lg shadow-orange-500/20'}`}>
                <span className="material-symbols-outlined text-lg">{isPlannerMode ? 'close' : 'auto_fix_high'}</span>
            </button>
            <input 
                value={input} 
                onChange={(e) => setInput(e.target.value)} 
                onKeyDown={(e) => e.key === 'Enter' && handleSend()} 
                placeholder={isPlannerMode ? "E.g. 3 days in Batumi..." : "Ask Gezi anything..."} 
                className="flex-1 bg-transparent border-none outline-none focus:ring-0 text-sm text-zinc-900 dark:text-white h-10 placeholder:text-zinc-500 dark:placeholder:text-zinc-500" 
            />
            <button onClick={() => handleSend()} disabled={!input.trim() || isLoading} className={`size-10 rounded-full flex items-center justify-center text-white disabled:opacity-50 transition-all hover:scale-105 active:scale-95 shadow-lg ${isPlannerMode ? 'bg-accent-gold text-black' : (isSommelierMode ? 'bg-primary' : 'bg-primary')}`}>
              <PaperPlaneTilt size={20} weight="fill" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
};