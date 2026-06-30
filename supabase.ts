import { createClient } from '@supabase/supabase-js';

const isDev = import.meta.env.DEV;

let supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || 'https://cjrvmtcfcyymcmpsdxgb.supabase.co').trim();
if (supabaseUrl.endsWith('/')) {
   supabaseUrl = supabaseUrl.slice(0, -1);
}
const supabaseKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNqcnZtdGNmY3l5bWNtcHNkeGdiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQyNjc4NzcsImV4cCI6MjA4OTg0Mzg3N30.kI981N-1A7kD62drgtUbDov1U0Yx2N-CoQ2EfqnwCuw').trim();

if (!supabaseUrl.startsWith('https://')) {
   console.error('CRITICAL: Supabase URL must start with https://. Current URL:', supabaseUrl);
}

// Standard Supabase keys usually start with 'eyJ', but some integrations use 'sb_'
if (!supabaseKey) {
  console.warn('Supabase API Key is missing. Please set VITE_SUPABASE_ANON_KEY in your environment variables.');
} else if (!supabaseKey.startsWith('eyJ') && !supabaseKey.startsWith('sb_')) {
  console.error('CRITICAL: Supabase API Key format is invalid. Current key starts with:', supabaseKey.substring(0, 15));
}

export const supabase = createClient(supabaseUrl, supabaseKey || 'MISSING_KEY', {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  },
  // In dev mode, suppress realtime heartbeats to avoid unnecessary WebSocket traffic
  ...(isDev ? {
    realtime: {
      params: { eventsPerSecond: 0 }
    },
    global: {
      headers: { 'X-Stealth-Mode': 'dev' }
    }
  } : {})
});

if (isDev) {
  console.log('[Stealth] 🔇 Dev mode — Supabase realtime suppressed, stealth headers active.');
}
