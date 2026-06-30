
import { supabase } from '../supabase';

// 1. ADMIN: Create Driver Account
// This usually requires a server-side function to create Auth Users without logging them in immediately, 
// but for this scope, we simulate the profile creation. 
// In a real app, use Supabase Admin API.
export const inviteDriver = async (email: string, companyId: string) => {
  // 1. Create Auth User (Pseudo-code, requires Edge Function in reality)
  // const { user } = await supabaseAdmin.auth.createUser({ email, ... })
  
  // 2. Insert Profile linked to Company
  // Note: This requires the 'profiles' table RLS to allow Admins to insert for others 
  // or use a Database Function with security definer.
  
  // Simplified for this architecture:
  // Admin sends invite link -> Driver signs up -> Trigger sets basic profile -> Admin "Claims" driver via Update
  
  // Alternative: Admin inputs an existing User ID to add to company
  const { data, error } = await supabase
    .from('profiles')
    .update({ 
      role: 'company_driver',
      company_id: companyId
    })
    .eq('email', email) // Assuming we can look up by email (requires specific RLS or Edge Function)
    .select();

  if (error) throw error;
  return data;
};

// 2. ADMIN: Get My Fleet
export const getCompanyFleet = async (companyId: string) => {
  const { data, error } = await supabase
    .from('vehicles')
    .select('*')
    .eq('company_id', companyId);
    
  if (error) throw error;
  return data;
};

// 3. ADMIN: Get My Drivers
export const getCompanyDrivers = async (companyId: string) => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('company_id', companyId)
    .eq('role', 'company_driver');

  if (error) throw error;
  return data;
};
