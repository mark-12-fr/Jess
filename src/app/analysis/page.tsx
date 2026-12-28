"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Bullets, ClientSelect, DemoTag, ErrorBox, Loading, PageTitle, ProfileWarning, Segmented, useAction } from "@/components/ui";
import { ai } from "@/lib/api";
import { formatDate } from "@/lib/stats";
import { now, update, useDb } from "@/lib/store";
import { CHANNELS, type Channel } from "@/lib/types";

export default function Analysis() {
  const db = useDb()!;
  const [id, setId] = useState(useSearchParams().get("client") ?? "");
  const [channel, setChannel] = useState<Channel>("linkedin");
  const { busy, error, run } = useAction();
  const client = db.clients.find((c) => c.id === id);
  const a = client?.analysis;

  const analyze = () =>
    run(async () => {
      const result = await ai<"analyze">({ task: "analyze", client: client!, workspace: db.workspace, channel });
      update((d) => ({ ...d, clients: d.clients.map((c) => (c.id === client!.id ? { ...c, analysis: { ...result, createdAt: now() } } : c)) }));
    });

  return (
    <>
      <PageTitle title="Client Analysis" form="core" />
      <ProfileWarning />
      <ClientSelect value={id} onChange={setId} />
      {client && (
        <div className="flex flex-wrap items-center gap-3">
          <Segmented label="Channel" options={CHANNELS} value={channel} onChange={setChannel} />
          <button className="btn" disabled={busy} onClick={analyze}>
            {a ? "Re-analyze" : "Analyze client"}
          </button>
          <DemoTag show={client.isDemo} />
        </div>
      )}
      {busy && <Loading label="Analyzing the profile…" />}
      <ErrorBox message={error} onRetry={client ? analyze : undefined} />
      {a && (
        <>
          <div className="card space-y-6">
            <p className="text-xs text-neutral-500">Analyzed {formatDate(a.createdAt)}</p>
            <Bullets title="Professional position" items={a.position} />
            <Bullets title="Industry" items={a.industry} />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="card">
              <Bullets title="Known information" items={a.knownFacts} />
            </div>
            <div className="card">
              <Bullets title="Assumptions to verify" items={a.assumptions} />
            </div>
          </div>
          <div className="card space-y-6">
            <Bullets title="Relevant professional interests" items={a.interests} />
            <Bullets title="Possible business concerns (not confirmed)" items={a.possibleConcerns} />
            <Bullets title="How your services might be relevant" items={a.relevance} />
            <Bullets title="Communication approaches" items={a.approaches} />
            <Bullets title="Conversation topics" items={a.topics} />
            <Bullets title="Still unknown" items={a.missingInfo} />
            <Bullets title="Be careful about" items={a.cautions} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Link className="btn" href={`/evaluator?client=${id}&channel=${channel}`}>
              Next: write your message
            </Link>
            <Link className="btn-ghost" href={`/practice?client=${id}&channel=${channel}`}>
              Practice conversation
            </Link>
          </div>
        </>
      )}
    </>
  );
}
