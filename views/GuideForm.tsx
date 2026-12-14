import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ExtendedProfile } from '../types';

interface GuideFormProps {
  onBack: () => void;
  onPublish: () => void;
  userProfile: ExtendedProfile;
}

interface Stop {
  id: string;
  location: string;
  duration: string;
  description: string;
  ticketStatus: 'Free' | 'Not Included' | 'Included';
}

const GuideForm: React.FC<GuideFormProps> = ({ onBack, onPublish, userProfile }) => {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    title: '',
    category: 'Culture',
    duration: '',
    languages: [] as string[],
    stops: [] as Stop[],
    inclusions: [] as string[],
    pricingType: 'person' as 'person' | 'group',
    price: 0,
    maxCapacity: 1,
    meetingPoint: '',
    image: '',
    highlights: [] as string[]
  });

  const addStop = () => {
    setFormData(prev => ({
      ...prev,
      stops: [...prev.stops, { id: Date.now().toString(), location: '', duration: '', description: '', ticketStatus: 'Free' }]
    }));
  };

  const updateStop = (id: string, field: keyof Stop, value: string) => {
    setFormData(prev => ({
      ...prev,
      stops: prev.stops.map(s => s.id === id ? { ...s, [field]: value } : s)
    }));
  };

  const removeStop = (id: string) => {
    setFormData(prev => ({ ...prev, stops: prev.stops.filter(s => s.id !== id) }));
  };

  const renderStep = () => {
    switch (step) {
      case 1: return (
        <div className="space-y-6">
          <h2 className="text-xl font-bold">Basics</h2>
          <input className="w-full p-4 bg-zinc-900 rounded-xl" placeholder="Tour Title" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} />
          <select className="w-full p-4 bg-zinc-900 rounded-xl" value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})}>
            {['Culture', 'Nature', 'City', 'Multi-day'].map(c => <option key={c}>{c}</option>)}
          </select>
          <input className="w-full p-4 bg-zinc-900 rounded-xl" placeholder="Duration (e.g. 3 hours)" value={formData.duration} onChange={e => setFormData({...formData, duration: e.target.value})} />
        </div>
      );
      case 2: return (
        <div className="space-y-6">
          <h2 className="text-xl font-bold">Itinerary</h2>
          {formData.stops.map(stop => (
            <div key={stop.id} className="p-4 bg-zinc-900 rounded-xl space-y-2">
              <input className="w-full p-2 bg-zinc-800 rounded" placeholder="Location Name" value={stop.location} onChange={e => updateStop(stop.id, 'location', e.target.value)} />
              <input className="w-full p-2 bg-zinc-800 rounded" placeholder="Duration (e.g. 45 mins)" value={stop.duration} onChange={e => updateStop(stop.id, 'duration', e.target.value)} />
              <textarea className="w-full p-2 bg-zinc-800 rounded" placeholder="Description" value={stop.description} onChange={e => updateStop(stop.id, 'description', e.target.value)} />
              <button onClick={() => removeStop(stop.id)} className="text-red-400 text-sm">Delete Stop</button>
            </div>
          ))}
          <button onClick={addStop} className="w-full p-4 bg-teal-600 rounded-xl font-bold">+ Add Stop</button>
        </div>
      );
      case 3: return (
        <div className="space-y-6">
          <h2 className="text-xl font-bold">Logistics & Pricing</h2>
          <div className="grid grid-cols-2 gap-2">
            {['Transport', 'Water', 'Tickets', 'Meals', 'WiFi'].map(inc => (
              <label key={inc} className="flex items-center gap-2 p-3 bg-zinc-900 rounded-xl">
                <input type="checkbox" checked={formData.inclusions.includes(inc)} onChange={e => setFormData(prev => ({...prev, inclusions: e.target.checked ? [...prev.inclusions, inc] : prev.inclusions.filter(i => i !== inc)}))} />
                {inc}
              </label>
            ))}
          </div>
          <div className="flex gap-2">
            <button className={`flex-1 p-3 rounded-xl ${formData.pricingType === 'person' ? 'bg-teal-600' : 'bg-zinc-900'}`} onClick={() => setFormData({...formData, pricingType: 'person'})}>Per Person</button>
            <button className={`flex-1 p-3 rounded-xl ${formData.pricingType === 'group' ? 'bg-teal-600' : 'bg-zinc-900'}`} onClick={() => setFormData({...formData, pricingType: 'group'})}>Per Group</button>
          </div>
          <input type="number" className="w-full p-4 bg-zinc-900 rounded-xl" placeholder="Price (₾)" value={formData.price} onChange={e => setFormData({...formData, price: Number(e.target.value)})} />
          <input type="number" className="w-full p-4 bg-zinc-900 rounded-xl" placeholder="Max Capacity" value={formData.maxCapacity} onChange={e => setFormData({...formData, maxCapacity: Number(e.target.value)})} />
        </div>
      );
      case 4: return (
        <div className="space-y-6">
          <h2 className="text-xl font-bold">Media & Highlights</h2>
          <div className="w-full h-40 bg-zinc-900 rounded-xl flex items-center justify-center border-2 border-dashed border-zinc-700">Upload Photo</div>
          <div className="grid grid-cols-2 gap-2">
            {['Scenic Views', 'Historical', 'Family Friendly', 'Active/Walking'].map(h => (
              <label key={h} className="flex items-center gap-2 p-3 bg-zinc-900 rounded-xl">
                <input type="checkbox" checked={formData.highlights.includes(h)} onChange={e => setFormData(prev => ({...prev, highlights: e.target.checked ? [...prev.highlights, h] : prev.highlights.filter(i => i !== h)}))} />
                {h}
              </label>
            ))}
          </div>
        </div>
      );
    }
  };

  return (
    <div className="fixed inset-0 z-[200] bg-zinc-950 text-white flex flex-col p-6">
      <header className="flex items-center gap-4 mb-8">
        <button onClick={onBack} className="p-2 bg-zinc-900 rounded-xl">Back</button>
        <h1 className="text-xl font-bold text-teal-500">Guide Experience</h1>
      </header>
      <main className="flex-1 overflow-y-auto">
        {renderStep()}
      </main>
      <footer className="pt-6">
        <button 
          onClick={() => step < 4 ? setStep(step + 1) : onPublish()}
          className="w-full p-4 bg-teal-600 rounded-xl font-bold"
        >
          {step < 4 ? 'Continue' : 'Publish'}
        </button>
      </footer>
    </div>
  );
};

export default GuideForm;
