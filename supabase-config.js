export const SUPABASE_URL = "https://tamcvcejlaonyntlutsr.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_aHVsWMyxzgUNezKLOJ7y8g_P_oMI9ox";

export function isSupabaseConfigured() {
  return (
    Boolean(SUPABASE_URL) &&
    Boolean(SUPABASE_ANON_KEY) &&
    !SUPABASE_ANON_KEY.includes("sb_publishable_aHVsWMyxzgUNezKLOJ7y8g_P_oMI9ox")
  );
}
