
import { supabase } from '../supabase';
import { Booking } from '../types/database';

// 1. TOURIST: Create Booking
export const createBooking = async (
  listingId: string,
  totalPrice: number,
  pickup: string,
  dropoff: string,
  scheduledAt: Date
) => {
  const user = await supabase.auth.getUser();
  if (!user.data.user) throw new Error("Not authenticated");

  // Fetch listing details to handle auto-assignment for independent drivers
  const { data: listing } = await supabase
    .from('listings')
    .select('provider_type, provider_id')
    .eq('id', listingId)
    .single();

  if (!listing) throw new Error("Listing not found");

  const payload: Partial<Booking> = {
    listing_id: listingId,
    user_id: user.data.user.id, // Changed from tourist_id
    total_price: totalPrice,
    pickup_location: pickup,
    dropoff_location: dropoff,
    scheduled_at: scheduledAt.toISOString(),
    status: 'pending'
  };

  // Logic: Auto-assign if Independent Driver
  if (listing.provider_type === 'private') {
    payload.assigned_driver_id = listing.provider_id;
    payload.status = 'confirmed'; // Optional: Auto confirm for private drivers
  }
  // If Company, assigned_driver_id remains NULL (Admin must assign)

  const { data, error } = await supabase.from('bookings').insert(payload).select().single();
  if (error) throw error;
  return data;
};

// 2. COMPANY ADMIN: Assign Driver
export const assignDriverToBooking = async (bookingId: string, driverId: string) => {
  // RLS ensures only the Company Owner of the listing can do this
  const { data, error } = await supabase
    .from('bookings')
    .update({ 
      assigned_driver_id: driverId,
      status: 'confirmed'
    })
    .eq('id', bookingId)
    .select()
    .single();

  if (error) throw error;
  return data;
};

// 3. COMPANY DRIVER: Complete Job
export const completeJob = async (bookingId: string) => {
  // RLS ensures only the Assigned Driver can do this
  const { data, error } = await supabase
    .from('bookings')
    .update({ status: 'completed' })
    .eq('id', bookingId)
    .select()
    .single();

  if (error) throw error;
  return data;
};
