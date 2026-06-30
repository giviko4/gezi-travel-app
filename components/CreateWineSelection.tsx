import React, { useState } from 'react';
import { Plus, Trash2, Wine } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export interface WineEntry {
  id: string;
  name: string;
  type: 'RED' | 'AMBER' | 'WHITE' | 'ROSE';
  color: 'Red' | 'Amber' | 'White' | 'Rosé';
  region: string;
  year: string;
  method: 'Oak Aged' | 'Qvevri' | 'Classic Method' | 'Stainless Steel';
  abv: string;
  notes: string;
  body: number;
}

interface CreateWineSelectionProps {
  onChange?: (wines: WineEntry[]) => void;
  initialWines?: WineEntry[];
}

const CreateWineSelection: React.FC<CreateWineSelectionProps> = ({ onChange, initialWines }) => {
  const [wines, setWines] = useState<WineEntry[]>(
    initialWines && initialWines.length > 0 ? initialWines : [
      {
        id: Math.random().toString(36).substr(2, 9),
        name: '',
        type: 'RED',
        color: 'Red',
        region: '',
        year: new Date().getFullYear().toString(),
        method: 'Classic Method',
        abv: '',
        notes: '',
        body: 3
      }
    ]
  );

  const [editingWineId, setEditingWineId] = useState<string | null>(
    initialWines && initialWines.length > 0 ? null : wines[0].id
  );
  const [currentWineStep, setCurrentWineStep] = useState(0);

  const updateWines = (newWines: WineEntry[]) => {
    setWines(newWines);
    if (onChange) onChange(newWines);
  };

  const addWine = () => {
    const newWine: WineEntry = {
      id: Math.random().toString(36).substr(2, 9),
      name: '',
      type: 'RED',
      color: 'Red',
      region: '',
      year: new Date().getFullYear().toString(),
      method: 'Classic Method',
      abv: '',
      notes: '',
      body: 3
    };
    updateWines([...wines, newWine]);
    setEditingWineId(newWine.id);
    setCurrentWineStep(0);
  };

  const removeWine = (id: string) => {
    const newWines = wines.filter(w => w.id !== id);
    if (newWines.length === 0) {
      // Create a fresh one if the last is removed
      const freshWine: WineEntry = {
        id: Math.random().toString(36).substr(2, 9),
        name: '',
        type: 'RED',
        color: 'Red',
        region: '',
        year: new Date().getFullYear().toString(),
        method: 'Classic Method',
        abv: '',
        notes: '',
        body: 3
      };
      updateWines([freshWine]);
      setEditingWineId(freshWine.id);
      setCurrentWineStep(0);
    } else {
      updateWines(newWines);
      if (editingWineId === id) setEditingWineId(null);
    }
  };

  const handleUpdate = (id: string, field: keyof WineEntry, value: any) => {
    const newWines = wines.map(w => {
      if (w.id === id) {
        return { ...w, [field]: value };
      }
      return w;
    });
    updateWines(newWines);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-black text-white flex items-center gap-2">
            <Wine size={20} className="text-teal-500" />
            Wine Selection
          </h3>
          <p className="text-xs text-zinc-500 mt-1">Curate the tasting flight for your guests</p>
        </div>
      </div>

      <div className="space-y-4">
        <AnimatePresence initial={false}>
          {wines.map((wine) => (
            <motion.div
              key={wine.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
            >
              {editingWineId === wine.id ? (
                <div className="bg-zinc-900 border border-white/10 rounded-[2rem] p-8 shadow-2xl relative overflow-hidden isolate">
                  {/* Progress Indicator */}
                  <div className="absolute top-0 left-0 w-full h-1 bg-zinc-800">
                    <motion.div 
                      className="h-full bg-white"
                      initial={{ width: 0 }}
                      animate={{ width: `${((currentWineStep + 1) / 6) * 100}%` }}
                      transition={{ duration: 0.3 }}
                    />
                  </div>

                  <div className="flex items-center justify-between mb-8">
                    <div className="mx-auto text-center">
                      <p className="text-sm font-bold text-zinc-500 mt-1 uppercase tracking-widest">
                        Step {currentWineStep + 1} of 6
                      </p>
                    </div>
                  </div>

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={currentWineStep}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ duration: 0.2 }}
                      className="min-h-[250px] flex flex-col justify-center items-center"
                    >
                      {currentWineStep === 0 && (
                        <div className="space-y-8 w-full max-w-lg text-center">
                          <h2 className="text-3xl font-black text-white leading-tight">რა ქვია ღვინოს, რომელსაც სტუმრებს შესთავაზებთ?</h2>
                          <input
                            type="text"
                            value={wine.name}
                            onChange={(e) => handleUpdate(wine.id, 'name', e.target.value)}
                            placeholder="e.g. Saperavi Reserve"
                            autoFocus
                            className="w-full bg-zinc-950 border-b-2 border-white/5 border-t-0 border-l-0 border-r-0 rounded-none px-5 py-4 text-2xl text-center font-bold text-white focus:border-white/20 outline-none transition-all"
                          />
                        </div>
                      )}

                      {currentWineStep === 1 && (
                        <div className="space-y-8 w-full max-w-lg text-center">
                          <h2 className="text-3xl font-black text-white leading-tight">როგორია მისი ფერი?</h2>
                          <div className="grid grid-cols-2 gap-4">
                            {[
                              { id: 'RED', label: 'Red', hex: '#ef4444' },
                              { id: 'AMBER', label: 'Amber', hex: '#f59e0b' },
                              { id: 'WHITE', label: 'White', hex: '#fde047' },
                              { id: 'ROSE', label: 'Rosé', hex: '#fb7185' }
                            ].map((item) => {
                              const isSelected = wine.type === item.id;
                              return (
                                <button
                                  key={item.id}
                                  onClick={() => {
                                    handleUpdate(wine.id, 'type', item.id);
                                    handleUpdate(wine.id, 'color', item.label);
                                  }}
                                  className={`flex flex-col items-center justify-center gap-4 py-8 px-4 rounded-[2rem] font-bold uppercase tracking-widest text-sm transition-all border-2 ${
                                    isSelected
                                      ? 'bg-white/10 border-white text-white shadow-lg scale-[1.02]'
                                      : 'bg-zinc-950 border-white/5 text-zinc-500 hover:border-white/20 hover:text-zinc-300'
                                  }`}
                                >
                                  <div 
                                    className="size-8 rounded-full shadow-[0_0_20px_rgba(0,0,0,0.5)] border border-white/20" 
                                    style={{ backgroundColor: item.hex }} 
                                  />
                                  {item.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {currentWineStep === 2 && (
                        <div className="space-y-8 w-full max-w-lg text-center">
                          <h2 className="text-3xl font-black text-white leading-tight">რომელი რეგიონიდანაა და რომელი წლის მოსავალია?</h2>
                          <div className="grid grid-cols-2 gap-6 mt-6">
                            <div className="space-y-3">
                              <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500">Region</label>
                              <input
                                type="text"
                                value={wine.region}
                                onChange={(e) => handleUpdate(wine.id, 'region', e.target.value)}
                                placeholder="e.g. Kakheti"
                                className="w-full bg-zinc-950 border border-white/5 rounded-xl px-5 py-4 text-center text-lg font-bold text-white focus:border-white/20 outline-none transition-all"
                              />
                            </div>
                            <div className="space-y-3">
                              <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500">Harvest Year</label>
                              <input
                                type="number"
                                value={wine.year}
                                onChange={(e) => handleUpdate(wine.id, 'year', e.target.value)}
                                placeholder="e.g. 2020"
                                className="w-full bg-zinc-950 border border-white/5 rounded-xl px-5 py-4 text-center text-lg font-bold text-white focus:border-white/20 outline-none transition-all"
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      {currentWineStep === 3 && (
                        <div className="space-y-8 w-full max-w-lg text-center">
                          <h2 className="text-3xl font-black text-white leading-tight">რა მეთოდითაა დამზადებული და რა არის ალკოჰოლის პროცენტულობა?</h2>
                          <div className="grid grid-cols-2 gap-6 mt-6">
                            <div className="space-y-3">
                              <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500">Method</label>
                              <select
                                value={wine.method}
                                onChange={(e) => handleUpdate(wine.id, 'method', e.target.value)}
                                className="w-full bg-zinc-950 border border-white/5 rounded-xl px-5 py-4 text-center text-lg font-bold text-white focus:border-white/20 outline-none transition-all appearance-none"
                              >
                                <option value="Oak Aged">Oak Aged</option>
                                <option value="Qvevri">Qvevri</option>
                                <option value="Classic Method">Classic Method</option>
                                <option value="Stainless Steel">Stainless Steel</option>
                              </select>
                            </div>
                            <div className="space-y-3">
                              <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500">Alcohol %</label>
                              <input
                                type="text"
                                value={wine.abv}
                                onChange={(e) => handleUpdate(wine.id, 'abv', e.target.value)}
                                placeholder="e.g. 13.5"
                                className="w-full bg-zinc-950 border border-white/5 rounded-xl px-5 py-4 text-center text-lg font-bold text-white focus:border-white/20 outline-none transition-all"
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      {currentWineStep === 4 && (
                        <div className="space-y-8 w-full max-w-lg text-center">
                          <h2 className="text-3xl font-black text-white leading-tight">აღწერეთ მოკლედ მისი არომატი და გემო</h2>
                          <div className="w-full">
                            <textarea
                              value={wine.notes}
                              onChange={(e) => handleUpdate(wine.id, 'notes', e.target.value.slice(0, 120))}
                              placeholder="Describe the flavors, aromas, and finish..."
                              rows={4}
                              className="w-full bg-zinc-950 border border-white/5 rounded-xl px-6 py-6 text-xl text-center font-bold text-white focus:border-white/20 outline-none transition-all resize-none leading-relaxed"
                            />
                            <div className="mt-4 text-right">
                              <span className={`text-[11px] font-black tracking-widest uppercase ${wine.notes.length > 110 ? 'text-amber-500' : 'text-zinc-600'}`}>
                                {wine.notes.length}/120 characters
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      {currentWineStep === 5 && (
                        <div className="space-y-8 w-full max-w-lg text-center">
                          <h2 className="text-3xl font-black text-white leading-tight mb-8">როგორია ღვინის სხეული (Body)?</h2>
                          <div className="flex justify-center w-full">
                            <div className="flex items-center justify-between w-full bg-zinc-950 rounded-[2rem] py-6 px-10 border border-white/5 shadow-xl">
                              <span className="text-sm font-black text-zinc-500 uppercase tracking-widest">Light</span>
                              <div className="flex gap-4">
                                {[1, 2, 3, 4, 5].map((dot) => (
                                  <button
                                    key={dot}
                                    onClick={() => handleUpdate(wine.id, 'body', dot)}
                                    className="group relative flex items-center justify-center p-2 hover:scale-110 transition-transform"
                                  >
                                    <span className={`text-4xl transition-all ${
                                      dot <= wine.body 
                                        ? 'text-white' 
                                        : 'text-zinc-800'
                                    }`}>
                                      {dot <= wine.body ? '●' : '○'}
                                    </span>
                                  </button>
                                ))}
                              </div>
                              <span className="text-sm font-black text-zinc-500 uppercase tracking-widest">Full</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  </AnimatePresence>

                  <div className="flex justify-between items-center mt-10 pt-6 border-t border-white/5">
                    {currentWineStep > 0 ? (
                      <button 
                        onClick={() => setCurrentWineStep(prev => prev - 1)}
                        className="px-6 py-3 rounded-xl border-2 border-white/10 text-white font-bold hover:bg-white/5 transition-all text-sm uppercase tracking-widest"
                      >
                        Back
                      </button>
                    ) : (
                      <button 
                        onClick={() => setEditingWineId(null)}
                        className="px-6 py-3 rounded-xl border-2 border-transparent text-zinc-500 font-bold hover:text-white transition-all text-sm uppercase tracking-widest"
                      >
                        Close
                      </button>
                    )}
                    
                    {currentWineStep < 5 ? (
                      <button 
                        onClick={() => setCurrentWineStep(prev => prev + 1)}
                        className="px-8 py-3 rounded-xl bg-white text-black font-black hover:bg-zinc-200 transition-all text-sm shadow-xl uppercase tracking-widest"
                      >
                        Next
                      </button>
                    ) : (
                      <button 
                        onClick={() => {
                          setEditingWineId(null);
                          setCurrentWineStep(0);
                        }}
                        className="px-8 py-3 rounded-xl bg-white text-black font-black hover:bg-zinc-200 transition-all text-sm shadow-xl uppercase tracking-widest"
                      >
                        Save Wine
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div 
                  className="bg-zinc-900 border border-white/5 rounded-[1.5rem] p-5 flex items-center justify-between group hover:border-white/20 transition-all cursor-pointer shadow-lg"
                  onClick={() => {
                    setEditingWineId(wine.id);
                    setCurrentWineStep(0);
                  }}
                >
                  <div className="flex items-center gap-5">
                    <div 
                      className="size-14 rounded-xl border border-white/10 flex items-center justify-center shadow-inner"
                      style={{ backgroundColor: `${wine.type === 'RED' ? '#ef4444' : wine.type === 'AMBER' ? '#f59e0b' : wine.type === 'WHITE' ? '#fde047' : wine.type === 'ROSE' ? '#fb7185' : '#18181b'}20` }}
                    >
                      <Wine 
                        size={28} 
                        style={{ color: wine.type === 'RED' ? '#ef4444' : wine.type === 'AMBER' ? '#f59e0b' : wine.type === 'WHITE' ? '#fde047' : wine.type === 'ROSE' ? '#fb7185' : '#ffffff' }}
                      />
                    </div>
                    <div>
                      <h4 className="text-white font-black text-lg">{wine.name || 'Unnamed Wine'}</h4>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="px-2 py-0.5 rounded-md bg-white/5 text-[10px] font-bold uppercase tracking-widest text-zinc-400">{wine.color}</span>
                        <span className="px-2 py-0.5 rounded-md bg-white/5 text-[10px] font-bold uppercase tracking-widest text-zinc-400">{wine.year || 'No Year'}</span>
                        <span className="px-2 py-0.5 rounded-md bg-white/5 text-[10px] font-bold uppercase tracking-widest text-zinc-400">{wine.method || 'No Method'}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        removeWine(wine.id);
                      }}
                      className="size-10 rounded-xl flex items-center justify-center text-zinc-600 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                    >
                      <Trash2 size={18} />
                    </button>
                    <div className="size-10 rounded-xl flex items-center justify-center bg-white/5 text-zinc-400 group-hover:bg-white group-hover:text-black transition-colors">
                      <span className="material-symbols-outlined text-xl">edit</span>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {!editingWineId && (
        <button
          onClick={addWine}
          className="w-full py-6 border-2 border-dashed border-white/10 rounded-[2rem] text-zinc-400 hover:text-white hover:border-white/30 hover:bg-white/5 transition-all flex items-center justify-center gap-3 group"
        >
          <div className="size-8 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-white group-hover:text-black transition-colors">
            <Plus size={18} />
          </div>
          <span className="text-sm font-black uppercase tracking-widest">Add Another Wine</span>
        </button>
      )}
    </div>
  );
};

export default CreateWineSelection;
