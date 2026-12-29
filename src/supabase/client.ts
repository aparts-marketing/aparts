import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | undefined;

/** Optional during the demo. Creates one browser client when first needed. */
export function getSupabaseClient(): SupabaseClient | undefined {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !publishableKey) return undefined;

  if (!publishableKey.startsWith("sb_publishable_")) {
    throw new Error("Use a Supabase publishable key in the browser.");
  }

  return (client ??= createClient(url, publishableKey));
}
