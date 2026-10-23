export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return {
    url,
    anonKey,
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
