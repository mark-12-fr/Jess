"use client";

import Link from "next/link";
import { useState } from "react";
import { DemoTag, Empty, PageTitle, Segmented, Tag } from "@/components/ui";
import { EvaluationView, Transcript } from "@/components/views";
import { formatDate, overall } from "@/lib/stats";
import { clientLabel, update, useDb } from "@/lib/store";
import { CHANNELS } from "@/lib/types";

const FILTERS = { all: "All", sim: "Practice", message: "Message checks", real: "Actual client replies" };
type Filter = keyof typeof FILTERS;

export default function History() {
  const db = useDb()!;
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState("");

  const remove = (list: "sessions" | "evaluations" | "replies", id: string) => {
    if (confirm("Delete this record? This cannot be undone.")) update((d) => ({ ...d, [list]: d[list].filter((x) => x.id !== id) }));
  };

  const items = [
    ...db.sessions.map((s) => ({
      id: s.id,
      kind: "sim" as const,
      list: "sessions" as const,
      at: s.createdAt,
      demo: s.client.isDemo,
      title: `${clientLabel(s.client)} · ${CHANNELS[s.channel]} · ${s.report ? `${overall(s.report.scores)}/100` : "in progress"}`,
      body: () => (
        <div className="space-y-3">
          <Transcript session={s} />
          <Link className="btn-ghost" href={`/practice?session=${s.id}`}>
            {s.report ? "View report" : "Resume"}
          </Link>
        </div>
      ),
    })),
    ...db.evaluations.map((e) => ({
      id: e.id,
      kind: "message" as const,
      list: "evaluations" as const,
      at: e.createdAt,
      demo: e.isDemo,
      title: `${e.clientName} · ${CHANNELS[e.channel]} · ${overall(e.result.scores)}/100`,
      body: () => (
        <div className="space-y-3">
          <p className="rounded-lg bg-neutral-100 p-3 text-sm whitespace-pre-wrap">{e.subject && e.channel === "email" ? `Subject: ${e.subject}\n\n` : ""}{e.message}</p>
          <EvaluationView result={e.result} />
        </div>
      ),
    })),
    ...db.replies.map((r) => ({
      id: r.id,
      kind: "real" as const,
      list: "replies" as const,
      at: r.createdAt,
      demo: r.isDemo,
      title: `${r.clientName} · ${CHANNELS[r.channel]} · ${r.drafts.length} draft(s) checked`,
      body: () => (
        <div className="space-y-3 text-sm">
          <p className="rounded-lg bg-green-50 p-3 whitespace-pre-wrap">
            <b>Client wrote:</b> {r.clientMessage}
          </p>
          <p>
            <b>Intent:</b> {r.analysis.intent}
          </p>
          {r.drafts.map((d, i) => (
            <p key={i} className="rounded-lg bg-neutral-100 p-3 whitespace-pre-wrap">
              <b>
                Your draft {i + 1} ({overall(d.result.scores)}/100):
              </b>{" "}
              {d.text}
            </p>
          ))}
        </div>
      ),
    })),
  ]
    .filter((i) => filter === "all" || i.kind === filter)
    .sort((a, b) => b.at.localeCompare(a.at));

  return (
    <>
      <PageTitle title="Conversation History" form="stack" />
      <Segmented label="Show" options={FILTERS} value={filter} onChange={setFilter} />
      {!items.length && <Empty>No records yet.</Empty>}
      {items.map((i) => (
        <article key={i.id} className="card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1.5">
              <p className="flex flex-wrap gap-1">
                {i.kind === "real" ? <Tag tone="green">ACTUAL CLIENT</Tag> : i.kind === "sim" ? <Tag tone="dark">PRACTICE</Tag> : <Tag>MESSAGE CHECK</Tag>}
                <DemoTag show={i.demo} />
              </p>
              <p className="text-sm font-medium">{i.title}</p>
              <p className="text-xs text-neutral-500">{formatDate(i.at)}</p>
            </div>
            <div className="flex gap-2">
              <button className="btn-ghost" aria-expanded={open === i.id} onClick={() => setOpen(open === i.id ? "" : i.id)}>
                {open === i.id ? "Close" : "Open"}
              </button>
              <button className="btn-danger" onClick={() => remove(i.list, i.id)}>
                Delete
              </button>
            </div>
          </div>
          {open === i.id && i.body()}
        </article>
      ))}
    </>
  );
}
