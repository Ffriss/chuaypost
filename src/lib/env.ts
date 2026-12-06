// Public Supabase settings (safe to expose to the browser; access is limited by RLS).
// Next.js inlines NEXT_PUBLIC_* values at build time, so they must be read with
// literal property access, not process.env[name].
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY. Copy .env.example to .env.local and fill them in.",
  );
}

export const publicEnv = { supabaseUrl, supabaseAnonKey };
