"use client";

import Link from "next/link";
import { TrendChart } from "@/components/TrendChart";
import { Bar, DemoTag, Empty, ErrorBox, Loading, PageTitle, useAction } from "@/components/ui";
import { ai } from "@/lib/api";
import { average, clamp, completed, formatDate, metricAverages, overall, weakest } from "@/lib/stats";
import { clientLabel, now, update, useDb } from "@/lib/store";

export default function Reports() {
  const db = useDb()!;
  const done = completed(db);
  const metrics = metricAverages(db);
  const weak = weakest(db);
  const { busy, error, run } = useAction();

  const pick = (key: string) => metrics.find((m) => m.key === key)?.value ?? null;
  const communication = average([pick("professionalism"), pick("naturalness")].filter((v): v is number => v !== null));
  const summary = [
    { label: "Overall conversation", value: average(done.map((s) => overall(s.report.scores))) },
    { label: "Fits their needs", value: pick("relevance") },
    { label: "Fits their job", value: pick("positionAlignment") },
    { label: "Feels personal", value: pick("personalization") },
    { label: "Communication", value: communication === null ? null : clamp(communication) },
    { label: "Keeps them talking", value: pick("engagement") },
    { label: "Convincing", value: pick("persuasiveness") },
    { label: "Answers their doubts", value: pick("objectionHandling") },
  ];

  const generate = () =>
    run(async () => {
      const comments = [...done].reverse().slice(0, 5).flatMap((s) => s.report.weaknesses);
      const weakAreas = [...weak.map((m) => `${m.label}: average ${m.value}/100`), ...comments].slice(0, 20).map((t) => t.slice(0, 300));
      const plan = await ai<"exercises">({ task: "exercises", weakAreas });
      update((d) => ({ ...d, exercises: { ...plan, createdAt: now() } }));
    });

  return (
    <>
      <PageTitle title="Performance Reports" form="climb" />
      <section className="card space-y-3">
        <h2 className="heading">Scores</h2>
        {summary.map((s) => (
          <Bar key={s.label} {...s} />
        ))}
        {weak.length > 0 && <p className="pt-2 text-sm">Weakest areas: <b>{weak.map((w) => w.label).join(", ")}</b></p>}
      </section>

      <section className="card">
        <h2 className="mb-4 heading">Improvement over time</h2>
        {done.length ? (
          <>
            <TrendChart points={done.slice(-20).map((s) => ({ label: `${clientLabel(s.client)} · ${formatDate(s.completedAt!)}`, value: overall(s.report.scores) }))} />
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-medium">All reports ({done.length})</summary>
              <ul className="mt-2 divide-y divide-neutral-100">
                {[...done].reverse().map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <Link className="link" href={`/practice?session=${s.id}`}>
                      {clientLabel(s.client)} · {formatDate(s.completedAt!)}
                    </Link>
                    <span className="flex items-center gap-2">
                      <DemoTag show={s.client.isDemo} />
                      <b>{overall(s.report.scores)}</b>
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          </>
        ) : (
          <p className="text-sm text-neutral-500">Finish a practice session to start the trend.</p>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="heading">Personalized exercises</h2>
          <button className="btn" disabled={busy || !weak.length} onClick={generate}>
            {db.exercises ? "Refresh exercises" : "Generate exercises"}
          </button>
        </div>
        {busy && <Loading label="Designing exercises…" />}
        <ErrorBox message={error} />
        {!db.exercises && !busy && <Empty>Exercises are built from your own results.</Empty>}
        {db.exercises?.exercises.map((e, i) => (
          <article key={i} className="card space-y-2 text-sm">
            <h3 className="font-semibold">{e.title}</h3>
            <p className="text-neutral-500">Targets: {e.targets}</p>
            <p>{e.task}</p>
            <p>
              <b>Success:</b> {e.successCriteria}
            </p>
            <Link className="link" href={`/practice?focus=${encodeURIComponent(e.title)}`}>
              Practice this
            </Link>
          </article>
        ))}
      </section>
    </>
  );
}
