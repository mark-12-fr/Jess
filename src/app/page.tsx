"use client";

import Link from "next/link";
import { average, completed, formatDate, metricAverages, METRICS, overall, weakest } from "@/lib/stats";
import { clientLabel, useDb } from "@/lib/store";
import { CountUp, Tilt } from "@/components/motion";
import { ScoreForm } from "@/components/Form3D";
import { Bar, DemoTag, PageTitle } from "@/components/ui";

export default function Dashboard() {
  const db = useDb()!;
  const done = completed(db);
  const weak = weakest(db);
  const stats = [
    ["Total clients", db.clients.length],
    ["Practice sessions", db.sessions.length],
    ["Completed sessions", done.length],
  ];
  const averages = metricAverages(db);
  const measured = averages.some((m) => m.value !== null);
  const score = average(done.map((s) => overall(s.report.scores)));
  const recent = [
    ...db.sessions.map((s) => ({ id: s.id, at: s.completedAt ?? s.createdAt, href: `/practice?session=${s.id}`, text: `${s.report ? `Practice ${overall(s.report.scores)}/100` : "Practice in progress"} · ${clientLabel(s.client)}`, demo: s.client.isDemo })),
    ...db.evaluations.map((e) => ({ id: e.id, at: e.createdAt, href: "/history", text: `Message check ${overall(e.result.scores)}/100 · ${e.clientName}`, demo: e.isDemo })),
    ...db.replies.map((r) => ({ id: r.id, at: r.createdAt, href: "/history", text: `Real client reply coached · ${r.clientName}`, demo: r.isDemo })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 6);

  return (
    <>
      <PageTitle title="Dashboard" />

      <section className="card grid grid-cols-[1fr_1.1fr] items-center gap-x-4 gap-y-6 md:grid-cols-[1fr_1.1fr_1fr] md:gap-8">
        <div>
          <h2 className="text-sm text-neutral-600">Average conversation score</h2>
          {score === null ? (
            <p className="mt-2 font-display text-2xl leading-snug text-balance">Finish a practice session to get your first score.</p>
          ) : (
            <p className="mt-1">
              <span className="font-display text-7xl leading-none md:text-8xl">
                <CountUp value={score} />
              </span>
              <span className="text-neutral-500"> / 100</span>
            </p>
          )}
        </div>
        <figure className="-my-2">
          <ScoreForm className="w-full" scores={Object.fromEntries(averages.map((m) => [m.key, m.value]))} />
          {measured && <figcaption className="text-center text-xs text-neutral-500">The shape of your scores</figcaption>}
        </figure>
        <dl className="col-span-2 divide-y divide-neutral-200 md:col-span-1">
          {stats.map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between py-3">
              <dt className="text-sm text-neutral-600">{label}</dt>
              <dd className="font-display text-2xl">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid gap-5 md:grid-cols-2 md:gap-6">
        <Tilt>
          <section className="card space-y-4">
            <h2 className="heading">Communication weaknesses</h2>
            {weak.length ? weak.map((m) => <Bar key={m.key} label={m.label} value={m.value} />) : <p className="text-sm text-neutral-500">Evaluate a message or finish a practice session to see these.</p>}
          </section>
        </Tilt>
        <Tilt>
          <section className="card space-y-4">
            <h2 className="heading">Recommended training</h2>
            {weak.length ? (
              <ul className="space-y-2 text-sm">
                {weak.map((m) => (
                  <li key={m.key}>
                    <b>{m.label}:</b> {METRICS[m.key].exercise}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-neutral-500">Start with one message in the Message Evaluator, then try the AI Practice Room.</p>
            )}
            <Link className="text-sm link" href="/reports">
              Personalized exercises
            </Link>
          </section>
        </Tilt>
      </div>

      <section className="card">
        <h2 className="mb-4 heading">Recent activity</h2>
        {recent.length ? (
          <ul className="divide-y divide-neutral-100 text-sm">
            {recent.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <Link className="hover:underline" href={r.href}>
                  {r.text}
                </Link>
                <span className="flex items-center gap-2 text-xs text-neutral-500">
                  <DemoTag show={r.demo} />
                  {formatDate(r.at)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-neutral-500">Nothing yet.</p>
        )}
      </section>
    </>
  );
}
