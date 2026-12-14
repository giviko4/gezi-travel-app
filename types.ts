
export enum UserRole {
  EXPLORER = 'Explorer',
  LOCAL_EXPERT = 'Local Expert',
  BUSINESS_PARTNER = 'Business Partner',
  DRIVER = 'Driver',
  ADMIN = 'Admin',
  SOMMELIER = 'Sommelier',
  GASTRO_GUIDE = 'Gastro Guide'
}

export type Language = 'en' | 'ka' | 'ru';

export type BusinessType = 'Food & Drink' | 'Accommodation' | 'Experience' | 'Shopping' | 'Transport' | 'Physical Spot';

export type BusinessCategory =
  | 'Boutique Stay'
  | 'Restaurant'
  | 'Wine Bar'
  | 'Cafe'
  | 'Boutique Shop';

export type ListingType = 'tour' | 'restaurant' | 'cafe' | 'hotel' | 'shop' | 'experience';

export type TourStatus = 'draft' | 'pending_review' | 'published' | 'paused' | 'Active' | 'Draft' | 'Completed' | 'archived';

// Updated Strict Categories for Explore Intent
export type TourCategory =
  | 'Culture'
  | 'Adventure'
  | 'Food & Wine'
  | 'Nature'
  | 'City Walk'
  | 'History'
  | 'Local Experience'
  | 'Day Trips'
  | 'Family Friendly';

export interface TourSchedule {
  date: string;
  startTime: string;
  availableSlots: number;
}

export interface Review {
  id: string;
  userId: string;
  user_id?: string;
  tour_id?: string;
  business_spot_id?: string;
  userName: string;
  userAvatar?: string;
  rating: number;
  title?: string;
  content: string;
  createdAt: string;
  created_at?: string;
  userCreatedAt?: string;
  profiles?: { full_name?: string; avatar_url?: string };
}

export interface AvailabilityEntry {
  id: string;
  listing_id: string;
  date: string;
  status: 'available' | 'booked' | 'manually_blocked';
}

export interface Tour {
  id: string;
  title: string;
  guideId: string;
  guideName: string;
  guideRole?: UserRole; // Added
  hostName?: string;
  guideAvatar: string;
  price: number;
  pricingType?: 'guest' | 'group' | 'trip';
  currency?: 'USD' | 'GEL';
  duration: string;
  category: string; // Primary category (kept for backward compatibility)
  listingCategory?: string; // New: Dynamic category based on role
  types?: string[]; // New: Multi-select categories
  tags?: string[]; // Free text tags
  locations?: string[]; // Specific cities/spots
  regions?: string[]; // General regions
  image: string;
  rating: number;
  reviews: number;
  description: string;
  location: string; // Legacy/Summary text
  city?: string; // NEW: Extracted city
  region?: string; // NEW: Extracted region
  lat?: number; // Latitude for Map (Start Point)
  lng?: number; // Longitude for Map (Start Point)
  route?: { lat: number; lng: number }[]; // NEW: Array of coordinates for the route
  meetingPoint: string;
  maxParticipants: number;
  minCapacity?: number; // Added
  isPrivate?: boolean; // Added
  languages: string[];
  status: TourStatus;
  gallery?: string[];
  schedule?: TourSchedule[];
  cancellationPolicy?: string;
  booking_policy?: 'instant' | 'request';
  luggageQuantity?: number;
  luggageType?: 'small' | 'standard' | 'large';
  luggagePolicy?: {
    capacity: number;
    sizeLimit: 'Small bags only' | 'Standard suitcases' | 'Large/Special items';
  };
  checkOut?: string;
  bookedCount?: number;
  isPrivateAccess?: boolean;
  vehicleType?: 'Sedan' | 'SUV/4x4' | 'Minivan' | 'Minibus';
  vehicleModel?: string;
  vehicleDescription?: string;
  is_exclusive?: boolean;
  is_trusted?: boolean;
  is_sommelier_pick?: boolean;
  created_at?: string;
  tasting_flight?: any[];
  wineSelection?: {
    id: string;
    name: string;
    type: 'RED' | 'AMBER' | 'WHITE' | 'ROSE';
    region: string;
    year: string;
    color: 'Red' | 'White' | 'Amber' | 'Rosé';
    method: string;
    abv: string;
    notes: string;
    body: number;
  }[];
  foodPairing?: { name: string; items: string[] }[];
  foodPairings?: string[];
  highlights?: string[];
  comfortFeatures?: string[];
  routeStops?: { locationName: string; durationMinutes: number; description: string; isTicketRequired: boolean; imageUrl?: string; }[];
  itinerary?: { time: string; title: string; description: string; image: string; }[] | {
    start: { region: string; city: string; };
    stops: { region: string; city: string; description: string; }[];
    end: { region: string; city: string; };
  };
  luggage_policy_type?: 'none' | 'small_bags' | 'no_luggage' | 'limited' | 'custom';
  luggage_policy_custom_text?: string;
  atmosphere_tags?: string[];
  atmosphere_description?: string;
  is_wheelchair_accessible?: boolean;
  is_child_friendly?: boolean;
  special_requests_support?: boolean;
  gastronomy?: {
    name: string;
    wine: string;
    logic: string;
    tips: string;
    tags: string[];
  }[];
  availability_end?: string;
  availability_data?: {
    available_daily: boolean;
    manual_available_dates?: string[];
    shift_start: string;
    shift_end: string;
  };
  availability?: AvailabilityEntry[];
  instantBooking?: boolean;
  is_full_detail?: boolean;
  last_fetched_detail_at?: number;
}

export interface BusinessSpot {
  id: string;
  ownerId: string;
  ownerRole?: UserRole; // Added
  name: string;
  type: BusinessCategory;
  businessType: BusinessType;
  category: 'Stays' | 'Dining' | 'Wellness' | 'Cafes' | 'Shopping' | 'Experience';
  distance: string;
  location: string;
  city?: string; // NEW: Extracted city
  region?: string; // NEW: Extracted region
  lat?: number; // Added for Map
  lng?: number; // Added for Map
  rating: number;
  image: string;
  description: string;
  isExclusive?: boolean;
  isOpen: boolean;
  pricePerNight?: number;
  basePrice?: number;
  externalBookingUrl?: string;
  offers?: BusinessOffer[];
  amenities?: string[];
  rules?: {
    smoking: boolean;
    pets: boolean;
    parties: boolean;
    accessibility: boolean;
  };
  safetyFeatures?: {
    smokeAlarm: boolean;
    carbonMonoxideAlarm: boolean;
    securityCamera: boolean;
    firstAidKit: boolean;
    fireExtinguisher: boolean;
  };
  cancellationPolicy?: string;
  checkIn?: string;
  checkOut?: string;
  menuUrl?: string;
  openingHours?: string;
  website?: string;
  views_count?: number;
  phoneNumber?: string;
  gallery?: string[];
  recentAvatars?: string[];
  visitorCount?: number;
  bookedCount?: number;
  propertyType?: 'Hotel' | 'Boutique' | 'Guesthouse';
  breakfastOptions?: 'Included' | 'Paid' | 'None';
  maxGuests?: number;
  starRating?: number;
  airportTransfer?: boolean;
  locationVibe?: string;
  atmosphere_data?: {
    tags: string[];
    description: string;
  };
  property_details?: {
    privacy_level: string;
    property_definition: string;
  };
  priceRange?: number;
  bedrooms?: number;
  beds?: number;
  bathrooms?: number;
  cleaningFee?: number;
  blocked_dates?: string[];
  languages?: string[];
  highlights?: string[];
  availableDates?: string[];
  // New Fields for Experiences Section
  bookingEnabled?: boolean;
  instantBooking?: boolean;
  nextSession?: {
    date: string;
    time: string;
    price: number;
    spotsLeft: number;
  };
  metadata?: any;
}

export interface BusinessOffer {
  id: string;
  title: string;
  description: string;
  price: number;
  originalPrice?: number;
  dietaryTags?: string[];
  image?: string;
  guests?: number;
  beds?: number;
  bedType?: string;
  amenities?: string[];
  photos?: string[];
}

export type BookingStatus = 'PAID' | 'PENDING' | 'CONFIRMED' | 'IN_PROGRESS' | 'STARTED' | 'COMPLETED' | 'CANCELLED' | 'REFUNDED' | 'OFFERED' | 'DECLINED' | 'REQUESTED' | 'reschedule_requested' | 'RESCHEDULE_REQUESTED';

export interface Booking {
  id: string;
  tourId?: string;
  businessSpotId?: string;
  transportListingId?: string; // Added for direct listing view
  guideId?: string; // For Transport, this is the Assigned Driver ID
  companyId?: string; // For Transport, this is the Company ID (Requester)
  assignedDriverId?: string; // Legacy alias for guideId in transport context
  title: string;
  sellerName?: string;
  time: string;
  date: string;
  guests: number;
  adults?: number;
  children?: number;
  guest_details?: any;
  end_date?: string;
  message_to_host?: string;
  user_id: string;
  status: BookingStatus;
  meetingPoint: string;
  image: string;
  amount?: number;
  cancellationDeadline?: string;
  booking_type?: 'consultation' | 'regular';
  created_at?: string;
  user_name?: string;
  // user_avatar, seating and table are added to fix property missing errors
  user_avatar?: string;
  seating?: string;
  table?: string;
  notes?: string;
  is_updated?: boolean;
  proposed_date?: string;
  proposed_time?: string;
}

export type VoucherStatus = 'ACTIVE' | 'USED' | 'EXPIRED';

export interface Voucher {
  id: string;
  offerId: string;
  title: string;
  venueName: string;
  purchaseDate: string;
  expiryDate: string;
  status: VoucherStatus;
  code: string;
  qrCode: string;
  price: number;
  image: string;
}

export interface PaymentMethod {
  id: string;
  userId: string;
  brand: 'Visa' | 'Mastercard';
  last4: string;
  expiry: string;
  isDefault: boolean;
}

export interface Transaction {
  id: string;
  userId: string;
  sellerId: string;
  sellerRole: UserRole;
  serviceTitle: string;
  amount: number;
  commission: number;
  netAmount: number;
  status: 'PENDING' | 'COMPLETED' | 'CANCELLED' | 'REFUNDED';
  createdAt: string;
  type: 'PAYMENT' | 'WITHDRAWAL';
}

export interface UserWallet {
  userId: string;
  balance: number;
  currency: string;
}

export interface Notification {
  id: string;
  user_id?: string;
  title: string;
  message: string;
  type: 'booking' | 'message' | 'system' | 'info' | 'cancellation' | 'listing_status' | 'reschedule';
  is_read: boolean;
  created_at: string;
  sender_name?: string;
  sender_avatar?: string;
  sender_id?: string;
  tour_id?: string;
  business_spot_id?: string;
  booking_id?: string;
}

// Updated Profile with Multi-Entity fields
export interface ExtendedProfile {
  id: string;
  full_name: string;
  avatar_url?: string;
  role: UserRole;
  phone?: string;
  address?: string;
  business_type?: BusinessType;
  business_category?: BusinessCategory;
  bio?: string;
  city?: string;
  languages?: string[];
  email?: string;
  last_seen_at?: string; // New field for online status
  created_at?: string;
  is_suspended?: boolean;
  is_full_detail?: boolean;
  base_clients_count?: number;
  hourly_rate?: number;
  base_rating?: number;
  base_review_count?: number;
  // Transport Specific
  driver_type?: 'individual' | 'company';
  company_id?: string; // If owner, this is their company ID. If driver, irrelevant in new model (use connections)
  company_role?: 'owner' | 'driver' | 'admin';
  is_admin?: boolean;
}

export interface DriverProfile {
  id: string; // References profiles.id
  vehicle_type?: string; // 'Sedan', 'SUV', etc.
  vehicle_make: string;
  vehicle_model: string;
  plate_number: string;
  vehicle_color?: string;
  max_pax: number;
  max_luggage_large: number;
  max_luggage_small: number;
  license_url?: string;
  is_verified: boolean;
  verification_status: 'pending' | 'approved' | 'rejected';
  is_active: boolean; // Toggles availability
}

export interface CompanyDriverConnection {
  id: string;
  company_id: string;
  driver_id: string;
  status: 'pending' | 'active' | 'rejected' | 'suspended';
  initiated_by: 'company' | 'driver';
  driver?: ExtendedProfile; // Joined data
  company?: ExtendedProfile; // Joined data
  vehicle?: DriverProfile; // Joined vehicle data
}

// NEW: Transport Listing for the "Driver Mode" Create Flow
export interface TransportListing {
  id: string;
  driver_id: string;
  company_id?: string; // Added company_id
  title: string; // "Comfortable Sedan to City"
  description: string;
  vehicle_type: 'Sedan' | 'SUV' | 'Minivan' | 'Van';
  vehicle_make: string;
  vehicle_model: string;
  vehicle_year: string;
  capacity_pax: number;
  capacity_luggage: number;
  city?: string;
  region?: string;
  languages: string[];
  service_areas: string[]; // ['Tbilisi', 'Batumi']
  amenities: string[]; // ['wifi', 'ac']
  rules: {
    smoking: boolean;
    pets: boolean;
    alcohol: boolean;
  };
  pricing: {
    base_price: number; // Airport to City
    extra_stop_price: number;
    waiting_price_15min: number;
    night_surcharge: number;
  };
  photos: string[]; // 0 is cover, 1 is driver profile
  availability_data?: {
    available_daily: boolean;
    manual_available_dates?: string[];
    shift_start: string;
    shift_end: string;
  };
  status: 'draft' | 'pending' | 'published' | 'suspended';
  driver_rating?: number;
  total_trips?: number;
}

export type AirportCode = 'TBS' | 'KUT' | 'BUS'; // Tbilisi, Kutaisi, Batumi
export type VehicleClass = 'Sedan' | 'Minivan' | 'SUV' | 'Premium';

export interface Vehicle {
  id: string;
  class: VehicleClass;
  make: string;
  model: string;
  maxPax: number;
  maxLuggageLarge: number;
  maxLuggageSmall: number;
  priceMultiplier: number;
  image: string;
}

export interface TransferRequest {
  airport: AirportCode;
  flightNumber?: string;
  arrivalDate: string;
  arrivalTime: string;
  dropoffAddress: string;
  dropoffLat?: number;
  dropoffLng?: number;
  pax: number;
  luggageLarge: number;
  luggageSmall: number;
  vehicleClass?: VehicleClass;
  addOns: {
    meetAndGreet: boolean;
    childSeat: boolean;
    simCard: boolean;
  };
  totalPrice?: number;
  vehicleId?: string; // Added to track selected vehicle
}

export interface AdminLog {
  id: string;
  admin_id: string;
  target_user_id?: string;
  action: string;
  details: any;
  created_at: string;
}

export interface AuditLog {
  id: string;
  admin_id: string;
  action: string;
  target_user_id?: string;
  details: any;
  created_at: string;
}

export interface Report {
  id: string;
  reported_by_id: string;
  reported_user_id: string;
  category: string;
  description: string;
  status: 'new' | 'resolved' | 'dismissed';
  created_at: string;
  resolved_at?: string;
  resolved_by?: string;
  // Joined fields
  reporter_name?: string;
  target_name?: string;
}

export interface Conversation {
  other_user_id: string;
  other_user_name: string;
  other_user_avatar?: string;
  last_message: string;
  last_message_time: string;
  unread_count: number;
  is_online?: boolean;
}

export interface AppSetting {
  key: string;
  value: any;
  updated_at: string;
}

export interface Wishlist {
  id: string;
  name: string;
  user_id: string;
  created_at?: string;
  cover_image?: string;
  item_count?: number;
}

export interface Favorite {
  id: string;
  user_id: string;
  item_id: string;
  item_type: 'tour' | 'spot';
  created_at: string;
  wishlist_id?: string; // Links to Wishlist
}

export interface AIChatLog {
  id: string;
  user_id?: string;
  user_name?: string; // Fetched from profiles
  user_message: string;
  ai_response: string;
  created_at: string;
}

export interface BugReport {
  id: string;
  user_id?: string;
  type: string;
  description: string;
  status: 'new' | 'in_progress' | 'resolved';
  created_at: string;
  user_name?: string;
  user_email?: string;
  screenshot?: string | null;
}