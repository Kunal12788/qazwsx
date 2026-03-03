import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://zvocwarvbszsdtdczsxlx.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp2b2N3YXJ2YnN6c2R0Y3pzeGx4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI1NDE3NDQsImV4cCI6MjA4ODExNzc0NH0.qhtk3M4eH4NY3R0Eb_ckSeQHT4D4GBRiWjOIpFPhvRI';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function check() {
  const { data, error } = await supabase.from('users').select('*');
  console.log('Users:', data);
  console.log('Error:', error);
}

check();
