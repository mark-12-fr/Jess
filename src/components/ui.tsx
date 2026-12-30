"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { clamp, METRICS, overall, type Metric } from "@/lib/stats";
import { ScoreForm, Shape } from "@/components/Form3D";
import { CountUp } from "@/components/motion";
import type { FormName } from "@/lib/forms";
import { clientLabel, useDb } from "@/lib/store";

export function PageTitle({ title, subtitle, form, children }: { title: string; subtitle?: string; form?: FormName; children?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 pb-2">
      <div className="flex min-w-0 items-center gap-3 md:gap-5">
        {form && <Shape name={form} className="-my-2 -ml-2 w-20 shrink-0 md:w-28" />}
        <div className="min-w-0">
          <h1 className="font-display text-3xl leading-tight text-balance md:text-4xl">{title}</h1>
          {subtitle && <p className="text-sm text-neutral-500">{subtitle}</p>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </header>
  );
}

export function Field({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={`block ${wide ? "sm:col-span-2" : ""}`}>
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

export function Tag({ children, tone = "slate" }: { children: React.ReactNode; tone?: "slate" | "amber" | "dark" | "green" }) {
  const tones = {
    slate: "border-neutral-200 bg-neutral-50 text-neutral-600",
    amber: "border-amber-200 bg-amber-50 text-amber-900",
    dark: "border-pine bg-pine text-white",
    green: "border-green-200 bg-green-50 text-green-900",
  };
  return <span className={`inline-block rounded-md border px-2 py-0.5 text-xs ${tones[tone]}`}>{children}</span>;
}

export const DemoTag = ({ show }: { show: boolean }) => (show ? <Tag tone="amber">DEMO DATA</Tag> : null);

export function Loading({ label }: { label: string }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div role="status" className="flex items-center gap-3 rounded-lg bg-neutral-100 px-4 py-3 text-sm text-neutral-800">
      <Shape name="orb" ripple speed={0.9} className="-my-2 w-14 shrink-0" />
      <span>
        {label} <span className="tabular-nums">{seconds}s</span>
        {seconds > 20 && " · the local model can take a minute or two"}
      </span>
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      <span>{message}</span>
      {onRetry && (
        <button className="btn-ghost" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

/** Runs one async action at a time and keeps its error for display. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

export function ClientSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const db = useDb();
  if (!db?.clients.length) {
    return (
      <p className="card text-sm">
        No clients yet.{" "}
        <Link className="link" href="/clients">
          Add your first client
        </Link>{" "}
        to continue.
      </p>
    );
  }
  return (
    <Field label="Client">
      <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Select a client…</option>
        {db.clients.map((c) => (
          <option key={c.id} value={c.id}>
            {clientLabel(c)}
            {c.isDemo ? " (demo)" : ""}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function ProfileWarning() {
  const db = useDb();
  if (!db || db.workspace.offerings.trim()) return null;
  return (
    <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      Your company&apos;s products and services are not filled in, so the AI cannot say how they are relevant.{" "}
      <Link className="link" href="/settings">
        Add them in Settings
      </Link>
      .
    </p>
  );
}

export function Bar({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="grid grid-cols-[minmax(0,9.5rem)_1fr_2rem] sm:grid-cols-[minmax(0,11rem)_1fr_3rem] items-center gap-3 text-sm" title={`${label}: ${value ?? "not scored"}`}>
      <span className="truncate text-neutral-600">{label}</span>
      <span className="h-1.5 rounded-full bg-neutral-200">
        {value !== null && <span className="bar-fill block h-1.5 rounded-full bg-pine" style={{ width: `${value}%` }} />}
      </span>
      <span className="text-right font-medium tabular-nums">{value ?? "n/a"}</span>
    </div>
  );
}

export function ScoreList({ scores }: { scores: Partial<Record<Metric, number | null>> }) {
  return (
    <div className="space-y-3">
      {(Object.keys(METRICS) as Metric[])
        .filter((k) => k in scores)
        .map((k) => {
          const value = scores[k];
          return <Bar key={k} label={METRICS[k].label} value={typeof value === "number" ? clamp(value) : null} />;
        })}
    </div>
  );
}

export function Overall({ scores }: { scores: Partial<Record<Metric, number | null>> }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <p>
        <span className="font-display text-6xl leading-none">
          <CountUp value={overall(scores)} />
        </span>
        <span className="text-neutral-500"> / 100 overall</span>
      </p>
      <ScoreForm scores={scores} className="-my-4 w-32 shrink-0 md:w-44" />
    </div>
  );
}

export function Bullets({ title, items }: { title: string; items: string[] | string }) {
  const rows = Array.isArray(items) ? items : [items];
  return (
    <section>
      <h3 className="mb-1.5 text-sm font-semibold">{title}</h3>
      {rows.filter(Boolean).length ? (
        <ul className="max-w-[70ch] list-disc space-y-1.5 pl-5 text-sm text-neutral-700 marker:text-neutral-400">
          {rows.filter(Boolean).map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-neutral-500">None noted.</p>
      )}
    </section>
  );
}

/** A suggested message. Parts in [brackets] are highlighted: the employee must fill them in. */
export function Suggestion({ text }: { text: string }) {
  return (
    <p className="mt-1.5 max-w-[65ch] text-sm whitespace-pre-wrap">
      {text.split(/(\[[^\]]+\])/).map((part, i) =>
        i % 2 ? (
          <mark key={i} className="rounded bg-amber-100 px-1 text-amber-900">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </p>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="card text-center text-sm text-neutral-500">{children}</p>;
}

/** One choice out of a few, as a single control. */
export function Segmented<T extends string>({ label, options, value, onChange }: { label: string; options: Record<T, string>; value: T; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full flex-wrap gap-1 rounded-xl bg-neutral-200/70 p-1">
      {(Object.keys(options) as T[]).map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={key === value}
          onClick={() => onChange(key)}
          className={`min-h-10 cursor-pointer rounded-lg px-4 text-sm transition-colors lg:min-h-9 ${key === value ? "bg-white font-medium shadow-xs" : "text-neutral-600 hover:text-ink"}`}
        >
          {options[key]}
        </button>
      ))}
    </div>
  );
}
