import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence, useScroll, useMotionValueEvent } from 'framer-motion';
import { Clock, Users, MapPin, X, ArrowRight } from 'lucide-react';
import { Tour, BusinessSpot, Booking } from '../types';
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet';
import * as L from 'leaflet';
import { useLanguage } from '../contexts/LanguageContext';
import { DynamicPriceDisplay } from '../components/DynamicPriceDisplay';

interface GalleryImage {
  id: string;
  url: string;
  host: string;
  region: string;
  title: string;
  description: string;
  type: 'tour' | 'partner';
  category: 'EXPERIENCE' | 'STAY' | 'DINE';
  rating: number;
  price: number;
  duration?: string;
  groupSize?: number;
  location: string;
  lat?: number;
  lng?: number;
  foodPairing?: { name: string; items: string[] }[];
  listingCategory?: string;
  types?: string[];
}

interface CulinaryGalleryProps {
  onBack: () => void;
  tours: Tour[];
  partners: BusinessSpot[];
  onTourClick: (id: string) => void;
  onPartnerClick: (id: string) => void;
  onBookTour: (id: string) => void;
  onCancelBooking: (id: string) => void;
  bookings: Booking[];
  toggleNav: (visible: boolean) => void;
  onToggleFavorite: (id: string, type: 'tour' | 'spot') => void;
  favorites: any[];
}

const mapPinIcon = new L.DivIcon({
  className: 'bg-transparent',
  html: `<div class="relative flex flex-col items-center group">
          <div class="size-10 rounded-full bg-white border-4 border-primary shadow-xl flex items-center justify-center transition-transform duration-300 group-hover:scale-110">
              <span class="material-symbols-outlined text-primary text-[22px] font-black" style="font-variation-settings: 'FILL' 1;">location_on</span>
          </div>
          <div class="absolute -bottom-1 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[6px] border-t-primary"></div>
         </div>`,
  iconSize: [40, 46],
  iconAnchor: [20, 46],
});

const MapController = ({ position }: { position: { lat: number, lng: number } }) => {
  const map = useMap();
  useEffect(() => {
    if (!map || !position) return;
    map.setView([position.lat, position.lng], 15);
  }, [position, map]);
  return <Marker position={[position.lat, position.lng]} icon={mapPinIcon} />;
};

const CulinaryGallery: React.FC<CulinaryGalleryProps> = ({ onBack, tours, partners, onTourClick, onPartnerClick, onBookTour, onCancelBooking, bookings, toggleNav, onToggleFavorite, favorites }) => {
  const { t } = useLanguage();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isMapOpen, setIsMapOpen] = useState(false);

  const { scrollY } = useScroll();
  const [isHidden, setIsHidden] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useMotionValueEvent(scrollY, "change", (latest) => {
    const previous = scrollY.getPrevious() || 0;
    
    setIsScrolled(latest > 10);

    if (latest > previous && latest > 150) {
      setIsHidden(true);
    } else {
      setIsHidden(false);
    }
  });

  useEffect(() => {
    toggleNav(!selectedId);
  }, [selectedId, toggleNav]);

  // Filter for culinary experiences
  const culinaryTours = tours.filter(t => 
    t.category === 'Food & Wine' || 
    t.types?.includes('Cooking Class') || 
    t.types?.includes('Food Tasting')
  );

  const culinaryPartners = partners.filter(p => 
    p.category === 'Restaurant' || 
    p.category === 'Cafe'
  );

  const galleryImages: GalleryImage[] = [
    ...culinaryTours.map(t => ({
      id: t.id,
      url: t.image,
      host: t.guideName || 'Expert',
      region: t.location || 'Georgia',
      title: t.title,
      description: t.description || '',
      type: 'tour' as const,
      category: 'EXPERIENCE' as const,
      rating: t.rating || 4.5,
      price: t.price || 120,
      duration: t.duration || '3h',
      groupSize: t.maxParticipants || 10,
      location: t.location || 'Georgia',
      lat: t.lat,
      lng: t.lng,
      foodPairing: t.foodPairing,
      listingCategory: t.listingCategory,
      types: t.types
    })),
    ...culinaryPartners.map(p => ({
      id: p.id,
      url: p.image,
      host: p.name,
      region: p.location || 'Georgia',
      title: p.name,
      description: p.description || '',
      type: 'partner' as const,
      category: 'DINE' as const,
      rating: p.rating || 4.8,
      price: p.pricePerNight || 150,
      location: p.location || 'Georgia',
      lat: p.lat,
      lng: p.lng
    }))
  ];

  const selectedImg = galleryImages.find(img => img.id === selectedId);
  const booking = selectedImg ? bookings.find(b => b.tourId === selectedImg.id && ['CONFIRMED', 'PAID', 'PENDING', 'IN_PROGRESS'].includes(b.status)) : null;

  const getCategoryBadge = (item: GalleryImage) => {
    const displayCategory = item.listingCategory || (item.types && item.types.length > 0 ? item.types[0] : null);
    if (displayCategory) return displayCategory.toUpperCase();
    if (item.category === 'DINE') return 'DINE';
    if (item.category === 'EXPERIENCE') return 'EXPERIENCE';
    return item.category;
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-white no-scrollbar pb-32">
      {/* Grid Header */}
      <motion.header 
        className={`fixed top-0 left-0 right-0 z-50 bg-zinc-950 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${
          isScrolled 
            ? 'border-b border-white/5 pt-[calc(1rem+env(safe-area-inset-top))] pb-3' 
            : 'border-b border-transparent pt-[calc(1rem+env(safe-area-inset-top))] pb-4'
        }`}
      >
        <div className="px-6 flex items-center relative">
          <div className={`flex items-center gap-2 transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${
              isScrolled ? 'translate-y-0' : 'translate-y-12'
          }`}>
            <button onClick={onBack} className="p-2 -ml-2 rounded-full hover:bg-white/10 active:scale-90 transition-all text-white">
              <span className="material-symbols-outlined text-xl">arrow_back</span>
            </button>
            <h1 className={`font-black tracking-tight drop-shadow-md transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                isScrolled ? 'text-xl' : 'text-3xl'
            }`}>
                Culinary Gallery
            </h1>
          </div>
        </div>
      </motion.header>

      {/* Masonry Grid */}
      <div className="p-4 pt-[calc(8rem+env(safe-area-inset-top))] columns-2 gap-4 space-y-4">
        {galleryImages.map((img) => (
            <motion.div
            key={img.id}
            layoutId={`${img.type}-container-${img.id}-0`}
            onClick={() => {
              if (img.type === 'tour') {
                onTourClick(img.id);
              } else {
                onPartnerClick(img.id);
              }
            }}
            className="group cursor-pointer break-inside-avoid"
          >
            <div className="aspect-square rounded-[2rem] overflow-hidden bg-zinc-800 mb-3 relative border border-white/5">
              <motion.img 
                layoutId={`${img.type}-image-${img.id}-0`}
                src={img.url} 
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" 
              />
              
              {/* Category Badge */}
              <motion.div 
                layoutId={`tag-${img.id}`}
                className="absolute top-3 left-3 px-2 py-1 bg-white/90 dark:bg-black/60 backdrop-blur-md rounded-lg border border-black/5 dark:border-white/10 z-10"
              >
                <p className="text-[8px] font-black text-zinc-900 dark:text-white uppercase tracking-widest">
                  {getCategoryBadge(img)}
                </p>
              </motion.div>

              <div 
                  className="absolute top-3 right-3 z-10 size-8 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center cursor-pointer"
                  onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(img.id, img.type === 'tour' ? 'tour' : 'spot');
                  }}
              >
                  <span className={`material-symbols-outlined text-sm ${favorites.some(f => f.item_id === img.id) ? 'text-primary' : 'text-white'}`}>
                      {favorites.some(f => f.item_id === img.id) ? 'favorite' : 'favorite_border'}
                  </span>
              </div>
            </div>
            
            <div className="px-1">
              <motion.h3 layoutId={`winery-${img.id}`} className="text-sm font-black text-white leading-tight mb-0.5 line-clamp-1">{img.title}</motion.h3>
              <motion.p layoutId={`region-${img.id}`} className="text-[10px] text-zinc-500 mb-1">Hosted by {img.host}</motion.p>
              <div className="flex items-center gap-1 mb-1">
                  <span className="material-symbols-outlined text-xs text-white fill-1">star</span>
                  <span className="text-[10px] font-bold text-white">{img.rating.toFixed(1)}</span>
              </div>
              <DynamicPriceDisplay priceGEL={img.price} layout="small" prefix="From " />
            </div>
          </motion.div>
        ))}
      </div>

      <AnimatePresence>
        {selectedId && selectedImg && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-zinc-950 overflow-y-auto no-scrollbar flex flex-col"
          >
            {/* Floating Close Button */}
            <button 
              onClick={() => setSelectedId(null)}
              className="fixed top-6 left-6 z-[110] p-3 bg-black/40 backdrop-blur-xl border border-white/10 rounded-full active:scale-90 transition-all"
            >
              <X size={24} className="text-white" />
            </button>

            <div className="flex-1 pb-32">
              {/* Image Header */}
              <motion.div 
                layoutId={`${selectedImg.type}-container-${selectedId}-0`}
                className="relative w-full overflow-hidden"
              >
                <motion.img 
                  layoutId={`${selectedImg.type}-image-${selectedId}-0`}
                  src={selectedImg.url} 
                  className="w-full h-[40vh] object-cover"
                />
              </motion.div>

              {/* Info Section */}
              <div className="px-6 mt-6 space-y-6">
                {/* 1. Title & Header */}
                <h1 className="text-3xl font-black leading-tight text-white">{selectedImg.title}</h1>
                <div className="flex flex-wrap items-center gap-y-2 gap-x-4 text-sm text-zinc-400">
                    <span className="font-bold text-white">{getCategoryBadge(selectedImg)}</span>
                    <span>&middot;</span>
                    <span>{selectedImg.duration}</span>
                    <span>&middot;</span>
                    <span className="flex items-center gap-1"><span className="material-symbols-outlined text-sm">event</span> Flexible Schedule</span>
                </div>
                <p className="text-zinc-400">Max {selectedImg.groupSize} people</p>
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                    <span className="text-white">New</span>
                    <span className="text-zinc-600">&middot;</span>
                    <span className="underline decoration-zinc-600 underline-offset-4">0 Reviews</span>
                </div>

                <div className="h-px bg-zinc-800 w-full"></div>

                {/* 2. Host Section */}
                <div className="flex items-center justify-between py-4">
                    <div className="flex items-center gap-3">
                        <div className="size-10 rounded-full bg-zinc-700"></div>
                        <div>
                            <p className="text-base font-bold text-white">Hosted by {selectedImg.host}</p>
                            <p className="text-sm text-zinc-500">Local Expert</p>
                        </div>
                    </div>
                    <span className="material-symbols-outlined text-zinc-500">chevron_right</span>
                </div>

                <div className="h-px bg-zinc-800 w-full"></div>

                {/* 3. Narrative Section */}
                <section>
                    <h3 className="font-bold text-lg text-white mb-3">The Culinary Narrative</h3>
                    <p className="text-zinc-300 leading-relaxed text-sm">
                        {selectedImg.description || 'Experience the authentic flavors and rich culinary traditions of Georgia.'}
                    </p>
                </section>

                <div className="h-px bg-zinc-800 w-full"></div>

                {/* 4. Experience Highlights */}
                <section>
                    <h3 className="font-bold text-lg text-white mb-4">Experience Highlights</h3>
                    <div className="flex flex-wrap gap-2">
                        <span className="px-4 py-2 bg-zinc-800 rounded-full text-sm text-white">Authentic</span>
                        <span className="px-4 py-2 bg-zinc-800 rounded-full text-sm text-white">Farm to Table</span>
                    </div>
                </section>

                <div className="h-px bg-zinc-800 w-full"></div>

                {/* 5. Dining Setting */}
                <section>
                    <h3 className="font-bold text-lg text-white mb-4">The Dining Setting</h3>
                    <div className="px-4 py-2 bg-zinc-800 rounded-full text-sm text-white inline-flex items-center gap-2">
                        <span className="material-symbols-outlined text-sm">restaurant</span> {selectedImg.region}
                    </div>
                </section>

                <div className="h-px bg-zinc-800 w-full"></div>

                {/* 6. Food Pairing / Menu */}
                {selectedImg.foodPairing && selectedImg.foodPairing.length > 0 && (
                  <>
                    <section>
                        <h3 className="font-bold text-lg text-white mb-4">Menu Highlights</h3>
                        <div className="space-y-3">
                          {selectedImg.foodPairing.map((pairing, idx) => (
                            <div key={idx} className="p-4 bg-zinc-900 rounded-2xl border border-zinc-800">
                              <h4 className="font-bold text-white mb-2">{pairing.name}</h4>
                              <div className="flex flex-wrap gap-2">
                                {pairing.items.map((item, i) => (
                                  <span key={i} className="px-3 py-1 bg-zinc-800 rounded-full text-xs text-zinc-300">{item}</span>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                    </section>
                    <div className="h-px bg-zinc-800 w-full"></div>
                  </>
                )}

                {/* 7. Availability */}
                <section>
                    <h3 className="font-bold text-lg text-white mb-4">Availability</h3>
                    <div className="p-4 bg-zinc-900 rounded-2xl border border-zinc-800">
                        <p className="font-bold text-white flex items-center gap-2"><Users size={16}/> Exclusively for small groups</p>
                        <p className="text-sm text-zinc-500 mt-1">INTIMATE & PERSONALIZED EXPERIENCE</p>
                    </div>
                </section>

                <div className="h-px bg-zinc-800 w-full"></div>

                {/* 8. Location */}
                <section>
                    <h3 className="font-bold text-lg text-white mb-4">Location</h3>
                    {selectedImg.lat && selectedImg.lng ? (
                        <div className="h-[450px] rounded-2xl overflow-hidden border border-zinc-700 cursor-pointer" onClick={() => setIsMapOpen(true)}>
                            <MapContainer 
                                center={[selectedImg.lat, selectedImg.lng]} 
                                zoom={15} 
                                style={{ height: '100%', width: '100%' }}
                                scrollWheelZoom={false}
                                zoomControl={false}
                                attributionControl={false}
                            >
                                <TileLayer url="https://mt0.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}" />
                                <MapController position={{ lat: selectedImg.lat, lng: selectedImg.lng }} />
                            </MapContainer>
                        </div>
                    ) : (
                        <div className="h-40 bg-zinc-800 rounded-2xl overflow-hidden flex items-center justify-center text-zinc-500">
                            Map not available
                        </div>
                    )}
                    <p className="text-xs text-zinc-400 mt-2">Exact location provided after booking.</p>
                </section>

                {/* Full Screen Interactive Map Modal */}
                <AnimatePresence>
                    {isMapOpen && selectedImg.lat && selectedImg.lng && (
                        <motion.div 
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="fixed inset-0 z-[200] bg-zinc-950 flex flex-col"
                        >
                            <div className="absolute top-0 left-0 right-0 z-[210] p-6 flex justify-between items-start pointer-events-none">
                                <button 
                                    onClick={() => setIsMapOpen(false)}
                                    className="size-12 rounded-full bg-zinc-900/80 backdrop-blur-xl flex items-center justify-center text-white shadow-2xl border border-white/10 active:scale-90 transition-all pointer-events-auto"
                                >
                                    <span className="material-symbols-outlined text-xl">close</span>
                                </button>
                            </div>
                            
                            <MapContainer 
                                center={[selectedImg.lat, selectedImg.lng]} 
                                zoom={15} 
                                style={{ height: '100%', width: '100%' }}
                                scrollWheelZoom={true}
                                zoomControl={false}
                                touchZoom={true}
                                doubleClickZoom={true}
                                attributionControl={false} 
                            >
                                <TileLayer url="https://mt0.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}" />
                                <MapController position={{ lat: selectedImg.lat, lng: selectedImg.lng }} />
                            </MapContainer>

                            <div className="absolute bottom-10 left-0 right-0 px-6 flex justify-center pointer-events-none z-[210]">
                                <a 
                                    href={`https://www.google.com/maps/search/?api=1&query=${selectedImg.lat},${selectedImg.lng}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="pointer-events-auto bg-zinc-900/90 backdrop-blur-xl px-6 py-4 rounded-[1.5rem] border border-white/10 shadow-2xl flex items-center gap-3 active:scale-95 transition-all group"
                                >
                                    <div className="size-8 bg-blue-500 rounded-full flex items-center justify-center text-white shadow-lg">
                                        <span className="material-symbols-outlined text-sm">near_me</span>
                                    </div>
                                    <div className="text-left">
                                        <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Navigate</p>
                                        <p className="text-sm font-bold text-white group-hover:text-primary transition-colors">Google Maps</p>
                                    </div>
                                    <span className="material-symbols-outlined text-zinc-400">open_in_new</span>
                                </a>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                <div className="h-px bg-zinc-800 w-full"></div>

                {/* 10. Reviews */}
                <section>
                    <h3 className="font-bold text-lg text-white mb-4">New • 0 Reviews</h3>
                    <p className="text-zinc-400 text-sm mb-4">{t('tour_no_reviews')}</p>
                    <button className="w-full py-3 border border-white rounded-xl text-white font-bold">Write a review</button>
                </section>
              </div>
            </div>

            {/* Bottom Floating Action Bar */}
            <div className="fixed bottom-0 left-0 right-0 z-[105] bg-zinc-950 border-t border-zinc-800 p-4 sm:px-6 sm:py-5 flex items-center justify-between">
                <div className="flex flex-col">
                  <DynamicPriceDisplay priceGEL={selectedImg.price} layout="inline" suffix=" / person" />
                  <p className="text-[10px] font-bold text-zinc-500 flex items-center gap-1 mt-0.5">
                    <span className="material-symbols-outlined text-[10px]">event_available</span>
                    Flexible Schedule
                  </p>
                </div>
                <div className="flex items-center gap-3">
                    <button className="size-12 rounded-xl bg-zinc-800 border border-zinc-700 flex items-center justify-center text-white active:scale-95 transition-all">
                      <span className="material-symbols-outlined text-xl">chat</span>
                    </button>
                    <button 
                      onClick={() => {
                        if (booking) {
                          onCancelBooking(booking.id);
                        } else if (selectedImg.type === 'tour') {
                          onBookTour(selectedImg.id);
                        } else {
                          onPartnerClick(selectedImg.id);
                        }
                      }}
                      className={`${booking ? 'bg-zinc-700 hover:bg-zinc-600' : 'bg-primary hover:opacity-90'} text-white h-12 px-6 rounded-xl text-sm font-bold transition-all active:scale-95`}
                    >
                      {booking ? 'Cancel Booking' : 'Book Tour'}
                    </button>
                </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CulinaryGallery;
