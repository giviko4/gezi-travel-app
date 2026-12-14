-- Migration: Add hourly_rate to profiles
-- Date: 2026-06-04

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS hourly_rate integer DEFAULT 0;

-- Index for performance
CREATE INDEX IF NOT EXISTS idx_profiles_hourly_rate ON public.profiles(hourly_rate);
