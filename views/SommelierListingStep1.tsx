import React, { useState } from 'react';
import { motion } from 'motion/react';
import { GEORGIA_REGIONS } from '../constants';

interface SommelierStep1Data {
    title: string;
    category: string;
    duration: string;
    languages: string[];
    description: string;
    region: string;
    city: string;
}

const CATEGORIES = [
    { id: "Wine Tastings", icon: "wine_bar" },
    { id: "Cellar Tours", icon: "door_sliding" },
    { id: "Vineyard Walks", icon: "park" },
    { id: "Masterclasses", icon: "school" }
];
const LANGUAGES = ["GE", "EN", "FR", "RU"];

export const SommelierListingStep1: React.FC<{ onNext: (data: SommelierStep1Data) => void }> = ({ onNext }) => {
    const [step1Data, setStep1Data] = useState<SommelierStep1Data>({
        title: '',
        category: '',
        duration: '',
        languages: [],
        description: '',
        region: '',
        city: ''
    });

    const isFormValid = step1Data.title.trim() !== '' && step1Data.duration.trim() !== '' && step1Data.region !== '' && step1Data.city !== '';

    const toggleLanguage = (lang: string) => {
        setStep1Data(prev => ({
            ...prev,
            languages: prev.languages.includes(lang)
                ? prev.languages.filter(l => l !== lang)
                : [...prev.languages, lang]
        }));
    };

    return (
        <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-2xl mx-auto p-6 bg-[#0a0a0a] text-white space-y-6"
        >
            {/* Card 1: Title & Category */}
            <div className="bg-zinc-900/40 border border-white/5 rounded-2xl p-6 space-y-8">
                <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Experience Title</label>
                    <input 
                        type="text"
                        value={step1Data.title}
                        onChange={e => setStep1Data({...step1Data, title: e.target.value})}
                        placeholder="e.g., Qvevri Heritage Ritual"
                        className="w-full h-14 bg-[#0a0a0a] border border-white/5 rounded-2xl px-4 font-bold text-white outline-none focus:border-[#14b8a6] transition-all placeholder:text-zinc-600"
                    />
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-3">
                        <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Region</label>
                        <select
                            value={step1Data.region}
                            onChange={e => {
                                const newRegion = e.target.value;
                                setStep1Data(prev => ({ 
                                    ...prev, 
                                    region: newRegion, 
                                    city: GEORGIA_REGIONS[newRegion]?.[0] || ''
                                }));
                            }}
                            className="w-full h-14 bg-[#0a0a0a] border border-white/5 rounded-2xl px-4 font-bold text-white outline-none focus:border-[#14b8a6] transition-all"
                        >
                            <option value="" disabled>Select Region</option>
                            {Object.keys(GEORGIA_REGIONS).map(region => (
                                <option key={region} value={region}>{region}</option>
                            ))}
                        </select>
                    </div>
                    <div className="space-y-3">
                        <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">City</label>
                        <select
                            value={step1Data.city}
                            onChange={e => setStep1Data({...step1Data, city: e.target.value})}
                            disabled={!step1Data.region}
                            className="w-full h-14 bg-[#0a0a0a] border border-white/5 rounded-2xl px-4 font-bold text-white outline-none focus:border-[#14b8a6] transition-all disabled:opacity-50"
                        >
                            <option value="" disabled>Select City</option>
                            {step1Data.region && GEORGIA_REGIONS[step1Data.region]?.map(city => (
                                <option key={city} value={city}>{city}</option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Category</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {CATEGORIES.map(cat => (
                            <button
                                key={cat.id}
                                onClick={() => setStep1Data({...step1Data, category: cat.id})}
                                className={`p-4 rounded-2xl border transition-all flex flex-col items-center justify-center gap-2 h-24 ${
                                    step1Data.category === cat.id 
                                    ? 'bg-[#14b8a6] border-white text-white shadow-[0_0_20px_rgba(20,184,166,0.2)]' 
                                    : 'bg-[#0a0a0a] border-white/5 text-zinc-400 hover:border-white/10 hover:bg-white/[0.02]'
                                }`}
                            >
                                <span className="material-symbols-outlined text-2xl">{cat.icon}</span>
                                <span className="text-xs font-bold">{cat.id}</span>
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Card 2: Details */}
            <div className="bg-zinc-900/40 border border-white/5 rounded-2xl p-6 space-y-8">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div className="space-y-3">
                        <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Duration (hours)</label>
                        <div className="relative">
                            <input 
                                type="number"
                                value={step1Data.duration}
                                onChange={e => setStep1Data({...step1Data, duration: e.target.value})}
                                placeholder="e.g., 2"
                                className="w-full h-14 bg-[#0a0a0a] border border-white/5 rounded-2xl pl-4 pr-12 font-bold text-white outline-none focus:border-[#14b8a6] transition-all placeholder:text-zinc-600"
                            />
                            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-500 text-sm font-medium">hrs</span>
                        </div>
                    </div>
                    <div className="space-y-3">
                        <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Languages</label>
                        <div className="flex gap-2 h-14 items-center">
                            {LANGUAGES.map(lang => (
                                <button
                                    key={lang}
                                    onClick={() => toggleLanguage(lang)}
                                    className={`flex-1 h-12 rounded-full border transition-all text-sm font-bold ${
                                        step1Data.languages.includes(lang)
                                        ? 'bg-[#14b8a6] border-[#14b8a6] text-white'
                                        : 'bg-[#0a0a0a] border-white/5 text-zinc-400 hover:border-white/10'
                                    }`}
                                >
                                    {lang}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="space-y-3">
                    <div className="flex justify-between items-end">
                        <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Brief Description</label>
                        <span className={`text-[10px] font-bold ${step1Data.description.length >= 200 ? 'text-[#14b8a6]' : 'text-zinc-500'}`}>
                            {step1Data.description.length}/200 characters
                        </span>
                    </div>
                    <textarea 
                        value={step1Data.description}
                        onChange={e => setStep1Data({...step1Data, description: e.target.value.slice(0, 200)})}
                        placeholder="Describe your experience in a few compelling sentences..."
                        className="w-full h-32 bg-[#0a0a0a] border border-white/5 rounded-2xl p-4 font-bold text-white outline-none focus:border-[#14b8a6] transition-all resize-none placeholder:text-zinc-600"
                    />
                </div>
            </div>

            {/* Continue Button */}
            <button
                disabled={!isFormValid}
                onClick={() => onNext(step1Data)}
                className={`w-full h-14 rounded-2xl font-bold transition-all flex items-center justify-center gap-2 ${
                    isFormValid 
                    ? 'bg-[#14b8a6] text-white hover:bg-[#119a8a] shadow-[0_0_20px_rgba(20,184,166,0.3)]' 
                    : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                }`}
            >
                Continue
                <span className="material-symbols-outlined text-lg">arrow_forward</span>
            </button>
        </motion.div>
    );
};
