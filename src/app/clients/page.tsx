"use client";

import Link from "next/link";
import { useState } from "react";
import { DemoTag, Empty, Field, PageTitle, Tag } from "@/components/ui";
import { Tilt } from "@/components/motion";
import { blankClient, clientLabel, newId, now, update, useDb } from "@/lib/store";
import type { Client } from "@/lib/types";

type TextKey = { [K in keyof Client]-?: Client[K] extends string ? K : never }[keyof Client];

/** Field, label, example shown while the field is empty. */
const SHORT: [TextKey, string, string][] = [
  ["name", "Client name *", "e.g. Mark Cruz"],
  ["jobTitle", "Job title", "e.g. CEO"],
  ["industry", "Type of business", "e.g. IT, school, restaurant"],
  ["leadSource", "Where did you find them?", "e.g. LinkedIn, Facebook, referral, downloaded our eBook"],
  ["sequenceStage", "Which message are you on?", "e.g. First message, 2nd follow-up"],
  ["responseStatus", "Did they reply?", "e.g. Not yet, Yes, Asked for the price"],
];
const LONG: [TextKey, string, string][] = [
  ["reason", "Why are you contacting them?", "e.g. To offer a new website for their business"],
  ["offering", "What can you offer them?", "e.g. Website design and online ads"],
  ["background", "About their work", "e.g. 10 years in IT, runs a team of 20"],
  ["interests", "What are they interested in?", "e.g. AI, saving time, growing their sales"],
  ["previousEngagement", "Have you talked before?", "e.g. I messaged them last week, no reply yet"],
];

function ClientForm({ initial, onClose }: { initial: Client; onClose: () => void }) {
  const [client, setClient] = useState(initial);
  const set = (patch: Partial<Client>) => setClient((c) => ({ ...c, ...patch }));

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!client.name.trim()) return;
    const stamp = now();
    update((db) => {
      // An edited profile makes the old analysis stale.
      const saved = { ...client, analysis: undefined, id: client.id || newId(), createdAt: client.createdAt || stamp, updatedAt: stamp };
      return { ...db, clients: client.id ? db.clients.map((c) => (c.id === client.id ? saved : c)) : [saved, ...db.clients] };
    });
    onClose();
  };

  return (
    <form onSubmit={save} className="card space-y-4">
      <h2 className="heading">{initial.id ? "Edit client" : "Add client"}</h2>

      <div className="grid gap-3 sm:grid-cols-2">
        {SHORT.map(([key, label, example]) => (
          <Field key={key} label={label}>
            <input className="input" required={key === "name"} maxLength={200} placeholder={example} value={client[key] ?? ""} onChange={(e) => set({ [key]: e.target.value })} />
          </Field>
        ))}
        {LONG.map(([key, label, example]) => (
          <Field key={key} label={label} wide>
            <textarea className="input" rows={2} maxLength={2000} placeholder={example} value={client[key]} onChange={(e) => set({ [key]: e.target.value })} />
          </Field>
        ))}
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={onClose}>
          Cancel
        </button>
        <button className="btn">Save client</button>
      </div>
    </form>
  );
}

export default function Clients() {
  const db = useDb()!;
  const [editing, setEditing] = useState<Client | null>(null);
  const [viewing, setViewing] = useState("");
  const [query, setQuery] = useState("");

  const remove = (client: Client) => {
    if (!confirm(`Delete ${clientLabel(client)} and all their practice history? This cannot be undone.`)) return;
    update((d) => ({
      ...d,
      clients: d.clients.filter((c) => c.id !== client.id),
      sessions: d.sessions.filter((s) => s.clientId !== client.id),
      evaluations: d.evaluations.filter((e) => e.clientId !== client.id),
      replies: d.replies.filter((r) => r.clientId !== client.id),
    }));
  };

  const shown = db.clients
    .filter((c) => `${clientLabel(c)} ${c.jobTitle} ${c.leadSource}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <>
      <PageTitle title="My Clients" form="network">
        <button className="btn" onClick={() => setEditing(blankClient())}>
          Add client
        </button>
      </PageTitle>

      {editing && <ClientForm key={editing.id || "new"} initial={editing} onClose={() => setEditing(null)} />}

      {db.clients.length > 3 && <input className="input" placeholder="Search by name, job title or where you found them…" value={query} onChange={(e) => setQuery(e.target.value)} />}
      {!db.clients.length && !editing && <Empty>No clients yet.</Empty>}

      {shown.map((c) => (
        <Tilt key={c.id}>
          <article className="card space-y-3">
            <div className="space-y-5">
              <div>
                <h2 className="heading">{clientLabel(c)}</h2>
                <p className="text-sm text-neutral-500">{[c.jobTitle, c.industry].filter(Boolean).join(" · ")}</p>
                <p className="mt-3 flex flex-wrap gap-1.5">
                  <DemoTag show={c.isDemo} />
                  {c.sequenceStage && <Tag>{c.sequenceStage}</Tag>}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  <Link className="btn" href={`/practice?client=${c.id}`}>
                    Practice
                  </Link>
                  <Link className="btn-ghost" href={`/analysis?client=${c.id}`}>
                    Analyze
                  </Link>
                  <Link className="btn-ghost" href={`/evaluator?client=${c.id}&tab=reply`}>
                    Client replied
                  </Link>
                </div>
                <div className="-mx-3 flex flex-wrap sm:mx-0">
                  <button className="btn-quiet" aria-expanded={viewing === c.id} onClick={() => setViewing(viewing === c.id ? "" : c.id)}>
                    {viewing === c.id ? "Hide" : "View"}
                  </button>
                  <button
                    className="btn-quiet"
                    onClick={() => {
                      setEditing(c);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    Edit
                  </button>
                  <button className="btn-danger" onClick={() => remove(c)}>
                    Delete
                  </button>
                </div>
              </div>
            </div>
            {viewing === c.id && (
              <dl className="grid gap-4 border-t border-neutral-200 pt-5 text-sm sm:grid-cols-2">
                {[...SHORT, ...LONG]
                  .filter(([key]) => c[key])
                  .map(([key, label]) => (
                    <div key={key}>
                      <dt className="label">{label.replace(" *", "")}</dt>
                      <dd className="break-words whitespace-pre-wrap">{c[key]}</dd>
                    </div>
                  ))}
              </dl>
            )}
          </article>
        </Tilt>
      ))}
    </>
  );
}
