import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://frwfhwwclbutljjltjkt.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp2b2N3YXJ2YnN6c2R0Y3pzeGx4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI1NDE3NDQsImV4cCI6MjA4ODExNzc0NH0.qhtk3M4eH4NY3R0Eb_ckSeQHT4D4GBRiWjOIpFPhvRI';

if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_ANON_KEY) {
  console.warn('Using provided Supabase credentials as fallback.');
}

export const supabase = createClient(
  supabaseUrl,
  supabaseAnonKey
);
