
import { supabase } from '../supabase';
import { MarketplaceListing, Listing, Vehicle } from '../types/database';

// 1. PUBLIC: Fetch Unified Marketplace Listings
export const fetchActiveListings = async (): Promise<MarketplaceListing[]> => {
  const { data, error } = await supabase
    .from('marketplace_listings')
    .select('*'); // View filters for status='active' automatically

  if (error) throw error;
  return data as MarketplaceListing[];
};

// 2. PROVIDER: Create a Vehicle (Handles Company vs Indep logic)
export const createVehicle = async (
  vehicleData: Omit<Vehicle, 'id' | 'created_at' | 'company_id' | 'driver_id'>,
  ownerType: 'company' | 'private',
  ownerId: string // Company ID or User ID
) => {
  const payload: any = { ...vehicleData };

  if (ownerType === 'company') {
    payload.company_id = ownerId;
    payload.driver_id = null;
  } else {
    payload.driver_id = ownerId;
    payload.company_id = null;
  }

  const { data, error } = await supabase.from('vehicles').insert(payload).select().single();
  if (error) throw error;
  return data;
};

// 3. PROVIDER: Create Listing (Security handled by RLS)
export const createListing = async (
  listingData: Omit<Listing, 'id' | 'created_at' | 'status'>,
  publishNow: boolean = false
) => {
  // RLS will reject this if a Company Driver tries to submit it
  const { data, error } = await supabase
    .from('listings')
    .insert({
      ...listingData,
      status: publishNow ? 'active' : 'draft'
    })
    .select()
    .single();

  if (error) throw error;
  return data;
};
