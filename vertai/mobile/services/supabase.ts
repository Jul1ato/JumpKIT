/**
 * Supabase client for mobile auth.
 *
 * Uses AsyncStorage for token persistence (works in Expo Go and dev builds).
 * The anon key is used here — the backend uses the service role key for DB access.
 */

import { createClient } from "@supabase/supabase-js";
import AsyncStorage from "@react-native-async-storage/async-storage";

const SUPABASE_URL = "https://tqrrkjwsyozzrdnqvgqu.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Q7O1WSoqYj8jUd-jz6YqKw_xaudQE_n";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
