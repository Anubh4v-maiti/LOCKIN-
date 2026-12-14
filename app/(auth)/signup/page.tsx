import { SignupForm } from "@/components/auth/forms";

export const metadata = { title: "Create account" };
export const dynamic = "force-dynamic";

export default function SignupPage() {
  return <SignupForm />;
}
