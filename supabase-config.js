export const SUPABASE_URL = "https://tamcvcejlaonyntlutsr.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_aHVsWMVyxzgUNezKL0J7y8g_P_oMI9ox";

export function isSupabaseConfigured() {
  return (
    Boolean(SUPABASE_URL) &&
    Boolean(SUPABASE_ANON_KEY) &&
    SUPABASE_ANON_KEY.trim().length > 10
  );
}
