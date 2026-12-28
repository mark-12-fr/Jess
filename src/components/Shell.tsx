"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useLastVia } from "@/lib/api";
import { useDb } from "@/lib/store";

/** The first four are the bottom tabs on phone and tablet; the rest sit under "More". */
const NAV = [
  { href: "/", label: "Dashboard", short: "Home", icon: "M3 11 12 4l9 7v9h-6v-6H9v6H3z" },
  { href: "/clients", label: "My Clients", short: "Clients", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 8c1-4 4-5 8-5s7 1 8 5" },
  { href: "/practice", label: "AI Practice Room", short: "Practice", icon: "M4 5h16v11H9l-5 4z" },
  { href: "/evaluator", label: "Message Evaluator", short: "Evaluate", icon: "M4 20h4L19 9l-4-4L4 16zm9-13 4 4" },
  { href: "/analysis", label: "Client Analysis" },
  { href: "/history", label: "Conversation History" },
  { href: "/reports", label: "Performance Reports" },
  { href: "/settings", label: "Settings" },
  { href: "/guide", label: "How to Use" },
];
const TABS = NAV.filter((n) => n.icon);
const MORE = NAV.filter((n) => !n.icon);

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

const Brand = () => <span className="font-display text-2xl text-white">Jessss</span>;

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const db = useDb();
  const [more, setMore] = useState(false);
  const via = useLastVia();
  const active = NAV.findIndex((n) => n.href === path);
  const inMore = MORE.some((n) => n.href === path);

  return (
    <div className="min-h-dvh lg:flex">
      <aside className="hidden w-64 shrink-0 bg-pine lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <div className="px-7 pt-9 pb-8">
          <Brand />
        </div>
        <nav className="flex flex-col relative px-4">
          {active >= 0 && (
            <span
              aria-hidden="true"
              className="absolute inset-x-4 top-0 h-11 rounded-lg bg-white/12 transition-transform duration-500 ease-glide"
              style={{ transform: `translateY(${active * 100}%)` }}
            />
          )}
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={path === n.href ? "page" : undefined}
              className={`relative flex h-11 items-center rounded-lg px-3 text-sm transition-colors focus-visible:outline-white ${path === n.href ? "font-medium text-white" : "text-white/70 hover:text-white"}`}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        {via && <p className="mt-auto px-7 pb-8 text-xs text-white/70">Last answer by {via}</p>}
      </aside>

      <header className="flex items-baseline justify-between gap-3 bg-pine px-4 pt-[calc(env(safe-area-inset-top)+0.875rem)] pb-3.5 md:px-8 lg:hidden">
        <Brand />
        {via && <span className="text-xs text-white/70">Last answer by {via}</span>}
      </header>

      <main className="page mx-auto w-full max-w-5xl min-w-0 space-y-5 px-4 pt-7 pb-28 md:space-y-6 md:px-8 md:pt-10 lg:px-12 lg:pt-14 lg:pb-16">
        {db ? children : <p className="text-sm text-neutral-500">Loading your workspace…</p>}
      </main>

      <div className="lg:hidden">
        {more && (
          <>
            <button className="veil fixed inset-0 z-10 bg-ink/40" aria-label="Close menu" onClick={() => setMore(false)} />
            <nav className="menu fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] z-20 mx-auto max-w-md rounded-xl border border-neutral-200 bg-white p-2 shadow-lg">
              {MORE.map((n) => (
                <Link key={n.href} href={n.href} onClick={() => setMore(false)} className={`block rounded-lg px-4 py-3.5 ${path === n.href ? "bg-neutral-100 font-medium" : ""}`}>
                  {n.label}
                </Link>
              ))}
            </nav>
          </>
        )}
        <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-neutral-200 bg-white pb-[env(safe-area-inset-bottom)]">
          <div className="mx-auto grid max-w-xl grid-cols-5">
            {TABS.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                onClick={() => setMore(false)}
                aria-current={path === n.href ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs ${path === n.href && !more ? "font-semibold text-ink" : "text-neutral-500"}`}
              >
                <Icon d={n.icon!} />
                {n.short}
              </Link>
            ))}
            <button
              aria-expanded={more}
              onClick={() => setMore(!more)}
              className={`flex min-h-16 cursor-pointer flex-col items-center justify-center gap-0.5 text-xs ${more || inMore ? "font-semibold text-ink" : "text-neutral-500"}`}
            >
              <Icon d="M5 12h.01M12 12h.01M19 12h.01" />
              More
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}
