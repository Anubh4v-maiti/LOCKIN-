import { LoginForm } from "@/components/auth/forms";
import { safeNextPath } from "@/lib/utils";

export const metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  return (
    <LoginForm
      next={safeNextPath(params.next)}
      initialError={params.error ? decodeURIComponent(params.error) : undefined}
    />
  );
}
