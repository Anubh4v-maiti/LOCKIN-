import { redirect } from "next/navigation";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { todayInTimeZone } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";
import { normalizeProfile, PROFILE_COLUMNS } from "@/lib/profile";
import type { AppContext, Profile } from "@/lib/types";

export async function getOptionalUser(): Promise<{
  supabase: SupabaseClient;
  user: User | null;
  profile: Profile | null;
} | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null };
  const { data } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", user.id)
    .maybeSingle();
  return {
    supabase,
    user,
    profile: data ? normalizeProfile(data as Record<string, unknown>) : null,
  };
}

/** Require a signed-in user and a profile. Redirects are handled server-side. */
export async function requireUser(): Promise<AppContext & { supabase: SupabaseClient }> {
  const supabase = await createClient();
  if (!supabase) redirect("/setup");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  let { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", user.id)
    .maybeSingle();

  if (!data && !error) {
    // The signup trigger normally creates this row. If it is missing (for
    // example if the schema was applied after the account existed), create it.
    const { data: created, error: createError } = await supabase
      .from("profiles")
      .insert({
        id: user.id,
        display_name:
          (user.user_metadata?.display_name as string | undefined) ??
          user.email?.split("@")[0] ??
          "LOCKIN user",
        timezone: "UTC",
      })
      .select(PROFILE_COLUMNS)
      .single();
    if (createError) {
      throw new Error("Your profile could not be loaded. Check the database setup.");
    }
    data = created;
  }

  if (!data) {
    throw new Error("Your profile could not be loaded. Check the database setup.");
  }

  const profile = normalizeProfile(data as Record<string, unknown>);
  return {
    supabase,
    userId: user.id,
    email: user.email ?? "",
    profile,
    today: todayInTimeZone(profile.timezone),
  };
}
