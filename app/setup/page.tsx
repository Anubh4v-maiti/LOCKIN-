import Link from "next/link";
import { CheckCircle2, CircleDashed, Database, ExternalLink, KeyRound, Terminal, TriangleAlert } from "lucide-react";
import { Wordmark } from "@/components/brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getSupabaseEnv } from "@/lib/env";

export const dynamic = "force-dynamic";
export const metadata = { title: "Setup" };

async function checkSupabase() {
  const { url, anonKey, configured } = getSupabaseEnv();
  if (!configured || !url || !anonKey) {
    return { configured: false, reachable: false, schemaReady: false, detail: "Environment variables are missing." };
  }
  try {
    const health = await fetch(`${url}/auth/v1/health`, {
      headers: { apikey: anonKey },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    const reachable = health.ok;
    const schema = await fetch(`${url}/rest/v1/profiles?select=id&limit=1`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    // Anonymous visitors have no table grants (the migration revokes them), so
    // PostgREST replies 404 for a real-but-hidden table. Falling back to a
    // harmless RPC distinguishes "schema missing" from "not readable by anon".
    let schemaReady = schema.status === 200;
    if (!schemaReady && schema.status === 404) {
      const probe = await fetch(`${url}/rest/v1/rpc/undo_water`, {
        method: "POST",
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ p_log_date: "2000-01-01" }),
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
      });
      // 400 = the function exists and refused the anonymous call (expected).
      // 200 = it ran against a date with no water rows, which changes nothing.
      schemaReady = probe.status === 400 || probe.status === 200;
    }
    return {
      configured: true,
      reachable,
      schemaReady,
      detail: reachable
        ? schemaReady
          ? "Supabase is reachable and the schema responds."
          : "Supabase is reachable, but the schema does not appear to be applied yet."
        : "Supabase did not respond. Check the project URL and anon key.",
    };
  } catch {
    return {
      configured: true,
      reachable: false,
      schemaReady: false,
      detail: "Could not reach Supabase within 5 seconds. Check the project URL and network.",
    };
  }
}

function StatusRow({ ok, label, detail }: { ok: boolean; label: string; detail?: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-border/70 bg-surface-2/40 p-3">
      {ok ? (
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
      ) : (
        <CircleDashed className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      )}
      <div>
        <p className="text-sm font-medium">{label}</p>
        {detail ? <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{detail}</p> : null}
      </div>
    </div>
  );
}

export default async function SetupPage() {
  const status = await checkSupabase();

  return (
    <div className="mesh-bg min-h-dvh px-4 py-8 sm:px-6 lg:py-14">
      <div className="mx-auto max-w-4xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Wordmark />
          <Badge variant={status.configured ? (status.schemaReady ? "success" : "warning") : "warning"}>
            {status.configured ? (status.schemaReady ? "Connected" : "Action needed") : "Not configured"}
          </Badge>
        </div>

        <header className="mt-10 max-w-2xl">
          <p className="eyebrow mb-3">Deployment setup</p>
          <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Connect LOCKIN to your own Supabase project.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            The application is built. It needs your Supabase credentials to store real records.
            Nothing is stored in the browser as a primary database, and no demo statistics are
            used. Follow the steps below once; then redeploy on Netlify.
          </p>
        </header>

        <div className="mt-7 grid gap-3 sm:grid-cols-3">
          <StatusRow ok={status.configured} label="Environment variables" detail="URL + anon key" />
          <StatusRow ok={status.reachable} label="Supabase reachable" detail="Auth service responds" />
          <StatusRow ok={status.schemaReady} label="Schema applied" detail="profiles table responds" />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{status.detail}</p>

        <div className="mt-8 grid gap-5 lg:grid-cols-[1.25fr_0.75fr]">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="size-4 text-primary" /> One-time database setup
              </CardTitle>
              <CardDescription>
                Create a free Supabase project, then apply the included migration.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 text-sm">
              <ol className="space-y-4">
                <li className="flex gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-semibold">1</span>
                  <div>
                    <p className="font-medium">Create a Supabase project</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      Go to <span className="text-foreground">supabase.com/dashboard</span>, create a free
                      project, and wait for provisioning to finish.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-semibold">2</span>
                  <div className="min-w-0">
                    <p className="font-medium">Apply the migration</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      Open <span className="text-foreground">SQL Editor</span> and run the contents of{" "}
                      <code className="rounded bg-surface-2 px-1 py-0.5 text-[11px]">
                        supabase/migrations/20261023000000_init.sql
                      </code>
                      . This creates every table, constraint, trigger, RPC, and RLS policy.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-semibold">3</span>
                  <div>
                    <p className="font-medium">Copy the project URL and anon key</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      Supabase → Project Settings → API. Use the anon/public key only. Never put the
                      service-role key in a <code className="rounded bg-surface-2 px-1 py-0.5 text-[11px]">NEXT_PUBLIC_</code> variable.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-semibold">4</span>
                  <div>
                    <p className="font-medium">Set the same env vars on Netlify and redeploy</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      Netlify → Site configuration → Environment variables. Then trigger a deploy.
                    </p>
                  </div>
                </li>
              </ol>

              <div className="rounded-xl border border-border/70 bg-[#0a0c10] p-4 font-mono text-[11px] leading-relaxed text-muted-foreground">
                <p className="text-foreground">NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co</p>
                <p className="text-foreground">NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key</p>
                <p>NEXT_PUBLIC_SITE_URL=https://your-site.netlify.app</p>
                <p># No service-role key is needed.</p>
                <p>ENABLE_AI_INSIGHTS=false</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm">
                  <a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">
                    Open Supabase <ExternalLink className="size-3.5" />
                  </a>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <a href="https://app.netlify.com" target="_blank" rel="noreferrer">
                    Open Netlify <ExternalLink className="size-3.5" />
                  </a>
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-5">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <KeyRound className="size-4 text-secondary" /> Auth settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs leading-relaxed text-muted-foreground">
                <p>
                  In Supabase → Authentication → URL Configuration, set the Site URL to your
                  Netlify URL and add:
                </p>
                <code className="block rounded-lg bg-surface-2 p-2.5 text-[11px] text-foreground">
                  https://your-site.netlify.app/auth/callback
                </code>
                <p>
                  Email confirmation is on by default. Keep it on. The app supports password
                  sign-in, magic links, email confirmation, and password recovery.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Terminal className="size-4 text-primary" /> Local run
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs text-muted-foreground">
                <code className="block rounded-lg bg-surface-2 p-2.5 text-[11px] text-foreground">
                  cp .env.example .env.local
                  <br />
                  npm install
                  <br />
                  npm run dev
                </code>
                <p>Then visit http://localhost:3000.</p>
              </CardContent>
            </Card>

            {status.configured && status.schemaReady ? (
              <Card className="border-primary/30 bg-primary/5">
                <CardContent className="p-5">
                  <p className="text-sm font-medium text-primary">Connection looks good.</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Create an account or sign in. Your records will be stored in your Supabase project.
                  </p>
                  <Button asChild size="sm" className="mt-4 w-full">
                    <Link href="/login">Continue to sign in</Link>
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="flex gap-3 rounded-2xl border border-amber-400/20 bg-amber-400/5 p-4 text-xs leading-relaxed text-amber-200/90">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                <p>
                  Until credentials are set, private routes redirect here. This page itself is
                  public and contains no personal data.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
