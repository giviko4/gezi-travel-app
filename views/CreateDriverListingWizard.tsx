import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { X, ChevronLeft, ChevronRight, Upload, Car as CarLucide, MapPin, Users, Briefcase, Check } from 'lucide-react';
import { Car, Jeep, Van, CarProfile, WifiHigh, PintGlass, PawPrint, Baby, UmbrellaSimple, SuitcaseRolling, Calendar as CalendarIcon, Clock as ClockIcon } from '@phosphor-icons/react';
import { 
    format, 
    addMonths, 
    subMonths, 
    startOfMonth, 
    endOfMonth, 
    startOfWeek, 
    endOfWeek, 
    isSameMonth, 
    isSameDay, 
    eachDayOfInterval, 
    isBefore, 
    startOfToday 
} from 'date-fns';
import { GEORGIA_REGIONS } from '../constants';
import { supabase } from '../supabase';
import { TransportListing } from '../types';
import { uploadImageToStorage } from '../services/imageUtils';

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
                const MAX_DIMENSION = 1200;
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
                resolve(canvas.toDataURL('image/jpeg', 0.65));
            };
        };
    });
};

interface CreateDriverListingWizardProps {
    onClose: () => void;
    onSuccess: () => void;
    driverId: string;
    existingListing?: TransportListing;
}

const CreateDriverListingWizard: React.FC<CreateDriverListingWizardProps> = ({ onClose, onSuccess, driverId, existingListing }) => {
    const [step, setStep] = useState(1);
    const [isLoading, setIsLoading] = useState(false);
    const [currentMonth, setCurrentMonth] = useState(new Date());
    const [uploadType, setUploadType] = useState<'main_image' | 'cabin_comfort' | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [formData, setFormData] = useState<any>(() => {
        if (existingListing) {
            const backup = (existingListing as any).tasting_flight && typeof (existingListing as any).tasting_flight === 'object'
                ? (existingListing as any).tasting_flight
                : {};
            const fullListing = {
                ...existingListing,
                ...backup
            };
            return {
                ...fullListing,
                main_image: fullListing.main_image || fullListing.photos?.[0] || fullListing.image || '',
                gallery: fullListing.gallery || fullListing.photos || [],
                cancellation_policy: fullListing.cancellation_policy || 'Flexible',
                agreed_to_cancel_policy: !!fullListing.cancellation_policy,
                availability_data: fullListing.availability_data || {
                    available_daily: true,
                    manual_available_dates: [],
                    shift_start: '08:00',
                    shift_end: '22:00'
                }
            };
        }
        return {
            vehicle_type: 'Sedan',
            vehicle_make: '',
            vehicle_model: '',
            vehicle_year: '',
            title: '',
            description: '',
            amenities: [],
            pricing: { base_price: 0, extra_stop_price: 0, waiting_price_15min: 0, night_surcharge: 0 },
            photos: ['', '', '', ''],
            main_image: '',
            gallery: [],
            capacity_pax: 4,
            region: '',
            city: '',
            cancellation_policy: 'Flexible',
            agreed_to_cancel_policy: false,
            availability_data: {
                available_daily: true,
                manual_available_dates: [],
                shift_start: '08:00',
                shift_end: '22:00'
            }
        };
    });

    const toggleAmenity = (amenity: string) => {
        setFormData((prev: any) => ({
            ...prev,
            amenities: prev.amenities?.includes(amenity) 
                ? prev.amenities.filter((a: string) => a !== amenity)
                : [...(prev.amenities || []), amenity]
        }));
    };

    const handleNext = () => {
        if (step === 6 && !formData.agreed_to_cancel_policy) {
            toast.error('გთხოვთ დაეთანხმოთ გაუქმების წესებს');
            return;
        }
        if (step < 6) setStep(step + 1);
        else handleSubmit();
    };

    const handleBack = () => {
        if (step > 1) setStep(step - 1);
        else onClose();
    };

    const handleSubmit = async () => {
        setIsLoading(true);
        try {
            const listingTitle = formData.title || `${formData.vehicle_make || ''} ${formData.vehicle_model || ''}`.trim() || 'Transport Listing';
            
            const payload = {
                guide_id: driverId,
                title: listingTitle,
                description: formData.description || '',
                price: Number(formData.pricing?.base_price || 0),
                status: 'published',
                max_participants: Number(formData.capacity_pax || 4),
                image: formData.main_image || formData.photos?.[0] || '',
                vehicle_type: formData.vehicle_type,
                vehicle_model: formData.vehicle_model,
                vehicle_description: formData.description || '',
                city: formData.city || '',
                region: formData.region || '',
                category: 'Transport',
                listing_category: 'Transport',
                cancellation_policy: formData.cancellation_policy,
                luggage_quantity: Number(formData.capacity_luggage || 0),
                availability_data: formData.availability_data,
                tasting_flight: formData
            };
            
            let queryError = null;
            if (existingListing && existingListing.id) {
                const { error } = await supabase
                    .from('tours')
                    .update(payload)
                    .eq('id', existingListing.id);
                queryError = error;
            } else {
                const { error } = await supabase
                    .from('tours')
                    .insert([payload]);
                queryError = error;
            }
            
            if (queryError) {
                console.error("Error saving listing:", queryError);
                throw queryError;
            }
            
            toast.success(existingListing ? 'განცხადება წარმატებით განახლდა!' : 'განცხადება წარმატებით გამოქვეყნდა!');
            onSuccess();
        } catch (err: any) {
            console.error("Error saving listing:", err);
            toast.error(`შეცდომა განცხადების შენახვისას: ${err.message || err.details || 'Unknown error'}`);
        } finally {
            setIsLoading(false);
        }
    };

    const handleImageUpload = (type: 'main_image' | 'cabin_comfort') => {
        setUploadType(type);
        fileInputRef.current?.click();
    };

    const handleRemoveImage = (type: 'main_image' | 'cabin_comfort', e: React.MouseEvent) => {
        e.stopPropagation();
        setFormData((prev: any) => {
            if (type === 'main_image') {
                const newPhotos = [...(prev.photos || ['', '', '', ''])];
                newPhotos[0] = '';
                return {
                    ...prev,
                    main_image: '',
                    photos: newPhotos
                };
            } else {
                const newGallery = [...(prev.gallery || [])];
                newGallery[0] = '';
                
                const newPhotos = [...(prev.photos || ['', '', '', ''])];
                newPhotos[1] = '';
                return {
                    ...prev,
                    gallery: newGallery,
                    photos: newPhotos
                };
            }
        });
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !uploadType) return;

        setIsLoading(true);
        try {
            const uploadedUrl = await uploadImageToStorage(file, 'transport', driverId, 1200, 0.75);
            setFormData((prev: any) => {
                if (uploadType === 'main_image') {
                    const newPhotos = [...(prev.photos || ['', '', '', ''])];
                    newPhotos[0] = uploadedUrl;
                    return {
                        ...prev,
                        main_image: uploadedUrl,
                        photos: newPhotos
                    };
                } else {
                    const newGallery = [...(prev.gallery || [])];
                    newGallery[0] = uploadedUrl;
                    
                    const newPhotos = [...(prev.photos || ['', '', '', ''])];
                    newPhotos[1] = uploadedUrl;
                    return {
                        ...prev,
                        gallery: newGallery,
                        photos: newPhotos
                    };
                }
            });
            setIsLoading(false);
            setUploadType(null);
        } catch (err) {
            console.error("Error processing image:", err);
            setIsLoading(false);
            setUploadType(null);
        }
    };

    return (
        <div className="fixed inset-0 bg-[#0a0a0a] z-[200] flex flex-col animate-view-open">
            {/* Minimal Header with Close */}
            <div className="absolute top-0 left-0 right-0 p-6 flex justify-between items-center z-10">
                <button onClick={handleBack} className="size-10 rounded-full bg-white/5 flex items-center justify-center text-white hover:bg-white/10 transition-colors">
                    <ChevronLeft strokeWidth={2.5} />
                </button>
                <button onClick={onClose} className="size-10 rounded-full bg-white/5 flex items-center justify-center text-white hover:bg-white/10 transition-colors">
                    <X strokeWidth={2.5} />
                </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 pt-24 pb-[320px]">
                <div className="max-w-xl mx-auto">
                    <AnimatePresence mode="wait">
                        {step === 1 && (
                            <motion.div 
                                key="step1"
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -20 }}
                                className="space-y-12"
                            >
                                <div className="space-y-4">
                                    <h2 className="text-3xl font-black text-white leading-tight tracking-tight">Vehicle Details</h2>
                                </div>

                                <div className="space-y-6">
                                    <div className="space-y-4">
                                        <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">Vehicle Category</label>
                                        <div className="grid grid-cols-2 gap-3">
                                            {[
                                                { type: 'Sedan', icon: CarProfile },
                                                { type: 'SUV', icon: Jeep },
                                                { type: 'Minivan', icon: Car },
                                                { type: 'Van', icon: Van }
                                            ].map(({ type, icon: IconComponent }) => {
                                                const isSelected = formData.vehicle_type === type;
                                                return (
                                                    <button
                                                        key={type}
                                                        onClick={() => {
                                                            const maxLimit = type === 'Van' ? 16 : (type === 'Minivan' ? 7 : 4);
                                                            setFormData(prev => ({
                                                                ...prev,
                                                                vehicle_type: type as any,
                                                                capacity_pax: Math.min(prev.capacity_pax || 4, maxLimit)
                                                            }));
                                                        }}
                                                        className={`py-[19px] px-6 rounded-[10px] border-2 transition-all flex flex-row items-center justify-start gap-4 group ${
                                                            isSelected 
                                                            ? 'bg-transparent border-white text-white shadow-xl shadow-white/5' 
                                                            : 'bg-transparent border-white/5 text-zinc-500 hover:border-white/10 hover:text-zinc-300'
                                                        }`}
                                                    >
                                                        <IconComponent className={`size-6 shrink-0 transition-colors ${isSelected ? 'text-white' : 'text-zinc-500 group-hover:text-white'}`} weight="fill" />
                                                        <span className={`font-black text-sm tracking-tight text-left ${isSelected ? 'text-white' : 'text-zinc-500'}`}>{type}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">Vehicle Brand</label>
                                        <input 
                                            value={formData.vehicle_make}
                                            onChange={e => setFormData({...formData, vehicle_make: e.target.value})}
                                            placeholder="e.g. Mercedes-Benz"
                                            autoFocus
                                            className="w-full h-16 bg-transparent border-2 border-white/10 focus:border-white/30 rounded-2xl px-6 text-xl font-bold text-white outline-none transition-all shadow-xl placeholder:text-zinc-800"
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">Model Name</label>
                                        <input 
                                            value={formData.vehicle_model}
                                            onChange={e => setFormData({...formData, vehicle_model: e.target.value})}
                                            placeholder="e.g. V-Class"
                                            className="w-full h-16 bg-transparent border-2 border-white/10 focus:border-white/30 rounded-2xl px-6 text-xl font-bold text-white outline-none transition-all shadow-xl placeholder:text-zinc-800"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">Licence Plate</label>
                                        <input 
                                            value={formData.vehicle_year}
                                            onChange={e => setFormData({...formData, vehicle_year: e.target.value})}
                                            placeholder="AA-000-XX"
                                            className="w-full h-16 bg-transparent border-2 border-white/10 focus:border-white/30 rounded-2xl px-6 text-xl font-bold text-white outline-none transition-all shadow-xl placeholder:text-zinc-800 uppercase"
                                        />
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {step === 2 && (
                            <motion.div 
                                key="step2"
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -20 }}
                                className="space-y-8"
                            >
                                <div className="space-y-3">
                                    <h2 className="text-3xl font-black text-white leading-tight tracking-tight">Vehicle Amenities</h2>
                                </div>

                                <div className="space-y-8">
                                    {[
                                        {
                                            title: 'VEHICLE HIGHLIGHTS',
                                            items: [
                                                { id: 'Panoramic Roof', label: 'Panoramic Roof', icon: 'wb_sunny' },
                                                { id: 'Leather Interior', label: 'Leather Interior', icon: 'airline_seat_recline_extra' },
                                                { id: 'Large Trunk Space', label: 'Large Trunk Space', icon: SuitcaseRolling },
                                            ],
                                        },
                                        {
                                            title: 'IN-CAR AMENITIES',
                                            items: [
                                                { id: 'Wi-Fi', label: 'Free Wi-Fi', icon: WifiHigh },
                                                { id: 'AC', label: 'Air Conditioning', icon: 'air' },
                                                { id: 'Water', label: 'Bottled Water', icon: PintGlass },
                                            ],
                                        },
                                        {
                                            title: 'PROFESSIONAL SERVICE',
                                            items: [
                                                { id: 'English Speaking', label: 'English Speaking', icon: 'translate' },
                                                { id: 'Luggage Assistance', label: 'Luggage Assistance', icon: 'front_loader' },
                                                { id: 'Umbrella Available', label: 'Umbrella Available', icon: UmbrellaSimple },
                                                { id: 'Child Seat', label: 'Child Safety Seat', icon: Baby },
                                                { id: 'Pet Friendly', label: 'Pet Friendly', icon: PawPrint },
                                            ],
                                        }
                                    ].map(group => (
                                        <div key={group.title} className="space-y-1">
                                            <h3 className="text-[10px] font-black tracking-[0.2em] text-[#888888] uppercase mb-2">
                                                {group.title}
                                            </h3>
                                            <div className="divide-y divide-white/5">
                                                {group.items.map(item => {
                                                    const isSelected = formData.amenities?.includes(item.id);
                                                    return (
                                                        <button 
                                                            key={item.id} 
                                                            type="button"
                                                            onClick={() => toggleAmenity(item.id)}
                                                            className="w-full flex items-center justify-between py-3 cursor-pointer group focus:outline-none text-left"
                                                        >
                                                            <div className="flex items-center gap-4">
                                                                {typeof item.icon === 'string' ? (
                                                                    <span 
                                                                        className={`material-symbols-outlined text-xl transition-colors ${isSelected ? 'text-white' : 'text-[#555555] group-hover:text-[#cccccc]'}`}
                                                                        style={{ fontVariationSettings: "'wght' 200" }}
                                                                    >
                                                                        {item.icon}
                                                                    </span>
                                                                ) : (
                                                                    (() => {
                                                                        const IconComp = item.icon;
                                                                        return <IconComp size={20} className={`transition-colors ${isSelected ? 'text-white' : 'text-[#555555] group-hover:text-[#cccccc]'}`} />;
                                                                    })()
                                                                )}
                                                                <span className={`text-sm font-semibold tracking-tight transition-colors ${isSelected ? 'text-white' : 'text-[#888888] group-hover:text-white'}`}>
                                                                    {item.label}
                                                                </span>
                                                            </div>
                                                            <div className={`w-[21px] h-[21px] rounded-[4px] border transition-all flex items-center justify-center ${isSelected ? 'bg-white border-white text-black' : 'bg-transparent border-neutral-700 group-hover:border-neutral-500'}`}>
                                                                {isSelected && (
                                                                    <span className="material-symbols-outlined text-[13px] font-black text-black">check</span>
                                                                )}
                                                            </div>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </motion.div>
                        )}

                        {step === 3 && (
                            <motion.div 
                                key="step3"
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -20 }}
                                className="space-y-12"
                            >
                                <div className="space-y-4">
                                    <h2 className="text-3xl font-black text-white leading-tight tracking-tight">Rates & Capacity</h2>
                                    <p className="text-zinc-500 font-medium text-lg italic">Set your prices and passenger limit.</p>
                                </div>

                                <div className="space-y-8">
                                    <div className="space-y-2">
                                        <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">Base Price per Transfer (GEL)</label>
                                        <div className="relative">
                                            <span className="absolute left-5 top-1/2 -translate-y-1/2 text-white/20 font-black text-xl">₾</span>
                                            <input 
                                                type="number"
                                                value={formData.pricing?.base_price || ''}
                                                onChange={e => setFormData({...formData, pricing: {...formData.pricing, base_price: Number(e.target.value)}})}
                                                placeholder="0.00"
                                                className="w-full h-14 bg-transparent border-2 border-white/10 focus:border-white/30 rounded-xl pl-12 pr-6 text-2xl font-black text-white outline-none transition-all shadow-xl placeholder:text-zinc-900"
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-4">
                                        <label className="text-[11px] font-black uppercase tracking-widest text-[#888888] ml-1">Max Capacity</label>
                                        <div className="flex flex-col items-center justify-center p-8 border border-white/5 bg-transparent rounded-3xl">
                                            <div className="flex items-center gap-12">
                                                <button
                                                    type="button"
                                                    disabled={(formData.capacity_pax || 1) <= 1}
                                                    onClick={() => setFormData(prev => ({ ...prev, capacity_pax: Math.max(1, (prev.capacity_pax || 1) - 1) }))}
                                                    className="w-14 h-14 rounded-full border border-white/20 flex items-center justify-center text-white text-xl transition-all duration-150 hover:bg-white/5 active:bg-white active:text-black active:border-white disabled:opacity-20 disabled:pointer-events-none cursor-pointer"
                                                >
                                                    –
                                                </button>
                                                
                                                <span className="text-6xl font-black text-white tracking-tight tabular-nums select-none min-w-[3rem] text-center">
                                                    {formData.capacity_pax || 4}
                                                </span>

                                                <button
                                                    type="button"
                                                    disabled={(formData.capacity_pax || 1) >= (formData.vehicle_type === 'Van' ? 16 : (formData.vehicle_type === 'Minivan' ? 7 : 4))}
                                                    onClick={() => setFormData(prev => ({ 
                                                        ...prev, 
                                                        capacity_pax: Math.min(
                                                            formData.vehicle_type === 'Van' ? 16 : (formData.vehicle_type === 'Minivan' ? 7 : 4), 
                                                            (prev.capacity_pax || 4) + 1
                                                        ) 
                                                    }))}
                                                    className="w-14 h-14 rounded-full border border-white/20 flex items-center justify-center text-white text-xl transition-all duration-150 hover:bg-white/5 active:bg-white active:text-black active:border-white disabled:opacity-20 disabled:pointer-events-none cursor-pointer"
                                                >
                                                    +
                                                </button>
                                            </div>
                                            <span className="text-[11px] font-black tracking-[0.2em] text-[#888888] uppercase mt-4">
                                                Max Passengers
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {step === 4 && (
                            <motion.div 
                                key="step4"
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -20 }}
                                className="space-y-12"
                            >
                                <div className="space-y-4">
                                    <h2 className="text-3xl font-black text-white leading-tight tracking-tight">Final Details</h2>
                                    <p className="text-zinc-500 font-medium text-lg italic">Photos and operating area.</p>
                                </div>

                                <div className="space-y-10">
                                    <div className="grid grid-cols-2 gap-4">
                                        {/* Card A: Vehicle Exterior */}
                                        <div 
                                            onClick={() => handleImageUpload('main_image')}
                                            className="relative aspect-[4/3] bg-transparent rounded-[32px] border border-dashed border-white/20 hover:border-white/40 transition-all cursor-pointer overflow-hidden flex flex-col items-center justify-center p-6 text-center select-none shadow-2xl group"
                                        >
                                            {formData.main_image ? (
                                                <>
                                                    <img src={formData.main_image} className="absolute inset-0 w-full h-full object-cover rounded-[32px]" alt="Vehicle Exterior" />
                                                    <button
                                                        type="button"
                                                        onClick={(e) => handleRemoveImage('main_image', e)}
                                                        className="absolute top-4 right-4 size-8 rounded-full bg-neutral-900/80 border border-white/20 hover:bg-white hover:text-black flex items-center justify-center text-white transition-colors z-10"
                                                    >
                                                        <X className="size-4" />
                                                    </button>
                                                </>
                                            ) : (
                                                <div className="flex flex-col items-center gap-2">
                                                    <span className="material-symbols-outlined text-4xl text-white font-extralight tracking-normal" style={{ fontVariationSettings: "'wght' 100" }}>
                                                        directions_car
                                                    </span>
                                                    <span className="text-[11px] font-black tracking-[0.2em] text-white uppercase mt-1">VEHICLE EXTERIOR</span>
                                                    <span className="text-[9px] font-medium text-[#888888] max-w-[140px] leading-tight">Show the make, model, and condition.</span>
                                                </div>
                                            )}
                                        </div>

                                        {/* Card B: Interior Cabin */}
                                        <div 
                                            onClick={() => handleImageUpload('cabin_comfort')}
                                            className="relative aspect-[4/3] bg-transparent rounded-[32px] border border-dashed border-white/20 hover:border-white/40 transition-all cursor-pointer overflow-hidden flex flex-col items-center justify-center p-6 text-center select-none shadow-2xl group"
                                        >
                                            {formData.gallery?.[0] ? (
                                                <>
                                                    <img src={formData.gallery[0]} className="absolute inset-0 w-full h-full object-cover rounded-[32px]" alt="Interior Cabin" />
                                                    <button
                                                        type="button"
                                                        onClick={(e) => handleRemoveImage('cabin_comfort', e)}
                                                        className="absolute top-4 right-4 size-8 rounded-full bg-neutral-900/80 border border-white/20 hover:bg-white hover:text-black flex items-center justify-center text-white transition-colors z-10"
                                                    >
                                                        <X className="size-4" />
                                                    </button>
                                                </>
                                            ) : (
                                                <div className="flex flex-col items-center gap-2">
                                                    <span className="material-symbols-outlined text-4xl text-white font-extralight tracking-normal" style={{ fontVariationSettings: "'wght' 100" }}>
                                                        airline_seat_recline_extra
                                                    </span>
                                                    <span className="text-[11px] font-black tracking-[0.2em] text-white uppercase mt-1">INTERIOR CABIN</span>
                                                    <span className="text-[9px] font-medium text-[#888888] max-w-[140px] leading-tight">Focus on cleanliness and passenger comfort.</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileChange} accept="image/*" />

                                    <div className="space-y-6">
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-2">
                                                <label className="text-[11px] font-black uppercase tracking-widest text-[#888888] ml-1">Primary Region</label>
                                                <div className="relative">
                                                    <select
                                                        value={formData.region || ''}
                                                        onChange={e => {
                                                            const newRegion = e.target.value;
                                                            const defaultCity = GEORGIA_REGIONS[newRegion]?.[0] || '';
                                                            setFormData(prev => ({ ...prev, region: newRegion, city: defaultCity }));
                                                        }}
                                                        className="w-full h-14 bg-transparent border border-white/10 hover:border-white/20 focus:border-white/30 text-white rounded-xl px-5 text-sm font-semibold outline-none cursor-pointer appearance-none transition-all"
                                                    >
                                                        <option value="" disabled className="bg-[#0a0a0a] text-[#555]">Select Region</option>
                                                        {Object.keys(GEORGIA_REGIONS).map(region => (
                                                            <option key={region} value={region} className="bg-[#0a0a0a] text-white">{region}</option>
                                                        ))}
                                                    </select>
                                                    <div className="absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none text-zinc-500">
                                                        <span className="material-symbols-outlined text-lg">expand_more</span>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="space-y-2">
                                                <label className="text-[11px] font-black uppercase tracking-widest text-[#888888] ml-1">City Hub</label>
                                                <div className="relative">
                                                    <select
                                                        value={formData.city || ''}
                                                        onChange={e => setFormData(prev => ({ ...prev, city: e.target.value }))}
                                                        disabled={!formData.region}
                                                        className="w-full h-14 bg-transparent border border-white/10 hover:border-white/20 focus:border-white/30 text-white rounded-xl px-5 text-sm font-semibold outline-none cursor-pointer appearance-none transition-all disabled:opacity-20 disabled:cursor-not-allowed"
                                                    >
                                                        <option value="" disabled className="bg-[#0a0a0a] text-[#555]">Select City</option>
                                                        {formData.region && GEORGIA_REGIONS[formData.region]?.map(city => (
                                                            <option key={city} value={city} className="bg-[#0a0a0a] text-white">{city}</option>
                                                        ))}
                                                    </select>
                                                    <div className="absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none text-zinc-500">
                                                        <span className="material-symbols-outlined text-lg">expand_more</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-[11px] font-black uppercase tracking-widest text-[#888888] ml-1">About Your Service</label>
                                            <textarea 
                                                className="w-full h-40 bg-transparent border-2 border-white/10 rounded-3xl p-6 text-lg font-medium text-white outline-none focus:border-white/30 transition-all resize-none leading-relaxed placeholder:text-zinc-800" 
                                                placeholder="Introduce yourself to passengers..." 
                                                value={formData.description}
                                                onChange={e => setFormData({...formData, description: e.target.value})}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {step === 5 && (
                            <motion.div 
                                key="step5"
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -20 }}
                                className="space-y-10"
                            >
                                <div className="space-y-3">
                                    <h2 className="text-3xl font-black text-white leading-tight tracking-tight">Driving Schedule</h2>
                                    <p className="text-zinc-500 font-medium text-lg italic">Set your availability and work hours.</p>
                                </div>

                                <div className="space-y-8">
                                    {/* Available Daily Toggle */}
                                    <div className="flex items-center justify-between p-6 bg-white/5 rounded-3xl border border-white/5">
                                        <div className="space-y-1">
                                            <h3 className="text-lg font-bold text-white">Available Daily</h3>
                                            <p className="text-xs text-zinc-500 font-medium leading-relaxed">
                                                Automatically mark all future dates as available.
                                            </p>
                                        </div>
                                        <button 
                                            onClick={() => setFormData(prev => ({
                                                ...prev,
                                                availability_data: {
                                                    ...prev.availability_data,
                                                    available_daily: !prev.availability_data.available_daily
                                                }
                                            }))}
                                            className={`relative w-14 h-8 rounded-full transition-colors duration-200 outline-none ${formData.availability_data.available_daily ? 'bg-white' : 'bg-zinc-800'}`}
                                        >
                                            <div className={`absolute top-1 left-1 size-6 rounded-full transition-transform duration-200 ${formData.availability_data.available_daily ? 'translate-x-6 bg-black' : 'translate-x-0 bg-zinc-500'}`} />
                                        </button>
                                    </div>

                                    {/* Manual Mode Calendar */}
                                    {!formData.availability_data.available_daily && (
                                        <motion.div 
                                            initial={{ opacity: 0, height: 0 }}
                                            animate={{ opacity: 1, height: 'auto' }}
                                            className="space-y-4"
                                        >
                                            <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">Manual Date Selection</label>
                                            <div className="bg-white/5 rounded-[40px] p-6 border border-white/5">
                                                {/* Simple Calendar Builder */}
                                                <div className="flex items-center justify-between mb-4 px-2">
                                                    <h3 className="text-sm font-black text-white uppercase tracking-widest">
                                                        {format(currentMonth, 'MMMM yyyy')}
                                                    </h3>
                                                    <div className="flex gap-1">
                                                        <button 
                                                            onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
                                                            className="size-8 rounded-full flex items-center justify-center text-zinc-500 hover:bg-white/10"
                                                        >
                                                            <ChevronLeft size={18} />
                                                        </button>
                                                        <button 
                                                            onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                                                            className="size-8 rounded-full flex items-center justify-center text-zinc-500 hover:bg-white/10"
                                                        >
                                                            <ChevronRight size={18} />
                                                        </button>
                                                    </div>
                                                </div>
                                                
                                                <div className="grid grid-cols-7 mb-2">
                                                    {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(day => (
                                                        <div key={day} className="text-center text-[10px] font-black text-zinc-500 uppercase">{day}</div>
                                                    ))}
                                                </div>

                                                <div className="grid grid-cols-7 gap-y-1">
                                                    {(() => {
                                                        const monthStart = startOfMonth(currentMonth);
                                                        const monthEnd = endOfMonth(monthStart);
                                                        const startDateRange = startOfWeek(monthStart);
                                                        const endDateRange = endOfWeek(monthEnd);
                                                        const calendarDays = eachDayOfInterval({ start: startDateRange, end: endDateRange });
                                                        const today = startOfToday();

                                                        return calendarDays.map((day, i) => {
                                                            const dateStr = format(day, 'yyyy-MM-dd');
                                                            const isAvailable = formData.availability_data.manual_available_dates?.includes(dateStr);
                                                            const isPast = isBefore(day, today);
                                                            const isCurrentMonth = isSameMonth(day, monthStart);

                                                            return (
                                                                <div
                                                                    key={i}
                                                                    onClick={() => {
                                                                        if (isPast) return;
                                                                        setFormData(prev => {
                                                                            const dates = [...(prev.availability_data.manual_available_dates || [])];
                                                                            if (dates.includes(dateStr)) {
                                                                                return {
                                                                                    ...prev,
                                                                                    availability_data: {
                                                                                        ...prev.availability_data,
                                                                                        manual_available_dates: dates.filter(d => d !== dateStr)
                                                                                    }
                                                                                };
                                                                            } else {
                                                                                return {
                                                                                    ...prev,
                                                                                    availability_data: {
                                                                                        ...prev.availability_data,
                                                                                        manual_available_dates: [...dates, dateStr]
                                                                                    }
                                                                                };
                                                                            }
                                                                        });
                                                                    }}
                                                                    className={`relative h-10 flex items-center justify-center cursor-pointer text-xs font-bold transition-all rounded-full
                                                                        ${!isCurrentMonth ? 'text-zinc-800' : ''}
                                                                        ${isPast ? 'text-zinc-800 cursor-not-allowed' : 'text-zinc-500'}
                                                                        ${isAvailable ? 'bg-white text-black ring-2 ring-white/50 z-10' : ''}
                                                                        ${isSameDay(day, today) && !isAvailable ? 'border border-white/20' : ''}
                                                                    `}
                                                                >
                                                                    {format(day, 'd')}
                                                                </div>
                                                            );
                                                        });
                                                    })()}
                                                </div>
                                            </div>
                                        </motion.div>
                                    )}

                                    {/* Service Window */}
                                    <div className="space-y-4">
                                        <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">Service Window (Shift Time)</label>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="bg-white/5 rounded-3xl p-5 border border-white/5 group transition-colors hover:border-white/20">
                                                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest block mb-2">Start of Shift</label>
                                                <div className="relative">
                                                    <ClockIcon className="absolute left-0 top-1/2 -translate-y-1/2 size-5 text-white" />
                                                    <input 
                                                        type="time"
                                                        value={formData.availability_data.shift_start}
                                                        onChange={e => setFormData(prev => ({
                                                            ...prev,
                                                            availability_data: {
                                                                ...prev.availability_data,
                                                                shift_start: e.target.value
                                                            }
                                                        }))}
                                                        className="w-full bg-transparent border-none text-xl font-black text-white pl-8 outline-none [color-scheme:dark]"
                                                    />
                                                </div>
                                            </div>
                                            <div className="bg-white/5 rounded-3xl p-5 border border-white/5 group transition-colors hover:border-white/20">
                                                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest block mb-2">End of Shift</label>
                                                <div className="relative">
                                                    <ClockIcon className="absolute left-0 top-1/2 -translate-y-1/2 size-5 text-white" />
                                                    <input 
                                                        type="time"
                                                        value={formData.availability_data.shift_end}
                                                        onChange={e => setFormData(prev => ({
                                                            ...prev,
                                                            availability_data: {
                                                                ...prev.availability_data,
                                                                shift_end: e.target.value
                                                            }
                                                        }))}
                                                        className="w-full bg-transparent border-none text-xl font-black text-white pl-8 outline-none [color-scheme:dark]"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {step === 6 && (
                            <motion.div 
                                key="step6"
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -20 }}
                                className="space-y-12"
                            >
                                <div className="space-y-4">
                                    <h2 className="text-3xl font-black text-white leading-tight tracking-tight">Cancellation Policy</h2>
                                    <p className="text-zinc-500 font-medium text-lg">Select how you handle cancellations.</p>
                                </div>

                                <div className="space-y-0">
                                    {[
                                        { 
                                            id: 'Flexible', 
                                            label: 'Flexible', 
                                            sub: 'Full refund up to 24 hours before the ride. Ideal for airport transfers.' 
                                        },
                                        { 
                                            id: 'Moderate', 
                                            label: 'Moderate', 
                                            sub: 'Full refund up to 48 hours before start. Recommended for city-to-city trips.' 
                                        },
                                        { 
                                            id: 'Strict', 
                                            label: 'Strict', 
                                            sub: 'Full refund only if cancelled 5 days before. Best for multi-day private bookings.' 
                                        }
                                    ].map((policy, index, array) => {
                                        const isSelected = formData.cancellation_policy === policy.id;
                                        return (
                                            <div key={policy.id}>
                                                <button
                                                    onClick={() => setFormData({...formData, cancellation_policy: policy.id})}
                                                    className="w-full py-6 flex items-center justify-between group transition-all text-left"
                                                >
                                                    <div className="space-y-1 flex-1 pr-6">
                                                        <span className={`text-xl font-bold block transition-colors ${isSelected ? 'text-white' : 'text-zinc-400 group-hover:text-zinc-200'}`}>
                                                            {policy.label}
                                                        </span>
                                                        <p className={`text-xs font-medium leading-relaxed transition-colors ${isSelected ? 'text-zinc-400' : 'text-zinc-600 group-hover:text-zinc-500'}`}>
                                                            {policy.sub}
                                                        </p>
                                                    </div>
                                                    
                                                    {isSelected && (
                                                        <div className="size-6 rounded-full bg-white flex items-center justify-center shrink-0 shadow-lg shadow-white/10">
                                                            <Check className="size-3.5 text-black" strokeWidth={4} />
                                                        </div>
                                                    )}
                                                </button>
                                                {index < array.length - 1 && (
                                                    <div className="h-px bg-white/5 w-full" />
                                                )}
                                            </div>
                                        );
                                    })}

                                    <div className="pt-8">
                                        <button 
                                            onClick={() => setFormData(prev => ({ ...prev, agreed_to_cancel_policy: !prev.agreed_to_cancel_policy }))}
                                            className="w-full flex items-start gap-4 p-5 rounded-2xl bg-white/5 hover:bg-white/10 transition-colors group text-left"
                                        >
                                            <div className={`mt-0.5 size-5 shrink-0 rounded-[6px] border transition-all flex items-center justify-center ${formData.agreed_to_cancel_policy ? 'bg-white border-white' : 'bg-transparent border-neutral-700 group-hover:border-neutral-500'}`}>
                                                {formData.agreed_to_cancel_policy && (
                                                    <Check className="size-3 text-black" strokeWidth={4} />
                                                )}
                                            </div>
                                            <div className="space-y-1">
                                                <p className="text-sm font-bold text-white tracking-tight">Cancellations Terms Agreement</p>
                                                <p className="text-[11px] font-medium text-zinc-500 leading-relaxed">I agree to the Driver-Partner Cancellation Terms and understand these rules will be applied to my bookings.</p>
                                            </div>
                                        </button>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            {/* Global Footer (Sommelier style) - Compact */}
            <footer className="py-5 px-6 bg-[#0a0a0a] border-t border-white/5 fixed bottom-0 left-0 right-0 z-50 space-y-6">
                <div className="max-w-xl mx-auto space-y-6">
                    <div className="w-full h-0.5 bg-zinc-900 rounded-full overflow-hidden">
                        <motion.div 
                            className="h-full bg-white"
                            initial={{ width: 0 }}
                            animate={{ width: `${(step / 6) * 100}%` }}
                            transition={{ duration: 0.5, ease: "circOut" }}
                        />
                    </div>
                    
                    <div className="flex items-center justify-between">
                        <button 
                            onClick={handleBack}
                            className="text-zinc-600 hover:text-white text-[10px] font-black uppercase tracking-[0.2em] transition-colors"
                        >
                            {step === 1 ? 'Cancel' : 'Previous'}
                        </button>

                        <button 
                            onClick={handleNext} 
                            disabled={isLoading} 
                            className="h-12 px-10 bg-white text-black rounded-xl font-bold tracking-tight text-sm flex items-center justify-center active:scale-95 transition-all shadow-lg shadow-white/10 disabled:opacity-50 hover:bg-zinc-100"
                        >
                            {isLoading ? (
                                <div className="size-5 border-2 border-black/20 border-t-black rounded-full animate-spin" />
                            ) : (
                                step === 6 ? 'Publish Listing' : 'Next'
                            )}
                        </button>
                    </div>
                </div>
            </footer>
        </div>
    );
};

export default CreateDriverListingWizard;
