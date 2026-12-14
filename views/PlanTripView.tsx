import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, Type } from "@google/genai";
import { Tour, BusinessSpot } from '../types';
import { DynamicPriceDisplay } from '../components/DynamicPriceDisplay';

interface ItineraryItem {
  time: string;
  title: string;
  type: 'tour' | 'restaurant' | 'hotel' | 'activity';
  price: number;
  description: string;
  // AI will be instructed to provide an ID if it matches existing data, or 0 if generic
  linkedId?: string; 
}

interface DayPlan {
  day: number;
  theme: string; // e.g. "Cultural Dive", "Relaxation"
  items: ItineraryItem[];
}

interface Itinerary {
  tripTitle: string;
  summary: string;
  days: DayPlan[];
}

interface PlanTripViewProps {
  onBack: () => void;
  tours: Tour[];
  partners: BusinessSpot[];
  onBookTour: (id: string) => void;
  onBookSpot: (id: string, spot: any) => void;
}

const PlanTripView: React.FC<PlanTripViewProps> = ({ onBack, tours = [], partners = [], onBookTour, onBookSpot }) => {
  const [messages, setMessages] = useState<{role: 'user' | 'model', text: string}[]>([
    { role: 'model', text: "Hi! I'm Gezi's Smart Planner. Tell me about your dream trip to Georgia. How many days, what's your budget, and what do you love?" }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [generatedItinerary, setGeneratedItinerary] = useState<Itinerary | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Constants
  const ROBOT_IMAGE_URL = "https://cdn-icons-png.flaticon.com/512/8943/8943377.png";

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [messages, isLoading]);

  const generatePlan = async (userPrompt: string) => {
    setIsLoading(true);
    setGeneratedItinerary(null); 
    
    // Prepare context about available items
    const hasTours = Array.isArray(tours) && tours.length > 0;
    const hasSpots = Array.isArray(partners) && partners.length > 0;

    const availableTours = hasTours 
        ? tours.slice(0, 15).map(t => `"${t.title}" (ID: ${t.id}, Price: ${t.price}, Cat: ${t.category})`).join(', ')
        : "No specific tours currently in database.";
        
    const availableSpots = hasSpots
        ? partners.slice(0, 15).map(p => `"${p.name}" (ID: ${p.id}, Type: ${p.type})`).join(', ')
        : "No specific spots currently in database.";

    const systemInstruction = `
      You are an expert AI travel planner for Georgia (the country).
      
      CONTEXT FROM APP DATABASE:
      Available Tours: [${availableTours}]
      Available Venues: [${availableSpots}]

      INSTRUCTIONS:
      1. Create a detailed day-by-day itinerary.
      2. If matching the database, YOU MUST include its exact linkedId.
      3. Sugggest generic realistic activities if no match found.
      
      OUTPUT: Valid JSON only.
    `;

    // Fixed: Initializing GoogleGenAI with process.env.API_KEY as per coding guidelines.
    // Assume process.env.API_KEY is pre-configured and accessible.
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: [
            { role: 'user', parts: [{ text: userPrompt }] }
        ],
        config: {
          systemInstruction: systemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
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
                          type: { type: Type.STRING, enum: ['tour', 'restaurant', 'hotel', 'activity'] },
                          price: { type: Type.NUMBER },
                          description: { type: Type.STRING },
                          linkedId: { type: Type.STRING, nullable: true }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      });

      let jsonText = response.text || "{}";
      const plan = JSON.parse(jsonText.replace(/```json/g, '').replace(/```/g, '').trim()) as Itinerary;
      
      if (!plan.days || plan.days.length === 0) {
          throw new Error("Empty plan.");
      }

      setGeneratedItinerary(plan);
      setMessages(prev => [...prev, { role: 'model', text: `I've created a plan for you: "${plan.tripTitle}".` }]);

    } catch (error: any) {
      setMessages(prev => [...prev, { role: 'model', text: "I couldn't generate a plan right now." }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = () => {
    if (!input.trim()) return;
    const msg = input.trim();
    setMessages(prev => [...prev, { role: 'user', text: msg }]);
    setInput('');
    generatePlan(msg);
  };

  return (
    <div className="bg-background-dark min-h-screen text-white font-sans flex flex-col animate-view-open">
      <header className="pt-12 px-6 pb-4 bg-zinc-900 border-b border-white/5 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="size-10 rounded-xl bg-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white transition-colors">
            <span className="material-symbols-outlined">arrow_back</span>
          </button>
          <div className="flex items-center gap-3">
             <div className="size-10 bg-gradient-to-tr from-primary to-accent-green rounded-full p-0.5 animate-pulse">
                <div className="bg-zinc-900 w-full h-full rounded-full flex items-center justify-center overflow-hidden">
                    <img src={ROBOT_IMAGE_URL} className="w-full h-full object-cover scale-90" />
                </div>
             </div>
             <div>
                <h1 className="font-black text-lg leading-none">AI Planner</h1>
                <p className="text-[10px] text-accent-green font-bold uppercase tracking-widest">Powered by Gemini</p>
             </div>
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-hidden flex flex-col">
        <div 
            ref={scrollRef}
            className={`flex-1 overflow-y-auto p-6 space-y-4 transition-all duration-500 ${generatedItinerary ? 'max-h-[30vh] border-b border-white/5' : 'h-full'}`}
        >
            {messages.map((msg, idx) => (
                <div key={idx} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    {msg.role === 'model' && (
                        <div className="size-8 rounded-full bg-zinc-800 border border-white/10 flex items-center justify-center shrink-0">
                            <img src={ROBOT_IMAGE_URL} className="w-full h-full object-contain p-1" />
                        </div>
                    )}
                    <div className={`max-w-[80%] p-4 rounded-2xl text-sm font-medium leading-relaxed ${
                        msg.role === 'user' ? 'bg-primary text-white rounded-br-none' : 'bg-zinc-800 text-zinc-200 rounded-bl-none'
                    }`}>
                        {msg.text}
                    </div>
                </div>
            ))}
            {isLoading && (
                <div className="flex gap-3 justify-start">
                    <div className="size-8 rounded-full bg-zinc-800 border border-white/10 flex items-center justify-center shrink-0">
                       <img src={ROBOT_IMAGE_URL} className="w-full h-full object-contain p-1" />
                    </div>
                    <div className="bg-zinc-800 p-4 rounded-2xl rounded-bl-none flex gap-2 items-center">
                        <div className="size-2 bg-zinc-500 rounded-full animate-bounce"></div>
                        <div className="size-2 bg-zinc-500 rounded-full animate-bounce delay-100"></div>
                        <div className="size-2 bg-zinc-500 rounded-full animate-bounce delay-200"></div>
                    </div>
                </div>
            )}
        </div>

        {generatedItinerary && (
            <div className="flex-1 overflow-y-auto bg-zinc-900/50 p-6 animate-view-open">
                <div className="mb-6">
                    <h2 className="text-2xl font-black text-white">{generatedItinerary.tripTitle}</h2>
                    <p className="text-sm text-zinc-400 mt-1">{generatedItinerary.summary}</p>
                </div>

                <div className="space-y-8 relative">
                    <div className="absolute top-4 bottom-4 left-[19px] w-0.5 bg-zinc-800"></div>
                    {generatedItinerary.days.map((day, dIdx) => (
                        <div key={dIdx} className="relative z-10">
                            <div className="flex items-center gap-4 mb-4">
                                <div className="size-10 rounded-full bg-zinc-900 border-2 border-primary flex items-center justify-center text-primary font-black shadow-lg">
                                    {day.day}
                                </div>
                                <h3 className="text-lg font-bold text-white bg-zinc-800/80 px-4 py-1 rounded-lg backdrop-blur-md border border-white/5">
                                    Day {day.day}: {day.theme}
                                </h3>
                            </div>
                            <div className="ml-10 space-y-4">
                                {day.items.map((item, iIdx) => {
                                    const realTour = item.linkedId && tours?.find(t => String(t.id) === String(item.linkedId));
                                    const realSpot = item.linkedId && partners?.find(p => String(p.id) === String(item.linkedId));
                                    const hasLink = !!realTour || !!realSpot;
                                    return (
                                        <div key={iIdx} className="bg-zinc-800 p-4 rounded-2xl border border-white/5 flex gap-4 relative group">
                                            <div className="flex flex-col items-center gap-1 min-w-[50px]">
                                                <span className="text-xs font-bold text-zinc-400">{item.time}</span>
                                                <div className={`h-full w-0.5 bg-zinc-700 ${iIdx === day.items.length - 1 ? 'hidden' : ''}`}></div>
                                            </div>
                                            <div className="flex-1 pb-2">
                                                <div className="flex justify-between items-start">
                                                    <h4 className="font-bold text-white text-sm">{item.title}</h4>
                                                    <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500 bg-black/20 px-2 py-1 rounded">
                                                        {item.type}
                                                    </span>
                                                </div>
                                                <p className="text-xs text-zinc-400 mt-1 line-clamp-2">{item.description}</p>
                                                <div className="flex justify-between items-center mt-3">
                                                    <DynamicPriceDisplay priceGEL={item.price} layout="inline" />
                                                    {hasLink ? (
                                                        <button 
                                                            onClick={() => realTour ? onBookTour(realTour.id) : onBookSpot(realSpot!.id, realSpot)}
                                                            className="bg-primary text-white px-4 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest shadow-lg active:scale-95 transition-all"
                                                        >
                                                            Book Now
                                                        </button>
                                                    ) : (
                                                        <span className="text-[10px] text-zinc-600 font-bold uppercase">Activity</span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
                <div className="h-20"></div>
            </div>
        )}

        <div className="p-4 bg-zinc-900 border-t border-white/5 shrink-0">
            <div className="flex items-center gap-2 bg-black/40 border border-white/10 rounded-[2rem] p-2 pl-6 shadow-inner">
                <input 
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                    placeholder={generatedItinerary ? "Ask to change something..." : "E.g. 3 days in Batumi..."}
                    className="flex-1 bg-transparent border-none outline-none text-sm text-white placeholder:text-zinc-600 h-10"
                />
                <button 
                    onClick={handleSend}
                    disabled={!input.trim() || isLoading}
                    className="size-10 rounded-full bg-primary flex items-center justify-center text-white disabled:opacity-50 transition-all active:scale-95 shadow-lg"
                >
                    {isLoading ? <div className="size-4 border-2 border-white/50 border-t-white rounded-full animate-spin"></div> : <span className="material-symbols-outlined text-lg">arrow_upward</span>}
                </button>
            </div>
        </div>
      </main>
    </div>
  );
};

export default PlanTripView;