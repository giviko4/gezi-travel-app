import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { ExtendedProfile, Tour, UserRole } from '../types';
import { supabase } from '../supabase';
import { uploadImageToStorage } from '../services/imageUtils';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import * as L from 'leaflet';
import { WineEntry } from '../components/CreateWineSelection';
import AvailabilitySelector from '../components/AvailabilitySelector';
import { reverseGeocode } from '../services/geocodingService';
import { getCurrentLocation } from '../services/geolocation';
import { toast } from 'sonner';
import wineCellarBg from '../src/assets/images/wine_cellar.jpg';
import { GEORGIA_REGIONS } from '../constants';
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
  addDays, 
  isAfter, 
  isBefore, 
  startOfDay,
  eachDayOfInterval
} from 'date-fns';
import { X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { 
  WINE_EXPERIENCE_TRANSLATIONS, 
  getLocalizedExperienceTypes, 
  getLocalizedFoodPairings, 
  getLocalizedFeatures, 
  getLocalizedAtmosphereOptions, 
  getLocalizedMethods 
} from '../wineExperienceTranslations';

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
const LocationPicker = ({ position, onLocationSelect, isExpanded }: { position: { lat: number, lng: number } | null, onLocationSelect: (lat: number, lng: number) => void, isExpanded: boolean }) => {
    useMapEvents({
        click(e) {
            if (isExpanded) {
              onLocationSelect(e.latlng.lat, e.latlng.lng);
            }
        },
    });

    return position ? <Marker position={[position.lat, position.lng]} icon={pinIcon} /> : null;
};

// Component to handle map clicks for inline entry
const MapEvents = ({ setFormData }: { setFormData: React.Dispatch<React.SetStateAction<any>> }) => {
  useMapEvents({
    click(e) {
      setFormData(prev => ({
        ...prev,
        lat: e.latlng.lat,
        lng: e.latlng.lng
      }));
    },
  });
  return null;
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
}

const CurrentLocationButton = ({ onLocationSelect, onLocating }: { onLocationSelect: (lat: number, lng: number) => void, onLocating: (loading: boolean) => void }) => {
  const map = useMap();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (containerRef.current) {
      L.DomEvent.disableClickPropagation(containerRef.current);
      L.DomEvent.disableScrollPropagation(containerRef.current);
    }
  }, []);
  
  const handleGetLocation = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onLocating(true);
    try {
      const coords = await getCurrentLocation();
      if (coords) {
        map.flyTo([coords.lat, coords.lng], 16);
        onLocationSelect(coords.lat, coords.lng);
      } else {
        toast.error('Unable to access GPS location. Please enable location permission.');
      }
    } finally {
      onLocating(false);
    }
  };

  return (
    <div ref={containerRef} className="absolute bottom-24 right-6 z-[400]">
      <button
        onClick={handleGetLocation}
        className="size-12 rounded-full bg-white shadow-xl flex items-center justify-center text-zinc-900 hover:bg-zinc-100 transition-all active:scale-95 border-none cursor-pointer"
        title="Current Location"
      >
        <span className="material-symbols-outlined">my_location</span>
      </button>
    </div>
  );
};

interface CreateWineExperienceProps {
  onBack: () => void;
  onPublish: (savedData?: any) => void;
  userProfile: ExtendedProfile;
  tourId?: string;
}

type Step = 0 | 1 | 2 | 3 | 4;

const EXPERIENCE_TYPES = [
  { id: 'Wine Tastings', label: 'Wine Tastings', icon: 'wine_bar', subtext: 'Heritage & Tasting' },
  { id: 'Cellar Tours', label: 'Cellar Tours', icon: 'door_front', subtext: 'Barrels & History' },
  { id: 'Vineyard Walks', label: 'Vineyard Walks', icon: 'park', subtext: 'Nature & Terroir' },
  { id: 'Culinary Experiences', label: 'Culinary Experiences', icon: 'restaurant', subtext: 'Food & Flavors' },
  { id: 'Private Feasts', label: 'Private Feasts', icon: 'groups', subtext: 'Supra Traditions' },
  { id: 'Historical Tours', label: 'Historical Tours', icon: 'account_balance', subtext: 'Culture & Sites' },
  { id: 'Masterclasses', label: 'Masterclasses', icon: 'school', subtext: 'Artisan Crafts' },
  { id: 'Logistics', label: 'Logistics', icon: 'commute', subtext: 'City-to-City' },
];

const WINE_COLORS = [
  { id: 'red', label: 'Red', color: 'bg-[#4E0707]' },
  { id: 'white', label: 'White', color: 'bg-[#F3E5AB]' },
  { id: 'amber', label: 'Amber', color: 'bg-[#D4AF37]' },
  { id: 'rose', label: 'Rose', color: 'bg-[#FFC0CB]' },
];

const FOOD_PAIRING_OPTIONS = [
  { id: 'cheese', label: 'Cheese Board', tags: ['Salty', 'Rich', 'Creamy'] },
  { id: 'dinner', label: 'Full Dinner', tags: ['Savory', 'Hearty', 'Traditional'] },
  { id: 'snacks', label: 'Local Snacks', tags: ['Crunchy', 'Salty', 'Authentic'] },
  { id: 'chocolate', label: 'Chocolate', tags: ['Sweet', 'Rich', 'Velvety'] },
  { id: 'dried', label: 'Dried Fruits & Nuts', tags: ['Sweet', 'Nutty', 'Natural'] },
  { id: 'seasonal', label: 'Seasonal Fruits', tags: ['Fresh', 'Sweet', 'Juicy'] },
];

const FEATURE_OPTIONS = [
  { id: 'organic', label: 'Organic' },
  { id: 'family', label: 'Family Owned' },
  { id: 'view', label: 'Scenic View' },
  { id: 'history', label: 'Historical' },
  { id: 'award', label: 'Award Winning' },
];

const ATMOSPHERE_OPTIONS = [
  'Historic', 'Modern', 'Cozy', 'Traditional', 'Panoramic View', 'Underground', 'Quiet', 'Lively', 'Boutique'
];


const CreateWineExperience: React.FC<CreateWineExperienceProps> = ({ onBack, onPublish, userProfile, tourId }) => {
  const [step, setStep] = useState<Step>(1);
  const [subStep, setSubStep] = useState(0);
  const [gastroSubStep, setGastroSubStep] = useState<-1 | number>(-1);

  const { language, setLanguage } = useLanguage();
  const tr = WINE_EXPERIENCE_TRANSLATIONS[language] || WINE_EXPERIENCE_TRANSLATIONS.en;
  const experienceTypes = getLocalizedExperienceTypes(language);
  const foodPairingOptions = getLocalizedFoodPairings(language);
  const featureOptions = getLocalizedFeatures(language);
  const atmosphereOptions = getLocalizedAtmosphereOptions(language);
  const methodOptions = getLocalizedMethods(language);

  // Smart Default for Sommelier
  const isSommelier = userProfile?.role === UserRole.SOMMELIER || String(userProfile?.role).toLowerCase() === 'sommelier';
  const defaultType = isSommelier ? 'Wine Tastings' : 'Wine Tastings';

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    type: defaultType,
    wineCount: 3,
    wineColors: [] as string[],
    foodPairing: 'snacks',
    wineSelection: [] as WineEntry[],
    food_pairings: [] as string[],
    gastronomy: [] as { 
      name: string; 
      wine: string; 
      logic: string; 
      tips: string; 
      tags: string[] 
    }[],
    highlights: [] as string[],
    itinerary: [] as { time: string; title: string; description: string; image: string; }[],
    customFoodPairing: '',
    customHighlight: '',
    isVintage: false,
    duration: '2 hours',
    maxGroupSize: 6,
    price: 0,
    pricingType: 'guest' as 'guest' | 'group',
    location: '',
    city: '',
    region: '',
    lat: null as number | null,
    lng: null as number | null,
    image: '',
    gallery: [] as string[],
    luggagePolicyType: 'none' as 'none' | 'small_bags' | 'no_luggage' | 'limited' | 'custom',
    luggagePolicyCustomText: '',
    isPrivateAccess: false,
    atmosphere_tags: [] as string[],
    atmosphere_description: '',
    is_wheelchair_accessible: false,
    is_child_friendly: false,
    special_requests_support: false,
    base_clients_count: userProfile?.base_clients_count || 0,
    hourly_rate: userProfile?.hourly_rate || 0,
    base_rating: userProfile?.base_rating || 5.0,
    base_review_count: userProfile?.base_review_count || 1,
    booking_policy: 'instant' as 'instant' | 'request',
    cancellation_policy: 'flexible',
    refund_window: 24,
    availability_start: '09:00',
    availability_end: '18:00',
    selected_availability: [] as string[],
    tasting_flight: [] as WineEntry[],
  });
  const [activeWineIndex, setActiveWineIndex] = useState(0);

  const safeSetItem = (key: string, value: string) => {
    if (value.length > 2000000) {
      console.warn(`Data for ${key} is too large. Skipping cache.`);
      return;
    }
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      if (e instanceof DOMException && (
        e.name === 'QuotaExceededError' ||
        e.name === 'NS_ERROR_DOM_QUOTA_REACHED'
      )) {
        console.error('Cache cleared due to limit');
        localStorage.clear();
        try {
          localStorage.setItem(key, value);
        } catch (retryError) {
          console.error('LocalStorage still failing after clear.', retryError);
        }
      }
    }
  };

  const syncTastingFlightToCache = (updatedFlight: WineEntry[]) => {
    if (!userProfile?.id) return;
    const cacheKey = `appData_${userProfile.id}`;
    try {
      const cachedStr = localStorage.getItem(cacheKey);
      if (cachedStr) {
        const cacheData = JSON.parse(cachedStr);
        if (!cacheData.tours) {
          cacheData.tours = [];
        }
        
        if (tourId) {
          let foundObj = false;
          cacheData.tours = cacheData.tours.map((t: any) => {
            if (String(t.id) === String(tourId)) {
              foundObj = true;
              return { ...t, tasting_flight: updatedFlight };
            }
            return t;
          });
          if (!foundObj) {
            cacheData.tours.push({ id: tourId, tasting_flight: updatedFlight });
          }
        } else {
          cacheData.draft_tasting_flight = updatedFlight;
        }
        
        safeSetItem(cacheKey, JSON.stringify(cacheData));
      } else {
        const newCacheObj: any = { tours: [] };
        if (tourId) {
          newCacheObj.tours.push({ id: tourId, tasting_flight: updatedFlight });
        } else {
          newCacheObj.draft_tasting_flight = updatedFlight;
        }
        safeSetItem(cacheKey, JSON.stringify(newCacheObj));
      }
    } catch (e) {
      console.error("Failed to sync tasting flight to cache:", e);
    }
  };

  const handleActiveWineFieldUpdate = (field: string, value: any) => {
    setFormData(prev => {
      const updatedFlight = [...prev.tasting_flight];
      if (updatedFlight[activeWineIndex]) {
        updatedFlight[activeWineIndex] = {
          ...updatedFlight[activeWineIndex],
          [field]: value
        };
      }
      
      const newFormData = { ...prev, tasting_flight: updatedFlight };
      syncTastingFlightToCache(updatedFlight);
      return newFormData;
    });
  };

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isMapExpanded, setIsMapExpanded] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [showAllFoodPairings, setShowAllFoodPairings] = useState(false);
  const [showAllFeatures, setShowAllFeatures] = useState(false);
  const [showAllRegions, setShowAllRegions] = useState(false);
  const [showAllMethods, setShowAllMethods] = useState(false);
  const [isLoaded, setIsLoaded] = useState(!tourId);
  const [itineraryImageIndex, setItineraryImageIndex] = useState<number | null>(null);
  const [showStepCreator, setShowStepCreator] = useState(false);
  const [editingStepIndex, setEditingStepIndex] = useState<number | null>(null);
  const [creatorSubStep, setCreatorSubStep] = useState(1);
  const [newStepData, setNewStepData] = useState({ title: '', time: '', description: '', image: '' });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const additionalFileInputRef = useRef<HTMLInputElement>(null);
  const itineraryFileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (tourId) {
      const fetchTour = async () => {
        setIsLoaded(false);
        try {
          const { data, error } = await supabase
            .from('tours')
            .select('*, availability(*)')
            .eq('id', tourId)
            .single();
          
          if (data && !error) {
            setFormData({
              title: data.title || '',
              description: data.description || '',
              type: data.category || data.listing_category || 'Wine Tastings',
              wineCount: data.wine_selection?.length || 3,
              wineColors: data.types?.filter((t: string) => ['red', 'white', 'amber', 'rose'].includes(t.toLowerCase())) || [],
              foodPairing: 'snacks', // Default
              wineSelection: data.wine_selection || [],
              tasting_flight: data.tasting_flight || [],
              food_pairings: data.food_pairings || [],
              gastronomy: data.gastronomy || [],
              highlights: data.highlights || [],
              itinerary: data.itinerary || [],
              customFoodPairing: '',
              customHighlight: '',
              isVintage: false,
              duration: data.duration || '2 hours',
              maxGroupSize: data.max_participants || 6,
              price: data.price || 0,
              pricingType: (data.pricing_type as 'guest' | 'group') || 'guest',
              location: data.location || '',
              city: (data as any).city || '',
              region: (data as any).region || '',
              lat: data.lat || null,
              lng: data.lng || null,
              image: data.image || '',
              gallery: data.gallery || [],
              luggagePolicyType: data.luggage_policy_type || 'none',
              luggagePolicyCustomText: data.luggage_policy_custom_text || '',
              isPrivateAccess: data.is_private_access || false,
              atmosphere_tags: data.atmosphere_tags || [],
              atmosphere_description: data.atmosphere_description || '',
              is_wheelchair_accessible: data.is_wheelchair_accessible || false,
              is_child_friendly: data.is_child_friendly || false,
              special_requests_support: data.special_requests_support || false,
              booking_policy: data.booking_policy || 'instant',
              cancellation_policy: data.cancellation_policy || 'flexible',
              refund_window: data.refund_window || 24,
              availability_start: data.availability_start || '09:00',
              availability_end: data.availability_end || '18:00',
              selected_availability: (data.availability || [])
                .filter((a: any) => a.status === 'available')
                .map((a: any) => format(new Date(a.date), 'yyyy-MM-dd')),
            });
          }
        } catch (err) {
          console.error("Error loading tour:", err);
        } finally {
          setIsLoaded(true);
        }
      };
      fetchTour();
    }
  }, [tourId]);

  const getSubStepCount = (mainStep: number) => {
    switch (mainStep) {
      case 1: return 2; // Title & Description, Type
      case 2: return 5; // Wine Core, Wine Profile, Gastronomy, Features, Vibe
      case 3: return 5; // Itinerary, Logistics (Price/Pax), Time & Place (with Map), Protocol, Cancellation Policy
      case 4: return 3; // Media, Calendar, Publish
      default: return 0;
    }
  };

  const handleBack = () => {
    // Intercept Gastronomy sub-step handler
    if (step === 2 && subStep === 2) {
      if (gastroSubStep > 0) {
        setGastroSubStep(prev => prev - 1);
        return;
      } else if (gastroSubStep === 0) {
        setGastroSubStep(-1);
        return;
      }
    }

    if (step === 2 && subStep === 1) {
      if (activeWineIndex > 0) {
        setActiveWineIndex(prev => prev - 1);
        return;
      } else {
        setSubStep(0);
        return;
      }
    }

    if (subStep > 0) {
      setSubStep(prev => prev - 1);
    } else if (step > 1) {
      const prevStep = (step - 1) as Step;
      setStep(prevStep);
      setSubStep(getSubStepCount(prevStep) - 1);
    } else {
      onBack();
    }
  };

  const handleNext = () => {
    // Intercept Gastronomy sub-step handler
    if (step === 2 && subStep === 2) {
      if (gastroSubStep === -1 && formData.gastronomy.length > 0) {
        setGastroSubStep(0);
        return;
      } else if (gastroSubStep >= 0 && gastroSubStep < formData.gastronomy.length - 1) {
        setGastroSubStep(prev => prev + 1);
        return;
      } else {
        // Reset subflow when moving out of gastronomy subStep
        setGastroSubStep(-1);
      }
    }

    if (step === 2 && subStep === 0) {
      let currentFlight = [...formData.tasting_flight];
      if (formData.wineSelection[0]?.name) {
        const nextWine = { ...formData.wineSelection[0] };
        currentFlight = [...currentFlight, nextWine];
        setFormData(prev => ({
          ...prev,
          tasting_flight: currentFlight,
          wineSelection: [] // clear input
        }));
        syncTastingFlightToCache(currentFlight);
      }
      setActiveWineIndex(0);
      setSubStep(1);
      return;
    }

    if (step === 2 && subStep === 1) {
      if (activeWineIndex < formData.tasting_flight.length - 1) {
        setActiveWineIndex(prev => prev + 1);
        return;
      } else {
        setActiveWineIndex(0);
        setSubStep(2);
        return;
      }
    }

    const maxSubSteps = getSubStepCount(step);
    if (subStep < maxSubSteps - 1) {
      setSubStep(prev => prev + 1);
    } else if (step < 4) {
      setStep(prev => (prev + 1) as Step);
      setSubStep(0);
    } else {
      handleSubmit();
    }
  };

  const handleToggleFoodPairing = (label: string) => {
    setFormData(prev => {
      const isSelected = prev.food_pairings.includes(label);
      const newPairings = isSelected
        ? prev.food_pairings.filter(p => p !== label)
        : [...prev.food_pairings, label];
      
      // Sync gastronomy objects
      let newGastronomy = [...prev.gastronomy];
      if (isSelected) {
        newGastronomy = newGastronomy.filter(g => g.name !== label);
      } else {
        const defaultTags = foodPairingOptions.find(o => o.label === label || o.id === label)?.tags || [];
        newGastronomy.push({
          name: label,
          wine: '',
          logic: '',
          tips: '',
          tags: defaultTags
        });
      }

      return {
        ...prev,
        food_pairings: newPairings,
        gastronomy: newGastronomy
      };
    });
  };

  const handleToggleFeature = (label: string) => {
    setFormData(prev => ({
      ...prev,
      highlights: prev.highlights.includes(label)
        ? prev.highlights.filter(h => h !== label)
        : [...prev.highlights, label]
    }));
  };

  const handleWineFieldUpdate = (field: string, value: any) => {
    setFormData(prev => {
      const wines = prev.wineSelection && prev.wineSelection.length > 0
        ? [...prev.wineSelection]
        : [{ id: Math.random().toString(36).substr(2, 9), name: '', type: 'RED', color: 'Red', region: '', year: new Date().getFullYear().toString(), method: 'Classic Method', abv: '', notes: '', body: 3 }];
      
      wines[0] = { ...wines[0], [field]: value };
      return { ...prev, wineSelection: wines };
    });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, isAdditional: boolean = false) => {
    const file = e.target.files?.[0];
    if (file) {
      const uploadedUrl = await uploadImageToStorage(file, 'wine', userProfile?.id, 1200, 0.78);
      
      if (isAdditional) {
        setFormData(prev => ({ ...prev, gallery: [...prev.gallery, uploadedUrl] }));
      } else {
        setFormData(prev => ({ ...prev, image: uploadedUrl }));
      }
      
      // Clear input value
      e.target.value = '';
    }
  };

  const handleItineraryImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const uploadedUrl = await uploadImageToStorage(file, 'wine-itinerary', userProfile?.id, 1000, 0.75);
        if (showStepCreator) {
          setNewStepData(prev => ({ ...prev, image: uploadedUrl }));
        } else if (itineraryImageIndex !== null) {
          const newItinerary = [...formData.itinerary];
          newItinerary[itineraryImageIndex] = { ...newItinerary[itineraryImageIndex], image: uploadedUrl };
          setFormData({ ...formData, itinerary: newItinerary });
          setItineraryImageIndex(null);
        }
      } catch (err) {
        console.error("Itinerary image upload failed", err);
      } finally {
        // Clear input value to allow selecting same file again
        e.target.value = '';
      }
    }
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    if (!formData.title || !formData.price || !formData.image) {
      alert('Please fill in all required fields (Title, Price, and Image)');
      return;
    }

    if (formData.pricingType === 'group' && !formData.maxGroupSize) {
      alert('Please specify the maximum number of guests for group pricing.');
      return;
    }

    setIsSubmitting(true);
    try {
      // Calculate duration automatically from start and end time
      const [startH, startM] = (formData.availability_start || '09:00').split(':').map(Number);
      const [endH, endM] = (formData.availability_end || '18:00').split(':').map(Number);
      
      let startTotalMins = (startH || 0) * 60 + (startM || 0);
      let endTotalMins = (endH || 0) * 60 + (endM || 0);
      
      // If end time is before start time, assume it's next day (though usually not for experiences)
      if (endTotalMins < startTotalMins) {
        endTotalMins += 24 * 60;
      }
      
      const durationHours = (endTotalMins - startTotalMins) / 60;
      const formattedDuration = `${Math.round(durationHours)} hours`;

      // Construction of more robust payload for Supabase
      // Removing columns that might not exist in the schema cache yet
      const payload: any = {
        guide_id: userProfile.id,
        title: formData.title,
        description: formData.description,
        category: formData.type,
        listing_category: formData.type,
        types: [formData.type],
        price: formData.price,
        pricing_type: formData.pricingType,
        duration: formattedDuration,
        max_participants: formData.maxGroupSize,
        location: formData.location,
        city: formData.city,
        region: formData.region,
        lat: formData.lat || null,
        lng: formData.lng || null,
        image: formData.image,
        gallery: formData.gallery,
        status: 'published',
        wine_selection: formData.wineSelection,
        tasting_flight: formData.tasting_flight,
        gastronomy: formData.gastronomy,
        booking_policy: formData.booking_policy,
        cancellation_policy: formData.cancellation_policy,
        refund_window: formData.refund_window,
        availability_start: formData.availability_start,
        availability_end: formData.availability_end,
        atmosphere_description: formData.atmosphere_description,
        atmosphere_tags: formData.atmosphere_tags,
        updated_at: new Date().toISOString()
      };

      // Add these ONLY if they are likely to exist (checking CreateTourWizard's success)
      // These will fail if the SQL migration above wasn't run yet
      if (formData.itinerary && formData.itinerary.length > 0) payload.itinerary = formData.itinerary;
      if (formData.food_pairings && formData.food_pairings.length > 0) payload.food_pairings = formData.food_pairings;
      if (formData.highlights && formData.highlights.length > 0) payload.highlights = formData.highlights;

      console.log('Submitting Experience Payload:', payload);

      let error;
      let savedTourId = tourId;

      if (tourId) {
        const { error: updateError } = await supabase
          .from('tours')
          .update(payload)
          .eq('id', tourId);
        error = updateError;
      } else {
        const { data: insertData, error: insertError } = await supabase
          .from('tours')
          .insert([payload])
          .select('id')
          .single();
        error = insertError;
        if (insertData) savedTourId = insertData.id;
      }

      if (error) {
        console.error('Supabase Error:', error);
        throw new Error(error.message || 'Failed to save experience');
      }

      // Save availability
      if (savedTourId && formData.selected_availability.length > 0) {
        // First clear existing if update
        if (tourId) {
          await supabase.from('availability').delete().eq('listing_id', tourId);
        }

        const availabilityPayload = formData.selected_availability.map(date => ({
          listing_id: savedTourId,
          date: date,
          status: 'available'
        }));

        const { error: availError } = await supabase
          .from('availability')
          .insert(availabilityPayload);

        if (availError) {
          console.error('Availability Save Error:', availError);
        }
      }

      // Surgical update to profile for professional details and set role to Sommelier if not already
      const profileUpdates: any = { 
          base_clients_count: formData.base_clients_count,
          hourly_rate: formData.hourly_rate,
          base_rating: formData.base_rating,
          base_review_count: formData.base_review_count,
          is_full_detail: true
      };

      if (userProfile.role !== 'Sommelier') {
          profileUpdates.role = 'Sommelier';
      }

      const { error: profileError } = await supabase
        .from('profiles')
        .update(profileUpdates)
        .eq('id', userProfile.id);

      if (profileError) {
        console.error('Profile Update Error:', profileError);
      } else {
        // Sync with appData cache
        const cacheKey = `appData_${userProfile.id}`;
        try {
            const cachedDataStr = localStorage.getItem(cacheKey);
            if (cachedDataStr) {
                const appData = JSON.parse(cachedDataStr);
                if (appData.userProfile) {
                    appData.userProfile.base_clients_count = formData.base_clients_count;
                    appData.userProfile.hourly_rate = formData.hourly_rate;
                    appData.userProfile.base_rating = formData.base_rating;
                    appData.userProfile.base_review_count = formData.base_review_count;
                    appData.userProfile.is_full_detail = true;
                    if (userProfile.role !== 'Sommelier') {
                        appData.userProfile.role = 'Sommelier';
                    }
                    localStorage.setItem(cacheKey, JSON.stringify(appData));
                }
            }
        } catch (cacheErr) {
            console.error('Error syncing cache:', cacheErr);
        }
      }

      console.log('Publish successful');
      
      // Surgical Local Update through onPublish callback
      if (onPublish) {
        onPublish({ 
          ...payload, 
          id: savedTourId, 
          availability: (formData.selected_availability || []).map(date => ({ date, status: 'available' })) 
        });
      }

      // Redirect to My Listings as requested
      navigate('/sommelier/listings');
    } catch (err: any) {
      console.error('Submission failed:', err);
      alert(`Submission failed: ${err.message || 'An unknown error occurred'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateWine = (field: keyof WineEntry, value: any) => {
    setFormData(prev => {
      const wines = [...prev.wineSelection];
      if (wines.length === 0) {
        wines.push({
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
        });
      }
      wines[0] = { ...wines[0], [field]: value };
      return { ...prev, wineSelection: wines };
    });
  };

  const handleAddToFlight = () => {
    setFormData(prev => {
      const currentWine = prev.wineSelection[0] || {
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

      if (!currentWine.name) {
        alert("Please enter at least a name for the current wine before adding to flight.");
        return prev;
      }

      // Add current wine to tasting_flight
      const newTastingFlight = [...(prev.tasting_flight || []), { ...currentWine }];
      
      // Reset current wine selection for next entry
      const nextWine: WineEntry = {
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

      // Stay on heritage step (subStep 0) but clear inputs
      setSubStep(0);

      return {
        ...prev,
        tasting_flight: newTastingFlight,
        wineSelection: [nextWine]
      };
    });
  };

  const handleRemoveFromFlight = (idx: number) => {
    setFormData(prev => ({
      ...prev,
      tasting_flight: prev.tasting_flight.filter((_, i) => i !== idx)
    }));
  };

  const handleEditFromFlight = (idx: number) => {
    setFormData(prev => {
      const wineToEdit = prev.tasting_flight[idx];
      // Keep current entry if it has data? Or just overwrite?
      // User says "populate the current Heritage and Flavor fields with that wine's data"
      return {
        ...prev,
        tasting_flight: prev.tasting_flight.filter((_, i) => i !== idx),
        wineSelection: [{ ...wineToEdit }]
      };
    });
    setSubStep(0); // Return to Heritage to start editing
  };

  const currentWine = formData.wineSelection[0] || {
    id: '',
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

  return (
    <div className="fixed inset-0 z-[200] bg-[#0C0C0E] text-white flex flex-col animate-view-open">
      {/* Header - Hidden for Step 0 */}
      {step !== 0 && (
        <header className="px-6 py-3 w-full bg-[#0C0C0E] sticky top-0 z-30 flex items-center justify-between border-b border-white/5">
          <button 
            onClick={onBack}
            className="size-10 rounded-full flex items-center justify-center bg-white/5 border border-white/10 text-white hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
            title="Back to Profile"
          >
            <span className="material-symbols-outlined text-lg">arrow_back</span>
          </button>
          
          <div className="flex items-center gap-1 bg-white/5 rounded-full p-1 border border-white/10">
            {(['ka', 'ru', 'en'] as const).map(lang => (
              <button
                key={lang}
                type="button"
                onClick={() => setLanguage(lang)}
                className={`px-2.5 py-0.5 text-xs font-bold rounded-full transition-all ${
                  language === lang ? 'bg-white text-black shadow' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {lang.toUpperCase()}
              </button>
            ))}
          </div>
        </header>
      )}

      {/* Content */}
      <main className={`flex-1 ${step === 0 ? 'overflow-hidden p-0' : 'overflow-y-auto px-6 py-8 pb-32'}`}>
        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.div 
              key="step0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="relative h-full flex flex-col bg-[#0C0C0E]"
            >
              {/* Image Section */}
              <div className="relative h-[60%] w-full overflow-hidden">
                <img 
                  src="https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?q=80&w=1200&auto=format&fit=crop" 
                  alt="Wine Cellar" 
                  className="w-full h-full object-cover"
                />
                {/* Gradient Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent" />
                
                {/* Top Nav & Language Bar */}
                <div className="absolute top-8 left-8 right-8 flex items-center justify-between z-20">
                  <button 
                    onClick={onBack}
                    className="size-12 rounded-full flex items-center justify-center bg-black/20 backdrop-blur-md border border-white/10 text-white active:scale-95 transition-all"
                  >
                    <span className="material-symbols-outlined">arrow_back</span>
                  </button>
                  <div className="flex items-center gap-1 bg-black/40 backdrop-blur-md rounded-full p-1 border border-white/10">
                    {(['ka', 'ru', 'en'] as const).map(lang => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => setLanguage(lang)}
                        className={`px-2.5 py-1 text-xs font-bold rounded-full transition-all ${
                          language === lang ? 'bg-white text-black shadow' : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {lang.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Text Section */}
              <div className="flex-1 px-8 pt-10 pb-12 flex flex-col justify-between">
                <div className="space-y-6">
                  <motion.h1 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                    className="text-[44px] font-serif font-light text-white leading-tight tracking-tight"
                  >
                    {tr.heroTitle}
                  </motion.h1>
                  <motion.p 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                    className="text-white/60 text-base font-light leading-relaxed max-w-[90%]"
                  >
                    {tr.heroDesc}
                  </motion.p>
                </div>

                <motion.button
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.6, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                  onClick={() => setStep(1)}
                  className="w-full h-16 bg-white text-black rounded-none font-bold uppercase tracking-[0.2em] text-sm active:scale-[0.98] transition-all shadow-2xl"
                >
                  {tr.getStarted}
                </motion.button>
              </div>
            </motion.div>
          )}

          {step === 1 && (
            <motion.div 
              key={`step1-${subStep}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              <section className="space-y-6">
                {subStep === 0 && (
                  <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-12 pt-10"
                  >
                    <div className="space-y-8">
                      <div className="space-y-4">
                        <h2 className="text-3xl font-black text-white leading-tight">{tr.step1_0_heading}</h2>
                        <p className="text-zinc-500 font-medium">{tr.step1_0_subtitle}</p>
                      </div>
                      
                      <div className="space-y-6">
                        <div className="space-y-2">
                          <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">{tr.step1_0_titleLabel}</label>
                          <input 
                            value={formData.title}
                            onChange={e => setFormData({...formData, title: e.target.value})}
                            placeholder={tr.step1_0_titlePlaceholder}
                            autoFocus
                            className="w-full h-16 bg-transparent border-2 border-white/10 focus:border-white/30 rounded-xl px-6 text-xl font-bold text-white outline-none transition-all shadow-xl placeholder:text-zinc-700"
                          />
                        </div>

                        <div className="space-y-2">
                          <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">{tr.step1_0_descLabel}</label>
                          <textarea 
                            value={formData.description}
                            onChange={e => setFormData({...formData, description: e.target.value})}
                            placeholder={tr.step1_0_descPlaceholder}
                            className="w-full h-40 bg-transparent border-2 border-white/10 rounded-xl p-6 text-lg font-medium text-white outline-none focus:border-white/30 transition-all resize-none leading-relaxed shadow-xl placeholder:text-zinc-700"
                          />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {subStep === 1 && (
                  <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-12 pt-10"
                  >
                    <div className="space-y-8">
                      <div className="space-y-4">
                        <h2 className="text-3xl font-black text-white leading-tight">{tr.step1_1_heading}</h2>
                        <p className="text-zinc-500 font-medium">{tr.step1_1_subtitle}</p>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4 mt-8">
                        {experienceTypes.map(type => {
                          const isSelected = formData.type === type.id;
                          return (
                            <div 
                                key={type.id}
                                onClick={() => setFormData({...formData, type: type.id})}
                                className={`p-6 rounded-[2rem] border-2 cursor-pointer transition-all flex flex-col items-center justify-center text-center gap-4 group ${isSelected ? 'bg-white text-black border-white' : 'bg-[#1C1C1E] border-white/5 hover:border-white/10'}`}
                            >
                                <div className={`size-14 rounded-2xl flex items-center justify-center transition-colors ${isSelected ? 'bg-black/5 text-black' : 'bg-white/5 text-white/40 group-hover:bg-white/10 group-hover:text-white'}`}>
                                    <span className="material-symbols-outlined text-2xl">
                                        {type.icon}
                                    </span>
                                </div>
                                <div className="flex flex-col items-center">
                                    <span className={`text-base font-black tracking-tight ${isSelected ? 'text-black' : 'text-white'}`}>{type.label}</span>
                                    {type.subtext && (
                                        <span className={`text-[9px] font-black uppercase tracking-[0.15em] mt-1 ${isSelected ? 'text-black/40' : 'text-zinc-700 group-hover:text-zinc-500'}`}>
                                            {type.subtext}
                                        </span>
                                    )}
                                </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}
              </section>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div 
              key={`step2-${subStep}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              <section className="space-y-6">
                {subStep === 0 && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8 pt-10">
                    {/* Horizontal Flight Collection */}
                    <div className="space-y-3">
                      <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 ml-1">
                        {formData.tasting_flight.length > 0 ? tr.winesInFlight : tr.yourTastingFlight}
                      </label>
                      <div className="flex gap-3 overflow-x-auto pb-4 scrollbar-hide -mx-2 px-2">
                        {formData.tasting_flight.length > 0 ? (
                          formData.tasting_flight.map((w, idx) => (
                            <motion.div
                              key={idx}
                              initial={{ scale: 0.9, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              className="flex-shrink-0 flex items-center gap-3 bg-black border border-white/20 rounded-xl px-4 py-3 min-w-[180px] group cursor-pointer hover:border-white/40 transition-all shadow-xl"
                              onClick={() => handleEditFromFlight(idx)}
                            >
                              <div className={`size-2.5 rounded-full flex-shrink-0 ${
                                w.type === 'RED' ? 'bg-[#ef4444]' : 
                                w.type === 'AMBER' ? 'bg-[#f59e0b]' : 
                                w.type === 'WHITE' ? 'bg-[#fde047]' : 'bg-[#fb7185]'
                              }`} />
                              <span className="text-xs font-bold text-white line-clamp-1 flex-1 tracking-tight">
                                {w.name}
                              </span>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemoveFromFlight(idx);
                                }}
                                className="size-6 rounded-full flex items-center justify-center text-white/20 hover:text-white/60 hover:bg-white/5 transition-all"
                              >
                                <X size={14} />
                              </button>
                            </motion.div>
                          ))
                        ) : (
                          <div className="w-full py-4 border-2 border-dashed border-white/5 rounded-2xl flex items-center justify-center">
                            <p className="text-[11px] font-bold text-zinc-700 tracking-tight">{tr.emptyFlightPrompt}</p>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-4">
                      <h2 className="text-3xl font-black text-white leading-tight">{tr.step2_0_heading}</h2>
                      <p className="text-zinc-500 font-medium small-caps tracking-wider">{tr.step2_0_subtitle}</p>
                    </div>

                    <div className="space-y-8">
                      <div className="space-y-2">
                        <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">{tr.wineNameLabel}</label>
                        <input
                          type="text"
                          value={formData.wineSelection?.[0]?.name || ''}
                          onChange={(e) => handleWineFieldUpdate('name', e.target.value)}
                          placeholder={tr.wineNamePlaceholder}
                          autoFocus
                          className="w-full bg-transparent border-2 border-white/10 rounded-xl px-6 py-4 text-xl font-bold text-white focus:border-white/30 outline-none transition-all"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        {[
                          { id: 'RED', label: tr.colorRed, hex: '#ef4444' },
                          { id: 'AMBER', label: tr.colorAmber, hex: '#f59e0b' },
                          { id: 'WHITE', label: tr.colorWhite, hex: '#fde047' },
                          { id: 'ROSE', label: tr.colorRose, hex: '#fb7185' }
                        ].map((item) => {
                          const isSelected = (formData.wineSelection?.[0]?.type || 'RED') === item.id;
                          return (
                            <button
                              key={item.id}
                              onClick={() => {
                                handleWineFieldUpdate('type', item.id);
                                handleWineFieldUpdate('color', item.label);
                              }}
                              className={`flex items-center gap-4 py-4 px-6 rounded-2xl font-bold uppercase tracking-widest text-xs transition-all border-2 ${
                                isSelected
                                  ? 'bg-white/10 border-white text-white'
                                  : 'bg-zinc-950 border-white/5 text-zinc-500 hover:border-white/20'
                              }`}
                            >
                              <div 
                                className="size-5 rounded-full shadow-lg border border-white/20" 
                                style={{ backgroundColor: item.hex }} 
                              />
                              {item.label}
                            </button>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">{tr.regionLabel}</label>
                          <input
                            type="text"
                            value={formData.wineSelection?.[0]?.region || ''}
                            onChange={(e) => handleWineFieldUpdate('region', e.target.value)}
                            placeholder={tr.regionPlaceholder}
                            className="w-full bg-transparent border-2 border-white/10 rounded-xl px-6 py-4 text-lg font-bold text-white focus:border-white/30 outline-none transition-all"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">{tr.yearLabel}</label>
                          <input
                            type="number"
                            value={formData.wineSelection?.[0]?.year || ''}
                            onChange={(e) => handleWineFieldUpdate('year', e.target.value)}
                            placeholder="2020"
                            className="w-full bg-transparent border-2 border-white/10 rounded-xl px-6 py-4 text-lg font-bold text-white focus:border-white/30 outline-none transition-all"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="pt-4">
                      <button 
                        onClick={handleAddToFlight}
                        className="h-12 w-full bg-black border-2 border-white/20 text-white rounded-xl font-bold tracking-tight text-sm flex items-center justify-center active:scale-95 transition-all shadow-xl"
                      >
                        {tr.addToFlight}
                      </button>
                    </div>
                  </motion.div>
                )}

                {subStep === 1 && (() => {
                  const currentWineToDetail = formData.tasting_flight[activeWineIndex] || null;
                  return (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8 pt-10">
                      <div className="space-y-4">
                        {formData.tasting_flight.length > 0 && (
                          <h3 className="text-[10px] font-black uppercase tracking-widest text-zinc-500 ml-1">
                            {tr.wineLabel} {activeWineIndex + 1} {tr.ofLabel} {formData.tasting_flight.length}
                          </h3>
                        )}
                        <h2 className="text-3xl font-black text-white leading-tight">
                          {tr.step2_1_heading}{currentWineToDetail ? `: ${currentWineToDetail.name}` : ''}
                        </h2>
                        <p className="text-zinc-500 font-medium">{tr.step2_1_subtitle}</p>
                      </div>

                      {currentWineToDetail ? (
                        <div className="space-y-8 animate-view-open">
                          <div className="grid grid-cols-2 gap-6">
                            <div className="space-y-2">
                              <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">{tr.methodLabel}</label>
                              <button
                                type="button"
                                onClick={() => setShowAllMethods(true)}
                                className="w-full h-16 bg-transparent border-2 border-white/10 rounded-xl px-6 font-bold text-white outline-none flex items-center justify-between text-left hover:border-white/20 transition-all active:scale-[0.99] select-none"
                              >
                                <span>
                                  {methodOptions.find(m => m.id === currentWineToDetail.method)?.name || currentWineToDetail.method || methodOptions[0].name}
                                </span>
                                <span className="material-symbols-outlined text-zinc-400 text-lg">unfold_more</span>
                              </button>
                            </div>
                            <div className="space-y-2">
                              <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">{tr.alcoholLabel}</label>
                              <input
                                type="text"
                                value={currentWineToDetail.abv || ''}
                                onChange={(e) => handleActiveWineFieldUpdate('abv', e.target.value)}
                                placeholder="13.5"
                                className="w-full h-16 bg-transparent border-2 border-white/10 rounded-xl px-6 font-bold text-white outline-none focus:border-white/30 transition-all"
                              />
                            </div>
                          </div>

                          <div className="space-y-4">
                            <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">{tr.bodyIntensityLabel}</label>
                            <div className="flex items-center justify-between w-full bg-zinc-950 rounded-2xl py-6 px-8 border border-white/5 font-sans">
                              <span className="text-[10px] font-black text-zinc-600 uppercase tracking-widest">{tr.bodyLight}</span>
                              <div className="flex gap-4">
                                {[1, 2, 3, 4, 5].map((dot) => {
                                  const bodyValue = currentWineToDetail.body || 3;
                                  return (
                                    <button
                                      key={dot}
                                      type="button"
                                      onClick={() => handleActiveWineFieldUpdate('body', dot)}
                                      className="group relative flex items-center justify-center p-1 transition-transform"
                                    >
                                      <span className={`text-2xl transition-all ${dot <= bodyValue ? 'text-white' : 'text-zinc-800'}`}>
                                        {dot <= bodyValue ? '●' : '○'}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                              <span className="text-[10px] font-black text-zinc-600 uppercase tracking-widest">{tr.bodyFull}</span>
                            </div>
                          </div>

                          <div className="space-y-2">
                            <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">{tr.tastingNotesLabel}</label>
                            <textarea
                              value={currentWineToDetail.notes || ''}
                              onChange={(e) => handleActiveWineFieldUpdate('notes', e.target.value.slice(0, 120))}
                              placeholder={tr.tastingNotesPlaceholder}
                              rows={3}
                              className="w-full bg-transparent border-2 border-white/10 rounded-xl p-6 text-lg font-medium text-white focus:border-white/30 outline-none transition-all resize-none leading-relaxed"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-12 border-2 border-dashed border-white/5 rounded-2xl">
                          <p className="text-zinc-500 font-medium">{tr.noWinesAdded}</p>
                          <p className="text-xs text-zinc-600 mt-1">{tr.goBackAddWine}</p>
                        </div>
                      )}
                    </motion.div>
                  );
                })()}

                {subStep === 2 && (
                  <div className="pt-10">
                    <AnimatePresence mode="wait" initial={false}>
                      {gastroSubStep === -1 ? (
                        <motion.div
                          key="gastro-select"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          transition={{ duration: 0.25 }}
                          className="space-y-6"
                        >
                          <div className="space-y-4">
                            <h2 className="text-3xl font-black text-white leading-tight">{tr.step2_2_menuHeading}</h2>
                            <p className="text-zinc-500 font-medium font-sans">{tr.step2_2_menuSubtitle}</p>
                          </div>
                          
                          <div className="space-y-8">
                            <div className="flex flex-wrap gap-2">
                              {foodPairingOptions.map(pairing => {
                                const isSelected = formData.food_pairings.includes(pairing.label);
                                return (
                                  <button
                                    type="button"
                                    key={pairing.label}
                                    onClick={() => handleToggleFoodPairing(pairing.label)}
                                    className={`px-5 py-2.5 rounded-full text-xs font-black uppercase tracking-widest transition-all border ${
                                      isSelected ? 'bg-white border-white text-black' : 'bg-zinc-900 border-white/5 text-zinc-500 hover:border-white/10 text-zinc-400'
                                    }`}
                                  >
                                    {pairing.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </motion.div>
                      ) : (
                        (() => {
                          const currentDish = formData.gastronomy[gastroSubStep];
                          if (!currentDish) return null;
                          return (
                            <motion.div
                              key={`gastro-dish-${gastroSubStep}`}
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -10 }}
                              transition={{ duration: 0.25 }}
                              className="space-y-8"
                            >
                              <div className="space-y-4">
                                <span className="text-[10px] font-black text-white/40 uppercase tracking-widest block font-sans">
                                  {tr.dishLabel} {gastroSubStep + 1} {tr.ofLabel} {formData.gastronomy.length}
                                </span>
                                <h2 className="text-4xl md:text-5xl font-black text-white leading-tight tracking-tight">
                                  {tr.dishStoryHeading(currentDish.name)}
                                </h2>
                              </div>
                              
                              <div className="relative mt-8">
                                <textarea 
                                  value={currentDish.logic || ''}
                                  onChange={e => {
                                    const newGastronomy = [...formData.gastronomy];
                                    newGastronomy[gastroSubStep].logic = e.target.value;
                                    setFormData({ ...formData, gastronomy: newGastronomy });
                                  }}
                                  placeholder={tr.dishLogicPlaceholder}
                                  className="w-full h-48 bg-white/[0.02] border-2 border-white/10 rounded-2xl p-6 md:p-8 text-lg font-medium text-white placeholder-zinc-700 outline-none focus:border-white/30 focus:ring-0 transition-all resize-none leading-relaxed font-sans"
                                />
                              </div>
                            </motion.div>
                          );
                        })()
                      )}
                    </AnimatePresence>
                  </div>
                )}

                {subStep === 3 && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8 pt-10">
                    <div className="space-y-4">
                      <h2 className="text-3xl font-black text-white leading-tight">{tr.step2_3_heading}</h2>
                      <p className="text-zinc-500 font-medium">{tr.step2_3_subtitle}</p>
                    </div>

                    <div className="space-y-8">
                      <div className="space-y-4">
                        <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">{tr.highlightsLabel}</label>
                        <div className="flex flex-wrap gap-2">
                          {featureOptions.map(feature => {
                            const isSelected = formData.highlights.includes(feature.label);
                            return (
                              <button
                                key={feature.label}
                                onClick={() => handleToggleFeature(feature.label)}
                                className={`px-5 py-2.5 rounded-full text-xs font-black uppercase tracking-widest transition-all border ${
                                  isSelected ? 'bg-white border-white text-black shadow-lg' : 'bg-zinc-900 border-white/5 text-zinc-400 hover:border-white/10'
                                }`}
                              >
                                {feature.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4">
                        <div className="flex items-center justify-between p-6 bg-zinc-950 border border-white/5 rounded-2xl">
                          <div className="flex items-center gap-4">
                            <span className="material-symbols-outlined text-zinc-500">lock</span>
                            <span className="text-sm font-bold text-white">{tr.privateAccess}</span>
                          </div>
                          <button 
                            onClick={() => setFormData(p => ({...p, isPrivateAccess: !p.isPrivateAccess}))}
                            className={`w-12 h-6 rounded-full transition-all relative ${formData.isPrivateAccess ? 'bg-white shadow-lg shadow-white/10' : 'bg-zinc-800'}`}
                          >
                            <div className={`absolute top-1 size-4 rounded-full transition-all ${formData.isPrivateAccess ? 'left-7 bg-black' : 'left-1 bg-white'}`} />
                          </button>
                        </div>

                        {!isSommelier && (
                          <div className="flex items-center justify-between p-6 bg-zinc-950 border border-white/5 rounded-2xl">
                            <div className="flex items-center gap-4">
                              <span className="material-symbols-outlined text-zinc-500">accessible</span>
                              <span className="text-sm font-bold text-white">{tr.wheelchairAccessible}</span>
                            </div>
                            <button 
                              onClick={() => setFormData(p => ({...p, is_wheelchair_accessible: !p.is_wheelchair_accessible}))}
                              className={`w-12 h-6 rounded-full transition-all relative ${formData.is_wheelchair_accessible ? 'bg-white shadow-lg shadow-white/10' : 'bg-zinc-800'}`}
                            >
                              <div className={`absolute top-1 size-4 rounded-full transition-all ${formData.is_wheelchair_accessible ? 'left-7 bg-black' : 'left-1 bg-white'}`} />
                            </button>
                          </div>
                        )}
                      </div>

                      {!isSommelier && (
                        <div className="space-y-4">
                          <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">{tr.luggagePolicy}</label>
                          <div className="grid grid-cols-2 gap-3">
                            {[
                              { id: 'none', label: tr.luggageNone },
                              { id: 'small_bags', label: tr.luggageSmallBags },
                              { id: 'no_luggage', label: tr.luggageNoLuggage },
                              { id: 'limited', label: tr.luggageLimited }
                            ].map(item => (
                              <button
                                key={item.id}
                                onClick={() => setFormData(p => ({...p, luggagePolicyType: item.id as any}))}
                                className={`py-3 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border ${
                                  formData.luggagePolicyType === item.id ? 'bg-white border-white text-black' : 'bg-zinc-900 border-white/5 text-zinc-500'
                                }`}
                              >
                                {item.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}

                {subStep === 4 && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8 pt-10">
                    <div className="space-y-4">
                      <h2 className="text-3xl font-black text-white leading-tight">{tr.step2_4_heading}</h2>
                      <p className="text-zinc-500 font-medium">{tr.step2_4_subtitle}</p>
                    </div>

                    <div className="space-y-8">
                      <div className="flex flex-wrap gap-2">
                        {atmosphereOptions.map(tag => {
                          const isSelected = formData.atmosphere_tags.includes(tag);
                          return (
                            <button
                              key={tag}
                              onClick={() => {
                                if (isSelected) {
                                  setFormData(prev => ({ ...prev, atmosphere_tags: prev.atmosphere_tags.filter(t => t !== tag) }));
                                } else if (formData.atmosphere_tags.length < 3) {
                                  setFormData(prev => ({ ...prev, atmosphere_tags: [...prev.atmosphere_tags, tag] }));
                                }
                              }}
                              className={`px-6 py-3 rounded-full text-[10px] font-black uppercase tracking-widest transition-all border ${
                                isSelected ? 'bg-white border-white text-black shadow-xl' : 'bg-zinc-900 border-white/5 text-zinc-400 hover:border-white/10'
                              }`}
                            >
                              {tag}
                            </button>
                          );
                        })}
                      </div>

                      <div className="space-y-2">
                        <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">{tr.ambianceLabel}</label>
                        <textarea 
                          maxLength={150}
                          value={formData.atmosphere_description}
                          onChange={e => setFormData(prev => ({ ...prev, atmosphere_description: e.target.value }))}
                          placeholder={tr.ambiancePlaceholder}
                          className="w-full h-32 bg-transparent border-2 border-white/10 rounded-xl p-6 text-lg font-medium text-white outline-none focus:border-white/30 transition-all resize-none shadow-xl"
                        />
                      </div>
                    </div>
                  </motion.div>
                )}
              </section>
            </motion.div>
          )}

          {/* Timeline & Logistics */}
          {step === 3 && (
            <motion.div 
              key={`step3-${subStep}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              <section className="space-y-6">
                {subStep === 0 && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 pt-10">
                    <div className="space-y-4">
                      <h2 className="text-3xl font-black text-white leading-tight">{tr.step3_0_heading}</h2>
                      <p className="text-zinc-500 font-medium">{tr.step3_0_subtitle}</p>
                    </div>

                    <div className="space-y-4 mt-6">
                      <div className="relative border-l border-white/10 ml-7 space-y-16 py-4">
                        {(formData.itinerary || []).map((item, idx) => (
                          <div 
                            key={idx} 
                            onClick={() => {
                              setNewStepData(item);
                              setEditingStepIndex(idx);
                              setCreatorSubStep(1);
                              setShowStepCreator(true);
                            }}
                            className="relative pl-12 group cursor-pointer"
                          >
                            {/* Image on the line */}
                            <div 
                              onClick={(e) => {
                                e.stopPropagation();
                                setItineraryImageIndex(idx);
                                itineraryFileInputRef.current?.click();
                              }}
                              className="absolute -left-7 top-0 w-14 h-14 rounded-xl bg-zinc-900 border border-white/10 overflow-hidden flex items-center justify-center z-10 transition-all group-hover:border-white/30 shadow-2xl cursor-pointer"
                            >
                              {item.image ? (
                                <img src={item.image} className="w-full h-full object-cover" />
                              ) : (
                                <span className="material-symbols-outlined text-zinc-700 text-xl">image</span>
                              )}
                            </div>

                            <div className="space-y-2">
                              <div className="flex items-start justify-between gap-4">
                                <div className="space-y-1">
                                  <h4 className="text-xl font-black text-white group-hover:text-primary transition-colors">{item.title || tr.untitledStep}</h4>
                                  <p className="text-[10px] font-black uppercase tracking-widest text-zinc-500">{item.time || tr.noTimeSet}</p>
                                </div>
                                <button 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const newItinerary = (formData.itinerary || []).filter((_, i) => i !== idx);
                                    setFormData({ ...formData, itinerary: newItinerary });
                                  }}
                                  className="text-zinc-700 hover:text-red-500 p-2 transition-colors"
                                >
                                  <span className="material-symbols-outlined text-sm">delete</span>
                                </button>
                              </div>
                              {item.description && (
                                <p className="text-sm text-zinc-500 font-medium leading-relaxed line-clamp-2 pr-8">{item.description}</p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex justify-center pt-2 pb-10">
                        <button 
                          onClick={() => {
                            setNewStepData({ title: '', time: '', description: '', image: '' });
                            setEditingStepIndex(null);
                            setCreatorSubStep(1);
                            setShowStepCreator(true);
                          }}
                          className="w-full h-11 bg-zinc-900 border border-white/5 rounded-[1.25rem] flex items-center justify-center gap-3 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-all group shadow-2xl"
                        >
                          <span className="material-symbols-outlined text-2xl group-hover:scale-110 transition-transform">add_circle</span>
                          <span className="text-sm font-semibold tracking-wide">{tr.addNextStep}</span>
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}

                {subStep === 1 && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8 pt-10">
                    <div className="space-y-4 text-center">
                      <h2 className="text-3xl font-black text-white leading-tight">{tr.step3_1_heading}</h2>
                      <p className="text-zinc-500 font-medium">{tr.step3_1_subtitle}</p>
                    </div>

                    <div className="space-y-12">
                      <div className="space-y-4 text-center">
                        <label className="text-[11px] font-black uppercase text-zinc-500 tracking-widest">{tr.maxGroupSize}</label>
                        <div className="flex items-center justify-center gap-8">
                          <button 
                            onClick={() => setFormData(prev => ({ ...prev, maxGroupSize: Math.max(1, (prev.maxGroupSize || 0) - 1) }))}
                            className="size-12 rounded-full border border-white/10 flex items-center justify-center text-xl text-zinc-500 active:scale-90"
                          >
                            -
                          </button>
                          <span className="text-5xl font-black text-white tabular-nums">{formData.maxGroupSize || 1}</span>
                          <button 
                            onClick={() => setFormData(prev => ({ ...prev, maxGroupSize: (prev.maxGroupSize || 0) + 1 }))}
                            className="size-12 rounded-full border border-white/10 flex items-center justify-center text-xl text-zinc-500 active:scale-90"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <div className="flex bg-zinc-950 rounded-2xl p-1.5 border border-white/5">
                          <button
                            type="button"
                            onClick={() => setFormData(prev => ({ ...prev, pricingType: 'per_person' }))}
                            className={`flex-1 h-12 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                              formData.pricingType === 'per_person' ? 'bg-white text-black shadow-lg' : 'text-zinc-600'
                            }`}
                          >
                            {tr.perGuest}
                          </button>
                          <button
                            type="button"
                            onClick={() => setFormData(prev => ({ ...prev, pricingType: 'group' }))}
                            className={`flex-1 h-12 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                              formData.pricingType === 'group' ? 'bg-white text-black shadow-lg' : 'text-zinc-600'
                            }`}
                          >
                            {tr.groupSet}
                          </button>
                        </div>
                        <div className="relative group">
                          <span className="absolute left-6 top-1/2 -translate-y-1/2 text-2xl font-light text-zinc-600">₾</span>
                          <input 
                            type="number"
                            value={formData.price}
                            onChange={e => setFormData({...formData, price: parseInt(e.target.value)})}
                            className="w-full h-20 bg-transparent border-2 border-white/10 rounded-2xl pl-12 pr-6 text-3xl font-black text-white outline-none focus:border-white/30 transition-all text-right tabular-nums shadow-xl"
                          />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {subStep === 2 && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8 pt-10">
                    <div className="space-y-4">
                      <h2 className="text-3xl font-black text-white leading-tight">{tr.step3_2_heading}</h2>
                      <p className="text-zinc-500 font-medium">{tr.step3_2_subtitle}</p>
                    </div>

                    <div className="space-y-8">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-[11px] font-black uppercase text-zinc-500 ml-1">{tr.earliestStart}</label>
                          <input 
                            type="time" 
                            value={formData.availability_start}
                            onChange={e => setFormData({ ...formData, availability_start: e.target.value })}
                            className="w-full h-14 bg-transparent border-2 border-white/10 rounded-xl px-4 text-lg font-black text-white outline-none"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[11px] font-black uppercase text-zinc-500 ml-1">{tr.latestStart}</label>
                          <input 
                            type="time" 
                            value={formData.availability_end}
                            onChange={e => setFormData({ ...formData, availability_end: e.target.value })}
                            className="w-full h-14 bg-transparent border-2 border-white/10 rounded-xl px-4 text-lg font-black text-white outline-none"
                          />
                        </div>
                      </div>

                      <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <label className="text-[11px] font-black uppercase text-zinc-500 ml-1">{tr.regionLabel}</label>
                            <button
                              type="button"
                              onClick={() => setShowAllRegions(true)}
                              className="w-full h-14 bg-transparent border-2 border-white/10 rounded-xl px-4 text-base font-bold text-white outline-none flex items-center justify-between text-left hover:border-white/20 transition-all active:scale-[0.99] select-none shadow-xl"
                            >
                              <span className={formData.region ? "text-white" : "text-zinc-500 font-medium"}>
                                {formData.region || tr.selectRegionPrompt}
                              </span>
                              <span className="material-symbols-outlined text-zinc-400 text-lg">unfold_more</span>
                            </button>
                          </div>
                          <div className="space-y-2">
                            <label className="text-[11px] font-black uppercase text-zinc-500 ml-1">{tr.cityVillage}</label>
                            <input 
                              value={formData.city || ''}
                              onChange={e => setFormData(prev => ({ ...prev, city: e.target.value }))}
                              placeholder={tr.cityPlaceholder}
                              className="w-full h-14 bg-transparent border-2 border-white/10 rounded-xl px-4 text-base font-bold text-white outline-none"
                            />
                          </div>
                        </div>

                        <div 
                          onClick={() => setIsMapExpanded(true)}
                          className="h-48 bg-zinc-200 rounded-2xl border-2 border-white/10 overflow-hidden relative isolate cursor-pointer group hover:border-white/20 transition-all shadow-xl"
                        >
                          <MapContainer 
                            center={[formData.lat || 41.7151, formData.lng || 44.8271]} 
                            zoom={13} 
                            style={{ height: '100%', width: '100%' }}
                            zoomControl={false}
                            dragging={false}
                            scrollWheelZoom={false}
                            doubleClickZoom={false}
                            attributionControl={false}
                          >
                            <TileLayer url="https://mt0.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}" attribution="" />
                            {formData.lat && formData.lng && (
                              <Marker position={[formData.lat, formData.lng]} icon={pinIcon} />
                            )}
                            <MapInvalidator position={formData.lat && formData.lng ? [formData.lat, formData.lng] : null} />
                          </MapContainer>
                          
                          {/* Interactive Badge */}
                          <div className="absolute top-3 right-3 z-[1000] flex items-center gap-2 bg-white px-3 py-1.5 rounded-full shadow-lg border border-zinc-200">
                            <motion.span 
                              animate={{ scale: [1, 1.2, 1] }}
                              transition={{ repeat: Infinity, duration: 2 }}
                              className="material-symbols-outlined text-sm text-primary"
                            >
                              touch_app
                            </motion.span>
                            <span className="text-[10px] font-black uppercase tracking-tight text-zinc-900">{tr.pinLocationBadge}</span>
                          </div>

                          <div className="absolute inset-0 bg-black/5 group-hover:bg-black/10 transition-colors z-[999]" />
                        </div>

                        <div className="space-y-2">
                          <label className="text-[11px] font-black uppercase text-zinc-500 ml-1">{tr.exactAddress}</label>
                          <textarea 
                            value={formData.address || ''}
                            onChange={e => setFormData(prev => ({ ...prev, address: e.target.value }))}
                            placeholder={tr.addressPlaceholder}
                            className="w-full h-24 bg-transparent border-2 border-white/10 rounded-xl p-4 text-base font-medium text-white outline-none resize-none leading-relaxed"
                          />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {subStep === 3 && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8 pt-10">
                    <div className="space-y-4">
                      <h2 className="text-3xl font-black text-white leading-tight">{tr.step3_3_heading}</h2>
                      <p className="text-zinc-500 font-medium text-sm">{tr.step3_3_subtitle}</p>
                    </div>

                    <div className="flex flex-col">
                      {[
                        {
                          id: 'instant',
                          title: tr.protocolInstantTitle,
                          description: tr.protocolInstantDesc
                        },
                        {
                          id: 'request',
                          title: tr.protocolRequestTitle,
                          description: tr.protocolRequestDesc
                        }
                      ].map((item) => {
                        const isSelected = formData.booking_policy === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setFormData(p => ({...p, booking_policy: item.id as any}))}
                            className="w-full py-6 flex items-center justify-between text-left active:scale-[0.99] transition-all border-b border-white/5 last:border-0 outline-none bg-transparent"
                          >
                            <div className="space-y-1.5 pr-4">
                              <h3 className="text-lg font-bold text-white">{item.title}</h3>
                              <p className="text-xs text-zinc-500 font-medium leading-relaxed">{item.description}</p>
                            </div>
                            {isSelected && (
                              <div className="size-6 rounded-full bg-white flex items-center justify-center shrink-0 shadow-lg shadow-white/10">
                                <span className="material-symbols-outlined text-[16px] text-zinc-950 font-extrabold">check</span>
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}

                {subStep === 4 && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8 pt-10">
                    <div className="space-y-4">
                      <h2 className="text-3xl font-black text-white leading-tight">{tr.step3_4_heading}</h2>
                      <p className="text-zinc-500 font-medium text-sm">{tr.step3_4_subtitle}</p>
                    </div>

                    <div className="flex flex-col">
                      {[
                        {
                          id: 'flexible',
                          title: tr.policyFlexibleTitle,
                          description: tr.policyFlexibleDesc
                        },
                        {
                          id: 'moderate',
                          title: tr.policyModerateTitle,
                          description: tr.policyModerateDesc
                        },
                        {
                          id: 'strict',
                          title: tr.policyStrictTitle,
                          description: tr.policyStrictDesc
                        }
                      ].map((item) => {
                        const isSelected = formData.cancellation_policy === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setFormData(p => ({...p, cancellation_policy: item.id as any}))}
                            className="w-full py-6 flex items-center justify-between text-left active:scale-[0.99] transition-all border-b border-white/5 last:border-0 outline-none bg-transparent"
                          >
                            <div className="space-y-1.5 pr-4">
                              <h3 className="text-lg font-bold text-white">{item.title}</h3>
                              <p className="text-xs text-zinc-500 font-medium leading-relaxed">{item.description}</p>
                            </div>
                            {isSelected && (
                              <div className="size-6 rounded-full bg-white flex items-center justify-center shrink-0 shadow-lg shadow-white/10">
                                <span className="material-symbols-outlined text-[16px] text-zinc-950 font-extrabold">check</span>
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </section>
            </motion.div>
          )}

          {/* Full Screen Map Modal */}
          {isMapExpanded && (
            <div className="fixed inset-0 z-[9999] bg-black/90 backdrop-blur-sm flex flex-col animate-view-open">
              <div className="flex-1 relative">
                <MapContainer
                  center={formData.lat && formData.lng ? [formData.lat, formData.lng] : [41.7151, 44.8271]}
                  zoom={14}
                  style={{ height: '100%', width: '100%' }}
                  zoomControl={false}
                  attributionControl={false}
                >
                  <TileLayer
                    url="https://mt0.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}"
                    attribution=""
                  />
                  <LocationPicker
                    isExpanded={isMapExpanded}
                    position={formData.lat && formData.lng ? { lat: formData.lat, lng: formData.lng } : null}
                    onLocationSelect={async (lat, lng) => {
                      setFormData(prev => ({ ...prev, lat, lng }));
                      const { city, region } = await reverseGeocode(lat, lng);
                      if (city || region) {
                        setFormData(prev => ({ 
                          ...prev, 
                          city, 
                          region,
                          location: city && region ? `${city}, ${region}` : (city || region || prev.location)
                        }));
                      }
                    }}
                  />
                  <CurrentLocationButton 
                    onLocating={setIsLocating}
                    onLocationSelect={async (lat, lng) => {
                      setFormData(prev => ({ ...prev, lat, lng }));
                      const { city, region } = await reverseGeocode(lat, lng);
                      if (city || region) {
                        setFormData(prev => ({ 
                          ...prev, 
                          city, 
                          region,
                          location: city && region ? `${city}, ${region}` : (city || region || prev.location)
                        }));
                      }
                    }}
                  />
                  <MapInvalidator position={formData.lat && formData.lng ? [formData.lat, formData.lng] : null} />
                </MapContainer>

                {/* Floating Back Button */}
                <button
                  onClick={() => setIsMapExpanded(false)}
                  className="absolute top-6 left-4 z-[400] size-10 rounded-full bg-white shadow-xl flex items-center justify-center text-zinc-900 hover:bg-zinc-100 transition-colors"
                >
                  <span className="material-symbols-outlined">arrow_back</span>
                </button>

                {/* Location Pinned Badge - Top Center */}
                {(formData.lat || isLocating) && (
                  <div className="absolute top-6 left-1/2 -translate-x-1/2 z-[400] bg-[#0C0C0E]/90 backdrop-blur-md border border-white/10 h-12 w-[180px] rounded-full shadow-2xl flex items-center justify-center gap-3">
                    <div className="flex items-center justify-center w-6">
                      {isLocating ? (
                        <motion.div 
                          animate={{ scale: [1, 1.4, 1], opacity: [1, 0.6, 1] }}
                          transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
                          className="size-2.5 rounded-full bg-primary shadow-[0_0_12px_rgba(41,122,118,0.8)]"
                        />
                      ) : (
                        <span className="material-symbols-outlined text-white text-xl">location_on</span>
                      )}
                    </div>
                    <span className="text-sm font-bold text-white whitespace-nowrap">
                      {isLocating ? tr.locatingNow : tr.locationPinned}
                    </span>
                  </div>
                )}

                {/* Floating Done Button */}
                <button
                  onClick={() => setIsMapExpanded(false)}
                  className="absolute bottom-8 right-6 z-[400] h-12 px-8 rounded-full bg-white text-black shadow-xl shadow-white/30 font-bold text-[15px] flex items-center gap-2 hover:scale-105 active:scale-95 transition-all"
                >
                  {tr.done}
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <motion.div 
              key={`step4-${subStep}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              <section className="space-y-6">
                {subStep === 0 && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8 pt-10">
                    <div className="space-y-4">
                      <h2 className="text-3xl font-black text-white leading-tight">{tr.step4_0_heading}</h2>
                      <p className="text-zinc-500 font-medium tracking-wider">{tr.step4_0_subtitle}</p>
                    </div>

                    <div className="space-y-8">
                      <div className="space-y-4">
                        <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">{tr.mainCover}</label>
                        <div 
                          onClick={() => fileInputRef.current?.click()}
                          className={`aspect-video w-full rounded-2xl border-4 border-dashed transition-all flex flex-col items-center justify-center gap-4 cursor-pointer overflow-hidden relative group ${
                            formData.image ? 'border-primary bg-zinc-900' : 'border-white/5 hover:border-white/10 bg-zinc-950 shadow-inner'
                          }`}
                        >
                          {formData.image ? (
                             <>
                               <img src={formData.image} className="w-full h-full object-cover transition-transform group-hover:scale-105" />
                               <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                  <span className="text-white text-xs font-black uppercase tracking-widest">{tr.changePhoto}</span>
                               </div>
                             </>
                          ) : (
                            <>
                              <span className="material-symbols-outlined text-4xl text-zinc-700">add_a_photo</span>
                              <p className="text-xs font-black text-zinc-500 uppercase tracking-widest">{tr.uploadHeroImage}</p>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="space-y-4">
                        <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 ml-1">{tr.galleryLabel}</label>
                        <div className="grid grid-cols-4 gap-4">
                          {(formData.gallery || []).map((img, idx) => (
                            <div key={idx} className="aspect-square rounded-xl overflow-hidden relative group border border-white/5">
                              <img src={img} className="w-full h-full object-cover" />
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setFormData(p => ({ ...p, gallery: (p.gallery || []).filter((_, i) => i !== idx) }));
                                }}
                                className="absolute inset-0 bg-red-500/80 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                              >
                                <span className="material-symbols-outlined text-white">delete</span>
                              </button>
                            </div>
                          ))}
                          {(formData.gallery || []).length < 5 && (
                            <button 
                              onClick={() => additionalFileInputRef.current?.click()}
                              className="aspect-square rounded-xl bg-zinc-950 border-2 border-dashed border-white/10 flex items-center justify-center text-zinc-600 hover:text-white hover:border-white/30 transition-all"
                            >
                              <span className="material-symbols-outlined">add</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {subStep === 1 && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 pt-10">
                    <AvailabilitySelector 
                      availableDates={formData.selected_availability}
                      title={tr.calendarTitle}
                      description={tr.calendarDesc}
                      onToggleDate={(date) => {
                        setFormData(prev => {
                          const isSelected = prev.selected_availability.includes(date);
                          return {
                            ...prev,
                            selected_availability: isSelected
                              ? prev.selected_availability.filter(d => d !== date)
                              : [...prev.selected_availability, date]
                          };
                        });
                      }}
                    />
                  </motion.div>
                )}

                {subStep === 2 && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-12 pt-10">
                    <div className="space-y-4 text-center">
                      <h2 className="text-4xl font-black text-white leading-tight">{tr.step4_2_heading}</h2>
                      <p className="text-zinc-500 font-medium">{tr.step4_2_subtitle}</p>
                    </div>

                    <div className="bg-zinc-900/50 border border-white/5 rounded-[2.5rem] p-10 space-y-6">
                       <div className="flex flex-col sm:flex-row items-center sm:items-start gap-8">
                          <div className="size-28 rounded-3xl overflow-hidden bg-zinc-800 flex-shrink-0 shadow-xl border border-white/5">
                             {formData.image ? <img src={formData.image} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center bg-zinc-800"><span className="material-symbols-outlined text-zinc-600 text-3xl">image</span></div>}
                          </div>
                          <div className="space-y-3 flex-1 text-center sm:text-left">
                             <h3 className="text-3xl font-black tracking-tight text-white leading-tight">{formData.title || tr.untitledExperience}</h3>
                             <div className="flex items-center justify-center sm:justify-start gap-2 text-zinc-400 text-sm font-medium">
                                <span className="material-symbols-outlined text-zinc-500 text-base">location_on</span>
                                <span>{formData.city}, {formData.region}</span>
                             </div>
                             
                             <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-2 pt-3 border-t border-white/5 text-zinc-400 text-xs font-semibold tracking-wide uppercase">
                                <div className="flex items-center gap-1.5 text-zinc-300">
                                   <span className="material-symbols-outlined text-base text-zinc-400">payments</span>
                                   <span>₾{formData.price} / {formData.pricingType === 'per_person' ? tr.personUnit : tr.groupUnit}</span>
                                </div>
                                <span className="text-zinc-700 font-normal">•</span>
                                <div className="flex items-center gap-1.5 text-zinc-300">
                                   <span className="material-symbols-outlined text-base text-zinc-400">groups</span>
                                   <span>{formData.maxGroupSize} {tr.maxSuffix}</span>
                                </div>
                                <span className="text-zinc-700 font-normal">•</span>
                                <div className="flex items-center gap-1.5 text-zinc-300">
                                   <span className="material-symbols-outlined text-base text-zinc-400">calendar_today</span>
                                   <span>{formData.selected_availability.length} {formData.selected_availability.length === 1 ? tr.dayUnit : tr.daysUnit}</span>
                                </div>
                             </div>
                          </div>
                       </div>
                    </div>

                    <div className="flex gap-3 items-start text-zinc-500 pt-4">
                       <span className="material-symbols-outlined text-lg text-zinc-600 shrink-0 mt-0.5">shield</span>
                       <div className="space-y-0.5">
                          <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">{tr.termsTitle}</p>
                          <p className="text-[11px] font-medium leading-relaxed">
                             {tr.termsText}
                          </p>
                       </div>
                    </div>
                  </motion.div>
                )}

               </section>
            </motion.div>
          )}
        </AnimatePresence>
         <input 
           type="file" 
           ref={itineraryFileInputRef} 
           onChange={handleItineraryImageUpload} 
           className="hidden" 
           accept="image/*" 
         />
         <input 
           type="file" 
           ref={fileInputRef} 
           onChange={handleImageUpload} 
           className="hidden" 
           accept="image/*" 
         />
         <input 
           type="file" 
           ref={additionalFileInputRef} 
           onChange={(e) => handleImageUpload(e, true)} 
           className="hidden" 
           accept="image/*" 
         />
       </main>

      <AnimatePresence>
        {showStepCreator && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[500] bg-[#0a0a0a] flex flex-col p-6"
          >
            <div className="w-full max-w-xl mx-auto h-full flex flex-col">
              <div className="flex-1 flex flex-col items-center justify-center py-12">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={creatorSubStep}
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -30 }}
                    transition={{ duration: 0.6, ease: [0.32, 0.72, 0, 1] }}
                    className="w-full"
                  >
                    {creatorSubStep === 1 && (
                      <div className="space-y-8">
                        <h2 className="text-4xl font-normal text-white leading-tight tracking-tight">{tr.creator_qTitle}</h2>
                        <input 
                          autoFocus
                          value={newStepData.title}
                          onChange={e => setNewStepData(p => ({ ...p, title: e.target.value }))}
                          placeholder={tr.creator_qTitlePlaceholder}
                          className="w-full bg-transparent border border-white/20 rounded-xl p-4 text-xl font-normal text-white outline-none placeholder:text-zinc-500 focus:border-white/60 transition-all"
                        />
                      </div>
                    )}

                    {creatorSubStep === 2 && (
                      <div className="space-y-8">
                        <h2 className="text-4xl font-normal text-white leading-tight tracking-tight">{tr.creator_qTime}</h2>
                        <div className="flex gap-4">
                          <div className="flex-1 space-y-2">
                             <p className="text-[10px] font-black uppercase tracking-widest text-white">{tr.creator_startTime}</p>
                             <select 
                                value={newStepData.time.split(' - ')[0] || ''}
                                onChange={e => {
                                  const [_, duration] = newStepData.time.split(' - ');
                                  setNewStepData(p => ({ ...p, time: `${e.target.value}${duration ? ` - ${duration}` : ''}` }));
                                }}
                                className="w-full bg-transparent border-b border-white/10 p-4 text-lg font-normal text-white outline-none focus:border-white/30 transition-all appearance-none cursor-pointer"
                             >
                               <option value="">{tr.creator_selectTime}</option>
                               {["08:00", "08:30", "09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "12:00", "12:30", "13:00", "13:30", "14:00", "14:30", "15:00", "15:30", "16:00", "16:30", "17:00", "17:30", "18:00", "18:30", "19:00", "19:30", "20:00"].map(time => (
                                 <option key={time} value={time}>{time}</option>
                               ))}
                             </select>
                          </div>
                          <div className="flex-[1.5] space-y-2">
                            <p className="text-[10px] font-black uppercase tracking-widest text-white">{tr.creator_duration}</p>
                            <div className="flex items-center justify-between bg-transparent border-b border-white/10 py-4">
                              <button 
                                onClick={() => {
                                  let [startTime, durationStr] = newStepData.time.split(' - ');
                                  let durationNum = parseFloat(durationStr || '0') || 0;
                                  durationNum = Math.max(0.25, durationNum - 0.25);
                                  setNewStepData(p => ({ ...p, time: `${startTime || ''} - ${durationNum} ${tr.creator_hours}` }));
                                }}
                                className="text-white hover:text-zinc-400 font-light text-xl"
                              >-</button>
                              <span className="text-sm font-normal text-white">{newStepData.time.split(' - ')[1] || `1.5 ${tr.creator_hours}`}</span>
                              <button 
                                onClick={() => {
                                  let [startTime, durationStr] = newStepData.time.split(' - ');
                                  let durationNum = parseFloat(durationStr || '0') || 0;
                                  durationNum = durationNum + 0.25;
                                  setNewStepData(p => ({ ...p, time: `${startTime || ''} - ${durationNum} ${tr.creator_hours}` }));
                                }}
                                className="text-white hover:text-zinc-400 font-light text-xl"
                              >+</button>
                            </div>
                          </div>
                        </div>
                        {(() => {
                           const startTimeStr = newStepData.time.split(' - ')[0] || '09:00';
                           const durationStr = newStepData.time.split(' - ')[1] || '1.5 Hours';
                           const durationNum = parseFloat(durationStr.replace(/[^\d.]/g, '')) || 1.5;
                           const [h, m] = startTimeStr.split(':').map(Number);
                           const endTotalMins = (h || 0) * 60 + (m || 0) + (durationNum * 60);
                           const endH = Math.floor(endTotalMins / 60) % 24;
                           const endM = Math.round(endTotalMins % 60);
                           const endTimeStr = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
                           return (
                             <p className="text-sm text-zinc-400 font-normal">
                               {tr.creator_activityEndsAt} {endTimeStr}
                             </p>
                           );
                        })()}
                      </div>
                    )}

                    {creatorSubStep === 3 && (
                      <div className="space-y-8">
                        <h2 className="text-4xl font-normal text-white leading-tight tracking-tight">{tr.creator_qStory}</h2>
                        <textarea 
                          autoFocus
                          value={newStepData.description}
                          onChange={e => setNewStepData(p => ({ ...p, description: e.target.value }))}
                          placeholder={tr.creator_qStoryPlaceholder}
                          className="w-full bg-transparent border border-white/20 rounded-xl p-4 text-lg font-normal text-white outline-none placeholder:text-zinc-500 resize-none min-h-[160px] leading-relaxed focus:border-white/60 transition-all"
                          rows={6}
                        />
                      </div>
                    )}

                    {creatorSubStep === 4 && (
                      <div className="space-y-10 text-center">
                        <h2 className="text-4xl font-normal text-white leading-tight tracking-tight">{tr.creator_qPhoto}</h2>
                        <div 
                          onClick={() => itineraryFileInputRef.current?.click()}
                          className="aspect-video w-full rounded-[2.5rem] bg-zinc-900 border border-white/5 flex flex-col items-center justify-center gap-6 cursor-pointer hover:bg-white/[0.02] hover:border-white/10 transition-all group overflow-hidden shadow-2xl relative"
                        >
                          {newStepData.image ? (
                            <>
                              <img src={newStepData.image} className="w-full h-full object-cover" />
                              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <span className="material-symbols-outlined text-white text-3xl">add_a_photo</span>
                              </div>
                            </>
                          ) : (
                            <div className="flex flex-col items-center gap-4">
                              <div className="size-20 rounded-full bg-white/5 flex items-center justify-center text-zinc-600 group-hover:text-white group-hover:scale-110 transition-all">
                                <span className="material-symbols-outlined text-4xl">add_a_photo</span>
                              </div>
                              <p className="text-[12px] font-black text-zinc-600 uppercase tracking-[0.3em]">{tr.creator_chooseVisual}</p>
                            </div>
                          )}
                        </div>
                        <p className="text-[10px] font-medium text-zinc-700 uppercase tracking-widest italic">{tr.creator_captivateSubtext}</p>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="space-y-4 mt-auto pt-4">
                <div className="flex items-center gap-4">
                  <div className="flex-1 h-[5.5px] bg-white/5 relative overflow-hidden rounded-full">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${(creatorSubStep / 4) * 100}%` }}
                      className="absolute inset-y-0 left-0 bg-white rounded-full"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <button 
                    onClick={() => {
                      if (creatorSubStep > 1) setCreatorSubStep(p => p - 1);
                      else setShowStepCreator(false);
                    }}
                    className="text-sm text-zinc-500 hover:text-white transition-colors underline"
                  >
                    {tr.previous}
                  </button>

                  <button 
                    onClick={() => {
                      if (creatorSubStep < 4) {
                        setCreatorSubStep(p => p + 1);
                      } else {
                        setFormData(prev => {
                          const newItinerary = [...(prev.itinerary || [])];
                          if (editingStepIndex !== null) {
                            newItinerary[editingStepIndex] = newStepData;
                          } else {
                            newItinerary.push(newStepData);
                          }
                          return { ...prev, itinerary: newItinerary };
                        });
                        setShowStepCreator(false);
                        setEditingStepIndex(null);
                      }
                    }}
                    className="h-[49.5px] px-10 rounded-[17px] bg-white text-black font-semibold text-sm hover:bg-zinc-200 active:scale-95 transition-all shadow-xl shadow-white/5"
                  >
                    {creatorSubStep === 4 ? (editingStepIndex !== null ? tr.saveChanges : tr.creator_addToTimeline) : tr.next}
                  </button>
                </div>
              </div>
            </div>

            <button 
              onClick={() => setShowStepCreator(false)}
              className="absolute top-8 right-8 size-12 rounded-full flex items-center justify-center text-zinc-600 hover:text-white hover:bg-white/5 transition-all"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Footer */}
      {step !== 0 && (
        <footer className="p-6 bg-[#0C0C0E] border-t border-white/5 sticky bottom-0 space-y-4">
          {step === 2 && subStep === 2 && gastroSubStep >= 0 && (
          <div className="flex justify-between items-center px-1">
            <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest font-sans">
              {tr.gastronomyCourse}
            </span>
            <span className="text-[10px] font-black text-white uppercase tracking-widest font-sans bg-white/5 px-2 py-0.5 rounded">
              {tr.dishLabel} {gastroSubStep + 1} {tr.ofLabel} {formData.gastronomy.length}
            </span>
          </div>
        )}
        <div className="w-full h-1 bg-zinc-800 rounded-full overflow-hidden">
          <motion.div 
            className="h-full bg-white"
            initial={{ width: 0 }}
            animate={{ 
              width: `${(() => {
                let completed = 0;
                for (let i = 1; i < step; i++) {
                  completed += getSubStepCount(i);
                }
                completed += subStep + 1;
                const total = getSubStepCount(1) + getSubStepCount(2) + getSubStepCount(3) + getSubStepCount(4);
                return (completed / total) * 100;
              })()}%` 
            }}
            transition={{ duration: 0.5, ease: "circOut" }}
          />
        </div>
        
        <div className="flex items-center justify-between">
          <button 
            onClick={handleBack}
            className="text-zinc-500 hover:text-white text-sm font-medium underline transition-colors"
          >
            {tr.previous}
          </button>

          <div className="flex items-center">
            <button 
              onClick={handleNext}
              disabled={isSubmitting}
              className="h-12 px-10 bg-white text-black rounded-xl font-bold tracking-tight text-sm flex items-center justify-center active:scale-95 transition-all shadow-lg shadow-white/10 disabled:opacity-50"
            >
              {isSubmitting ? (
                <div className="size-5 border-2 border-black/30 border-t-black rounded-full animate-spin" />
              ) : (
                step === 4 && subStep === getSubStepCount(4) - 1 ? tr.publish : tr.next
              )}
            </button>
          </div>
        </div>
      </footer>
    )}
      <AnimatePresence>
        {(showAllFoodPairings || showAllFeatures) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              setShowAllFoodPairings(false);
              setShowAllFeatures(false);
            }}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-end justify-center"
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl bg-[#0a0a0a] border-t border-white/10 rounded-t-[40px] p-8 max-h-[85vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-8">
                <h3 className="text-xl font-black uppercase tracking-widest text-white">
                  {showAllFoodPairings ? tr.foodPairingTitle : tr.featuresTitle}
                </h3>
                <button 
                  onClick={() => {
                    setShowAllFoodPairings(false);
                    setShowAllFeatures(false);
                  }}
                  className="size-10 rounded-full bg-white/5 flex items-center justify-center text-white hover:bg-white/10 transition-all"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>

              <div className="space-y-2">
                {(showAllFoodPairings ? foodPairingOptions : featureOptions).map(option => {
                  const isSelected = showAllFoodPairings 
                    ? formData.food_pairings.includes(option.label)
                    : formData.highlights.includes(option.label);
                  return (
                    <button
                      key={option.id || option.label}
                      onClick={() => showAllFoodPairings ? handleToggleFoodPairing(option.label) : handleToggleFeature(option.label)}
                      className={`w-full h-16 rounded-2xl flex items-center gap-5 px-6 transition-all group ${
                        isSelected 
                          ? 'bg-white/5 text-white' 
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      <span className={`text-[16px] font-bold tracking-tight transition-colors ${isSelected ? 'text-white' : 'text-zinc-500'}`}>{option.label}</span>
                      <div className="ml-auto">
                        {isSelected ? (
                          <span className="material-symbols-outlined text-teal-500 text-[16px] animate-in zoom-in-50 duration-300">check_circle</span>
                        ) : (
                          <div className="size-4 rounded-full border-2 border-zinc-800 group-hover:border-zinc-700 transition-colors" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
              
              <button 
                onClick={() => {
                  setShowAllFoodPairings(false);
                  setShowAllFeatures(false);
                }}
                className="w-full h-14 bg-white text-black rounded-2xl font-black uppercase tracking-widest text-xs mt-8 active:scale-95 transition-all"
              >
                {tr.done}
              </button>
            </motion.div>
          </motion.div>
        )}

        {showAllRegions && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-[#0c0c0e] z-[100] flex flex-col pt-12"
          >
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 30 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-2xl mx-auto px-6 py-8 flex flex-col h-full overflow-y-auto"
            >
              <div className="flex items-start justify-between mb-8 select-none">
                <div className="space-y-1">
                  <h3 className="text-3xl font-black text-white tracking-tight">
                    {tr.selectRegionTitle}
                  </h3>
                  <p className="text-xs text-zinc-500 font-medium font-sans">{tr.selectRegionSubtitle}</p>
                </div>
                <button 
                  onClick={() => setShowAllRegions(false)}
                  className="text-zinc-400 hover:text-white transition-all active:scale-95 outline-none mt-1"
                >
                  <span className="material-symbols-outlined text-2xl">close</span>
                </button>
              </div>

              <div className="flex flex-col pb-12">
                {Object.keys(GEORGIA_REGIONS).map(reg => {
                  const isSelected = formData.region === reg;
                  return (
                    <button
                      key={reg}
                      type="button"
                      onClick={() => {
                        setFormData(prev => ({ ...prev, region: reg }));
                        setShowAllRegions(false);
                      }}
                      className="w-full py-6 flex items-center justify-between text-left active:scale-[0.99] transition-all border-b border-white/5 last:border-0 outline-none bg-transparent"
                    >
                      <span className={`text-lg font-bold tracking-tight transition-colors ${
                        isSelected ? 'text-white' : 'text-zinc-400 hover:text-white'
                      }`}>{reg}</span>
                      {isSelected && (
                        <div className="size-6 rounded-full bg-white flex items-center justify-center shrink-0 shadow-lg shadow-white/10">
                          <span className="material-symbols-outlined text-[16px] text-zinc-950 font-extrabold">check</span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}

        {showAllMethods && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-[#0c0c0e] z-[100] flex flex-col pt-12"
          >
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 30 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-2xl mx-auto px-6 py-8 flex flex-col h-full overflow-y-auto"
            >
              <div className="flex items-start justify-between mb-8 select-none">
                <div className="space-y-1">
                  <h3 className="text-3xl font-black text-white tracking-tight">
                    {tr.selectMethodTitle}
                  </h3>
                  <p className="text-xs text-zinc-500 font-medium font-sans">{tr.selectMethodSubtitle}</p>
                </div>
                <button 
                  onClick={() => setShowAllMethods(false)}
                  className="text-zinc-400 hover:text-white transition-all active:scale-95 outline-none mt-1"
                >
                  <span className="material-symbols-outlined text-2xl">close</span>
                </button>
              </div>

              <div className="flex flex-col pb-12">
                {methodOptions.map(methodObj => {
                  const isFlavorStep = step === 2 && subStep === 1;
                  const currentMethod = isFlavorStep 
                    ? (formData.tasting_flight[activeWineIndex]?.method || 'Classic Method')
                    : (formData.wineSelection?.[0]?.method || 'Classic Method');
                  const isSelected = currentMethod === methodObj.id;
                  return (
                    <button
                      key={methodObj.id}
                      type="button"
                      onClick={() => {
                        if (isFlavorStep) {
                          handleActiveWineFieldUpdate('method', methodObj.id);
                        } else {
                          handleWineFieldUpdate('method', methodObj.id);
                        }
                        setShowAllMethods(false);
                      }}
                      className="w-full py-6 flex items-center justify-between text-left active:scale-[0.99] transition-all border-b border-white/5 last:border-0 outline-none bg-transparent group"
                    >
                      <div className="space-y-1">
                        <span className={`text-lg font-bold tracking-tight block transition-colors ${
                          isSelected ? 'text-white' : 'text-zinc-400 group-hover:text-white'
                        }`}>{methodObj.name}</span>
                        <span className="text-xs text-zinc-500 font-light block font-sans">{methodObj.desc}</span>
                      </div>
                      {isSelected && (
                        <div className="size-6 rounded-full bg-white flex items-center justify-center shrink-0 shadow-lg shadow-white/10">
                          <span className="material-symbols-outlined text-[16px] text-zinc-950 font-extrabold">check</span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CreateWineExperience;
