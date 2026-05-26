/**
 * Supabase client for mobile auth.
 *
 * Session (access + refresh JWT) persists into iOS Keychain / Android Keystore
 * via SecureStoreAdapter — see services/secureStorage.ts. The anon key is used
 * here; the backend uses the service-role key for DB access.
 */

import { createClient } from "@supabase/supabase-js";
import { SecureStoreAdapter } from "./secureStorage";

const SUPABASE_URL = "https://tqrrkjwsyozzrdnqvgqu.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Q7O1WSoqYj8jUd-jz6YqKw_xaudQE_n";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: SecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
