"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { appUrl } from "@/lib/env";
import { safeNextPath } from "@/lib/utils";

export type AuthState = { error?: string; message?: string } | null;

const emailSchema = z.string().trim().email("Enter a valid email address.");
const passwordSchema = z.string().min(8, "Use at least 8 characters.").max(72);

function authErrorMessage(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) return "Email or password is incorrect.";
  if (lower.includes("email not confirmed"))
    return "Please confirm your email address first. Check your inbox for the confirmation link.";
  if (lower.includes("user already registered")) return "An account with that email already exists.";
  if (lower.includes("rate limit") || lower.includes("too many"))
    return "Too many attempts. Please wait a minute and try again.";
  if (lower.includes("password should be")) return message;
  return message;
}

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = emailSchema.safeParse(formData.get("email"));
  const password = z.string().min(1, "Enter your password.").safeParse(formData.get("password"));
  const next = safeNextPath(String(formData.get("next") ?? "/dashboard"));

  if (!email.success) return { error: email.error.issues[0].message };
  if (!password.success) return { error: password.error.issues[0].message };

  const supabase = await createClient();
  if (!supabase) return { error: "LOCKIN is not connected to a database yet." };

  const { error } = await supabase.auth.signInWithPassword({
    email: email.data,
    password: password.data,
  });
  if (error) return { error: authErrorMessage(error.message) };

  redirect(next);
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const displayName = z
    .string()
    .trim()
    .min(1, "Add your name.")
    .max(80)
    .safeParse(formData.get("display_name"));
  const email = emailSchema.safeParse(formData.get("email"));
  const password = passwordSchema.safeParse(formData.get("password"));

  if (!displayName.success) return { error: displayName.error.issues[0].message };
  if (!email.success) return { error: email.error.issues[0].message };
  if (!password.success) return { error: password.error.issues[0].message };

  const supabase = await createClient();
  if (!supabase) return { error: "LOCKIN is not connected to a database yet." };

  const timezone =
    typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC";

  const { data, error } = await supabase.auth.signUp({
    email: email.data,
    password: password.data,
    options: {
      data: { display_name: displayName.data, timezone },
      emailRedirectTo: `${appUrl()}/auth/callback?next=/dashboard`,
    },
  });

  if (error) return { error: authErrorMessage(error.message) };

  if (data.session) redirect("/dashboard");

  return {
    message:
      "Check your inbox to confirm your email, then sign in. If emails are not arriving, confirm that email auth is enabled in Supabase.",
  };
}

export async function sendMagicLink(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = emailSchema.safeParse(formData.get("email"));
  if (!email.success) return { error: email.error.issues[0].message };

  const supabase = await createClient();
  if (!supabase) return { error: "LOCKIN is not connected to a database yet." };

  const { error } = await supabase.auth.signInWithOtp({
    email: email.data,
    options: {
      emailRedirectTo: `${appUrl()}/auth/callback?next=/dashboard`,
      shouldCreateUser: false,
    },
  });
  if (error) return { error: authErrorMessage(error.message) };

  return { message: "Magic link sent. Check your inbox and open the link on this device." };
}

export async function requestPasswordReset(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = emailSchema.safeParse(formData.get("email"));
  if (!email.success) return { error: email.error.issues[0].message };

  const supabase = await createClient();
  if (!supabase) return { error: "LOCKIN is not connected to a database yet." };

  const { error } = await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${appUrl()}/auth/callback?next=/reset-password`,
  });
  if (error) return { error: authErrorMessage(error.message) };

  return {
    message: "If an account exists for that email, a password reset link is on its way.",
  };
}

export async function updatePassword(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const password = passwordSchema.safeParse(formData.get("password"));
  if (!password.success) return { error: password.error.issues[0].message };

  const supabase = await createClient();
  if (!supabase) return { error: "LOCKIN is not connected to a database yet." };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Your reset link has expired. Request a new one." };

  const { error } = await supabase.auth.updateUser({ password: password.data });
  if (error) return { error: authErrorMessage(error.message) };

  redirect("/dashboard");
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  redirect("/login");
}
