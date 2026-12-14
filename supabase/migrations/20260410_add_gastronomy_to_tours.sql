-- Add gastronomy column to tours table
ALTER TABLE public.tours ADD COLUMN IF NOT EXISTS gastronomy jsonb DEFAULT '[]'::jsonb;

-- Add index for performance if needed (though jsonb isn't usually indexed this way unless searching inside)
-- But we add it for general query optimization
CREATE INDEX IF NOT EXISTS idx_tours_gastronomy ON public.tours USING gin (gastronomy);

-- Update schema cache (Supabase specific, usually happens automatically but good to note)
-- NOTIFY pgrst, 'reload schema';
