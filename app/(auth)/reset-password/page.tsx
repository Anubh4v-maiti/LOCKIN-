import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth/forms";
import { getOptionalUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Set a new password" };
export const dynamic = "force-dynamic";

export default async function ResetPasswordPage() {
  const session = await getOptionalUser();
  if (!session?.user) {
    return (
      <div>
        <p className="eyebrow mb-2">Link expired</p>
        <h2 className="font-display text-3xl font-semibold tracking-tight">Request a new link.</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          This reset link is invalid or has already been used. Start again from the sign-in page.
        </p>
        <Button asChild className="mt-6 w-full" size="lg">
          <Link href="/forgot-password">Request a reset link</Link>
        </Button>
      </div>
    );
  }
  return <ResetPasswordForm />;
}
