"use server";

import { redirect } from "next/navigation";
import { isCloudMode } from "@/lib/auth";
import { fail, type ActionResult } from "@/lib/actions";
import { createClient } from "@/lib/supabase/server";
import { resetLocalData } from "@/lib/local/db";
import { deleteAccountSchema, resetLocalSchema } from "@/lib/validation";

/**
 * Cloud mode: permanently delete the Supabase auth user and every owned row
 * (the schema cascades from auth.users).
 *
 * Local mode: wipe the single local workspace. There is no account to delete.
 */
export async function deleteAccount(input: { confirmation: string }): Promise<ActionResult> {
  if (isCloudMode()) {
    const parsed = deleteAccountSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: 'Type "DELETE MY ACCOUNT" exactly to confirm.' };
    }
    try {
      const supabase = await createClient();
      if (!supabase) throw new Error("Supabase is not configured.");
      const { error } = await supabase.rpc("delete_my_account");
      if (error) throw new Error(error.message);
      await supabase.auth.signOut();
    } catch (error) {
      return fail(
        error,
        "Account deletion failed. If this persists, delete the user from Supabase Authentication → Users.",
      );
    }
    redirect("/login?deleted=1");
  }

  const parsed = resetLocalSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: 'Type "RESET LOCAL DATA" exactly to confirm.' };
  }
  try {
    await resetLocalData();
  } catch {
    return fail(
      new Error("reset failed"),
      "The local workspace could not be reset. Close other LOCKIN windows and try again.",
    );
  }
  redirect("/dashboard?reset=1");
}

/** Kept as an alias so older imports keep working. */
export const resetWorkspace = deleteAccount;
