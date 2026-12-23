"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: React.ReactNode; also?: string[] };

// Hand-drawn square-cap glyphs (not a stock icon set); the label carries the meaning.
const nav: NavItem[] = [
  {
    href: "/",
    label: "Hari ini",
    icon: (
      <>
        <path d="M5 5h14v14H5z" />
        <path d="M5 9h14" />
        <circle cx="12" cy="14" r="1.6" fill="currentColor" stroke="none" />
      </>
    ),
  },
  { href: "/program", label: "Program", icon: <path d="M4 19h4v-4h4v-4h4V7h4" /> },
  { href: "/activities", label: "Lari", icon: <path d="M5 18c0-5 4-3 6-6s-2-7 4-7 4 5 4 9" /> },
  { href: "/trends", label: "Progres", icon: <path d="M5 19V13M10 19V9M15 19V11M20 19V5" />, also: ["/gear", "/arsip"] },
];

/**
 * Mobile-only frame: one column capped at phone width, centered on desktop,
 * with a fixed bottom nav. Content reserves the nav height + safe area.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="relative mx-auto min-h-dvh w-full max-w-[430px] bg-background">
      <main className="view-enter px-4 pb-[calc(64px+24px+env(safe-area-inset-bottom))] pt-[calc(20px+env(safe-area-inset-top))]">
        {children}
      </main>

      <nav
        aria-label="Navigasi utama"
        className="fixed bottom-0 left-1/2 z-30 w-full max-w-[430px] -translate-x-1/2 border-t border-line bg-background pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="grid h-16 grid-cols-4">
          {nav.map(({ href, label, icon, also = [] }) => {
            const active = href === "/" ? pathname === "/" : [href, ...also].some((p) => pathname.startsWith(p));
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-full flex-col items-center justify-center gap-1 text-[11px]",
                    active ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="square"
                    aria-hidden
                  >
                    {icon}
                  </svg>
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
