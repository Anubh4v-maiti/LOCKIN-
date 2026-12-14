import { redirect } from "next/navigation";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { todayInTimeZone } from "@/lib/date";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { createLocalClient, LOCAL_EMAIL, LOCAL_USER_ID } from "@/lib/local/db";
import { normalizeProfile, PROFILE_COLUMNS } from "@/lib/profile";
import type { AppContext, Profile } from "@/lib/types";

/**
 * LOCKIN supports two storage modes:
 *
 * - "cloud": Supabase Auth + Postgres. Every visitor has their own account and
 *   their rows are isolated by Row Level Security.
 * - "local": no database credentials were provided, so the app falls back to
 *   the single private workspace in .lockin-data/data.json. This keeps offline
 *   development working; it is not multi-user.
 */
export type AccountMode = "cloud" | "local";

/** True when Supabase credentials are present and the app is multi-user. */
export function isCloudMode(): boolean {
  return isSupabaseConfigured();
}

/** The local JSON client implements the same query surface as Supabase. */
function localClient(): SupabaseClient {
  return createLocalClient() as unknown as SupabaseClient;
}

/** Return a client for whichever mode is active. */
export async function getDbClient(): Promise<{ supabase: SupabaseClient; mode: AccountMode }> {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    // A configured environment should always produce a client. If it does not,
    // surface the problem instead of silently writing to local JSON.
    if (!supabase) throw new Error("Supabase is configured but the client could not be created.");
    return { supabase, mode: "cloud" };
  }
  return { supabase: localClient(), mode: "local" };
}

async function loadOrCreateProfile(
  supabase: SupabaseClient,
  userId: string,
  fallbackName: string,
): Promise<Profile> {
  const { data } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", userId)
    .maybeSingle();
  if (data) return normalizeProfile(data as Record<string, unknown>);

  const { data: created, error } = await supabase
    .from("profiles")
    .insert({
      id: userId,
      display_name: fallbackName,
      timezone: "UTC",
    })
    .select(PROFILE_COLUMNS)
    .single();

  if (error || !created) {
    throw new Error("Your profile could not be loaded. Check the database setup.");
  }
  return normalizeProfile(created as Record<string, unknown>);
}

export async function getOptionalUser(): Promise<{
  supabase: SupabaseClient;
  user: User | { id: string; email: string; user_metadata: { display_name: string } } | null;
  profile: Profile | null;
  mode: AccountMode;
} | null> {
  if (!isSupabaseConfigured()) {
    const supabase = localClient();
    const profile = await loadOrCreateProfile(supabase, LOCAL_USER_ID, "You");
    return {
      supabase,
      user: {
        id: LOCAL_USER_ID,
        email: LOCAL_EMAIL,
        user_metadata: { display_name: profile.display_name ?? "You" },
      },
      profile,
      mode: "local",
    };
  }

  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null, mode: "cloud" };

  const { data } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", user.id)
    .maybeSingle();

  return {
    supabase,
    user,
    profile: data ? normalizeProfile(data as Record<string, unknown>) : null,
    mode: "cloud",
  };
}

/** Require a signed-in user and a profile. Redirects are handled server-side. */
export async function requireUser(): Promise<
  AppContext & { supabase: SupabaseClient; mode: AccountMode }
> {
  if (!isSupabaseConfigured()) {
    const supabase = localClient();
    const profile = await loadOrCreateProfile(supabase, LOCAL_USER_ID, "You");
    return {
      supabase,
      userId: LOCAL_USER_ID,
      email: LOCAL_EMAIL,
      profile,
      today: todayInTimeZone(profile.timezone),
      mode: "local",
    };
  }

  const supabase = await createClient();
  if (!supabase) redirect("/setup");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const profile = await loadOrCreateProfile(
    supabase,
    user.id,
    (user.user_metadata?.display_name as string | undefined) ??
      user.email?.split("@")[0] ??
      "LOCKIN user",
  );

  return {
    supabase,
    userId: user.id,
    email: user.email ?? "",
    profile,
    today: todayInTimeZone(profile.timezone),
    mode: "cloud",
  };
}
