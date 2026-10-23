import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/utils";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const next = safeNextPath(url.searchParams.get("next"));

  if (!tokenHash || !type) {
    return NextResponse.redirect(new URL("/login?error=Invalid confirmation link.", url.origin));
  }

  const supabase = await createClient();
  if (!supabase) return NextResponse.redirect(new URL("/setup", url.origin));

  const { error } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: type as "signup" | "invite" | "magiclink" | "recovery" | "email_change" | "email",
  });

  if (error) {
    return NextResponse.redirect(
      new URL("/login?error=That link is invalid or has expired.", url.origin),
    );
  }

  return NextResponse.redirect(new URL(next, url.origin));
}
