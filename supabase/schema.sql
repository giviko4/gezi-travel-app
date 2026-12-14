
-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. SAFELY CREATE ENUMS
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('company_admin', 'company_driver', 'independent_driver', 'tourist');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE vehicle_type AS ENUM ('sedan', 'suv', 'minivan', 'van', 'sprinter');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE provider_type AS ENUM ('company', 'private');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE listing_status AS ENUM ('draft', 'active', 'inactive');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE booking_status AS ENUM ('pending', 'confirmed', 'completed', 'cancelled', 'offered', 'declined');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 2. MODIFY EXISTING PROFILES TABLE
DO $$ BEGIN
    ALTER TABLE public.profiles ADD COLUMN role user_role NOT NULL DEFAULT 'tourist';
EXCEPTION
    WHEN duplicate_column THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE public.profiles ADD COLUMN company_id uuid;
EXCEPTION
    WHEN duplicate_column THEN null;
END $$;

-- Ensure RLS is enabled
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- 3. COMPANIES (Create if not exists)
CREATE TABLE IF NOT EXISTS public.companies (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  logo_url text,
  description text,
  owner_id uuid references public.profiles(id) on delete cascade not null,
  created_at timestamptz default now()
);

-- Fix Circular Reference safely
DO $$ BEGIN
    ALTER TABLE public.profiles 
    ADD CONSTRAINT fk_profiles_company 
    FOREIGN KEY (company_id) REFERENCES public.companies(id);
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 4. VEHICLES
CREATE TABLE IF NOT EXISTS public.vehicles (
  id uuid default uuid_generate_v4() primary key,
  company_id uuid references public.companies(id),
  driver_id uuid references public.profiles(id),
  brand text not null,
  model text not null,
  year int not null,
  type vehicle_type not null,
  passenger_capacity int not null,
  luggage_capacity int not null,
  plate_number text,
  created_at timestamptz default now(),
  
  constraint check_vehicle_owner check (
    (company_id is not null and driver_id is null) or 
    (company_id is null and driver_id is not null)
  )
);

-- 5. LISTINGS
CREATE TABLE IF NOT EXISTS public.listings (
  id uuid default uuid_generate_v4() primary key,
  provider_type provider_type not null,
  provider_id uuid not null, 
  vehicle_id uuid references public.vehicles(id) not null,
  base_price decimal(10,2) not null,
  price_per_km decimal(10,2),
  description text,
  status listing_status default 'draft',
  instant_booking boolean default false,
  created_at timestamptz default now()
);

-- 6. MODIFY EXISTING BOOKINGS TABLE
-- Instead of creating, we add columns needed for the marketplace logic
DO $$ BEGIN
    ALTER TABLE public.bookings ADD COLUMN listing_id uuid references public.listings(id);
EXCEPTION
    WHEN duplicate_column THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE public.bookings ADD COLUMN assigned_driver_id uuid references public.profiles(id);
EXCEPTION
    WHEN duplicate_column THEN null;
END $$;

-- Ensure pickup/dropoff/price exist (some might be missing if it was only for tours)
DO $$ BEGIN
    ALTER TABLE public.bookings ADD COLUMN pickup_location text;
EXCEPTION
    WHEN duplicate_column THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE public.bookings ADD COLUMN dropoff_location text;
EXCEPTION
    WHEN duplicate_column THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE public.bookings ADD COLUMN total_price decimal(10,2);
EXCEPTION
    WHEN duplicate_column THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE public.bookings ADD COLUMN scheduled_at timestamptz;
EXCEPTION
    WHEN duplicate_column THEN null;
END $$;

-- ==========================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==========================================

ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_spots ENABLE ROW LEVEL SECURITY; -- Ensure business_spots is secured
ALTER TABLE public.business_offers ENABLE ROW LEVEL SECURITY;

-- Cleanup conflicting policies
DROP POLICY IF EXISTS "Companies viewable by everyone" ON public.companies;
DROP POLICY IF EXISTS "Company Admin can insert/update their company" ON public.companies;
DROP POLICY IF EXISTS "Public view vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Company Admin manage company vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Independent Driver manage own vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Active listings are viewable by everyone" ON public.listings;
DROP POLICY IF EXISTS "Company Admin manage company listings" ON public.listings;
DROP POLICY IF EXISTS "Independent Driver manage own listings" ON public.listings;
DROP POLICY IF EXISTS "Tourist can view own bookings" ON public.bookings;
DROP POLICY IF EXISTS "Tourist can create booking" ON public.bookings;
DROP POLICY IF EXISTS "Company Admin view company bookings" ON public.bookings;
DROP POLICY IF EXISTS "Company Admin update company bookings (Assign Driver)" ON public.bookings;
DROP POLICY IF EXISTS "Independent Driver manage own bookings" ON public.bookings;
DROP POLICY IF EXISTS "Company Driver view assigned bookings" ON public.bookings;
DROP POLICY IF EXISTS "Company Driver update status of assigned bookings" ON public.bookings;

-- Policies for business_spots (Fixing the edit issue)
DROP POLICY IF EXISTS "Public view spots" ON public.business_spots;
DROP POLICY IF EXISTS "Partners manage own spots" ON public.business_spots;

CREATE POLICY "Public view spots" 
ON public.business_spots FOR SELECT USING (true);

CREATE POLICY "Partners manage own spots" 
ON public.business_spots 
FOR ALL 
USING (auth.uid() = owner_id)
WITH CHECK (auth.uid() = owner_id);

-- Policies for business_offers
DROP POLICY IF EXISTS "Public view offers" ON public.business_offers;
DROP POLICY IF EXISTS "Partners manage own offers" ON public.business_offers;

CREATE POLICY "Public view offers" 
ON public.business_offers FOR SELECT USING (true);

CREATE POLICY "Partners manage own offers" 
ON public.business_offers 
FOR ALL 
USING (
  EXISTS (
    SELECT 1 FROM public.business_spots 
    WHERE id = business_offers.business_spot_id 
    AND owner_id = auth.uid()
  )
);

-- RE-CREATE POLICIES

-- COMPANIES
CREATE POLICY "Companies viewable by everyone" 
ON public.companies FOR SELECT USING (true);

CREATE POLICY "Company Admin can insert/update their company" 
ON public.companies FOR ALL USING (auth.uid() = owner_id);

-- VEHICLES
CREATE POLICY "Public view vehicles" 
ON public.vehicles FOR SELECT USING (true);

CREATE POLICY "Company Admin manage company vehicles" 
ON public.vehicles FOR ALL USING (
  EXISTS (SELECT 1 FROM public.companies WHERE id = vehicles.company_id AND owner_id = auth.uid())
);

CREATE POLICY "Independent Driver manage own vehicles" 
ON public.vehicles FOR ALL USING (driver_id = auth.uid());

-- LISTINGS
CREATE POLICY "Active listings are viewable by everyone" 
ON public.listings FOR SELECT USING (status = 'active');

CREATE POLICY "Company Admin manage company listings" 
ON public.listings FOR ALL USING (
  provider_type = 'company' AND 
  EXISTS (SELECT 1 FROM public.companies WHERE id = listings.provider_id AND owner_id = auth.uid())
);

CREATE POLICY "Independent Driver manage own listings" 
ON public.listings FOR ALL USING (
  provider_type = 'private' AND provider_id = auth.uid()
);

-- BOOKINGS (Using user_id instead of tourist_id)
CREATE POLICY "Tourist can view own bookings" 
ON public.bookings FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Tourist can create booking" 
ON public.bookings FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Company Admin view company bookings" 
ON public.bookings FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.listings l
    JOIN public.companies c ON c.id = l.provider_id
    WHERE l.id = bookings.listing_id 
    AND l.provider_type = 'company' 
    AND c.owner_id = auth.uid()
  )
);

CREATE POLICY "Company Admin update company bookings (Assign Driver)" 
ON public.bookings FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM public.listings l
    JOIN public.companies c ON c.id = l.provider_id
    WHERE l.id = bookings.listing_id 
    AND l.provider_type = 'company' 
    AND c.owner_id = auth.uid()
  )
);

CREATE POLICY "Independent Driver manage own bookings" 
ON public.bookings FOR ALL USING (
  EXISTS (
    SELECT 1 FROM public.listings l
    WHERE l.id = bookings.listing_id 
    AND l.provider_type = 'private' 
    AND l.provider_id = auth.uid()
  )
);

CREATE POLICY "Company Driver view assigned bookings" 
ON public.bookings FOR SELECT USING (assigned_driver_id = auth.uid());

CREATE POLICY "Company Driver update status of assigned bookings" 
ON public.bookings FOR UPDATE USING (assigned_driver_id = auth.uid());

-- ==========================================
-- MARKETPLACE UNIFIED VIEW
-- ==========================================
DROP VIEW IF EXISTS public.marketplace_listings;

CREATE OR REPLACE VIEW public.marketplace_listings AS
SELECT 
  l.id AS listing_id,
  l.base_price,
  l.price_per_km,
  l.description,
  l.status,
  l.provider_type,
  v.brand,
  v.model,
  v.year,
  v.type AS vehicle_type,
  v.passenger_capacity,
  v.luggage_capacity,
  -- Normalize Provider Name
  CASE 
    WHEN l.provider_type = 'company' THEN c.name
    ELSE p.full_name
  END AS provider_name,
  -- Normalize Provider Avatar/Logo
  CASE 
    WHEN l.provider_type = 'company' THEN c.logo_url
    ELSE p.avatar_url
  END AS provider_image,
  -- Provider ID
  CASE 
    WHEN l.provider_type = 'company' THEN c.id
    ELSE p.id
  END AS provider_entity_id
FROM public.listings l
JOIN public.vehicles v ON l.vehicle_id = v.id
LEFT JOIN public.companies c ON l.provider_id = c.id AND l.provider_type = 'company'
LEFT JOIN public.profiles p ON l.provider_id = p.id AND l.provider_type = 'private'
WHERE l.status = 'active';

-- ==========================================
-- FUNCTIONS
-- ==========================================

CREATE OR REPLACE FUNCTION public.handle_new_user() 
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url, role)
  VALUES (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url', 'tourist')
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- ==========================================
-- REVIEWS TABLE
-- ==========================================
CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) not null,
  tour_id uuid references public.tours(id),
  business_spot_id uuid references public.business_spots(id),
  driver_id uuid references public.profiles(id),
  rating int not null,
  title text,
  content text,
  created_at timestamptz default now()
);

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Reviews are viewable by everyone" ON public.reviews;
DROP POLICY IF EXISTS "Users can create reviews" ON public.reviews;
DROP POLICY IF EXISTS "Users can update own reviews" ON public.reviews;
DROP POLICY IF EXISTS "Users can delete own reviews" ON public.reviews;

CREATE POLICY "Reviews are viewable by everyone" ON public.reviews FOR SELECT USING (true);
CREATE POLICY "Users can create reviews" ON public.reviews FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own reviews" ON public.reviews FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own reviews" ON public.reviews FOR DELETE USING (auth.uid() = user_id);
 
-- ==========================================
-- PERFORMANCE INDEXES (Optimization for High Scale)
-- ==========================================

-- Profiles
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_company_id ON public.profiles(company_id);
CREATE INDEX IF NOT EXISTS idx_profiles_hourly_rate ON public.profiles(hourly_rate);

-- Vehicles
CREATE INDEX IF NOT EXISTS idx_vehicles_company_id ON public.vehicles(company_id);
CREATE INDEX IF NOT EXISTS idx_vehicles_driver_id ON public.vehicles(driver_id);

-- Listings
CREATE INDEX IF NOT EXISTS idx_listings_provider ON public.listings(provider_id, provider_type);
CREATE INDEX IF NOT EXISTS idx_listings_status ON public.listings(status);

-- Bookings
CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON public.bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_listing_id ON public.bookings(listing_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON public.bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_assigned_driver ON public.bookings(assigned_driver_id);

-- Business Spots
CREATE INDEX IF NOT EXISTS idx_business_spots_owner_id ON public.business_spots(owner_id);
CREATE INDEX IF NOT EXISTS idx_business_spots_type ON public.business_spots(business_type);

-- Reviews
CREATE INDEX IF NOT EXISTS idx_reviews_tour_id ON public.reviews(tour_id);
CREATE INDEX IF NOT EXISTS idx_reviews_spot_id ON public.reviews(business_spot_id);
CREATE INDEX IF NOT EXISTS idx_reviews_driver_id ON public.reviews(driver_id);

-- Full-Text Search Optimization (GIN Indexes)
CREATE INDEX IF NOT EXISTS idx_listings_search ON public.listings USING GIN (to_tsvector('english', COALESCE(description, '')));
CREATE INDEX IF NOT EXISTS idx_business_spots_search ON public.business_spots USING GIN (to_tsvector('english', name || ' ' || COALESCE(description, '')));

-- Grant permissions
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;

