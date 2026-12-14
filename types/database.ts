
export type UserRole = 'company_admin' | 'company_driver' | 'independent_driver' | 'tourist';
export type VehicleType = 'sedan' | 'suv' | 'minivan' | 'van' | 'sprinter';
export type ProviderType = 'company' | 'private';
export type ListingStatus = 'draft' | 'active' | 'inactive';
export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'offered' | 'declined';

export interface Profile {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  role: UserRole;
  company_id: string | null;
  created_at: string;
}

export interface Company {
  id: string;
  name: string;
  logo_url: string | null;
  description: string | null;
  owner_id: string;
  created_at: string;
}

export interface Vehicle {
  id: string;
  company_id: string | null;
  driver_id: string | null;
  brand: string;
  model: string;
  year: number;
  type: VehicleType;
  passenger_capacity: number;
  luggage_capacity: number;
  plate_number: string | null;
  created_at: string;
}

export interface Listing {
  id: string;
  provider_type: ProviderType;
  provider_id: string;
  vehicle_id: string;
  base_price: number;
  price_per_km: number | null;
  description: string | null;
  status: ListingStatus;
  instant_booking: boolean;
  created_at: string;
}

export interface Booking {
  id: string;
  listing_id: string;
  user_id: string; // Changed from tourist_id to user_id
  assigned_driver_id: string | null;
  status: BookingStatus;
  total_price: number;
  pickup_location: string;
  dropoff_location: string;
  scheduled_at: string;
  created_at: string;
}

// Read-only view interface
export interface MarketplaceListing {
  listing_id: string;
  base_price: number;
  price_per_km: number;
  description: string;
  status: ListingStatus;
  provider_type: ProviderType;
  brand: string;
  model: string;
  year: number;
  vehicle_type: VehicleType;
  passenger_capacity: number;
  luggage_capacity: number;
  provider_name: string;
  provider_image: string;
  provider_entity_id: string;
}
