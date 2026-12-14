import React, { useState, useRef } from 'react';
import { supabase } from '../supabase';
import { TransportListing } from '../types';
import { uploadImageToStorage } from '../services/imageUtils';

interface CreateDriverListingProps {
  onBack: () => void;
  onPublish: (listing: TransportListing) => void;
  userId: string;
  creationType?: 'individual' | 'company';
  existingListing?: TransportListing;
}

const VEHICLE_TYPES = ['Sedan', 'SUV', 'Minivan', 'Van', 'Sprinter'];
const SERVICE_AREAS = ['Tbilisi', 'Batumi', 'Kutaisi', 'Kakheti', 'Kazbegi', 'Gudauri', 'Mestia'];
const AMENITIES_LIST = [
    { id: 'wifi', label: 'Wi-Fi', icon: 'wifi' },
    { id: 'ac', label: 'Air Con', icon: 'ac_unit' },
    { id: 'water', label: 'Water', icon: 'water_drop' },
    { id: 'charger', label: 'USB', icon: 'usb' },
    { id: 'music', label: 'Bluetooth', icon: 'music_note' },
    { id: 'child_seat', label: 'Child Seat', icon: 'child_care' },
];

const compressImage = async (file: File): Promise<string> => {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = event.target?.result as string;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;
                const MAX_DIMENSION = 1920;
                if (width > height) {
                    if (width > MAX_DIMENSION) {
                        height *= MAX_DIMENSION / width;
                        width = MAX_DIMENSION;
                    }
                } else {
                    if (height > MAX_DIMENSION) {
                        width *= MAX_DIMENSION / height;
                        height = MAX_DIMENSION;
                    }
                }
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx?.drawImage(img, 0, 0, width, height);
                resolve(canvas.toDataURL('image/jpeg', 0.7));
            };
        };
    });
};

const PHOTO_SLOTS = [
    { id: 'exterior', title: 'Exterior Cover', desc: 'Front & Side Angle (Exterior)', icon: 'directions_car', required: true, aspect: 'aspect-[16/9]', colSpan: 'col-span-3' },
    { id: 'interior', title: 'Interior', desc: 'Back Seats & Legroom', icon: 'airline_seat_recline_normal', required: true, aspect: 'aspect-square', colSpan: 'col-span-1' },
    { id: 'luggage', title: 'Luggage', desc: 'Open Trunk Space', icon: 'luggage', required: true, aspect: 'aspect-square', colSpan: 'col-span-1' },
    { id: 'extras', title: 'Extras', desc: 'Amenities (Water, Wi-Fi, Charger)', icon: 'star', required: false, aspect: 'aspect-square', colSpan: 'col-span-1' },
];

const CreateDriverListing: React.FC<CreateDriverListingProps> = ({ onBack, onPublish, userId, creationType, existingListing }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeUploadIndex, setActiveUploadIndex] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form State
  const [formData, setFormData] = useState<Partial<TransportListing>>({
      driver_id: userId,
      company_id: creationType === 'company' ? userId : undefined,
      title: existingListing?.title || '',
      description: existingListing?.description || '',
      service_areas: existingListing?.service_areas || [],
      vehicle_type: existingListing?.vehicle_type || 'Sedan',
      vehicle_make: existingListing?.vehicle_make || '',
      vehicle_model: existingListing?.vehicle_model || '',
      vehicle_year: existingListing?.vehicle_year || '',
      capacity_pax: existingListing?.capacity_pax || 4,
      capacity_luggage: existingListing?.capacity_luggage || 2,
      amenities: existingListing?.amenities || ['ac', 'wifi'],
      pricing: existingListing?.pricing || {
          base_price: 0,
          extra_stop_price: 0,
          waiting_price_15min: 0,
          night_surcharge: 0
      },
      photos: existingListing?.photos || [],
      status: existingListing?.status || 'published'
  });

  const updateField = (field: keyof TransportListing, value: any) => {
      setFormData(prev => ({ ...prev, [field]: value }));
  };

  const updatePricing = (value: string) => {
      const numVal = parseFloat(value);
      setFormData(prev => ({
          ...prev,
          pricing: { ...prev.pricing!, base_price: isNaN(numVal) ? 0 : numVal }
      }));
  };

  const toggleArrayItem = (field: 'service_areas' | 'amenities', item: string) => {
      const current = formData[field] || [];
      const updated = current.includes(item) 
          ? current.filter(i => i !== item)
          : [...current, item];
      updateField(field, updated);
  };

  const handleSlotClick = (index: number) => {
      setActiveUploadIndex(index);
      fileInputRef.current?.click();
  };

  const handleRemovePhoto = (e: React.MouseEvent, index: number) => {
      e.stopPropagation();
      const currentPhotos = [...(formData.photos || [])];
      currentPhotos[index] = '';
      updateField('photos', currentPhotos);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file && activeUploadIndex !== null) {
          const uploadedUrl = await uploadImageToStorage(file, 'transport', userId, 1200, 0.75);
          const currentPhotos = [...(formData.photos || [])];
          while (currentPhotos.length <= activeUploadIndex) {
              currentPhotos.push('');
          }
          currentPhotos[activeUploadIndex] = uploadedUrl;
          updateField('photos', currentPhotos);
      }
      setActiveUploadIndex(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (status: 'draft' | 'published') => {
      if (!formData.title || !formData.pricing?.base_price) {
          alert("Please fill in Title and Price.");
          return;
      }

      setIsSubmitting(true);
      try {
          // Check profile existence (Self-healing)
          const { data: profile } = await supabase.from('profiles').select('id').eq('id', userId).maybeSingle();
          if (!profile) {
              const { data: { user } } = await supabase.auth.getUser();
              if (user) {
                  await supabase.from('profiles').insert({
                      id: userId,
                      email: user.email,
                      full_name: user.user_metadata?.full_name || 'Driver',
                      role: 'Driver',
                      updated_at: new Date().toISOString()
                  });
              }
          }

          const { vehicle_year, ...submissionPayload } = formData;
          const payload = { ...submissionPayload, status };

          /*
          // Disabled because table transport_listings does not exist
          if (existingListing?.id) {
              const { error } = await supabase.from('transport_listings').update(payload).eq('id', existingListing.id);
              if (error) throw error;
          } else {
              const { error } = await supabase.from('transport_listings').insert(payload);
              if (error) throw error;
          }
          */
          alert("Publishing is currently disabled (table missing). Listing saved locally.");

          setTimeout(() => {
              onPublish(formData as TransportListing);
              setIsSubmitting(false);
          }, 500);

      } catch (err: any) {
          console.error(err);
          alert("Error: " + err.message);
          setIsSubmitting(false);
      }
  };

  return (
    <div className="fixed inset-0 z-[5000] bg-zinc-950 text-white font-sans flex flex-col animate-view-open">
      
      {/* HEADER */}
      <header className="px-6 pt-12 pb-4 flex items-center gap-4 bg-zinc-950 border-b border-white/5 shrink-0 z-10">
          <button onClick={onBack} className="text-zinc-400 hover:text-white transition-colors">
              <span className="material-symbols-outlined text-2xl">arrow_back_ios_new</span>
          </button>
          <h1 className="text-lg font-black tracking-widest uppercase text-white">Create Listing</h1>
      </header>

      {/* CONTENT */}
      <main className="flex-1 overflow-y-auto no-scrollbar p-6 space-y-8">
          
          {/* 1. LISTING DETAILS */}
          <section className="space-y-3">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 ml-1">Listing Details</label>
              <div className="space-y-3">
                  <input 
                      value={formData.title}
                      onChange={(e) => updateField('title', e.target.value)}
                      placeholder="Listing Title (e.g. VIP Transfer to Batumi)"
                      className="w-full h-14 bg-zinc-900 border border-white/10 rounded-2xl px-4 text-sm font-bold text-white outline-none focus:border-[#14b8a6]/50 transition-all placeholder:text-zinc-600"
                  />
                  <textarea 
                      value={formData.description}
                      onChange={(e) => updateField('description', e.target.value)}
                      rows={3}
                      placeholder="Describe the trip experience, sights, and comforts..."
                      className="w-full bg-zinc-900 border border-white/10 rounded-[1.5rem] p-5 text-sm font-medium text-white outline-none focus:border-[#14b8a6]/50 transition-all placeholder:text-zinc-600 resize-none leading-relaxed"
                  />
              </div>
          </section>

          {/* 2. VEHICLE INFO */}
          <section className="space-y-3">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 ml-1">Vehicle Info</label>
              <div className="grid grid-cols-2 gap-3">
                  <div className="relative">
                      <select 
                          value={formData.vehicle_type}
                          onChange={(e) => updateField('vehicle_type', e.target.value)}
                          className="w-full h-14 bg-zinc-900 border border-white/10 rounded-2xl px-4 text-sm font-bold text-white appearance-none outline-none focus:border-[#14b8a6]/50 transition-all"
                      >
                          {VEHICLE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                      <span className="material-symbols-outlined absolute right-4 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none">expand_more</span>
                  </div>
                  <input 
                      value={formData.vehicle_year}
                      onChange={(e) => updateField('vehicle_year', e.target.value)}
                      placeholder="Year (2020)"
                      className="w-full h-14 bg-zinc-900 border border-white/10 rounded-2xl px-4 text-sm font-bold text-white outline-none focus:border-[#14b8a6]/50 transition-all placeholder:text-zinc-600"
                  />
              </div>
              <div className="grid grid-cols-2 gap-3">
                  <input 
                      value={formData.vehicle_make}
                      onChange={(e) => updateField('vehicle_make', e.target.value)}
                      placeholder="Make (Toyota)"
                      className="w-full h-14 bg-zinc-900 border border-white/10 rounded-2xl px-4 text-sm font-bold text-white outline-none focus:border-[#14b8a6]/50 transition-all placeholder:text-zinc-600"
                  />
                  <input 
                      value={formData.vehicle_model}
                      onChange={(e) => updateField('vehicle_model', e.target.value)}
                      placeholder="Model (Prius)"
                      className="w-full h-14 bg-zinc-900 border border-white/10 rounded-2xl px-4 text-sm font-bold text-white outline-none focus:border-[#14b8a6]/50 transition-all placeholder:text-zinc-600"
                  />
              </div>
          </section>

          {/* 3. CAPACITY */}
          <section className="space-y-3">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 ml-1">Capacity</label>
              <div className="grid grid-cols-2 gap-3">
                  <div className="bg-zinc-900 border border-white/10 rounded-2xl p-3 flex items-center justify-between">
                      <span className="text-xs font-bold text-zinc-400">Max Passengers</span>
                      <div className="flex items-center gap-3">
                          <button onClick={() => updateField('capacity_pax', Math.max(1, (formData.capacity_pax || 1) - 1))} className="size-8 rounded-lg bg-white/5 flex items-center justify-center text-zinc-400 hover:text-white"><span className="material-symbols-outlined text-sm">remove</span></button>
                          <span className="text-sm font-black w-3 text-center">{formData.capacity_pax}</span>
                          <button onClick={() => updateField('capacity_pax', (formData.capacity_pax || 1) + 1)} className="size-8 rounded-lg bg-white/5 flex items-center justify-center text-zinc-400 hover:text-white"><span className="material-symbols-outlined text-sm">add</span></button>
                      </div>
                  </div>
                  <div className="bg-zinc-900 border border-white/10 rounded-2xl p-3 flex items-center justify-between">
                      <span className="text-xs font-bold text-zinc-400">Max Luggage</span>
                      <div className="flex items-center gap-3">
                          <button onClick={() => updateField('capacity_luggage', Math.max(0, (formData.capacity_luggage || 0) - 1))} className="size-8 rounded-lg bg-white/5 flex items-center justify-center text-zinc-400 hover:text-white"><span className="material-symbols-outlined text-sm">remove</span></button>
                          <span className="text-sm font-black w-3 text-center">{formData.capacity_luggage}</span>
                          <button onClick={() => updateField('capacity_luggage', (formData.capacity_luggage || 0) + 1)} className="size-8 rounded-lg bg-white/5 flex items-center justify-center text-zinc-400 hover:text-white"><span className="material-symbols-outlined text-sm">add</span></button>
                      </div>
                  </div>
              </div>
          </section>

          {/* 4. SERVICE AREAS */}
          <section className="space-y-3">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 ml-1">Service Areas</label>
              <div className="flex flex-wrap gap-2">
                  {SERVICE_AREAS.map(area => (
                      <button
                          key={area}
                          onClick={() => toggleArrayItem('service_areas', area)}
                          className={`h-9 px-4 rounded-xl text-[11px] font-bold transition-all border ${
                              formData.service_areas?.includes(area)
                              ? 'bg-zinc-900 border-[#14b8a6] text-[#14b8a6]' 
                              : 'bg-zinc-900 border-white/5 text-zinc-500 hover:border-white/20'
                          }`}
                      >
                          {area}
                      </button>
                  ))}
              </div>
          </section>

          {/* 5. PRICING */}
          <section className="space-y-3">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 ml-1">Pricing</label>
              <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500 font-bold">₾</span>
                  <input 
                      type="number"
                      value={formData.pricing?.base_price || ''}
                      onChange={(e) => updatePricing(e.target.value)}
                      placeholder="Base Price (0.00)"
                      className="w-full h-14 bg-zinc-900 border border-white/10 rounded-2xl pl-10 pr-4 text-sm font-bold text-white outline-none focus:border-[#14b8a6]/50 transition-all placeholder:text-zinc-600"
                  />
              </div>
          </section>

          {/* 6. AMENITIES */}
          <section className="space-y-3">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 ml-1">Amenities</label>
              <div className="flex flex-wrap gap-2">
                  {AMENITIES_LIST.map(opt => {
                      const isActive = formData.amenities?.includes(opt.id);
                      return (
                          <button
                              key={opt.id}
                              onClick={() => toggleArrayItem('amenities', opt.id)}
                              className={`h-10 px-4 rounded-xl flex items-center gap-2 text-xs font-bold transition-all border ${
                                  isActive 
                                  ? 'bg-zinc-900 border-[#14b8a6] text-[#14b8a6] shadow-[0_0_15px_rgba(20,184,166,0.15)]' 
                                  : 'bg-zinc-900 border-white/5 text-zinc-500 hover:border-white/10'
                              }`}
                          >
                              <span className="material-symbols-outlined text-sm">{opt.icon}</span>
                              {opt.label}
                          </button>
                      );
                  })}
              </div>
          </section>

          {/* 7. VEHICLE PHOTOGRAPHY */}
          <section className="space-y-4">
              <div>
                  <h2 className="text-lg font-bold text-white">Vehicle Photography</h2>
                  <p className="text-sm text-zinc-400 mt-1">High-quality photos increase bookings by 3x. Please upload clear, well-lit images of your vehicle.</p>
                  <p className="text-[10px] text-zinc-500 mt-2 uppercase tracking-wider">Max file size: 5MB per photo. Formats: JPG, PNG.</p>
              </div>

              <input type="file" ref={fileInputRef} accept="image/jpeg, image/png" className="hidden" onChange={handleImageUpload} />

              <div className="grid grid-cols-3 gap-3">
                  {PHOTO_SLOTS.map((slot, index) => {
                      const photoUrl = formData.photos?.[index];
                      const isFilled = !!photoUrl;

                      return (
                          <div 
                              key={slot.id}
                              onClick={() => !isFilled && handleSlotClick(index)}
                              className={`
                                  relative overflow-hidden rounded-[1.5rem] flex flex-col items-center justify-center transition-all cursor-pointer group
                                  ${slot.colSpan} ${slot.aspect}
                                  ${isFilled ? 'bg-zinc-900' : 'bg-zinc-900/50 border-2 border-dashed border-zinc-700 hover:border-[#14b8a6]'}
                              `}
                          >
                              {isFilled ? (
                                  <>
                                      <img src={photoUrl} className="w-full h-full object-cover" alt={slot.title} />
                                      <button 
                                          onClick={(e) => handleRemovePhoto(e, index)}
                                          className="absolute top-3 right-3 size-8 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center text-white hover:bg-red-500/80 transition-colors"
                                      >
                                          <span className="material-symbols-outlined text-sm">delete</span>
                                      </button>
                                  </>
                              ) : (
                                  <>
                                      <span className="material-symbols-outlined absolute top-3 right-3 text-zinc-600 text-sm">add</span>
                                      <span className="material-symbols-outlined text-3xl text-zinc-500 mb-2 group-hover:text-[#14b8a6] transition-colors">{slot.icon}</span>
                                      <div className="text-center px-2">
                                          <p className="text-xs font-bold text-zinc-300">
                                              {slot.title} {slot.required && <span className="text-[#14b8a6]">*</span>}
                                          </p>
                                          <p className="text-[10px] uppercase tracking-wider text-zinc-500 mt-1">{slot.desc}</p>
                                      </div>
                                  </>
                              )}
                          </div>
                      );
                  })}
              </div>
          </section>

      </main>

      {/* FOOTER */}
      <footer className="px-6 py-6 bg-zinc-950 border-t border-white/5 shrink-0 z-10 flex gap-4">
          <button 
              onClick={() => handleSubmit('draft')}
              className="flex-1 h-14 rounded-2xl bg-zinc-900 text-white font-bold text-xs uppercase tracking-widest border border-white/10 hover:bg-white/5 transition-all"
          >
              Save Draft
          </button>
          <button 
              onClick={() => handleSubmit('published')}
              disabled={isSubmitting}
              className="flex-[2] h-14 rounded-2xl bg-[#14b8a6] text-white font-bold text-xs uppercase tracking-widest shadow-lg shadow-[#14b8a6]/20 hover:bg-[#0f766e] transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
              {isSubmitting ? (
                  <div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                  'Publish Listing'
              )}
          </button>
      </footer>

    </div>
  );
};

export default CreateDriverListing;