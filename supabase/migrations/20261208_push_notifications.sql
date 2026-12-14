-- Push Notifications Device Tokens Table & Safe Token Reassignment RPC
CREATE TABLE IF NOT EXISTS public.push_tokens (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE,
  platform text NOT NULL DEFAULT 'android',
  language text NOT NULL DEFAULT 'en',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.push_tokens
  ADD COLUMN IF NOT EXISTS language text NOT NULL DEFAULT 'en';

CREATE INDEX IF NOT EXISTS idx_push_tokens_user_id ON public.push_tokens(user_id);

ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_select_own_push_tokens" ON public.push_tokens;
CREATE POLICY "allow_select_own_push_tokens"
  ON public.push_tokens FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "allow_insert_own_push_tokens" ON public.push_tokens;
CREATE POLICY "allow_insert_own_push_tokens"
  ON public.push_tokens FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "allow_update_own_push_tokens" ON public.push_tokens;
CREATE POLICY "allow_update_own_push_tokens"
  ON public.push_tokens FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "allow_delete_own_push_tokens" ON public.push_tokens;
CREATE POLICY "allow_delete_own_push_tokens"
  ON public.push_tokens FOR DELETE
  USING (auth.uid() = user_id);

-- Safely registers or reassigns a physical device's FCM token + preferred language to the authenticated user
DROP FUNCTION IF EXISTS public.register_push_token(text, text);
CREATE OR REPLACE FUNCTION public.register_push_token(
  p_token text,
  p_platform text DEFAULT 'android',
  p_language text DEFAULT 'en'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_lang text := CASE
    WHEN lower(coalesce(trim(p_language), '')) IN ('en', 'ka', 'ru') THEN lower(trim(p_language))
    ELSE 'en'
  END;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_token IS NULL OR length(trim(p_token)) = 0 THEN
    RETURN;
  END IF;

  INSERT INTO public.push_tokens (user_id, token, platform, language, updated_at)
  VALUES (v_uid, trim(p_token), COALESCE(NULLIF(trim(p_platform), ''), 'android'), v_lang, now())
  ON CONFLICT (token)
  DO UPDATE SET
    user_id = v_uid,
    platform = EXCLUDED.platform,
    language = EXCLUDED.language,
    updated_at = now();
END;
$$;

REVOKE ALL ON FUNCTION public.register_push_token(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_push_token(text, text, text) TO authenticated;
