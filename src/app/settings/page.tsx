"use client";

import { useState } from "react";
import { ErrorBox, Field, PageTitle } from "@/components/ui";
import { demoClients, parseDb, update, useDb, wipe } from "@/lib/store";
import type { Workspace } from "@/lib/types";

export default function Settings() {
  const db = useDb()!;
  const ws = db.workspace;
  const set = (change: Partial<Workspace>) => update((d) => ({ ...d, workspace: { ...d.workspace, ...change } }));
  const [message, setMessage] = useState("");

  function exportData() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(db, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `jessss-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importData(file: File | undefined) {
    if (!file) return;
    setMessage("");
    try {
      const next = parseDb(await file.text());
      if (confirm("Replace everything here with the contents of this file?")) update(() => next);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not import that file.");
    }
  }

  return (
    <>
      <PageTitle title="Settings" form="knot" />

      <section className="card space-y-5">
        <h2 className="heading">Your company</h2>
        <p className="max-w-[70ch] text-sm text-neutral-500">The AI may only talk about what you write here. It will not make up services.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Your name">
            <input className="input" maxLength={100} value={ws.senderName} onChange={(e) => set({ senderName: e.target.value })} />
          </Field>
          <Field label="Company name">
            <input className="input" maxLength={200} value={ws.companyName} onChange={(e) => set({ companyName: e.target.value })} />
          </Field>
          <Field label="Products and services" wide>
            <textarea className="input" rows={5} maxLength={6000} value={ws.offerings} onChange={(e) => set({ offerings: e.target.value })} />
          </Field>
          <Field label="Real proof points (case studies, results, certifications)" wide>
            <textarea className="input" rows={3} maxLength={4000} value={ws.proof} onChange={(e) => set({ proof: e.target.value })} />
          </Field>
        </div>
      </section>

      <section className="card space-y-5">
        <h2 className="heading">Your data</h2>
        <p className="max-w-[70ch] text-sm text-neutral-500">
          {db.clients.length} clients · {db.sessions.length} sessions · {db.evaluations.length} message checks · {db.replies.length} real replies. Clearing browser data erases them, so export a backup now and then. The export file contains client details; keep it private.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn" onClick={exportData}>
            Export data
          </button>
          <label className="btn-ghost">
            Import backup
            <input
              type="file"
              accept="application/json"
              className="sr-only"
              onChange={(e) => {
                void importData(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          <button className="btn-ghost" onClick={() => update((d) => ({ ...d, clients: [...d.clients, ...demoClients()] }))}>
            Load demo clients
          </button>
          <button
            className="btn-ghost"
            onClick={() =>
              update((d) => ({
                ...d,
                clients: d.clients.filter((c) => !c.isDemo),
                sessions: d.sessions.filter((s) => !s.client.isDemo),
                evaluations: d.evaluations.filter((e) => !e.isDemo),
                replies: d.replies.filter((r) => !r.isDemo),
              }))
            }
          >
            Remove demo data
          </button>
          <button className="btn-danger" onClick={() => confirm("Delete ALL clients and history? This cannot be undone.") && wipe()}>
            Delete all data
          </button>
        </div>
        <ErrorBox message={message} />
      </section>
    </>
  );
}
