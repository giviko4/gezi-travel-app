import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ExtendedProfile, Tour } from '../types';
import { supabase } from '../supabase';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import * as L from 'leaflet';
import { GastronomySelection } from '../components/GastronomySelection';
import { reverseGeocode } from '../services/geocodingService';
import { GEORGIA_REGIONS } from '../constants';
import { uploadImageToStorage } from '../services/imageUtils';
import AvailabilitySelector from '../components/AvailabilitySelector';

interface Dish {
  id: string;
  name: string;
  origin: string;
  ingredients: string;
  story: string;
  dietaryTags: string[];
  richness: number;
  image?: string;
}

interface GastroExperienceData {
  title: string;
  sommelierNarrative: string;
  experienceType: 'Culinary Masterclass' | 'Traditional Supra' | 'Gastro Tour' | 'Baking Workshop';
  duration: string;
  languages: string[];
  menu: Dish[];
  gastronomySelection: { category: string; note: string }[];
  pricingType: 'guest' | 'group';
  price: number;
  maxCapacity: number;
  location: { lat: number, lng: number, address: string, city?: string, region?: string };
  drinksIncluded: string;
  drinkPairings: string[];
  dietaryPreferences: string[];
  image: string;
  highlights: string[];
  instantBooking: boolean;
  bookingPolicy: 'instant' | 'request';
  availableDates: string[];
}

interface CreateGastroExperienceWizardProps {
  onBack: () => void;
  onPublish: (data: GastroExperienceData) => Promise<void> | void;
  userProfile: ExtendedProfile;
  existingExperience?: Tour;
}

type WizardStep = 1 | 2 | 3 | 4 | 5;

const pinIcon = new L.DivIcon({
    className: 'bg-transparent',
    html: `<div class="relative flex flex-col items-center">
            <span class="material-symbols-outlined text-primary text-4xl drop-shadow-lg" style="font-variation-settings: 'FILL' 1;">location_on</span>
            <div class="w-2 h-1 bg-black/30 rounded-full blur-[2px]"></div>
           </div>`,
    iconSize: [40, 40],
    iconAnchor: [20, 38]
});

const LocationPicker = ({ position, onLocationSelect }: { position: { lat: number, lng: number } | null, onLocationSelect: (lat: number, lng: number) => void }) => {
    useMapEvents({
        click(e) {
            onLocationSelect(e.latlng.lat, e.latlng.lng);
        },
    });
    return position ? <Marker position={[position.lat, position.lng]} icon={pinIcon} /> : null;
};

const MapInvalidator = () => {
  const map = useMap();
  useEffect(() => { map.invalidateSize(); }, [map]);
  return null;
}

const CreateGastroExperienceWizard: React.FC<CreateGastroExperienceWizardProps> = ({ onBack, onPublish, userProfile, existingExperience }) => {
  
const [step, setStep] = useState<WizardStep>(1);
  const [subStep, setSubStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [formData, setFormData] = useState<GastroExperienceData>({
    title: existingExperience?.title || '',
    sommelierNarrative: existingExperience?.description || '',
    experienceType: (existingExperience?.listingCategory as any) || 'Culinary Masterclass',
    duration: existingExperience?.duration || '3 hours',
    languages: existingExperience?.languages || [],
    menu: (existingExperience?.gastronomy as any) || [], // Use gastronomy column for menu
    gastronomySelection: [],
    pricingType: existingExperience?.pricingType || 'guest',
    price: existingExperience?.price || 0,
    maxCapacity: existingExperience?.maxParticipants || 1,
    location: { 
      lat: existingExperience?.lat || 41.7151, 
      lng: existingExperience?.lng || 44.8271, 
      address: existingExperience?.location || '',
      city: (existingExperience as any)?.city || '',
      region: (existingExperience as any)?.region || ''
    },
    drinksIncluded: '',
    drinkPairings: [],
    dietaryPreferences: [],
    image: existingExperience?.image || '',
    highlights: existingExperience?.highlights || [],
    instantBooking: existingExperience?.booking_policy === 'instant' ? true : (existingExperience?.instant_booking ?? true),
    bookingPolicy: existingExperience?.booking_policy || (existingExperience?.instant_booking === false ? 'request' : 'instant'),
    availableDates: []
  });

  useEffect(() => {
    if (existingExperience?.id) {
      const fetchAvailability = async () => {
        const { data } = await supabase
          .from('availability')
          .select('date')
          .eq('listing_id', existingExperience.id)
          .eq('status', 'available');
        
        if (data) {
          setFormData(prev => ({ ...prev, availableDates: data.map(d => d.date) }));
        }
      };
      fetchAvailability();
    }
  }, [existingExperience?.id]);

  // Try to parse menu from description if it looks like it was saved by this wizard
  useEffect(() => {
    if (existingExperience?.gastronomy && Array.isArray(existingExperience.gastronomy) && formData.menu.length === 0) {
      setFormData(prev => ({ ...prev, menu: existingExperience.gastronomy as any }));
    }
  }, [existingExperience]);

  const [newDish, setNewDish] = useState<Dish>({ id: '', name: '', origin: '', ingredients: '', story: '', dietaryTags: [], richness: 3 });
  const coverInputRef = useRef<HTMLInputElement>(null);

  const handleNext = async () => {
      if (isSubmitting) return;

      if (step === 1) {
        if (subStep < 4) {
          setSubStep(prev => prev + 1);
          return;
        }
      }

      if (step === 2) {
        if (subStep < 2) {
          setSubStep(prev => prev + 1);
          return;
        }
        if (subStep === 2) {
          setStep(3);
          setSubStep(1);
          return;
        }
        // Sub-steps 4, 5, 6 are for dish adding, handled locally in the UI or by specific logic
        if (subStep >= 4 && subStep < 6) {
          setSubStep(prev => prev + 1);
          return;
        }
        if (subStep === 6) {
          addDish();
          setSubStep(1);
          return;
        }
      }

      if (step === 3) {
        if (subStep < 3) {
          setSubStep(prev => prev + 1);
          return;
        }
      }

      if (step === 4) {
        if (subStep < 1) { // Current step 4 has 1 substep
           setSubStep(prev => prev + 1);
           return;
        }
      }

      if (step < 5) {
          setStep((prev) => (prev + 1) as WizardStep);
          setSubStep(1);
      } else {
          setIsSubmitting(true);
          try {
            // Save to Supabase
            const payload: any = {
                guide_id: userProfile.id,
                title: formData.title,
                description: formData.sommelierNarrative,
                gastronomy: formData.menu,
                price: formData.price,
                pricing_type: formData.pricingType,
                duration: formData.duration,
                max_participants: formData.maxCapacity,
                category: 'Culinary Experiences',
                listing_category: formData.experienceType,
                types: [formData.experienceType],
                location: formData.location.address,
                city: formData.location.city,
                region: formData.location.region,
                lat: formData.location.lat,
                lng: formData.location.lng,
                highlights: formData.highlights,
                image: formData.image,
                instant_booking: formData.bookingPolicy === 'instant',
                booking_policy: formData.bookingPolicy,
                status: 'published',
                updated_at: new Date().toISOString()
            };

            let tour_id = existingExperience?.id;
            let error;
            if (tour_id) {
                const { error: updateError } = await supabase
                    .from('tours')
                    .update(payload)
                    .eq('id', tour_id);
                error = updateError;
            } else {
                const { data, error: insertError } = await supabase
                    .from('tours')
                    .insert(payload)
                    .select('id')
                    .single();
                error = insertError;
                if (data) tour_id = data.id;
            }
            
            if (error) {
                console.error(error);
                alert("Failed to publish experience: " + error.message);
                return;
            }

            // Sync availability
            if (tour_id) {
                // First delete existing availability (only if it's 'available' or 'manually_blocked', 
                // we should be careful about 'booked' ones, although the user can change availability)
                // Actually, the user wants: "guest can ONLY pick dates that the provider has marked as Available"
                // So we should upsert as status 'available'
                
                // For simplicity, let's just insert all selected as 'available'
                // and any that were 'available' but no longer selected, we should probably delete or mark as manually_blocked.
                
                // Let's first delete all 'available' and 'manually_blocked' for this tour, then insert the new ones.
                const { error: deleteError } = await supabase
                    .from('availability')
                    .delete()
                    .eq('listing_id', tour_id)
                    .in('status', ['available', 'manually_blocked']);
                
                if (deleteError) console.error("Error clearing old availability:", deleteError);

                if (formData.availableDates.length > 0) {
                    const availabilityPayload = formData.availableDates.map(date => ({
                        listing_id: tour_id,
                        date,
                        status: 'available'
                    }));
                    const { error: availError } = await supabase
                        .from('availability')
                        .insert(availabilityPayload);
                    if (availError) console.error("Error inserting availability:", availError);
                }
            }

            await onPublish(formData);
          } finally {
            setIsSubmitting(false);
          }
      }
  };

  const handleBackStep = () => {
    if (step === 1) {
      if (subStep > 1) {
        setSubStep(prev => prev - 1);
      } else {
        onBack();
      }
    } else if (step === 2) {
      if (subStep === 4) {
        setSubStep(1); // Cancel dish adding
      } else if (subStep > 1) {
        setSubStep(prev => prev - 1);
      } else {
        setStep(1);
        setSubStep(4);
      }
    } else if (step === 3) {
      if (subStep > 1) {
        setSubStep(prev => prev - 1);
      } else {
        setStep(2);
        setSubStep(2);
      }
    } else if (step === 4) {
      setStep(3);
      setSubStep(3);
    } else if (step === 5) {
      setStep(4);
      setSubStep(1);
    }
  };

  const addDish = () => {
    if (!newDish.name) return;
    setFormData(prev => ({ ...prev, menu: [...prev.menu, { ...newDish, id: Date.now().toString() }] }));
    setNewDish({ id: '', name: '', origin: '', ingredients: '', story: '', dietaryTags: [], richness: 3 });
  };

  return (
    <div className="fixed inset-0 z-[200] bg-[#0C0C0E] text-white flex flex-col animate-view-open">
      
       {/* Top Bar for Exit */}
       <div className="absolute top-10 left-6 right-6 z-[210] flex items-center justify-between">
          <button 
             onClick={onBack} 
             className="size-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white hover:bg-white/10 transition-all backdrop-blur-md active:scale-95 cursor-pointer"
             title="Back to Profile"
          >
            <span className="material-symbols-outlined text-sm">arrow_back</span>
          </button>

          <button onClick={onBack} className="size-10 rounded-full bg-white/5 flex items-center justify-center text-white hover:bg-white/10 transition-all backdrop-blur-md">
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
       </div>

      <main className="flex-1 overflow-y-auto no-scrollbar px-6 py-8 pb-32">
        <AnimatePresence mode="wait">
          {/* STEP 1.1: NAME */}
          {step === 1 && subStep === 1 && (
            <motion.div 
               key="step1-1"
               initial={{ opacity: 0, y: 10 }}
               animate={{ opacity: 1, y: 0 }}
               exit={{ opacity: 0, y: -10 }}
               transition={{ type: "spring", stiffness: 300, damping: 30 }}
               className="space-y-12 py-8"
            >
              <div className="space-y-4">
                <h2 className="text-3xl font-black tracking-tight leading-tight">What is the name of your gastro experience?</h2>
                <p className="text-zinc-500 font-medium">Clear and catchy titles work best.</p>
              </div>

              <div className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-zinc-500 ml-1">Experience Title</label>
                  <input 
                    autoFocus
                    className="w-full h-16 bg-zinc-900 border border-white/5 rounded-2xl px-6 text-xl font-bold outline-none focus:border-primary/50 transition-all placeholder:text-zinc-700" 
                    placeholder="e.g. Megrelian Kharcho Masterclass" 
                    value={formData.title} 
                    onChange={e => setFormData({...formData, title: e.target.value})} 
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-zinc-500 ml-1">The Sommelier's Narrative (აღწერა)</label>
                  <textarea 
                    className="w-full h-32 bg-zinc-900 border border-white/5 rounded-2xl p-6 text-lg font-medium text-white outline-none focus:border-primary/50 transition-all placeholder:text-zinc-700 resize-none" 
                    placeholder="Tell the story of this gastro experience..." 
                    value={formData.sommelierNarrative} 
                    onChange={e => setFormData({...formData, sommelierNarrative: e.target.value})} 
                  />
                </div>
              </div>
            </motion.div>
          )}

          {/* STEP 1.2: TYPE */}
          {step === 1 && subStep === 2 && (
            <motion.div 
               key="step1-2"
               initial={{ opacity: 0, y: 10 }}
               animate={{ opacity: 1, y: 0 }}
               exit={{ opacity: 0, y: -10 }}
               transition={{ type: "spring", stiffness: 300, damping: 30 }}
               className="space-y-12 py-8"
            >
              <div className="space-y-4">
                <h2 className="text-3xl font-black tracking-tight leading-tight">What kind of culinary journey is this?</h2>
                <p className="text-zinc-500 font-medium">Select the best category for your hosting style.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {['Culinary Masterclass', 'Traditional Supra', 'Gastro Tour', 'Baking Workshop'].map(type => (
                  <button
                    key={type}
                    onClick={() => setFormData({...formData, experienceType: type as any})}
                    className={`h-24 rounded-2xl border flex flex-col items-center justify-center gap-2 transition-all ${
                      formData.experienceType === type 
                        ? 'bg-primary/10 border-primary text-primary' 
                        : 'bg-zinc-900 border-white/5 text-zinc-500'
                    }`}
                  >
                    <span className="material-symbols-outlined text-3xl">
                      {type === 'Culinary Masterclass' ? 'chef_hat' : 
                       type === 'Traditional Supra' ? 'restaurant' : 
                       type === 'Gastro Tour' ? 'map' : 'bakery_dining'}
                    </span>
                    <span className="text-[9px] font-black uppercase tracking-widest text-center px-4 leading-tight">{type}</span>
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {/* STEP 1.3: DURATION */}
          {step === 1 && subStep === 3 && (
            <motion.div 
               key="step1-3"
               initial={{ opacity: 0, y: 10 }}
               animate={{ opacity: 1, y: 0 }}
               exit={{ opacity: 0, y: -10 }}
               transition={{ type: "spring", stiffness: 300, damping: 30 }}
               className="space-y-12 py-8"
            >
              <div className="space-y-4">
                <h2 className="text-3xl font-black tracking-tight leading-tight">How long will the experience last?</h2>
                <p className="text-zinc-500 font-medium">Choose the estimated duration.</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {['2 hours', '3 hours', '4 hours', 'Full Day'].map(d => (
                  <button
                    key={d}
                    onClick={() => setFormData({...formData, duration: d})}
                    className={`h-20 rounded-2xl border flex items-center justify-center gap-3 transition-all ${
                      formData.duration === d 
                        ? 'bg-primary/10 border-primary text-primary shadow-[0_0_20px_rgba(255,107,0,0.1)]' 
                        : 'bg-zinc-900 border-white/5 text-zinc-500'
                    }`}
                  >
                    <span className="material-symbols-outlined text-2xl opacity-50">schedule</span>
                    <span className="text-sm font-black uppercase tracking-widest">{d}</span>
                  </button>
                ))}
                
                <div className="col-span-2 space-y-2 mt-4">
                  <label className="text-[10px] font-black uppercase text-zinc-500 ml-1">Or custom duration</label>
                  <input 
                    className="w-full h-14 bg-zinc-900 border border-white/5 rounded-2xl px-6 text-white font-bold outline-none focus:border-primary/50 transition-all placeholder:text-zinc-700" 
                    placeholder="e.g. 5 hours" 
                    value={!['2 hours', '3 hours', '4 hours', 'Full Day'].includes(formData.duration) ? formData.duration : ''} 
                    onChange={e => setFormData({...formData, duration: e.target.value})} 
                  />
                </div>
              </div>
            </motion.div>
          )}

          {/* STEP 1.4: LOCATION */}
          {step === 1 && subStep === 4 && (
            <motion.div 
               key="step1-4"
               initial={{ opacity: 0, y: 10 }}
               animate={{ opacity: 1, y: 0 }}
               exit={{ opacity: 0, y: -10 }}
               transition={{ type: "spring", stiffness: 300, damping: 30 }}
               className="space-y-8 py-4"
            >
              <div className="space-y-2">
                <h2 className="text-3xl font-black tracking-tight leading-tight">Where are we meeting?</h2>
                <p className="text-zinc-500 font-medium text-sm">Select the region and city for this gastro journey.</p>
              </div>

              <div className="space-y-6">
                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase text-zinc-500 ml-1">Region (რეგიონი)</label>
                  <div className="flex overflow-x-auto no-scrollbar gap-2 pb-2 -mx-6 px-6">
                    {Object.keys(GEORGIA_REGIONS).map(region => (
                      <button
                        key={region}
                        onClick={() => {
                          const defaultCity = GEORGIA_REGIONS[region]?.[0] || '';
                          setFormData(prev => ({ 
                            ...prev, 
                            location: {
                              ...prev.location,
                              region: region,
                              city: defaultCity,
                              address: defaultCity ? `${defaultCity}, ${region}` : region
                            }
                          }));
                        }}
                        className={`flex-shrink-0 px-4 py-2.5 rounded-full border text-[10px] font-black uppercase tracking-widest transition-all ${
                          formData.location.region === region 
                            ? 'bg-white border-white text-black' 
                            : 'bg-zinc-900 border-white/10 text-zinc-400 hover:border-white/20'
                        }`}
                      >
                        {region}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase text-zinc-500 ml-1">City (ქალაქი)</label>
                  {formData.location.region ? (
                    <div className="flex flex-col max-h-64 overflow-y-auto no-scrollbar pr-2">
                      {GEORGIA_REGIONS[formData.location.region]?.map(city => {
                        const isSelected = formData.location.city === city;
                        return (
                          <button
                            key={city}
                            onClick={() => {
                              setFormData(prev => ({ 
                                ...prev, 
                                location: {
                                  ...prev.location,
                                  city: city,
                                  address: `${city}, ${prev.location.region}`
                                }
                              }));
                            }}
                            className={`w-full py-4 flex items-center gap-3 border-b border-white/5 transition-all text-left group ${
                              isSelected ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
                            }`}
                          >
                            <span className={`material-symbols-outlined text-lg transition-colors ${isSelected ? 'text-primary' : 'text-zinc-700'}`}>
                              location_on
                            </span>
                            <span className="text-[15px] font-bold tracking-tight">
                              {city}
                            </span>
                            {isSelected && (
                              <motion.div 
                                layoutId="activeCityDot"
                                className="size-1.5 rounded-full bg-primary ml-auto"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="h-20 flex items-center justify-center border border-white/5 border-dashed rounded-2xl text-zinc-600 font-bold text-xs">
                      Please select a region first
                    </div>
                  )}
                </div>

                <div className="h-64 rounded-2xl overflow-hidden border border-white/5 relative">
                  <MapContainer 
                    center={[formData.location.lat, formData.location.lng]} 
                    zoom={13} 
                    style={{ height: '100%', width: '100%' }}
                    zoomControl={false}
                  >
                    <TileLayer url="https://mt0.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}" />
                    <MapInvalidator />
                    <LocationPicker 
                      position={{ lat: formData.location.lat, lng: formData.location.lng }} 
                      onLocationSelect={async (lat, lng) => {
                        setFormData(prev => ({ 
                          ...prev, 
                          location: { ...prev.location, lat, lng } 
                        }));
                        const { city, region } = await reverseGeocode(lat, lng);
                        if (city || region) {
                          setFormData(prev => ({
                            ...prev,
                            location: {
                              ...prev.location,
                              city: city || prev.location.city,
                              region: region || prev.location.region,
                              address: city && region ? `${city}, ${region}` : (city || region || prev.location.address)
                            }
                          }));
                        }
                      }} 
                    />
                  </MapContainer>
                  <div className="absolute bottom-4 left-4 right-4 bg-black/60 backdrop-blur-md p-3 rounded-xl border border-white/10 z-[1000]">
                    <p className="text-[10px] font-bold text-white/70 uppercase tracking-wider">
                      {formData.location.address || 'Tap map to set precise location'}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* STEP 2.1: GASTRO SELECTION & DRINKS */}
          {step === 2 && subStep === 1 && (
            <motion.div 
              key="step2-1"
              initial={{ opacity: 0, y: 10 }}
               animate={{ opacity: 1, y: 0 }}
               exit={{ opacity: 0, y: -10 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="space-y-12 py-8"
            >
              <div className="space-y-4">
                <h2 className="text-3xl font-black tracking-tight leading-tight">What will be served on the table?</h2>
                <p className="text-zinc-500 font-medium">Select the foundational items of your gastro experience.</p>
              </div>

              <div className="space-y-12">
                <GastronomySelection 
                  selection={formData.gastronomySelection} 
                  onChange={(selection) => setFormData(prev => ({ ...prev, gastronomySelection: selection }))}
                  customDishes={formData.menu}
                  onAddCustomDish={() => setSubStep(4)}
                  onRemoveCustomDish={(id) => setFormData(prev => ({ ...prev, menu: prev.menu.filter(d => d.id !== id) }))}
                />

                <div className="space-y-4">
                  <label className="text-[10px] font-black uppercase text-zinc-600 ml-1 tracking-[0.1em]">Drink Pairings</label>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { id: 'Wine', icon: 'wine_bar' },
                      { id: 'Chacha', icon: 'liquor' },
                      { id: 'Homemade Lemonade', icon: 'local_bar' },
                      { id: 'Traditional Tea', icon: 'tea_snack' },
                      { id: 'Artisan Coffee', icon: 'coffee' }
                    ].map(drink => (
                      <button
                        key={drink.id}
                        onClick={() => {
                          const pairings = formData.drinkPairings.includes(drink.id)
                            ? formData.drinkPairings.filter(d => d !== drink.id)
                            : [...formData.drinkPairings, drink.id];
                          setFormData({...formData, drinkPairings: pairings});
                        }}
                        className={`h-24 rounded-[2rem] border transition-all flex flex-col items-center justify-center gap-2 ${
                          formData.drinkPairings.includes(drink.id)
                            ? 'bg-white border-white text-black shadow-lg shadow-white/5' 
                            : 'bg-white/5 border-white/10 text-zinc-500 hover:border-white/20'
                        }`}
                      >
                        <span className={`material-symbols-outlined text-lg ${formData.drinkPairings.includes(drink.id) ? 'text-black' : 'text-zinc-600'}`}>{drink.icon}</span>
                        <span className="text-[9px] font-black uppercase tracking-widest text-center px-2">{drink.id}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* STEP 2.2: DIETARY OPTIONS */}
          {step === 2 && subStep === 2 && (
            <motion.div 
              key="step2-2"
              initial={{ opacity: 0, y: 10 }}
               animate={{ opacity: 1, y: 0 }}
               exit={{ opacity: 0, y: -10 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="space-y-12 py-8"
            >
              <div className="space-y-4">
                <h2 className="text-2xl font-bold tracking-tight mb-2">Can you accommodate dietary restrictions?</h2>
                <p className="text-sm text-zinc-500 font-normal">Select all that apply to your experience.</p>
              </div>

              <div className="flex flex-col">
                {[
                  { id: 'vegetarian', label: 'Vegetarian Friendly' },
                  { id: 'vegan', label: 'Vegan Options' },
                  { id: 'gluten-free', label: 'Gluten-Free Available' },
                  { id: 'halal', label: 'Halal Certified / Options' },
                  { id: 'none', label: 'No specific options' }
                ].map((opt, idx, arr) => {
                  const isSelected = formData.dietaryPreferences.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      onClick={() => {
                        let prefs = [...formData.dietaryPreferences];
                        if (opt.id === 'none') {
                          prefs = isSelected ? [] : ['none'];
                        } else {
                          prefs = prefs.filter(p => p !== 'none');
                          if (isSelected) {
                            prefs = prefs.filter(p => p !== opt.id);
                          } else {
                            prefs.push(opt.id);
                          }
                        }
                        setFormData({...formData, dietaryPreferences: prefs});
                      }}
                      className={`w-full py-8 flex items-center justify-between gap-6 transition-all text-left group ${
                        idx !== arr.length - 1 ? 'border-b border-white/5' : ''
                      }`}
                    >
                      <div className="flex-1">
                        <h3 className="font-medium text-base text-white">
                          {opt.label}
                        </h3>
                      </div>
                      <div className="flex-shrink-0 w-8 flex justify-center">
                        {isSelected && (
                          <motion.div 
                            initial={{ scale: 0.5, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="size-6 rounded-full bg-white flex items-center justify-center shadow-lg shadow-white/20"
                          >
                            <span className="material-symbols-outlined text-black text-sm font-bold">check</span>
                          </motion.div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* STEP 2.4: DISH BUILDER - NAME */}
          {step === 2 && subStep === 4 && (
            <motion.div 
               key="step2-4"
               initial={{ opacity: 0, y: 10 }}
               animate={{ opacity: 1, y: 0 }}
               exit={{ opacity: 0, y: -10 }}
               transition={{ type: "spring", stiffness: 300, damping: 30 }}
               className="space-y-12 py-8"
            >
              <div className="space-y-4">
                <h2 className="text-3xl font-black tracking-tight leading-tight">What is the dish name?</h2>
                <p className="text-zinc-500 font-medium">Keep it descriptive and appetizing.</p>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-zinc-500 ml-1">Dish Name</label>
                <input 
                  autoFocus
                  className="w-full h-16 bg-zinc-900 border border-white/5 rounded-2xl px-6 text-xl font-bold outline-none focus:border-primary/50 transition-all placeholder:text-zinc-700" 
                  placeholder="e.g. Shkmeruli with Crispy Garlic" 
                  value={newDish.name} 
                  onChange={e => setNewDish({...newDish, name: e.target.value})} 
                />
              </div>
            </motion.div>
          )}

          {/* STEP 2.5: DISH BUILDER - STORY */}
          {step === 2 && subStep === 5 && (
            <motion.div 
               key="step2-5"
               initial={{ opacity: 0, y: 10 }}
               animate={{ opacity: 1, y: 0 }}
               exit={{ opacity: 0, y: -10 }}
               transition={{ type: "spring", stiffness: 300, damping: 30 }}
               className="space-y-12 py-8"
            >
              <div className="space-y-4">
                <h2 className="text-3xl font-black tracking-tight leading-tight">Tell the story of this dish.</h2>
                <p className="text-zinc-500 font-medium">What makes it special? Any secret ingredients?</p>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-zinc-500 ml-1">Ingredients & Origin</label>
                <textarea 
                  autoFocus
                  className="w-full h-48 bg-zinc-900 border border-white/5 rounded-2xl p-6 text-lg font-medium text-white outline-none focus:border-primary/50 transition-all placeholder:text-zinc-700 resize-none" 
                  placeholder="Share the heritage and ingredients..." 
                  value={newDish.story} 
                  onChange={e => setNewDish({...newDish, story: e.target.value, ingredients: e.target.value})} 
                />
              </div>
            </motion.div>
          )}

          {/* STEP 2.6: DISH BUILDER - PHOTO */}
          {step === 2 && subStep === 6 && (
            <motion.div 
               key="step2-6"
               initial={{ opacity: 0, y: 10 }}
               animate={{ opacity: 1, y: 0 }}
               exit={{ opacity: 0, y: -10 }}
               transition={{ type: "spring", stiffness: 300, damping: 30 }}
               className="space-y-12 py-8"
            >
              <div className="space-y-4">
                <h2 className="text-3xl font-black tracking-tight leading-tight">Upload a photo of this dish</h2>
                <p className="text-zinc-500 font-medium">A visual preview of what guests should expect.</p>
              </div>

              <div 
                onClick={() => coverInputRef.current?.click()}
                className="aspect-square w-full rounded-[2.5rem] bg-zinc-900 border-2 border-dashed border-white/10 flex flex-col items-center justify-center cursor-pointer hover:border-primary/50 transition-all relative overflow-hidden group"
              >
                {newDish.image ? (
                  <>
                    <img src={newDish.image} className="w-full h-full object-cover" alt="Dish Preview" />
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <span className="material-symbols-outlined text-white text-4xl">edit</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="size-20 rounded-3xl bg-black/40 flex items-center justify-center mb-4 text-zinc-600 group-hover:text-primary transition-colors">
                      <span className="material-symbols-outlined text-4xl">add_a_photo</span>
                    </div>
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Capture the Flavor</p>
                  </>
                )}
              </div>
              <input type="file" className="hidden" accept="image/*" onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                      try {
                        const uploadedUrl = await uploadImageToStorage(file, 'gastro-dishes', userProfile?.id, 1000, 0.75);
                        setNewDish(prev => ({ ...prev, image: uploadedUrl }));
                      } catch (err) {
                        console.error("Upload failed:", err);
                      }
                  }
              }} />
            </motion.div>
          )}

          {/* STEP 3.1: PRICING */}
          {step === 3 && subStep === 1 && (
            <motion.div 
               key="step3-1"
               initial={{ opacity: 0, y: 10 }}
               animate={{ opacity: 1, y: 0 }}
               exit={{ opacity: 0, y: -10 }}
               transition={{ type: "spring", stiffness: 300, damping: 30 }}
               className="space-y-12 py-12 flex flex-col items-center"
            >
              <div className="space-y-4 text-center">
                <h2 className="text-2xl font-bold tracking-tight">What is your price?</h2>
                <p className="text-sm text-zinc-500 font-normal">Set a fair value for your culinary journey.</p>
              </div>

              <div className="flex flex-col items-center space-y-16">
                {/* Segmented Control */}
                <div className="flex bg-zinc-900/80 p-1.5 rounded-full border border-white/5 w-72">
                    <button 
                      onClick={() => setFormData({...formData, pricingType: 'guest'})} 
                      className={`flex-1 py-2.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${
                        formData.pricingType === 'guest' 
                          ? 'bg-white text-black shadow-lg shadow-white/10' 
                          : 'text-zinc-500 hover:text-white'
                      }`}
                    >
                      Per Guest
                    </button>
                    <button 
                      onClick={() => setFormData({...formData, pricingType: 'group'})} 
                      className={`flex-1 py-2.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${
                        formData.pricingType === 'group' 
                          ? 'bg-white text-black shadow-lg shadow-white/10' 
                          : 'text-zinc-500 hover:text-white'
                      }`}
                    >
                      Per Group
                    </button>
                </div>
                
                {/* Central Price Display Area */}
                <div className="flex flex-col items-center gap-6 w-full max-w-[200px]">
                  <div className="flex items-center justify-center gap-3 bg-black border border-white/10 rounded-2xl p-4 w-full transition-all duration-300 focus-within:border-white/50 focus-within:ring-1 focus-within:ring-white/20 group">
                    <span className="text-2xl font-bold text-zinc-500 select-none">₾</span>
                    <input 
                      type="number" 
                      autoFocus
                      className="w-20 bg-transparent border-none text-left text-3xl font-bold text-white outline-none ring-0 focus:ring-0 focus:outline-none placeholder:text-zinc-800 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none cursor-pointer" 
                      placeholder="0" 
                      value={formData.price || ''} 
                      onChange={e => setFormData({...formData, price: parseFloat(e.target.value) || 0})} 
                    />
                  </div>

                  {/* Contextual Label */}
                  <motion.p 
                    key={formData.pricingType}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-sm text-zinc-500 font-normal"
                  >
                    {formData.pricingType === 'guest' ? 'Price per participant' : 'Flat rate for the whole group'}
                  </motion.p>
                </div>
              </div>
            </motion.div>
          )}

          {/* STEP 3.2: CAPACITY */}
          {step === 3 && subStep === 2 && (
            <motion.div 
               key="step3-2"
               initial={{ opacity: 0, y: 10 }}
               animate={{ opacity: 1, y: 0 }}
               exit={{ opacity: 0, y: -10 }}
               transition={{ type: "spring", stiffness: 300, damping: 30 }}
               className="space-y-16 py-12 flex flex-col items-center"
            >
              <div className="space-y-4 text-center">
                <h2 className="text-2xl font-bold tracking-tight">How many guests can join your table?</h2>
                <p className="text-sm text-zinc-500 font-normal">Define your comfort zone for hosting.</p>
              </div>

              <div className="flex items-center gap-10 py-8">
                <button 
                  onClick={() => setFormData(prev => ({ ...prev, maxCapacity: Math.max(1, prev.maxCapacity - 1) }))}
                  disabled={formData.maxCapacity <= 1}
                  className={`size-16 rounded-full border border-white/20 flex items-center justify-center text-white active:scale-95 active:border-white transition-all hover:border-white/40 hover:bg-white/5 ${formData.maxCapacity <= 1 ? 'opacity-20 cursor-not-allowed pointer-events-none' : ''}`}
                >
                  <span className="material-symbols-outlined text-2xl font-light">remove</span>
                </button>
                
                <div className="flex flex-col items-center min-w-[100px]">
                   <div className="text-8xl font-bold leading-none text-white tracking-tighter select-none">{formData.maxCapacity}</div>
                   <div className="text-sm text-zinc-500 mt-6">Capacity Limit</div>
                </div>

                <button 
                  onClick={() => setFormData(prev => ({ ...prev, maxCapacity: prev.maxCapacity + 1 }))}
                  className="size-16 rounded-full border border-white/20 flex items-center justify-center text-white active:scale-95 active:border-white transition-all hover:border-white/40 hover:bg-white/5"
                >
                  <span className="material-symbols-outlined text-2xl font-light">add</span>
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 3.3: BOOKING POLICY */}
          {step === 3 && subStep === 3 && (
            <motion.div 
               key="step3-3"
               initial={{ opacity: 0, y: 10 }}
               animate={{ opacity: 1, y: 0 }}
               exit={{ opacity: 0, y: -10 }}
               transition={{ type: "spring", stiffness: 300, damping: 30 }}
               className="space-y-12 py-8"
            >
              <div className="space-y-4">
                <h2 className="text-2xl font-bold tracking-tight mb-2">How should guests book?</h2>
                <p className="text-sm text-zinc-500 font-normal">Choose between efficiency and curated control.</p>
              </div>

              <div className="flex flex-col">
                {[
                  { 
                    id: 'instant', 
                    title: 'Instant Booking', 
                    desc: 'Guests book immediately without waiting for confirmation.' 
                  },
                  { 
                    id: 'manual', 
                    title: 'Manual Approval', 
                    desc: 'You review each request and decide who joins your table.' 
                  }
                ].map((policy, idx, arr) => {
                    const isSelected = formData.bookingPolicy === (policy.id === 'manual' ? 'request' : 'instant');
                    return (
                      <button
                        key={policy.id}
                        onClick={() => setFormData({...formData, bookingPolicy: policy.id === 'manual' ? 'request' : 'instant', instantBooking: policy.id === 'instant'})}
                      className={`w-full py-8 flex items-center justify-between gap-6 transition-all text-left group ${
                        idx !== arr.length - 1 ? 'border-b border-white/5' : ''
                      }`}
                    >
                      <div className="flex-1">
                        <h3 className="font-medium text-base text-white mb-1">
                          {policy.title}
                        </h3>
                        <p className="text-sm font-normal leading-relaxed text-zinc-500 transition-colors group-hover:text-zinc-400">
                          {policy.desc}
                        </p>
                      </div>
                      <div className="flex-shrink-0 w-8 flex justify-center">
                        {isSelected && (
                          <motion.div 
                            initial={{ scale: 0.5, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="size-6 rounded-full bg-white flex items-center justify-center shadow-lg shadow-white/20"
                          >
                            <span className="material-symbols-outlined text-black text-sm font-bold">check</span>
                          </motion.div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}

          {step === 4 && (
            <motion.div 
              key="step4"
              initial={{ opacity: 0, y: 10 }}
               animate={{ opacity: 1, y: 0 }}
               exit={{ opacity: 0, y: -10 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="space-y-12 pt-10"
            >
              <section className="space-y-8">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight mb-2">Visual Identity</h2>
                  <p className="text-sm text-zinc-500">Upload a cover image that captures the essence of your experience.</p>
                </div>

                <div 
                  onClick={() => coverInputRef.current?.click()}
                  className="aspect-video w-full rounded-2xl bg-white/5 border border-white/10 flex flex-col items-center justify-center cursor-pointer hover:border-white/20 transition-all relative overflow-hidden group"
                >
                  {formData.image ? (
                    <>
                      <img src={formData.image} className="w-full h-full object-cover" alt="Preview" />
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <span className="material-symbols-outlined text-white text-3xl font-light">edit</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex flex-col items-center gap-4 text-zinc-500 group-hover:text-zinc-400 transition-colors">
                        <span className="material-symbols-outlined text-4xl font-extralight">photo_camera</span>
                        <p className="text-[10px] font-black uppercase tracking-[0.25em]">Upload Cover Photo</p>
                      </div>
                    </>
                  )}
                </div>
                <input type="file" ref={coverInputRef} className="hidden" accept="image/*" onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                        try {
                          const uploadedUrl = await uploadImageToStorage(file, 'gastro', userProfile?.id, 1200, 0.78);
                          setFormData(prev => ({ ...prev, image: uploadedUrl }));
                        } catch (err) {
                          console.error("Upload failed:", err);
                        }
                    }
                }} />

                <div className="flex items-start gap-3 px-1">
                  <span className="material-symbols-outlined text-[14px] text-zinc-600 mt-0.5">info</span>
                  <p className="text-[10px] leading-relaxed tracking-[0.05em] text-zinc-500">
                    <span className="font-black uppercase mr-1.5">Tip:</span>
                    <span className="font-light">Experiences with high-quality photos get 3x more bookings. Use natural lighting.</span>
                  </p>
                </div>
              </section>
            </motion.div>
          )}

          {/* STEP 5: AVAILABILITY */}
          {step === 5 && (
            <motion.div 
               key="step5"
               initial={{ opacity: 0, scale: 0.95 }}
               animate={{ opacity: 1, scale: 1 }}
               exit={{ opacity: 0, scale: 0.95 }}
               transition={{ type: "spring", stiffness: 300, damping: 30 }}
               className="py-12"
            >
              <AvailabilitySelector 
                availableDates={formData.availableDates}
                onToggleDate={(dateStr) => {
                  setFormData(prev => ({
                    ...prev,
                    availableDates: prev.availableDates.includes(dateStr)
                      ? prev.availableDates.filter(d => d !== dateStr)
                      : [...prev.availableDates, dateStr]
                  }));
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="p-8 bg-[#0C0C0E] border-t border-white/5 sticky bottom-0 space-y-8">
        <div className="w-full h-0.5 bg-zinc-900 rounded-full overflow-hidden">
          <motion.div 
            className="h-full bg-white"
            initial={{ width: 0 }}
            animate={{ 
              width: `${(() => {
                const getSubStepCount = (s: number) => {
                  if (s === 1) return 4;
                  if (s === 2) return 6;
                  if (s === 3) return 3;
                  if (s === 4) return 1;
                  return 1;
                };
                let completed = 0;
                for (let i = 1; i < step; i++) {
                  completed += getSubStepCount(i);
                }
                completed += (step === 5 ? subStep : subStep);
                const total = getSubStepCount(1) + getSubStepCount(2) + getSubStepCount(3) + getSubStepCount(4) + 1; // +1 for Step 5
                return (completed / total) * 100;
              })()}%` 
            }}
            transition={{ duration: 0.5, ease: "circOut" }}
          />
        </div>
        
        <div className="flex items-center justify-between">
          <button 
            onClick={handleBackStep}
            className="text-zinc-600 hover:text-white text-[10px] font-black uppercase tracking-[0.2em] transition-colors"
          >
            Previous
          </button>

          <button 
            onClick={handleNext}
            disabled={isSubmitting}
            className="h-12 px-10 bg-white text-black rounded-xl font-bold tracking-tight text-sm flex items-center justify-center active:scale-95 transition-all shadow-lg shadow-white/10 disabled:opacity-50 hover:bg-zinc-100"
          >
            {isSubmitting ? (
              <div className="size-5 border-2 border-black/20 border-t-black rounded-full animate-spin" />
            ) : (
              step === 5 ? 'Publish Experience' : 'Next'
            )}
          </button>
        </div>
      </footer>

    </div>
  );
};

export default CreateGastroExperienceWizard;
