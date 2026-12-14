-- Optimized migration for adding review titles
-- Adding a nullable column without a default value is a metadata-only operation in PostgreSQL (v11+)
-- and is instantaneous regardless of the table size.

ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS title text;

-- If you plan to search or filter by titles in the future, we can add an index.
-- However, for typical display-only usage, adding an index would be unnecessary overhead.
-- CREATE INDEX IF NOT EXISTS idx_reviews_title ON public.reviews (title);
