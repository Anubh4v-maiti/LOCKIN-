"use client";

import * as React from "react";
import Link from "next/link";
import { Eye, EyeOff, Loader2, Mail, TriangleAlert } from "lucide-react";
import { signIn, sendMagicLink, type AuthState } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function Alert({ state }: { state: AuthState }) {
  if (!state?.error && !state?.message) return null;
  if (state.error) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/10 px-3 py-2.5 text-xs leading-relaxed text-red-300"
      >
        <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
        <span>{state.error}</span>
      </div>
    );
  }
  return (
    <div
      role="status"
      className="rounded-xl border border-primary/25 bg-primary/10 px-3 py-2.5 text-xs leading-relaxed text-primary"
    >
      {state.message}
    </div>
  );
}

export function LoginForm({ next, initialError }: { next: string; initialError?: string }) {
  const [mode, setMode] = React.useState<"password" | "magic">("password");
  const [showPassword, setShowPassword] = React.useState(false);
  const [passwordState, passwordAction, passwordPending] = React.useActionState(signIn, null);
  const [magicState, magicAction, magicPending] = React.useActionState(sendMagicLink, null);

  const state = mode === "magic" ? magicState : initialError && !passwordState ? { error: initialError } : passwordState;

  return (
    <div>
      <p className="eyebrow mb-2">Welcome back</p>
      <h2 className="font-display text-3xl font-semibold tracking-tight">Step back in.</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Your days are waiting. Sign in to continue the streak.
      </p>

      <div className="mt-7 space-y-4">
        <Alert state={state} />

        <form action={passwordAction} className="space-y-4">
          <input type="hidden" name="next" value={next} />
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
              disabled={passwordPending}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-muted-foreground hover:text-primary"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="••••••••"
                required
                disabled={passwordPending}
                className="pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-muted-foreground hover:text-foreground"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={passwordPending}>
            {passwordPending ? <Loader2 className="size-4 animate-spin" /> : null}
            {passwordPending ? "Signing in…" : "Sign in"}
          </Button>
        </form>

        <div className="flex items-center gap-3">
          <div className="hairline flex-1" />
          <span className="text-[10px] uppercase tracking-widest text-muted-foreground">or</span>
          <div className="hairline flex-1" />
        </div>

        <form action={magicAction}>
          <div className="space-y-1.5">
            <Label htmlFor="magic-email">Magic link</Label>
            <div className="flex gap-2">
              <Input
                id="magic-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="Email me a one-time link"
                required
                disabled={magicPending}
              />
              <Button type="submit" variant="subtle" className="shrink-0" disabled={magicPending}>
                {magicPending ? <Loader2 className="size-4 animate-spin" /> : <Mail className="size-4" />}
                Send
              </Button>
            </div>
          </div>
        </form>
      </div>

      <p className="mt-7 text-center text-sm text-muted-foreground">
        New here?{" "}
        <Link href="/signup" className="font-semibold text-foreground underline-offset-4 hover:underline">
          Create your LOCKIN
        </Link>
      </p>
    </div>
  );
}

export function SignupForm() {
  const [state, action, pending] = React.useActionState(signUpAction, null);
  const [showPassword, setShowPassword] = React.useState(false);

  return (
    <div>
      <p className="eyebrow mb-2">Start the stack</p>
      <h2 className="font-display text-3xl font-semibold tracking-tight">Create your space.</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        No fake starting numbers. No judgement. Just the truth, tracked consistently.
      </p>

      <div className="mt-7 space-y-4">
        <Alert state={state} />
        <form action={action} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="display_name">What should I call you?</Label>
            <Input
              id="display_name"
              name="display_name"
              autoComplete="name"
              placeholder="Your name"
              required
              disabled={pending}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
              disabled={pending}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                minLength={8}
                required
                disabled={pending}
                className="pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-muted-foreground hover:text-foreground"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Use a unique password. LOCKIN never shows or stores it in plain text.
            </p>
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : null}
            {pending ? "Creating your space…" : "Create account"}
          </Button>
        </form>

        <p className="text-[11px] leading-relaxed text-muted-foreground">
          Your records are private by default and protected by database row-level security.
          You can export or permanently delete your data from Settings at any time.
        </p>
      </div>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-foreground underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = React.useActionState(requestResetAction, null);
  return (
    <div>
      <p className="eyebrow mb-2">Password reset</p>
      <h2 className="font-display text-3xl font-semibold tracking-tight">Locked out?</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Enter your email and I will send a secure reset link.
      </p>
      <div className="mt-7 space-y-4">
        <Alert state={state} />
        <form action={action} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
              disabled={pending}
            />
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : null}
            {pending ? "Sending…" : "Send reset link"}
          </Button>
        </form>
        <Link
          href="/login"
          className="block text-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Back to sign in
        </Link>
      </div>
    </div>
  );
}

export function ResetPasswordForm() {
  const [state, action, pending] = React.useActionState(updatePasswordAction, null);
  return (
    <div>
      <p className="eyebrow mb-2">Almost there</p>
      <h2 className="font-display text-3xl font-semibold tracking-tight">Set a new password.</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Choose something you have not used here before.
      </p>
      <div className="mt-7 space-y-4">
        <Alert state={state} />
        <form action={action} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="password">New password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              minLength={8}
              required
              disabled={pending}
            />
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : null}
            {pending ? "Updating…" : "Update password"}
          </Button>
        </form>
      </div>
    </div>
  );
}

// Aliased imports keep the component file easy to scan.
import {
  requestPasswordReset as requestResetAction,
  signUp as signUpAction,
  updatePassword as updatePasswordAction,
} from "@/app/auth/actions";
