
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { X, Users, Luggage, Wifi, MapPin, Info, Star, Verified, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from '../supabase'; 
import { useLanguage } from '../contexts/LanguageContext';
import { TransferRequest, VehicleClass, AirportCode, BusinessSpot, UserRole } from '../types';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import * as L from 'leaflet';
import { DynamicPriceDisplay } from '../components/DynamicPriceDisplay';
import BeforeYouBook from '../components/BeforeYouBook';
import { FALLBACK_IMAGE } from '../constants';

const AMENITY_DETAILS: Record<string, { label: string; icon: string }> = {
  // Group 1: VEHICLE HIGHLIGHTS
  'Panoramic Roof': { label: 'Panoramic Roof', icon: 'wb_sunny' },
  'Leather Interior': { label: 'Leather Interior', icon: 'airline_seat_recline_extra' },
  'Large Trunk Space': { label: 'Large Trunk', icon: 'luggage' },
  // Group 2: IN-CAR AMENITIES
  'Wi-Fi': { label: 'Free Wi-Fi', icon: 'wifi' },
  'wifi': { label: 'Free Wi-Fi', icon: 'wifi' },
  'AC': { label: 'Air Conditioning', icon: 'air' },
  'ac': { label: 'Air Conditioning', icon: 'air' },
  'Water': { label: 'Bottled Water', icon: 'local_drink' },
  // Group 3: PROFESSIONAL SERVICE
  'English Speaking': { label: 'English', icon: 'translate' },
  'Luggage Assistance': { label: 'Luggage Asst.', icon: 'front_loader' },
  'Umbrella Available': { label: 'Umbrella', icon: 'umbrella' },
  'Child Seat': { label: 'Child Seat', icon: 'child_care' },
  'Pet Friendly': { label: 'Pet Friendly', icon: 'pets' },
};

interface TransferSearchPageProps {
  onBack: () => void;
  onBookingComplete: (request: TransferRequest) => void;
  initialVehicleId?: string; 
  preSelectedCompanyId?: string; 
  onToggleNav?: (visible: boolean) => void;
  savedState?: any;
  onSaveState?: (state: any) => void;
  onChatClick?: (id: string) => void;
}

// Interface for DB Data matching the SQL structure + Joined Profile
interface RealVehicle {
    id: string;
    driver_id: string;
    company_id?: string;
    vehicle_type: VehicleClass;
    vehicle_make: string;
    vehicle_model: string;
    capacity_pax: number;
    capacity_luggage: number;
    photos: string[];
    description?: string;
    pricing: {
        base_price: number;
        night_surcharge: number;
    };
    driver_rating: number;
    amenities: string[];
    rules: {
        pets: boolean;
        smoking: boolean;
        alcohol: boolean;
    };
    driver_name: string;
    driver_avatar: string;
    company_name?: string;
    is_company: boolean;
    total_trips?: number;
    languages?: string[];
}

const AIRPORTS: Record<AirportCode, { name: string; city: string; code: string; lat: number; lng: number }> = {
    'TBS': { name: 'Tbilisi International', city: 'Tbilisi', code: 'TBS', lat: 41.6692, lng: 44.9547 },
    'KUT': { name: 'Kutaisi International', city: 'Kutaisi', code: 'KUT', lat: 42.1763, lng: 42.4760 },
    'BUS': { name: 'Batumi International', city: 'Batumi', code: 'BUS', lat: 41.6102, lng: 41.6033 }
};

const MAP_CATEGORIES = [
    { id: 'Accommodation', label: 'Stays', icon: 'hotel' },
    { id: 'Food & Drink', label: 'Dining', icon: 'restaurant' },
    { id: 'Experience', label: 'Activities', icon: 'local_activity' },
    { id: 'Shopping', label: 'Shopping', icon: 'shopping_bag' }
];

// --- REUSED MAP COMPONENTS ---
const MapController = ({ center }: { center: [number, number] }) => {
    const map = useMap();
    useEffect(() => {
        map.setView(center, map.getZoom());
    }, [center, map]);
    return null;
};

const MapClickHandler = ({ onClick }: { onClick: (lat: number, lng: number) => void }) => {
    useMapEvents({
        click: (e) => {
            onClick(e.latlng.lat, e.latlng.lng);
        },
    });
    return null;
};

const pinIcon = new L.DivIcon({
    className: 'bg-transparent',
    html: `<div class="relative flex flex-col items-center animate-view-open">
            <span class="material-symbols-outlined text-red-500 text-4xl drop-shadow-lg">location_on</span>
            <div class="size-2 bg-black/20 rounded-full blur-[2px] -mt-1"></div>
           </div>`,
    iconSize: [40, 40],
    iconAnchor: [20, 40]
});

// Airport Pin
const airportIcon = new L.DivIcon({
    className: 'bg-transparent',
    html: `<div class="relative group cursor-pointer transition-transform duration-300 hover:scale-110 active:scale-95">
            <div class="bg-zinc-900 text-white p-2 rounded-full shadow-xl border-2 border-white flex items-center justify-center">
                <span class="material-symbols-outlined text-[20px] font-bold">flight</span>
            </div>
            <div class="absolute -bottom-1 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[5px] border-t-zinc-900"></div>
        </div>`,
    iconSize: [40, 40],
    iconAnchor: [20, 40]
});

// Dynamic Category Pin
const getCategoryIcon = (type: string) => {
    let icon = 'storefront';
    let color = '#18181b'; // zinc-900
    
    switch(type) {
        case 'Accommodation': icon = 'hotel'; color = '#297a76'; break;
        case 'Food & Drink': icon = 'restaurant'; color = '#f97316'; break; // orange-500
        case 'Experience': icon = 'local_activity'; color = '#a855f7'; break; // purple-500
        case 'Shopping': icon = 'shopping_bag'; color = '#eab308'; break; // yellow-500
    }

    return new L.DivIcon({
        className: 'bg-transparent',
        html: `<div class="relative group cursor-pointer transition-transform duration-300 hover:scale-110 active:scale-95">
            <div style="background-color: ${color}" class="text-white p-1.5 rounded-lg shadow-xl border border-white flex items-center justify-center">
                <span class="material-symbols-outlined text-[18px] font-bold">${icon}</span>
            </div>
            <div style="border-top-color: ${color}" class="absolute -bottom-1 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[5px]"></div>
        </div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 32]
    });
};

interface VehicleCardProps {
    veh: RealVehicle;
    price: number;
    onView: () => void;
    onBook: (e: React.MouseEvent) => void;
}

const VehicleCard: React.FC<VehicleCardProps> = ({ veh, price, onView, onBook }) => (
    <div 
        onClick={onView}
        className="group cursor-pointer mb-8"
    >
        <div className="aspect-[16/10] rounded-2xl overflow-hidden bg-zinc-200 dark:bg-zinc-800 mb-3 relative border border-zinc-200 dark:border-white/5 shadow-sm">
            <img 
                src={veh.photos?.[0] || 'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?q=80&w=2070&auto=format&fit=crop'} 
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" 
                alt={veh.vehicle_model} 
            />
            
            {/* Vehicle Class Badge */}
            <div className="absolute top-3 left-3 px-2.5 py-1 bg-white rounded-full shadow-sm border border-black/5">
                <p className="text-[8px] font-black text-black uppercase tracking-widest">
                    {veh.vehicle_type === 'Minivan' ? 'MINIVAN' : 
                     veh.vehicle_type === 'Business' ? 'BUSINESS CLASS' : 
                     veh.vehicle_type.toUpperCase()}
                </p>
            </div>

            {/* Favorite Button (Optional, but consistent with Tour Card) */}
            <button 
                onClick={(e) => { e.stopPropagation(); }}
                className="absolute top-3 right-3 size-8 rounded-full bg-white/90 dark:bg-black/40 backdrop-blur-md flex items-center justify-center text-zinc-900 dark:text-white active:scale-90 transition-all shadow-sm"
            >
                <span className="material-symbols-outlined text-lg">favorite</span>
            </button>
        </div>

        <div className="px-1">
            <div className="flex justify-between items-start mb-1">
                <h3 className="text-sm font-black text-zinc-900 dark:text-white leading-tight line-clamp-1">{veh.vehicle_make} {veh.vehicle_model}</h3>
            </div>

            {/* Host Info */}
            <div className="flex items-center gap-2 mb-2">
                <div className="size-6 rounded-full overflow-hidden border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
                    {veh.driver_avatar ? (
                        <img src={veh.driver_avatar} className="w-full h-full object-cover" alt={veh.driver_name} />
                    ) : (
                        <span className="material-symbols-outlined text-[10px] text-zinc-400">{veh.is_company ? 'corporate_fare' : 'person'}</span>
                    )}
                </div>
                <div className="flex items-center gap-1">
                    <p className="text-[10px] text-zinc-500 font-medium">
                        Hosted by {veh.is_company ? veh.company_name : veh.driver_name}
                    </p>
                </div>
            </div>

            {/* Stats Row */}
            <div className="flex items-center gap-3 mb-2">
                <div className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-[12px] text-accent-gold fill-1">star</span>
                    <span className="text-[10px] font-bold text-zinc-900 dark:text-white">{(veh.driver_rating || 5.0).toFixed(1)}</span>
                </div>
                <div className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-[12px] text-zinc-400">group</span>
                    <span className="text-[10px] font-bold text-zinc-900 dark:text-white">{veh.capacity_pax} Seats</span>
                </div>
                <div className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-[12px] text-zinc-400">luggage</span>
                    <span className="text-[10px] font-bold text-zinc-900 dark:text-white">{veh.capacity_luggage} Bags</span>
                </div>
            </div>

            {/* Price */}
            <div className="flex items-center justify-between mt-3 pt-3 border-t border-zinc-100 dark:border-white/5">
                <DynamicPriceDisplay 
                    priceGEL={price} 
                    layout="small" 
                    prefix="From " 
                    suffix=" / trip" 
                />
                <button 
                    onClick={onBook}
                    className="bg-white text-zinc-900 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-sm active:scale-95 transition-all"
                >
                    Book Now
                </button>
            </div>
        </div>
    </div>
);

const TransferSearchPage: React.FC<TransferSearchPageProps> = ({ 
    onBack, onBookingComplete, initialVehicleId, preSelectedCompanyId, onToggleNav, savedState, onSaveState, onChatClick 
}) => {
  const { t } = useLanguage();
  
  // --- STATE ---
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const [isClosingDetail, setIsClosingDetail] = useState(false);
  const [isMapModalOpen, setIsMapModalOpen] = useState(false);
  const [isMapExiting, setIsMapExiting] = useState(false);
  const [selectedMapHotel, setSelectedMapHotel] = useState<BusinessSpot | null>(null);
  const [mapMode, setMapMode] = useState<'pickup' | 'dropoff'>('dropoff');
  const [isAirportMenuOpen, setIsAirportMenuOpen] = useState(false);

  // Search State with Persistence Support
  const [pickup, setPickup] = useState<AirportCode>(savedState?.pickup || 'TBS');
  const [dropoff, setDropoff] = useState(savedState?.dropoff || {
      address: 'Tbilisi City Center',
      lat: 41.7151,
      lng: 44.8271,
      selectedViaMap: false,
      isHotel: false
  });
  const [date, setDate] = useState(savedState?.date || new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState(savedState?.time || '14:30');
  const [pax, setPax] = useState(savedState?.pax || 3);
  const [providerType, setProviderType] = useState<'All' | 'Company' | 'Private'>(savedState?.providerType || 'All');

  // Results State
  const [vehicles, setVehicles] = useState<RealVehicle[]>([]);
  const [viewingVehicle, setViewingVehicle] = useState<RealVehicle | null>(null);
  const [detailImageIndex, setDetailImageIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const lightboxScrollRef = useRef<HTMLDivElement>(null);
  
  // Map Data State
  const [mapSpots, setMapSpots] = useState<BusinessSpot[]>([]);
  const [activeMapCategory, setActiveMapCategory] = useState<string>('Accommodation');

  // Update saved state whenever fields change
  useEffect(() => {
      if (onSaveState) {
          onSaveState({
              pickup,
              dropoff,
              date,
              time,
              pax,
              providerType
          });
      }
  }, [pickup, dropoff, date, time, pax, providerType, onSaveState]);

  // NAVIGATION SYNC & SCROLL LOCK
  useEffect(() => {
    if (onToggleNav) {
      onToggleNav(!(viewingVehicle || isMapModalOpen));
    }
    
    // Lock body scroll when TransferWizard is active
    document.body.style.overflow = 'hidden';
    
    return () => {
      if (onToggleNav) onToggleNav(true);
      document.body.style.overflow = '';
    };
  }, [viewingVehicle, isMapModalOpen, onToggleNav]);

  // --- FETCHING ---
  const fetchResults = async () => {
    setLoading(true);
    try {
        let query = supabase
            .from('tours')
            .select('id, guide_id, title, description, price, status, max_participants, image, vehicle_type, vehicle_model, vehicle_description, city, region, category, listing_category, cancellation_policy, luggage_quantity, availability_data, tasting_flight, company_id')
            .eq('category', 'Transport')
            .eq('status', 'published')
            .gte('max_participants', 1)
            .limit(50);
        
        if (preSelectedCompanyId) {
            query = query.eq('guide_id', preSelectedCompanyId);
        }

        const { data: dbData, error } = await query;
        if (error) throw error;
        
        let listingsData: any[] = [];
        if (dbData) {
            listingsData = dbData.map((item: any) => {
                const backup = item.tasting_flight && typeof item.tasting_flight === 'object' ? item.tasting_flight : {};
                return {
                    ...item,
                    ...backup,
                    id: item.id,
                    driver_id: item.guide_id,
                    vehicle_model: item.vehicle_model || backup.vehicle_model || '',
                    vehicle_make: backup.vehicle_make || '',
                    vehicle_type: item.vehicle_type || backup.vehicle_type || 'Sedan',
                    capacity_pax: backup.capacity_pax || item.max_participants || 4,
                    capacity_luggage: backup.capacity_luggage || item.luggage_quantity || 0,
                    photos: backup.photos || (item.image ? [item.image] : []),
                    pricing: backup.pricing || { base_price: item.price || 85 },
                    description: item.description || backup.description || item.vehicle_description || backup.vehicle_description || ''
                };
            });
        }
        
        if (listingsData) {
            const driverIds = listingsData.map((l: any) => l.driver_id).filter(Boolean);
            const companyIds = listingsData.map((l: any) => l.company_id).filter(Boolean);
            const allProfileIds = [...new Set([...driverIds, ...companyIds])];
            
            let profileMap: Record<string, any> = {};
            if (allProfileIds.length > 0) {
                const { data: profiles } = await supabase
                    .from('profiles')
                    .select('id, full_name, avatar_url')
                    .in('id', allProfileIds);
                if (profiles) {
                    profiles.forEach((p: any) => { profileMap[p.id] = p; });
                }
            }

            const merged: RealVehicle[] = listingsData.map((l: any) => {
                const driver = profileMap[l.driver_id];
                const company = l.company_id ? profileMap[l.company_id] : null;
                return {
                    ...l,
                    driver_name: driver?.full_name || 'Driver',
                    driver_avatar: driver?.avatar_url,
                    company_name: company?.full_name,
                    is_company: !!company
                };
            });
            setVehicles(merged);

            if (initialVehicleId) {
                const target = merged.find(v => v.id === initialVehicleId);
                if (target) setViewingVehicle(target);
            }
        }
    } catch (e) {
        console.error("Search failed", e);
    } finally {
        setLoading(false);
    }
  };

  useEffect(() => {
    fetchResults();
    // Fetch lightweight business spot pin data for map
    const fetchMapSpots = async () => {
        const { data } = await supabase
            .from('business_spots')
            .select('id, name, business_type, category, location, city, region, lat, lng, image')
            .limit(100);
        if (data) {
            const mappedSpots = data.map((s: any) => ({
                ...s,
                businessType: s.business_type // Map DB column to frontend prop
            }));
            setMapSpots(mappedSpots);
        }
    };
    fetchMapSpots();
  }, []);

  // --- HANDLERS ---
  const handleBack = () => {
    onBack();
  };

  const closeDetail = () => {
    setIsClosingDetail(true);
    setTimeout(() => {
        setViewingVehicle(null);
        setIsClosingDetail(false);
        setDetailImageIndex(0);
    }, 400);
  };

  const closeMapModal = () => {
      setIsMapExiting(true);
      setTimeout(() => {
          setIsMapModalOpen(false);
          setIsMapExiting(false);
      }, 400); // Wait for animation
  };

  const handleMapSelection = async (lat: number, lng: number) => {
      if (mapMode === 'pickup') {
          return; 
      }

      setSelectedMapHotel(null);
      setDropoff(prev => ({ ...prev, lat, lng, selectedViaMap: true, isHotel: false }));
      try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
          if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
          const data = await res.json();
          if (data && data.display_name) {
              const shortAddr = data.display_name.split(',').slice(0, 2).join(', ');
              setDropoff(prev => ({ ...prev, address: shortAddr }));
          }
      } catch (e) {
          console.error("Geocoding failed", e);
      }
  };

  const handleSpotSelection = (spot: BusinessSpot) => {
      if (!spot.lat || !spot.lng) return;
      if (mapMode === 'pickup') return; 

      setDropoff({
          address: spot.name,
          lat: spot.lat,
          lng: spot.lng,
          selectedViaMap: true,
          isHotel: true
      });
      setSelectedMapHotel(spot);
  };

  const handleAirportSelection = (code: AirportCode) => {
      if (mapMode === 'pickup') {
          setPickup(code);
      }
  };

  const calculateTotal = (veh: RealVehicle) => {
      let total = veh.pricing.base_price || 85;
      if (pickup === 'KUT') total += 150; 
      if (pickup === 'BUS') total += 200;
      return Math.round(total);
  };

  const handleBookTransfer = async (veh: RealVehicle) => {
      // Availability double-check
      const availability = (veh as any).availability_data;
      if (availability) {
          const isDateAvailable = availability.available_daily || (availability.manual_available_dates?.includes(date));
          const { shift_start, shift_end } = availability;
          const isTimeWithinShift = time >= shift_start && time <= shift_end;
          
          if (!isDateAvailable || !isTimeWithinShift) {
              alert(`მძღოლი არ არის ხელმისაწვდომი არჩეულ დროს. სამუშაო საათები: ${shift_start} - ${shift_end}`);
              return;
          }
      }

      setIsSubmitting(true);
      try {
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) throw new Error("Not logged in");

          const finalPrice = calculateTotal(veh);
          const { error } = await supabase.from('bookings').insert({
              user_id: user.id,
              guide_id: veh.driver_id,
              company_id: veh.company_id,
              title: `Transfer: ${AIRPORTS[pickup].code} → City`,
              date: date,
              time: time,
              guests: pax,
              amount: finalPrice,
              status: 'PENDING',
              meeting_point: `${AIRPORTS[pickup].name}`,
              image: veh.photos?.[0] || '',
              notes: `Pickup: ${AIRPORTS[pickup].city}. Destination: ${dropoff.address}. GPS: ${dropoff.lat},${dropoff.lng}`
          });

          if (error) throw error;
          
          // Reset saved state after successful booking
          if (onSaveState) onSaveState(null);

          onBookingComplete({ 
              airport: pickup, 
              arrivalDate: date, 
              arrivalTime: time, 
              pax, 
              dropoffAddress: dropoff.address, 
              dropoffLat: dropoff.lat,
              dropoffLng: dropoff.lng,
              addOns: { meetAndGreet: false, childSeat: false, simCard: false },
              totalPrice: finalPrice,
              vehicleId: veh.id,
              luggageLarge: 2, 
              luggageSmall: 1
          });
      } catch (err: any) {
          alert("Booking failed: " + err.message);
      } finally {
          setIsSubmitting(false);
      }
  };

  const filteredVehicles = useMemo(() => {
    return vehicles.filter(v => {
      // Capacity filter (client-side to avoid extra DB queries)
      if ((v.capacity_pax || 4) < (pax || 1)) return false;

      // Role filter
      if (providerType === 'Company' && !v.is_company) return false;
      if (providerType === 'Private' && v.is_company) return false;

      // Availability filter
      const availability = (v as any).availability_data;
      if (availability) {
        // Date check
        const isDateAvailable = availability.available_daily || (availability.manual_available_dates?.includes(date));
        if (!isDateAvailable) return false;

        // Time check
        const { shift_start, shift_end } = availability;
        const isTimeWithinShift = time >= shift_start && time <= shift_end;
        if (!isTimeWithinShift) return false;
      }

      return true;
    });
  }, [vehicles, providerType, date, time, pax]);

  const handleCarouselScroll = (e: React.UIEvent<HTMLDivElement>) => {
      const container = e.currentTarget;
      const width = container.offsetWidth;
      if (width > 0) {
          const index = Math.round(container.scrollLeft / width);
          if (index !== detailImageIndex) {
              setDetailImageIndex(index);
          }
      }
  };

  const handleLightboxParallax = (e: React.UIEvent<HTMLDivElement>) => {
      const container = e.currentTarget;
      const scrollLeft = container.scrollLeft;
      const width = container.offsetWidth;
      const images = container.querySelectorAll('.parallax-img');
      images.forEach((img: any, idx: number) => {
          const offset = scrollLeft - (idx * width);
          const parallax = offset * 0.4;
          img.style.transform = `translateX(${parallax}px)`;
      });
  };

  const openLightbox = (idx: number) => {
      setLightboxIndex(idx);
      setTimeout(() => {
          if (lightboxScrollRef.current) {
              lightboxScrollRef.current.scrollLeft = idx * lightboxScrollRef.current.offsetWidth;
          }
      }, 0);
  };

  const closeLightbox = () => {
      setLightboxIndex(null);
  };

  const mockTourForBeforeYouBook = useMemo(() => {
      if (!viewingVehicle) return null;
      return {
          ...viewingVehicle,
          id: viewingVehicle.id,
          title: viewingVehicle.vehicle_make + ' ' + viewingVehicle.vehicle_model,
          description: viewingVehicle.description,
          maxParticipants: viewingVehicle.capacity_pax,
          duration: 'Transfer',
          category: 'Transport',
          cancellationPolicy: 'Flexible',
          luggageQuantity: viewingVehicle.capacity_luggage,
          luggageType: 'standard',
          comfortFeatures: viewingVehicle.amenities || [],
          languages: viewingVehicle.languages || ['English', 'Georgian'],
          guideRole: UserRole.DRIVER,
          meetingPoint: `Airport ${AIRPORTS[pickup].code} Arrival Hall`
      } as any;
  }, [viewingVehicle, pickup]);

  const getMapCenter = (): [number, number] => {
      if (mapMode === 'pickup') {
          const ap = AIRPORTS[pickup];
          return [ap.lat, ap.lng];
      }
      return [dropoff.lat, dropoff.lng];
  };

  return (
    <div className={`fixed inset-0 z-[5000] bg-zinc-50 dark:bg-zinc-950 overflow-hidden text-zinc-900 dark:text-white font-sans flex flex-col ${isExiting ? 'animate-view-close' : 'animate-view-open'}`}>
        
        {/* --- MAP SELECTION MODAL --- */}
        {isMapModalOpen && (
            <div className={`fixed inset-0 z-[7000] bg-black flex flex-col ${isMapExiting ? 'animate-view-close' : 'animate-view-open'}`}>
                <div className="absolute top-6 left-6 right-6 z-[7010] bg-white dark:bg-[#1C1C1E] border border-zinc-200 dark:border-white/10 p-4 rounded-[2rem] flex items-center justify-between shadow-2xl">
                    <div className="flex items-center gap-4">
                        <button onClick={closeMapModal} className="p-2 rounded-full hover:bg-zinc-100 dark:hover:bg-white/5 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"><span className="material-symbols-outlined">arrow_back</span></button>
                        <div>
                            <p className="text-[10px] font-black text-[#297a76] uppercase tracking-widest mb-0.5">
                                {mapMode === 'pickup' ? 'Select Airport' : 'Drop-off Destination'}
                            </p>
                            <h3 className="text-sm font-bold text-zinc-900 dark:text-white line-clamp-1">
                                {mapMode === 'pickup' ? AIRPORTS[pickup].name : dropoff.address}
                            </h3>
                        </div>
                    </div>
                </div>

                {mapMode === 'dropoff' && (
                    <div className="absolute top-28 left-0 right-0 px-6 z-[7010] flex gap-2 overflow-x-auto no-scrollbar pointer-events-auto pl-6">
                        {MAP_CATEGORIES.map(cat => (
                            <button
                                key={cat.id}
                                onClick={() => setActiveMapCategory(cat.id)}
                                className={`flex items-center gap-1.5 px-4 py-2 rounded-full shadow-lg border transition-all text-[10px] font-bold uppercase tracking-widest whitespace-nowrap ${
                                    activeMapCategory === cat.id
                                    ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-black dark:border-white'
                                    : 'bg-white dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 border-zinc-200 dark:border-white/10'
                                }`}
                            >
                                <span className="material-symbols-outlined text-sm">{cat.icon}</span>
                                {cat.label}
                            </button>
                        ))}
                    </div>
                )}

                <MapContainer 
                    center={getMapCenter()} 
                    zoom={mapMode === 'pickup' ? 8 : 14} 
                    style={{ height: '100%', width: '100%' }}
                    zoomControl={false}
                    attributionControl={false}
                >
                    <TileLayer url="https://mt0.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}" />
                    <MapController center={getMapCenter()} />
                    <MapClickHandler onClick={handleMapSelection} />
                    
                    {Object.entries(AIRPORTS).map(([code, meta]) => (
                        <Marker 
                            key={code} 
                            position={[meta.lat, meta.lng]} 
                            icon={airportIcon}
                            eventHandlers={{ click: () => handleAirportSelection(code as AirportCode) }}
                        />
                    ))}

                    {mapMode === 'dropoff' && mapSpots.filter(s => s.businessType === activeMapCategory).map(spot => (
                        <Marker 
                            key={spot.id} 
                            position={[spot.lat || 0, spot.lng || 0]} 
                            icon={getCategoryIcon(spot.businessType)}
                            eventHandlers={{ click: () => handleSpotSelection(spot) }}
                        />
                    ))}

                    {!dropoff.isHotel && mapMode === 'dropoff' && (
                        <Marker position={[dropoff.lat, dropoff.lng]} icon={pinIcon} />
                    )}
                </MapContainer>

                {selectedMapHotel && mapMode === 'dropoff' ? (
                    <div className="absolute bottom-10 left-6 right-6 z-[7020] animate-view-open">
                        <div className="bg-[#18181b] rounded-[1.8rem] p-3 border-2 border-[#297a76] shadow-2xl relative flex gap-4 items-stretch group">
                            
                            <button 
                                onClick={(e) => { e.stopPropagation(); setSelectedMapHotel(null); }}
                                className="absolute -top-3 -right-3 size-8 bg-[#297a76] text-white rounded-full flex items-center justify-center shadow-lg active:scale-90 transition-transform z-20"
                            >
                                <span className="material-symbols-outlined text-sm">close</span>
                            </button>
                            
                            <div className="h-28 w-28 shrink-0 rounded-2xl overflow-hidden bg-zinc-800">
                                <img src={selectedMapHotel.image} className="w-full h-full object-cover" alt={selectedMapHotel.name} />
                            </div>
                            
                            <div className="flex-1 flex flex-col justify-between py-1 min-w-0">
                                <div>
                                    <div className="flex justify-between items-start mb-1">
                                        <h3 className="text-lg font-black text-white leading-tight line-clamp-1 pr-1">{selectedMapHotel.name}</h3>
                                        <div className="flex items-center gap-1 bg-[#27272a] px-2 py-1 rounded-lg shrink-0">
                                            <span className="material-symbols-outlined text-[12px] text-accent-gold fill-1">star</span>
                                            <span className="text-xs font-bold text-white">{Number(selectedMapHotel.rating || 0).toFixed(1)}</span>
                                        </div>
                                    </div>
                                    
                                    <p className="text-xs text-zinc-400 font-medium leading-snug line-clamp-2">
                                        {selectedMapHotel.location}
                                    </p>
                                </div>

                                <div className="flex items-center justify-between mt-2">
                                    <div className="flex items-center gap-1 text-[#297a76]">
                                        <span className="material-symbols-outlined text-lg">location_on</span>
                                        <span className="text-xs font-bold">{selectedMapHotel.distance || 'Nearby'}</span>
                                    </div>
                                    
                                    <button 
                                        onClick={closeMapModal}
                                        className="bg-[#297a76] hover:bg-[#236864] text-white px-5 py-2 rounded-xl text-xs font-bold transition-all active:scale-95 shadow-lg shadow-[#297a76]/20"
                                    >
                                        Select
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="absolute bottom-10 left-0 right-0 px-6 z-[7010]">
                        <button 
                            onClick={closeMapModal}
                            className="w-full bg-[#297a76] text-white py-4 rounded-[1.5rem] font-black uppercase tracking-widest shadow-2xl transition-all active:scale-95 flex items-center justify-center gap-2"
                        >
                            <span>Confirm {mapMode === 'pickup' ? 'Airport' : 'Location'}</span>
                            <span className="material-symbols-outlined">check</span>
                        </button>
                    </div>
                )}
            </div>
        )}

        {/* --- DETAIL MODAL --- */}
        {viewingVehicle && (
            <div className={`fixed inset-0 z-[6000] bg-zinc-950 flex flex-col ${isClosingDetail ? 'animate-view-close' : 'animate-view-open'}`}>
                
                <div className="flex-1 overflow-y-auto">
                    {/* Hero Section (Carousel) */}
                    <div className="relative h-[45vh] w-full overflow-hidden">
                        <div 
                            onScroll={handleCarouselScroll}
                            className="flex h-full w-full overflow-x-auto snap-x snap-mandatory no-scrollbar cursor-pointer"
                        >
                            {(viewingVehicle.photos?.length ? viewingVehicle.photos : ['https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?q=80&w=2070&auto=format&fit=crop']).map((img, idx) => (
                                <motion.div 
                                    key={idx} 
                                    layoutId={`transfer-container-${viewingVehicle.id}-${idx}`}
                                    onClick={() => openLightbox(idx)} 
                                    className="h-full w-full flex-none snap-center relative overflow-hidden"
                                >
                                    <motion.img 
                                        layoutId={`transfer-image-${viewingVehicle.id}-${idx}`}
                                        src={img} 
                                        className={`w-full h-full object-cover transform-gpu ${lightboxIndex !== null ? 'opacity-0' : 'opacity-100'}`} 
                                        style={{ transform: 'scale(1.1)' }} 
                                        alt={`${viewingVehicle.vehicle_model} - ${idx}`} 
                                    />
                                    {/* Overlay Gradient at top for buttons visibility */}
                                    <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-b from-black/50 to-transparent pointer-events-none"></div>
                                </motion.div>
                            ))}
                        </div>
                        
                        {/* Floating Header */}
                        <div className="absolute top-6 left-0 right-0 px-6 z-50 flex justify-between items-center">
                            <button onClick={closeDetail} className="size-10 rounded-full bg-black/40 backdrop-blur-md border border-white/10 flex items-center justify-center text-white active:scale-90 shadow-lg">
                                <span className="material-symbols-outlined text-lg">arrow_back</span>
                            </button>
                            <div className="flex gap-3">
                                <button className="size-10 rounded-full bg-black/40 backdrop-blur-md border border-white/10 flex items-center justify-center text-white active:scale-90 shadow-lg">
                                    <span className="material-symbols-outlined text-lg">share</span>
                                </button>
                            </div>
                        </div>

                        {/* Image Counter */}
                        <div className="absolute bottom-6 right-6 px-3 py-1 bg-black/60 backdrop-blur-md rounded-md text-[10px] font-bold text-white tracking-widest pointer-events-none">
                            {detailImageIndex + 1} / {(viewingVehicle.photos?.length || 1)}
                        </div>
                    </div>

                    <div className="pb-12">
                        <main className="px-6 py-6 space-y-10">
                            {/* Title Section */}
                            <section>
                                <h1 className="text-3xl font-black text-white leading-tight mb-2">
                                    {viewingVehicle.vehicle_make} {viewingVehicle.vehicle_model}
                                </h1>
                            </section>

                            {/* Amenities Grid */}
                            {viewingVehicle.amenities && viewingVehicle.amenities.length > 0 && (
                                <div className="grid grid-cols-4 gap-y-5 gap-x-2 py-6 border-y border-white/5 my-6">
                                    {viewingVehicle.amenities.map((item: string) => {
                                        const details = AMENITY_DETAILS[item] || { label: item, icon: 'check_circle' };
                                        return (
                                            <div key={item} className="flex flex-col items-center text-center gap-1.5 group">
                                                <div className="w-10 h-10 rounded-full border border-white/10 flex items-center justify-center text-zinc-200 bg-zinc-900 shadow-sm transition-transform group-hover:scale-105">
                                                    <span 
                                                        className="material-symbols-outlined text-lg text-white"
                                                        style={{ fontVariationSettings: "'wght' 200" }}
                                                    >
                                                        {details.icon}
                                                    </span>
                                                </div>
                                                <span className="text-[10px] font-semibold text-zinc-400 tracking-tight leading-tight max-w-[75px] truncate">
                                                    {details.label}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Host Profile Section - General Guide Style */}
                            <div className="border-y border-white/5 py-6 mt-6">
                                <div 
                                    className="flex items-center justify-between cursor-pointer group mb-6" 
                                    onClick={() => (viewingVehicle.driver_id || viewingVehicle.company_id) && onChatClick?.(viewingVehicle.driver_id || viewingVehicle.company_id!)}
                                >
                                    <div className="flex items-center gap-4">
                                        <div className="relative">
                                            <div className="size-11 rounded-full overflow-hidden bg-zinc-800 border-2 border-white/10 shadow-md">
                                                <img 
                                                    src={viewingVehicle.driver_avatar || FALLBACK_IMAGE} 
                                                    className="w-full h-full object-cover" 
                                                    alt={viewingVehicle.driver_name} 
                                                />
                                            </div>
                                            <div className="absolute -bottom-1 -right-1 bg-black text-primary size-5 rounded-full flex items-center justify-center border-2 border-zinc-900">
                                                <Verified className="size-3" />
                                            </div>
                                        </div>
                                        <div>
                                            <h3 className="text-base font-bold text-white tracking-tight">
                                                Hosted by {viewingVehicle.is_company ? viewingVehicle.company_name : viewingVehicle.driver_name.split(' ')[0]}
                                            </h3>
                                            <p className="text-xs text-zinc-500 font-medium">Professional Driver</p>
                                        </div>
                                    </div>
                                    <ChevronRight className="size-5 text-zinc-500 group-hover:text-white transition-colors" />
                                </div>
                                
                                <button 
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        (viewingVehicle.driver_id || viewingVehicle.company_id) && onChatClick?.(viewingVehicle.driver_id || viewingVehicle.company_id!);
                                    }}
                                    className="w-full py-3.5 bg-zinc-900 hover:bg-zinc-800 text-white font-bold rounded-2xl transition-colors border border-white/5 flex items-center justify-center gap-2"
                                >
                                    Message {viewingVehicle.is_company ? 'Company' : viewingVehicle.driver_name.split(' ')[0]}
                                </button>
                            </div>

                        {/* About Section */}
                        <section className="-mt-4">
                            <h2 className="text-[22px] font-semibold text-white mb-4 tracking-tight">About this transfer</h2>
                            <p className="text-zinc-400 text-base leading-relaxed">
                                {viewingVehicle.description || 'Experience a comfortable and reliable transfer service with our professional driver.'}
                            </p>
                        </section>

                        <div className="h-px bg-white/5 w-full"></div>

                        {/* Meeting Instructions Section */}
                        <section>
                            <div className="flex items-center gap-3 mb-4">
                                <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                                    <MapPin className="size-5" />
                                </div>
                                <h2 className="text-xl font-black text-white tracking-tight">Meeting Instructions</h2>
                            </div>
                            <div className="bg-zinc-900/50 rounded-2xl p-6 border border-white/5">
                                <p className="text-sm text-zinc-400 leading-relaxed font-medium">
                                    The driver will meet you at the {AIRPORTS[pickup].name} Arrival Hall with a sign showing your name. Look for the vehicle described above.
                                </p>
                            </div>
                        </section>

                        <div className="h-px bg-white/5 w-full"></div>

                        {/* Before You Book Section */}
                        {mockTourForBeforeYouBook && (
                            <div className="pb-8">
                                <BeforeYouBook tour={mockTourForBeforeYouBook} />
                            </div>
                        )}
                    </main>
                </div>
            </div>

            {/* Sticky Bottom Bar */}
            <div className="p-6 bg-zinc-950 border-t border-white/5 z-50 flex items-center justify-between">
                    <div>
                        <p className="text-[9px] font-black uppercase text-zinc-500 mb-0.5 tracking-widest">Total Price</p>
                        <DynamicPriceDisplay priceGEL={calculateTotal(viewingVehicle)} layout="inline" />
                    </div>
                    <button 
                        onClick={() => handleBookTransfer(viewingVehicle)}
                        disabled={isSubmitting}
                        className="bg-[#297a76] hover:bg-[#1f5c59] text-white px-8 py-4 rounded-2xl font-black text-xs uppercase tracking-[0.2em] shadow-lg shadow-[#297a76]/20 active:scale-95 disabled:opacity-50 transition-all"
                    >
                        {isSubmitting ? 'Processing...' : 'Book Transfer'}
                    </button>
                </div>
            </div>
        )}

        {/* --- MAIN PAGE --- */}
        <div className="flex-1 overflow-y-auto pb-32">
            {/* Header Title */}
            <div className="pt-16 px-6 mb-6 flex items-center gap-4">
                <button onClick={handleBack} className="p-2 -ml-2 rounded-full hover:bg-white/10 active:scale-90 transition-all">
                    <span className="material-symbols-outlined text-xl text-zinc-900 dark:text-white">arrow_back</span>
                </button>
                <div>
                    <h1 className="text-4xl font-black text-zinc-900 dark:text-white tracking-tight">Find Your Ride</h1>
                </div>
            </div>

            {/* --- SEARCH FORM CARD --- */}
            <div className="px-6 mb-10">
                <div className="bg-white dark:bg-zinc-900/50 rounded-[2.5rem] p-5 border border-zinc-200 dark:border-white/5 shadow-xl space-y-3">
                    {/* Pickup Pick */}
                    <div className="relative flex items-center gap-2 z-50">
                        {isAirportMenuOpen && <div className="fixed inset-0 z-40" onClick={() => setIsAirportMenuOpen(false)}></div>}
                        <div className="relative flex-1">
                            <button 
                                onClick={() => setIsAirportMenuOpen(!isAirportMenuOpen)}
                                className={`relative w-full h-12 bg-transparent border transition-all rounded-xl pl-10 pr-4 text-left flex items-center justify-between ${isAirportMenuOpen ? 'border-[#297a76] ring-1 ring-[#297a76]/20' : 'border-zinc-200 dark:border-white/10'}`}
                            >
                                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#297a76] text-lg">flight_land</span>
                                <span className="text-xs font-bold text-zinc-900 dark:text-white truncate pr-2">
                                    {AIRPORTS[pickup].name}
                                </span>
                                <span className={`material-symbols-outlined text-zinc-400 text-sm transition-transform duration-300 ${isAirportMenuOpen ? 'rotate-180' : ''}`}>expand_more</span>
                            </button>
                            {isAirportMenuOpen && (
                                <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 rounded-xl shadow-2xl overflow-hidden z-50 animate-view-open">
                                    {Object.entries(AIRPORTS).map(([code, meta]) => (
                                        <button 
                                            key={code}
                                            onClick={() => { setPickup(code as AirportCode); setIsAirportMenuOpen(false); }}
                                            className={`w-full text-left px-4 py-3 flex items-center justify-between transition-colors border-b border-zinc-100 dark:border-white/5 last:border-0 ${pickup === code ? 'bg-[#297a76]/10 text-[#297a76]' : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-white/5'}`}
                                        >
                                            <div className="flex flex-col">
                                                <span className="text-xs font-bold">{meta.name}</span>
                                                <span className="text-[9px] font-medium opacity-70">{meta.city}</span>
                                            </div>
                                            {pickup === code && <span className="material-symbols-outlined text-xs font-bold">check</span>}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                        <button 
                            onClick={() => { setMapMode('pickup'); setIsMapModalOpen(true); }}
                            className="h-12 w-12 bg-zinc-100 dark:bg-white/5 rounded-xl border border-zinc-200 dark:border-white/10 flex items-center justify-center text-zinc-400 hover:text-[#297a76] transition-all active:scale-95"
                        >
                            <span className="material-symbols-outlined text-lg">map</span>
                        </button>
                    </div>

                    {/* Destination */}
                    <div className="relative flex items-center gap-2 z-0">
                        <div className="relative flex-1 group">
                            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 text-lg">pin_drop</span>
                            <input 
                                value={dropoff.address}
                                onChange={(e) => setDropoff({ ...dropoff, address: e.target.value, selectedViaMap: false, isHotel: false })}
                                className="w-full h-12 bg-transparent border border-zinc-200 dark:border-white/10 rounded-xl pl-10 pr-4 text-zinc-900 dark:text-white text-xs font-bold outline-none focus:border-[#297a76] transition-all"
                                placeholder="Drop-off address..."
                            />
                        </div>
                        <button 
                            onClick={() => { setMapMode('dropoff'); setIsMapModalOpen(true); }}
                            className="h-12 w-12 bg-zinc-100 dark:bg-white/5 rounded-xl border border-zinc-200 dark:border-white/10 flex items-center justify-center text-zinc-400 hover:text-[#297a76] transition-all active:scale-95"
                        >
                            <span className="material-symbols-outlined text-lg">map</span>
                        </button>
                    </div>

                    {/* Date/Time & Pax Row */}
                    <div className="grid grid-cols-2 gap-3 z-0">
                        <div className="relative">
                            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 text-base">event</span>
                            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full h-12 bg-transparent border border-zinc-200 dark:border-white/10 rounded-xl pl-10 pr-3 text-[10px] font-black text-zinc-900 dark:text-white outline-none focus:border-[#297a76]" />
                        </div>
                        <div className="relative">
                            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 text-base">group</span>
                            <input type="number" value={pax} onChange={(e) => setPax(parseInt(e.target.value))} className="w-full h-12 bg-transparent border border-zinc-200 dark:border-white/10 rounded-xl pl-10 pr-3 text-[10px] font-black text-zinc-900 dark:text-white outline-none focus:border-[#297a76]" />
                        </div>
                    </div>

                    <button 
                        onClick={fetchResults}
                        className="w-full h-12 bg-[#297a76] hover:bg-[#1f5c59] text-white rounded-xl font-black uppercase tracking-[0.2em] shadow-lg shadow-[#297a76]/20 active:scale-95 transition-all mt-1 z-0 text-[10px]"
                    >
                        Update Search
                    </button>
                </div>
            </div>

            {/* --- RESULTS SECTION --- */}
            <section className="px-6 pb-20">
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-xl font-black text-zinc-900 dark:text-white">Available Rides</h2>
                    <button className="flex items-center gap-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-white transition-colors">
                        <span className="material-symbols-outlined text-base">tune</span>
                        <span className="text-[10px] font-black uppercase tracking-widest">Filters</span>
                    </button>
                </div>

                <div className="flex p-1 bg-zinc-100 dark:bg-zinc-900 rounded-full mb-8 border border-zinc-200 dark:border-white/5">
                    <button 
                        onClick={() => setProviderType('All')} 
                        className={`flex-1 py-2.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${providerType === 'All' ? 'bg-[#297a76] text-white shadow-md' : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'}`}
                    >
                        All
                    </button>
                    <button 
                        onClick={() => setProviderType('Company')} 
                        className={`flex-1 py-2.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${providerType === 'Company' ? 'bg-[#297a76] text-white shadow-md' : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'}`}
                    >
                        Companies
                    </button>
                    <button 
                        onClick={() => setProviderType('Private')} 
                        className={`flex-1 py-2.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${providerType === 'Private' ? 'bg-[#297a76] text-white shadow-md' : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'}`}
                    >
                        Private
                    </button>
                </div>

                {loading ? (
                    <div className="flex flex-col items-center justify-center py-20 opacity-30">
                        <div className="size-10 border-2 border-primary border-t-transparent rounded-full animate-spin mb-4" />
                        <p className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Finding the best rides...</p>
                    </div>
                ) : filteredVehicles.length === 0 ? (
                    <div className="py-20 text-center opacity-30">
                        <span className="material-symbols-outlined text-5xl mb-4 text-zinc-400">no_crash</span>
                        <p className="font-bold uppercase tracking-widest text-zinc-500">No matching rides found</p>
                    </div>
                ) : (
                    filteredVehicles.map(veh => (
                        <VehicleCard 
                            key={veh.id} 
                            veh={veh} 
                            price={calculateTotal(veh)}
                            onView={() => setViewingVehicle(veh)}
                            onBook={(e) => { e.stopPropagation(); handleBookTransfer(veh); }}
                        />
                    ))
                )}

                <div className="py-12 text-center opacity-30">
                    <p className="text-[9px] font-black uppercase tracking-[0.3em] text-zinc-500">Showing all premium airport transfers</p>
                </div>
            </section>

            {/* Lightbox */}
            <AnimatePresence>
                {lightboxIndex !== null && (
                    <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[6000] bg-black flex flex-col items-center justify-center overflow-hidden touch-none transform-gpu" 
                        style={{ perspective: '1200px' }}
                    >
                        <div className="absolute top-0 left-0 right-0 z-[6010] flex items-center justify-between px-6 pt-12 pb-6">
                            <div className="w-12"></div>
                            <div className="px-5 py-2 bg-white/10 backdrop-blur-3xl rounded-2xl border border-white/10 shadow-2xl">
                                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/90">{lightboxIndex + 1} / {(viewingVehicle?.photos?.length || 1)}</p>
                            </div>
                            <button 
                                className="px-4 py-2 bg-white/10 backdrop-blur-3xl rounded-2xl border border-white/10 shadow-2xl flex items-center justify-center text-white active:scale-75 transition-all" 
                                onClick={() => closeLightbox()}
                            >
                                <span className="material-symbols-outlined text-xl">close</span>
                            </button>
                        </div>

                        <div 
                            ref={lightboxScrollRef} 
                            onScroll={handleLightboxParallax} 
                            className="w-full h-full flex overflow-x-auto snap-x snap-mandatory no-scrollbar will-change-transform" 
                            style={{ WebkitOverflowScrolling: 'touch' }}
                        >
                            {(viewingVehicle?.photos?.length ? viewingVehicle.photos : ['https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?q=80&w=2070&auto=format&fit=crop']).map((img, idx) => (
                                <motion.div 
                                    key={idx} 
                                    className="h-full w-full flex-none snap-center snap-always flex items-center justify-center relative m-0 overflow-hidden bg-black" 
                                    style={{ scrollSnapStop: 'always' }} 
                                    onClick={() => closeLightbox()}
                                >
                                    <div className="parallax-wrapper relative flex items-center justify-center w-full h-full transform-gpu">
                                        <img
                                            src={img}
                                            className="parallax-img max-w-[95%] max-h-[85vh] w-auto h-auto object-contain rounded-[2rem] shadow-2xl shadow-black/80 transition-transform duration-75 ease-out"
                                            alt={`Photo ${idx}`}
                                            onClick={(e) => e.stopPropagation()}
                                        />
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    </div>
  );
};

export default TransferSearchPage;
