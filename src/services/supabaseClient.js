import { createClient } from '@supabase/supabase-js';

// 1. Grab your environment variables securely from Vite's import.meta
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// 2. Fail-safe check during development to make sure your .env.local is working
if (!supabaseUrl || !supabaseAnonKey) {
  console.error(
    "Supabase configuration missing! Make sure you have created your .env.local file with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY."
  );
}

// 3. Initialize and export a single, shared instance of the Supabase Client
export const supabase = createClient(supabaseUrl, supabaseAnonKey);
