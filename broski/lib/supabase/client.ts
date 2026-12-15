"use client";
import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_URL, SUPABASE_ANON_KEY, hasSupabase } from "./config";

let client: ReturnType<typeof createBrowserClient> | null = null;
export function browserClient() {
  if (!hasSupabase) return null;
  if (!client) client = createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return client;
}
