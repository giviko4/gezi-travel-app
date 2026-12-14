import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { supabase } from './supabase';
import { initPushNotifications, unregisterPushToken, updatePushTokenLanguage } from './services/pushNotifications';
import { formatNotificationCopy } from './services/notificationLocalization';
import stealth, { isDev } from './lib/stealthEngine';
import { UserRole, Tour, BusinessSpot, Booking, Notification, ExtendedProfile, Favorite, Wishlist, Conversation, BookingStatus } from './types';
import { WifiHigh, WifiSlash } from '@phosphor-icons/react';
import Navigation from './components/Navigation';
import Onboarding from './views/Onboarding';
import ExplorerHome, { resetExplorerHomeState } from './views/ExplorerHome';
import ExplorerPartners from './views/ExplorerPartners';
import ExplorerBookings from './views/ExplorerBookings';
import FavoritesView from './views/FavoritesView';
import MessagesListView from './views/MessagesListView';
import ProfileView from './views/ProfileView';
import PartnerDashboard from './views/PartnerDashboard';
import PartnerListings from './views/PartnerListings';
import CreateBusinessListingWizard from './views/CreateBusinessListingWizard';
import GuideDashboard from './views/GuideDashboard';
import GuideListings from './views/GuideListings';
import GuideBookingsView from './views/GuideBookingsView';
import CreateTourWizard from './views/CreateTourWizard';
import AddItineraryStepView from './views/AddItineraryStepView';
import CreateGastroExperienceWizard from './views/CreateGastroExperienceWizard';
import CreateWineExperience from './views/CreateWineExperience';
import GuideForm from './views/GuideForm';

import SommelierDashboard from './views/SommelierDashboard';
import TourDetail from './views/TourDetail';
import BookingWizard from './views/BookingWizard';
import SommelierExperienceDetail from './views/SommelierExperienceDetail';
import PartnerDetail from './views/PartnerDetail';
import HostProfileView from './views/HostProfileView';
import ChatView from './views/ChatView';
import NotificationsView, { resetNotificationsState } from './views/NotificationsView';
import ReservationDetailsModal from './components/ReservationDetailsModal';
import ReviewModal from './components/ReviewModal';
import ActiveExperienceView from './views/ActiveExperienceView';
import ManageSlotsView from './views/ManageSlotsView';
import AttendanceView from './views/AttendanceView';
import PlanTripView from './views/PlanTripView';
import CreateDriverListing from './views/CreateDriverListing';
import DriverDashboard from './views/DriverDashboard';
import TransportDetail from './views/TransportDetail';
import BookingTicketView from './views/BookingTicketView';
import BookingVoucherView from './views/BookingVoucherView';
import DriverOnboarding from './views/DriverOnboarding';
import TransportCompanyDashboard from './views/TransportCompanyDashboard';
import CompanyDriverDashboard from './views/CompanyDriverDashboard';
import TransferWizard from './views/TransferWizard';
import AdminDashboard from './views/AdminDashboard';
import GastroGuideDashboard from './views/GastroGuideDashboard';
import GastroGuide from './views/GastroGuide';
import ToursListView from './views/ToursListView';
import PartnersListView from './views/PartnersListView';
import PersonalInfoView from './views/PersonalInfoView';
import PaymentsView from './views/PaymentsView';
import SecurityView from './views/SecurityView';
import PaymentModal from './components/PaymentModal';
import { AIChatBot } from './components/AIChatBot';
import { AddToWishlistModal } from './components/AddToWishlistModal';
import { Toaster, toast } from 'sonner';
import { Check, AlertCircle, Info, X } from 'lucide-react';
import PleasantLoader from './components/PleasantLoader';
import { useCircularReveal } from './hooks/useCircularReveal';
import { MOCK_PAYMENT_METHODS, MOCK_TRANSACTIONS } from './constants';
import PartnerScheduleView from './views/PartnerScheduleView';
import GuideSchedule from './views/GuideSchedule';
import SommelierReserveView from './views/SommelierReserveView';
import CulinaryGallery from './views/CulinaryGallery';
import ItineraryPlanner from './views/ItineraryPlanner';
import ExpertDiscovery from './views/ExpertDiscovery';
import HowItWorks from './views/HowItWorks';
import SampleItinerary from './views/SampleItinerary';
import PlanningQuiz from './views/PlanningQuiz';
import ConsultationPlanSelector from './views/ConsultationPlanSelector';

import { CurrencyProvider } from './contexts/CurrencyContext';
import { useLanguage } from './contexts/LanguageContext';

const CURRENT_CACHE_VERSION = "1.0.8";
const SURGICAL_THROTTLE_MS = 2 * 60 * 1000; // 2 minutes

const normalizeRole = (roleStr: string | null | undefined): UserRole | undefined => {
    if (!roleStr) return undefined;
    const lower = roleStr.toLowerCase().trim();
    if (lower === 'explorer') return UserRole.EXPLORER;
    if (lower === 'local expert' || lower === 'local_expert' || lower === 'localexpert') return UserRole.LOCAL_EXPERT;
    if (lower === 'business partner' || lower === 'business_partner' || lower === 'businesspartner' || lower === 'partner') return UserRole.BUSINESS_PARTNER;
    if (lower === 'driver') return UserRole.DRIVER;
    if (lower === 'admin') return UserRole.ADMIN;
    if (lower === 'sommelier') return UserRole.SOMMELIER;
    if (lower === 'gastro guide' || lower === 'gastro_guide' || lower === 'gastroguide') return UserRole.GASTRO_GUIDE;
    return undefined;
};

const parseDurationMinutes = (durationStr?: string): number => {
    if (!durationStr) return 0;
    const match = durationStr.match(/(\d+(?:\.\d+)?)\s*(hour|hr|minute|min|day)/i);
    if (!match) return 0;
    const value = parseFloat(match[1]);
    const unit = match[2].toLowerCase();
    
    if (unit.startsWith('h')) return value * 60;
    if (unit.startsWith('m')) return value;
    if (unit.startsWith('d')) return value * 24 * 60;
    return 0;
};

export default function App() {
    const { language } = useLanguage();
    const languageRef = useRef(language);
    useEffect(() => {
        languageRef.current = language;
    }, [language]);

    const [session, setSession] = useState<any>(null);
    const [userProfile, setRawUserProfile] = useState<ExtendedProfile | null>(null);

    const setUserProfile = useCallback((profile: ExtendedProfile | null) => {
        if (profile && profile.role) {
            const normalized = { ...profile };
            normalized.role = normalizeRole(profile.role) || profile.role;
            setRawUserProfile(normalized);
        } else {
            setRawUserProfile(profile);
        }
    }, []);

    console.log('[Root Render] Session:', !!session, 'Profile:', !!userProfile, 'Role:', userProfile?.role);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);

    const [viewStack, setViewStack] = useState<{ view: string; data?: any; scrollY?: number }[]>([{ view: 'home' }]);
    const [searchOriginStack, setSearchOriginStack] = useState<{ view: string; data?: any; scrollY?: number }[] | null>(null);
    const currentView = viewStack[viewStack.length - 1].view;
    const viewData = viewStack[viewStack.length - 1].data;

    const [tours, setTours] = useState<Tour[]>([]);
    const [partners, setPartners] = useState<BusinessSpot[]>([]);
    const [bookings, setBookings] = useState<Booking[]>([]);
    const [favorites, setFavorites] = useState<Favorite[]>([]);
    const [wishlists, setWishlists] = useState<Wishlist[]>([]);
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [allReviews, setAllReviews] = useState<any[]>([]);

    const [isNavVisible, setIsNavVisible] = useState(true);
    const [isBotVisible, setIsBotVisible] = useState(true);
    const [isWishlistModalOpen, setIsWishlistModalOpen] = useState(false);
    const [wishlistItem, setWishlistItem] = useState<{ id: string, type: 'tour' | 'spot', image?: string } | null>(null);
    const [isDarkMode, setIsDarkMode] = useState(() => {
        const userId = localStorage.getItem('last_user_id'); // Temporary way to get some context if session isn't ready
        if (userId) {
            const cached = localStorage.getItem(`appData_${userId}`);
            if (cached) {
                try {
                    const data = JSON.parse(cached);
                    if (data.isDarkMode !== undefined) return data.isDarkMode;
                } catch (e) {}
            }
        }
        const globalTheme = localStorage.getItem('theme');
        if (globalTheme) return globalTheme === 'dark';
        return true; 
    });
    const [unreadMessageCount, setUnreadMessageCount] = useState(0);
    const [messagesCache, setMessagesCache] = useState<Conversation[]>([]);
    const [selectedActivityTypes, setSelectedActivityTypes] = useState<string[]>([]);

    const { startReveal } = useCircularReveal();

    const handleThemeToggle = useCallback((event?: React.MouseEvent | React.TouchEvent) => {
        startReveal(() => {
            setIsDarkMode(prev => {
                const newValue = !prev;
                // Save to local storage for persistence
                localStorage.setItem('theme', newValue ? 'dark' : 'light');
                if (session?.user?.id) {
                    const cachedStr = localStorage.getItem(`appData_${session.user.id}`);
                    if (cachedStr) {
                        try {
                            const data = JSON.parse(cachedStr);
                            data.isDarkMode = newValue;
                            localStorage.setItem(`appData_${session.user.id}`, JSON.stringify(data));
                        } catch (e) {}
                    }
                }
                return newValue;
            });
        }, event, isDarkMode);
    }, [isDarkMode, startReveal, session]);

    useEffect(() => {
        let offlineToastId: string | number | null = null;

        const handleOnline = () => {
            if (offlineToastId) {
                toast.dismiss(offlineToastId);
                offlineToastId = null;
            }
            toast.message("Connection restored. Syncing latest updates...", {
                duration: 5000,
                icon: <WifiHigh size={20} weight="bold" className="text-white" />
            });
        };

        const handleOffline = () => {
            offlineToastId = toast.message("Offline Mode. Accessing cached vouchers and maps.", {
                duration: 5000,
                icon: <WifiSlash size={20} weight="bold" className="text-white" />
            });
        };

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);

        // Initial check if we start offline
        if (!navigator.onLine) {
            handleOffline();
        }

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, []);

    /**
     * Cache Versioning:
     * Check if the saved cache version matches CURRENT_CACHE_VERSION.
     * If not, wipe targeted app keys to prevent schema collisions after updates.
     */
    useEffect(() => {
        const savedVersion = localStorage.getItem('app_cache_version');
        if (savedVersion !== CURRENT_CACHE_VERSION) {
            console.log(`[Cache] Version mismatch (Found: ${savedVersion || 'none'}, Target: ${CURRENT_CACHE_VERSION}). Sanitizing storage...`);
            
            const keysToRemove: string[] = [];
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key && (
                    key.startsWith('appData_') || 
                    key.startsWith('fetchError_') || 
                    key.startsWith('shield_') || 
                    key === 'appMode' || 
                    key === 'lastFetchTime'
                )) {
                    keysToRemove.push(key);
                }
            }
            keysToRemove.forEach(k => localStorage.removeItem(k));
            
            localStorage.setItem('app_cache_version', CURRENT_CACHE_VERSION);
            stealth.log(`[Cache] Application cache successfully reset and updated to version ${CURRENT_CACHE_VERSION}`);
        }
    }, []);

    const safeSetItem = useCallback((key: string, value: string) => {
        // Step 3: Size check (roughly 2MB limit for individual key)
        if (value.length > 2000000) {
            console.warn(`Data for ${key} is too large (${(value.length / 1024 / 1024).toFixed(2)}MB). Skipping cache.`);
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
                
                // Try saving again once after clear (one last attempt)
                try {
                    localStorage.setItem(key, value);
                } catch (retryError) {
                    console.error('LocalStorage still failing after full clear.', retryError);
                }
            }
        }
    }, []);

    const updateTourLocally = useCallback((tourId: string, updates: Partial<any>) => {
        setTours(prev => {
            const exists = prev.some(t => String(t.id) === String(tourId));
            if (!exists && updates.title && updates.image) {
                // If it's a "full" update with basic info, add it
                return [...prev, { id: tourId, ...updates } as Tour];
            }
            return prev.map(t => String(t.id) === String(tourId) ? { ...t, ...updates } : t);
        });
    }, []);

    const updatePartnerLocally = useCallback((partnerId: string, updates: Partial<any>) => {
        const name = updates.name || updates.title;
        const title = updates.title || updates.name;
        const normalizedUpdates = { ...updates, name, title };
        setPartners(prev => {
            const exists = prev.some(p => String(p.id) === String(partnerId));
            if (!exists && name && updates.image) {
                // If it's a "full" update with basic info, add it
                return [...prev, { id: partnerId, ...normalizedUpdates } as any as BusinessSpot];
            }
            return prev.map(p => String(p.id) === String(partnerId) ? { ...p, ...normalizedUpdates } : p);
        });
    }, []);

    const tourSyncLocks = useRef<Record<string, AbortController>>({});
    const syncTimestampsRef = useRef<Record<string, number>>({});

    const fetchTourSync = useCallback(async (tourId: string, force = false) => {
        const userId = userProfile?.id;
        const cacheKey = userId ? `appData_${userId}` : null;
        let cachedListing: any = null;
        let appData: any = {};

        if (cacheKey) {
            try {
                const cachedDataStr = localStorage.getItem(cacheKey);
                if (cachedDataStr) {
                    appData = JSON.parse(cachedDataStr);
                    if (Array.isArray(appData.tours)) {
                        cachedListing = appData.tours.find((t: any) => String(t.id) === String(tourId));
                    }
                }
            } catch (e) {
                console.error('[SurgicalFetch] Error reading cached tour:', e);
            }
        }

        const now = Date.now();

        // Step 1: Optimistic Render - Immediately hydrate UI from cache if available
        if (cachedListing) {
            updateTourLocally(tourId, cachedListing);
        }

        // Step 2: Tiered Throttle Check - Only skip network fetch if detail cache is younger than 2 mins
        if (!force && cachedListing?.is_full_detail && cachedListing?.last_fetched_detail_at && (now - cachedListing.last_fetched_detail_at < SURGICAL_THROTTLE_MS)) {
            stealth.log(`[SurgicalFetch] Tour ${tourId} detail cache is fresh (< 2m), skipping background fetch.`);
            return;
        }

        if (tourSyncLocks.current[tourId]) {
            stealth.log(`[SurgicalFetch] Cancelling previous tour sync for ${tourId}`);
            tourSyncLocks.current[tourId].abort();
        }

        const controller = new AbortController();
        tourSyncLocks.current[tourId] = controller;

        try {
            const { data, error } = await supabase
                .from('tours')
                .select('*, availability(*), tasting_flight, gastronomy, food_pairings, atmosphere_tags, atmosphere_description, profiles:guide_id(full_name, avatar_url, role)')
                .eq('id', tourId)
                .abortSignal(controller.signal)
                .single();

            if (controller.signal.aborted) return;

            if (!error && data) {
                syncTimestampsRef.current[`tour_${tourId}`] = Date.now();
                const updatedFields = { 
                    title: data.title,
                    image: data.image,
                    maxParticipants: data.max_participants, 
                    price: data.price,
                    duration: data.duration,
                    cancellationPolicy: data.cancellation_policy,
                    availability_start: data.availability_start,
                    availability_end: data.availability_end,
                    city: data.city,
                    region: data.region,
                    guideId: data.guide_id,
                    guideName: (Array.isArray(data.profiles) ? data.profiles[0]?.full_name : data.profiles?.full_name) || data.guide_name,
                    guideAvatar: (Array.isArray(data.profiles) ? data.profiles[0]?.avatar_url : data.profiles?.avatar_url) || data.guide_avatar,
                    guideRole: (Array.isArray(data.profiles) ? data.profiles[0]?.role : data.profiles?.role),
                    rating: data.rating,
                    reviewCount: data.review_count || (data.tour_reviews ? data.tour_reviews.length : 0),
                    itinerary: data.itinerary,
                    description: data.description,
                    gallery: data.gallery || [],
                    availability: data.availability || [],
                    tasting_flight: data.tasting_flight || [],
                    gastronomy: data.gastronomy || [],
                    foodPairings: data.food_pairings || [],
                    atmosphere_tags: data.atmosphere_tags || [],
                    atmosphere_description: data.atmosphere_description || '',
                    highlights: data.highlights || [],
                    wineSelection: data.wine_selection || [],
                    availability_data: data.availability_data,
                    is_full_detail: true,
                    last_fetched_detail_at: Date.now()
                };

                // Update local application state
                updateTourLocally(tourId, updatedFields);

                // Update localStorage cache with the full detail object
                if (cacheKey) {
                    if (!appData.tours) appData.tours = [];
                    const index = appData.tours.findIndex((t: any) => String(t.id) === String(tourId));
                    if (index >= 0) {
                        appData.tours[index] = { ...appData.tours[index], ...updatedFields };
                    } else {
                        appData.tours.push({
                            id: data.id,
                            title: data.title,
                            image: data.image,
                            ...updatedFields
                        });
                    }
                    safeSetItem(cacheKey, JSON.stringify(appData));
                }

                stealth.log(`[SurgicalFetch] Tour ${tourId} synced and cached: max=${data.max_participants}, price=${data.price}, availability count=${data.availability?.length || 0}`);
            }
        } catch (e) {
            if (e instanceof Error && e.name === 'AbortError') return;
            console.error('[SurgicalFetch] Tour sync failed:', e);
        } finally {
            if (tourSyncLocks.current[tourId] === controller) {
                delete tourSyncLocks.current[tourId];
            }
        }
    }, [updateTourLocally, userProfile, safeSetItem]);

    const partnerSyncLocks = useRef<Record<string, AbortController>>({});

    const fetchPartnerSync = useCallback(async (partnerId: string, force = false) => {
        const userId = userProfile?.id;
        const cacheKey = userId ? `appData_${userId}` : null;
        let cachedListing: any = null;
        let appData: any = {};

        if (cacheKey) {
            try {
                const cachedDataStr = localStorage.getItem(cacheKey);
                if (cachedDataStr) {
                    appData = JSON.parse(cachedDataStr);
                    if (Array.isArray(appData.partners)) {
                        cachedListing = appData.partners.find((p: any) => String(p.id) === String(partnerId));
                    }
                }
            } catch (e) {
                console.error('[SurgicalFetch] Error reading cached partner:', e);
            }
        }

        const now = Date.now();

        // Step 1: Optimistic Render - Immediately hydrate UI from cache if available
        if (cachedListing) {
            updatePartnerLocally(partnerId, cachedListing);
        }

        // Step 2: Tiered Throttle Check - Only skip network fetch if detail cache is younger than 2 mins
        if (!force && cachedListing?.is_full_detail && cachedListing?.last_fetched_detail_at && (now - cachedListing.last_fetched_detail_at < SURGICAL_THROTTLE_MS)) {
            stealth.log(`[SurgicalFetch] Partner ${partnerId} detail cache is fresh (< 2m), skipping background fetch.`);
            return;
        }

        if (partnerSyncLocks.current[partnerId]) {
            stealth.log(`[SurgicalFetch] Cancelling previous partner sync for ${partnerId}`);
            partnerSyncLocks.current[partnerId].abort();
        }

        const controller = new AbortController();
        partnerSyncLocks.current[partnerId] = controller;

        try {
            const { data, error } = await supabase
                .from('business_spots')
                .select('*, tasting_flight, gastronomy, food_pairings, highlights, profiles:owner_id(full_name, avatar_url, role)')
                .eq('id', partnerId)
                .abortSignal(controller.signal)
                .single();

            if (controller.signal.aborted) return;

            if (!error && data) {
                syncTimestampsRef.current[`partner_${partnerId}`] = Date.now();
                const updatedFields = { 
                    name: data.name,
                    title: data.name,
                    image: data.image,
                    maxGuests: data.max_guests, 
                    ownerId: data.owner_id,
                    ownerName: data.profiles?.full_name || data.owner_name,
                    ownerAvatar: data.profiles?.avatar_url || data.owner_avatar,
                    ownerRole: data.profiles?.role,
                    pricePerNight: data.price_per_night,
                    basePrice: data.base_price,
                    cancellationPolicy: data.cancellation_policy,
                    description: data.description,
                    gallery: data.gallery || [],
                    availability: data.availability || [],
                    blocked_dates: data.blocked_dates || [],
                    tasting_flight: data.tasting_flight || [],
                    gastronomy: data.gastronomy || [],
                    foodPairings: data.food_pairings || [],
                    atmosphere_data: data.atmosphere_data || data.metadata?.atmosphere_data || { tags: [], description: '' },
                    property_details: data.property_details || data.metadata?.property_details || { privacy_level: '', property_definition: '' },
                    highlights: data.highlights || [],
                    wineSelection: data.wine_selection || [],
                    is_full_detail: true,
                    last_fetched_detail_at: Date.now()
                };

                // Update local application state
                updatePartnerLocally(partnerId, updatedFields);

                // Update localStorage cache with the full detail object
                if (cacheKey) {
                    if (!appData.partners) appData.partners = [];
                    const index = appData.partners.findIndex((p: any) => String(p.id) === String(partnerId));
                    if (index >= 0) {
                        appData.partners[index] = { ...appData.partners[index], ...updatedFields };
                    } else {
                        appData.partners.push({
                            id: data.id,
                            title: data.name,
                            image: data.image,
                            ...updatedFields
                        });
                    }
                    safeSetItem(cacheKey, JSON.stringify(appData));
                }

                stealth.log(`[SurgicalFetch] Partner ${partnerId} synced and cached: max=${data.max_guests}, price=${data.base_price || data.price_per_night}, availability count=${data.availability?.length || 0}`);
            }
        } catch (e) {
            if (e instanceof Error && e.name === 'AbortError') return;
            console.error('[SurgicalFetch] Partner sync failed:', e);
        } finally {
            if (partnerSyncLocks.current[partnerId] === controller) {
                delete partnerSyncLocks.current[partnerId];
            }
        }
    }, [updatePartnerLocally, userProfile, safeSetItem]);

    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
    const [tourToBook, setTourToBook] = useState<Tour | null>(null);
    const [adminInitialSection, setAdminInitialSection] = useState<any>('overview');


    const [isResDetailClosing, setIsResDetailClosing] = useState(false);
    const [dismissedReviews, setDismissedReviews] = useState<Set<string>>(new Set());
    const [pendingReviewBooking, setPendingReviewBooking] = useState<Booking | null>(null);
    const [appMode, setAppMode] = useState<'hosting' | 'exploring'>(() => (localStorage.getItem('appMode') as 'hosting' | 'exploring') || 'hosting');
    
    const fetchDataControllerRef = useRef<AbortController | null>(null);
    const isFetchingRef = useRef(false);
    const initialFetchDoneRef = useRef(false);
    const deferredInitDoneRef = useRef(false);
    const emergencyBrakeActiveRef = React.useRef(false);
    const recentFetchesRef = React.useRef<number[]>([]);
    const lastFetchTimeRef = React.useRef<number>(
        (() => {
            const saved = localStorage.getItem('lastFetchTime');
            return saved ? parseInt(saved, 10) : 0;
        })()
    );
    const lastSubsetFetchTimesRef = React.useRef<Record<string, number>>({});
    
    const userProfileRef = useRef<any>(userProfile);
    userProfileRef.current = userProfile;
    const loadingRef = useRef<boolean>(loading);
    loadingRef.current = loading;
    
    // 60-minute throttle (3,600,000 ms) for automatic background fetches
    const GLOBAL_THROTTLE_MS = 3600000;
    // Ref to hold realtime channel references for freeze/thaw
    const realtimeChannelsRef = useRef<any[]>([]);

    useEffect(() => {
        safeSetItem('appMode', appMode);
    }, [appMode]);

    useEffect(() => {
        if (userProfile) {
            if (userProfile.role === UserRole.EXPLORER || userProfile.role === UserRole.ADMIN) {
                if (appMode !== 'exploring') {
                    setAppMode('exploring');
                }
            }
        }
    }, [userProfile, appMode]);

    const supabaseKey = (supabase as any).supabaseKey;
    const isSupabaseConfigured = supabaseKey && supabaseKey.startsWith('eyJ');

    useEffect(() => {
        if (isDarkMode) {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
        if (Capacitor.isNativePlatform()) {
            SystemBars.setStyle({
                style: isDarkMode ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
            }).catch(() => {});
        }
    }, [isDarkMode]);

    const updatePresence = async (uid: string) => {
        if (!stealth.shouldUpdatePresence()) {
            stealth.log('Presence update skipped (dev/idle/frozen/hidden).');
            return;
        }

        try {
            await supabase.from('profiles').update({ last_seen_at: new Date().toISOString() }).eq('id', uid);
            stealth.log('Presence updated.');
        } catch (e) { 
            stealth.log('Presence update failed:', e);
        }
    };

    /**
     * Track user activity for idle logic (via stealth engine)
     */
    useEffect(() => {
        return stealth.installActivityTracker();
    }, []);

    /**
     * Stealth Visibility Manager:
     * DEV: No visibility handling at all.
     * PROD: Freeze all connections on hidden, thaw on visible.
     */
    useEffect(() => {
        if (isDev) return; // Total silence in dev

        const cleanup = stealth.installVisibilityManager();

        // On thaw (tab becomes visible again), re-fetch if user is logged in
        stealth.onThaw(() => {
            if (session?.user?.id) {
                // Thaw Resume always fetches dynamic data to catch what was missed while app was frozen
                fetchData(session.user.id, 0, false, 'ThawResume', ['notifs', 'unread', 'messages', 'bookings']);
            }
        });

        // On freeze (tab hidden), remove all tracked realtime channels
        stealth.onFreeze(() => {
            realtimeChannelsRef.current.forEach(ch => {
                try { supabase.removeChannel(ch); } catch (_) {}
            });
            realtimeChannelsRef.current = [];
            stealth.log('All realtime channels removed on freeze.');
        });

        return cleanup;
    }, [session?.user?.id]);

    // Consolidated Init Effect
    useEffect(() => {
        let authSubscription: any;
        const processedSessionIds = new Set<string>();

        const initAuth = async () => {
            const { data: { session: initialSession } } = await supabase.auth.getSession();
            setSession(initialSession);
            
            if (initialSession && !initialFetchDoneRef.current) {
                initialFetchDoneRef.current = true;
                processedSessionIds.add(initialSession.user.id);
                fetchData(initialSession.user.id, 0, false, 'AppInit');
            } else if (!initialSession) {
                setLoading(false);
            }

            const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
                setSession(session);
                if (session) {
                    if (event === 'SIGNED_IN') {
                        // Instant Cache UI: check and load data instantly
                        const cachedData = localStorage.getItem(`appData_${session.user.id}`);
                        let hasCache = false;
                        if (cachedData) {
                            try {
                                const parsed = JSON.parse(cachedData);
                                if (parsed.userProfile) {
                                    setUserProfile(parsed.userProfile);
                                    hasCache = true;
                                }
                                if (parsed.tours) setTours(parsed.tours);
                                if (parsed.partners) setPartners(parsed.partners);
                                if (parsed.bookings) setBookings(parsed.bookings);
                                if (parsed.favorites) setFavorites(parsed.favorites);
                                if (parsed.wishlists) setWishlists(parsed.wishlists);
                                if (parsed.notifications) setNotifications(parsed.notifications);
                                if (parsed.messages) setMessagesCache(parsed.messages);
                                
                                // BACKGROUND HYDRATION: Release loader immediately if cache exists
                                setLoading(false);
                                stealth.log('[Auth] Restored 100% of cached UI instantly. Releasing loader.');
                            } catch (e) {}
                        }

                        // Optimistic Auth: set a fallback profile instantly to switch view to 'home' immediately
                        if (!hasCache) {
                            setUserProfile({
                                id: session.user.id,
                                full_name: localStorage.getItem('temp_signup_name') || session.user.user_metadata?.full_name || 'User',
                                role: 'Explorer',
                                email: session.user.email || '',
                                avatar_url: ''
                            } as any);
                            setLoading(false);
                            stealth.log('[Auth] Configured optimistic explorer profile for near-instant dashboard.');
                        }

                        if (!processedSessionIds.has(session.user.id) && !initialFetchDoneRef.current) {
                            initialFetchDoneRef.current = true;
                            processedSessionIds.add(session.user.id);
                            // Auth-to-Fetch Link: SIGNED_IN forces background fetch
                            fetchData(session.user.id, 0, true, 'AuthEvent_SignedIn');
                        }
                    } else if (event === 'INITIAL_SESSION') {
                        if (!userProfile) {
                            const cachedData = localStorage.getItem(`appData_${session.user.id}`);
                            if (cachedData) {
                                try {
                                    const parsed = JSON.parse(cachedData);
                                    if (parsed.userProfile) setUserProfile(parsed.userProfile);
                                } catch (e) {}
                            }
                        }
                        if (!processedSessionIds.has(session.user.id) && !initialFetchDoneRef.current) {
                            initialFetchDoneRef.current = true;
                            processedSessionIds.add(session.user.id);
                            fetchData(session.user.id, 0, false, 'AuthEvent_Initial');
                        }
                    }
                } else if (event === 'SIGNED_OUT') {
                    // Full cleanup when user signs out natively or via logout button
                    try {
                        const keysToRemove = [];
                        for (let i = 0; i < localStorage.length; i++) {
                            const key = localStorage.key(i);
                            if (key && (key.startsWith('fetchError_') || key.startsWith('shield_') || key.startsWith('appData_'))) {
                                keysToRemove.push(key);
                            }
                        }
                        keysToRemove.forEach(k => localStorage.removeItem(k));
                    } catch(e) {
                        console.error('Error clearing localStorage on SIGNED_OUT:', e);
                    }
                    processedSessionIds.clear();
                    initialFetchDoneRef.current = false;
                    deferredInitDoneRef.current = false;
                    isFetchingRef.current = false;
                    lastFetchTimeRef.current = 0;
                    lastSubsetFetchTimesRef.current = {};
                    emergencyBrakeActiveRef.current = false;
                    recentFetchesRef.current = [];
                    
                    setUserProfile(null);
                    setSelectedRole(null);
                    setTours([]);
                    setPartners([]);
                    setBookings([]);
                    setFavorites([]);
                    setWishlists([]);
                    setNotifications([]);
                    setMessagesCache([]);
                    setLoading(false);
                } else {
                    processedSessionIds.clear();
                    initialFetchDoneRef.current = false;
                    setUserProfile(null);
                    setLoading(false);
                }
            });
            authSubscription = subscription;
        };

        initAuth();

        // Capacitor Deep Link listener for Native APK Google OAuth callback
        let urlListenerHandle: any = null;
        if (Capacitor.isNativePlatform()) {
            CapApp.addListener('appUrlOpen', async (data: { url: string }) => {
                try {
                    stealth.log('[Capacitor] Deep link received:', data.url);
                    // Close the In-App Browser if it was open
                    try { await Browser.close(); } catch (_) {}

                    // Extract tokens from url hash or query
                    // e.g. com.travelgezi.app://auth-callback#access_token=...&refresh_token=...
                    // or ...?code=...
                    if (data.url.includes('access_token') || data.url.includes('refresh_token') || data.url.includes('code=')) {
                        const hashPart = data.url.split('#')[1];
                        const queryPart = data.url.split('?')[1]?.split('#')[0];
                        const searchParams = new URLSearchParams(hashPart || queryPart || '');
                        
                        const accessToken = searchParams.get('access_token');
                        const refreshToken = searchParams.get('refresh_token');
                        const code = searchParams.get('code');

                        if (accessToken && refreshToken) {
                            const { data: sessionData, error: sessionErr } = await supabase.auth.setSession({
                                access_token: accessToken,
                                refresh_token: refreshToken
                            });
                            if (sessionErr) {
                                console.error('[Capacitor] setSession error:', sessionErr);
                            } else if (sessionData?.session) {
                                setSession(sessionData.session);
                                setLoading(false);
                            }
                        } else if (code) {
                            const { data: sessionData, error: sessionErr } = await supabase.auth.exchangeCodeForSession(code);
                            if (sessionErr) {
                                console.error('[Capacitor] exchangeCodeForSession error:', sessionErr);
                            } else if (sessionData?.session) {
                                setSession(sessionData.session);
                                setLoading(false);
                            }
                        } else {
                            await supabase.auth.getSession();
                        }
                    }
                } catch (e) {
                    console.error('[Capacitor] Error handling deep link:', e);
                }
            }).then(handle => {
                urlListenerHandle = handle;
            });
        }

        return () => {
            if (authSubscription) authSubscription.unsubscribe();
            if (urlListenerHandle && typeof urlListenerHandle.remove === 'function') {
                urlListenerHandle.remove();
            }
        };
    }, []);

    // Presence & Background tasks
    useEffect(() => {
        if (!session?.user?.id) return;

        // Presence heartbeat
        const interval = !isDev ? setInterval(() => updatePresence(session.user.id), 2 * 60 * 1000) : null;

        // Deferred tasks (ensure this only runs once per session)
        let timeout: any;
        if (!loading && !deferredInitDoneRef.current) {
            timeout = setTimeout(() => {
                deferredInitDoneRef.current = true;
                stealth.log('[Initialization] Triggering background deferred tasks...');
                fetchData(session.user.id, 0, false, 'DeferredInit', ['notifs', 'bookings', 'unread', 'messages', 'reviews', 'availability']);
                updatePresence(session.user.id);
            }, 1200);
        }

        return () => {
            if (interval) clearInterval(interval);
            if (timeout) clearTimeout(timeout);
        };
    }, [session?.user?.id, loading]);

    // The Auto-Healer: Complete active tours running out of time.
    useEffect(() => {
        const checkAutoCompletion = () => {
            if (!userProfile || !bookings || bookings.length === 0) return;
            const now = new Date();
            let updates = 0;

            bookings.forEach(b => {
                if (b.status === 'STARTED' || b.status === 'IN_PROGRESS') {
                    if (b.date && b.time) {
                        let durationMins = 0;
                        if (b.tourId) {
                            const t = tours.find(tour => tour.id === b.tourId);
                            if (t && t.duration) durationMins = parseDurationMinutes(t.duration);
                        } else {
                            durationMins = 60; // default 1h
                        }

                        if (durationMins > 0) {
                            try {
                                const startTime = new Date(`${b.date}T${b.time}`);
                                if (!isNaN(startTime.getTime())) {
                                    const endTime = new Date(startTime.getTime() + durationMins * 60000);
                                    if (now > endTime) {
                                        updates++;
                                        stealth.log(`[Auto-Healer] Booking ${b.id} time has passed, auto-completing.`);
                                        handleUpdateBookingStatus(b.id, 'COMPLETED');
                                    }
                                }
                            } catch (e) {
                                console.error('Auto Healer Time Parse Error:', e);
                            }
                        }
                    }
                }
            });

            if (updates > 0) {
                stealth.log(`[Auto-Healer] Automatically updated ${updates} bookings to completed status.`);
            }
        };

        const interval = setInterval(checkAutoCompletion, 60000); // Check every minute
        checkAutoCompletion(); // Run once cleanly on mount
        return () => clearInterval(interval);
    }, [bookings, tours, userProfile]);

    // Dynamic 5m Fallback Sync for Notifications & Bookings (Realtime already handles live inserts/updates)
    useEffect(() => {
        if (!userProfile?.id) return;
        const syncInterval = setInterval(() => {
            if (document.visibilityState === 'hidden') return;
            fetchData(userProfile.id, 0, false, 'DynamicSync', ['notifs', 'bookings']);
        }, 5 * 60 * 1000);
        return () => clearInterval(syncInterval);
    }, [userProfile?.id]);

    // Review Trigger Heuristic
    useEffect(() => {
        if (!userProfile || userProfile.role !== UserRole.EXPLORER || !bookings || !allReviews) return;
        
        // Find first COMPLETED booking not dismissed and not reviewed
        const completedUnreviewed = bookings.find(b => {
            if (b.status !== 'COMPLETED') return false;
            
            // Check if dismissed locally
            const dismissedKey = 'dismissed_review_' + b.id;
            if (dismissedReviews.has(b.id) || localStorage.getItem(dismissedKey) === 'true') {
                return false;
            }

            let hasReview = false;
            if (b.tourId) {
                hasReview = allReviews.some(r => r.user_id === userProfile.id && r.tour_id === b.tourId);
            } else if (b.businessSpotId) {
                hasReview = allReviews.some(r => r.user_id === userProfile.id && r.business_spot_id === b.businessSpotId);
            }
            return !hasReview;
        });

        if (completedUnreviewed && !pendingReviewBooking) {
             setPendingReviewBooking(completedUnreviewed);
        }
    }, [bookings, allReviews, userProfile, dismissedReviews, pendingReviewBooking]);

    useEffect(() => {
        if (userProfile?.id) {
            const notifChannel = supabase
                .channel(`notifications-${userProfile.id}`)
                .on(
                    'postgres_changes',
                    {
                        event: 'INSERT',
                        schema: 'public',
                        table: 'notifications',
                        filter: `user_id=eq.${userProfile.id}`,
                    },
                    async (payload) => {
                        stealth.log('New notification received:', payload.new);
                        const { data } = await supabase
                            .from('notifications')
                            .select('*, booking:bookings(image)')
                            .eq('id', payload.new.id)
                            .maybeSingle();

                        const baseNotif = data || (payload.new as any);
                        if (baseNotif) {
                            const enrichedNotif = {
                                ...baseNotif,
                                bookingImage: data?.booking?.image || baseNotif.bookingImage
                            };
                            setNotifications((prev) => {
                                const next = prev.some((n) => String(n.id) === String(enrichedNotif.id))
                                    ? prev
                                    : [enrichedNotif, ...prev];
                                try {
                                    const cacheKey = `appData_${userProfile.id}`;
                                    const cachedStr = localStorage.getItem(cacheKey);
                                    if (cachedStr) {
                                        const appData = JSON.parse(cachedStr);
                                        appData.notifications = next.slice(0, 50);
                                        safeSetItem(cacheKey, JSON.stringify(appData));
                                    }
                                } catch (_) {}
                                return next;
                            });

                            if (enrichedNotif.booking_id && (enrichedNotif.type === 'booking' || enrichedNotif.type === 'reschedule')) {
                                const titleLow = String(enrichedNotif.title || '').toLowerCase();
                                const msgLow = String(enrichedNotif.message || '').toLowerCase();
                                let derivedStatus: BookingStatus | null = null;
                                if (titleLow.includes('declined') || titleLow.includes('cancelled') || msgLow.includes('declined') || msgLow.includes('cancelled')) {
                                    derivedStatus = 'CANCELLED';
                                } else if (titleLow.includes('confirmed') || titleLow.includes('approved') || msgLow.includes('confirmed')) {
                                    derivedStatus = 'CONFIRMED';
                                }
                                if (derivedStatus) {
                                    const targetBookingId = String(enrichedNotif.booking_id);
                                    setBookings(prev => {
                                        const nextBookings = prev.map(b =>
                                            String(b.id) === targetBookingId ? { ...b, status: derivedStatus! } : b
                                        );
                                        try {
                                            const cacheKey = `appData_${userProfile.id}`;
                                            const cachedStr = localStorage.getItem(cacheKey);
                                            if (cachedStr) {
                                                const appData = JSON.parse(cachedStr);
                                                appData.bookings = (appData.bookings || []).map((b: any) =>
                                                    String(b.id) === targetBookingId ? { ...b, status: derivedStatus } : b
                                                );
                                                safeSetItem(cacheKey, JSON.stringify(appData));
                                            }
                                        } catch (_) {}
                                        return nextBookings;
                                    });
                                }
                                fetchData(userProfile.id, 0, true, 'NotifBookingSync', ['bookings']);
                            }

                            const localizedToast = formatNotificationCopy(
                                enrichedNotif.title || 'New Update',
                                enrichedNotif.message || '',
                                languageRef.current,
                                enrichedNotif.sender_name
                            );
                            toast(localizedToast.title || 'New Update', {
                                description: localizedToast.message || '',
                                icon: <span className="material-symbols-outlined text-white">{enrichedNotif.type === 'booking' ? 'confirmation_number' : 'notifications'}</span>
                            });
                        }
                    }
                )
                .subscribe();

            realtimeChannelsRef.current.push(notifChannel);

            return () => {
                supabase.removeChannel(notifChannel);
                realtimeChannelsRef.current = realtimeChannelsRef.current.filter(c => c !== notifChannel);
            };
        }
    }, [userProfile?.id]);

    useEffect(() => {
        if (!userProfile?.id) return;
        initPushNotifications(userProfile.id, {
            language: languageRef.current,
            onNavigate: (data) => {
                if (data?.type === 'message' && data?.sender_id) {
                    pushView('chat', data.sender_id);
                } else {
                    pushView('notifications');
                }
            },
            onForegroundNotification: () => {
                fetchData(userProfile.id, 0, true, 'PushForeground', ['notifs', 'unread', 'bookings']);
            },
        });
    }, [userProfile?.id]);

    useEffect(() => {
        if (!userProfile?.id) return;
        updatePushTokenLanguage(userProfile.id, language);
    }, [userProfile?.id, language]);

    useEffect(() => {
        if (userProfile?.id) {
            const syncBookingCache = (updater: (list: any[]) => any[]) => {
                try {
                    const cacheKey = `appData_${userProfile.id}`;
                    const cachedStr = localStorage.getItem(cacheKey);
                    if (cachedStr) {
                        const appData = JSON.parse(cachedStr);
                        appData.bookings = updater(appData.bookings || []);
                        safeSetItem(cacheKey, JSON.stringify(appData));
                    }
                } catch (_) {}
            };

            const bookingsChannel = supabase
                .channel(`user-bookings-${userProfile.id}`)
                .on(
                    'postgres_changes',
                    {
                        event: 'INSERT',
                        schema: 'public',
                        table: 'bookings',
                        filter: `user_id=eq.${userProfile.id}`,
                    },
                    async (payload) => {
                        stealth.log('New booking (as guest) received:', payload.new);
                        const b = payload.new;
                        const { data: rawEnrichedBooking } = await supabase
                            .from('bookings')
                            .select('id, status, date, time, guests, amount, tour_id, business_spot_id, user_id, guide_id, created_at, notes, title, image, seller_name, meeting_point, end_date, dietary, tours(title, image, guide_id, profiles:guide_id(full_name, avatar_url)), business_spots(name, image, owner_id, profiles:owner_id(full_name, avatar_url))')
                            .eq('id', b.id)
                            .maybeSingle();

                        const enrichedBooking = rawEnrichedBooking as any;

                        const processed = enrichedBooking ? {
                            ...enrichedBooking,
                            tourId: enrichedBooking.tour_id,
                            businessSpotId: enrichedBooking.business_spot_id,
                            guideId: enrichedBooking.guide_id || enrichedBooking.tours?.guide_id || enrichedBooking.business_spots?.owner_id,
                            title: enrichedBooking.title || enrichedBooking.tours?.title || enrichedBooking.business_spots?.name || 'Untitled Service',
                            image: enrichedBooking.image || enrichedBooking.tours?.image || enrichedBooking.business_spots?.image,
                            sellerName: enrichedBooking.seller_name || enrichedBooking.tours?.profiles?.full_name || enrichedBooking.business_spots?.profiles?.full_name || 'Host',
                            user_avatar: enrichedBooking.tours?.profiles?.avatar_url || enrichedBooking.business_spots?.avatar_url
                        } : {
                           ...b,
                            tourId: b.tour_id,
                            businessSpotId: b.business_spot_id
                        };
                        setBookings(prev => prev.some(item => String(item.id) === String(processed.id)) ? prev : [processed, ...prev]);
                        syncBookingCache(list => list.some(item => String(item.id) === String(processed.id)) ? list : [processed, ...list].slice(0, 50));
                    }
                )
                .on(
                    'postgres_changes',
                    {
                        event: 'UPDATE',
                        schema: 'public',
                        table: 'bookings',
                    },
                    (payload) => {
                        const updated = payload.new as any;
                        if (!updated?.id) return;
                        const uid = String(userProfile.id);
                        const matchesUser = String(updated.user_id || '') === uid || String(updated.guide_id || '') === uid;
                        setBookings(prev => {
                            const existsInState = prev.some(b => String(b.id) === String(updated.id));
                            if (!matchesUser && !existsInState) return prev;
                            stealth.log('Booking update received:', updated.id, updated.status);
                            return prev.map(b =>
                                String(b.id) === String(updated.id)
                                    ? { ...b, ...updated, tourId: updated.tour_id ?? b.tourId, businessSpotId: updated.business_spot_id ?? b.businessSpotId }
                                    : b
                            );
                        });
                        syncBookingCache(list =>
                            list.map(b =>
                                String(b.id) === String(updated.id)
                                    ? { ...b, ...updated, tourId: updated.tour_id ?? b.tourId, businessSpotId: updated.business_spot_id ?? b.businessSpotId }
                                    : b
                            )
                        );
                    }
                )
                .on(
                    'postgres_changes',
                    {
                        event: 'INSERT',
                        schema: 'public',
                        table: 'bookings',
                        filter: `guide_id=eq.${userProfile.id}`,
                    },
                    async (payload) => {
                        stealth.log('New booking (as host) received:', payload.new);
                        const b = payload.new;
                        const { data: rawEnrichedBooking } = await supabase
                            .from('bookings')
                            .select('id, status, date, time, guests, amount, tour_id, business_spot_id, user_id, guide_id, created_at, notes, title, image, seller_name, meeting_point, end_date, dietary, tours(title, image, guide_id, profiles:guide_id(full_name, avatar_url)), business_spots(name, image, owner_id, profiles:owner_id(full_name, avatar_url))')
                            .eq('id', b.id)
                            .maybeSingle();

                        const enrichedBooking = rawEnrichedBooking as any;

                        const processed = enrichedBooking ? {
                            ...enrichedBooking,
                            tourId: enrichedBooking.tour_id,
                            businessSpotId: enrichedBooking.business_spot_id,
                            guideId: enrichedBooking.guide_id || enrichedBooking.tours?.guide_id || enrichedBooking.business_spots?.owner_id,
                            title: enrichedBooking.title || enrichedBooking.tours?.title || enrichedBooking.business_spots?.name || 'Untitled Service',
                            image: enrichedBooking.image || enrichedBooking.tours?.image || enrichedBooking.business_spots?.image,
                            sellerName: enrichedBooking.seller_name || enrichedBooking.tours?.profiles?.full_name || enrichedBooking.business_spots?.profiles?.full_name || 'Host',
                            user_avatar: enrichedBooking.tours?.profiles?.avatar_url || enrichedBooking.business_spots?.avatar_url
                        } : {
                           ...b,
                            tourId: b.tour_id,
                            businessSpotId: b.business_spot_id
                        };
                        setBookings(prev => prev.some(item => String(item.id) === String(processed.id)) ? prev : [processed, ...prev]);
                        syncBookingCache(list => list.some(item => String(item.id) === String(processed.id)) ? list : [processed, ...list].slice(0, 50));
                    }
                )
                .subscribe();

            realtimeChannelsRef.current.push(bookingsChannel);

            let lastForegroundSync = 0;
            const triggerForegroundSync = () => {
                const nowTs = Date.now();
                if (nowTs - lastForegroundSync < 8000) return;
                lastForegroundSync = nowTs;
                fetchData(userProfile.id, 0, true, 'ForegroundSync', ['bookings', 'notifs', 'unread']);
            };
            const handleVisibility = () => {
                if (document.visibilityState === 'visible') triggerForegroundSync();
            };
            window.addEventListener('focus', triggerForegroundSync);
            document.addEventListener('visibilitychange', handleVisibility);

            let capAppHandle: any = null;
            if (Capacitor.isNativePlatform()) {
                CapApp.addListener('appStateChange', ({ isActive }) => {
                    if (isActive) triggerForegroundSync();
                }).then(handle => {
                    capAppHandle = handle;
                });
            }

            return () => {
                supabase.removeChannel(bookingsChannel);
                realtimeChannelsRef.current = realtimeChannelsRef.current.filter(c => c !== bookingsChannel);
                window.removeEventListener('focus', triggerForegroundSync);
                document.removeEventListener('visibilitychange', handleVisibility);
                if (capAppHandle && typeof capAppHandle.remove === 'function') {
                    capAppHandle.remove();
                }
            };
        }
    }, [userProfile?.id]);

    useEffect(() => {
        const toursChannel = supabase.channel('public:tours')
            .on(
                'postgres_changes',
                { event: 'UPDATE', schema: 'public', table: 'tours', filter: 'status=eq.published' },
                (payload) => {
                    const updatedTour = payload.new as any;
                    setTours(prev => prev.map(t =>
                        t.id === updatedTour.id
                            ? {
                                ...t,
                                ...updatedTour,
                                bookedCount: updatedTour.booked_count,
                                vehicleType: updatedTour.vehicle_type,
                                vehicleModel: updatedTour.vehicle_model,
                                vehicleDescription: updatedTour.vehicle_description,
                                comfortFeatures: updatedTour.comfort_features,
                                highlights: updatedTour.highlights,
                                gastronomy: updatedTour.gastronomy,
                                isPrivateAccess: updatedTour.is_private_access
                            }
                            : t
                    ));
                }
            )
            .subscribe();

        realtimeChannelsRef.current.push(toursChannel);

        return () => {
            supabase.removeChannel(toursChannel);
            realtimeChannelsRef.current = realtimeChannelsRef.current.filter(c => c !== toursChannel);
        };
    }, []);

    const fetchUnreadMessages = async (userId: string) => {
        try {
            // Count query using head:true to only fetch the number, no data rows
            const { count, error } = await supabase
                .from('messages')
                .select('*', { count: 'exact', head: true })
                .eq('receiver_id', userId)
                .eq('is_read', false);

            if (error) throw error;
            setUnreadMessageCount(count || 0);
        } catch (e) { console.error("Inbox check failed:", e); }
    };

    const verifyCacheIDs = useCallback(async (userId: string, cachedData: any) => {
        if (!stealth.shouldFetch('CacheVerify')) return;

        try {
            stealth.log('[CacheVerify] Starting lightweight ID verification...');
            // Fetch only IDs from active tables
            const [toursRes, spotsRes] = await Promise.all([
                supabase.from('tours').select('id'),
                supabase.from('business_spots').select('id')
            ]);

            if (toursRes.error || spotsRes.error) {
                stealth.log('[CacheVerify] ID fetch failed or returned error, skipping cleanup.');
                return;
            }

            const validTourIds = new Set(toursRes.data.map(t => String(t.id)));
            const validSpotIds = new Set(spotsRes.data.map(s => String(s.id)));

            let changed = false;

            // Check if cached tours still exist
            const updatedTours = cachedData.tours.filter((t: any) => {
                const isValid = validTourIds.has(String(t.id));
                if (!isValid) {
                    stealth.log(`[CacheVerify] Removing deleted tour from cache: ${t.id} (${t.title})`);
                    changed = true;
                }
                return isValid;
            });

            // Check if cached partners still exist
            const updatedPartners = cachedData.partners.filter((p: any) => {
                const isValid = validSpotIds.has(String(p.id));
                if (!isValid) {
                    stealth.log(`[CacheVerify] Removing deleted partner from cache: ${p.id} (${p.name || p.title})`);
                    changed = true;
                }
                return isValid;
            });

            if (changed) {
                stealth.log('[CacheVerify] Found deleted items in cache. Cleaning up local state and storage...');
                const newCache = { ...cachedData, tours: updatedTours, partners: updatedPartners };
                
                // Update State immediately so UI reflects valid data
                setTours(updatedTours);
                setPartners(updatedPartners);
                
                // Update LocalStorage to prevent them from coming back on next reload
                safeSetItem(`appData_${userId}`, JSON.stringify(newCache));
                stealth.log('[CacheVerify] Cache successfully invalidated and updated.');
            } else {
                stealth.log('[CacheVerify] All cached listings are still valid in DB.');
            }
        } catch (err) {
            stealth.log('[CacheVerify] Error during ID verification:', err);
        }
    }, [setTours, setPartners]);

    const stripListingForCache = (item: any) => {
        if (!item) return null;
        
        // If it is a full detail item, preserve it in the cache to avoid reverting it back to thin
        if (item.is_full_detail) {
            return item;
        }
        
        // Whitelist essential fields to minimize localStorage footprint
        // "Keep Essentials: id, title, price, image_url, location და rating"
        const isTour = 'title' in item && ('guideId' in item || 'guideName' in item);
        const isSpot = 'name' in item && ('ownerId' in item || 'businessType' in item);
        const isBooking = 'status' in item && ('date' in item || 'time' in item);

        if (isTour || isSpot) {
            const stripped = {
                id: item.id,
                name: item.name || item.title,
                title: item.title || item.name,
                price: item.price || item.basePrice || item.base_price || item.pricePerNight,
                basePrice: item.basePrice || item.base_price,
                image: item.image || item.image_url,
                location: item.location || item.city || item.region,
                rating: item.rating,
                reviews: item.reviews,
                status: item.status,
                category: item.category,
                listingCategory: item.listing_category || item.listingCategory,
                types: item.types,
                guideId: item.guideId, // Essential for filtering my listings
                ownerId: item.ownerId,  // Essential for filtering my listings
                hostName: item.hostName || item.guideName || item.ownerName, // Added this
                profiles: item.profiles, // Preserving profiles for UI rendering
                lat: item.lat || item.latitude, // Preserving coordinates
                lng: item.lng || item.longitude, // Preserving coordinates
                city: item.city,
                region: item.region,
                duration: item.duration,
                languages: item.languages,
                maxParticipants: item.maxParticipants ?? item.max_participants,
                availability_start: item.availability_start,
                availability_end: item.availability_end,
                availability_data: item.availability_data,
                availability: item.availability,
                pricePerNight: item.pricePerNight ?? item.price_per_night,
                businessType: item.businessType ?? item.business_type,
                propertyType: item.propertyType ?? item.property_type,
                amenities: item.amenities,
                isOpen: item.isOpen ?? item.is_open,
                blocked_dates: item.blocked_dates,
                maxGuests: item.maxGuests ?? item.max_guests,
                instantBooking: item.instantBooking ?? item.instant_booking,
                booking_policy: item.booking_policy || item.bookingPolicy
            };
            
            // Explicitly ensure 'heavy' JSON fields are stripped for lists
            delete (stripped as any).tasting_flight;
            delete (stripped as any).itinerary;
            delete (stripped as any).description;
            
            return stripped;
        }

        if (isBooking) {
            return {
                id: item.id,
                title: item.title,
                date: item.date,
                time: item.time,
                guests: item.guests,
                status: item.status,
                image: item.image,
                amount: item.amount,
                tourId: item.tourId,
                businessSpotId: item.businessSpotId
            };
        }

        // Default small object pruning (mostly for IDs/Types)
        const { 
            description, bio, profile, profiles, full_narrative, 
            itinerary, itinerarySteps, gallery, images, photos,
            ...pruned 
        } = item;
        return pruned;
    };

    const parseBookingReschedule = (b: any) => {
        if (!b) return b;
        let status = b.status;
        let proposed_date = b.proposed_date;
        let proposed_time = b.proposed_time;
        let notes = b.notes || '';

        if (notes.startsWith('[RESCHEDULE_REQUESTED:')) {
            const match = notes.match(/^\[RESCHEDULE_REQUESTED:([\d-]+)\s+([\d:]+)\]/);
            if (match) {
                status = 'reschedule_requested';
                proposed_date = match[1];
                proposed_time = match[2];
                notes = notes.substring(notes.indexOf(']') + 2).trim();
            }
        }
        return {
            ...b,
            status,
            proposed_date,
            proposed_time,
            notes,
            tourId: b.tourId || b.tour_id,
            businessSpotId: b.businessSpotId || b.business_spot_id,
            guideId: b.guideId || b.guide_id
        };
    };

    const pruneAppData = (data: any) => {
        if (!data) return null;
        return {
            userProfile: data.userProfile,
            isDarkMode: data.isDarkMode,
            tours: (data.tours || []).slice(0, 25).map(stripListingForCache), 
            partners: (data.partners || []).slice(0, 25).map(stripListingForCache),
            bookings: (data.bookings || []).slice(0, 50),
            notifications: (data.notifications || []).slice(0, 30),
            messages: (data.messages || []).slice(0, 50),
            favorites: data.favorites || [],
            wishlists: data.wishlists || [],
            reviews: (data.reviews || []).slice(0, 50)
        };
    };

    const fetchData = useCallback(async (userId: string, retryCount = 0, force = false, source = 'Unknown', subset?: string[]) => {
        if (!userId) {
            stealth.log('[FetchData] No user ID provided, skipping fetch.');
            if (loadingRef.current) setLoading(false);
            return;
        }

        // Strict in-flight deduplication: NEVER fire concurrent fetches to Supabase!
        if (isFetchingRef.current) {
            stealth.log(`[FetchData] In-flight fetch detected. Skipping redundant call from source: ${source}`);
            return;
        }

        const now = Date.now();
        const timeSinceLastFetch = now - lastFetchTimeRef.current;

        // Emergency Brake Check
        if (emergencyBrakeActiveRef.current) {
            stealth.log('[FetchData] Emergency brake is active, blocking fetch.');
            return;
        }

        // Loop detection: protect against infinite re-render loops (max 5 fetches per 10s)
        recentFetchesRef.current = recentFetchesRef.current.filter(t => now - t < 10000);
        recentFetchesRef.current.push(now);
        if (recentFetchesRef.current.length > 5) {
            emergencyBrakeActiveRef.current = true;
            console.warn('[FetchData] Emergency brake tripped: >5 fetches in 10s. Pausing fetches for 30s.');
            setTimeout(() => {
                emergencyBrakeActiveRef.current = false;
                recentFetchesRef.current = [];
            }, 30000);
            return;
        }

        // Minimum cooldown for full table fetches (15 seconds)
        const isFullFetch = !subset || subset.length > 5;
        if (isFullFetch && timeSinceLastFetch < 15000 && retryCount === 0 && source !== 'AppInit') {
            stealth.log(`[FetchData] Full fetch throttled by 15s cooldown. Source: ${source}`);
            return;
        }

        const cachedData = localStorage.getItem(`appData_${userId}`);

        // ── Smart Provider Sync Checks ──
        let cachedRole = null;
        let bookingsEmptyOrMissing = true;
        let notificationsEmptyOrMissing = true;
        if (cachedData) {
            try {
                const parsed = JSON.parse(cachedData);
                if (parsed.userProfile?.role) cachedRole = normalizeRole(parsed.userProfile.role) || parsed.userProfile.role;
                if (Array.isArray(parsed.bookings) && parsed.bookings.length > 0) bookingsEmptyOrMissing = false;
                if (Array.isArray(parsed.notifications) && parsed.notifications.length > 0) notificationsEmptyOrMissing = false;
            } catch (e) {}
        }
        const currentUserRole = userProfileRef.current?.role || cachedRole;
        const userIsProvider = currentUserRole && (
            currentUserRole === UserRole.SOMMELIER || 
            currentUserRole === UserRole.LOCAL_EXPERT || 
            currentUserRole === UserRole.GASTRO_GUIDE || 
            currentUserRole === UserRole.BUSINESS_PARTNER || 
            currentUserRole === UserRole.DRIVER
        );

        // Provider Bypass Gating:
        const isBypassingForProvider = userIsProvider && (
            source === 'AppInit' || 
            (source === 'Unknown' && !subset) ||
            bookingsEmptyOrMissing || 
            notificationsEmptyOrMissing
        );

        let providerBypassActive = false;
        const GLOBAL_THROTTLE_MS = 3600000;

        // ── Step 0: STRICT THROTTLE GATING (User Request) ──
        const isRequestingDynamicOnly = subset && subset.every(s => ['notifs', 'unread', 'messages', 'bookings', 'reviews', 'availability', 'favs', 'lists'].includes(s));
        
        let effectiveSubset = subset;
        const DYNAMIC_THROTTLE_MS = 60000; // 60s fine-grained interval for navigation transitions and sub-syncs
        if (effectiveSubset && !force && retryCount === 0) {
            const targetSubset = effectiveSubset.filter(s => {
                const lastTime = lastSubsetFetchTimesRef.current[s] || 0;
                return (now - lastTime >= DYNAMIC_THROTTLE_MS);
            });

            if (targetSubset.length === 0) {
                stealth.log(`[FetchData] All requested subset items (${effectiveSubset.join(', ')}) are fresh (< 60s), skipping background sync for navigation. Source: ${source}`);
                if (loadingRef.current) {
                    if (cachedData) {
                        try {
                            const parsed = JSON.parse(cachedData);
                            if (parsed.userProfile) setUserProfile(parsed.userProfile);
                            if (parsed.tours) setTours(parsed.tours);
                            if (parsed.partners) setPartners(parsed.partners);
                            if (parsed.bookings) setBookings(parsed.bookings);
                            if (parsed.notifications) setNotifications(parsed.notifications);
                            if (parsed.messages) setMessagesCache(parsed.messages);
                            if (parsed.favorites) setFavorites(parsed.favorites);
                            if (parsed.wishlists) setWishlists(parsed.wishlists);
                        } catch (e) {}
                    }
                    setLoading(false);
                }
                return;
            } else {
                effectiveSubset = targetSubset;
            }
        }
        subset = effectiveSubset;
        
        if (timeSinceLastFetch < GLOBAL_THROTTLE_MS && !force && retryCount === 0 && !isRequestingDynamicOnly) {
            if (isBypassingForProvider) {
                subset = ['profile', 'bookings', 'notifs', 'unread', 'messages'];
                providerBypassActive = true;
                stealth.log(`[FetchData] Smart Provider Sync Bypass Active. Updating bookings & notifications in background. Role: ${currentUserRole}`);
            } else {
                stealth.log(`[FetchData] Strict Throttling Active (${Math.round(timeSinceLastFetch/60000)}m since last). Source: ${source}`);
                if (loadingRef.current) {
                    if (cachedData) {
                        try {
                            const parsed = JSON.parse(cachedData);
                            if (parsed.userProfile) setUserProfile(parsed.userProfile);
                            if (parsed.tours) setTours(parsed.tours);
                            if (parsed.partners) setPartners(parsed.partners);
                            if (parsed.bookings) setBookings(parsed.bookings);
                            if (parsed.notifications) setNotifications(parsed.notifications);
                            if (parsed.messages) setMessagesCache(parsed.messages);
                            if (parsed.favorites) setFavorites(parsed.favorites);
                            if (parsed.wishlists) setWishlists(parsed.wishlists);
                        } catch (e) {}
                    }
                    setLoading(false);
                }
                return;
            }
        }

        // Set in-flight flag
        isFetchingRef.current = true;

        // 1. Cancel previous pending request if any
        if (fetchDataControllerRef.current) {
             fetchDataControllerRef.current.abort();
        }
        const controller = new AbortController();
        fetchDataControllerRef.current = controller;

        const startTime = Date.now();

        try {
            setError(null);

            // ── Step 1: IMMEDIATE CACHE RELEASE ──
            const isInitialLoad = loadingRef.current;
            
            if (cachedData && isInitialLoad && (!subset || providerBypassActive)) {
                try {
                    const parsed = JSON.parse(cachedData);
                    if (parsed.userProfile) setUserProfile(parsed.userProfile);
                    if (parsed.tours) setTours(parsed.tours);
                    if (parsed.partners) setPartners(parsed.partners);
                    if (parsed.bookings) setBookings(parsed.bookings);
                    if (parsed.notifications) setNotifications(parsed.notifications);
                    if (parsed.messages) setMessagesCache(parsed.messages);
                    if (parsed.favorites) setFavorites(parsed.favorites);
                    if (parsed.wishlists) setWishlists(parsed.wishlists);
                    if (parsed.reviews) setAllReviews(parsed.reviews);
                    
                    setLoading(false); 
                    stealth.log(`[FetchData] Immediate cache release triggered via ${source}. UI and Dashboard data are now available instantly.`);
                } catch (e) {
                    stealth.log('[FetchData] Immediate cache release failed - corrupted data.');
                }
            }

            // 2. EMERGENCY BRAKE CHECK
            if (emergencyBrakeActiveRef.current) {
                console.error('EMERGENCY BRAKE ACTIVE: Fetching blocked.');
                if (fetchDataControllerRef.current === controller) fetchDataControllerRef.current = null;
                return;
            }

            // 3. THROTTLE LOGIC & CACHE RESTORATION
            const needsProfileRestore = !userProfileRef.current; // Force profile load (or fetch) if RAM is empty
            let cacheRestored = false;

            if (timeSinceLastFetch < GLOBAL_THROTTLE_MS && !force && retryCount === 0 && !providerBypassActive) {
                if (cachedData) {
                    try {
                        const parsed = JSON.parse(cachedData);
                        if (parsed.userProfile) {
                            setUserProfile(parsed.userProfile);
                            cacheRestored = true;
                        }
                        setTours(parsed.tours || []);
                        setPartners(parsed.partners || []);
                        setBookings(parsed.bookings || []);
                        setNotifications(parsed.notifications || []);
                        setMessagesCache(parsed.messages || []);
                        setFavorites(parsed.favorites || []);
                        setWishlists(parsed.wishlists || []);
                        if (parsed.reviews) setAllReviews(parsed.reviews);
                        
                        setLoading(false); // ALWAYS REQUIRE LOADER TO DROP ON CACHE SUCCESS
                        
                        const dynamicOnly = !subset;
                        if (dynamicOnly) {
                            subset = ['bookings', 'favs', 'lists', 'notifs', 'unread', 'messages'];
                        }
                    } catch (e) {
                        stealth.log('[FetchData] Cache corrupted.');
                    }
                }
                
                // Auth Sync Check: if profile still missing, force real db query
                if (needsProfileRestore && !cacheRestored) {
                    stealth.log('[FetchData] Throttled but profile missing in RAM & Cache. Forcing fetch.');
                    force = true; // Bypass throttle to restore the app
                    if (subset) {
                        if (!subset.includes('profile')) subset.push('profile');
                    } else {
                        subset = ['profile'];
                    }
                }
            }

            // ── Error Shield (LocalStorage Persistence) ──────────────────
            const lastError = localStorage.getItem(`fetchError_${userId}`);
            const ERROR_SHIELD_DURATION = 60 * 60 * 1000; // 1 hour
            // If forcing (like for Auth Sync), we ignore the shield.
            if (lastError && !force) {
                try {
                    const { time, code } = JSON.parse(lastError);
                    if (now - time < ERROR_SHIELD_DURATION && (code === '400' || code === '404' || code === 'PGRST116')) {
                        stealth.log(`[FetchData] Error Shield active. Skipping.`);
                        if (fetchDataControllerRef.current === controller) fetchDataControllerRef.current = null;
                        return;
                    }
                } catch (e) { localStorage.removeItem(`fetchError_${userId}`); }
            }

            // ── Stealth Gate ───────────────────────────────────────────
            if (!stealth.shouldFetch('fetchData') && !force) {
                stealth.log(`[FetchData] Blocked by stealth. Source: ${source}`);
                isFetchingRef.current = false;
                return;
            }
            
            // 5. PERFORMANCE CHECK (Manual Refresh Detection)
            const perfEntries = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
            const isManualRefresh = perfEntries[0]?.type === 'reload';

            if (document.hidden && !force && !isManualRefresh) {
                stealth.log('[FetchData] App in background, skipping.');
                if (fetchDataControllerRef.current === controller) fetchDataControllerRef.current = null;
                return;
            }

            if (!force && (timeSinceLastFetch < GLOBAL_THROTTLE_MS) && !subset && (!needsProfileRestore || cacheRestored)) {
                // Throttled completely, just exit
                if (fetchDataControllerRef.current === controller) fetchDataControllerRef.current = null;
                return;
            }

            if (force || !(timeSinceLastFetch < GLOBAL_THROTTLE_MS)) {
                stealth.log(`[FetchData] EXECUTION STARTED | Source: ${source} | Force: ${force}`);
            }
            
            // Update local ref and storage immediately to prevent race conditions
            lastFetchTimeRef.current = now;
            safeSetItem('lastFetchTime', now.toString());

            // Define Critical vs Non-Critical tables
            // Default subset if not specified: core tables + notifications so missed alerts appear immediately on sign-in
            const defaultCoreTables = ['profile', 'tours', 'spots', 'bookings', 'favs', 'lists', 'notifs'];
            const effectiveSubset = subset || defaultCoreTables;

            // Update subset timestamps only for tables actually requested in this cycle
            effectiveSubset.forEach(s => {
                lastSubsetFetchTimesRef.current[s] = now;
            });

            const shouldFetchTable = (table: string) => effectiveSubset.includes(table);
            
            // Start all Supabase queries in parallel (Simultaneously)
            const profilePromise = shouldFetchTable('profile') 
                ? (async () => {
                      console.time('[FetchData] profile');
                      try {
                          return await supabase.from('profiles').select('id, full_name, avatar_url, role, email, phone, driver_type, business_category, last_seen_at, bio, city, languages, is_admin').eq('id', userId).abortSignal(controller.signal).maybeSingle();
                      } finally {
                          console.timeEnd('[FetchData] profile');
                      }
                  })()
                : Promise.resolve({ data: null, error: null });

            const unreadPromise = shouldFetchTable('unread') ? (async () => {
                console.time('[FetchData] unread');
                try {
                    return await fetchUnreadMessages(userId);
                } finally {
                    console.timeEnd('[FetchData] unread');
                }
            })() : Promise.resolve(null);

            const toursPromise = shouldFetchTable('tours') ? (async () => {
                console.time('[FetchData] tours');
                try {
                    // Thin select for tours (includes lightweight filter metadata)
                    return await supabase.from('tours').select('id, title, price, duration, languages, types, max_participants, availability_start, availability_end, availability_data, image, location, rating, reviews, category, listing_category, city, region, lat, lng, guide_id, status, booking_policy, instant_booking, profiles:guide_id(full_name, avatar_url, role)').order('updated_at', { ascending: false }).limit(25).abortSignal(controller.signal);
                } finally {
                    console.timeEnd('[FetchData] tours');
                }
            })() : Promise.resolve({ data: null });

            const spotsPromise = shouldFetchTable('spots') ? (async () => {
                console.time('[FetchData] spots');
                try {
                    // Thin select for business spots with property classification columns
                    return await supabase.from('business_spots').select('id, name, business_type, category, type, property_type, property_details, metadata, description, amenities, gallery, rating, reviews, is_open, image, location, price_per_night, base_price, city, region, lat, lng, owner_id, booking_policy, instant_booking, max_guests, bedrooms, beds, bathrooms, check_in, check_out, phone_number, profiles:owner_id(full_name, avatar_url, role)').order('updated_at', { ascending: false }).limit(50).abortSignal(controller.signal);
                } finally {
                    console.timeEnd('[FetchData] spots');
                }
            })() : Promise.resolve({ data: null });

            const bookingsPromise = shouldFetchTable('bookings') ? (async () => {
                console.time('[FetchData] bookings');
                try {
                    // Surgical Select: Fetching only essential columns to reduce payload and joins
                    return await supabase.from('bookings').select('id, status, date, time, guests, amount, tour_id, business_spot_id, user_id, guide_id, created_at, notes, title, image, seller_name, meeting_point, end_date, dietary').or(`user_id.eq.${userId},guide_id.eq.${userId}`).order('created_at', { ascending: false }).limit(50).abortSignal(controller.signal);
                } finally {
                    console.timeEnd('[FetchData] bookings');
                }
            })() : Promise.resolve({ data: null });

            const favsPromise = shouldFetchTable('favs') ? (async () => {
                console.time('[FetchData] favs');
                try {
                    return await supabase.from('favorites').select('id, user_id, item_id, item_type, tour_id, spot_id, wishlist_id').eq('user_id', userId).abortSignal(controller.signal);
                } finally {
                    console.timeEnd('[FetchData] favs');
                }
            })() : Promise.resolve({ data: null });

            const listsPromise = shouldFetchTable('lists') ? (async () => {
                console.time('[FetchData] lists');
                try {
                    return await supabase.from('wishlists').select('id, user_id, name, cover_image, item_count').eq('user_id', userId).abortSignal(controller.signal);
                } finally {
                    console.timeEnd('[FetchData] lists');
                }
            })() : Promise.resolve({ data: null });

            const notifsPromise = shouldFetchTable('notifs') ? (async () => {
                console.time('[FetchData] notifs');
                try {
                    // Surgical Select: Fetching only essential columns
                    return await supabase.from('notifications').select('id, title, message, type, is_read, created_at, booking_id, tour_id, business_spot_id, sender_id, sender_name, sender_avatar').eq('user_id', userId).order('created_at', { ascending: false }).limit(50).abortSignal(controller.signal);
                } finally {
                    console.timeEnd('[FetchData] notifs');
                }
            })() : Promise.resolve({ data: null });

            const reviewsPromise = shouldFetchTable('reviews') ? (async () => {
                console.time('[FetchData] reviews');
                try {
                    // Surgical Select: Fetching only essential columns to minimize egress
                    return await supabase.from('reviews').select('id, tour_id, business_spot_id, rating, content, created_at, user_id, profiles:user_id(full_name, avatar_url)').order('created_at', { ascending: false }).limit(50).abortSignal(controller.signal);
                } finally {
                    console.timeEnd('[FetchData] reviews');
                }
            })() : Promise.resolve({ data: null });

            const messagesPromise = shouldFetchTable('messages') ? (async () => {
                console.time('[FetchData] messages');
                try {
                    return await supabase.from('messages').select('id, sender_id, receiver_id, content, is_read, created_at, sender:profiles!sender_id(full_name, avatar_url), receiver:profiles!receiver_id(full_name, avatar_url)').or(`sender_id.eq.${userId},receiver_id.eq.${userId}`).order('created_at', { ascending: false }).limit(50).abortSignal(controller.signal);
                } finally {
                    console.timeEnd('[FetchData] messages');
                }
            })() : Promise.resolve({ data: null });

            const availabilityPromise = shouldFetchTable('availability') ? (async () => {
                console.time('[FetchData] availability');
                try {
                    return await supabase.from('availability').select('*').limit(100).abortSignal(controller.signal);
                } finally {
                    console.timeEnd('[FetchData] availability');
                }
            })() : Promise.resolve({ data: null });

            // Local state variables inside the fetch cycle to aggregate relational updates dynamically
            let currentReviews: any[] = [];
            let currentAvailability: any[] = [];
            let currentRawTours: any[] = [];
            let currentRawSpots: any[] = [];

            const updateLocalCache = (partialData: any) => {
                const existingCacheStr = localStorage.getItem(`appData_${userId}`);
                let existingCache: any = {};
                if (existingCacheStr) {
                    try { existingCache = JSON.parse(existingCacheStr); } catch(e) {}
                }
                const dataToCache = pruneAppData({ ...existingCache, ...partialData });
                safeSetItem(`appData_${userId}`, JSON.stringify(dataToCache));
            };

            const updateToursState = () => {
                if (!currentRawTours || !Array.isArray(currentRawTours) || currentRawTours.length === 0) return;
                const uniqueTours = Array.from(new Map(currentRawTours.map((item: any) => [item.id, item])).values());
                setTours(prev => {
                    const processed = uniqueTours
                        .filter((t: any) => t.status === 'published' || t.status === 'Active')
                        .map((t: any) => {
                            const existing = prev.find((o: any) => String(o.id) === String(t.id));
                            const tourReviews = currentReviews.filter((r: any) => r.tour_id === t.id);
                            const tourAvailability = currentAvailability.filter((a: any) => a.listing_id === t.id);
                            const computedRating = tourReviews.length > 0 ? tourReviews.reduce((sum: number, r: any) => sum + (r.rating || 0), 0) / tourReviews.length : 0;
                            return {
                                ...existing,
                                ...t,
                                rating: computedRating || t.rating || 0,
                                reviews: tourReviews.length || t.reviews || 0,
                                bookedCount: t.booked_count || existing?.bookedCount,
                                listingCategory: t.listing_category || existing?.listingCategory,
                                guideId: t.guide_id || existing?.guideId,
                                guideName: (Array.isArray(t.profiles) ? t.profiles[0]?.full_name : t.profiles?.full_name) || t.guide_name || existing?.guideName || existing?.hostName,
                                hostName: (Array.isArray(t.profiles) ? t.profiles[0]?.full_name : t.profiles?.full_name) || t.guide_name || existing?.hostName || existing?.guideName,
                                guideRole: (Array.isArray(t.profiles) ? t.profiles[0]?.role : t.profiles?.role) || existing?.guideRole,
                                guideAvatar: (Array.isArray(t.profiles) ? t.profiles[0]?.avatar_url : t.profiles?.avatar_url) || t.guide_avatar || existing?.guideAvatar,
                                reviewCount: tourReviews.length || t.review_count || existing?.reviewCount || 0,
                                maxParticipants: t.max_participants || existing?.maxParticipants,
                                duration: t.duration || existing?.duration,
                                languages: t.languages || existing?.languages,
                                types: t.types || existing?.types,
                                availability_start: t.availability_start || existing?.availability_start,
                                availability_end: t.availability_end || existing?.availability_end,
                                availability_data: t.availability_data || existing?.availability_data,
                                pricingType: t.pricing_type || existing?.pricingType,
                                cancellationPolicy: t.cancellation_policy || existing?.cancellationPolicy,
                                atmosphere_description: t.atmosphere_description || existing?.atmosphere_description,
                                wineSelection: t.wine_selection || existing?.wineSelection,
                                luggageQuantity: t.luggage_quantity || existing?.luggageQuantity,
                                luggageType: t.luggage_type || existing?.luggageType,
                                vehicleType: t.vehicle_type || existing?.vehicleType,
                                vehicleModel: t.vehicle_model || existing?.vehicleModel,
                                vehicleDescription: t.vehicle_description || existing?.vehicleDescription,
                                comfortFeatures: t.comfort_features || existing?.comfortFeatures,
                                highlights: t.highlights || existing?.highlights,
                                routeStops: t.route_stops || existing?.routeStops,
                                foodPairings: t.food_pairings || existing?.foodPairings,
                                gastronomy: t.gastronomy || existing?.gastronomy,
                                isPrivateAccess: t.is_private_access || existing?.isPrivateAccess,
                                instantBooking: t.booking_policy === 'request' ? false : (t.instant_booking ?? existing?.instantBooking ?? false),
                                city: t.city || existing?.city,
                                region: t.region || existing?.region,
                                lat: t.lat || existing?.lat,
                                lng: t.lng || existing?.lng,
                                availability: tourAvailability.length > 0 ? tourAvailability : (existing?.availability || [])
                            };
                        });
                    updateLocalCache({ tours: processed });
                    return processed;
                });
            };

            const updateSpotsState = () => {
                if (!currentRawSpots || !Array.isArray(currentRawSpots) || currentRawSpots.length === 0) return;
                setPartners(prev => {
                    const processed = currentRawSpots.map((s: any) => {
                        const existing = prev.find((p: any) => String(p.id) === String(s.id));
                        const spotReviews = currentReviews.filter((r: any) => r.business_spot_id === s.id);
                        const computedRating = spotReviews.length > 0 ? spotReviews.reduce((sum: number, r: any) => sum + (r.rating || 0), 0) / spotReviews.length : 0;
                        return {
                            ...existing,
                            ...s,
                            name: s.name,
                            title: s.name,
                            rating: computedRating || s.rating || 0,
                            reviews: spotReviews.length || s.reviews || 0,
                            instantBooking: s.booking_policy === 'request' ? false : (s.instant_booking ?? existing?.instantBooking ?? false),
                            businessType: (s.business_type === 'Physical Spot' ? (
                                s.category === 'Boutique Stay' ? 'Accommodation' :
                                s.category === 'Boutique Shop' ? 'Shopping' : 'Food & Drink'
                            ) : s.business_type),
                            type: (s.property_type || s.property_details?.property_definition || s.type || s.category),
                            category: (s.business_type === 'Accommodation' || s.category === 'Boutique Stay' ? 'Stays' : 
                                      (s.business_type === 'Food & Drink' || s.category === 'Restaurant' || s.category === 'Wine Bar' || s.category === 'Cafe') ? 'Dining' : 
                                      s.business_type === 'Experience' ? 'Experience' : 
                                      (s.business_type === 'Shopping' || s.category === 'Boutique Shop') ? 'Shopping' : 'Dining') as any,
                            distance: s.distance || '2km',
                            openingHours: s.opening_hours || existing?.openingHours,
                            externalBooking_url: s.external_booking_url || existing?.externalBookingUrl,
                            menuUrl: s.menu_url || existing?.menuUrl,
                            phoneNumber: s.phone_number || existing?.phoneNumber,
                            bookedCount: s.booked_count || existing?.bookedCount,
                            isOpen: s.is_open ?? existing?.isOpen ?? true,
                            pricePerNight: s.price_per_night || existing?.pricePerNight,
                            basePrice: s.base_price || existing?.basePrice,
                            ownerId: s.owner_id || existing?.ownerId,
                            ownerName: s.profiles?.full_name || existing?.ownerName,
                            ownerRole: s.profiles?.role || existing?.ownerRole,
                            maxGuests: s.max_guests || existing?.maxGuests,
                            cancellationPolicy: s.cancellation_policy || existing?.cancellationPolicy,
                            checkIn: s.check_in || existing?.checkIn,
                            checkOut: s.check_out || existing?.checkOut,
                            rules: s.rules || existing?.rules,
                            starRating: s.star_rating || existing?.starRating,
                            airportTransfer: s.airport_transfer || existing?.airportTransfer,
                            propertyType: s.property_type || s.property_details?.property_definition || s.metadata?.property_definition || s.metadata?.property_type || existing?.propertyType,
                            breakfastOptions: s.breakfast_options || existing?.breakfastOptions,
                            blocked_dates: s.blocked_dates || existing?.blocked_dates || [],
                            city: s.city || existing?.city,
                            region: s.region || existing?.region,
                            lat: s.lat || existing?.lat,
                            lng: s.lng || existing?.lng,
                            gallery: s.gallery || existing?.gallery || [],
                            amenities: s.amenities || existing?.amenities || [],
                            atmosphere_data: s.atmosphere_data || existing?.atmosphere_data || { tags: [], description: '' },
                            property_details: s.property_details || existing?.property_details || { privacy_level: '', property_definition: s.property_type || '' },
                            metadata: s.metadata || existing?.metadata || {},
                            description: s.description || existing?.description || '',
                            is_full_detail: existing?.is_full_detail || false,
                            last_fetched_detail_at: existing?.last_fetched_detail_at
                        };
                    });
                    updateLocalCache({ partners: processed });
                    return processed;
                });
            };

            const handleRequestResult = (name: string, res: any) => {
                if (res?.error) {
                    const err = res.error;
                    if (err.code === '400' || err.code === '404' || err.code === 'PGRST116') {
                        safeSetItem(`fetchError_${userId}`, JSON.stringify({ time: Date.now(), code: err.code }));
                        stealth.log(`[FetchData] Task ${name} encountered fatal error:`, err);
                    }
                    if (err.code === 'PGRST002' && retryCount < 3) {
                        console.warn(`Supabase schema cache error in ${name}. Retrying entire fetch cycle...`);
                        setTimeout(() => fetchData(userId, retryCount + 1), 1000 * (retryCount + 1));
                    }
                }
            };

            // 1. Profile background handler (Completely Non-Blocking)
            profilePromise.then((res) => {
                if (controller.signal.aborted) return;
                handleRequestResult('profile', res);
                if (res && !res.error && res.data) {
                    const profileData = { ...res.data };
                    
                    setUserProfile(profileData);
                    setLoading(false); // Ensure loader is gone
                    updateLocalCache({ userProfile: profileData });
                    stealth.log('[FetchData] User Profile synced silently.');
                }
            }).catch(e => console.error('[FetchData] Profile failed:', e));

            // 2. Launch other background handlers immediately...
            reviewsPromise.then((res) => {
                if (controller.signal.aborted) return;
                if (!shouldFetchTable('reviews')) return;
                handleRequestResult('reviews', res);
                const data = res?.data || [];
                setAllReviews(data);
                currentReviews = data;
                updateLocalCache({ reviews: data });
                updateToursState();
                updateSpotsState();
            }).catch(e => console.error('[FetchData] Reviews failed:', e));

            availabilityPromise.then((res) => {
                if (controller.signal.aborted) return;
                if (!shouldFetchTable('availability')) return;
                handleRequestResult('availability', res);
                const data = res?.data || [];
                currentAvailability = data;
                updateToursState();
            }).catch(e => console.error('[FetchData] Availability failed:', e));

            toursPromise.then((res) => {
                if (controller.signal.aborted) return;
                if (!shouldFetchTable('tours')) return;
                handleRequestResult('tours', res);
                const data = res?.data || [];
                currentRawTours = data;
                updateToursState();
            }).catch(e => console.error('[FetchData] Tours failed:', e));

            spotsPromise.then((res) => {
                if (controller.signal.aborted) return;
                if (!shouldFetchTable('spots')) return;
                handleRequestResult('spots', res);
                const data = res?.data || [];
                currentRawSpots = data;
                updateSpotsState();
            }).catch(e => console.error('[FetchData] Spots failed:', e));

            bookingsPromise.then((res: any) => {
                if (controller.signal.aborted) return;
                if (!shouldFetchTable('bookings')) return;
                handleRequestResult('bookings', res);
                if (res?.error) {
                    console.error('[FetchData] Bookings failed with Supabase error:', res.error);
                    return; // DO NOT overwrite state or local cache, preserving existing values
                }
                const rawBookings = res?.data || [];
                const processedBookings = rawBookings.map((b: any) => {
                    let status = b.status;
                    let proposed_date = b.proposed_date;
                    let proposed_time = b.proposed_time;
                    let notes = b.notes || '';

                    if (notes.startsWith('[RESCHEDULE_REQUESTED:')) {
                        const match = notes.match(/^\[RESCHEDULE_REQUESTED:([\d-]+)\s+([\d:]+)\]/);
                        if (match) {
                            status = 'reschedule_requested';
                            proposed_date = match[1];
                            proposed_time = match[2];
                            notes = notes.substring(notes.indexOf(']') + 2).trim();
                        }
                    }
                    return {
                        ...b,
                        tourId: b.tour_id,
                        businessSpotId: b.business_spot_id,
                        guideId: b.guide_id,
                        status,
                        proposed_date,
                        proposed_time,
                        notes
                    };
                });
                setBookings(processedBookings);
                updateLocalCache({ bookings: processedBookings });
            }).catch(e => console.error('[FetchData] Bookings failed:', e));

            favsPromise.then((res) => {
                if (controller.signal.aborted) return;
                if (!shouldFetchTable('favs')) return;
                handleRequestResult('favs', res);
                const processedFavorites = res?.data || [];
                setFavorites(processedFavorites);
                updateLocalCache({ favorites: processedFavorites });
            }).catch(e => console.error('[FetchData] Favs failed:', e));

            listsPromise.then((res) => {
                if (controller.signal.aborted) return;
                if (!shouldFetchTable('lists')) return;
                handleRequestResult('lists', res);
                const processedWishlists = res?.data || [];
                setWishlists(processedWishlists);
                updateLocalCache({ wishlists: processedWishlists });
            }).catch(e => console.error('[FetchData] Lists failed:', e));

            notifsPromise.then((res) => {
                if (controller.signal.aborted) return;
                if (!shouldFetchTable('notifs')) return;
                handleRequestResult('notifs', res);
                const processedNotifications = res?.data || [];
                setNotifications(processedNotifications);
                updateLocalCache({ notifications: processedNotifications });
            }).catch(e => console.error('[FetchData] Notifs failed:', e));

            messagesPromise.then((res) => {
                if (controller.signal.aborted) return;
                if (!shouldFetchTable('messages')) return;
                handleRequestResult('messages', res);
                const msgs = res?.data || [];
                const convsMap = new Map();
                
                msgs.forEach((m: any) => {
                    const otherId = m.sender_id === userId ? m.receiver_id : m.sender_id;
                    if (!convsMap.has(otherId)) {
                        const otherProfile = m.sender_id === userId ? m.receiver : m.sender;
                        convsMap.set(otherId, {
                            other_user_id: otherId,
                            other_user_name: otherProfile?.full_name || 'User',
                            other_user_avatar: otherProfile?.avatar_url,
                            last_message: m.content,
                            last_message_time: m.created_at,
                            unread_count: (m.receiver_id === userId && !m.is_read) ? 1 : 0
                        });
                    } else if (m.receiver_id === userId && !m.is_read) {
                        const existing = convsMap.get(otherId);
                        existing.unread_count += 1;
                    }
                });
                
                const messageList = Array.from(convsMap.values());
                setMessagesCache(messageList as any);
                updateLocalCache({ messages: messageList });
            }).catch(e => console.error('[FetchData] Messages failed:', e));

            unreadPromise.then((res) => {
                if (controller.signal.aborted) return;
                if (!shouldFetchTable('unread')) return;
                handleRequestResult('unread', res);
            }).catch(e => console.error('[FetchData] Unread failed:', e));

            // Clear Error Shield on success
            localStorage.removeItem(`fetchError_${userId}`);

        } catch (e: any) {
            if (e.name === 'AbortError' || controller.signal.aborted) {
                stealth.log('[FetchData] Fetch aborted via AbortController');
                return;
            }
            // Silence QuotaExceededError as it is not a network or logic failure
            if (e instanceof DOMException && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED')) {
                stealth.log('[FetchData] Quota exceeded during final cache. Ignoring.');
                return;
            }
            console.error('Initialization data fetch encountered a network issue:', e);
            
            // ── Error Shield Logic ──
            const errorCode = e.code || e.status || (e.message?.includes('400') ? 400 : null);
            if ([400, 404, 'PGRST116'].includes(errorCode as any)) {
                const shieldKey = `shield_${userId}_${source}`;
                safeSetItem(shieldKey, JSON.stringify({
                    code: errorCode,
                    expiry: Date.now() + 3600000 // 1 hour
                }));
                stealth.log(`[FetchData] Shield ACTIVATED for ${errorCode}. Blocking ${source} for 1h.`);
            }

            stealth.recordError('fetchData');
            safeSetItem(`fetchError_${userId}`, JSON.stringify({ time: Date.now() }));

            const errorMsg = e.message || (typeof e === 'object' ? JSON.stringify(e) : String(e));
            setError(errorMsg === '{}' ? 'Failed to fetch' : errorMsg);
        } finally {
            isFetchingRef.current = false;
            if (fetchDataControllerRef.current === controller) fetchDataControllerRef.current = null;
            if (loadingRef.current && !controller.signal.aborted) setLoading(false);
            const elapsed = Date.now() - startTime;
            const remaining = Math.max(0, 300 - elapsed);
            if (!controller.signal.aborted) {
                setTimeout(() => setLoading(false), remaining);
            }
        }
    }, []);

    const pushView = (view: string, data?: any) => {
        const currentY = window.scrollY || document.documentElement.scrollTop || 0;
        if (view === 'reservation_detail') setIsResDetailClosing(false);

        // Dynamic Sync on Navigation: Ensure notifications/messages are fresh when opening those views
        if (session?.user?.id) {
            if (view === 'notifications') fetchData(session.user.id, 0, false, 'NavOpenNotifications', ['notifs', 'bookings', 'unread']);
            if (view === 'messages') fetchData(session.user.id, 0, false, 'NavOpenMessages', ['messages', 'unread']);
        }

        setViewStack(prev => {
            const last = prev[prev.length - 1];
            // Prevent pushing same view with same data consecutively
            if (last && last.view === view && JSON.stringify(last.data) === JSON.stringify(data)) {
                return prev;
            }
            const updated = prev.map((item, idx) => 
                idx === prev.length - 1 ? { ...item, scrollY: currentY } : item
            );
            return [...updated, { view, data }];
        });
        window.scrollTo(0, 0);
        setIsNavVisible(true);
    };

    const popView = () => {
        setViewStack(prev => {
            if (prev.length <= 1) return prev;
            const targetEntry = prev[prev.length - 2];
            const targetY = targetEntry?.scrollY ?? 0;

            if (targetY > 0) {
                const restore = () => {
                    window.scrollTo({ top: targetY, behavior: 'instant' as ScrollBehavior });
                    if (document.documentElement) document.documentElement.scrollTop = targetY;
                    if (document.body) document.body.scrollTop = targetY;
                };
                restore();
                requestAnimationFrame(() => {
                    restore();
                    setTimeout(restore, 40);
                    setTimeout(restore, 150);
                });
            } else {
                window.scrollTo(0, 0);
            }

            return prev.slice(0, prev.length - 1);
        });
        setIsNavVisible(true);
    };

    const setRootView = (view: string) => {
        window.scrollTo(0, 0);

        // Dynamic Sync on Tab Switch
        if (session?.user?.id) {
            if (view === 'notifications') fetchData(session.user.id, 0, false, 'TabOpenNotifications', ['notifs', 'bookings', 'unread']);
            if (view === 'messages') fetchData(session.user.id, 0, false, 'TabOpenMessages', ['messages', 'unread']);
            if (view === 'bookings') fetchData(session.user.id, 0, false, 'TabOpenBookings', ['bookings']);
        }

        setViewStack([{ view }]);
        setSearchOriginStack(null);
        setIsNavVisible(true);
    };

    const handleExplorerTabSwitch = (view: string) => {
        window.scrollTo(0, 0);

        // Dynamic Sync on Tab Switch (same as setRootView)
        if (session?.user?.id) {
            if (view === 'notifications' || view === 'profile') fetchData(session.user.id, 0, false, 'TabOpenNotifications', ['notifs', 'unread']);
            if (view === 'messages') fetchData(session.user.id, 0, false, 'TabOpenMessages', ['messages', 'unread']);
            if (view === 'bookings') fetchData(session.user.id, 0, false, 'TabOpenBookings', ['bookings']);
        }

        // Search engine map states, details pages, list pages, and exploration sub-flows
        const isSearchOrMapPage = (v: string) => [
            'tours_list', 
            'partners_list', 
            'tour_detail', 
            'partner_detail', 
            'transport_detail', 
            'sommelier_reserve', 
            'gastro_guide',
            'culinary_gallery',
            'itinerary_planner',
            'planning_quiz',
            'payment_stage',
            'how_it_works',
            'expert_discovery',
            'sample_itinerary'
        ].includes(v);

        if (view === 'home') {
            // Restore search origin if we have one
            if (searchOriginStack && searchOriginStack.length > 0) {
                setViewStack(searchOriginStack);
                setSearchOriginStack(null);
            } else {
                setViewStack([{ view: 'home' }]);
                setSearchOriginStack(null);
            }
        } else {
            // If we are currently on search/map page, remember the origin!
            if (isSearchOrMapPage(currentView)) {
                const origin = [...viewStack];
                setSearchOriginStack(origin);
                setViewStack([...origin, { view }]);
            } else if (searchOriginStack && searchOriginStack.length > 0) {
                // We transitioned from a search/map page before, preserve that origin!
                setViewStack([...searchOriginStack, { view }]);
            } else {
                // Normal fallback
                setViewStack([{ view }]);
                setSearchOriginStack(null);
            }
        }

        setIsNavVisible(true);
    };

    const handleLogout = async () => {
        try {
            const keysToRemove = [];
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key && (key.startsWith('fetchError_') || key.startsWith('shield_') || (session?.user?.id && key === `appData_${session.user.id}`))) {
                    keysToRemove.push(key);
                }
            }
            keysToRemove.forEach(k => localStorage.removeItem(k));
        } catch(e) {
            console.error('Error clearing localStorage on logout:', e);
        }

        // Hard reset all fetch locks to ensure next login starts clean
        initialFetchDoneRef.current = false;
        isFetchingRef.current = false;
        lastFetchTimeRef.current = 0;
        emergencyBrakeActiveRef.current = false;
        recentFetchesRef.current = [];

        resetExplorerHomeState();
        resetNotificationsState();

        await unregisterPushToken(session?.user?.id || userProfile?.id);
        await supabase.auth.signOut();
        setSession(null);
        setUserProfile(null);
        setSelectedRole(null);
        setTours([]);
        setPartners([]);
        setBookings([]);
        setFavorites([]);
        setWishlists([]);
        setNotifications([]);
        setMessagesCache([]);
        setRootView('home');
    };

    const handleToggleFavorite = async (itemId: string, type: 'tour' | 'spot') => {
        if (!userProfile) return;
        const exists = favorites.find(f => f.item_id === itemId && f.item_type === type);
        if (exists) {
            const wishlistId = exists.wishlist_id;
            await supabase.from('favorites').delete().eq('id', exists.id);
            const updatedFavorites = favorites.filter(f => f.id !== exists.id);
            setFavorites(updatedFavorites);
            toast('Removed from Favorites');

            // Persist to cache
            const cacheKey = `appData_${userProfile.id}`;
            const cachedDataStr = localStorage.getItem(cacheKey);
            if (cachedDataStr) {
                const appData = JSON.parse(cachedDataStr);
                appData.favorites = updatedFavorites;
                safeSetItem(cacheKey, JSON.stringify(appData));
            }
            if (wishlistId) {
                const remainingItemsInThisList = updatedFavorites.filter(f => f.wishlist_id === wishlistId);
                const newCount = remainingItemsInThisList.length;
                let newCover: string | null = null;
                if (newCount > 0) {
                    const firstItem = remainingItemsInThisList[0];
                    const source = firstItem.item_type === 'tour'
                        ? tours.find(t => t.id === firstItem.item_id)
                        : partners.find(p => p.id === firstItem.item_id);
                    newCover = source?.image || null;
                }
                await supabase.from('wishlists').update({ item_count: newCount, cover_image: newCover }).eq('id', wishlistId);
                setWishlists(prev => prev.map(w => w.id === wishlistId ? { ...w, item_count: newCount, cover_image: newCover } : w));
            }
        } else {
            const item = type === 'tour' ? tours.find(t => t.id === itemId) : partners.find(p => p.id === itemId);
            setWishlistItem({ id: itemId, type, image: item?.image });
            setIsWishlistModalOpen(true);
        }
    };

    const handleAddToNewList = async (name: string) => {
        if (!userProfile || !wishlistItem) return;
        
        console.log("Creating new wishlist:", name, "for item:", wishlistItem.id);
        const coverImage = await uploadImageToSupabase(wishlistItem.image || '');

        const { data: list, error } = await supabase.from('wishlists').insert({
            user_id: userProfile.id,
            name,
            cover_image: coverImage,
            item_count: 1
        }).select().single();
        
        if (error) {
            console.error("Error creating wishlist:", error);
            return;
        }

        if (list) {
            console.log("Wishlist created:", list.id);
            setWishlists(prev => {
                const next = [...prev, list];
                const cacheKey = `appData_${userProfile.id}`;
                const cachedDataStr = localStorage.getItem(cacheKey);
                if (cachedDataStr) {
                    const appData = JSON.parse(cachedDataStr);
                    appData.wishlists = next;
                    safeSetItem(cacheKey, JSON.stringify(appData));
                }
                return next;
            });
            await handleAddToExistingList(list.id);
        }
    };

    const uploadImageToSupabase = async (base64Image: string): Promise<string | null> => {
        if (!base64Image?.startsWith('data:image')) return base64Image;
        
        try {
            const base64ToBlob = (base64: string) => {
                const parts = base64.split(';base64,');
                const contentType = parts[0].split(':')[1];
                const raw = window.atob(parts[1]);
                const rawLength = raw.length;
                const uInt8Array = new Uint8Array(rawLength);
                for (let i = 0; i < rawLength; ++i) {
                    uInt8Array[i] = raw.charCodeAt(i);
                }
                return new Blob([uInt8Array], { type: contentType });
            };

            let blob = base64ToBlob(base64Image);
            
            // Validate and resize large images before uploading
            try {
                const { processImageForUpload } = await import('./services/imageUtils');
                blob = await processImageForUpload(blob);
            } catch (e) {
                console.error("Failed to load or apply imageUtils during upload", e);
            }

            const fileName = `${userProfile?.id || 'anonymous'}/${Date.now()}.jpg`;
            
            const { data: uploadData, error: uploadError } = await supabase.storage
                .from('images')
                .upload(fileName, blob);

            if (uploadError) throw uploadError;

            const { data: urlData } = supabase.storage.from('images').getPublicUrl(fileName);
            console.log("Uploaded image to:", urlData.publicUrl);
            return urlData.publicUrl;
        } catch (e) {
            console.error("Error uploading image:", e);
            return null;
        }
    };

    const handleAddToExistingList = async (wishlistId: string) => {
        if (!userProfile || !wishlistItem) return;
        
        console.log("Adding item", wishlistItem.id, "to wishlist", wishlistId);
        
        // Prevent duplicates within the same wishlist
        if (favorites.some(f => f.item_id === wishlistItem.id && f.wishlist_id === wishlistId)) {
            console.warn("Item already exists in this wishlist");
            toast.info("Already in this collection");
            setIsWishlistModalOpen(false);
            setWishlistItem(null);
            return;
        }
        
        const coverImage = await uploadImageToSupabase(wishlistItem.image || '');

        // Construct payload based on database constraints
        const favoritePayload: any = {
            user_id: userProfile.id,
            item_type: wishlistItem.type,
            wishlist_id: wishlistId,
            item_id: wishlistItem.id // Required by database schema
        };

        if (wishlistItem.type === 'tour') {
            favoritePayload.tour_id = wishlistItem.id;
        } else {
            favoritePayload.spot_id = wishlistItem.id;
        }

        const { data: fav, error } = await supabase.from('favorites').insert(favoritePayload).select().single();
        
        if (error) {
            console.error("Error adding to wishlist:", error);
            return;
        }

        if (fav) {
            console.log("Item added to favorites:", fav.id);
            const updatedFavs = [...favorites, fav];
            setFavorites(updatedFavs);
            toast.success('Saved to Favorites');

            // Persist to cache
            const cacheKey = `appData_${userProfile.id}`;
            const cachedDataStr = localStorage.getItem(cacheKey);
            if (cachedDataStr) {
                const appData = JSON.parse(cachedDataStr);
                appData.favorites = updatedFavs;
                safeSetItem(cacheKey, JSON.stringify(appData));
            }
            const newCount = updatedFavs.filter(f => f.wishlist_id === wishlistId).length;
            
            // Only update cover_image if it's the first item
            const updatePayload: any = { item_count: newCount };
            if (newCount === 1 && coverImage) {
                updatePayload.cover_image = coverImage;
            }
            
            console.log("Updating wishlist with payload:", updatePayload);
            await supabase.from('wishlists').update(updatePayload).eq('id', wishlistId);
            setWishlists(prev => {
                const next = prev.map(w => w.id === wishlistId ? { ...w, item_count: newCount, cover_image: (newCount === 1 && coverImage) ? coverImage : w.cover_image } : w);
                const cacheKey = `appData_${userProfile.id}`;
                const cachedDataStr = localStorage.getItem(cacheKey);
                if (cachedDataStr) {
                    const appData = JSON.parse(cachedDataStr);
                    appData.wishlists = next;
                    safeSetItem(cacheKey, JSON.stringify(appData));
                }
                return next;
            });
        }
        setIsWishlistModalOpen(false);
        setWishlistItem(null);
    };

    const handleDeleteWishlist = async (wishlistId: string) => {
        if (!userProfile) return;

        // Optimistic update
        const previousWishlists = [...wishlists];
        const previousFavorites = [...favorites];

        setWishlists(prev => prev.filter(w => w.id !== wishlistId));
        setFavorites(prev => prev.filter(f => f.wishlist_id !== wishlistId));

        // Delete associated favorites first
        await supabase.from('favorites').delete().eq('wishlist_id', wishlistId);
        const { error } = await supabase.from('wishlists').delete().eq('id', wishlistId);

        if (error) {
            console.error('Error deleting wishlist:', error);
            setWishlists(previousWishlists);
            setFavorites(previousFavorites);
        }
    };

    const handleInitiateBooking = (tourId: string) => {
        const tour = tours.find(t => t.id === tourId);
        if (tour) {
            setTourToBook(tour);
            setIsBotVisible(false); // Hide bot during booking
            // Using the new high-optimized BookingWizard for all bookings to ensure premium UI
            pushView('booking_flow', tourId);
        } else {
            const spot = partners.find(p => p.id === tourId);
            if (spot) {
                const convertedTour = {
                    id: spot.id,
                    title: spot.name,
                    name: spot.name,
                    image: spot.image,
                    price: spot.priceRange || 0,
                    pricePerNight: spot.pricePerNight,
                    category: spot.businessType === 'Food & Drink' || spot.category === 'Dining' || spot.category === 'Cafes' ? 'Dining' : 'Stays',
                    type: spot.businessType === 'Food & Drink' || spot.category === 'Dining' || spot.category === 'Cafes' ? 'food' : 'stay',
                    propertyType: spot.businessType === 'Food & Drink' ? 'Restaurant' : 'Hotel',
                    maxParticipants: spot.maxGuests || 10,
                    max_participants: spot.maxGuests || 10,
                    guideId: spot.ownerId,
                    guide_id: spot.ownerId,
                    instant_book: spot.instantBooking || false,
                    instantBooking: spot.instantBooking || false,
                    rating: spot.rating,
                    reviewCount: spot.reviewsCount || spot.reviewCount || 0,
                    cancellation_policy: 'Flexible',
                    availability_start: '14:00',
                    availability_end: '12:00',
                    isSpot: true,
                    meetingPoint: spot.location || '',
                    blocked_dates: spot.blocked_dates || [],
                    booking_policy: spot.booking_policy || 'request',
                    booking_protocol: spot.booking_policy === 'instant' ? 'Instant Book' : 'Request to Book'
                };
                setTourToBook(convertedTour);
                setIsBotVisible(false);
                pushView('booking_flow', tourId);
            }
        }
    };

    const handlePaymentComplete = async (wizardData?: any) => {
        if (!tourToBook || !userProfile) return;

        const tempId = 'temp-' + Date.now();

        // Use the freshest possible version of the listing from state, in case background sync updated it
        const currentTourInfo = tourToBook.isSpot ? partners.find(p => p.id === tourToBook.id) : tours.find(t => t.id === tourToBook.id);
        const refTour = currentTourInfo || tourToBook;

        console.log("DEBUG [Booking] - Listing Protocol:", (refTour as any).booking_protocol || (refTour as any).booking_policy);
        
        // Task 2: Global Protocol Check
        let finalStatus = 'CONFIRMED';
        
        // Ensure that if 'request' is explicitly set, it overrides any leftover default 'instant_booking=true' in DB
        if ((refTour as any).booking_policy === 'request' || 
            (refTour as any).booking_protocol === 'Request to Book' || 
            (refTour as any).instant_booking === false) {
            finalStatus = 'PENDING';
        }
        
        const bookingStatus = finalStatus;
        const isInstant = bookingStatus === 'CONFIRMED';

        const optimisticBooking: Booking = {
            id: tempId,
            tourId: tourToBook.isSpot ? undefined : tourToBook.id,
            businessSpotId: tourToBook.isSpot ? tourToBook.id : undefined,
            guideId: tourToBook.guideId,
            title: tourToBook.title,
            date: wizardData?.date || new Date(Date.now() + 86400000).toISOString().split('T')[0],
            time: wizardData?.time || '12:00',
            guests: wizardData?.guests || 1,
            amount: wizardData?.total_price || tourToBook.price,
            status: bookingStatus as any,
            image: tourToBook.image,
            meetingPoint: tourToBook.meetingPoint,
            user_id: userProfile.id
        };
        
        console.log("DEBUG [Booking] - Payload being sent:", {
            p_user_id: userProfile.id,
            p_tour_id: tourToBook.isSpot ? null : tourToBook.id,
            p_business_spot_id: tourToBook.isSpot ? tourToBook.id : null,
            p_guide_id: tourToBook.guideId,
            p_title: tourToBook.title,
            p_date: optimisticBooking.date,
            p_end_date: wizardData?.end_date || null,
            p_time: optimisticBooking.time,
            p_guests: optimisticBooking.guests,
            p_amount: optimisticBooking.amount,
            p_status: bookingStatus,
            p_image: tourToBook.image,
            p_meeting_point: tourToBook.meetingPoint,
            p_notes: wizardData?.message || '',
            p_dietary: wizardData?.dietary || []
        });
        
        console.log("DEBUG [Booking] - Current Local Cache for Bookings before update:", bookings);

        setBookings(prev => [...prev, optimisticBooking]);

        if (!tourToBook.isSpot) {
            setTours(prev => prev.map(t =>
                t.id === tourToBook.id
                    ? { ...t, bookedCount: (t.bookedCount || 0) + (wizardData?.guests || 1) }
                    : t
            ));
        }

        setIsPaymentModalOpen(false);

        const amount = Number(optimisticBooking.amount);
        const safeAmount = isNaN(amount) ? 0 : amount;

        let insertResponse = await supabase.rpc('book_tour', {
            p_user_id: userProfile.id,
            p_tour_id: tourToBook.isSpot ? null : tourToBook.id,
            p_business_spot_id: tourToBook.isSpot ? tourToBook.id : null,
            p_guide_id: tourToBook.guideId || null,
            p_title: tourToBook.title || 'Untitled',
            p_date: optimisticBooking.date,
            p_end_date: wizardData?.end_date || null,
            p_time: optimisticBooking.time || '10:00',
            p_guests: Number(optimisticBooking.guests) || 1,
            p_amount: safeAmount,
            p_status: bookingStatus,
            p_image: tourToBook.image || null,
            p_meeting_point: tourToBook.meetingPoint || null,
            p_notes: wizardData?.message || '',
            p_dietary: wizardData?.dietary || []
        });

        // Fallback to direct insert if RPC fails (e.g. signature mismatch or missing function)
        if (insertResponse.error) {
            console.warn('Booking RPC Error, falling back to direct insert:', insertResponse.error);
            insertResponse = await supabase.from('bookings').insert({
                user_id: userProfile.id,
                tour_id: tourToBook.isSpot ? null : tourToBook.id,
                business_spot_id: tourToBook.isSpot ? tourToBook.id : null,
                guide_id: tourToBook.guideId || null,
                title: tourToBook.title || 'Untitled',
                date: optimisticBooking.date,
                end_date: wizardData?.end_date || null,
                time: optimisticBooking.time || '10:00',
                guests: Number(optimisticBooking.guests) || 1,
                amount: safeAmount,
                status: bookingStatus,
                image: tourToBook.image || null,
                meeting_point: tourToBook.meetingPoint || null,
                notes: wizardData?.message || '',
                dietary: wizardData?.dietary || []
            }).select().single();
        }

        console.log("DEBUG [Booking] - Supabase Response:", insertResponse);
        const { data, error } = insertResponse;

        if (error) {
            console.error('Booking RPC Error:', error);
            toast.error('Booking failed', { description: 'Please try again.' });
            setBookings(prev => prev.filter(b => b.id !== tempId));
            // Only refetch bookings, not all tables
            console.log('Skipping BookingError fetch');
        } else {
            console.log("Booking successful, data:", data);
            const successMsg = isInstant ? 'Booking Confirmed!' : 'Booking Request Sent! Awaiting host approval.';
            toast.success(successMsg, { description: isInstant ? 'Your booking is confirmed.' : 'The host will review your request.' });
            
            // Send notification to the explorer as well
            const explorerNotifTitle = isInstant ? 'Booking Confirmed!' : 'Request Sent';
            const explorerNotifMessage = isInstant
                ? `Your booking for "${tourToBook.title}" is confirmed.`
                : `"${tourToBook.title}" — awaiting host confirmation.`;

            // Surgical Cache Append
            const newBooking = { ...optimisticBooking, id: data.id };
            setBookings(prev => [newBooking, ...prev.filter(b => b.id !== tempId)]);
            
            // Update appData cache immediately
            const cacheKey = `appData_${userProfile.id}`;
            const cachedDataStr = localStorage.getItem(cacheKey);

            // Create new notification object
            const newNotif = {
                id: `temp_notif_${Date.now()}`,
                user_id: userProfile.id,
                title: explorerNotifTitle,
                message: explorerNotifMessage,
                type: 'booking',
                is_read: false,
                sender_name: 'Gezi',
                sender_id: 'system',
                tour_id: tourToBook.id,
                booking_id: data.id,
                created_at: new Date().toISOString()
            };

            if (cachedDataStr) {
                try {
                    const appData = JSON.parse(cachedDataStr);
                    appData.bookings = [newBooking, ...(appData.bookings || []).filter((b: any) => b.id !== tempId && b.id !== data.id)].slice(0, 50);
                    
                    appData.notifs = [newNotif, ...(appData.notifs || [])].slice(0, 50);
                    
                    safeSetItem(cacheKey, JSON.stringify(appData));
                    stealth.log(`[Booking] Surgical cache update successful for ${data.id}`);
                } catch (e) {
                    console.error("Failed to surgically update cache:", e);
                }
            }
            
            // Also fetch notifs to populate the Notifications tab immediately
            setNotifications(prev => [newNotif, ...prev]);

            // Determine if it is a Stay
            const isStay = tourToBook.category === 'Boutique Stay' || tourToBook.category === 'Hotel' || tourToBook.category === 'hotel' || tourToBook.isSpot === true && (tourToBook.type === 'stay' || tourToBook.category === 'Stays');

            // Send notification to the guide/host (concise canonical copy, localized per recipient)
            const notifTitle = isInstant ? 'New Confirmed Booking' : 'New Booking Request';
            let notifMessage = '';
            let nights = 1;

            if (isStay && optimisticBooking.end_date) {
                const end = new Date(optimisticBooking.end_date);
                const start = new Date(optimisticBooking.date);
                nights = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
                notifMessage = `New Stay Request: ${userProfile.full_name} for ${nights} nights (${optimisticBooking.date} - ${optimisticBooking.end_date}).`;
            } else {
                notifMessage = `${userProfile.full_name} • "${tourToBook.title}" (${optimisticBooking.date}, ${optimisticBooking.time})`;
            }

            // Post to Server for Telegram Webhook
            try {
               await fetch('/api/booking-webhook', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                     property_name: tourToBook.title,
                     guest_name: userProfile.full_name,
                     check_in: optimisticBooking.date,
                     check_out: optimisticBooking.end_date || optimisticBooking.date,
                     total_nights: isStay ? nights : 1,
                     is_stay: isStay,
                     time: optimisticBooking.time
                  })
               });
            } catch (err) {
               console.error("Failed to post booking webhook", err);
            }

            await supabase.from('notifications').insert({
                user_id: tourToBook.guideId,
                title: notifTitle,
                message: notifMessage,
                type: 'booking',
                is_read: false,
                sender_name: userProfile.full_name,
                sender_avatar: userProfile.avatar_url,
                sender_id: userProfile.id,
                tour_id: tourToBook.id,
                booking_id: data.id
            });

            await supabase.from('notifications').insert({
                user_id: userProfile.id,
                title: explorerNotifTitle,
                message: explorerNotifMessage,
                type: 'booking',
                is_read: false,
                sender_name: 'Gezi',
                sender_id: 'system',
                tour_id: tourToBook.id,
                booking_id: data.id
            });

            if (wizardData) {
                popView(); // Close wizard
            }
            setTourToBook(null);
        }
    };

    const handleCancelBooking = async (bookingId: string) => {
        if (!userProfile) return;
        console.log('Attempting to cancel booking via RPC:', bookingId);

        const booking = bookings.find(b => b.id === bookingId);
        if (!booking) {
            console.error('Booking not found in state:', bookingId);
            return;
        }

        const previousBookings = [...bookings];
        const previousTours = [...tours];

        // Optimistic update: keep row with CANCELLED status so UI/notifications know it was cancelled
        setBookings(prev => prev.map(b => String(b.id) === String(bookingId) ? { ...b, status: 'CANCELLED' } : b));

        if (booking.tourId) {
            setTours(prev => prev.map(t =>
                t.id === booking.tourId
                    ? { ...t, bookedCount: Math.max(0, (t.bookedCount || 0) - (booking.guests || 1)) }
                    : t
            ));
        }

        // Try to update via RPC first to handle booked counts atomicity
        const { error: rpcError } = await supabase.rpc('cancel_booking', {
            p_booking_id: bookingId
        });

        // Always issue a direct update to double-guarantee that status is set to CANCELLED in the database 
        // regardless of RPC schema variations or PL/pgSQL metadata sync states
        const { error: directError } = await supabase
            .from('bookings')
            .update({ status: 'CANCELLED' })
            .eq('id', bookingId);

        if (rpcError && directError) {
            console.error('Both RPC and direct cancellation failed:', rpcError, directError);
            toast.error('Cancellation failed', { description: 'Please try again.' });
            setBookings(previousBookings);
            setTours(previousTours);
            fetchData(userProfile.id, 0, true, 'BookingCancelRollback', ['bookings', 'tours']);
        } else {
            if (rpcError) {
                console.warn('RPC cancelled count decrement warning, but direct status update succeeded:', rpcError);
            }
            toast.success('Booking cancelled', { description: 'Your booking has been cancelled.' });
            console.log('Booking cancelled successfully (via RPC and/or direct table update)');
            
            // Add notification to host
            if (booking.guideId) {
                const { error: notifError } = await supabase.from('notifications').insert({
                    user_id: booking.guideId,
                    title: 'Booking Cancelled',
                    message: `Booking for "${booking.title}" has been cancelled by the guest.`,
                    type: 'cancellation',
                    sender_id: userProfile.id,
                    sender_name: userProfile.full_name,
                    booking_id: booking.id,
                    tour_id: booking.tourId,
                    business_spot_id: booking.businessSpotId
                });
                if (notifError) console.error('Error sending cancellation notification:', notifError);
            }

            // targeted refresh only: subset optimization
            console.log('Skipping BookingCancelSuccess fetch');
        }
    };

    const handleDeleteTour = (id: string) => {
        setTours(prev => prev.filter(t => t.id !== id));
        setBookings(prev => prev.filter(b => b.tourId !== id));
        lastFetchTimeRef.current = 0;
        localStorage.removeItem('lastFetchTime');
        if (userProfile?.id) {
            const cacheKey = `appData_${userProfile.id}`;
            const cachedStr = localStorage.getItem(cacheKey);
            if (cachedStr) {
                try {
                    const cached = JSON.parse(cachedStr);
                    if (cached && cached.tours) {
                        cached.tours = cached.tours.filter((t: any) => t.id !== id);
                        localStorage.setItem(cacheKey, JSON.stringify(cached));
                    }
                } catch (e) {
                    localStorage.removeItem(cacheKey);
                }
            }
        }
    };

    const handleAcceptBooking = async (bookingId: string) => {
        if (!userProfile) return;
        
        // Optimistic State Update
        setBookings(prev => prev.map(b => String(b.id) === String(bookingId) ? { ...b, status: 'CONFIRMED' } : b));
        
        const { error } = await supabase.from('bookings').update({ status: 'CONFIRMED' }).eq('id', bookingId);
        if (!error) {
            // Surgical Cache Update
            const cacheKey = `appData_${userProfile.id}`;
            const cachedDataStr = localStorage.getItem(cacheKey);
            if (cachedDataStr) {
                try {
                    const appData = JSON.parse(cachedDataStr);
                    appData.bookings = (appData.bookings || []).map((b: any) => 
                        String(b.id) === String(bookingId) ? { ...b, status: 'CONFIRMED' } : b
                    );
                    safeSetItem(cacheKey, JSON.stringify(appData));
                    stealth.log(`[Action] Surgical cache update for Accepted booking ${bookingId}`);
                } catch (e) {}
            }
            
            // Robust notification sending & ensure bookings state contains this accepted booking
            let booking = bookings.find(b => String(b.id) === String(bookingId));
            if (!booking) {
                const { data } = await supabase.from('bookings').select('*, profiles:user_id(full_name, avatar_url)').eq('id', bookingId).single();
                if (data) {
                    const prof = Array.isArray((data as any).profiles) ? (data as any).profiles[0] : (data as any).profiles;
                    booking = {
                        ...data,
                        tourId: (data as any).tour_id,
                        businessSpotId: (data as any).business_spot_id,
                        guideId: (data as any).guide_id,
                        user_name: prof?.full_name || 'Guest',
                        user_avatar: prof?.avatar_url,
                        status: 'CONFIRMED',
                    } as any;
                    setBookings(prev => prev.some(b => String(b.id) === String(bookingId))
                        ? prev.map(b => String(b.id) === String(bookingId) ? { ...b, status: 'CONFIRMED' } : b)
                        : [booking!, ...prev]
                    );
                }
            }

            if (booking) {
                await supabase.from('notifications').insert({
                    user_id: booking.user_id,
                    title: 'Booking Confirmed!',
                    message: `"${booking.title}" was confirmed by the host.`,
                    type: 'booking',
                    is_read: false,
                    sender_name: userProfile.full_name,
                    sender_avatar: userProfile.avatar_url,
                    sender_id: userProfile.id,
                    tour_id: booking.tourId || (booking as any).tour_id || null,
                    business_spot_id: booking.businessSpotId || (booking as any).business_spot_id || null,
                    booking_id: bookingId
                });
            }
            fetchData(userProfile.id, 0, true, 'AcceptSuccess', ['bookings', 'notifs']);
        } else {
            // Revert on error
            setBookings(prev => prev.map(b => String(b.id) === String(bookingId) ? { ...b, status: 'PENDING' } : b));
            const errorCode = error.code || (error as any).status;
            if (errorCode === '400' || errorCode === '404' || errorCode === 400 || errorCode === 404) {
                 const shieldKey = `shield_${userProfile.id}_AcceptAction`;
                 safeSetItem(shieldKey, JSON.stringify({ code: errorCode, expiry: Date.now() + 3600000 }));
            }
        }
    };

    const handleDeclineBooking = async (bookingId: string) => {
        if (!userProfile) return;
        
        const declinedBooking = bookings.find(b => String(b.id) === String(bookingId));

        // Optimistic State Update
        setBookings(prev => prev.map(b => String(b.id) === String(bookingId) ? { ...b, status: 'CANCELLED' } : b));
        if (declinedBooking?.tourId) {
            setTours(prev => prev.map(t =>
                t.id === declinedBooking.tourId
                    ? { ...t, bookedCount: Math.max(0, (t.bookedCount || 0) - (declinedBooking.guests || 1)) }
                    : t
            ));
        }

        const rpcRes = await supabase.rpc('cancel_booking', { p_booking_id: bookingId });
        const { error } = await supabase.from('bookings').update({ status: 'CANCELLED' }).eq('id', bookingId);
        if (!error || !rpcRes.error) {
            // Surgical Cache Update
            const cacheKey = `appData_${userProfile.id}`;
            const cachedDataStr = localStorage.getItem(cacheKey);
            if (cachedDataStr) {
                try {
                    const appData = JSON.parse(cachedDataStr);
                    appData.bookings = (appData.bookings || []).map((b: any) => 
                        String(b.id) === String(bookingId) ? { ...b, status: 'CANCELLED' } : b
                    );
                    safeSetItem(cacheKey, JSON.stringify(appData));
                    stealth.log(`[Action] Surgical cache update for Declined booking ${bookingId}`);
                } catch (e) {}
            }
            
            // Robust notification sending & ensure bookings state reflects CANCELLED
            let booking = bookings.find(b => String(b.id) === String(bookingId));
            if (!booking || !booking.user_id) {
                const { data } = await supabase.from('bookings').select('*, profiles:user_id(full_name, avatar_url)').eq('id', bookingId).maybeSingle();
                if (data) {
                    const prof = Array.isArray((data as any).profiles) ? (data as any).profiles[0] : (data as any).profiles;
                    booking = {
                        ...data,
                        tourId: (data as any).tour_id,
                        businessSpotId: (data as any).business_spot_id,
                        guideId: (data as any).guide_id,
                        user_name: prof?.full_name || 'Guest',
                        user_avatar: prof?.avatar_url,
                        status: 'CANCELLED',
                    } as any;
                    setBookings(prev => prev.some(b => String(b.id) === String(bookingId))
                        ? prev.map(b => String(b.id) === String(bookingId) ? { ...b, status: 'CANCELLED' } : b)
                        : [booking!, ...prev]
                    );
                }
            }

            if (booking?.user_id) {
                const { error: notifErr } = await supabase.from('notifications').insert({
                    user_id: booking.user_id,
                    title: 'Booking Declined',
                    message: `"${booking.title || 'Booking'}" was declined by the host.`,
                    type: 'booking',
                    is_read: false,
                    sender_name: userProfile.full_name,
                    sender_avatar: userProfile.avatar_url,
                    sender_id: userProfile.id,
                    tour_id: booking.tourId || (booking as any).tour_id || null,
                    business_spot_id: booking.businessSpotId || (booking as any).business_spot_id || null,
                    booking_id: bookingId
                });
                if (notifErr) {
                    console.error('[DeclineAction] Failed to insert tourist notification:', notifErr);
                }
            }
            fetchData(userProfile.id, 0, true, 'DeclineSuccess', ['bookings', 'notifs']);
        } else {
            // Revert on error
            setBookings(prev => prev.map(b => String(b.id) === String(bookingId) ? { ...b, status: 'PENDING' } : b));
            // Error Shield
            const errorCode = error.code || (error as any).status;
            if (errorCode === '400' || errorCode === '404' || errorCode === 400 || errorCode === 404) {
                const shieldKey = `shield_${userProfile.id}_DeclineAction`;
                safeSetItem(shieldKey, JSON.stringify({
                    code: errorCode,
                    expiry: Date.now() + 3600000 // 1 hour
                }));
                stealth.log(`[DeclineAction] Shield ACTIVATED for ${errorCode}. Blocking for 1h.`);
            }
        }
    };

    const handleRescheduleRequest = async (bookingId: string, proposedDate: string, proposedTime: string) => {
        if (!userProfile) return;
        
        // Respect the 2-minute surgical throttle for booking updates
        const throttleKey = `reschedule_throttle_${bookingId}`;
        const lastRequested = localStorage.getItem(throttleKey);
        const now = Date.now();
        if (lastRequested && (now - parseInt(lastRequested)) < 120000) { // 2 minutes
            const secondsLeft = Math.ceil((120000 - (now - parseInt(lastRequested))) / 1000);
            toast("Throttled", {
                description: `Please wait ${secondsLeft} seconds before requesting another change for this booking.`,
            });
            return;
        }

        // Try updating proposed_date and proposed_time, fallback to notes field if that column is missing!
        let updatePayload: any = { 
            status: 'reschedule_requested', 
            proposed_date: proposedDate,
            proposed_time: proposedTime 
        };

        const { error } = await supabase.from('bookings').update(updatePayload).eq('id', bookingId);
        
        if (error) {
            console.warn("DB update of proposed_date failed, trying fallback update", error);
            const { data: dbBooking } = await supabase.from('bookings').select('notes').eq('id', bookingId).maybeSingle();
            const previousBooking = bookings.find(b => b.id === bookingId);
            const baseNotes = dbBooking?.notes || previousBooking?.notes || '';
            const fallbackNotes = `[RESCHEDULE_REQUESTED:${proposedDate} ${proposedTime}] ` + baseNotes;
            let fallbackPayload: any = {
                notes: fallbackNotes
            };
            const fallbackResult = await supabase.from('bookings').update(fallbackPayload).eq('id', bookingId);
            if (fallbackResult.error) {
                console.error("Critical fallback update fails too:", fallbackResult.error);
                toast("Request Failed", {
                    description: "Database update error, please try again.",
                });
                return;
            }
        }

        // Save throttle
        localStorage.setItem(throttleKey, now.toString());

        // Update local memory state
        setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, status: 'reschedule_requested', proposed_date: proposedDate, proposed_time: proposedTime } : b));

        // Create alert notifications & Telegram messages
        const booking = bookings.find(b => b.id === bookingId);
        if (booking) {
            const hostId = booking.guideId || (booking as any).guide_id;
            if (hostId) {
                await supabase.from('notifications').insert({
                    user_id: hostId,
                    title: 'Reschedule Requested',
                    message: `${userProfile.full_name} is requesting to reschedule "${booking.title}" to ${proposedDate} @ ${proposedTime}.`,
                    type: 'reschedule',
                    is_read: false,
                    sender_name: userProfile.full_name,
                    sender_avatar: userProfile.avatar_url,
                    sender_id: userProfile.id,
                    booking_id: bookingId
                });
            }

            try {
                await fetch('/api/reschedule-alert', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        bookingId: bookingId,
                        title: booking.title,
                        proposedDate: proposedDate,
                        originalDate: `${booking.date} @ ${booking.time}`,
                        guestName: userProfile.full_name
                    })
                });
            } catch (telegramErr) {
                console.error("Failed to post reschedule alert to Telegram server route:", telegramErr);
            }
        }

        toast("Request Sent", {
            description: `Reschedule request has been submitted to host. Pending approval.`,
        });

        console.log('Skipping RescheduleRequestSuccess fetch');
    };

    const handleAcceptReschedule = async (bookingId: string, proposedDate: string, proposedTime: string) => {
        if (!userProfile) return;
        
        let updatePayload: any = { 
            status: 'CONFIRMED', 
            date: proposedDate,
            time: proposedTime,
            proposed_date: null,
            proposed_time: null 
        };

        const { error } = await supabase.from('bookings').update(updatePayload).eq('id', bookingId);
        if (error) {
            console.warn("DB update of accept reschedule failed, trying fallback notes parsing:", error);
            const { data: dbBooking } = await supabase.from('bookings').select('notes').eq('id', bookingId).maybeSingle();
            const previousBooking = bookings.find(b => b.id === bookingId);
            let rawNotes = dbBooking?.notes || previousBooking?.notes || '';
            let cleanedNotes = rawNotes;
            if (cleanedNotes.startsWith('[RESCHEDULE_REQUESTED:')) {
                cleanedNotes = cleanedNotes.split('] ').slice(1).join('] ');
            }
            const fallbackResult = await supabase.from('bookings').update({
                status: 'CONFIRMED',
                date: proposedDate,
                time: proposedTime,
                notes: cleanedNotes
            }).eq('id', bookingId);

            if (fallbackResult.error) {
                console.error("Critical accept fallback update failed too:", fallbackResult.error);
                return;
            }
        }

        setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, status: 'CONFIRMED', date: proposedDate, time: proposedTime, proposed_date: undefined, proposed_time: undefined } : b));

        const booking = bookings.find(b => b.id === bookingId);
        if (booking) {
            await supabase.from('notifications').insert({
                user_id: booking.user_id,
                title: 'Reschedule Approved!',
                message: `Your booking for "${booking.title}" has been rescheduled to ${proposedDate} @ ${proposedTime}.`,
                type: 'booking',
                is_read: false,
                sender_name: userProfile.full_name,
                sender_avatar: userProfile.avatar_url,
                sender_id: userProfile.id,
                booking_id: bookingId
            });
        }

        toast("Changes Saved", {
            description: `Booking reschedule request accepted.`,
        });

        console.log('Skipping AcceptRescheduleSuccess fetch');
    };

    const handleDeclineReschedule = async (bookingId: string) => {
        if (!userProfile) return;

        const { error } = await supabase.from('bookings').update({ 
            status: 'CONFIRMED',
            proposed_date: null,
            proposed_time: null 
        }).eq('id', bookingId);

        if (error) {
            console.warn("DB update of decline reschedule failed, trying fallback notes parsing:", error);
            const { data: dbBooking } = await supabase.from('bookings').select('notes').eq('id', bookingId).maybeSingle();
            const previousBooking = bookings.find(b => b.id === bookingId);
            let rawNotes = dbBooking?.notes || previousBooking?.notes || '';
            let cleanedNotes = rawNotes;
            if (cleanedNotes.startsWith('[RESCHEDULE_REQUESTED:')) {
                cleanedNotes = cleanedNotes.split('] ').slice(1).join('] ');
            }
            const fallbackResult = await supabase.from('bookings').update({
                status: 'CONFIRMED',
                notes: cleanedNotes
            }).eq('id', bookingId);

            if (fallbackResult.error) {
                console.error("Critical decline fallback update failed too:", fallbackResult.error);
                return;
            }
        }

        setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, status: 'CONFIRMED', proposed_date: undefined, proposed_time: undefined } : b));

        const booking = bookings.find(b => b.id === bookingId);
        if (booking) {
            await supabase.from('notifications').insert({
                user_id: booking.user_id,
                title: 'Reschedule Declined',
                message: `Your reschedule request for "${booking.title}" was declined by host. Original date remains.`,
                type: 'booking',
                is_read: false,
                sender_name: userProfile.full_name,
                sender_avatar: userProfile.avatar_url,
                sender_id: userProfile.id,
                booking_id: bookingId
            });
        }

        toast("Declined", {
            description: `Declined reschedule request. Booking reverted.`,
        });

        console.log('Skipping DeclineRescheduleSuccess fetch');
    };

    const markAsRead = async (id?: string) => {
        if (!userProfile?.id) return;
        const syncCache = (updated: Notification[]) => {
            try {
                const cacheKey = `appData_${userProfile.id}`;
                const cachedStr = localStorage.getItem(cacheKey);
                if (cachedStr) {
                    const appData = JSON.parse(cachedStr);
                    appData.notifications = updated.slice(0, 30);
                    safeSetItem(cacheKey, JSON.stringify(appData));
                }
            } catch (_) {}
        };

        if (id) {
            setNotifications(prev => {
                const updated = prev.map(n => n.id === id ? { ...n, is_read: true } : n);
                syncCache(updated);
                return updated;
            });
            const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id);
            if (error) console.error("Error marking notification as read:", error);
        } else {
            setNotifications(prev => {
                if (!prev.some(n => !n.is_read)) return prev;
                const updated = prev.map(n => n.is_read ? n : { ...n, is_read: true });
                syncCache(updated);
                return updated;
            });
            const { error } = await supabase
                .from('notifications')
                .update({ is_read: true })
                .eq('user_id', userProfile.id)
                .eq('is_read', false);
            if (error) console.error("Error marking all notifications as read:", error);
        }
    };

    const clearAllNotifications = async () => {
        if (!userProfile) return;
        setNotifications([]);
        const { error } = await supabase.from('notifications').delete().eq('user_id', userProfile.id);
        if (error) console.error("Error clearing notifications:", error);
    };

    const handleUpdateBookingStatus = async (bookingId: string, status: BookingStatus) => {
        try {
            const { error } = await supabase.from('bookings').update({ status: status.toUpperCase() }).eq('id', bookingId);
            if (error) throw error;
            setBookings(prev => prev.map(b => String(b.id) === String(bookingId) ? { ...b, status: status.toUpperCase() as BookingStatus } : b));
        } catch (e) {
            console.error("Error updating booking status:", e);
        }
    };

    const handleNotificationAction = async (n: Notification) => {
        if (!n.is_read) {
            markAsRead(n.id);
        }
        if (n.type === 'booking' || n.type === 'reschedule') {
            if (n.booking_id) {
                let mapped: Booking | undefined = bookings.find(b => String(b.id) === String(n.booking_id));

                if (!mapped) {
                    const { data, error } = await supabase
                        .from('bookings')
                        .select('*, profiles:user_id(full_name, avatar_url)')
                        .eq('id', n.booking_id)
                        .maybeSingle();

                    if (!error && data) {
                        mapped = parseBookingReschedule({
                            ...data,
                            tourId: (data as any).tour_id,
                            businessSpotId: (data as any).business_spot_id,
                            guideId: (data as any).guide_id,
                            user_name: (Array.isArray(data.profiles) ? data.profiles[0]?.full_name : data.profiles?.full_name) || 'Guest',
                            user_avatar: (Array.isArray(data.profiles) ? data.profiles[0]?.avatar_url : data.profiles?.avatar_url)
                        });
                        setBookings(prev => prev.some(b => String(b.id) === String(mapped!.id)) ? prev : [mapped!, ...prev]);
                    }
                }

                if (mapped) {
                    if (mapped.user_id === userProfile.id) {
                        if (['CONFIRMED', 'PAID', 'PENDING', 'REQUESTED', 'reschedule_requested'].includes(mapped.status)) {
                            pushView('booking_voucher', mapped);
                        } else {
                            pushView('booking_ticket', mapped);
                        }
                    } else {
                        pushView('reservation_detail', mapped);
                    }
                    return;
                }
            }
        }

        if (n.type === 'message' && n.sender_id) {
            pushView('chat', n.sender_id);
        }

        if (n.type === 'system' && n.title.includes('Report')) {
            setAdminInitialSection('reports');
            setRootView('admin');
        }
    };

    if (loading) return <PleasantLoader />;

    if (!isSupabaseConfigured || error) {
        return (
            <div className="fixed inset-0 z-[10000] bg-[#080808] flex flex-col items-center justify-center p-6 text-center">
                <div className="size-20 bg-primary/10 rounded-full flex items-center justify-center mb-6">
                    <span className="material-symbols-outlined text-primary text-4xl">{!isSupabaseConfigured ? 'settings' : 'error'}</span>
                </div>
                <h2 className="text-xl font-bold text-white mb-2">
                    {!isSupabaseConfigured ? 'Supabase Setup Required' : 'Connection Error'}
                </h2>
                <p className="text-zinc-400 text-sm max-w-md mb-8">
                    {!isSupabaseConfigured 
                        ? "Your Supabase API key is missing or invalid. Please provide a valid 'Anon Key' starting with 'eyJ' in the project settings."
                        : (error === "{}" ? "An unknown network error occurred. This often happens when the Supabase project is paused or the API key is invalid." : error)
                    }
                </p>
                
                <div className="flex flex-col gap-3 w-full max-w-xs">
                    {!isSupabaseConfigured ? (
                        <div className="p-4 bg-white/5 rounded-2xl border border-white/5 text-left mb-4">
                            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">How to fix:</p>
                            <ol className="text-[10px] text-zinc-400 space-y-2 list-decimal pl-4">
                                <li>Go to your Supabase Dashboard</li>
                                <li>Navigate to Project Settings &gt; API</li>
                                <li>Copy the <span className="text-white font-bold">anon public</span> key</li>
                                <li>Add it as <span className="text-white font-bold">VITE_SUPABASE_ANON_KEY</span> in Settings &gt; Secrets</li>
                            </ol>
                        </div>
                    ) : (
                        <>
                            <button 
                                onClick={() => session?.user?.id && fetchData(session.user.id, 0, true)}
                                className="h-12 bg-primary text-white rounded-xl font-bold hover:opacity-90 transition-opacity"
                            >
                                Try Again
                            </button>
                            <button 
                                onClick={handleLogout}
                                className="h-12 bg-white/5 text-white rounded-xl font-bold hover:bg-white/10 transition-colors"
                            >
                                Sign Out
                            </button>
                        </>
                    )}
                </div>

                <div className="mt-12 p-4 bg-zinc-900/50 rounded-2xl border border-white/5 text-left w-full max-w-md">
                    <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">Debug Info</p>
                    <p className="text-[10px] font-mono text-zinc-400 break-all">
                        URL: { (supabase as any).supabaseUrl }<br/>
                        Key Format: { isSupabaseConfigured ? 'Valid JWT' : 'Invalid (Starts with ' + (supabaseKey?.substring(0, 15) || 'None') + '...)' }
                    </p>
                </div>
            </div>
        );
    }

    if (!session || !userProfile || !userProfile.role) {
        return (
            <Onboarding
                role={selectedRole}
                session={session}
                onSelectRole={setSelectedRole}
                onRegister={() => {
                    if (session?.user?.id) {
                        fetchData(session.user.id, 0, true).catch(console.error);
                    }
                }}
            />
        );
    }

        if (userProfile.role === UserRole.DRIVER && appMode !== 'exploring') {
            if (userProfile.driver_type === 'company' || userProfile.business_category === 'Transport Company') {
                return <TransportCompanyDashboard profileName={userProfile.full_name} userAvatar={userProfile.avatar_url} onLogout={handleLogout} />;
            }

            if (currentView === 'onboarding') return <DriverOnboarding userId={userProfile.id} onComplete={() => setRootView('home')} />;
            switch (currentView) {
                case 'create_listing': return <CreateDriverListing onBack={popView} onPublish={async () => {
                    if (userProfile && userProfile.role !== UserRole.DRIVER) {
                        try {
                            const updates = {
                                role: UserRole.DRIVER,
                                driver_type: 'individual',
                                updated_at: new Date().toISOString()
                            };
                            
                            // 1. Update profiles table
                            const { error: profileError } = await supabase.from('profiles').upsert(
                                { id: userProfile.id, ...updates },
                                { onConflict: 'id' }
                            );
                            if (profileError) throw profileError;

                            // 2. Ensure driver_profiles exists
                            const { data: exists } = await supabase.from('driver_profiles').select('id').eq('id', userProfile.id).maybeSingle();
                            if (!exists) {
                                await supabase.from('driver_profiles').insert({ id: userProfile.id, is_active: false });
                            }

                            // 3. Update local user profile state and trigger routing updates
                            setUserProfile(prev => prev ? { ...prev, role: UserRole.DRIVER, driver_type: 'individual' } : null);
                            setAppMode('hosting');
                            setRootView('home');
                            fetchData(userProfile.id, 0, true, 'ProfileRoleUpgrade', ['profile']);
                        } catch (err) {
                            console.error("Error upgrading role to driver on publish:", err);
                        }
                    }
                    localStorage.setItem(`onboarding_completed_${userProfile.id}`, 'true');
                    popView();
                }} userId={userProfile.id} />;
                default: return <DriverDashboard 
                    profileName={userProfile.full_name} 
                    driverId={userProfile.id} 
                    userAvatar={userProfile.avatar_url} 
                    onLogout={handleLogout} 
                    onCreateListing={() => pushView('create_listing')} 
                    onViewListing={(listing) => pushView('transport_detail', { transportListingId: listing.id, title: listing.title, image: listing.photos?.[0], amount: listing.pricing.base_price, meetingPoint: 'Tbilisi Airport' })} 
                    appMode={appMode} 
                    setAppMode={setAppMode} 
                    setRootView={setRootView} 
                    onPersonalInfoClick={() => pushView('personal_info')} 
                    onSecurityClick={() => pushView('security')} 
                    onPaymentsClick={() => pushView('payments')} 
                    onRefresh={async (backgroundOnly?: boolean) => { await fetchData(userProfile.id, 0, !backgroundOnly, 'DriverRefresh', backgroundOnly ? ['bookings', 'notifs', 'unread'] : undefined); }} 
                    bookings={bookings}
                    notifications={notifications}
                    tours={tours}
                    reviews={allReviews}
                    onNavigate={pushView}
                />;
            }
        }

    if (userProfile.role === UserRole.BUSINESS_PARTNER && userProfile.business_category === 'Transport Company') {
        return <TransportCompanyDashboard profileName={userProfile.full_name} userAvatar={userProfile.avatar_url} onLogout={handleLogout} />;
    }

    const renderContent = () => {
        // Robust null check for userProfile within the function
        if (!userProfile) return null;

    const isStackedView = viewStack.length > 1;
        const overlayViews = ['reservation_detail'];
        let targetView = currentView;
        let targetData = viewData;

        if (targetView === 'booking_voucher' || targetView === 'booking_ticket') {
            const currentBookingId = targetData?.id;
            if (currentBookingId) {
                const updatedBooking = bookings.find(b => b.id === currentBookingId);
                if (updatedBooking) {
                    targetData = updatedBooking;
                }
            }
        }

        if (overlayViews.includes(currentView)) {
            const backgroundView = [...viewStack].reverse().find(v => !overlayViews.includes(v.view));
            if (backgroundView) {
                targetView = backgroundView.view;
                targetData = backgroundView.data;
            }
        }

        if (targetView === 'profile') {
            const onboardingCompleted = (() => {
                if (!userProfile) return true;
                if (userProfile.role === UserRole.EXPLORER || userProfile.role === UserRole.ADMIN) return true;
                
                const storedStatus = localStorage.getItem(`onboarding_completed_${userProfile.id}`);
                if (storedStatus === 'true') return true;
                if (storedStatus === 'false') return false;

                if (userProfile.role === UserRole.SOMMELIER) {
                    return tours.some(t => t.guideId === userProfile.id && (t.category === 'Food & Wine' || t.category === 'Wine Tasting' || t.types?.includes('Wine Tasting')));
                }
                if (userProfile.role === UserRole.GASTRO_GUIDE) {
                    return tours.some(t => t.guideId === userProfile.id && (t.category === 'Food & Drink' || t.category === 'Gastro Tour'));
                }
                if (userProfile.role === UserRole.LOCAL_EXPERT) {
                    return tours.some(t => t.guideId === userProfile.id);
                }
                if (userProfile.role === UserRole.BUSINESS_PARTNER) {
                    return partners.some(p => p.ownerId === userProfile.id);
                }
                
                return true;
            })();

            return <ProfileView 
                role={userProfile.role} 
                profileName={userProfile.full_name} 
                userAvatar={userProfile.avatar_url} 
                currentUserId={userProfile.id} 
                onProfileUpdate={() => fetchData(userProfile.id, 0, true, 'ProfileAvatarUpdate', ['profile'])} 
                onPersonalInfoClick={() => pushView('personal_info')} 
                onPaymentsClick={() => pushView('payments')} 
                onSecurityClick={() => pushView('security')} 
                onSignOut={handleLogout} 
                isDarkMode={isDarkMode} 
                toggleTheme={handleThemeToggle} 
                notifications={notifications} 
                onNotificationsClick={() => pushView('notifications')} 
                onEnterAdminMode={() => setRootView('admin')} 
                onBack={isStackedView ? popView : undefined} 
                appMode={appMode} 
                setAppMode={setAppMode} 
                setRootView={setRootView} 
                isAdmin={userProfile?.is_admin} 
                onUpgradeRole={(newRole) => {
                    setUserProfile(prev => prev ? { ...prev, role: newRole } : null);
                    setAppMode('hosting');
                    setRootView('home');
                    if (newRole === UserRole.SOMMELIER) {
                        pushView('create_wine');
                    } else if (newRole === UserRole.GASTRO_GUIDE) {
                        pushView('create_gastro');
                    } else if (newRole === UserRole.LOCAL_EXPERT) {
                        pushView('create_tour');
                    } else if (newRole === UserRole.DRIVER) {
                        pushView('create_listing');
                    } else if (newRole === UserRole.BUSINESS_PARTNER) {
                        pushView('create_listing');
                    }
                    fetchData(userProfile.id, 0, true, 'ProfileRoleUpgrade', ['profile']);
                }}
                onSommelierSelect={() => pushView('create_wine')}
                onGastroSelect={() => pushView('create_gastro')}
                onLocalExpertSelect={() => pushView('create_tour')}
                onDriverSelect={() => pushView('create_listing', { type: 'driver' })}
                onPartnerSelect={() => pushView('create_listing', { type: 'partner' })}
                onboardingCompleted={onboardingCompleted}
            />;
        }

        if (targetView === 'gastro_guide') {
            const sommelierTours = tours.filter(t => t.category === 'Food & Wine' || t.category === 'Wine Tasting' || t.types?.includes('Wine Tasting'));
            const recommendation = sommelierTours.length > 0
                ? `To truly experience these flavors, we recommend pairing this with the "${sommelierTours[0].title}" from our Sommelier Reserve.`
                : undefined;
            return <GastroGuide onBack={popView} onDiscoverPairing={() => pushView('sommelier_reserve')} onChatClick={(id) => pushView('chat', id)} recommendation={recommendation} onViewGallery={() => pushView('culinary_gallery')} onExpertClick={(id) => pushView('guide_profile', id)} />;
        }

        if (targetView === 'admin') {
            if (userProfile?.role !== 'Admin' && !userProfile?.is_admin) {
                setRootView('home');
                return null;
            }
            return <AdminDashboard profileName={userProfile.full_name} onLogout={handleLogout} onExit={() => { setRootView('home'); }} initialSection={adminInitialSection} onChatClick={(id) => pushView('chat', id)} />;
        }
        if (targetView === 'personal_info') return <PersonalInfoView onBack={popView} userProfile={userProfile} onSave={() => fetchData(userProfile.id, 0, true, 'ProfileSave', ['profile'])} />;
        if (targetView === 'payments') return <PaymentsView onBack={popView} cards={MOCK_PAYMENT_METHODS} transactions={MOCK_TRANSACTIONS} role={userProfile.role} balance={1450.50} />;
        if (targetView === 'security') return <SecurityView onBack={popView} />;
        if (targetView === 'create_listing') {
            if (userProfile.role === UserRole.BUSINESS_PARTNER || targetData?.type === 'partner') {
                return <CreateBusinessListingWizard 
                    onClose={popView} 
                    onSave={async (savedSpot) => {
                        lastFetchTimeRef.current = 0;
                        localStorage.removeItem('lastFetchTime');
                        if (savedSpot) updatePartnerLocally(savedSpot.id, savedSpot);
                        await fetchData(userProfile.id, 0, true, 'PartnerSaveListing', ['spots']);
                    }}
                    onSuccess={async (savedSpot) => { 
                        lastFetchTimeRef.current = 0;
                        localStorage.removeItem('lastFetchTime');
                        localStorage.setItem(`onboarding_completed_${userProfile.id}`, 'true');
                        if (savedSpot) updatePartnerLocally(savedSpot.id, savedSpot);
                        await fetchData(userProfile.id, 0, true, 'PartnerSaveListing', ['spots']);

                        if (userProfile.role !== UserRole.BUSINESS_PARTNER) {
                            try {
                                await supabase
                                    .from('profiles')
                                    .update({ 
                                        role: UserRole.BUSINESS_PARTNER,
                                        business_category: 'Other',
                                        updated_at: new Date().toISOString()
                                    })
                                    .eq('id', userProfile.id);
                            } catch (err) {
                                console.error('Failed to update business partner role:', err);
                            }
                            setUserProfile(prev => prev ? { ...prev, role: UserRole.BUSINESS_PARTNER } : null);
                            setAppMode('hosting');
                            setRootView('home');
                            setViewStack([{ view: 'home' }]);
                            fetchData(userProfile.id, 0, true, 'ProfileRoleUpgrade', ['profile']);
                        } else {
                            popView(); 
                            pushView('listings');
                        }
                    }} 
                    userProfile={userProfile} 
                    existingListing={targetData?.id ? targetData : undefined} 
                />;
            }
            return <CreateDriverListing onBack={popView} onPublish={async () => {
                if (userProfile && userProfile.role !== UserRole.DRIVER) {
                    try {
                        const updates = {
                            role: UserRole.DRIVER,
                            driver_type: 'individual',
                            updated_at: new Date().toISOString()
                        };
                        
                        // 1. Update profiles table
                        const { error: profileError } = await supabase.from('profiles').upsert(
                            { id: userProfile.id, ...updates },
                            { onConflict: 'id' }
                        );
                        if (profileError) throw profileError;

                        // 2. Ensure driver_profiles exists
                        const { data: exists } = await supabase.from('driver_profiles').select('id').eq('id', userProfile.id).maybeSingle();
                        if (!exists) {
                            await supabase.from('driver_profiles').insert({ id: userProfile.id, is_active: false });
                        }

                        // 3. Update local user profile state and trigger routing updates
                        setUserProfile(prev => prev ? { ...prev, role: UserRole.DRIVER, driver_type: 'individual' } : null);
                        setAppMode('hosting');
                        setRootView('home');
                        fetchData(userProfile.id, 0, true, 'ProfileRoleUpgrade', ['profile']);
                    } catch (err) {
                        console.error("Error upgrading role to driver on publish:", err);
                    }
                }
                localStorage.setItem(`onboarding_completed_${userProfile.id}`, 'true');
                popView();
            }} userId={userProfile.id} />;
        }
        if (targetView === 'booking_voucher') {
            const tour = tours.find(t => t.id === targetData.tourId || t.id === targetData.tour_id);
            const partner = partners.find(p => p.id === targetData.businessSpotId || p.id === targetData.business_spot_id);
            const policy = targetData.cancellationDeadline || tour?.cancellationPolicy || (tour as any)?.cancellation_policy || partner?.cancellationPolicy || (partner as any)?.cancellation_policy;
            
            return <BookingVoucherView booking={targetData} cancellationPolicy={policy} onBack={popView} onChatClick={(id) => pushView('chat', id)} onCancelBooking={handleCancelBooking} onViewTicket={(b) => pushView('booking_ticket', b)} userName={userProfile?.full_name} />;
        }
        if (targetView === 'active_experience') {
            return <ActiveExperienceView booking={targetData} onFinish={async (id) => { await fetchData(userProfile.id, 0, true, 'ActiveExperienceFinish'); popView(); }} />;
        }
        if (targetView === 'notifications') return (
            <NotificationsView 
                currentUserId={userProfile.id} 
                notifications={notifications} 
                tours={tours} 
                partners={partners} 
                bookings={bookings} 
                markAsRead={markAsRead} 
                clearAll={clearAllNotifications} 
                onBack={popView} 
                onViewTour={(id) => pushView('tour_detail', id)} 
                onAction={handleNotificationAction}
                onAcceptReschedule={handleAcceptReschedule}
                onDeclineReschedule={handleDeclineReschedule}
                onAcceptBooking={handleAcceptBooking}
                onDeclineBooking={handleDeclineBooking}
            />
        );
        if (targetView === 'messages') return <MessagesListView currentUserId={userProfile.id} onChatClick={(id) => pushView('chat', id)} onBack={isStackedView ? popView : undefined} cachedConversations={messagesCache} onCacheUpdate={setMessagesCache} onRefresh={() => fetchData(userProfile.id, 0, false, 'MessagesAutoRefresh', ['messages'])} />;
        
        if (targetView === 'booking_flow') {
            const tour = tours.find(t => String(t.id) === String(targetData)) || (tourToBook && String(tourToBook.id) === String(targetData) ? tourToBook : undefined);
            if (!tour) return null;
            return (
                <BookingWizard 
                    tour={tour} 
                    userProfile={userProfile} 
                    onBack={popView} 
                    onConfirm={(data) => handlePaymentComplete(data)} 
                    bookings={bookings}
                />
            );
        }

        if (targetView === 'chat') {
            const initialProfile = messagesCache.find(c => c.other_user_id === targetData);
            return (
                <ChatView 
                    key={targetData} 
                    id={targetData} 
                    tours={tours} 
                    onBack={popView} 
                    viewerRole={userProfile.role} 
                    onMessagesRead={() => fetchUnreadMessages(userProfile.id)} 
                    onSync={() => fetchUnreadMessages(userProfile.id)}
                    initialProfile={initialProfile ? { full_name: initialProfile.other_user_name, avatar_url: initialProfile.other_user_avatar } : undefined}
                />
            );
        }

        if (targetView === 'tour_detail') {
            const tourIdStr = String(targetData?.id || targetData);
            const booking = bookings.find(b => (String(b.tourId) === tourIdStr || String(b.tour_id) === tourIdStr) && ['CONFIRMED', 'PAID', 'PENDING'].includes(String(b.status || '').toUpperCase()));
            const isAlreadyBooked = !!booking;
            console.log("Checking booking for tour:", tourIdStr, "Found:", isAlreadyBooked, "Bookings count:", bookings.length);
            if (isAlreadyBooked) console.log("Matching booking:", booking);
            const handleCancel = async () => { 
                if (booking) {
                    await handleCancelBooking(booking.id);
                }
            };

            // Recommendation for Sommelier tours
            const gastroRecommendation = "To complete this wine journey, we recommend exploring the traditional flavors of our Gastro Guide, like 'The Art of Khinkali'.";

            const tour = tours.find(t => String(t.id) === tourIdStr);
            const isSommelier = tour?.category === 'Food & Wine' || tour?.category === 'Wine Tasting' || tour?.category === 'Wine Tastings' || tour?.types?.includes('Wine Tasting') || tour?.types?.includes('Wine Tastings') || tour?.types?.includes('Cellar Tours') || tour?.types?.includes('Vineyard Walks') || tour?.guideRole === UserRole.SOMMELIER;

            if (isSommelier) {
                return <SommelierExperienceDetail 
                    id={tourIdStr} 
                    tours={tours} 
                    reviews={allReviews}
                    onBack={popView} 
                    onBook={handleInitiateBooking} 
                    onCancelBooking={handleCancelBooking}
                    currentUserId={userProfile.id} 
                    onChatClick={(id) => pushView('chat', id)} 
                    onGuideClick={(id) => pushView('guide_profile', id)}
                    favorites={favorites} 
                    userBookings={bookings}
                    onToggleFavorite={handleToggleFavorite} 
                    onUpdateTour={updateTourLocally}
                    onUpdatePartner={updatePartnerLocally}
                    onSyncTour={fetchTourSync}
                    onReviewSuccess={() => console.log('Skipping global fetch for review')}
                />;
            }

            return <TourDetail id={targetData} tours={tours} reviews={allReviews} onBack={popView} userRole={userProfile.role} currentUserId={userProfile.id} appMode={appMode} setAppMode={setAppMode} onBook={handleInitiateBooking} onCancel={handleCancel} onGuideClick={(id) => pushView('guide_profile', id)} onChatClick={(id) => pushView('chat', id)} onEditTour={(id) => pushView('create_tour', id)} onDiscoverPairing={() => pushView('gastro_guide')} recommendation={gastroRecommendation} isBooked={isAlreadyBooked} onReviewSuccess={() => console.log('Skipping global fetch for review')} favorites={favorites} onToggleFavorite={handleToggleFavorite} onUpdateTour={updateTourLocally} onUpdatePartner={updatePartnerLocally} onSyncTour={fetchTourSync} />;
        }
        if (targetView === 'guide_profile') return <HostProfileView id={targetData} tours={tours} onBack={popView} onTourClick={(id) => pushView('tour_detail', id)} onChatClick={(id) => pushView('chat', id)} />;
        if (targetView === 'partner_detail') return <PartnerDetail 
            id={targetData?.id || targetData} 
            initialData={targetData?.id ? targetData : undefined} 
            reviews={allReviews} 
            partners={partners}
            bookings={bookings}
            onBack={popView} 
            onChatClick={(id) => pushView('chat', id)} 
            onHostClick={(id) => pushView('guide_profile', id)} 
            userRole={userProfile.role} 
            currentUserId={userProfile.id} 
            userProfile={userProfile} 
            onEdit={(spot) => pushView('create_listing', spot)} 
            onReservationSuccess={(newBooking) => { 
                setBookings(prev => [newBooking, ...prev.filter(b => b.id !== newBooking.id)]);
                
                // Surgical Cache Append
                if (userProfile) {
                    const cacheKey = `appData_${userProfile.id}`;
                    const cachedDataStr = localStorage.getItem(cacheKey);
                    if (cachedDataStr) {
                        try {
                            const appData = JSON.parse(cachedDataStr);
                            appData.bookings = [newBooking, ...(appData.bookings || []).filter((b: any) => b.id !== newBooking.id)].slice(0, 50);
                            safeSetItem(cacheKey, JSON.stringify(appData));
                            stealth.log(`[PartnerDetail] Surgical cache update successful for ${newBooking.id}`);
                        } catch (e) {
                            console.error("Failed to surgically update cache:", e);
                        }
                    }
                }
                
                // Delay fetchData slightly or don't trigger it if we want maximum stability
                // For now, let's just do the surgical update and skip full fetch for bookings
                fetchData(userProfile.id, 0, true, 'PartnerReservationSuccess', ['notifs']); 
            }} 
            onReviewSuccess={() => console.log('Skipping global fetch for review')} 
            favorites={favorites} 
            onToggleFavorite={handleToggleFavorite} 
            onUpdatePartner={updatePartnerLocally} 
            onSyncPartner={fetchPartnerSync} 
            onBook={handleInitiateBooking}
        />;
        if (targetView === 'transport_detail') return <TransportDetail booking={targetData} onBack={popView} onChatClick={(id) => pushView('chat', id)} onBookTransfer={(id) => pushView('transfer', { initialVehicleId: id })} />;

        if (targetView === 'create_tour') {
            return <CreateTourWizard 
                onBack={popView} 
                pushView={pushView} 
                currentView={currentView} 
                onPublish={async (savedTour) => { 
                    // Immediate Cache Reset
                    lastFetchTimeRef.current = 0;
                    localStorage.removeItem('lastFetchTime');
                    localStorage.setItem(`onboarding_completed_${userProfile.id}`, 'true');

                    if (savedTour) {
                        setTours(prev => {
                            const exists = prev.find(t => t.id === (savedTour as any).id);
                            const enriched = {
                                ...savedTour,
                                guideName: userProfile.full_name,
                                guideAvatar: userProfile.avatar_url,
                                guideRole: userProfile.role,
                                rating: exists?.rating || 0,
                                reviews: exists?.reviews || 0
                            } as Tour;
                            if (exists) {
                                return prev.map(t => t.id === (savedTour as any).id ? enriched : t);
                            }
                            return [enriched, ...prev];
                        });
                    }
                    
                    if (userProfile.role !== UserRole.LOCAL_EXPERT) {
                        const { error: profileError } = await supabase
                            .from('profiles')
                            .update({ 
                                role: UserRole.LOCAL_EXPERT,
                                updated_at: new Date().toISOString()
                            })
                            .eq('id', userProfile.id);
                        
                        if (profileError) {
                            console.error('Failed to upgrade profile to Local Expert on publish:', profileError);
                        }

                        setUserProfile(prev => prev ? { ...prev, role: UserRole.LOCAL_EXPERT } : null);
                        setAppMode('hosting');
                        setRootView('home');
                        setViewStack([{ view: 'home' }]);
                        fetchData(userProfile.id, 0, true, 'ProfileRoleUpgrade', ['profile']);
                    } else {
                        popView(); 
                        pushView('listings');
                    }
                }} 
                userProfile={userProfile} 
                existingTour={targetData ? tours.find(t => t.id === targetData) : undefined} 
            />;
        }

        if (targetView === 'create_wine') {
            return <CreateWineExperience 
                onBack={popView} 
                onPublish={async (savedTour) => { 
                    // Immediate Cache Reset
                    lastFetchTimeRef.current = 0;
                    localStorage.removeItem('lastFetchTime');
                    localStorage.setItem(`onboarding_completed_${userProfile.id}`, 'true');

                    if (savedTour) updateTourLocally(savedTour.id, savedTour);
                    
                    if (userProfile.role !== UserRole.SOMMELIER) {
                        try {
                            const { error: profileError } = await supabase
                                .from('profiles')
                                .update({ 
                                    role: UserRole.SOMMELIER,
                                    updated_at: new Date().toISOString()
                                })
                                .eq('id', userProfile.id);
                            if (profileError) console.error('Failed to upgrade profile to Sommelier:', profileError);
                        } catch (err) {
                            console.error('Sommelier upgrade error:', err);
                        }

                        setUserProfile(prev => prev ? { ...prev, role: UserRole.SOMMELIER } : null);
                        setAppMode('hosting');
                        setRootView('home');
                        setViewStack([{ view: 'home' }]);
                        fetchData(userProfile.id, 0, true, 'ProfileRoleUpgrade', ['profile']);
                    } else {
                        popView(); 
                        pushView('listings');
                    }
                }} 
                userProfile={userProfile} 
                tourId={targetData} 
            />;
        }

        if (targetView === 'create_gastro') {
            return <CreateGastroExperienceWizard 
                onBack={popView} 
                onPublish={async (savedTour) => { 
                    // Immediate Cache Reset
                    lastFetchTimeRef.current = 0;
                    localStorage.removeItem('lastFetchTime');
                    localStorage.setItem(`onboarding_completed_${userProfile.id}`, 'true');

                    if (savedTour) updateTourLocally((savedTour as any).id, savedTour);
                    
                    if (userProfile.role !== UserRole.GASTRO_GUIDE) {
                        try {
                            const { error: profileError } = await supabase
                                .from('profiles')
                                .update({ 
                                    role: UserRole.GASTRO_GUIDE,
                                    updated_at: new Date().toISOString()
                                })
                                .eq('id', userProfile.id);
                            if (profileError) console.error('Failed to upgrade profile to Gastro Guide:', profileError);
                        } catch (err) {
                            console.error('Gastro guide upgrade error:', err);
                        }

                        setUserProfile(prev => prev ? { ...prev, role: UserRole.GASTRO_GUIDE } : null);
                        setAppMode('hosting');
                        setRootView('home');
                        setViewStack([{ view: 'home' }]);
                        fetchData(userProfile.id, 0, true, 'ProfileRoleUpgrade', ['profile']);
                    } else {
                        popView(); 
                        pushView('listings');
                    }
                }} 
                userProfile={userProfile} 
                existingExperience={targetData ? tours.find(t => t.id === targetData) : undefined} 
            />;
        }

        if (appMode === 'exploring' || userProfile.role === UserRole.EXPLORER || userProfile.role === UserRole.ADMIN) {
            switch (targetView) {
                case 'home': return <ExplorerHome profileName={userProfile.full_name} tours={tours} partners={partners} userAvatar={userProfile.avatar_url} favorites={favorites} onTourClick={(id) => pushView('tour_detail', id)} onSpotClick={(id, partner) => pushView('partner_detail', partner)} onSeeAllTours={(type, val, filters) => pushView('tours_list', { type, value: val, filters })} onSeeAllPartners={() => pushView('partners_list')} onToggleFavorite={handleToggleFavorite} onToggleNav={setIsNavVisible} onToggleBot={setIsBotVisible} onOpenTransfer={() => pushView('transfer')} onSommelierReserveClick={() => pushView('sommelier_reserve')} onGastroGuideClick={() => pushView('gastro_guide')} onExpertAdviceClick={() => { setIsBotVisible(false); pushView('itinerary_planner'); }} onBack={isStackedView ? popView : undefined} onRefresh={async () => { await fetchData(userProfile.id, 0, true, 'ExplorerRefresh'); }} selectedActivityTypes={selectedActivityTypes} setSelectedActivityTypes={setSelectedActivityTypes} onNotificationsClick={() => pushView('notifications')} notifications={notifications} isLoading={loading} />;
                case 'itinerary_planner': return <ItineraryPlanner onBack={popView} onStartPlanning={() => pushView('planning_quiz')} onViewSample={() => pushView('sample_itinerary')} />;
                case 'planning_quiz': return <PlanningQuiz onBack={popView} onComplete={() => pushView('payment_stage')} />;
                case 'payment_stage': return <ConsultationPlanSelector onBack={popView} onComplete={(plan) => pushView('chat', 'expert_id_placeholder')} />;
                case 'how_it_works': return <HowItWorks onBack={popView} onContinue={() => pushView('expert_discovery')} />;
                case 'expert_discovery': return <ExpertDiscovery onBack={popView} onMessageExpert={(id) => pushView('chat', id)} />;
                case 'sample_itinerary': return <SampleItinerary onBack={popView} />;
                case 'favorites': return <FavoritesView favorites={favorites} tours={tours} partners={partners} wishlists={wishlists} onTourClick={(id) => pushView('tour_detail', id)} onSpotClick={(id) => pushView('partner_detail', id)} onRemoveFavorite={handleToggleFavorite} onDeleteWishlist={handleDeleteWishlist} onBrowse={() => setRootView('home')} onBack={isStackedView ? popView : undefined} />;
                case 'bookings': return <ExplorerBookings 
                    bookings={bookings} 
                    tours={tours}
                    partners={partners}
                    onBookingClick={(b) => {
                        if (['CONFIRMED', 'PAID', 'PENDING', 'REQUESTED', 'reschedule_requested', 'STARTED', 'started', 'IN_PROGRESS', 'in_progress'].includes(b.status)) {
                            pushView('booking_voucher', b);
                        } else if (b.tourId) {
                            pushView('tour_detail', b.tourId);
                        } else if (b.businessSpotId) {
                            pushView('partner_detail', b.businessSpotId);
                        } else {
                            pushView('booking_ticket', b);
                        }
                    }} 
                    onChatClick={(id) => pushView('chat', id)} 
                    onCancelBooking={handleCancelBooking} 
                    onActionFeedback={() => { }} 
                    onSeeSimilar={() => setRootView('home')} 
                    onBack={isStackedView ? popView : undefined} 
                    onRescheduleRequest={handleRescheduleRequest}
                    onShowToast={(title, msg) => toast(title, { description: msg })}
                />;
                case 'booking_ticket': return <BookingTicketView booking={targetData} onBack={popView} onChatClick={(id) => pushView('chat', id)} />;
                case 'tours_list': return <ToursListView tours={tours} partners={partners} onBack={popView} onTourClick={(id) => pushView('tour_detail', id)} onSpotClick={(id, partner) => pushView('partner_detail', partner || partners.find(p => p.id === id))} initialFilter={targetData} onToggleNav={setIsNavVisible} favorites={favorites} onToggleFavorite={handleToggleFavorite} selectedActivityTypes={selectedActivityTypes} setSelectedActivityTypes={setSelectedActivityTypes} />;
                case 'partners_list': return <PartnersListView partners={partners} onBack={popView} onSpotClick={(id) => pushView('partner_detail', id)} onToggleNav={setIsNavVisible} favorites={favorites} onToggleFavorite={handleToggleFavorite} />;
                case 'transfer': return <TransferWizard onBack={popView} onBookingComplete={() => { popView(); pushView('bookings'); }} initialVehicleId={targetData?.initialVehicleId} onToggleNav={setIsNavVisible} onChatClick={(id) => pushView('chat', id)} />;
                case 'plan_trip': return <PlanTripView onBack={popView} tours={tours} partners={partners} onBookTour={(id) => pushView('tour_detail', id)} onBookSpot={(id) => pushView('partner_detail', id)} />;
                case 'sommelier_reserve': return <SommelierReserveView tours={tours} onTourClick={(id) => pushView('tour_detail', id)} onBack={popView} onSommelierClick={(id) => pushView('guide_profile', id)} pushView={pushView} />;
                case 'culinary_gallery': return <CulinaryGallery onBack={popView} tours={tours} partners={partners} onTourClick={(id) => pushView('tour_detail', id)} onPartnerClick={(id) => pushView('partner_detail', id)} onBookTour={handleInitiateBooking} onCancelBooking={handleCancelBooking} bookings={bookings} toggleNav={(visible) => setIsNavVisible(visible)} onToggleFavorite={handleToggleFavorite} favorites={favorites} />;
                default: return null;
            }
        } else if (userProfile.role === UserRole.SOMMELIER) {
            switch (targetView) {
                case 'home': return <SommelierDashboard sommelierName={userProfile.full_name} userAvatar={userProfile.avatar_url} currentUserId={userProfile.id} onNavigate={pushView} tours={tours} bookings={bookings} notifications={notifications} reviews={allReviews} onRefresh={async () => { await fetchData(userProfile.id, 0, true, 'SommelierRefresh'); }} />;
                case 'create_wine':
                    return <CreateWineExperience 
                        onBack={popView} 
                        onPublish={(savedTour) => { 
                            // Immediate Cache Reset
                            lastFetchTimeRef.current = 0;
                            localStorage.removeItem('lastFetchTime');

                            if (savedTour) updateTourLocally(savedTour.id, savedTour);
                            popView(); 
                            pushView('listings');
                        }} 
                        userProfile={userProfile} 
                        tourId={targetData} 
                    />;
                case 'schedule': return <GuideSchedule tours={tours} bookings={bookings} currentUserId={userProfile.id} onTourClick={(id) => pushView('tour_detail', id)} onChatClick={(id) => pushView('chat', id)} onViewDetails={(b) => pushView('reservation_detail', b)} />;
                case 'bookings': return <GuideBookingsView currentUserId={userProfile.id} onChatClick={(id) => pushView('chat', id)} onViewDetails={(b) => pushView('reservation_detail', b)} bookings={bookings} />;
                case 'tours': return <GuideListings tours={tours} currentUserId={userProfile.id} onCreateNew={() => pushView('create_wine')} onEditTour={(id) => pushView('create_wine', id)} onManageSlots={(id) => pushView('manage_slots', id)} onTourClick={(id) => pushView('tour_detail', id)} onDeleteTour={handleDeleteTour} />;
                case 'listings': return <GuideListings tours={tours} currentUserId={userProfile.id} onCreateNew={() => pushView('create_wine')} onEditTour={(id) => pushView('create_wine', id)} onManageSlots={(id) => pushView('manage_slots', id)} onTourClick={(id) => pushView('tour_detail', id)} onDeleteTour={handleDeleteTour} />;
                case 'manage_slots': return <ManageSlotsView tour={tours.find(t => t.id === targetData)!} onBack={popView} onSave={() => { popView(); fetchData(userProfile.id, 0, true, 'SlotsSave'); }} />;
                default: return null;
            }
        }

        if (userProfile.role === UserRole.LOCAL_EXPERT) {
            switch (targetView) {
                case 'home': return (
                    <GuideDashboard
                        profileName={userProfile.full_name}
                        userAvatar={userProfile.avatar_url}
                        currentUserId={userProfile.id}
                        onNavigate={pushView}
                        notifications={notifications}
                        tours={tours}
                        bookings={bookings}
                        reviews={allReviews}
                        onRefresh={async () => { await fetchData(userProfile.id, 0, true, 'GuideRefresh'); }}
                        onAcceptBooking={handleAcceptBooking}
                        onDeclineBooking={handleDeclineBooking}
                        onAcceptReschedule={handleAcceptReschedule}
                        onDeclineReschedule={handleDeclineReschedule}
                        onUpdateBookingStatus={handleUpdateBookingStatus}
                    />
                );
                case 'schedule': return <GuideSchedule tours={tours} bookings={bookings} currentUserId={userProfile.id} onTourClick={(id) => pushView('tour_detail', id)} onChatClick={(id) => pushView('chat', id)} onViewDetails={(b) => pushView('reservation_detail', b)} />;
                case 'bookings': return <GuideBookingsView currentUserId={userProfile.id} onChatClick={(id) => pushView('chat', id)} onViewDetails={(b) => pushView('reservation_detail', b)} bookings={bookings} />;
                case 'tours': return <GuideListings tours={tours} currentUserId={userProfile.id} onCreateNew={() => pushView('create_tour')} onEditTour={(id) => pushView('create_tour', id)} onManageSlots={(id) => pushView('manage_slots', id)} onTourClick={(id) => pushView('tour_detail', id)} onDeleteTour={handleDeleteTour} />;

                case 'add_itinerary_step':
                    return <AddItineraryStepView onSave={(step) => {
                        const itinerary = JSON.parse(localStorage.getItem('itinerary') || '[]');
                        safeSetItem('itinerary', JSON.stringify([...itinerary, step]));
                        popView();
                    }} onCancel={popView} />;

                case 'create_wine': return <CreateWineExperience 
                    onBack={popView} 
                    onPublish={(savedTour) => { 
                        // Immediate Cache Reset
                        lastFetchTimeRef.current = 0;
                        localStorage.removeItem('lastFetchTime');

                        if (savedTour) updateTourLocally(savedTour.id, savedTour);
                        popView(); 
                        pushView('listings');
                    }} 
                    userProfile={userProfile} 
                    tourId={targetData} 
                />;

                case 'manage_slots': return <ManageSlotsView tour={tours.find(t => t.id === targetData)!} onBack={popView} onSave={(tourId, schedule) => { updateTourLocally(tourId, { availability: schedule }); popView(); }} />;
                case 'listings': return <GuideListings tours={tours} currentUserId={userProfile.id} onCreateNew={() => pushView('create_tour')} onEditTour={(id) => pushView('create_tour', id)} onManageSlots={(id) => pushView('manage_slots', id)} onTourClick={(id) => pushView('tour_detail', id)} onDeleteTour={handleDeleteTour} />;
                default: return null;
            }
        }

        if (userProfile.role === UserRole.GASTRO_GUIDE) {
            switch (targetView) {
                case 'home': return <GastroGuideDashboard profileName={userProfile.full_name} userAvatar={userProfile.avatar_url} currentUserId={userProfile.id} onNavigate={pushView} tours={tours} bookings={bookings} notifications={notifications} reviews={allReviews} onRefresh={async () => { await fetchData(userProfile.id, 0, true, 'GastroRefresh'); }} />;
                case 'schedule': return <GuideSchedule tours={tours} bookings={bookings} currentUserId={userProfile.id} onTourClick={(id) => pushView('tour_detail', id)} onChatClick={(id) => pushView('chat', id)} onViewDetails={(b) => pushView('reservation_detail', b)} />;
                case 'bookings': return <GuideBookingsView currentUserId={userProfile.id} onChatClick={(id) => pushView('chat', id)} onViewDetails={(b) => pushView('reservation_detail', b)} bookings={bookings} />;
                case 'listings': return <GuideListings tours={tours} currentUserId={userProfile.id} onCreateNew={() => pushView('create_tour')} onEditTour={(id) => pushView('create_tour', id)} onManageSlots={(id) => pushView('manage_slots', id)} onTourClick={(id) => pushView('tour_detail', id)} onDeleteTour={handleDeleteTour} />;
                case 'create_tour': return <CreateGastroExperienceWizard onBack={popView} onPublish={async (data) => { 
                    // Immediate Cache Reset
                    lastFetchTimeRef.current = 0;
                    localStorage.removeItem('lastFetchTime');

                    await console.log('Skipping GastroPublish global fetch'); 
                    popView(); 
                }} userProfile={userProfile} existingExperience={targetData ? tours.find(t => t.id === targetData) : undefined} />;
                case 'manage_slots': return <ManageSlotsView tour={tours.find(t => t.id === targetData)!} onBack={popView} onSave={(tourId, schedule) => { updateTourLocally(tourId, { availability: schedule }); popView(); }} />;
                default: return null;
            }
        }

        if (userProfile.role === UserRole.BUSINESS_PARTNER) {
            switch (targetView) {
                case 'home': return <PartnerDashboard userProfile={userProfile} profileName={userProfile.full_name} userAvatar={userProfile.avatar_url} onNavigate={pushView} onNotificationsClick={() => pushView('notifications')} onCheckInClick={(b) => pushView('reservation_detail', b)} notifications={notifications} onChatClick={(id) => pushView('chat', id)} onViewScheduleClick={() => pushView('schedule')} onRefresh={async () => { await fetchData(userProfile.id, 0, true, 'PartnerRefresh'); }} bookings={bookings} partners={partners} />;
                case 'listings':
                case 'my_listings': return <PartnerListings 
                    onCreateNew={() => pushView('create_listing')} 
                    onEditListing={(spot) => pushView('create_listing', spot)} 
                    onViewListing={(id) => pushView('partner_detail', id)} 
                    onDeleteListing={(id) => {
                        setPartners(prev => prev.filter(p => p.id !== id));
                        lastFetchTimeRef.current = 0;
                        localStorage.removeItem('lastFetchTime');
                        if (userProfile?.id) {
                            const cacheKey = `appData_${userProfile.id}`;
                            const cachedStr = localStorage.getItem(cacheKey);
                            if (cachedStr) {
                                try {
                                    const cached = JSON.parse(cachedStr);
                                    if (cached && cached.partners) {
                                        cached.partners = cached.partners.filter((p: any) => p.id !== id);
                                        localStorage.setItem(cacheKey, JSON.stringify(cached));
                                    }
                                } catch (e) {
                                    localStorage.removeItem(cacheKey);
                                }
                            }
                        }
                    }}
                    onToggleStatus={(id, isOpen) => {
                        setPartners(prev => prev.map(p => p.id === id ? { ...p, isOpen, is_open: isOpen } : p));
                        lastFetchTimeRef.current = 0;
                    }}
                    userProfile={userProfile} 
                    listings={partners.filter(p => p.ownerId === userProfile.id)} 
                />;
                case 'create_listing': 
                    return <CreateBusinessListingWizard 
                        onClose={popView} 
                        onSave={async (savedSpot) => {
                            lastFetchTimeRef.current = 0;
                            localStorage.removeItem('lastFetchTime');
                            if (savedSpot) updatePartnerLocally(savedSpot.id, savedSpot);
                            await fetchData(userProfile.id, 0, true, 'PartnerSaveListing', ['spots']);
                        }}
                        onSuccess={async (savedSpot) => { 
                            // Immediate Cache Reset
                            lastFetchTimeRef.current = 0;
                            localStorage.removeItem('lastFetchTime');

                            localStorage.setItem(`onboarding_completed_${userProfile.id}`, 'true');
                            if (savedSpot) updatePartnerLocally(savedSpot.id, savedSpot);
                            await fetchData(userProfile.id, 0, true, 'PartnerSaveListing', ['spots']);
                            popView(); 
                            pushView('listings');
                        }} 
                        userProfile={userProfile} 
                        existingListing={targetData?.id ? targetData : undefined} 
                    />;
                case 'schedule': return <PartnerScheduleView onBack={popView} onChatClick={(id) => pushView('chat', id)} onViewDetails={(res) => pushView('reservation_detail', res)} bookings={bookings} partners={partners} currentUserId={userProfile.id} onRefresh={async () => { await fetchData(userProfile.id, 0, true, 'PartnerRefresh', ['bookings', 'notifs', 'unread']); }} onUpdateBookingStatus={handleUpdateBookingStatus} onAcceptBooking={handleAcceptBooking} />;
                default: return null;
            }
        }

        return null;
    };

    const shouldShowNav = userProfile && (
        userProfile.role === UserRole.EXPLORER ||
        userProfile.role === UserRole.LOCAL_EXPERT ||
        userProfile.role === UserRole.BUSINESS_PARTNER ||
        userProfile.role === UserRole.ADMIN ||
        userProfile.role === UserRole.DRIVER ||
        userProfile.role === UserRole.SOMMELIER ||
        userProfile.role === UserRole.GASTRO_GUIDE
    );
    const excludedChatViews = ['chat', 'profile', 'personal_info', 'payments', 'security', 'messages', 'bookings', 'favorites', 'guide_profile', 'transfer', 'notifications', 'tours_list', 'reservation_detail', 'schedule', 'tours', 'tour_detail', 'partner_detail', 'transport_detail', 'booking_flow', 'sommelier_reserve'];
    const resDetailEntry = viewStack.find(v => v.view === 'reservation_detail');
    const isResModalEffectivelyOpen = currentView === 'reservation_detail' || (currentView === 'chat' && !!resDetailEntry);
    const isNavVisibleByView = !['tour_detail', 'partner_detail', 'chat', 'create_tour', 'create_wine', 'create_gastro', 'create_listing', 'transfer', 'plan_trip', 'personal_info', 'guide_profile', 'notifications', 'reservation_detail', 'transport_detail', 'booking_flow', 'booking_voucher', 'booking_ticket', 'active_experience', 'manage_slots'].includes(currentView);

    const handlePendingReviewSubmit = async (rating: number, text: string, title?: string) => {
        if (!pendingReviewBooking || !userProfile) return;
        
        const payload: any = {
            user_id: userProfile.id,
            rating: rating,
            content: text,
            title: title || 'Experience Review'
        };

        if (pendingReviewBooking.tourId) {
            payload.tour_id = pendingReviewBooking.tourId;
        } else if (pendingReviewBooking.businessSpotId) {
            payload.business_spot_id = pendingReviewBooking.businessSpotId;
        }

        const { error } = await supabase.from('reviews').insert(payload);
        if (error) {
            console.error('Failed to submit review:', error);
            alert(`Review submission failed: ${error.message}`);
        } else {
            setPendingReviewBooking(null);
            console.log('Skipping AutoReviewSubmit fetch');
        }
    };

    const handleDismissReview = () => {
        if (pendingReviewBooking) {
            const dismissedKey = 'dismissed_review_' + pendingReviewBooking.id;
            localStorage.setItem(dismissedKey, 'true');
            setDismissedReviews(prev => new Set(prev).add(pendingReviewBooking.id));
            setPendingReviewBooking(null);
        }
    };

    return (
        <CurrencyProvider>
            <div className={`h-full w-full bg-white dark:bg-[#09090b] ${userProfile?.role === UserRole.BUSINESS_PARTNER ? 'partner-mode' : ''}`}>
                {renderContent()}
            </div>

            {pendingReviewBooking && (
                <ReviewModal
                    isOpen={!!pendingReviewBooking}
                    onClose={handleDismissReview}
                    onSubmit={handlePendingReviewSubmit}
                    title={`How was your experience with ${pendingReviewBooking.sellerName || 'your host'}?`}
                />
            )}

            {(() => {
                let rawBookingData = resDetailEntry?.data;
                if (!rawBookingData) return null;
                const updatedBooking = bookings.find(b => String(b.id) === String(rawBookingData.id));
                let bookingData = updatedBooking ? { ...rawBookingData, ...updatedBooking } : rawBookingData;
                if (bookingData) {
                    const tour = tours.find(t => String(t.id) === String(bookingData.tourId || bookingData.tour_id));
                    const spot = partners.find(p => String(p.id) === String(bookingData.businessSpotId || bookingData.business_spot_id));
                    const category = bookingData.category || tour?.category || spot?.category || (spot?.businessType === 'Food & Drink' ? 'Dining' : spot?.businessType === 'Accommodation' ? 'Boutique Stay' : 'Stays');
                    bookingData = {
                        ...bookingData,
                        category,
                        title: bookingData.title || tour?.title || spot?.name || '',
                        image: bookingData.image || tour?.image || spot?.image || '',
                        meetingPoint: bookingData.meetingPoint || (bookingData as any).meeting_point || tour?.meetingPoint || tour?.location || spot?.location || '',
                    };
                }
                return (
                    <ReservationDetailsModal
                        isOpen={isResModalEffectivelyOpen}
                        onClose={() => { popView(); setIsResDetailClosing(false); }}
                        onClosing={() => setIsResDetailClosing(true)}
                        booking={bookingData}
                        onReply={(id) => pushView('chat', id)}
                        onCheckIn={(id) => handleUpdateBookingStatus(id, 'STARTED')}
                        onStartExperience={(b) => {
                            handleUpdateBookingStatus(b.id, 'STARTED');
                        }}
                        onAcceptBooking={handleAcceptBooking}
                        onDeclineBooking={handleDeclineBooking}
                        onAcceptReschedule={handleAcceptReschedule}
                        onDeclineReschedule={handleDeclineReschedule}
                    />
                );
            })()}

            <Toaster 
                expand 
                position="top-center"
                toastOptions={{
                    duration: 5000,
                    classNames: {
                        toast: '!bg-[#09090b] !border !border-white/20 !text-white !font-sans !rounded-xl !p-4 !shadow-2xl',
                        title: '!text-sm !font-black !text-white',
                        description: '!text-xs !text-white',
                    }
                }}
            />

            {shouldShowNav && userProfile && (
                <Navigation
                    role={userProfile.role}
                    businessCategory={userProfile.business_category}
                    currentView={currentView}
                    setView={(view) => {
                        const isExplorerMode = appMode === 'exploring' || userProfile.role === UserRole.EXPLORER || userProfile.role === UserRole.ADMIN;
                        if (isExplorerMode) {
                            handleExplorerTabSwitch(view);
                        } else {
                            setRootView(view);
                        }
                    }}
                    unreadMessagesCount={unreadMessageCount}
                    unreadNotificationsCount={notifications.filter(n => !n.is_read).length}
                    isVisible={isNavVisible && isNavVisibleByView && (!isResModalEffectivelyOpen || isResDetailClosing)}
                    appMode={appMode}
                />
            )}

            {isBotVisible && userProfile?.role === UserRole.EXPLORER && !excludedChatViews.includes(currentView) && (
                <AIChatBot tours={tours} partners={partners} onBookTour={(id) => pushView('tour_detail', id)} onBookSpot={(id) => pushView('partner_detail', id)} onBookTransfer={(id) => pushView('transfer', { initialVehicleId: id })} isSommelierMode={currentView === 'sommelier_reserve'} />
            )}

            <AddToWishlistModal isOpen={isWishlistModalOpen} onClose={() => setIsWishlistModalOpen(false)} wishlists={wishlists} onAddToNewList={handleAddToNewList} onAddToExistingList={handleAddToExistingList} itemImage={wishlistItem?.image} />
            <PaymentModal isOpen={isPaymentModalOpen} onClose={() => setIsPaymentModalOpen(false)} onPay={handlePaymentComplete} amount={tourToBook?.price || 0} currency={tourToBook?.currency || 'GEL'} itemName={tourToBook?.title || 'Tour'} />
        </CurrencyProvider>
    );
}