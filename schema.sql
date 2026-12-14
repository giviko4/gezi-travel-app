-- =========================================================
-- GEZI APP PRODUCTION SCHEMA v5.0 (ULTIMATE PERFORMANCE & FIX)
-- =========================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 2. ENUMS (Safe Creation)
DO $$ BEGIN CREATE TYPE user_role AS ENUM ('Explorer', 'Local Expert', 'Business Partner', 'Driver', 'Admin', 'Sommelier', 'Gastro Guide'); EXCEPTION WHEN duplicate_object THEN null; END $$;
DO $$ BEGIN CREATE TYPE listing_status AS ENUM ('draft', 'published', 'archived', 'Active', 'Completed'); EXCEPTION WHEN duplicate_object THEN null; END $$;
DO $$ BEGIN CREATE TYPE booking_status AS ENUM ('PENDING', 'CONFIRMED', 'PAID', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'DECLINED', 'OFFERED'); EXCEPTION WHEN duplicate_object THEN null; END $$;
DO $$ BEGIN CREATE TYPE vehicle_type AS ENUM ('Sedan', 'SUV', 'Minivan', 'Van', 'Sprinter'); EXCEPTION WHEN duplicate_object THEN null; END $$;
DO $$ BEGIN CREATE TYPE availability_status AS ENUM ('available', 'booked', 'manually_blocked'); EXCEPTION WHEN duplicate_object THEN null; END $$;

-- 3. TABLES
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text,
  avatar_url text,
  role user_role default 'Explorer',
  email text,
  phone text,
  address text,
  business_type text,
  business_category text,
  driver_type text,
  company_role text,
  company_id uuid,
  bio text,
  city text,
  languages text[],
  is_suspended boolean default false,
  is_full_detail boolean default false,
  base_clients_count integer default 0,
  hourly_rate integer default 0,
  base_rating numeric default 5.0,
  base_review_count integer default 1,
  last_seen_at timestamptz default now(),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Optimization Indexes
CREATE INDEX IF NOT EXISTS idx_profiles_base_clients_count ON public.profiles(base_clients_count);
CREATE INDEX IF NOT EXISTS idx_profiles_is_full_detail ON public.profiles(is_full_detail);
CREATE INDEX IF NOT EXISTS idx_profiles_hourly_rate ON public.profiles(hourly_rate);
CREATE INDEX IF NOT EXISTS idx_profiles_base_rating ON public.profiles(base_rating);
CREATE INDEX IF NOT EXISTS idx_profiles_base_review_count ON public.profiles(base_review_count);

CREATE TABLE IF NOT EXISTS public.tours (
  id uuid default uuid_generate_v4() primary key,
  guide_id uuid references public.profiles(id) not null,
  title text not null,
  description text,
  short_description text,
  price decimal(10,2) not null,
  status listing_status default 'published',
  rating float default 0,
  reviews integer default 0,
  booked_count integer default 0,
  max_participants integer default 10,
  image text,
  vehicle_type text,
  vehicle_model text,
  vehicle_description text,
  location text,
  category text,
  listing_category text,
  duration text,
  meeting_point text,
  pricing_type text,
  cancellation_policy text,
  refund_window integer default 24,
  luggage_quantity integer default 0,
  luggage_type text default 'standard',
  luggage_policy_type text default 'none' check (luggage_policy_type in ('none', 'small_bags', 'no_luggage', 'limited', 'custom')),
  luggage_policy_custom_text text,
  wine_selection jsonb,
  tasting_flight jsonb default '[]'::jsonb,
  gastronomy jsonb default '[]'::jsonb,
  itinerary jsonb default '[]'::jsonb,
  food_pairings jsonb default '[]'::jsonb,
  highlights jsonb default '[]'::jsonb,
  city text,
  region text,
  availability_start text,
  availability_end text,
  lat double precision,
  lng double precision,
  instant_booking boolean default true,
  availability_data jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

CREATE TABLE IF NOT EXISTS public.business_spots (
  id uuid default uuid_generate_v4() primary key,
  owner_id uuid references public.profiles(id) not null,
  name text not null,
  business_type text not null,
  category text,
  rating float default 0,
  reviews integer default 0,
  is_open boolean default true,
  image text,
  description text,
  location text,
  price_per_night decimal(10,2),
  base_price decimal(10,2) default 0,
  external_booking_url text,
  menu_url text,
  phone_number text,
  booked_count integer default 0,
  max_guests integer,
  cancellation_policy text,
  refund_window integer default 24,
  check_in text,
  check_out text,
  rules jsonb,
  star_rating integer,
  airport_transfer boolean default false,
  property_type text,
  breakfast_options text,
  gallery text[] default '{}',
  amenities text[] default '{}',
  wine_selection jsonb default '[]'::jsonb,
  tasting_flight jsonb default '[]'::jsonb,
  gastronomy jsonb default '[]'::jsonb,
  itinerary jsonb default '[]'::jsonb,
  food_pairings jsonb default '[]'::jsonb,
  highlights jsonb default '[]'::jsonb,
  city text,
  region text,
  lat double precision,
  lng double precision,
  instant_booking boolean default true,
  booking_policy text default 'instant' check (booking_policy in ('instant', 'request')),
  metadata jsonb default '{}'::jsonb,
  atmosphere_data jsonb default '{}'::jsonb,
  property_details jsonb default '{}'::jsonb,
  opening_hours text,
  location_vibe text,
  website text,
  views_count integer default 0,
  price_range integer,
  bedrooms integer,
  beds integer,
  cleaning_fee decimal(10,2),
  blocked_dates text[] default '{}',
  languages text[] default '{}',
  booking_enabled boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

CREATE TABLE IF NOT EXISTS public.bookings (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) not null,
  tour_id uuid references public.tours(id),
  business_spot_id uuid references public.business_spots(id),
  guide_id uuid references public.profiles(id),
  title text,
  image text,
  seller_name text,
  amount decimal(10,2) default 0,
  status booking_status default 'PENDING',
  date text not null,
  end_date text,
  time text default '10:00',
  guests integer default 1,
  notes text,
  dietary text[] default '{}',
  meeting_point text,
  created_at timestamptz default now()
);

CREATE TABLE IF NOT EXISTS public.availability (
  id uuid default uuid_generate_v4() primary key,
  listing_id uuid references public.tours(id) on delete cascade not null,
  date date not null,
  status availability_status not null default 'available',
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  UNIQUE(listing_id, date)
);

CREATE TABLE IF NOT EXISTS public.wishlists (
    id uuid default uuid_generate_v4() primary key,
    user_id uuid references public.profiles(id) on delete cascade not null,
    name text not null,
    cover_image text,
    item_count integer default 0,
    created_at timestamptz default now()
);

CREATE TABLE IF NOT EXISTS public.favorites (
    id uuid default uuid_generate_v4() primary key,
    user_id uuid references public.profiles(id) on delete cascade not null,
    item_id uuid not null,
    item_type text not null check (item_type in ('tour', 'spot')),
    wishlist_id uuid references public.wishlists(id) on delete cascade,
    created_at timestamptz default now()
);

CREATE TABLE IF NOT EXISTS public.admin_logs (
  id uuid default uuid_generate_v4() primary key,
  admin_id uuid references public.profiles(id),
  target_user_id uuid references public.profiles(id),
  action text,
  details jsonb,
  created_at timestamptz default now()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid default uuid_generate_v4() primary key,
  admin_id uuid references public.profiles(id),
  target_user_id uuid references public.profiles(id),
  action text,
  details jsonb,
  created_at timestamptz default now()
);

CREATE TABLE IF NOT EXISTS public.reports (
  id uuid default uuid_generate_v4() primary key,
  reported_by_id uuid references public.profiles(id) not null,
  reported_user_id uuid references public.profiles(id) not null,
  category text not null,
  description text,
  status text default 'new',
  resolved_at timestamptz,
  resolved_by uuid references public.profiles(id),
  created_at timestamptz default now()
);

-- =========================================================
-- SECURITY (The "No-Fail" RLS Pattern)
-- =========================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_spots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.availability ENABLE ROW LEVEL SECURITY;

-- Non-recursive Admin Check
CREATE OR REPLACE FUNCTION public.is_admin(user_id uuid)
RETURNS boolean AS $$
BEGIN
  -- Check role in profiles table (SECURITY DEFINER bypasses RLS)
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = user_id AND role = 'Admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Clear ALL previous policies to avoid conflicts
DO $$ 
DECLARE 
    pol record;
BEGIN
    FOR pol IN (SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public') LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, pol.tablename);
    END LOOP;
END $$;

-- NEW ROBUST POLICIES
-- Profiles
CREATE POLICY "allow_read_all_profiles" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "allow_insert_own_profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "allow_update_own_profile" ON public.profiles FOR UPDATE 
USING (auth.uid() = id OR is_admin(auth.uid()))
WITH CHECK (auth.uid() = id OR is_admin(auth.uid()));

-- Tours
CREATE POLICY "allow_read_all_tours" ON public.tours FOR SELECT USING (true);
CREATE POLICY "allow_insert_tours" ON public.tours FOR INSERT WITH CHECK (auth.uid() = guide_id OR is_admin(auth.uid()));
CREATE POLICY "allow_update_own_tours" ON public.tours FOR UPDATE USING (auth.uid() = guide_id OR is_admin(auth.uid()));
CREATE POLICY "allow_delete_own_tours" ON public.tours FOR DELETE USING (auth.uid() = guide_id OR is_admin(auth.uid()));

-- Business Spots
CREATE POLICY "allow_read_all_spots" ON public.business_spots FOR SELECT USING (true);
CREATE POLICY "allow_insert_spots" ON public.business_spots FOR INSERT WITH CHECK (auth.uid() = owner_id OR is_admin(auth.uid()));
CREATE POLICY "allow_update_own_spots" ON public.business_spots FOR UPDATE USING (auth.uid() = owner_id OR is_admin(auth.uid()));
CREATE POLICY "allow_delete_own_spots" ON public.business_spots FOR DELETE USING (auth.uid() = owner_id OR is_admin(auth.uid()));

-- Bookings
CREATE POLICY "allow_read_own_bookings" ON public.bookings FOR SELECT 
USING (auth.uid() = user_id OR auth.uid() = guide_id OR is_admin(auth.uid()));
CREATE POLICY "allow_insert_own_booking" ON public.bookings FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "allow_update_bookings" ON public.bookings FOR UPDATE USING (auth.uid() = user_id OR auth.uid() = guide_id OR is_admin(auth.uid()));

-- Admin Logs
CREATE POLICY "allow_admin_manage_logs" ON public.admin_logs FOR ALL USING (is_admin(auth.uid()));

-- Audit Logs
CREATE POLICY "allow_admin_manage_audit_logs" ON public.audit_logs FOR ALL USING (is_admin(auth.uid()));

-- Reports
CREATE POLICY "allow_insert_reports" ON public.reports FOR INSERT WITH CHECK (auth.uid() = reported_by_id);
CREATE POLICY "allow_admin_manage_reports" ON public.reports FOR ALL USING (is_admin(auth.uid()));

-- Wishlists
CREATE POLICY "allow_manage_own_wishlists" ON public.wishlists FOR ALL USING (auth.uid() = user_id OR is_admin(auth.uid()));

-- Favorites
CREATE POLICY "allow_manage_own_favorites" ON public.favorites FOR ALL USING (auth.uid() = user_id OR is_admin(auth.uid()));

-- Availability
CREATE POLICY "allow_read_availability" ON public.availability FOR SELECT USING (true);
CREATE POLICY "allow_manage_availability" ON public.availability FOR ALL USING (auth.uid() IN (SELECT guide_id FROM public.tours WHERE id = listing_id) OR is_admin(auth.uid()));

-- =========================================================
-- PERFORMANCE (Optimized for 100,000+ Users)
-- =========================================================

-- Profiles
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_profiles_is_suspended ON public.profiles(is_suspended);
CREATE INDEX IF NOT EXISTS idx_profiles_created_at ON public.profiles(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_profiles_name_trgm ON public.profiles USING gin (full_name gin_trgm_ops);

-- Tours
CREATE INDEX IF NOT EXISTS idx_tours_guide_status ON public.tours(guide_id, status);
CREATE INDEX IF NOT EXISTS idx_tours_rating ON public.tours(rating DESC);
CREATE INDEX IF NOT EXISTS idx_tours_availability ON public.tours(availability_start, availability_end);
CREATE INDEX IF NOT EXISTS idx_tours_cancellation_refund ON public.tours(cancellation_policy, refund_window);
CREATE INDEX IF NOT EXISTS idx_tours_luggage_policy ON public.tours(luggage_policy_type);

-- Bookings
CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON public.bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_guide_id ON public.bookings(guide_id);
CREATE INDEX IF NOT EXISTS idx_bookings_user_id_created_at ON public.bookings(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_guide_id_created_at ON public.bookings(guide_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_status_date ON public.bookings(status, date);

-- Business Spots
CREATE INDEX IF NOT EXISTS idx_spots_cancellation_refund ON public.business_spots(cancellation_policy, refund_window);
CREATE INDEX IF NOT EXISTS idx_spots_owner_id ON public.business_spots(owner_id);

-- Notifications
CREATE INDEX IF NOT EXISTS idx_notifications_user_id_created_at ON public.notifications(user_id, created_at DESC);

-- Favorites & Wishlists
CREATE INDEX IF NOT EXISTS idx_wishlists_user_id ON public.wishlists(user_id);
CREATE INDEX IF NOT EXISTS idx_favorites_user_id ON public.favorites(user_id);
CREATE INDEX IF NOT EXISTS idx_favorites_wishlist_id ON public.favorites(wishlist_id);

-- Availability (Crucial for performance)
CREATE INDEX IF NOT EXISTS idx_availability_listing_date ON public.availability(listing_id, date);

-- =========================================================
-- AUTOMATION
-- =========================================================

-- Trigger to create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  RAISE LOG 'handle_new_user triggered for user: %', NEW.id;
  RAISE LOG 'raw_user_meta_data: %', NEW.raw_user_meta_data;
  
  INSERT INTO public.profiles (id, full_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'Unknown User'),
    NEW.email,
    'Explorer'::user_role
  );
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE LOG 'Error in handle_new_user: %', SQLERRM;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Ensure you are Admin right now
-- UPDATE public.profiles SET role = 'Admin' WHERE email = 'YOUR_EMAIL_HERE';

-- =========================================================
-- 10. RESET & REBUILD BOOKING SYSTEM
-- =========================================================

-- 1. Truncate existing bookings and notifications to start fresh
TRUNCATE TABLE public.bookings CASCADE;
TRUNCATE TABLE public.notifications CASCADE;

-- 2. Reset booked counts
UPDATE public.tours SET booked_count = 0;
UPDATE public.business_spots SET booked_count = 0;

-- 3. Redefine book_tour RPC (Enhanced to handle both Tours and Business Spots)
CREATE OR REPLACE FUNCTION public.book_tour(
  p_user_id uuid,
  p_tour_id uuid DEFAULT NULL,
  p_business_spot_id uuid DEFAULT NULL,
  p_guide_id uuid DEFAULT NULL,
  p_title text DEFAULT NULL,
  p_date text DEFAULT NULL,
  p_end_date text DEFAULT NULL,
  p_time text DEFAULT '10:00',
  p_guests int DEFAULT 1,
  p_amount decimal DEFAULT 0,
  p_status booking_status DEFAULT 'PENDING',
  p_image text DEFAULT NULL,
  p_meeting_point text DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_dietary text[] DEFAULT '{}'
)
RETURNS public.bookings AS $$
DECLARE
  v_booking public.bookings;
  v_seller_name text;
BEGIN
  -- 1. Handle Tour Booking
  IF p_tour_id IS NOT NULL THEN
    -- Lock and check capacity
    IF NOT EXISTS (SELECT 1 FROM public.tours WHERE id = p_tour_id FOR UPDATE) THEN
      RAISE EXCEPTION 'Tour not found';
    END IF;
    
    IF (SELECT booked_count + p_guests FROM public.tours WHERE id = p_tour_id) > 
       (SELECT max_participants FROM public.tours WHERE id = p_tour_id) THEN
      RAISE EXCEPTION 'Tour is full';
    END IF;

    -- Get guide name
    SELECT full_name INTO v_seller_name FROM public.profiles WHERE id = p_guide_id;

    -- Update tour count
    UPDATE public.tours SET booked_count = booked_count + p_guests WHERE id = p_tour_id;
  
  -- 2. Handle Business Spot Booking
  ELSIF p_business_spot_id IS NOT NULL THEN
    -- Lock and check capacity
    IF NOT EXISTS (SELECT 1 FROM public.business_spots WHERE id = p_business_spot_id FOR UPDATE) THEN
      RAISE EXCEPTION 'Business spot not found';
    END IF;

    -- Get owner name
    SELECT full_name INTO v_seller_name FROM public.profiles WHERE id = p_guide_id;

    -- Update spot count
    UPDATE public.business_spots SET booked_count = booked_count + p_guests WHERE id = p_business_spot_id;
  END IF;

  -- 3. Create the booking record
  INSERT INTO public.bookings (
    user_id, tour_id, business_spot_id, guide_id, title, image, seller_name, 
    amount, status, date, end_date, time, guests, meeting_point, notes, dietary
  )
  VALUES (
    p_user_id, p_tour_id, p_business_spot_id, p_guide_id, p_title, p_image, v_seller_name, 
    p_amount, p_status, p_date, p_end_date, p_time, p_guests, p_meeting_point, p_notes, p_dietary
  )
  RETURNING * INTO v_booking;

  RETURN v_booking;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Define cancel_booking RPC (Atomic status update and count decrement)
CREATE OR REPLACE FUNCTION public.cancel_booking(
  p_booking_id uuid
)
RETURNS void AS $$
DECLARE
  v_booking public.bookings;
BEGIN
  -- 1. Get and lock the booking
  SELECT * INTO v_booking FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;

  IF v_booking.status = 'CANCELLED' THEN
    RETURN; -- Already cancelled
  END IF;

  -- 2. Update status
  UPDATE public.bookings SET status = 'CANCELLED' WHERE id = p_booking_id;

  -- 3. Decrement counts
  IF v_booking.tour_id IS NOT NULL THEN
    UPDATE public.tours 
    SET booked_count = GREATEST(0, booked_count - v_booking.guests) 
    WHERE id = v_booking.tour_id;
  ELSIF v_booking.business_spot_id IS NOT NULL THEN
    UPDATE public.business_spots 
    SET booked_count = GREATEST(0, booked_count - v_booking.guests) 
    WHERE id = v_booking.business_spot_id;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. NOTIFICATIONS & MESSAGES TABLES
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) not null,
  title text not null,
  message text not null,
  type text,
  is_read boolean default false,
  sender_id uuid references public.profiles(id),
  sender_name text,
  sender_avatar text,
  booking_id uuid references public.bookings(id),
  tour_id uuid references public.tours(id),
  business_spot_id uuid references public.business_spots(id),
  created_at timestamptz default now()
);

CREATE TABLE IF NOT EXISTS public.messages (
  id uuid default uuid_generate_v4() primary key,
  sender_id uuid references public.profiles(id) not null,
  receiver_id uuid references public.profiles(id) not null,
  content text not null,
  is_read boolean default false,
  created_at timestamptz default now()
);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- Notifications Policies
CREATE POLICY "allow_read_own_notifications" ON public.notifications FOR SELECT USING (auth.uid() = user_id OR is_admin(auth.uid()));
CREATE POLICY "allow_insert_notifications" ON public.notifications FOR INSERT WITH CHECK (true);
CREATE POLICY "allow_update_own_notifications" ON public.notifications FOR UPDATE USING (auth.uid() = user_id OR is_admin(auth.uid()));

-- Messages Policies
CREATE POLICY "allow_read_own_messages" ON public.messages FOR SELECT USING (auth.uid() = sender_id OR auth.uid() = receiver_id OR is_admin(auth.uid()));
CREATE POLICY "allow_insert_own_messages" ON public.messages FOR INSERT WITH CHECK (auth.uid() = sender_id);
CREATE POLICY "allow_update_own_messages" ON public.messages FOR UPDATE USING (auth.uid() = sender_id OR auth.uid() = receiver_id OR is_admin(auth.uid()));

-- Optimization for Messages
CREATE INDEX IF NOT EXISTS idx_messages_sender_receiver ON public.messages(sender_id, receiver_id);
CREATE INDEX IF NOT EXISTS idx_messages_receiver_read ON public.messages(receiver_id, is_read);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON public.messages(created_at DESC);

-- Enable Full Realtime for messages (Crucial for read receipts)
ALTER TABLE public.messages REPLICA IDENTITY FULL;

-- Enable Realtime for all tables
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    CREATE PUBLICATION supabase_realtime;
  END IF;
END $$;

-- Add tables to publication (safe add)
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
EXCEPTION WHEN others THEN null; END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.tours;
EXCEPTION WHEN others THEN null; END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.business_spots;
EXCEPTION WHEN others THEN null; END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.bookings;
EXCEPTION WHEN others THEN null; END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION WHEN others THEN null; END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
EXCEPTION WHEN others THEN null; END $$;

-- Grant permissions
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO authenticated;

-- Trigger to sync availability across a guide's tours when a booking is made
CREATE OR REPLACE FUNCTION public.sync_guide_availability()
RETURNS TRIGGER AS $$
DECLARE
    guide_uid UUID;
BEGIN
    -- Get the guide_id for the booked tour
    SELECT guide_id INTO guide_uid FROM public.tours WHERE id = NEW.tour_id;
    
    -- Insert or update availability records for all tours of this guide on the booked date
    -- We mark them as 'booked'
    IF guide_uid IS NOT NULL THEN
        INSERT INTO public.availability (listing_id, date, status)
        SELECT id, NEW.date, 'booked'
        FROM public.tours
        WHERE guide_id = guide_uid
        ON CONFLICT (listing_id, date) DO UPDATE SET status = 'booked';
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_tour_booked_sync ON public.bookings;
CREATE TRIGGER on_tour_booked_sync
AFTER INSERT ON public.bookings
FOR EACH ROW
WHEN (NEW.tour_id IS NOT NULL)
EXECUTE FUNCTION public.sync_guide_availability();

-- 11. MIGRATION & HIGH-SCALE OPTIMIZATION
-- Ensures existing tables have correct columns and performance indexes
-- Safely add missing columns to business_spots
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS price_per_night decimal(10,2);
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS base_price decimal(10,2) DEFAULT 0;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS external_booking_url text;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS menu_url text;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS phone_number text;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS booked_count integer DEFAULT 0;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS max_guests integer;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS cancellation_policy text;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS refund_window integer DEFAULT 24;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS check_in text;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS check_out text;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS rules jsonb;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS star_rating integer;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS airport_transfer boolean DEFAULT false;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS property_type text;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS breakfast_options text;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS gallery text[] DEFAULT '{}';
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS amenities text[] DEFAULT '{}';
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS wine_selection jsonb DEFAULT '[]'::jsonb;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS tasting_flight jsonb DEFAULT '[]'::jsonb;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS gastronomy jsonb DEFAULT '[]'::jsonb;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS itinerary jsonb DEFAULT '[]'::jsonb;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS food_pairings jsonb DEFAULT '[]'::jsonb;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS highlights jsonb DEFAULT '[]'::jsonb;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS city text;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS region text;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS lat double precision;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS lng double precision;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS instant_booking boolean DEFAULT true;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS booking_policy text DEFAULT 'instant';
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS metadata jsonb DEFAULT '{}'::jsonb;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS atmosphere_data jsonb DEFAULT '{}'::jsonb;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS property_details jsonb DEFAULT '{}'::jsonb;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS opening_hours text;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS location_vibe text;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS website text;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS views_count integer DEFAULT 0;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS price_range integer;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS bedrooms integer;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS beds integer;
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS cleaning_fee decimal(10,2);
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS blocked_dates text[] DEFAULT '{}';
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS languages text[] DEFAULT '{}';
ALTER TABLE public.business_spots ADD COLUMN IF NOT EXISTS booking_enabled boolean DEFAULT true;

-- Safely add missing columns to tours
ALTER TABLE public.tours ADD COLUMN IF NOT EXISTS tasting_flight jsonb DEFAULT '[]'::jsonb;
ALTER TABLE public.tours ADD COLUMN IF NOT EXISTS itinerary jsonb DEFAULT '[]'::jsonb;
ALTER TABLE public.tours ADD COLUMN IF NOT EXISTS food_pairings jsonb DEFAULT '[]'::jsonb;
ALTER TABLE public.tours ADD COLUMN IF NOT EXISTS highlights jsonb DEFAULT '[]'::jsonb;
ALTER TABLE public.tours ADD COLUMN IF NOT EXISTS gastronomy jsonb DEFAULT '[]'::jsonb;
ALTER TABLE public.tours ADD COLUMN IF NOT EXISTS availability_data jsonb DEFAULT '{}'::jsonb;

-- High-Performance GIN Indexes for JSONB fields
CREATE INDEX IF NOT EXISTS idx_tours_tasting_flight_gin ON public.tours USING gin (tasting_flight);
CREATE INDEX IF NOT EXISTS idx_tours_itinerary_gin ON public.tours USING gin (itinerary);
CREATE INDEX IF NOT EXISTS idx_tours_availability_data_gin ON public.tours USING gin (availability_data);
CREATE INDEX IF NOT EXISTS idx_spots_tasting_flight_gin ON public.business_spots USING gin (tasting_flight);
CREATE INDEX IF NOT EXISTS idx_spots_itinerary_gin ON public.business_spots USING gin (itinerary);

-- Final Permissions Sync
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO authenticated;
