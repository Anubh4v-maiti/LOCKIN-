/**
 * LOCKIN runs in one of two modes:
 *
 * - "supabase": real accounts + per-user Postgres rows (set the two public
 *   NEXT_PUBLIC_SUPABASE_* variables below).
 * - "local": a single private workspace stored in .lockin-data/data.json (or
 *   Netlify Blobs). Used when Supabase is not configured, e.g. offline dev.
 */

export type SupabaseEnv = {
  url: string | undefined;
  anonKey: string | undefined;
  configured: boolean;
};

export function getSupabaseEnv(): SupabaseEnv {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return {
    url,
    anonKey,
    // Only https endpoints are accepted so a typo cannot silently send auth
    // traffic somewhere unexpected.
    configured: Boolean(url && anonKey && url.startsWith("https://")),
  };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseEnv().configured;
}

export function appUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, "");
  const netlify = process.env.URL?.trim();
  if (netlify) return netlify.replace(/\/$/, "");
  return "http://localhost:3000";
}

export function aiConfigured(): boolean {
  return Boolean(
    process.env.OPENAI_API_KEY?.trim() &&
      process.env.ENABLE_AI_INSIGHTS === "true",
  );
}
