import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";
import { ThemeProvider } from "@/components/theme-provider";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile, email, today, mode } = await requireUser();
  return (
    <ThemeProvider initialTheme={profile.theme}>
      <AppShell
        profile={profile}
        email={mode === "cloud" ? email : "Local workspace"}
        today={today}
        canSignOut={mode === "cloud"}
      >
        {children}
      </AppShell>
    </ThemeProvider>
  );
}
