"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { fail, type ActionResult } from "@/lib/actions";
import { deleteAccountSchema } from "@/lib/validation";

export async function deleteAccount(input: { confirmation: string }): Promise<ActionResult> {
  const parsed = deleteAccountSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: 'Type "DELETE MY ACCOUNT" exactly to confirm.' };
  }
  try {
    const { supabase } = await requireUser();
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
