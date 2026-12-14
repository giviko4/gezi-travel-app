import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { RouteBuilder } from '../components/RouteBuilder';
import { Tour, TourStatus, TourCategory, ExtendedProfile, UserRole } from '../types';
import { supabase } from '../supabase';
import stealth from '../lib/stealthEngine';
import { uploadImageToStorage } from '../services/imageUtils';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import * as L from 'leaflet';

import { reverseGeocode } from '../services/geocodingService';
import { GEORGIA_REGIONS, GEORGIA_CITY_COORDS } from '../constants';
import AvailabilitySelector from '../components/AvailabilitySelector';

interface CreateTourWizardProps {
    onBack: () => void;
    onPublish: (tour: Partial<Tour>) => Promise<void> | void;
    userProfile: ExtendedProfile;
    existingTour?: Tour;
    pushView: (view: string, data?: any) => void;
    currentView: string;
}

type WizardStep = 1 | 2 | 3 | 4 | 5;

const STEPS = [
    { num: 1, title: 'Basics', label: 'Title & Category' },
    { num: 2, title: 'Details', label: 'Description' },
    { num: 3, title: 'Pricing', label: 'Cost & Capacity' },
    { num: 4, title: 'Media', label: 'Photos & Review' },
    { num: 5, title: 'Availability', label: 'Calendar' },
];

// Updated to match Unified Category List
const CATEGORY_OPTIONS = [
    { id: 'Wine Tastings', label: 'Wine Tastings', icon: 'wine_bar', subtext: 'Heritage & Tasting' },
    { id: 'Cellar Tours', label: 'Cellar Tours', icon: 'door_front', subtext: 'Barrels & History' },
    { id: 'Vineyard Walks', label: 'Vineyard Walks', icon: 'park', subtext: 'Nature & Terroir' },
    { id: 'Culinary Experiences', label: 'Culinary Experiences', icon: 'restaurant', subtext: 'Food & Flavors' },
    { id: 'Private Feasts', label: 'Private Feasts', icon: 'groups', subtext: 'Supra Traditions' },
    { id: 'Historical Tours', label: 'Historical Tours', icon: 'account_balance', subtext: 'Culture & Sites' },
    { id: 'Masterclasses', label: 'Masterclasses', icon: 'school', subtext: 'Artisan Crafts' },
    { id: 'Logistics', label: 'Logistics', icon: 'commute', subtext: 'City-to-City' },
];

const LANGUAGE_OPTIONS = ['English', 'Georgian', 'Russian', 'German', 'French', 'Spanish'];
const DURATION_PRESETS = [
    { label: 'Half Day', subtext: '4-6 hours' },
    { label: 'Full Day', subtext: '8-12 hours' },
    { label: 'Multi-day', subtext: '2+ days' },
];


// Custom Pin Icon
const pinIcon = new L.DivIcon({
    className: 'bg-transparent',
    html: `<div class="relative flex flex-col items-center">
            <span class="material-symbols-outlined text-[#EA4335] text-[44px] drop-shadow-md z-[2]" style="font-variation-settings: 'FILL' 1;">location_on</span>
            <div class="w-3 h-1.5 bg-black/40 rounded-[100%] absolute bottom-[4px] blur-[1.5px] z-[1]"></div>
           </div>`,
    iconSize: [44, 44],
    iconAnchor: [22, 40]
});

// Component to handle clicks
const LocationPicker = ({ position, onLocationSelect }: { position: { lat: number, lng: number } | null, onLocationSelect: (lat: number, lng: number) => void }) => {
    useMapEvents({
        click(e) {
            onLocationSelect(e.latlng.lat, e.latlng.lng);
        },
    });

    return position ? <Marker position={[position.lat, position.lng]} icon={pinIcon} /> : null;
};

// Component to fix map sizing
const MapInvalidator = ({ position }: { position?: [number, number] | null }) => {
    const map = useMap();
    useEffect(() => {
        const timer = setTimeout(() => {
            map.invalidateSize();
            if (position) {
                map.setView(position, map.getZoom());
            }
        }, 100);
        return () => clearTimeout(timer);
    }, [map, position]);
    return null;
};

const CreateTourWizard: React.FC<CreateTourWizardProps> = ({ onBack, onPublish, userProfile, existingTour, pushView, currentView }) => {
    const [step, setStep] = useState<WizardStep>(1);
    const [subStep, setSubStep] = useState(1);
    const [direction, setDirection] = useState(1);
    const [isExiting, setIsExiting] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isAutoSaving, setIsAutoSaving] = useState(false);
    const savingRef = useRef(false);
    const lastSaveTimeRef = useRef<number>(0);
    const [isMapExpanded, setIsMapExpanded] = useState(false);
    const [showAllFeatures, setShowAllFeatures] = useState(false);
    const [showAllLanguages, setShowAllLanguages] = useState(false);
    const [showCustomDuration, setShowCustomDuration] = useState(false);
    const [isAddingStop, setIsAddingStop] = useState(false);
    const [publishError, setPublishError] = useState<string | null>(null);

    useEffect(() => {
        if (currentView === 'create_tour') {
            const savedItinerary = localStorage.getItem('itinerary');
            if (savedItinerary) {
                setFormData(prev => ({ ...prev, itinerary: JSON.parse(savedItinerary) }));
                localStorage.removeItem('itinerary');
            }
        }
    }, [currentView]);

    // Highlights state
    const [newHighlight, setNewHighlight] = useState('');

    // Refs for uploads
    const coverInputRef = useRef<HTMLInputElement>(null);
    const galleryInputRef = useRef<HTMLInputElement>(null);

    const [tourId, setTourId] = useState<string | null>(existingTour?.id || null);

    // Smart Default Logic based on Role
    const getDefaultCategory = React.useMemo(() => {
        const role = userProfile.role;
        if (role === UserRole.SOMMELIER) return 'Wine Tastings';
        if (role === UserRole.GASTRO_GUIDE) return 'Culinary Experiences';
        if (role === UserRole.LOCAL_EXPERT) return 'Historical Tours';
        if (role === UserRole.DRIVER) return 'Logistics';
        return 'Historical Tours';
    }, [userProfile.role]);

    // Form Data State
    const [formData, setFormData] = useState<Partial<Tour>>({
        title: existingTour?.title || '',
        description: existingTour?.description || '',
        location: existingTour?.location || '',
        city: existingTour?.city || '',
        region: existingTour?.region || '',
        lat: existingTour?.lat,
        lng: existingTour?.lng,
        price: existingTour?.price || 0,
        pricingType: existingTour?.pricingType || 'guest',
        currency: existingTour?.currency || 'USD',
        duration: existingTour?.duration || '',
        maxParticipants: existingTour?.maxParticipants || 10,
        minCapacity: existingTour?.minCapacity || 1,
        isPrivate: existingTour?.isPrivate || false,
        cancellationPolicy: existingTour?.cancellation_policy || existingTour?.cancellationPolicy || 'flexible',
        refund_window: existingTour?.refund_window || 24,
        booking_policy: existingTour?.booking_policy || 'instant',
        checkIn: existingTour?.checkIn || '14:00',
        checkOut: existingTour?.checkOut || '12:00',
        luggageQuantity: existingTour?.luggageQuantity || 0,
        luggageType: existingTour?.luggageType || 'standard',
        category: existingTour?.category || getDefaultCategory,
        types: existingTour?.types || [getDefaultCategory],
        languages: existingTour?.languages || [],
        image: existingTour?.image || '',
        gallery: existingTour?.gallery || [],
        highlights: existingTour?.highlights || [],
        itinerary: (existingTour?.itinerary as any) || { start: { region: '', city: '' }, stops: [], end: { region: '', city: '' } },
        vehicleType: existingTour?.vehicleType,
        vehicleModel: existingTour?.vehicleModel || '',
        vehicleDescription: existingTour?.vehicleDescription || '',
        comfortFeatures: existingTour?.comfortFeatures || [],
        atmosphere_description: (existingTour as any)?.atmosphere_description || '',
        routeStops: existingTour?.routeStops || [],
        status: existingTour?.status || 'draft',
        availableDates: [] as string[]
    });

    useEffect(() => {
        if (tourId) {
            const fetchAvailability = async () => {
                const { data } = await supabase
                    .from('availability')
                    .select('date')
                    .eq('listing_id', tourId)
                    .eq('status', 'available');
                
                if (data) {
                    setFormData(prev => ({ ...prev, availableDates: data.map(d => d.date) } as any));
                }
            };
            fetchAvailability();
        }
    }, [tourId]);

    // Debounced Auto-Save (30s interval for stability)
    useEffect(() => {
        if (!formData.title || step <= 1) return;

        const timer = setTimeout(() => {
            const now = Date.now();
            if (now - lastSaveTimeRef.current >= 30000) {
                saveDraft();
            }
        }, 30000);
        return () => clearTimeout(timer);
    }, [formData, step]);

    const saveDraft = async () => {
        if (!formData.title || formData.title.trim() === '') return;
        if (savingRef.current) return;

        const now = Date.now();
        // Strict 30s throttle enforced in all paths
        if (now - lastSaveTimeRef.current < 30000 && lastSaveTimeRef.current !== 0) {
            stealth.log('[Wizard] Save suppressed: Too soon since last save.');
            return;
        }
        
        savingRef.current = true;
        setIsAutoSaving(true);
        try {
            const payload = {
                guide_id: userProfile.id,
                title: formData.title || 'Untitled Draft',
                description: formData.description,
                location: formData.location,
                city: formData.city,
                region: formData.region,
                lat: formData.lat,
                lng: formData.lng,
                price: formData.price, // Mapped to 'price' column
                pricing_type: formData.pricingType, 
                duration: formData.duration,
                max_participants: formData.maxParticipants, // Mapped to 'max_participants' column
                // min_capacity: formData.minCapacity, 
                // is_private: formData.isPrivate,
                cancellation_policy: formData.cancellationPolicy,
                refund_window: formData.refund_window,
                booking_policy: formData.booking_policy,
                check_in: formData.checkIn,
                check_out: formData.checkOut,
                luggage_quantity: formData.luggageQuantity,
                luggage_type: formData.luggageType,
                category: formData.category,
                types: formData.types, // Save multi-select types
                languages: formData.languages, // Added languages
                highlights: formData.highlights,
                vehicle_type: formData.vehicleType,
                vehicle_model: formData.vehicleModel,
                vehicle_description: formData.vehicleDescription,
                comfort_features: formData.comfortFeatures,
                atmosphere_description: (formData as any).atmosphere_description,
                route_stops: formData.routeStops,
                itinerary: formData.itinerary,
                image: formData.image,
                gallery: formData.gallery,
                status: 'draft',
                updated_at: new Date().toISOString()
            };

            if (tourId) {
                const { error } = await supabase.from('tours').update(payload).eq('id', tourId);
                if (error) throw error;
            } else {
                const { data, error } = await supabase.from('tours').insert(payload).select().single();
                if (error) throw error;
                if (data) setTourId(data.id);
            }
            lastSaveTimeRef.current = Date.now();
        } catch (e) {
            console.error("Auto-save failed", e);
            // Non-blocking for auto-saves
        } finally {
            setIsAutoSaving(false);
            savingRef.current = false;
        }
    };

    const handleNext = async () => {
        setDirection(1);
        const subStepCounts: Record<number, number> = { 1: 3, 2: 6, 3: 2, 4: 4 };
        
        if (step === 1 && subStep === 1 && !formData.title) {
            alert("Please provide a tour title to start.");
            return;
        }

        if (step === 2) {
            if (subStep === 3 && !formData.itinerary?.start?.city) {
                alert("Please select a starting city.");
                return;
            }
            if (subStep === 4 && !formData.itinerary?.end?.city) {
                alert("Please select a final destination.");
                return;
            }
        }

        if (subStep < subStepCounts[step]) {
            setSubStep(prev => prev + 1);
            return;
        }

        if (step < 5) {
            setStep(prev => (prev + 1) as WizardStep);
            setSubStep(1);
            // No network requests on navigation. Use only local state until 30s auto-save kicks in.
        }
    };

    const handleBackStep = () => {
        setDirection(-1);
        if (subStep > 1) {
            setSubStep(prev => prev - 1);
            return;
        }

        if (step === 1) {
            onBack();
        } else {
            const subStepCounts: Record<number, number> = { 1: 3, 2: 6, 3: 2, 4: 4, 5: 1 };
            const prevMainStep = (step - 1) as WizardStep;
            setStep(prevMainStep);
            setSubStep(subStepCounts[prevMainStep]);
        }
    };

    const handleFinalPublish = async () => {
        if (!formData.title || !formData.location || !formData.price || !formData.image) {
            alert("Please complete all required fields (Title, Location, Price, Cover Image) before publishing.");
            return;
        }

        setIsSubmitting(true);
        try {
            const payload: any = {
                guide_id: userProfile.id,
                title: formData.title,
                description: formData.description,
                location: formData.location,
                city: formData.city,
                region: formData.region,
                lat: formData.lat,
                lng: formData.lng,
                price: formData.price, // Mapped to 'price' column
                pricing_type: formData.pricingType,
                duration: formData.duration,
                max_participants: formData.maxParticipants, // Mapped to 'max_participants' column
                cancellation_policy: formData.cancellationPolicy,
                refund_window: formData.refund_window,
                booking_policy: formData.booking_policy,
                check_in: formData.checkIn,
                check_out: formData.checkOut,
                luggage_quantity: formData.luggageQuantity,
                luggage_type: formData.luggageType,
                category: formData.category,
                types: formData.types, // Save multi-select types
                languages: formData.languages, // Added languages
                highlights: formData.highlights,
                vehicle_type: formData.vehicleType,
                vehicle_model: formData.vehicleModel,
                vehicle_description: formData.vehicleDescription,
                comfort_features: formData.comfortFeatures,
                atmosphere_description: (formData as any).atmosphere_description,
                route_stops: formData.routeStops,
                itinerary: formData.itinerary,
                image: formData.image,
                gallery: formData.gallery,
                status: 'published',
                updated_at: new Date().toISOString()
            };

            // Validation Log
            console.log("[Wizard] Publishing payload:", payload);
            setPublishError(null);

            let result;
            if (tourId || existingTour?.id) {
                const finalId = tourId || existingTour?.id;
                result = await supabase
                    .from('tours')
                    .upsert({ ...payload, id: finalId })
                    .select();
            } else {
                result = await supabase
                    .from('tours')
                    .insert(payload)
                    .select();
            }

            const { data, error } = result;

            if (error) {
                console.error("Upsert error details:", error);
                throw error;
            }

            const finalTourId = (data as any)[0]?.id || tourId || existingTour?.id;

            // Sync availability
            if (finalTourId) {
                const { error: deleteError } = await supabase
                    .from('availability')
                    .delete()
                    .eq('listing_id', finalTourId)
                    .in('status', ['available', 'manually_blocked']);
                
                if (deleteError) console.error("Error clearing old availability:", deleteError);

                const availableDates = (formData as any).availableDates || [];
                if (availableDates.length > 0) {
                    const availabilityPayload = availableDates.map((date: string) => ({
                        listing_id: finalTourId,
                        date,
                        status: 'available'
                    }));
                    const { error: availError } = await supabase
                        .from('availability')
                        .insert(availabilityPayload);
                    if (availError) console.error("Error inserting availability:", availError);
                }
            }
            
            console.log("Upsert success:", data);
            
            // Immediate Cache Reset
            localStorage.removeItem('lastFetchTime');
            
            await onPublish((data as any)[0] || formData);
        } catch (err: any) {
            console.error("Publish failed", err);
            setPublishError(err.message || "An unexpected error occurred during publishing.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, isCover: boolean) => {
        const files = e.target.files;
        if (!files) return;

        const MAX_SIZE = 10 * 1024 * 1024; // 10MB pre-compression limit

        if (isCover) {
            const file = files[0];
            if (file) {
                if (file.size > MAX_SIZE) {
                    alert("Image too large. Please select an image smaller than 10MB.");
                    return;
                }
                const uploadedUrl = await uploadImageToStorage(file, 'tours', userProfile?.id, 1200, 0.78);
                setFormData(prev => ({ ...prev, image: uploadedUrl }));
            }
        } else {
            const validFiles = Array.from(files).filter(f => (f as File).size <= MAX_SIZE) as File[];
            if (validFiles.length < files.length) {
                alert(`${files.length - validFiles.length} images were rejected because they exceed 10MB.`);
            }
            if (validFiles.length === 0) return;

            const processedImages = await Promise.all(
                validFiles.map((file: File) => uploadImageToStorage(file, 'tours', userProfile?.id, 1200, 0.78))
            );
            
            setFormData(prev => ({ 
                ...prev, 
                gallery: [...(prev.gallery || []), ...processedImages].slice(0, 10) 
            }));
        }
    };

    const removeGalleryImage = (index: number) => {
        setFormData(prev => ({
            ...prev,
            gallery: (prev.gallery || []).filter((_, i) => i !== index)
        }));
    };

    return (
        <div className={`bg-[#0C0C0E] min-h-screen text-white font-sans flex flex-col relative overflow-hidden ${isExiting ? 'animate-view-close' : 'animate-view-open'}`}>

            {/* Top Bar with Back Button */}
            <div className="pt-8 px-6 flex items-center justify-between z-50">
                <button 
                    onClick={onBack} 
                    className="size-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white hover:bg-white/10 transition-all backdrop-blur-md active:scale-95 cursor-pointer"
                    title="Back to Profile"
                >
                    <span className="material-symbols-outlined text-xl">arrow_back</span>
                </button>
            </div>

            {/* CONTENT AREA */}
            <main className="flex-1 overflow-y-auto no-scrollbar px-6 pt-4 pb-48">
                <AnimatePresence mode="wait" custom={direction}>
                    {/* STEP 1: BASICS - CONVERSATIONAL */}
                    {step === 1 && subStep === 1 && (
                        <motion.div 
                            key="1-title"
                            custom={direction}
                            initial={{ opacity: 0, x: direction * 50 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: direction * -50 }}
                            transition={{ type: "spring", stiffness: 300, damping: 30 }}
                            className="space-y-12 py-12"
                        >
                            <div className="space-y-2">
                                <h2 className="text-3xl font-black tracking-tight leading-tight">What is the headline of your tour?</h2>
                            </div>
                            <div className="space-y-8">
                                <div className="space-y-4">
                                    <label className="text-[10px] font-black uppercase text-zinc-500 ml-1 tracking-[0.2em]">Tour Headline</label>
                                    <input
                                        type="text"
                                        value={formData.title}
                                        autoFocus
                                        onChange={e => setFormData({ ...formData, title: e.target.value })}
                                        className="w-full h-16 bg-transparent border-2 border-white/10 rounded-2xl px-6 text-xl md:text-2xl font-bold text-white outline-none transition-all placeholder:text-zinc-800"
                                        placeholder="e.g. Tbilisi Secret Rooftops & Stories"
                                    />
                                </div>

                                <div className="space-y-4">
                                    <label className="text-[10px] font-black uppercase text-zinc-500 ml-1 tracking-[0.2em]">Brief Description</label>
                                    <textarea
                                        value={formData.description}
                                        onChange={e => setFormData({ ...formData, description: e.target.value })}
                                        className="w-full h-48 bg-transparent border-2 border-white/10 rounded-2xl p-6 text-lg font-medium text-white outline-none transition-all placeholder:text-zinc-800 resize-none"
                                        placeholder="Give travelers a taste of what makes this tour special..."
                                    />
                                </div>

                                <div className="space-y-4">
                                    <label className="text-[10px] font-black uppercase text-zinc-500 ml-1 tracking-[0.2em]">Sommelier's Narrative</label>
                                    <textarea
                                        value={(formData as any).atmosphere_description}
                                        onChange={e => setFormData({ ...formData, atmosphere_description: e.target.value } as any)}
                                        className="w-full h-32 bg-transparent border-2 border-white/10 rounded-2xl p-6 text-lg font-medium text-white outline-none transition-all placeholder:text-zinc-800 resize-none"
                                        placeholder="Add the sommelier's professional narrative about the experience..."
                                    />
                                </div>
                            </div>
                        </motion.div>
                    )}

                    {step === 1 && subStep === 2 && (
                        <motion.div 
                            key="1-category"
                            custom={direction}
                            initial={{ opacity: 0, x: direction * 50 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: direction * -50 }}
                            transition={{ type: "spring", stiffness: 300, damping: 30 }}
                            className="space-y-12 py-12"
                        >
                            <div className="space-y-2">
                                <h2 className="text-3xl font-black tracking-tight leading-tight">Which theme best describes your journey?</h2>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                {CATEGORY_OPTIONS.map(cat => {
                                    const isSelected = formData.types?.includes(cat.label);
                                    return (
                                        <div
                                            key={cat.id}
                                            onClick={() => {
                                                const currentTypes = formData.types || [];
                                                if (isSelected) {
                                                    const newTypes = currentTypes.filter(t => t !== cat.label);
                                                    setFormData({ ...formData, types: newTypes, category: newTypes[0] || '' });
                                                } else {
                                                    const newTypes = [...currentTypes, cat.label];
                                                    setFormData({ ...formData, types: newTypes, category: cat.label });
                                                }
                                            }}
                                            className={`p-6 rounded-[2rem] border-2 cursor-pointer transition-all flex flex-col items-center justify-center text-center gap-4 group ${isSelected ? 'bg-white text-black border-white' : 'bg-[#1C1C1E] border-white/5 hover:border-white/10'}`}
                                        >
                                            <div className={`size-14 rounded-2xl flex items-center justify-center transition-colors ${isSelected ? 'bg-black/5 text-black' : 'bg-white/5 text-white/40 group-hover:bg-white/10 group-hover:text-white'}`}>
                                                <span className="material-symbols-outlined text-2xl">
                                                    {cat.icon}
                                                </span>
                                            </div>
                                            <div className="flex flex-col items-center">
                                                <span className={`text-base font-black tracking-tight ${isSelected ? 'text-black' : 'text-white'}`}>{cat.label}</span>
                                                <span className={`text-[9px] font-black uppercase tracking-[0.15em] mt-1 ${isSelected ? 'text-black/40' : 'text-zinc-700 group-hover:text-zinc-500'}`}>
                                                    {cat.subtext}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </motion.div>
                    )}

                    {/* STEP 1: SUBSTEP 3 - MEETING POINT MAP */}
                    {step === 1 && subStep === 3 && (
                        <motion.div 
                            key="1-location-map"
                            custom={direction}
                            initial={{ opacity: 0, x: direction * 50 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: direction * -50 }}
                            transition={{ type: "spring", stiffness: 300, damping: 30 }}
                            className="space-y-12 py-12"
                        >
                            <div className="space-y-2">
                                <h2 className="text-3xl font-black tracking-tight leading-tight">Where exactly does the adventure begin?</h2>
                                <p className="text-zinc-500 font-medium">Pin the meeting point on the map for your guests.</p>
                            </div>
                            <div className="space-y-8">
                                <div className="relative">
                                    <input
                                        type="text"
                                        value={formData.location}
                                        onChange={e => setFormData({ ...formData, location: e.target.value })}
                                        className="w-full h-16 bg-transparent border-2 border-white/10 rounded-2xl px-12 text-xl font-bold text-white outline-none transition-all placeholder:text-zinc-800"
                                        placeholder="e.g. Freedom Square, in front of the fountain"
                                    />
                                    <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-white/40 text-2xl">location_on</span>
                                </div>
                                <div
                                    className="h-[465px] w-full rounded-[3rem] overflow-hidden border border-white/10 relative z-0 cursor-pointer group shadow-2xl"
                                    onClick={() => setIsMapExpanded(true)}
                                >
                                    <div className="absolute top-6 right-6 z-[1000] pointer-events-none transition-transform group-hover:scale-105">
                                        <div className="bg-white text-black px-6 py-2.5 rounded-full text-[10px] font-black uppercase tracking-widest shadow-2xl flex items-center gap-2">
                                            <span className="material-symbols-outlined text-base">open_in_full</span>
                                            Tap to Expand
                                        </div>
                                    </div>
                                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors z-[999]" />
                                    <MapContainer
                                        center={formData.lat && formData.lng ? [formData.lat, formData.lng] : [41.7151, 44.8271]}
                                        zoom={14}
                                        style={{ height: '100%', width: '100%' }}
                                        dragging={false} zoomControl={false} scrollWheelZoom={false} doubleClickZoom={false}
                                    >
                                        <TileLayer
                                            url="https://mt0.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}"
                                            attribution='&copy; Google Maps'
                                        />
                                        {formData.lat && formData.lng && (
                                            <Marker position={[formData.lat, formData.lng]} icon={pinIcon} />
                                        )}
                                        <MapInvalidator position={formData.lat && formData.lng ? [formData.lat, formData.lng] : null} />
                                    </MapContainer>
                                </div>
                            </div>
                        </motion.div>
                    )}

                    {/* STEP 2: EXPERIENCE DETAILS - CONVERSATIONAL */}
                    {step === 2 && subStep === 1 && (
                        <motion.div 
                            key="2-duration"
                            custom={direction}
                            initial={{ opacity: 0, x: direction * 50 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: direction * -50 }}
                            transition={{ 
                                type: "spring",
                                stiffness: 300,
                                damping: 30
                            }}
                            className="space-y-12 py-12"
                        >
                            <div className="space-y-2">
                                <h2 className="text-3xl font-black tracking-tight leading-tight text-white line-clamp-2">How much time should guests plan for this journey?</h2>
                            </div>
                            
                            <div className="space-y-10">
                                {/* UNIT TOGGLE */}
                                <div className="flex justify-center">
                                    <div className="bg-[#1C1C1E] p-1.5 rounded-2xl flex gap-1 border border-white/5">
                                        {['Hours', 'Days'].map((unit) => {
                                            const currentUnit = formData.duration?.includes('Days') ? 'Days' : 'Hours';
                                            const isActive = currentUnit === unit;
                                            return (
                                                <button
                                                    key={unit}
                                                    onClick={() => {
                                                        const currentVal = formData.duration ? parseInt(formData.duration.split(' ')[0]) : 4;
                                                        setFormData({ ...formData, duration: `${currentVal} ${unit}` });
                                                    }}
                                                    className={`px-8 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${
                                                        isActive 
                                                            ? 'bg-white text-black shadow-lg scale-105' 
                                                            : 'text-zinc-500 hover:text-zinc-300'
                                                    }`}
                                                >
                                                    {unit}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* QUICK SELECTION GRID */}
                                <div className="grid grid-cols-3 gap-3">
                                    {(formData.duration?.includes('Days') ? [2, 3, 4, 5, 7, 10] : [2, 4, 6, 8, 10, 12]).map(val => {
                                        const currentUnit = formData.duration?.includes('Days') ? 'Days' : 'Hours';
                                        const isSelected = formData.duration === `${val} ${currentUnit}`;
                                        return (
                                            <button
                                                key={val}
                                                onClick={() => setFormData({ ...formData, duration: `${val} ${currentUnit}` })}
                                                className={`aspect-square rounded-3xl border-2 flex flex-col items-center justify-center gap-1 transition-all group ${
                                                    isSelected 
                                                        ? 'bg-white border-white' 
                                                        : 'bg-transparent border-white/5 hover:border-white/10'
                                                }`}
                                            >
                                                <span className={`text-2xl font-black tracking-tighter ${isSelected ? 'text-black' : 'text-white'}`}>
                                                    {val}
                                                </span>
                                                <span className={`text-[8px] font-black uppercase tracking-widest ${isSelected ? 'text-black/40' : 'text-zinc-600 group-hover:text-zinc-500'}`}>
                                                    {currentUnit}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>

                                {/* CUSTOM INPUT AS FALLBACK */}
                                <div className="pt-6 border-t border-white/5 space-y-6 text-center">
                                     {!showCustomDuration ? (
                                         <button 
                                             onClick={() => setShowCustomDuration(true)}
                                             className="px-6 py-3 rounded-full bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest text-zinc-400 hover:text-white hover:bg-white/10 transition-all"
                                         >
                                             + Set custom duration
                                         </button>
                                     ) : (
                                         <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
                                              <div className="flex justify-between items-center px-1">
                                                <label className="text-[10px] font-black uppercase text-zinc-500 tracking-[0.2em]">Custom {formData.duration?.includes('Days') ? 'Days' : 'Hours'}</label>
                                                <button 
                                                    onClick={() => setShowCustomDuration(false)}
                                                    className="text-[10px] font-black uppercase text-zinc-600 hover:text-white transition-colors"
                                                >
                                                    Cancel
                                                </button>
                                              </div>
                                              <div className="relative">
                                                  <input
                                                      type="number"
                                                      min="1"
                                                      autoFocus
                                                      value={formData.duration ? formData.duration.split(' ')[0] : ''}
                                                      onChange={(e) => {
                                                          const val = e.target.value;
                                                          const currentUnit = formData.duration?.includes('Days') ? 'Days' : 'Hours';
                                                          if (val) {
                                                              const num = parseInt(val);
                                                              setFormData({ ...formData, duration: `${num > 0 ? num : 1} ${currentUnit}` });
                                                          } else {
                                                              setFormData({ ...formData, duration: '' });
                                                          }
                                                      }}
                                                      className="w-full h-16 bg-[#1C1C1E] border-2 border-white/5 rounded-2xl px-6 text-xl font-black text-white outline-none focus:border-white transition-all placeholder:text-zinc-800"
                                                      placeholder="0"
                                                  />
                                                  <div className="absolute right-6 top-1/2 -translate-y-1/2 text-[10px] font-black uppercase tracking-widest text-zinc-500 pointer-events-none">
                                                      {formData.duration?.includes('Days') ? 'Days' : 'Hours'}
                                                  </div>
                                              </div>
                                              
                                              {formData.duration && (
                                                  <div className="mt-2 py-3 px-4 rounded-xl bg-white/5 border border-white/5">
                                                      <p className="text-[11px] text-zinc-400 font-medium italic tracking-wide">
                                                          {(() => {
                                                              const num = parseInt(formData.duration.split(' ')[0]) || 0;
                                                              const isDays = formData.duration.includes('Days');
                                                              if (isDays) {
                                                                  if (num <= 1) return "This is a focused single-day getaway.";
                                                                  if (num <= 3) return "This is a perfect long-weekend escape.";
                                                                  if (num <= 7) return "This is an immersive deep-dive into the region.";
                                                                  return "This is an epic multi-day grand exploration.";
                                                              } else {
                                                                  if (num <= 4) return "This is a short, focused introductory trip.";
                                                                  if (num <= 8) return "This is a moderate half-day adventure.";
                                                                  if (num <= 12) return "This is a intensive full-day experience.";
                                                                  return "This is an extensive long-distance journey.";
                                                              }
                                                          })()}
                                                      </p>
                                                  </div>
                                              )}
                                         </div>
                                     )}
                                </div>
                            </div>
                        </motion.div>
                    )}

                    {step === 2 && subStep === 2 && (
                        <motion.div 
                            key="2-languages"
                            custom={direction}
                            initial={{ opacity: 0, x: direction * 50 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: direction * -50 }}
                            transition={{ type: "spring", stiffness: 300, damping: 30 }}
                            className="space-y-12 py-12"
                        >
                            <div className="space-y-2">
                                <h2 className="text-3xl font-black tracking-tight leading-tight">Which languages will you use?</h2>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                {LANGUAGE_OPTIONS.map(lang => {
                                    const isSelected = formData.languages?.includes(lang);
                                    return (
                                        <button
                                            key={lang}
                                            onClick={() => {
                                                const current = formData.languages || [];
                                                setFormData({ ...formData, languages: isSelected ? current.filter(l => l !== lang) : [...current, lang] });
                                            }}
                                            className={`h-16 rounded-[1.5rem] border-2 flex items-center justify-center gap-3 font-black uppercase tracking-widest text-xs transition-all ${isSelected ? 'bg-white text-black border-white shadow-xl' : 'bg-[#1C1C1E] border-white/5 text-zinc-500'}`}
                                        >
                                            {lang}
                                            {isSelected && <span className="material-symbols-outlined text-sm">check_circle</span>}
                                        </button>
                                    );
                                })}
                            </div>
                        </motion.div>
                    )}

                    {step === 2 && subStep === 3 && (
                        <motion.div 
                            key="2-start-point"
                            custom={direction}
                            initial={{ opacity: 0, x: direction * 50 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: direction * -50 }}
                            transition={{ type: "spring", stiffness: 300, damping: 30 }}
                            className="space-y-12 py-12"
                        >
                            <div className="space-y-1">
                                <h2 className="text-3xl font-black tracking-tight leading-tight text-white mb-1">Where does this journey begin?</h2>
                                <p className="text-zinc-500 font-medium text-base">Select the point of departure.</p>
                            </div>

                            <div className="space-y-10">
                                {/* REGION SELECTION CHIPS */}
                                <div className="space-y-4">
                                    <label className="text-[10px] font-black uppercase text-zinc-500 ml-1 tracking-[0.2em]">Select Region</label>
                                    <div className="flex overflow-x-auto pb-4 gap-2 no-scrollbar -mx-4 px-4">
                                        {Object.keys(GEORGIA_REGIONS).map((region) => {
                                            const isSelected = formData.itinerary?.start?.region === region;
                                            return (
                                                <button
                                                    key={region}
                                                    onClick={() => {
                                                        const defaultCity = GEORGIA_REGIONS[region]?.[0] || '';
                                                        setFormData(prev => ({ 
                                                            ...prev, 
                                                            region,
                                                            city: defaultCity,
                                                            itinerary: {
                                                                ...prev.itinerary,
                                                                start: { region, city: defaultCity }
                                                            }
                                                        }));
                                                    }}
                                                    className={`shrink-0 px-6 py-2.5 rounded-full text-xs font-black uppercase tracking-widest transition-all border ${
                                                        isSelected 
                                                            ? 'bg-white text-black border-white shadow-xl' 
                                                            : 'bg-transparent border-white/10 text-zinc-500 hover:border-white/20'
                                                    }`}
                                                >
                                                    {region}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* CITY SELECTION LIST */}
                                {formData.itinerary?.start?.region && (
                                    <motion.div 
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="space-y-4"
                                    >
                                        <div className="flex items-center justify-between">
                                            <label className="text-[10px] font-black uppercase text-zinc-500 ml-1 tracking-[0.2em]">Available Cities in {formData.itinerary.start.region}</label>
                                        </div>
                                        <div className="space-y-1 max-h-[400px] overflow-y-auto no-scrollbar -mx-2 px-2">
                                            {GEORGIA_REGIONS[formData.itinerary.start.region as keyof typeof GEORGIA_REGIONS]
                                                .map((city) => {
                                                    const isSelected = formData.itinerary?.start?.city === city;
                                                return (
                                                    <button
                                                        key={city}
                                                        onClick={() => {
                                                            setFormData(prev => ({ 
                                                                ...prev, 
                                                                city,
                                                                itinerary: {
                                                                    ...prev.itinerary,
                                                                    start: { ...prev.itinerary.start, city }
                                                                }
                                                            }));
                                                        }}
                                                        className={`w-full flex items-center gap-4 p-4 rounded-2xl transition-all group ${
                                                            isSelected 
                                                                ? 'bg-white/10 text-white' 
                                                                : 'hover:bg-white/5 text-zinc-400 hover:text-white'
                                                        }`}
                                                    >
                                                        <div className={`size-10 rounded-xl flex items-center justify-center transition-colors ${
                                                            isSelected ? 'bg-white/20 text-white' : 'bg-white/5 text-zinc-600 group-hover:text-zinc-400'
                                                        }`}>
                                                            <span className="material-symbols-outlined text-xl">location_on</span>
                                                        </div>
                                                        <div className="flex flex-col items-start">
                                                            <span className="text-xl font-black tracking-tight">{city}</span>
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </motion.div>
                                )}
                            </div>
                        </motion.div>
                    )}

                    {step === 2 && subStep === 4 && (
                        <motion.div 
                            key="2-end-point"
                            custom={direction}
                            initial={{ opacity: 0, x: direction * 50 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: direction * -50 }}
                            transition={{ type: "spring", stiffness: 300, damping: 30 }}
                            className="space-y-12 py-12"
                        >
                            <div className="space-y-1">
                                <h2 className="text-3xl font-black tracking-tight leading-tight text-white mb-1">Where is the final destination?</h2>
                                <p className="text-zinc-500 font-medium text-base">Finally, tell us where this adventure ends.</p>
                            </div>

                            <div className="space-y-10">
                                {/* REGION SELECTION CHIPS */}
                                <div className="space-y-4">
                                    <label className="text-[10px] font-black uppercase text-zinc-500 ml-1 tracking-[0.2em]">Select Final Region</label>
                                    <div className="flex overflow-x-auto pb-4 gap-2 no-scrollbar -mx-4 px-4">
                                        {Object.keys(GEORGIA_REGIONS).map((region) => {
                                            const isSelected = formData.itinerary?.end?.region === region;
                                            return (
                                                <button
                                                    key={region}
                                                    onClick={() => {
                                                        const defaultCity = GEORGIA_REGIONS[region]?.[0] || '';
                                                        setFormData(prev => {
                                                            const newState = { 
                                                                ...prev, 
                                                                itinerary: {
                                                                    ...prev.itinerary,
                                                                    end: { region, city: defaultCity }
                                                                }
                                                            };
                                                            if (newState.itinerary.start.city && newState.itinerary.end.city) {
                                                                newState.title = `${newState.itinerary.start.city} to ${newState.itinerary.end.city} Journey`;
                                                            }
                                                            return newState;
                                                        });
                                                    }}
                                                    className={`shrink-0 px-6 py-2.5 rounded-full text-xs font-black uppercase tracking-widest transition-all border ${
                                                        isSelected 
                                                            ? 'bg-white text-black border-white shadow-xl' 
                                                            : 'bg-transparent border-white/10 text-zinc-500 hover:border-white/20'
                                                    }`}
                                                >
                                                    {region}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* CITY SELECTION LIST */}
                                {formData.itinerary?.end?.region && (
                                    <motion.div 
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="space-y-4"
                                    >
                                        <div className="flex items-center justify-between">
                                            <label className="text-[10px] font-black uppercase text-zinc-500 ml-1 tracking-[0.2em]">Available Cities in {formData.itinerary.end.region}</label>
                                        </div>
                                        <div className="space-y-1 max-h-[400px] overflow-y-auto no-scrollbar -mx-2 px-2">
                                            {GEORGIA_REGIONS[formData.itinerary.end.region as keyof typeof GEORGIA_REGIONS]
                                                .map((city) => {
                                                    const isSelected = formData.itinerary?.end?.city === city;
                                                    return (
                                                        <button
                                                            key={city}
                                                            onClick={() => {
                                                                setFormData(prev => {
                                                                    const newState = { 
                                                                        ...prev, 
                                                                        itinerary: {
                                                                            ...prev.itinerary,
                                                                            end: { ...prev.itinerary.end, city }
                                                                        }
                                                                    };
                                                                    if (newState.itinerary.start.city && newState.itinerary.end.city) {
                                                                        newState.title = `${newState.itinerary.start.city} to ${newState.itinerary.end.city} Journey`;
                                                                    }
                                                                    return newState;
                                                                });
                                                            }}
                                                            className={`w-full flex items-center gap-4 p-4 rounded-2xl transition-all group ${
                                                                isSelected 
                                                                    ? 'bg-white/10 text-white' 
                                                                    : 'hover:bg-white/5 text-zinc-400 hover:text-white'
                                                            }`}
                                                        >
                                                            <div className={`size-10 rounded-xl flex items-center justify-center transition-colors ${
                                                                isSelected ? 'bg-white/20 text-white' : 'bg-white/5 text-zinc-600 group-hover:text-zinc-400'
                                                            }`}>
                                                                <span className="material-symbols-outlined text-xl">location_on</span>
                                                            </div>
                                                            <div className="flex flex-col items-start">
                                                                <span className="text-xl font-black tracking-tight">{city}</span>
                                                            </div>
                                                        </button>
                                                    );
                                                })}
                                        </div>
                                    </motion.div>
                                )}
                            </div>
                        </motion.div>
                    )}

                    {step === 2 && subStep === 5 && (
                        <motion.div 
                            key="2-intermediate-stops"
                            custom={direction}
                            initial={{ opacity: 0, x: direction * 50 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: direction * -50 }}
                            transition={{ type: "spring", stiffness: 300, damping: 30 }}
                            className="space-y-12 py-12"
                        >
                            <div className="space-y-1">
                                <h2 className="text-3xl font-black tracking-tight leading-tight text-white mb-1">Journey Route</h2>
                                <p className="text-zinc-500 font-medium text-base">Visualize the adventure and add key stops.</p>
                            </div>

                            <div className="relative max-w-sm mx-auto pt-10">
                                {/* Vertical Journey Line */}
                                <div className="absolute left-4 top-14 bottom-14 w-px bg-white/10"></div>

                                <div className="space-y-20">
                                    {/* START POINT */}
                                    <div className="relative pl-12">
                                        <div className="absolute left-0 top-1/2 -translate-y-1/2 size-8 rounded-full bg-white flex items-center justify-center z-10">
                                            <div className="size-2 rounded-full bg-black"></div>
                                        </div>
                                        <div className="flex flex-col">
                                            <span className="text-[10px] font-black uppercase text-zinc-500 tracking-[0.2em] mb-1">Departure</span>
                                            <span className="text-xl font-bold text-white/50">{formData.itinerary?.start?.city || 'Tbilisi'}</span>
                                        </div>
                                    </div>

                                    {/* INTERMEDIATE STOPS SUMMARY */}
                                    <div className="space-y-12">
                                        {(formData.itinerary?.stops || []).map((stop: any, idx: number) => (
                                            <motion.div 
                                                initial={{ opacity: 0, x: -10 }}
                                                animate={{ opacity: 1, x: 0 }}
                                                key={`stop-${idx}`}
                                                className="relative pl-12 flex items-center justify-between group"
                                            >
                                                <div className="absolute left-2 top-1/2 -translate-y-1/2 size-4 rounded-full bg-zinc-900 border border-white flex items-center justify-center z-10 transition-transform group-hover:scale-125">
                                                    <div className="size-1.5 rounded-full bg-white"></div>
                                                </div>
                                                <span className="text-xl font-bold text-white">{stop.city}</span>
                                                <button 
                                                    onClick={() => {
                                                        const stops = (formData.itinerary?.stops || []).filter((_: any, i: number) => i !== idx);
                                                        setFormData({ ...formData, itinerary: { ...formData.itinerary, stops } });
                                                    }}
                                                    className="size-8 rounded-full bg-white/5 text-zinc-600 flex items-center justify-center transition-all hover:bg-white/10 hover:text-white"
                                                >
                                                    <span className="material-symbols-outlined text-[18px]">close</span>
                                                </button>
                                            </motion.div>
                                        ))}
                                    </div>

                                    {/* TRIGGER BUTTON (Ghost Node) */}
                                    {!isAddingStop && (
                                        <div className="relative pl-12">
                                            <button 
                                                onClick={() => {
                                                    setIsAddingStop(true);
                                                    setFormData(prev => ({
                                                        ...prev,
                                                        _tempStop: { region: '', city: '', description: '' }
                                                    }));
                                                }}
                                                className="group flex items-center gap-4 py-2 transition-all"
                                            >
                                                <div className="absolute left-2 top-1/2 -translate-y-1/2 size-4 rounded-full border border-dashed border-white/20 bg-zinc-950 flex items-center justify-center z-10 transition-all group-hover:border-white group-hover:scale-110">
                                                    <span className="material-symbols-outlined text-[10px] text-white/40 group-hover:text-white">add</span>
                                                </div>
                                                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 group-hover:text-white transition-colors">Add a stop</span>
                                            </button>
                                        </div>
                                    )}

                                    {/* END POINT */}
                                    <div className="relative pl-12">
                                        <div className="absolute left-0 top-1/2 -translate-y-1/2 size-8 rounded-full bg-white flex items-center justify-center z-10">
                                            <span className="material-symbols-outlined text-black text-sm">flag</span>
                                        </div>
                                        <div className="flex flex-col">
                                            <span className="text-[10px] font-black uppercase text-zinc-500 tracking-[0.2em] mb-1">Final Destination</span>
                                            <span className="text-xl font-bold text-white/50">{formData.itinerary?.end?.city || 'Batumi'}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    )}

                    {step === 2 && subStep === 6 && (
                        <motion.div 
                            key="2-route-preview"
                            custom={direction}
                            initial={{ opacity: 0, x: direction * 50 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: direction * -50 }}
                            transition={{ type: "spring", stiffness: 300, damping: 30 }}
                            className="space-y-12 py-12"
                        >
                            <div className="space-y-4">
                                <h2 className="text-3xl font-black tracking-tight leading-tight text-white font-sans">Route Preview</h2>
                                <p className="text-zinc-500 font-medium text-lg">Here's how your journey looks on the map.</p>
                            </div>

                            <div className="h-[500px] w-full rounded-[3rem] overflow-hidden border border-white/10 relative z-0">
                                <MapContainer
                                    center={formData.itinerary?.start?.city && GEORGIA_CITY_COORDS[formData.itinerary.start.city] ? [GEORGIA_CITY_COORDS[formData.itinerary.start.city].lat, GEORGIA_CITY_COORDS[formData.itinerary.start.city].lng] : [41.7151, 44.8271]}
                                    zoom={8}
                                    style={{ height: '100%', width: '100%' }}
                                    zoomControl={false}
                                >
                                    <TileLayer
                                        url="https://mt0.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}"
                                        attribution='&copy; Google Maps'
                                    />
                                    {/* Markers for Start, Stops, and End */}
                                    {formData.itinerary?.start?.city && GEORGIA_CITY_COORDS[formData.itinerary.start.city] && (
                                        <Marker 
                                            position={[GEORGIA_CITY_COORDS[formData.itinerary.start.city].lat, GEORGIA_CITY_COORDS[formData.itinerary.start.city].lng]} 
                                            icon={L.divIcon({
                                                className: 'bg-transparent',
                                                html: `<div class="size-8 rounded-full bg-white flex items-center justify-center border-2 border-black font-black text-black text-[10px]">🏠</div>`,
                                                iconSize: [32, 32],
                                                iconAnchor: [16, 16]
                                            })}
                                        />
                                    )}
                                    {(formData.itinerary?.stops || []).map((stop: any, idx: number) => {
                                        const coords = GEORGIA_CITY_COORDS[stop.city];
                                        if (!coords) return null;
                                        return (
                                            <Marker 
                                                key={`marker-stop-${idx}`}
                                                position={[coords.lat, coords.lng]} 
                                                icon={L.divIcon({
                                                    className: 'bg-transparent',
                                                    html: `<div class="size-8 rounded-full bg-zinc-900 flex items-center justify-center border-2 border-white font-black text-white text-[12px] shadow-xl">${idx + 1}</div>`,
                                                    iconSize: [32, 32],
                                                    iconAnchor: [16, 16]
                                                })}
                                            />
                                        );
                                    })}
                                    {formData.itinerary?.end?.city && GEORGIA_CITY_COORDS[formData.itinerary.end.city] && (
                                        <Marker 
                                            position={[GEORGIA_CITY_COORDS[formData.itinerary.end.city].lat, GEORGIA_CITY_COORDS[formData.itinerary.end.city].lng]} 
                                            icon={L.divIcon({
                                                className: 'bg-transparent',
                                                html: `<div class="size-8 rounded-full bg-white flex items-center justify-center border-2 border-black font-black text-black text-[10px]">🏁</div>`,
                                                iconSize: [32, 32],
                                                iconAnchor: [16, 16]
                                            })}
                                        />
                                    )}
                                    <MapInvalidator />
                                </MapContainer>
                            </div>

                            <div className="bg-zinc-900 border border-white/5 rounded-3xl p-8 flex items-center gap-6">
                                <div className="flex-1 space-y-1">
                                    <p className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Total Stops</p>
                                    <p className="text-2xl font-black text-white">{(formData.itinerary?.stops?.length || 0) + 2} Locations</p>
                                </div>
                                <div className="size-px h-12 bg-white/5"></div>
                                <div className="flex-1 space-y-1">
                                    <p className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Route Path</p>
                                    <p className="text-sm font-bold text-zinc-400 capitalize">{formData.itinerary?.start?.city} → {formData.itinerary?.end?.city}</p>
                                </div>
                            </div>
                        </motion.div>
                    )}



                    {/* STEP 3: PRICING & LOGISTICS - CONVERSATIONAL */}
                    {step === 3 && subStep === 1 && (
                        <motion.div 
                            key="3-pricing"
                            custom={direction}
                            initial={{ opacity: 0, x: direction * 50 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: direction * -50 }}
                            transition={{ type: "spring", stiffness: 300, damping: 30 }}
                            className="space-y-24 py-12 flex flex-col items-center"
                        >
                            <div className="space-y-6 text-center">
                                <h2 className="text-3xl font-black tracking-tight leading-tight">What is your base price?</h2>
                                
                                {/* PRICING MODEL SEGMENTED CONTROL */}
                                <div className="flex justify-center gap-3">
                                    {['guest', 'group'].map(type => (
                                        <button
                                            key={type}
                                            onClick={() => setFormData({ ...formData, pricingType: type as any })}
                                            className={`px-8 py-3 rounded-full text-[9px] font-black uppercase tracking-[0.3em] transition-all border ${
                                                formData.pricingType === type 
                                                    ? 'bg-white text-black border-white' 
                                                    : 'text-zinc-600 border-white/5 hover:border-white/10 hover:text-zinc-400'
                                            }`}
                                        >
                                            Per {type}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="flex flex-col items-center space-y-12 w-full">
                                <div className="relative flex flex-col items-center group">
                                    <div className="flex items-center px-8 py-4 rounded-[2rem] border-2 border-white/5 bg-white/5 focus-within:border-white/20 transition-all">
                                        <span className="text-2xl text-zinc-600 font-light mr-3">₾</span>
                                        <input
                                            type="number"
                                            autoFocus
                                            value={formData.price || ''}
                                            onChange={e => setFormData({ ...formData, price: parseFloat(e.target.value) })}
                                            className="bg-transparent text-5xl font-light text-white outline-none border-none focus:ring-0 w-auto min-w-[2ch] max-w-[5ch] text-left [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none placeholder:text-zinc-900 p-0"
                                            placeholder="0"
                                        />
                                    </div>
                                    
                                    <div className="mt-8 text-center space-y-2">
                                        <p className="text-zinc-500 text-xs font-bold uppercase tracking-[0.2em] animate-in fade-in slide-in-from-top-2">
                                            {formData.pricingType === 'guest' ? 'price per participant' : 'total price for the whole group'}
                                        </p>
                                        <p className="text-zinc-700 text-[10px] font-black uppercase tracking-widest">
                                            Recommended: ₾60 - ₾150 per person
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    )}

                    {step === 3 && subStep === 2 && (
                        <motion.div 
                            key="3-capacity"
                            custom={direction}
                            initial={{ opacity: 0, x: direction * 50 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: direction * -50 }}
                            transition={{ type: "spring", stiffness: 300, damping: 30 }}
                            className="space-y-24 py-12 flex flex-col items-center"
                        >
                            <div className="space-y-6 text-center">
                                <h2 className="text-3xl font-black tracking-tight leading-tight">What is the group size?</h2>
                            </div>

                            <div className="flex flex-col items-center space-y-16 w-full">
                                <div className="space-y-8 text-center">
                                    <p className="text-[10px] text-zinc-500 font-black uppercase tracking-[0.3em]">Maximum Guests</p>
                                    
                                    <div className="flex items-center justify-center gap-12">
                                        <button 
                                            onClick={() => setFormData(prev => ({ ...prev, maxParticipants: Math.max(1, (prev.maxParticipants || 10) - 1) }))}
                                            className="size-16 rounded-full border border-white/10 flex items-center justify-center text-zinc-600 hover:text-white hover:border-white/40 transition-all active:scale-95"
                                        >
                                            <span className="material-symbols-outlined text-2xl font-light">remove</span>
                                        </button>

                                        <span className="text-8xl lg:text-9xl font-thin text-white tabular-nums tracking-tighter">
                                            {formData.maxParticipants || 10}
                                        </span>

                                        <button 
                                            onClick={() => setFormData(prev => ({ ...prev, maxParticipants: (prev.maxParticipants || 10) + 1 }))}
                                            className="size-16 rounded-full border border-white/10 flex items-center justify-center text-zinc-600 hover:text-white hover:border-white/40 transition-all active:scale-95"
                                        >
                                            <span className="material-symbols-outlined text-2xl font-light">add</span>
                                        </button>
                                    </div>
                                </div>

                                <div className="mt-24 text-center">
                                    <p className="text-[11px] text-zinc-500 font-medium max-w-xs mx-auto leading-relaxed">
                                        Tip: Small groups (up to 8) often lead to higher quality experiences and better reviews.
                                    </p>
                                </div>
                            </div>
                        </motion.div>
                    )}

                    {/* STEP 4: POLICIES, MEDIA & FINALE - CONVERSATIONAL */}
                    {step === 4 && subStep === 1 && (
                        <motion.div 
                            key="4-cancellation"
                            custom={direction}
                            initial={{ opacity: 0, x: direction * 50 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: direction * -50 }}
                            transition={{ type: "spring", stiffness: 300, damping: 30 }}
                            className="space-y-12 py-12"
                        >
                            <div className="space-y-2">
                                <h2 className="text-3xl font-black tracking-tight leading-tight">Cancellation Policy</h2>
                            </div>

                            <div className="divide-y divide-white/10 border-y border-white/10">
                                {[
                                    { id: 'flexible', label: 'Flexible', desc: 'Full refund up to 24 hours before the experience starts.' },
                                    { id: 'moderate', label: 'Moderate', desc: 'Full refund up to 48 hours before start time.' },
                                    { id: 'strict', label: 'Strict', desc: 'Full refund only if cancelled 7 days before start.' },
                                ].map((p) => {
                                    const isSelected = formData.cancellationPolicy === p.id;
                                    return (
                                        <button
                                            key={p.id}
                                            onClick={() => setFormData({ ...formData, cancellationPolicy: p.id as any })}
                                            className="w-full py-8 flex items-center justify-between transition-all text-left group"
                                        >
                                            <div className="space-y-1">
                                                <p className="font-black text-xl text-white tracking-tight">{p.label}</p>
                                                <p className="text-sm font-medium text-zinc-500">{p.desc}</p>
                                            </div>
                                            
                                            <div className={`size-6 rounded-full border-2 flex items-center justify-center transition-all flex-shrink-0 ${isSelected ? 'border-white bg-white' : 'border-white/10 group-hover:border-white/30'}`}>
                                                {isSelected && (
                                                    <motion.span 
                                                        initial={{ scale: 0, rotate: -20 }}
                                                        animate={{ scale: 1, rotate: 0 }}
                                                        className="material-symbols-outlined text-[16px] text-black font-black"
                                                    >
                                                        check
                                                    </motion.span>
                                                )}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </motion.div>
                    )}

                    {step === 4 && subStep === 2 && (
                        <motion.div 
                            key="4-booking"
                            custom={direction}
                            initial={{ opacity: 0, x: direction * 50 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: direction * -50 }}
                            transition={{ type: "spring", stiffness: 300, damping: 30 }}
                            className="space-y-12 py-12"
                        >
                            <div className="space-y-2">
                                <h2 className="text-3xl font-black tracking-tight leading-tight text-white">Instant or by Request?</h2>
                            </div>

                            <div className="divide-y divide-white/10 border-y border-white/10">
                                {[
                                    { id: 'instant', label: 'Instant Booking', desc: 'Travelers can book and pay immediately without waiting for confirmation.' },
                                    { id: 'request', label: 'Approval Required', desc: 'You review and approve every booking request manually within 24h.' },
                                ].map((b) => {
                                    const isSelected = formData.booking_policy === b.id;
                                    return (
                                        <button
                                            key={b.id}
                                            onClick={() => setFormData({ ...formData, booking_policy: b.id as any })}
                                            className="w-full py-8 flex items-center justify-between transition-all text-left group"
                                        >
                                            <div className="space-y-1">
                                                <p className="font-black text-xl text-white tracking-tight">{b.label}</p>
                                                <p className="text-sm font-medium text-zinc-500">{b.desc}</p>
                                            </div>
                                            
                                            <div className={`size-6 rounded-full border-2 flex items-center justify-center transition-all flex-shrink-0 ${isSelected ? 'border-white bg-white' : 'border-white/10 group-hover:border-white/30'}`}>
                                                {isSelected && (
                                                    <motion.span 
                                                        initial={{ scale: 0, rotate: -20 }}
                                                        animate={{ scale: 1, rotate: 0 }}
                                                        className="material-symbols-outlined text-[16px] text-black font-black"
                                                    >
                                                        check
                                                    </motion.span>
                                                )}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </motion.div>
                    )}

                    {step === 4 && subStep === 3 && (
                        <motion.div 
                            key="4-media"
                            custom={direction}
                            initial={{ opacity: 0, x: direction * 50 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: direction * -50 }}
                            transition={{ type: "spring", stiffness: 300, damping: 30 }}
                            className="space-y-16 py-12"
                        >
                            <div className="space-y-2">
                                <h2 className="text-3xl font-light tracking-tight leading-tight text-white">Add stunning photos.</h2>
                            </div>

                            <div className="space-y-16">
                                {/* Cover Image Section */}
                                <div className="space-y-6">
                                    <div className="flex items-center justify-between px-1">
                                        <h4 className="text-[10px] font-black uppercase text-zinc-500 tracking-[0.2em]">Cover Photo</h4>
                                    </div>
                                    <div 
                                        onClick={() => coverInputRef.current?.click()}
                                        className={`w-full aspect-video rounded-3xl flex flex-col items-center justify-center gap-4 transition-all overflow-hidden relative group cursor-pointer ${formData.image ? '' : 'bg-[#1C1C1E] border border-white/5 hover:border-white/10'}`}
                                    >
                                        {formData.image ? (
                                            <>
                                                <img src={formData.image} className="w-full h-full object-cover" />
                                                <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-md px-3 py-1 rounded-full border border-white/10">
                                                    <p className="text-[9px] font-black text-white uppercase tracking-widest">Main Cover</p>
                                                </div>
                                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                    <span className="bg-white text-black px-8 py-3 rounded-full text-xs font-black uppercase tracking-widest shadow-2xl">Change Photo</span>
                                                </div>
                                            </>
                                        ) : (
                                            <>
                                                <div className="size-16 rounded-full bg-white/5 flex items-center justify-center text-zinc-600 group-hover:text-white group-hover:bg-white/10 transition-all">
                                                    <span className="material-symbols-outlined text-3xl font-light">add_a_photo</span>
                                                </div>
                                                <div className="text-center">
                                                    <p className="text-sm font-black text-white uppercase tracking-widest">Upload Cover</p>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                    <input type="file" ref={coverInputRef} className="hidden" accept="image/*" onChange={e => handleImageUpload(e, true)} />
                                </div>

                                {/* Gallery Section */}
                                <div className="space-y-6">
                                    <div className="flex items-center justify-between px-1">
                                        <h4 className="text-[10px] font-black uppercase text-zinc-500 tracking-[0.2em]">Tour Gallery</h4>
                                        <span className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">{(formData.gallery || []).length} / 10 Photos</span>
                                    </div>
                                    <div className="grid grid-cols-3 gap-4">
                                        {(formData.gallery || []).map((img, i) => (
                                            <div key={i} className="aspect-square rounded-2xl overflow-hidden relative group border border-white/5">
                                                <img src={img} className="w-full h-full object-cover" />
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        removeGalleryImage(i);
                                                    }}
                                                    className="absolute top-2 right-2 size-8 rounded-full bg-black/60 backdrop-blur-sm text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-white hover:text-black"
                                                >
                                                    <span className="material-symbols-outlined text-base">close</span>
                                                </button>
                                            </div>
                                        ))}
                                        {(!formData.gallery || formData.gallery.length < 10) && (
                                            <button
                                                onClick={() => galleryInputRef.current?.click()}
                                                className="aspect-square rounded-2xl border border-dashed border-white/20 flex flex-col items-center justify-center text-zinc-600 hover:text-white hover:border-white/40 transition-all active:scale-95 group"
                                            >
                                                <span className="material-symbols-outlined text-2xl font-light">add</span>
                                            </button>
                                        )}
                                    </div>
                                    <input type="file" ref={galleryInputRef} className="hidden" accept="image/*" multiple onChange={e => handleImageUpload(e, false)} />
                                </div>
                            </div>
                        </motion.div>
                    )}

                    {step === 4 && subStep === 4 && (
                        <motion.div 
                            key="4-review"
                            custom={direction}
                            initial={{ opacity: 0, x: direction * 50 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: direction * -50 }}
                            transition={{ type: "spring", stiffness: 300, damping: 30 }}
                            className="space-y-12 py-12"
                        >
                            <div className="space-y-2">
                                <h2 className="text-3xl font-black tracking-tight leading-tight">Everything looks great!</h2>
                            </div>

                            <div className="bg-[#1C1C1E] rounded-[3.5rem] border border-white/5 overflow-hidden shadow-2xl">
                                <div className="aspect-video relative">
                                    {formData.image ? (
                                        <img src={formData.image} className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full bg-black/40 flex items-center justify-center">
                                            <span className="text-zinc-700 italic">No cover image provided</span>
                                        </div>
                                    )}
                                    <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent" />
                                    <div className="absolute bottom-8 left-8 right-8">
                                        <div className="flex items-center gap-2 mb-3">
                                            <span className="px-3 py-1 bg-white text-black text-[10px] font-black uppercase tracking-widest rounded-full">{formData.category}</span>
                                            <span className="px-3 py-1 bg-white/10 text-white text-[10px] font-black uppercase tracking-widest rounded-full backdrop-blur-md">{formData.region}</span>
                                        </div>
                                        <h3 className="text-3xl font-black text-white leading-tight">{formData.title || 'Untitled Experience'}</h3>
                                    </div>
                                </div>
                                <div className="p-10 space-y-10">
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
                                        <div className="space-y-1">
                                            <p className="text-[10px] font-black uppercase text-zinc-600 tracking-widest">Price</p>
                                            <p className="text-xl font-black text-white">₾{formData.price || 0}</p>
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-[10px] font-black uppercase text-zinc-600 tracking-widest">Duration</p>
                                            <p className="text-xl font-black text-white">{formData.duration}</p>
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-[10px] font-black uppercase text-zinc-600 tracking-widest">Max Group</p>
                                            <p className="text-xl font-black text-white">{formData.maxParticipants} Guests</p>
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-[10px] font-black uppercase text-zinc-600 tracking-widest">Languages</p>
                                            <p className="text-lg font-black text-white truncate">{formData.languages?.join(', ') || 'Not specified'}</p>
                                        </div>
                                    </div>

                                    <div className="pt-8 border-t border-white/5">
                                        <div className="flex items-center gap-4 text-zinc-400">
                                            <span className="material-symbols-outlined">bolt</span>
                                            <span className="text-sm font-bold uppercase tracking-widest">Booking: {formData.booking_policy}</span>
                                            <span className="material-symbols-outlined ml-4">history</span>
                                            <span className="text-sm font-bold uppercase tracking-widest">Cancellation: {formData.cancellationPolicy}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="p-8 rounded-[2rem] bg-white/[0.02] border border-white/5 flex items-center gap-4">
                                <span className="material-symbols-outlined text-white/40">info</span>
                                <p className="text-xs text-zinc-500 leading-relaxed font-bold uppercase tracking-widest italic text-center w-full">By publishing, you agree to our guide community standards and safety protocols.</p>
                            </div>
                        </motion.div>
                    )}

                    {/* STEP 5: AVAILABILITY */}
                    {step === 5 && (
                        <motion.div 
                            key="5-availability"
                            custom={direction}
                            initial={{ opacity: 0, x: direction * 50 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: direction * -50 }}
                            transition={{ type: "spring", stiffness: 300, damping: 30 }}
                        >
                            <AvailabilitySelector 
                                availableDates={(formData as any).availableDates || []}
                                onToggleDate={(dateStr) => {
                                    setFormData(prev => ({
                                        ...prev,
                                        availableDates: ((prev as any).availableDates || []).includes(dateStr)
                                            ? ((prev as any).availableDates || []).filter((d: string) => d !== dateStr)
                                            : [...((prev as any).availableDates || []), dateStr]
                                    } as any));
                                }}
                            />

                            {publishError && (
                                <div className="mt-8 p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-start gap-4 animate-in fade-in slide-in-from-top-2">
                                    <span className="material-symbols-outlined text-red-500 mt-0.5">error</span>
                                    <div className="flex-1">
                                        <p className="text-sm font-black uppercase tracking-widest text-red-500 mb-1">Publish Failed</p>
                                        <p className="text-xs text-red-400 font-medium leading-relaxed">{publishError}</p>
                                    </div>
                                    <button onClick={() => setPublishError(null)} className="text-red-500/50 hover:text-red-500">
                                        <span className="material-symbols-outlined text-sm">close</span>
                                    </button>
                                </div>
                            )}
                        </motion.div>
                    )}
                </AnimatePresence>
            </main>

            {/* FOOTER ACTIONS */}
            <div className="fixed bottom-0 left-0 right-0 p-6 pb-8 bg-[#0C0C0E] z-50">
                <div className="max-w-3xl mx-auto space-y-6">
                    {/* Progress Bar - Thin line */}
                    <div className="h-[2px] w-full bg-white/10 rounded-full overflow-hidden">
                        <div 
                            className="h-full bg-white transition-all duration-700 ease-in-out"
                            style={{ 
                                width: `${(((step - 1) * 20) + (subStep / (step === 1 ? 3 : step === 2 ? 6 : step === 3 ? 2 : step === 4 ? 4 : 1) * 20))}%` 
                            }}
                        ></div>
                    </div>

                    <div className="flex items-center justify-between px-2">
                        <div>
                            {(step > 1 || subStep > 1) && (
                                <button
                                    onClick={handleBackStep}
                                    className="text-sm font-bold text-white underline underline-offset-8 decoration-1 hover:text-zinc-300 transition-colors active:scale-95"
                                >
                                    Previous
                                </button>
                            )}
                        </div>
                        
                        <button
                            onClick={step === 5 ? handleFinalPublish : handleNext}
                            disabled={isSubmitting || (step === 2 && subStep === 1 && !formData.duration) || (step === 2 && subStep === 3 && !formData.itinerary?.start?.city) || (step === 2 && subStep === 4 && !formData.itinerary?.end?.city)}
                            className={`min-w-[120px] h-12 px-8 rounded-xl font-bold text-sm shadow-2xl active:scale-95 transition-all flex items-center justify-center gap-3 disabled:opacity-50 ${step === 5 ? 'bg-green-500 text-white shadow-green-500/20' : 'bg-white text-black shadow-white/10'}`}
                        >
                            {isSubmitting ? (
                                <div className="size-5 border-2 border-current/30 border-t-current rounded-full animate-spin"></div>
                            ) : (
                                <span>{step === 5 ? 'Publish' : 'Next'}</span>
                            )}
                        </button>
                    </div>
                </div>
            </div>

            {/* Full Screen Map Modal */}
            {isMapExpanded && (
                <div className="fixed inset-0 z-[9999] bg-black/90 backdrop-blur-sm flex flex-col animate-view-open">
                    <div className="flex-1 relative">
                        <MapContainer
                            center={formData.lat && formData.lng ? [formData.lat, formData.lng] : [41.7151, 44.8271]}
                            zoom={14}
                            style={{ height: '100%', width: '100%' }}
                            zoomControl={false}
                        >
                            <TileLayer
                                url="https://mt0.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}"
                                attribution='&copy; Google Maps'
                            />
                            <LocationPicker
                                position={formData.lat && formData.lng ? { lat: formData.lat, lng: formData.lng } : null}
                                onLocationSelect={async (lat, lng) => {
                                    setFormData(prev => ({ ...prev, lat, lng }));
                                    const { city, region } = await reverseGeocode(lat, lng);
                                    if (city || region) {
                                        setFormData(prev => ({ 
                                            ...prev, 
                                            city, 
                                            region
                                        }));
                                    }
                                }}
                            />
                            <MapInvalidator />
                        </MapContainer>

                        {/* Floating Back Button */}
                        <button
                            onClick={() => setIsMapExpanded(false)}
                            className="absolute top-6 left-4 z-[400] size-10 rounded-full bg-white shadow-xl flex items-center justify-center text-zinc-900 hover:bg-zinc-100 transition-colors"
                        >
                            <span className="material-symbols-outlined">arrow_back</span>
                        </button>

                        {/* Location Pinned Badge - Top Center */}
                        {formData.lat && (
                            <div className="absolute top-6 left-1/2 -translate-x-1/2 z-[400] bg-[#0C0C0E]/90 backdrop-blur-md border border-white/10 px-6 py-3 rounded-full shadow-2xl flex items-center gap-3">
                                <span className="material-symbols-outlined text-white">location_on</span>
                                <span className="text-sm font-bold text-white">Location Pinned</span>
                            </div>
                        )}

                        {/* Floating Done Button */}
                        <button
                            onClick={() => setIsMapExpanded(false)}
                            className="absolute bottom-8 right-6 z-[400] h-12 px-8 rounded-full bg-white text-black shadow-xl shadow-white/30 font-bold text-[15px] flex items-center gap-2 hover:scale-105 active:scale-95 transition-all"
                        >
                            Done
                        </button>
                    </div>
                </div>
            )}

            {/* ADD STOP FULL SCREEN OVERLAY */}
            <AnimatePresence>
                {isAddingStop && (
                    <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[1000] bg-zinc-950 overflow-y-auto"
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                            className="w-full min-h-screen px-8 pt-16 pb-32"
                        >
                            <div className="max-w-lg mx-auto space-y-12">
                                {/* QUESTION 1: WHERE? */}
                                {!(formData as any)._tempStop?.city ? (
                                    <div className="space-y-10">
                                        <div className="flex items-start justify-between">
                                            <div className="space-y-2">
                                                <h3 className="text-4xl font-black text-white tracking-tight">Where is this stop?</h3>
                                                <p className="text-zinc-500 text-lg">Select the region and city along your journey.</p>
                                            </div>
                                            <button 
                                                onClick={() => setIsAddingStop(false)} 
                                                className="p-2 -mr-2 text-zinc-600 hover:text-white transition-colors"
                                            >
                                                <span className="material-symbols-outlined text-3xl">close</span>
                                            </button>
                                        </div>
                                        
                                        <div className="relative">
                                            <AnimatePresence mode="wait">
                                                {!(formData as any)._tempStop?.region ? (
                                                    /* REGION LIST (Clean list with separators) */
                                                    <motion.div 
                                                        key="regions"
                                                        initial={{ opacity: 0, y: 20 }}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        exit={{ opacity: 0, y: -20 }}
                                                        className="divide-y divide-white/5"
                                                    >
                                                        {Object.keys(GEORGIA_REGIONS).map(region => (
                                                            <button
                                                                key={region}
                                                                onClick={() => {
                                                                    setFormData(prev => ({
                                                                        ...prev,
                                                                        _tempStop: { ...(prev as any)._tempStop, region }
                                                                    }));
                                                                }}
                                                                className="w-full flex items-center justify-between py-6 group transition-all text-left"
                                                            >
                                                                <span className="text-2xl font-bold text-zinc-500 group-hover:text-white transition-colors">{region}</span>
                                                                <span className="material-symbols-outlined text-zinc-800 group-hover:text-white transition-all text-sm">chevron_right</span>
                                                            </button>
                                                        ))}
                                                    </motion.div>
                                                ) : (
                                                    /* CITY LIST (Clean list with separators) */
                                                    <motion.div 
                                                        key="cities"
                                                        initial={{ opacity: 0, y: 20 }}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        exit={{ opacity: 0, y: -20 }}
                                                        className="space-y-12"
                                                    >
                                                        <button 
                                                            onClick={() => setFormData(prev => ({ ...prev, _tempStop: { ...(prev as any)._tempStop, region: '' } }))}
                                                            className="flex items-center gap-3 text-zinc-500 hover:text-white transition-colors group"
                                                        >
                                                            <span className="material-symbols-outlined text-lg group-hover:-translate-x-1 transition-transform">arrow_back</span>
                                                            <span className="text-sm font-black uppercase tracking-widest">{ (formData as any)._tempStop.region } · Back to Regions</span>
                                                        </button>
                                                        
                                                        <div className="divide-y divide-white/5">
                                                            {GEORGIA_REGIONS[(formData as any)._tempStop.region as keyof typeof GEORGIA_REGIONS].map(city => (
                                                                <button
                                                                    key={city}
                                                                    onClick={() => {
                                                                        setFormData(prev => ({
                                                                            ...prev,
                                                                            _tempStop: { ...(prev as any)._tempStop, city }
                                                                        }));
                                                                    }}
                                                                    className="w-full flex items-center justify-between py-6 group transition-all text-left"
                                                                >
                                                                    <span className="text-2xl font-bold text-zinc-500 group-hover:text-white transition-colors">{city}</span>
                                                                    <span className="material-symbols-outlined text-zinc-800 group-hover:text-white transition-all text-sm">add</span>
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </motion.div>
                                                )}
                                            </AnimatePresence>
                                        </div>
                                    </div>
                                ) : (
                                    /* QUESTION 2: WHAT? */
                                    <div className="space-y-16 animate-in fade-in slide-in-from-bottom-6 duration-700">
                                        <div className="flex items-start justify-between gap-8">
                                            <div className="space-y-4">
                                                <h3 className="text-3xl font-black text-white tracking-tight">What will happen in {(formData as any)._tempStop.city}?</h3>
                                                <p className="text-zinc-500 text-lg font-medium max-w-md">Describe the unique experience or highlight that awaits your guests at this stop.</p>
                                            </div>
                                            <button 
                                                onClick={() => setIsAddingStop(false)} 
                                                className="p-2 text-zinc-600 hover:text-white transition-colors"
                                            >
                                                <span className="material-symbols-outlined text-3xl">close</span>
                                            </button>
                                        </div>

                                        <div className="space-y-12">
                                            <div className="relative group">
                                                <textarea 
                                                    autoFocus
                                                    rows={4}
                                                    value={(formData as any)._tempStop.description}
                                                    onChange={e => setFormData(prev => ({
                                                        ...prev,
                                                        _tempStop: { ...(prev as any)._tempStop, description: e.target.value }
                                                    }))}
                                                    placeholder="e.g. Traditional wine tasting in a local family cellar..."
                                                    className="w-full bg-transparent rounded-3xl p-8 text-2xl font-bold text-white outline-none transition-all placeholder:text-zinc-900 leading-tight resize-none border border-white/10 focus:border-white/30"
                                                />
                                            </div>

                                            <div className="flex flex-col gap-4">
                                                <button 
                                                    onClick={() => {
                                                        const stops = [...(formData.itinerary?.stops || []), (formData as any)._tempStop];
                                                        setFormData(prev => {
                                                            const { _tempStop, ...rest } = prev as any;
                                                            return { ...rest, itinerary: { ...prev.itinerary, stops } };
                                                        });
                                                        setIsAddingStop(false);
                                                    }}
                                                    className="w-full py-6 rounded-2xl bg-white text-black text-xs font-black uppercase tracking-[0.3em] hover:bg-zinc-200 transition-all shadow-2xl active:scale-[0.98]"
                                                >
                                                    Save Stop
                                                </button>
                                                <button 
                                                    onClick={() => setFormData(prev => ({
                                                        ...prev,
                                                        _tempStop: { ...(prev as any)._tempStop, city: '' }
                                                    }))}
                                                    className="w-full py-4 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-600 hover:text-zinc-400 transition-colors text-center"
                                                >
                                                    Back to cities
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default CreateTourWizard;