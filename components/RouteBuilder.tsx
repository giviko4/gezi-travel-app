import React, { useState } from 'react';
import { Plus, Trash2, GripVertical, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface RouteStop {
  id: string;
  locationName: string;
  durationMinutes: number;
  description: string;
  isTicketRequired: boolean;
  imageUrl?: string;
}

interface RouteBuilderProps {
  stops: RouteStop[];
  onChange: (stops: RouteStop[]) => void;
}

export const RouteBuilder: React.FC<RouteBuilderProps> = ({ stops, onChange }) => {
  const [expandedStopId, setExpandedStopId] = useState<string | null>(stops.length > 0 ? stops[0].id : null);

  const addStop = () => {
    const newId = Math.random().toString(36).substr(2, 9);
    const newStop: RouteStop = {
      id: newId,
      locationName: '',
      durationMinutes: 30,
      description: '',
      isTicketRequired: false,
    };
    onChange([...stops, newStop]);
    setExpandedStopId(newId);
  };

  const removeStop = (id: string) => {
    onChange(stops.filter(stop => stop.id !== id));
    if (expandedStopId === id) {
      setExpandedStopId(null);
    }
  };

  const updateStop = (id: string, field: keyof RouteStop, value: any) => {
    onChange(stops.map(stop => stop.id === id ? { ...stop, [field]: value } : stop));
  };

  const toggleExpand = (id: string) => {
    setExpandedStopId(expandedStopId === id ? null : id);
  };

  return (
    <div className="space-y-6">
      {/* Form */}
      <div className="space-y-4">
        {stops.map((stop, index) => {
          const isExpanded = expandedStopId === stop.id;
          
          return (
            <div key={stop.id} className="bg-zinc-900/50 border border-white/5 rounded-2xl overflow-hidden transition-all duration-300">
              {/* Header */}
              <div 
                onClick={() => toggleExpand(stop.id)}
                className="p-4 flex items-center justify-between cursor-pointer hover:bg-white/5 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <GripVertical className="text-zinc-600 cursor-grab" onClick={(e) => e.stopPropagation()} />
                  <div className="flex flex-col">
                    <span className="text-white font-bold">Stop {index + 1}</span>
                    {stop.locationName && (
                      <span className="text-xs text-zinc-500 truncate max-w-[200px]">{stop.locationName}</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      removeStop(stop.id);
                    }} 
                    className="p-2 text-zinc-500 hover:text-red-500 transition-colors"
                  >
                    <Trash2 className="size-4" />
                  </button>
                  <motion.div
                    animate={{ rotate: isExpanded ? 180 : 0 }}
                    transition={{ duration: 0.3 }}
                  >
                    <ChevronDown className="size-5 text-zinc-500" />
                  </motion.div>
                </div>
              </div>

              {/* Content */}
              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3, ease: "easeInOut" }}
                  >
                    <div className="px-4 pb-4 space-y-4 border-t border-white/5 pt-4">
                      <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase text-zinc-500 ml-1">Location Name</label>
                        <input
                          type="text"
                          placeholder="Where are we going?"
                          value={stop.locationName}
                          onChange={e => updateStop(stop.id, 'locationName', e.target.value)}
                          className="w-full bg-zinc-950 border border-white/5 rounded-xl p-3 text-white outline-none focus:border-teal-500 transition-all"
                        />
                      </div>
                      
                      <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase text-zinc-500 ml-1">Duration (minutes)</label>
                        <input
                          type="number"
                          placeholder="How long will we stay?"
                          value={stop.durationMinutes}
                          onChange={e => updateStop(stop.id, 'durationMinutes', parseInt(e.target.value) || 0)}
                          className="w-full bg-zinc-950 border border-white/5 rounded-xl p-3 text-white outline-none focus:border-teal-500 transition-all"
                        />
                      </div>
                      
                      <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase text-zinc-500 ml-1">Description</label>
                        <textarea
                          placeholder="What will we do here?"
                          value={stop.description}
                          onChange={e => updateStop(stop.id, 'description', e.target.value)}
                          className="w-full bg-zinc-950 border border-white/5 rounded-xl p-3 text-white outline-none focus:border-teal-500 h-24 transition-all resize-none"
                        />
                      </div>
                      
                      <label className="flex items-center gap-3 text-sm text-zinc-400 cursor-pointer group">
                        <div className="relative flex items-center">
                          <input
                            type="checkbox"
                            checked={stop.isTicketRequired}
                            onChange={e => updateStop(stop.id, 'isTicketRequired', e.target.checked)}
                            className="peer sr-only"
                          />
                          <div className="w-5 h-5 border-2 border-white/10 rounded-md peer-checked:bg-teal-500 peer-checked:border-teal-500 transition-all flex items-center justify-center">
                            <motion.span 
                              initial={false}
                              animate={{ scale: stop.isTicketRequired ? 1 : 0 }}
                              className="material-symbols-outlined text-[14px] text-white font-bold"
                            >
                              check
                            </motion.span>
                          </div>
                        </div>
                        <span className="group-hover:text-white transition-colors">Admission Ticket Required</span>
                      </label>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      <div className="flex justify-center pt-4">
        <button
          onClick={addStop}
          className="px-8 h-12 bg-white/5 hover:bg-white/10 rounded-full text-white text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 border border-white/5"
        >
          <Plus className="size-4" />
          Add Stop
        </button>
      </div>
    </div>
  );
};
