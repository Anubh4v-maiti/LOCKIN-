import { ForgotPasswordForm } from "@/components/auth/forms";

export const metadata = { title: "Reset password" };
export const dynamic = "force-dynamic";

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
