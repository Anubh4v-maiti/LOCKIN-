import Link from "next/link";
import { ArrowUpRight, BarChart3, CheckCircle2, Cloud, LockKeyhole } from "lucide-react";
import { AuthBrand } from "@/components/brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mesh-bg min-h-dvh lg:grid lg:grid-cols-[1.05fr_0.95fr]">
      <aside className="relative hidden overflow-hidden border-r border-border/60 bg-surface/30 p-10 lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="pointer-events-none absolute -left-32 top-1/3 size-[540px] rounded-full border border-primary/10" />
        <div className="pointer-events-none absolute -left-16 top-[calc(33%+120px)] size-[300px] rounded-full border border-secondary/10" />
        <div className="pointer-events-none absolute bottom-0 right-0 h-80 w-80 bg-[radial-gradient(circle_at_bottom_right,hsl(var(--primary)/0.12),transparent_65%)]" />

        <AuthBrand />

        <div className="relative max-w-lg">
          <p className="eyebrow mb-5 flex items-center gap-2">
            <span className="inline-block h-px w-8 bg-primary" />
            Your personal operating system
          </p>
          <h1 className="font-display text-[clamp(2.6rem,4.4vw,4.25rem)] font-semibold leading-[0.98] tracking-[-0.035em]">
            Show up.
            <br />
            Stack days.
            <br />
            <span className="gradient-text">Become better.</span>
          </h1>
          <p className="mt-6 max-w-md text-[15px] leading-relaxed text-muted-foreground">
            One calm nightly check-in. Honest totals. A clear view of what is actually
            compounding — and what needs to change.
          </p>

          <div className="mt-9 grid gap-3">
            {[
              { icon: CheckCircle2, text: "A two-minute evening check-in" },
              { icon: BarChart3, text: "Metrics calculated from real records only" },
              { icon: Cloud, text: "Private cloud persistence across devices" },
            ].map((item) => (
              <div key={item.text} className="flex items-center gap-3 text-sm text-muted-foreground">
                <span className="flex size-8 items-center justify-center rounded-lg border border-border/70 bg-surface/70 text-primary">
                  <item.icon className="size-4" />
                </span>
                {item.text}
              </div>
            ))}
          </div>
        </div>

        <div className="relative flex items-center gap-2 text-xs text-muted-foreground">
          <LockKeyhole className="size-3.5" />
          <span>Private by default. Your records are protected by row-level security.</span>
        </div>
      </aside>

      <main className="flex min-h-dvh flex-col">
        <div className="flex items-center justify-between p-5 lg:hidden">
          <AuthBrand />
        </div>
        <div className="flex flex-1 items-center justify-center px-5 pb-12 pt-2 sm:px-8">
          <div className="w-full max-w-[420px] animate-fade-up">{children}</div>
        </div>
        <footer className="flex items-center justify-center gap-4 px-6 pb-6 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <LockKeyhole className="size-3" /> Private
          </span>
          <span className="h-3 w-px bg-border" />
          <Link href="/setup" className="inline-flex items-center gap-1 hover:text-foreground">
            Setup <ArrowUpRight className="size-3" />
          </Link>
        </footer>
      </main>
    </div>
  );
}
