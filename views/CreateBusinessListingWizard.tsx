import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { WifiHigh, LetterCircleP, PersonSimpleSwim, Wind, ForkKnife, TelevisionSimple, WashingMachine, Desk, PawPrint, Barbell, CastleTurret, Mountains, SketchLogo } from '@phosphor-icons/react';
import { X, ChevronLeft, Upload, MapPin, Check, Image as ImageIcon, Plus, Info, Phone, Shield, Sparkles, Users, BedDouble, Utensils, Wine, Coffee, ShoppingBag, Mountain, Moon, Music, Heart, Palette, Building2, Gem, Castle, Home, Hotel, History, Trees, Monitor, DoorClosed, Bed, Bath, Clock, Minus } from 'lucide-react';
import { BusinessSpot, BusinessCategory, BusinessOffer, BusinessType } from '../types';
import { supabase } from '../supabase';
import { GEORGIA_REGIONS } from '../constants';
import { reverseGeocode } from '../services/geocodingService';
import { uploadImageToStorage } from '../services/imageUtils';
import { MapContainer, TileLayer, useMapEvents, useMap, Marker } from 'react-leaflet';
import * as L from 'leaflet';

interface CreateBusinessListingWizardProps {
    onClose: () => void;
    onSuccess: (spot: BusinessSpot) => void;
    onSave?: (spot: BusinessSpot) => void;
    userProfile?: { id: string; full_name: string; avatar_url?: string; business_type?: BusinessType; business_category?: BusinessCategory };
    existingListing?: BusinessSpot;
}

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

const MapCenterTracker = ({ onCenterChange }: { onCenterChange: (lat: number, lng: number) => void }) => {
    const map = useMapEvents({
        moveend: () => {
            const center = map.getCenter();
            onCenterChange(center.lat, center.lng);
        },
    });
    return null;
};

const MapRevalidator = () => {
    const map = useMap();
    useEffect(() => {
        const timer = setTimeout(() => {
            map.invalidateSize();
        }, 100);
        return () => clearTimeout(timer);
    }, [map]);
    return null;
};

const CreateBusinessListingWizard: React.FC<CreateBusinessListingWizardProps> = ({ onClose, onSuccess, onSave, userProfile, existingListing }) => {
    const [step, setStep] = useState(1);
    const [isLoading, setIsLoading] = useState(false);
    const [isMapExpanded, setIsMapExpanded] = useState(false);
    const [showOfferForm, setShowOfferForm] = useState(false);
    const [newOffer, setNewOffer] = useState<Partial<BusinessOffer>>({ title: '', description: '', price: 0 });
    
    const coverInputRef = useRef<HTMLInputElement>(null);
    const galleryInputRef = useRef<HTMLInputElement>(null);

    const bType = existingListing?.businessType || userProfile?.business_type || 'Food & Drink';
    const bCat = existingListing?.type || userProfile?.business_category || 'Boutique Stay';

    const [formData, setFormData] = useState<Partial<BusinessSpot>>(() => {
        const rawPropDef = existingListing?.property_details?.property_definition || 
                               existingListing?.metadata?.property_definition || 
                               existingListing?.metadata?.property_type || 
                               (existingListing?.propertyType && existingListing.propertyType !== 'Boutique Stay' ? existingListing.propertyType : undefined) || 
                               'Guest House';
        const initialPropDef = rawPropDef === 'Boutique Hotel' ? 'Hotel' : rawPropDef;

        if (existingListing) {
            return {
                ...existingListing,
                propertyType: initialPropDef as any,
                atmosphere_data: existingListing.atmosphere_data || existingListing.metadata?.atmosphere_data || { tags: [], description: '' },
                property_details: {
                    ...(existingListing.property_details || existingListing.metadata?.property_details || { privacy_level: '' }),
                    property_definition: initialPropDef
                },
                metadata: {
                    ...(existingListing.metadata || {}),
                    property_type: initialPropDef,
                    property_definition: initialPropDef
                }
            };
        }
        return {
            name: userProfile?.full_name || '',
            businessType: bType,
            type: bCat,
            propertyType: 'Guest House' as any,
            description: '',
            location: '',
            lat: 41.7151,
            lng: 44.8271,
            openingHours: '09:00 - 22:00',
            amenities: [],
            maxGuests: 2,
            bedrooms: 1,
            beds: 1,
            bathrooms: 1,
            checkIn: '14:00',
            checkOut: '12:00',
            image: '',
            gallery: [],
            instantBooking: true,
            phoneNumber: '',
            locationVibe: '',
            basePrice: 0,
            atmosphere_data: { tags: [], description: '' },
            property_details: { privacy_level: 'Entire Estate', property_definition: 'Guest House' },
            availableDates: [],
            offers: [],
            metadata: { property_type: 'Guest House', property_definition: 'Guest House' }
        };
    });

    const [offers, setOffers] = useState<BusinessOffer[]>([]);

    useEffect(() => {
        if (existingListing?.id) {
            const fetchFullListing = async () => {
                const { data, error } = await supabase
                    .from('business_spots')
                    .select('*')
                    .eq('id', existingListing.id)
                    .single();
                
                if (data && !error) {
                    // Fetch availability table data as well
                    const { data: availData } = await supabase
                        .from('availability')
                        .select('date')
                        .eq('listing_id', existingListing.id)
                        .eq('status', 'available');

                    const rawRestored = data.property_details?.property_definition || 
                                            data.metadata?.property_definition || 
                                            data.metadata?.property_type || 
                                            (data.property_type && data.property_type !== 'Boutique Stay' ? data.property_type : undefined) ||
                                            (data.type && data.type !== 'Boutique Stay' ? data.type : undefined) ||
                                            'Guest House';
                    const restoredPropDef = rawRestored === 'Boutique Hotel' ? 'Hotel' : rawRestored;

                    setFormData(prev => ({
                        ...prev,
                        id: data.id,
                        ownerId: data.owner_id,
                        name: data.name,
                        businessType: data.business_type === 'Physical Spot' ? (
                            data.category === 'Boutique Stay' ? 'Accommodation' :
                            data.category === 'Boutique Shop' ? 'Shopping' : 'Food & Drink'
                        ) : data.business_type,
                        type: data.category || data.type,
                        description: data.description || '',
                        location: data.location || '',
                        city: data.city || '',
                        region: data.region || '',
                        lat: data.lat || 41.7151,
                        lng: data.lng || 44.8271,
                        openingHours: data.opening_hours || '09:00 - 22:00',
                        amenities: data.amenities || [],
                        maxGuests: data.max_guests || 2,
                        checkIn: data.check_in || '14:00',
                        checkOut: data.check_out || '12:00',
                        image: data.image || '',
                        gallery: data.gallery || [],
                        instantBooking: data.booking_policy === 'request' ? false : (data.instant_booking ?? true),
                        phoneNumber: data.phone_number || '',
                        locationVibe: data.location_vibe || '',
                        basePrice: data.base_price ? Number(data.base_price) : (data.price_per_night ? Number(data.price_per_night) : 0),
                        atmosphere_data: data.atmosphere_data || data.metadata?.atmosphere_data || { tags: [], description: '' },
                        property_details: {
                            ...(data.property_details || data.metadata?.property_details || { privacy_level: '' }),
                            property_definition: restoredPropDef
                        },
                        metadata: {
                            ...(data.metadata || {}),
                            property_type: restoredPropDef,
                            property_definition: restoredPropDef
                        },
                        propertyType: restoredPropDef,
                        breakfastOptions: data.breakfast_options,
                        starRating: data.star_rating,
                        airportTransfer: data.airport_transfer,
                        priceRange: data.price_range,
                        bedrooms: data.bedrooms || 1,
                        beds: data.beds || 1,
                        bathrooms: data.bathrooms || 1,
                        cleaningFee: data.cleaning_fee ? Number(data.cleaning_fee) : undefined,
                        availableDates: (availData && availData.length > 0) ? availData.map(d => d.date) : (data.blocked_dates || []),
                        languages: data.languages || [],
                        bookingEnabled: data.booking_enabled ?? true
                    }));
                }
            };
            fetchFullListing();
        }
    }, [existingListing?.id]);

    useEffect(() => {
        if (existingListing?.id) {
            const fetchOffers = async () => {
                const { data } = await supabase.from('business_offers').select('*').eq('business_spot_id', existingListing.id);
                if (data && Array.isArray(data)) {
                    setOffers(data.map((o: any) => ({
                        id: o.id,
                        title: o.title,
                        description: o.description,
                        price: o.price,
                        originalPrice: o.original_price
                    })));
                } else {
                    setOffers([]);
                }
            };
            fetchOffers();
        }
    }, [existingListing?.id]);

    const totalSteps = formData.type === 'Boutique Stay' ? 13 : 10;

    const getStepId = (index: number) => {
        const flow = formData.type === 'Boutique Stay' 
            ? ['identity', 'privacy_level', 'property_definition', 'story', 'context', 'location', 'vibe', 'amenities', 'schedule', 'gallery', 'terms', 'offers', 'review']
            : ['identity', 'story', 'context', 'location', 'vibe', 'amenities', 'gallery', 'terms', 'offers', 'review'];
        return flow[index - 1];
    };

    const handleNext = () => {
        if (step < totalSteps) setStep(step + 1);
        else handleSubmit();
    };

    const handleBack = () => {
        if (step > 1) setStep(step - 1);
        else onClose();
    };

    const toggleAmenity = (a: string) => {
        const current = formData.amenities || [];
        setFormData(prev => ({
            ...prev,
            amenities: current.includes(a) ? current.filter(i => i !== a) : [...current, a]
        }));
    };

    const handleAddOffer = () => {
        if (!newOffer.title || !newOffer.price) return;
        const offerToAdd = { ...newOffer, id: `temp-${Date.now()}` } as BusinessOffer;
        setOffers([...offers, offerToAdd]);
        setNewOffer({ title: '', description: '', price: 0 });
        setShowOfferForm(false);
    };

    const handleRemoveOffer = async (offerId: string) => {
        setOffers(offers.filter(o => o.id !== offerId));
    };

    const handleSubmit = async () => {
        setIsLoading(true);
        try {
            const selectedPropertyType = formData.property_details?.property_definition || 
                                         formData.propertyType || 
                                         (formData.metadata as any)?.property_definition ||
                                         (formData.metadata as any)?.property_type;

            const isAccommodation = formData.type === 'Boutique Stay' || 
                                    formData.businessType === 'Accommodation' || 
                                    (formData as any).category === 'Stays' ||
                                    !!selectedPropertyType;

            const finalPropertyType = isAccommodation 
                ? (selectedPropertyType || 'Guest House') 
                : (formData.propertyType || formData.type || 'Physical Spot');

            const propertyDetailsPayload = {
                ...(formData.property_details || {}),
                ...(isAccommodation ? { property_definition: finalPropertyType } : {})
            };

            const metadataPayload = {
                ...(formData.metadata || {}),
                ...(isAccommodation ? { 
                    property_type: finalPropertyType, 
                    property_definition: finalPropertyType 
                } : {})
            };

            const payload: any = {
                owner_id: userProfile?.id || existingListing?.ownerId,
                name: formData.name,
                business_type: formData.businessType === 'Experience' ? 'Physical Spot' : formData.businessType,
                category: formData.type,
                type: isAccommodation ? finalPropertyType : formData.type,
                property_type: isAccommodation ? finalPropertyType : (formData.propertyType || formData.type),
                description: formData.description,
                location: formData.location,
                city: formData.city,
                region: formData.region,
                lat: formData.lat,
                lng: formData.lng,
                image: formData.image,
                gallery: formData.gallery,
                amenities: formData.amenities,
                opening_hours: formData.openingHours,
                max_guests: formData.maxGuests,
                bedrooms: formData.bedrooms,
                beds: formData.beds,
                bathrooms: formData.bathrooms,
                check_in: formData.checkIn,
                check_out: formData.checkOut,
                instant_booking: formData.instantBooking,
                phone_number: formData.phoneNumber,
                location_vibe: formData.locationVibe,
                base_price: formData.basePrice || 0,
                price_per_night: isAccommodation ? (formData.basePrice || formData.pricePerNight || 0) : undefined,
                metadata: metadataPayload,
                atmosphere_data: formData.atmosphere_data,
                property_details: propertyDetailsPayload,
                blocked_dates: formData.availableDates || [], 
                booking_enabled: formData.bookingEnabled,
                updated_at: new Date().toISOString()
            };

            let spotId = existingListing?.id;
            if (spotId) {
                const { error } = await supabase.from('business_spots').update(payload).eq('id', spotId);
                if (error) throw error;
            } else {
                const { data, error } = await supabase.from('business_spots').insert(payload).select().single();
                if (error) throw error;
                spotId = data.id;
            }

            if (spotId) {
                // Sync availability table
                // First delete existing availability for this listing (only 'available' ones to avoid deleting bookings)
                await supabase
                    .from('availability')
                    .delete()
                    .eq('listing_id', spotId)
                    .eq('status', 'available');

                if (formData.availableDates && formData.availableDates.length > 0) {
                    const availabilityPayload = formData.availableDates.map(date => ({
                        listing_id: spotId,
                        date: date,
                        status: 'available'
                    }));
                    await supabase.from('availability').insert(availabilityPayload);
                }

                // Sync offers
                const { data: dbOffers } = await supabase.from('business_offers').select('id').eq('business_spot_id', spotId);
                const dbOfferIds = dbOffers?.map(o => o.id) || [];
                const currentOfferIds = offers.filter(o => !o.id.startsWith('temp-')).map(o => o.id);
                const toDelete = dbOfferIds.filter(id => !currentOfferIds.includes(id));
                
                if (toDelete.length > 0) await supabase.from('business_offers').delete().in('id', toDelete);

                for (const offer of offers) {
                    const offerPayload = {
                        business_spot_id: spotId,
                        title: offer.title,
                        description: offer.description,
                        price: offer.price,
                        original_price: offer.originalPrice
                    };
                    if (offer.id.startsWith('temp-')) {
                        await supabase.from('business_offers').insert(offerPayload);
                    } else {
                        await supabase.from('business_offers').update(offerPayload).eq('id', offer.id);
                    }
                }
            }

            const savedSpot = { 
                ...formData, 
                id: spotId || 'temp-id', 
                type: isAccommodation ? finalPropertyType : (formData.type || 'Boutique Stay'),
                category: formData.type,
                propertyType: finalPropertyType,
                property_details: propertyDetailsPayload,
                metadata: metadataPayload,
                pricePerNight: isAccommodation ? (formData.basePrice || formData.pricePerNight || 0) : undefined,
                offers 
            } as BusinessSpot;

            if (onSave) onSave(savedSpot);
            onSuccess(savedSpot);
        } catch (err: any) {
            console.error("Save listing error:", err);
            alert("Error saving listing: " + err.message);
        } finally {
            setIsLoading(false);
        }
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, isGallery = false) => {
        const file = e.target.files?.[0];
        if (file) {
            const ownerId = userProfile?.id || existingListing?.ownerId;
            const uploadedUrl = await uploadImageToStorage(file, 'businesses', ownerId, 1200, 0.78);
            if (isGallery) {
                setFormData(prev => ({ ...prev, gallery: [...(prev.gallery || []), uploadedUrl] }));
            } else {
                setFormData(prev => ({ ...prev, image: uploadedUrl }));
            }
        }
    };

    const pinIcon = new L.DivIcon({
        className: 'bg-transparent',
        html: `<div class="relative flex flex-col items-center">
                <span class="material-symbols-outlined text-[#EA4335] text-[44px] drop-shadow-md z-[2]" style="font-variation-settings: 'FILL' 1;">location_on</span>
                <div class="w-3 h-1.5 bg-black/40 rounded-[100%] absolute bottom-[4px] blur-[1.5px] z-[1]"></div>
               </div>`,
        iconSize: [44, 44],
        iconAnchor: [22, 40]
    });

    return (
        <div className="fixed inset-0 bg-[#0C0C0E] z-[200] flex flex-col animate-view-open overflow-hidden">
            {/* Header */}
            <div className="absolute top-0 left-0 right-0 p-6 flex justify-between items-center z-[1100]">
                <button onClick={handleBack} className="size-10 rounded-full bg-white/5 flex items-center justify-center text-white hover:bg-white/10 transition-colors">
                    <ChevronLeft strokeWidth={2.5} />
                </button>
                <div className="flex flex-col items-center invisible">
                    <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white/40">Step {step} of {totalSteps}</span>
                    <span className="text-white font-bold text-xs">Partner Wizard</span>
                </div>
                <button onClick={onClose} className="size-10 rounded-full bg-white/5 flex items-center justify-center text-white hover:bg-white/10 transition-colors">
                    <X strokeWidth={2.5} />
                </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 pt-24 pb-64 no-scrollbar">
                <div className="max-w-xl mx-auto">
                    <AnimatePresence mode="wait">
                        {getStepId(step) === 'identity' && (
                            <motion.div key="identity" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-12">
                                <div className="space-y-4">
                                    <h2 className="text-4xl font-black text-white leading-tight tracking-tight">The Identity</h2>
                                    <p className="text-zinc-500 font-medium text-lg italic">Give your spot a name and category.</p>
                                </div>
                                <div className="space-y-8">
                                    <div className="space-y-2">
                                        <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">Business Name</label>
                                        <input 
                                            value={formData.name || ''}
                                            onChange={e => setFormData({...formData, name: e.target.value})}
                                            placeholder="e.g. Chateau Mukhrani"
                                            className="w-full h-16 bg-transparent border-2 border-white/10 focus:border-white/30 rounded-[20px] px-6 text-xl font-bold text-white outline-none transition-all shadow-xl placeholder:text-zinc-800"
                                        />
                                    </div>
                                    <div className="space-y-4">
                                        <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">Category</label>
                                        <div className="grid grid-cols-2 gap-4">
                                            {[
                                                { id: 'Boutique Stay', icon: <BedDouble className="size-5" /> },
                                                { id: 'Restaurant', icon: <Utensils className="size-5" /> },
                                                { id: 'Wine Bar', icon: <Wine className="size-5" /> },
                                                { id: 'Cafe', icon: <Coffee className="size-5" /> },
                                                { id: 'Boutique Shop', icon: <ShoppingBag className="size-5" /> }
                                            ].map((cat) => (
                                                <button 
                                                    key={cat.id} 
                                                    onClick={() => {
                                                        const derivedBusinessType = 
                                                            cat.id === 'Boutique Stay' ? 'Accommodation' :
                                                            cat.id === 'Boutique Shop' ? 'Shopping' : 'Food & Drink';
                                                        setFormData({
                                                            ...formData,
                                                            type: cat.id as BusinessCategory,
                                                            businessType: derivedBusinessType
                                                        });
                                                    }}
                                                    className={`p-6 rounded-[20px] border-2 text-left space-y-4 transition-all ${formData.type === cat.id ? 'bg-[#0C0C0E] border-white/40 text-white shadow-xl' : 'bg-[#0C0C0E] border-white/10 text-zinc-500 hover:border-white/20'}`}
                                                >
                                                    {cat.icon}
                                                    <div className="font-bold text-base leading-tight">{cat.id}</div>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {getStepId(step) === 'privacy_level' && (
                            <motion.div key="privacy" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-12">
                                <div className="space-y-4">
                                    <h2 className="text-4xl font-black text-white leading-tight tracking-tight">How will guests stay?</h2>
                                    <p className="text-zinc-500 font-medium text-lg italic">Define the level of privacy for your guests.</p>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {[
                                        { id: 'Entire Estate', subtitle: 'Full property to themselves', icon: <Home className="size-5" /> },
                                        { id: 'Private Suite', subtitle: 'Private room in boutique setting', icon: <BedDouble className="size-5" /> }
                                    ].map((opt) => (
                                        <button 
                                            key={opt.id} 
                                            onClick={() => setFormData({...formData, property_details: { ...(formData.property_details || {}), privacy_level: opt.id }})}
                                            className={`p-6 rounded-[20px] border-2 text-left space-y-4 transition-all ${formData.property_details?.privacy_level === opt.id ? 'bg-[#0C0C0E] border-white/40 text-white shadow-xl' : 'bg-[#0C0C0E] border-white/10 text-zinc-500 hover:border-white/20'}`}
                                        >
                                            {opt.icon}
                                            <div className="space-y-1">
                                                <p className="font-bold text-base leading-tight">{opt.id}</p>
                                                <p className="text-xs opacity-60 font-medium">{opt.subtitle}</p>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </motion.div>
                        )}

                        {getStepId(step) === 'property_definition' && (
                            <motion.div key="definition" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-12">
                                <div className="space-y-4">
                                    <h2 className="text-4xl font-black text-white leading-tight tracking-tight">Which best describes your place?</h2>
                                    <p className="text-zinc-500 font-medium text-lg italic">Select the property type that fits best.</p>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {[
                                        { id: 'Guest House', icon: <Home className="size-5" /> },
                                        { id: 'Hotel', icon: <Hotel className="size-5" /> },
                                        { id: 'Cottage', icon: <Trees className="size-5" /> },
                                        { id: 'Apartment', icon: <Building2 className="size-5" /> },
                                        { id: 'Vineyard Chateau', icon: <Castle className="size-5" /> }
                                    ].map((opt) => {
                                        const currentDef = formData.property_details?.property_definition || formData.propertyType || (formData.metadata as any)?.property_definition || (formData.metadata as any)?.property_type;
                                        const isSelected = currentDef === opt.id || (opt.id === 'Hotel' && (currentDef === 'Boutique Hotel' || currentDef === 'Hotel'));

                                        return (
                                            <button 
                                                key={opt.id} 
                                                onClick={() => setFormData(prev => ({
                                                    ...prev,
                                                    propertyType: opt.id as any,
                                                    property_details: { 
                                                        ...(prev.property_details || {}), 
                                                        property_definition: opt.id 
                                                    },
                                                    metadata: {
                                                        ...(prev.metadata || {}),
                                                        property_type: opt.id,
                                                        property_definition: opt.id
                                                    }
                                                }))}
                                                className={`p-6 rounded-[20px] border-2 text-left space-y-4 transition-all ${
                                                    isSelected
                                                        ? 'bg-[#0C0C0E] border-white/40 text-white shadow-xl' 
                                                        : 'bg-[#0C0C0E] border-white/10 text-zinc-500 hover:border-white/20'
                                                }`}
                                            >
                                                {opt.icon}
                                                <p className="font-bold text-base leading-tight">{opt.id}</p>
                                            </button>
                                        );
                                    })}
                                </div>
                            </motion.div>
                        )}

                        {getStepId(step) === 'story' && (
                            <motion.div key="story" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-12">
                                <div className="space-y-4">
                                    <h2 className="text-4xl font-black text-white leading-tight tracking-tight">The Story</h2>
                                    <p className="text-zinc-500 font-medium text-lg italic">What makes your spot unique?</p>
                                </div>
                                <div className="space-y-4">
                                    <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">Description</label>
                                    <textarea 
                                        value={formData.description || ''}
                                        onChange={e => setFormData({...formData, description: e.target.value})}
                                        placeholder="Tell us about the atmosphere, the food, the views..."
                                        className="w-full h-64 bg-transparent border-2 border-white/10 focus:border-white/30 rounded-[40px] p-8 text-lg font-medium text-white outline-none transition-all resize-none leading-relaxed placeholder:text-zinc-800"
                                    />
                                </div>
                            </motion.div>
                        )}

                        {getStepId(step) === 'context' && (
                            <motion.div key="context-step" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-12">
                                {formData.type === 'Boutique Stay' ? (
                                    <div className="space-y-12">
                                        <div className="space-y-4">
                                            <h2 className="text-4xl font-black text-white leading-tight tracking-tight">Accommodations</h2>
                                            <p className="text-zinc-500 font-medium text-lg italic">Details about your rooms, guest capacity, and check-in schedule.</p>
                                        </div>
                                        <div className="space-y-8">
                                            {/* Capacity & Rooms Grid */}
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                {/* Max Guests */}
                                                <div className="p-5 rounded-[22px] bg-[#0C0C0E] border-2 border-white/10 flex items-center justify-between gap-4">
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <div className="size-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white shrink-0">
                                                            <Users className="size-5" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="text-sm font-bold text-white truncate">Max Guests</div>
                                                            <div className="text-[11px] font-medium text-zinc-500 truncate">Total guest capacity</div>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl p-1 shrink-0">
                                                        <button 
                                                            type="button"
                                                            onClick={() => setFormData(p => ({ ...p, maxGuests: Math.max(1, (p.maxGuests || 2) - 1) }))}
                                                            className="size-8 rounded-lg bg-white/5 hover:bg-white/15 text-white flex items-center justify-center transition-all disabled:opacity-30 active:scale-95"
                                                            disabled={(formData.maxGuests || 2) <= 1}
                                                        >
                                                            <Minus className="size-3.5" />
                                                        </button>
                                                        <span className="w-7 text-center text-base font-bold text-white">
                                                            {formData.maxGuests || 2}
                                                        </span>
                                                        <button 
                                                            type="button"
                                                            onClick={() => setFormData(p => ({ ...p, maxGuests: (p.maxGuests || 2) + 1 }))}
                                                            className="size-8 rounded-lg bg-white/5 hover:bg-white/15 text-white flex items-center justify-center transition-all active:scale-95"
                                                        >
                                                            <Plus className="size-3.5" />
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* Bedrooms */}
                                                <div className="p-5 rounded-[22px] bg-[#0C0C0E] border-2 border-white/10 flex items-center justify-between gap-4">
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <div className="size-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white shrink-0">
                                                            <DoorClosed className="size-5" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="text-sm font-bold text-white truncate">Bedrooms</div>
                                                            <div className="text-[11px] font-medium text-zinc-500 truncate">Separate bedrooms</div>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl p-1 shrink-0">
                                                        <button 
                                                            type="button"
                                                            onClick={() => setFormData(p => ({ ...p, bedrooms: Math.max(1, (p.bedrooms || 1) - 1) }))}
                                                            className="size-8 rounded-lg bg-white/5 hover:bg-white/15 text-white flex items-center justify-center transition-all disabled:opacity-30 active:scale-95"
                                                            disabled={(formData.bedrooms || 1) <= 1}
                                                        >
                                                            <Minus className="size-3.5" />
                                                        </button>
                                                        <span className="w-7 text-center text-base font-bold text-white">
                                                            {formData.bedrooms || 1}
                                                        </span>
                                                        <button 
                                                            type="button"
                                                            onClick={() => setFormData(p => ({ ...p, bedrooms: (p.bedrooms || 1) + 1 }))}
                                                            className="size-8 rounded-lg bg-white/5 hover:bg-white/15 text-white flex items-center justify-center transition-all active:scale-95"
                                                        >
                                                            <Plus className="size-3.5" />
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* Beds */}
                                                <div className="p-5 rounded-[22px] bg-[#0C0C0E] border-2 border-white/10 flex items-center justify-between gap-4">
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <div className="size-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white shrink-0">
                                                            <BedDouble className="size-5" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="text-sm font-bold text-white truncate">Beds</div>
                                                            <div className="text-[11px] font-medium text-zinc-500 truncate">Sleeping places</div>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl p-1 shrink-0">
                                                        <button 
                                                            type="button"
                                                            onClick={() => setFormData(p => ({ ...p, beds: Math.max(1, (p.beds || 1) - 1) }))}
                                                            className="size-8 rounded-lg bg-white/5 hover:bg-white/15 text-white flex items-center justify-center transition-all disabled:opacity-30 active:scale-95"
                                                            disabled={(formData.beds || 1) <= 1}
                                                        >
                                                            <Minus className="size-3.5" />
                                                        </button>
                                                        <span className="w-7 text-center text-base font-bold text-white">
                                                            {formData.beds || 1}
                                                        </span>
                                                        <button 
                                                            type="button"
                                                            onClick={() => setFormData(p => ({ ...p, beds: (p.beds || 1) + 1 }))}
                                                            className="size-8 rounded-lg bg-white/5 hover:bg-white/15 text-white flex items-center justify-center transition-all active:scale-95"
                                                        >
                                                            <Plus className="size-3.5" />
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* Bathrooms */}
                                                <div className="p-5 rounded-[22px] bg-[#0C0C0E] border-2 border-white/10 flex items-center justify-between gap-4">
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <div className="size-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white shrink-0">
                                                            <Bath className="size-5" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="text-sm font-bold text-white truncate">Bathrooms</div>
                                                            <div className="text-[11px] font-medium text-zinc-500 truncate">Private / shared baths</div>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl p-1 shrink-0">
                                                        <button 
                                                            type="button"
                                                            onClick={() => setFormData(p => ({ ...p, bathrooms: Math.max(1, ((p as any).bathrooms || 1) - 1) }))}
                                                            className="size-8 rounded-lg bg-white/5 hover:bg-white/15 text-white flex items-center justify-center transition-all disabled:opacity-30 active:scale-95"
                                                            disabled={((formData as any).bathrooms || 1) <= 1}
                                                        >
                                                            <Minus className="size-3.5" />
                                                        </button>
                                                        <span className="w-7 text-center text-base font-bold text-white">
                                                            {(formData as any).bathrooms || 1}
                                                        </span>
                                                        <button 
                                                            type="button"
                                                            onClick={() => setFormData(p => ({ ...p, bathrooms: ((p as any).bathrooms || 1) + 1 }))}
                                                            className="size-8 rounded-lg bg-white/5 hover:bg-white/15 text-white flex items-center justify-center transition-all active:scale-95"
                                                        >
                                                            <Plus className="size-3.5" />
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Schedule Times */}
                                            <div className="space-y-4 pt-4 border-t border-white/10">
                                                <div className="flex items-center gap-2 text-zinc-400">
                                                    <Clock className="size-4" />
                                                    <span className="text-[11px] font-black uppercase tracking-widest text-zinc-400">Guest Schedule & Check-in Rules</span>
                                                </div>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                    <div className="space-y-2">
                                                        <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">Check-in From</label>
                                                        <input 
                                                            type="time"
                                                            value={formData.checkIn || '14:00'}
                                                            onChange={e => setFormData({...formData, checkIn: e.target.value})}
                                                            className="w-full h-16 bg-[#0C0C0E] border-2 border-white/10 focus:border-white/30 rounded-[20px] px-6 text-white font-bold outline-none transition-all"
                                                        />
                                                    </div>
                                                    <div className="space-y-2">
                                                        <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">Check-out Until</label>
                                                        <input 
                                                            type="time"
                                                            value={formData.checkOut || '12:00'}
                                                            onChange={e => setFormData({...formData, checkOut: e.target.value})}
                                                            className="w-full h-16 bg-[#0C0C0E] border-2 border-white/10 focus:border-white/30 rounded-[20px] px-6 text-white font-bold outline-none transition-all"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ) : (formData.type === 'Restaurant' || formData.type === 'Cafe' || formData.type === 'Wine Bar') ? (
                                    <div className="space-y-12">
                                        <div className="space-y-4">
                                            <h2 className="text-4xl font-black text-white leading-tight tracking-tight">Cuisine & Vibe</h2>
                                            <p className="text-zinc-500 font-medium text-lg italic">What flavors define your establishment?</p>
                                        </div>
                                        <div className="space-y-8">
                                            <div className="space-y-2">
                                                <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">Cuisine Type</label>
                                                <input 
                                                    value={formData.metadata?.cuisineType || ''}
                                                    onChange={e => setFormData({...formData, metadata: { ...(formData.metadata || {}), cuisineType: e.target.value }})}
                                                    className="w-full h-16 bg-transparent border-2 border-white/10 focus:border-white/30 rounded-[20px] px-6 text-xl font-bold text-white outline-none transition-all placeholder:text-zinc-800"
                                                    placeholder="e.g. Modern Georgian, Italian, etc."
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">Signature Dish</label>
                                                <input 
                                                    value={formData.metadata?.signatureDish || ''}
                                                    onChange={e => setFormData({...formData, metadata: { ...(formData.metadata || {}), signatureDish: e.target.value }})}
                                                    className="w-full h-16 bg-transparent border-2 border-white/10 focus:border-white/30 rounded-[20px] px-6 text-xl font-bold text-white outline-none transition-all placeholder:text-zinc-800"
                                                    placeholder="Our famous..."
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-12">
                                        <div className="space-y-4">
                                            <h2 className="text-4xl font-black text-white leading-tight tracking-tight">Products</h2>
                                            <p className="text-zinc-500 font-medium text-lg italic">What are the main products you offer?</p>
                                        </div>
                                        <div className="space-y-8">
                                            <div className="space-y-2">
                                                <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">Main Focus</label>
                                                <div className="grid grid-cols-1 gap-3">
                                                    {['Wine & Spirits', 'Local Crafts', 'Fine Art', 'Traditional Gear', 'Sweets & Honey'].map(focus => (
                                                        <button 
                                                            key={focus} 
                                                            onClick={() => setFormData({...formData, metadata: { ...(formData.metadata || {}), shopFocus: focus }})}
                                                            className={`h-14 px-6 rounded-[20px] border-2 transition-all flex items-center justify-between ${formData.metadata?.shopFocus === focus ? 'bg-[#0C0C0E] border-white/40 text-white shadow-xl' : 'bg-white/5 border-white/5 text-zinc-500 hover:border-white/10'}`}
                                                        >
                                                            <span className="font-black text-sm uppercase tracking-wider">{focus}</span>
                                                            {formData.metadata?.shopFocus === focus && <Check className="size-5" />}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </motion.div>
                        )}

                        {getStepId(step) === 'location' && (
                            <motion.div key="location" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-12">
                                <div className="space-y-4">
                                    <h2 className="text-4xl font-black text-white leading-tight tracking-tight">The Place</h2>
                                    <p className="text-zinc-500 font-medium text-lg italic">Pin your exact location on the map.</p>
                                </div>
                                <div className="space-y-6">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">Region</label>
                                            <select 
                                                value={formData.region || ''}
                                                onChange={e => {
                                                    const r = e.target.value;
                                                    const c = GEORGIA_REGIONS[r]?.[0] || '';
                                                    setFormData({...formData, region: r, city: c, location: c ? `${c}, ${r}` : r });
                                                }}
                                                className="w-full h-16 bg-white/5 border-2 border-white/10 rounded-[20px] px-6 text-white font-bold appearance-none outline-none focus:border-white/30"
                                            >
                                                <option value="" disabled>Select</option>
                                                {Object.keys(GEORGIA_REGIONS || {}).map(r => <option key={r} value={r}>{r}</option>)}
                                            </select>
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">City</label>
                                            <select 
                                                value={formData.city || ''}
                                                onChange={e => setFormData({...formData, city: e.target.value, location: `${e.target.value}, ${formData.region}`})}
                                                disabled={!formData.region}
                                                className="w-full h-16 bg-white/5 border-2 border-white/10 rounded-[20px] px-6 text-white font-bold appearance-none outline-none focus:border-white/30 disabled:opacity-20"
                                            >
                                                <option value="" disabled>Select</option>
                                                {formData.region && Array.isArray(GEORGIA_REGIONS[formData.region]) && GEORGIA_REGIONS[formData.region].map(c => <option key={c} value={c}>{c}</option>)}
                                            </select>
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">Specific Address</label>
                                        <div className="relative">
                                            <MapPin className="absolute left-6 top-1/2 -translate-y-1/2 text-white/20 size-5" />
                                            <input 
                                                value={formData.location || ''}
                                                onChange={e => setFormData({...formData, location: e.target.value})}
                                                placeholder="e.g. 19 Rustaveli Ave, Tbilisi"
                                                className="w-full h-16 bg-transparent border-2 border-white/10 focus:border-white/30 rounded-[20px] pl-16 pr-6 text-lg font-bold text-white outline-none transition-all placeholder:text-zinc-800"
                                            />
                                        </div>
                                    </div>
                                    <div 
                                        onClick={() => setIsMapExpanded(true)}
                                        className="relative h-64 w-full rounded-[40px] overflow-hidden border-2 border-white/10 group cursor-pointer"
                                    >
                                        <div className="absolute inset-0 z-10 cursor-pointer bg-transparent" />
                                        <MapContainer center={[formData.lat || 41.7151, formData.lng || 44.8271]} zoom={15} style={{ height: '100%', width: '100%' }} zoomControl={false} attributionControl={false} dragging={false} scrollWheelZoom={false} doubleClickZoom={false} touchZoom={false}>
                                            <TileLayer url="https://mt0.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}" />
                                            <Marker position={[formData.lat || 41.7151, formData.lng || 44.8271]} icon={pinIcon} />
                                            <MapRevalidator />
                                        </MapContainer>
                                        <div className="absolute inset-0 pointer-events-none border-[12px] border-[#0C0C0E] rounded-[40px] z-[500]"></div>
                                        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-[402] bg-white text-black px-6 py-2 rounded-full text-[10px] font-black uppercase tracking-widest shadow-2xl border-2 border-black/10 flex items-center gap-2">
                                            <span>Open Map to Pin Spot</span>
                                            <span className="material-symbols-outlined text-[14px]">open_in_full</span>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {getStepId(step) === 'vibe' && (
                            <motion.div key="vibe" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-12">
                                <div className="space-y-4">
                                    <h2 className="text-4xl font-black text-white leading-tight tracking-tight">The Vibe</h2>
                                    <p className="text-zinc-500 font-medium text-lg italic">Select the atmosphere that defines your spot.</p>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    {((formData.type && {
                                        'Boutique Stay': [
                                            { id: 'Historic', icon: <CastleTurret className="size-5" /> },
                                            { id: 'Modern', icon: <Building2 className="size-5" /> },
                                            { id: 'Panoramic View', icon: <Mountains className="size-5" /> },
                                            { id: 'Quiet', icon: <Moon className="size-5" /> },
                                            { id: 'Boutique', icon: <SketchLogo className="size-5" /> }
                                        ],
                                        'Restaurant': [
                                            { id: 'Lively', icon: <Music className="size-5" /> },
                                            { id: 'Intimate', icon: <Heart className="size-5" /> },
                                            { id: 'Traditional', icon: <Shield className="size-5" /> },
                                            { id: 'Underground', icon: <Gem className="size-5" /> },
                                            { id: 'Elegant', icon: <Sparkles className="size-5" /> }
                                        ],
                                        'Wine Bar': [
                                            { id: 'Lively', icon: <Music className="size-5" /> },
                                            { id: 'Intimate', icon: <Heart className="size-5" /> },
                                            { id: 'Traditional', icon: <Shield className="size-5" /> },
                                            { id: 'Underground', icon: <Gem className="size-5" /> },
                                            { id: 'Elegant', icon: <Sparkles className="size-5" /> }
                                        ],
                                        'Cafe': [
                                            { id: 'Lively', icon: <Music className="size-5" /> },
                                            { id: 'Intimate', icon: <Heart className="size-5" /> },
                                            { id: 'Traditional', icon: <Shield className="size-5" /> },
                                            { id: 'Underground', icon: <Gem className="size-5" /> },
                                            { id: 'Elegant', icon: <Sparkles className="size-5" /> }
                                        ],
                                        'Boutique Shop': [
                                            { id: 'Artistic', icon: <Palette className="size-5" /> },
                                            { id: 'Minimalist', icon: <Building2 className="size-5" /> },
                                            { id: 'Authentic', icon: <Shield className="size-5" /> },
                                            { id: 'Modern', icon: <Building2 className="size-5" /> }
                                        ]
                                    }[formData.type]) || []).map((vibe) => {
                                        const tags = formData.atmosphere_data?.tags || [];
                                        const isActive = tags.includes(vibe.id);
                                        return (
                                            <button 
                                                key={vibe.id} 
                                                onClick={() => {
                                                    const newTags = isActive ? tags.filter(t => t !== vibe.id) : [...tags, vibe.id];
                                                    setFormData({
                                                        ...formData,
                                                        atmosphere_data: { ...(formData.atmosphere_data || {}), tags: newTags } as any,
                                                        locationVibe: newTags.join(', ')
                                                    });
                                                }}
                                                className={`p-6 rounded-[20px] border-2 text-left space-y-4 transition-all ${isActive ? 'bg-[#0C0C0E] border-white/40 text-white shadow-xl' : 'bg-[#0C0C0E] border-white/10 text-zinc-500 hover:border-white/20'}`}
                                            >
                                                {vibe.icon}
                                                <div className="font-bold text-base leading-tight">{vibe.id}</div>
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="space-y-4">
                                    <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">Ambiance Description</label>
                                    <textarea 
                                        maxLength={150}
                                        value={formData.atmosphere_data?.description || ''}
                                        onChange={e => setFormData({...formData, atmosphere_data: { ...formData.atmosphere_data, description: e.target.value } as any})}
                                        placeholder="Describe the mood in few words..."
                                        className="w-full h-32 bg-transparent border-2 border-white/10 focus:border-white/30 rounded-[20px] p-6 text-lg font-medium text-white outline-none transition-all resize-none placeholder:text-zinc-800"
                                    />
                                    <div className="flex justify-end pr-4 text-[10px] font-black uppercase tracking-widest text-white/20">
                                        {(formData.atmosphere_data?.description?.length || 0)} / 150
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {getStepId(step) === 'schedule' && (
                            <motion.div key="schedule" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-10">
                                <div className="space-y-4">
                                    <h2 className="text-4xl font-black text-white leading-tight tracking-tight">Set Hosting Schedule</h2>
                                    <p className="text-zinc-500 font-medium text-lg italic">Tap dates on the calendar to mark them as available for guests.</p>
                                </div>
                                <div className="p-6 rounded-3xl bg-white/5 border border-white/10 space-y-6">
                                    <div className="flex items-center justify-between">
                                        <div className="flex flex-col">
                                            <span className="text-white font-bold text-lg">Accept Custom Dates</span>
                                            <span className="text-zinc-500 text-sm mt-1">Accept bookings only on selected dates.</span>
                                        </div>
                                    </div>
                                    <hr className="border-white/10" />
                                    <div>
                                        <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1 mb-4 block">Select Available Dates</label>
                                        <div className="grid grid-cols-7 gap-2 mb-4">
                                            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, i) => (
                                                <div key={i} className="text-center text-xs font-bold text-zinc-500">{day}</div>
                                            ))}
                                        </div>
                                        <div className="h-64 overflow-y-auto no-scrollbar space-y-8 pr-2">
                                            {[0, 1, 2, 3].map(monthOffset => {
                                                const d = new Date();
                                                d.setMonth(d.getMonth() + monthOffset);
                                                d.setDate(1);
                                                const monthStart = d.getDay();
                                                const daysInMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
                                                const days = Array.from({ length: 42 }, (_, i) => {
                                                    const dayNum = i - monthStart + 1;
                                                    return dayNum > 0 && dayNum <= daysInMonth ? dayNum : null;
                                                });
                                                return (
                                                    <div key={monthOffset}>
                                                        <h3 className="text-sm font-bold text-white mb-4 text-center select-none">{d.toLocaleString('default', { month: 'long', year: 'numeric' })}</h3>
                                                        <div className="grid grid-cols-7 gap-2">
                                                            {days.map((dayNum, idx) => {
                                                                if (!dayNum) return <div key={idx} />;
                                                                const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                                                                const isSelected = (formData.availableDates || []).includes(dateStr);
                                                                return (
                                                                    <button
                                                                        key={idx}
                                                                        onClick={() => {
                                                                            const current = formData.availableDates || [];
                                                                            setFormData(prev => ({
                                                                                ...prev,
                                                                                availableDates: isSelected ? current.filter(d => d !== dateStr) : [...current, dateStr]
                                                                            }));
                                                                        }}
                                                                        className={`aspect-square rounded-full flex items-center justify-center text-sm font-medium transition-all ${
                                                                            isSelected
                                                                                ? 'bg-white text-black'
                                                                                : 'bg-white/5 text-white hover:bg-white/10'
                                                                        }`}
                                                                    >
                                                                        {dayNum}
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                        {getStepId(step) === 'amenities' && (
                            <motion.div key="amenities" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-10">
                                <div className="space-y-4">
                                    <h2 className="text-4xl font-black text-white leading-tight tracking-tight">Amenities</h2>
                                    <p className="text-zinc-500 font-medium text-lg italic">Select the perks you provide.</p>
                                </div>

                                <div>
                                    {[
                                        { name: 'WiFi', icon: <WifiHigh className="size-5" /> },
                                        { name: 'Parking', icon: <LetterCircleP className="size-5" /> },
                                        { name: 'Pool', icon: <PersonSimpleSwim className="size-5" /> },
                                        { name: 'Air Conditioning', icon: <Wind className="size-5" /> },
                                        { name: 'Kitchen', icon: <ForkKnife className="size-5" /> },
                                        { name: 'TV', icon: <TelevisionSimple className="size-5" /> },
                                        { name: 'Washing Machine', icon: <WashingMachine className="size-5" /> },
                                        { name: 'Workspace', icon: <Desk className="size-5" /> },
                                        { name: 'Pet Friendly', icon: <PawPrint className="size-5" /> },
                                        { name: 'Gym', icon: <Barbell className="size-5" /> }
                                    ].map((a) => {
                                        const isActive = formData.amenities?.includes(a.name);
                                        return (
                                            <button 
                                                key={a.name} 
                                                onClick={() => toggleAmenity(a.name)}
                                                className="w-full py-3 flex items-center justify-between group focus:outline-none"
                                            >
                                                <div className="flex items-center gap-5">
                                                    <div className="text-zinc-400 group-hover:text-white transition-colors">
                                                        {a.icon}
                                                    </div>
                                                    <span className="text-zinc-300 font-medium text-base">{a.name}</span>
                                                </div>
                                                <div className={`size-5 rounded border-2 flex items-center justify-center transition-all ${isActive ? 'bg-white border-white' : 'border-zinc-700'}`}>
                                                    {isActive && <Check className="size-3 text-black stroke-[4px]" />}
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </motion.div>
                        )}

                        {getStepId(step) === 'gallery' && (
                            <motion.div key="gallery" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-12">
                                <div className="space-y-4">
                                    <h2 className="text-4xl font-black text-white leading-tight tracking-tight">Gallery</h2>
                                    <p className="text-zinc-500 font-medium text-lg italic">Visuals are the first impression.</p>
                                </div>
                                <div className="space-y-8">
                                    <div className="space-y-4">
                                        <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">Cover Image (Required)</label>
                                        <button 
                                            onClick={() => coverInputRef.current?.click()}
                                            className="w-full aspect-video bg-[#0C0C0E] border-2 border-solid border-white/20 rounded-2xl transition-all hover:border-white/40 flex flex-col items-center justify-center overflow-hidden group"
                                        >
                                            {formData.image ? (
                                                <img src={formData.image} className="w-full h-full object-cover" />
                                            ) : (
                                                <div className="flex flex-col items-center gap-4">
                                                    <div className="size-16 rounded-full bg-white/5 flex items-center justify-center text-zinc-600 group-hover:text-white group-hover:bg-white/10 transition-all">
                                                        <Upload className="size-8" />
                                                    </div>
                                                    <span className="text-xs font-black uppercase tracking-widest text-zinc-600">Upload Cover</span>
                                                </div>
                                            )}
                                        </button>
                                        <input type="file" ref={coverInputRef} className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e)} />
                                    </div>
                                    <div className="space-y-4">
                                        <div className="flex items-center justify-between ml-1">
                                            <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500">Gallery</label>
                                            <span className="text-[10px] font-bold text-white/20">{formData.gallery?.length || 0} / 10</span>
                                        </div>
                                        <div className="grid grid-cols-3 gap-3">
                                            {formData.gallery?.map((img, idx) => (
                                                <div key={idx} className="aspect-square rounded-[20px] overflow-hidden border-2 border-white/5 relative group">
                                                    <img src={img} className="w-full h-full object-cover" />
                                                    <button 
                                                        onClick={() => setFormData(prev => ({ ...prev, gallery: prev.gallery?.filter((_, i) => i !== idx) }))}
                                                        className="absolute top-2 right-2 size-6 rounded-full bg-black/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-500"
                                                    >
                                                        <X size={14} />
                                                    </button>
                                                </div>
                                            ))}
                                            <button 
                                                onClick={() => galleryInputRef.current?.click()}
                                                className="aspect-square bg-[#0C0C0E] border-2 border-solid border-white/20 rounded-xl flex items-center justify-center text-zinc-600 hover:text-white hover:border-white/40 transition-all"
                                            >
                                                <Plus size={24} />
                                            </button>
                                        </div>
                                        <input type="file" ref={galleryInputRef} className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, true)} />
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {getStepId(step) === 'terms' && (
                            <motion.div key="terms" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-12">
                                <div className="space-y-4">
                                    <h2 className="text-4xl font-black text-white leading-tight tracking-tight">Business Terms</h2>
                                    <p className="text-zinc-500 font-medium text-lg italic">How should guests reach you and book?</p>
                                </div>
                                <div className="space-y-8">
                                    <div className="space-y-2">
                                        <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">
                                            {formData.type === 'Boutique Stay' ? 'Price per Night (GEL)' : 'Starting Price / Fee (GEL)'}
                                        </label>
                                        <div className="relative">
                                            <div className="absolute left-6 top-1/2 -translate-y-1/2 flex items-center justify-center">
                                                <span className="text-white font-bold text-lg">₾</span>
                                            </div>
                                            <input 
                                                type="number"
                                                min="0"
                                                value={formData.basePrice || ''}
                                                onChange={e => setFormData({...formData, basePrice: Math.max(0, parseFloat(e.target.value) || 0)})}
                                                placeholder="0.00"
                                                className="w-full h-16 bg-transparent border border-white/10 focus:border-white/20 rounded-[20px] pl-16 pr-6 text-lg font-bold text-white outline-none transition-all placeholder:text-white/10"
                                            />
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">Contact Phone</label>
                                        <div className="relative">
                                            <Phone className="absolute left-6 top-1/2 -translate-y-1/2 text-white/20 size-5" />
                                            <input 
                                                value={formData.phoneNumber || ''}
                                                onChange={e => setFormData({...formData, phoneNumber: e.target.value})}
                                                placeholder="+995 ..."
                                                className="w-full h-16 bg-transparent border-2 border-white/10 focus:border-white/30 rounded-[20px] pl-16 pr-6 text-lg font-bold text-white outline-none transition-all placeholder:text-zinc-800"
                                            />
                                        </div>
                                    </div>
                                    <div className="space-y-4">
                                        <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">Booking Policy</label>
                                        <div className="space-y-3">
                                            {[
                                                { id: true, label: 'Instant Booking', desc: 'Guests book immediately' },
                                                { id: false, label: 'Manual Approval', desc: 'You review each request' }
                                            ].map((policy) => (
                                                <button 
                                                    key={String(policy.id)} 
                                                    onClick={() => setFormData({...formData, instantBooking: policy.id})}
                                                    className={`w-full p-6 h-20 rounded-[20px] border-2 text-left flex items-center justify-between transition-all ${formData.instantBooking === policy.id ? 'bg-[#0C0C0E] border-white/40 text-white shadow-xl' : 'bg-white/5 border-white/5 text-zinc-500'}`}
                                                >
                                                    <div className="flex flex-col">
                                                        <span className="font-black text-sm uppercase tracking-wider">{policy.label}</span>
                                                        <span className={`text-[10px] font-bold ${formData.instantBooking === policy.id ? 'text-white/60' : 'text-zinc-600'}`}>{policy.desc}</span>
                                                    </div>
                                                    {formData.instantBooking === policy.id && <Check className="size-5" />}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {getStepId(step) === 'offers' && (
                            <motion.div key="offers" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-12">
                                <div className="space-y-4">
                                    <div className="flex items-center gap-3">
                                        <h2 className="text-4xl font-black text-white leading-tight tracking-tight">Exclusive Offers</h2>
                                        <Sparkles className="size-10 text-white fill-white" />
                                    </div>
                                    <p className="text-zinc-500 font-medium text-lg italic">Add special perks for Gezi premium members.</p>
                                </div>
                                <div className="space-y-6">
                                    <div className="space-y-3">
                                        {offers.map((offer, idx) => (
                                            <div key={offer.id} className="p-6 bg-white/5 border-2 border-white/10 rounded-[30px] flex items-center justify-between animate-view-open">
                                                <div className="flex-1 min-w-0 pr-4">
                                                    <p className="text-white font-black text-sm uppercase tracking-wider truncate">{offer.title}</p>
                                                    <p className="text-zinc-500 font-bold text-[10px] truncate">{offer.description}</p>
                                                </div>
                                                <div className="flex items-center gap-4">
                                                    <span className="text-white font-black">₾{offer.price}</span>
                                                    <button onClick={() => handleRemoveOffer(offer.id)} className="size-10 rounded-full bg-white/5 text-zinc-500 hover:text-red-500 transition-colors flex items-center justify-center">
                                                        <X size={18} />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {showOfferForm ? (
                                        <div className="p-8 bg-white/5 border-2 border-white/10 rounded-[40px] space-y-6 animate-view-open">
                                            <div className="space-y-2">
                                                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest ml-1">Offer Title</label>
                                                <input 
                                                    value={newOffer.title || ''} 
                                                    onChange={e => setNewOffer({...newOffer, title: e.target.value})}
                                                    className="w-full h-14 bg-white/5 border-2 border-white/10 rounded-[20px] px-6 text-white font-bold outline-none focus:border-white/30"
                                                    placeholder="e.g. Free Welcome Wine"
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest ml-1">Explanation</label>
                                                <input 
                                                    value={newOffer.description || ''} 
                                                    onChange={e => setNewOffer({...newOffer, description: e.target.value})}
                                                    className="w-full h-14 bg-white/5 border-2 border-white/10 rounded-[20px] px-6 text-white font-bold outline-none focus:border-white/30"
                                                    placeholder="Short one-line detail"
                                                />
                                            </div>
                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="space-y-2">
                                                    <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest ml-1">Member Price (₾)</label>
                                                    <input 
                                                        type="number" 
                                                        value={newOffer.price || ''} 
                                                        onChange={e => setNewOffer({...newOffer, price: Number(e.target.value)})}
                                                        className="w-full h-14 bg-white/5 border-2 border-white/10 rounded-[20px] px-6 text-white font-bold outline-none focus:border-white/30"
                                                        placeholder="0"
                                                    />
                                                </div>
                                                <div className="flex items-end">
                                                    <button onClick={handleAddOffer} className="w-full h-14 bg-white text-black rounded-[20px] font-black text-xs uppercase tracking-widest hover:bg-zinc-200 transition-all active:scale-95">Add Offer</button>
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        <button onClick={() => setShowOfferForm(true)} className="w-full h-24 bg-white/5 border-2 border-dashed border-white/10 rounded-[40px] flex items-center justify-center gap-3 text-zinc-500 hover:text-white hover:border-white/20 transition-all group">
                                            <div className="size-10 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-white/10 transition-all">
                                                <Plus size={20} />
                                            </div>
                                            <span className="font-black text-sm uppercase tracking-widest">Create Exclusive Perk</span>
                                        </button>
                                    )}
                                </div>
                            </motion.div>
                        )}

                        {getStepId(step) === 'review' && (
                            <motion.div key="review" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-12">
                                <div className="space-y-4">
                                    <h2 className="text-4xl font-black text-white leading-tight tracking-tight">Final Review</h2>
                                    <p className="text-zinc-500 font-medium text-lg italic">Ready as it gets. One last look.</p>
                                </div>
                                <div className="p-8 bg-white/5 border-2 border-white/10 rounded-[40px] space-y-8 shadow-[0_32px_64px_-12px_rgba(0,0,0,0.8)]">
                                    <div className="flex gap-6 items-center">
                                        <div className="size-24 rounded-[30px] overflow-hidden border-2 border-white/10 shrink-0">
                                            <img src={formData.image || ''} className="w-full h-full object-cover" />
                                        </div>
                                        <div className="space-y-1">
                                            <h3 className="text-2xl font-black text-white leading-tight">{formData.name}</h3>
                                            <div className="flex items-center gap-2">
                                                <div className="px-2 py-0.5 bg-white text-black text-[8px] font-black uppercase tracking-widest rounded-md">{formData.type}</div>
                                                <div className="text-[10px] font-bold text-zinc-600 tracking-tight">{formData.location}</div>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-6">
                                        <div className="space-y-1">
                                            <div className="text-[8px] font-black text-zinc-700 uppercase tracking-widest">Policy</div>
                                            <div className="text-xs font-bold text-white">{formData.instantBooking ? 'Instant Booking' : 'Manual Approval'}</div>
                                        </div>
                                        <div className="space-y-1">
                                            <div className="text-[8px] font-black text-zinc-700 uppercase tracking-widest">Vibe</div>
                                            <div className="text-xs font-bold text-white">{formData.locationVibe || 'Unset'}</div>
                                        </div>
                                    </div>
                                    <div className="space-y-4">
                                        <div className="text-[8px] font-black text-zinc-700 uppercase tracking-widest">Offers</div>
                                        <div className="flex flex-wrap gap-2">
                                            {offers.length > 0 ? offers.map(o => (
                                                <div key={o.id} className="px-3 py-1.5 bg-white/5 border border-white/5 rounded-full text-[10px] font-bold text-white/60">₾{o.price} - {o.title}</div>
                                            )) : <span className="text-[10px] font-bold text-zinc-800 italic">No exclusive offers added</span>}
                                        </div>
                                    </div>
                                    <div className="pt-6 border-t border-white/5 flex items-center gap-3 text-zinc-600">
                                        <Info size={16} />
                                        <p className="text-[10px] font-medium italic">By publishing, you agree to our Partner Guidelines and Booking Terms.</p>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            {/* Expanded Full-screen map modal */}
            <AnimatePresence>
                {isMapExpanded && (
                    <motion.div 
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 20 }}
                        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                        className="fixed inset-0 z-[6000] bg-[#0C0C0E] flex flex-col"
                    >
                        <div className="absolute top-0 left-0 right-0 z-[6010] p-6 flex justify-between items-start pointer-events-none">
                            <button
                                onClick={() => setIsMapExpanded(false)}
                                className="pointer-events-auto size-12 rounded-full bg-white dark:bg-black/80 backdrop-blur-xl flex items-center justify-center text-zinc-900 dark:text-white shadow-2xl border border-zinc-200 dark:border-white/10 active:scale-90 transition-all"
                            >
                                <span className="material-symbols-outlined text-xl">close</span>
                            </button>
                        </div>

                        <MapContainer
                            center={[formData.lat || 41.7151, formData.lng || 44.8271]}
                            zoom={16}
                            style={{ height: '100%', width: '100%' }}
                            scrollWheelZoom={true}
                            zoomControl={false}
                            touchZoom={true}
                            doubleClickZoom={true}
                            attributionControl={false}
                        >
                            <TileLayer
                                url="https://mt0.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}"
                            />
                            <MapCenterTracker onCenterChange={async (lat, lng) => {
                                setFormData(prev => ({ ...prev, lat, lng }));
                                const { city, region } = await reverseGeocode(lat, lng);
                                if (city || region) {
                                    setFormData(prev => ({ ...prev, city: city || prev.city, region: region || prev.region }));
                                }
                            }} />
                            <MapRevalidator />
                        </MapContainer>

                        {/* Center pin helper */}
                        <div className="absolute top-1/2 left-1/2 pointer-events-none z-[6005]" style={{ transform: 'translate(-50%, -100%)' }}>
                            <div className="relative flex flex-col items-center">
                                <span className="material-symbols-outlined text-[#EA4335] text-[44px] drop-shadow-md z-[2]" style={{ fontVariationSettings: "'FILL' 1" }}>location_on</span>
                                <div className="w-4 h-1.5 bg-black/40 rounded-[100%] absolute bottom-[-2px] blur-[1.5px] z-[1]"></div>
                            </div>
                        </div>

                        <div className="absolute bottom-10 left-0 right-0 px-6 flex justify-center pointer-events-none z-[6010]">
                            <button
                                onClick={() => setIsMapExpanded(false)}
                                className="pointer-events-auto bg-white hover:bg-zinc-100 text-black px-8 py-4 rounded-full text-xs font-black uppercase tracking-widest shadow-2xl active:scale-95 transition-all"
                            >
                                Confirm Pin Location
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Footer */}
            <footer className="py-5 px-6 bg-[#0C0C0E] fixed bottom-0 left-0 right-0 z-[1100]">
                <div className="max-w-xl mx-auto space-y-5">
                    {/* Progress Bar */}
                    <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                        <motion.div 
                            className="h-full bg-white"
                            initial={{ width: 0 }}
                            animate={{ width: `${(step / totalSteps) * 100}%` }}
                            transition={{ duration: 0.8, ease: [0.32, 0.72, 0, 1] }}
                        />
                    </div>
                    
                    <div className="flex items-center justify-between">
                        <button 
                            onClick={handleBack}
                            className="text-zinc-600 hover:text-white text-sm font-bold transition-colors underline underline-offset-4"
                        >
                            {step === 1 ? 'Cancel' : 'Previous'}
                        </button>

                        <button 
                            onClick={handleNext} 
                            disabled={isLoading} 
                            className="h-12 px-10 bg-white text-black rounded-xl font-black tracking-tight text-xs flex items-center justify-center active:scale-95 transition-all shadow-2xl disabled:opacity-50 hover:bg-zinc-100"
                        >
                            {isLoading ? (
                                <div className="size-5 border-2 border-black/20 border-t-black rounded-full animate-spin" />
                            ) : (
                                step === totalSteps ? 'Publish Listing' : 'Next'
                            )}
                        </button>
                    </div>
                </div>
            </footer>
        </div>
    );
};

export default CreateBusinessListingWizard;
