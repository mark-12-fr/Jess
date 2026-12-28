"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Bullets, ClientSelect, DemoTag, ErrorBox, Field, Loading, PageTitle, ProfileWarning, Segmented, useAction } from "@/components/ui";
import { EvaluationView } from "@/components/views";
import { ai } from "@/lib/api";
import { clientLabel, newId, now, update, useDb } from "@/lib/store";
import { CHANNELS, type Channel, type Client } from "@/lib/types";
import Link from "next/link";

function Outreach({ client, channel }: { client: Client; channel: Channel }) {
  const db = useDb()!;
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [savedId, setSavedId] = useState("");
  const [why, setWhy] = useState("");
  const { busy, error, run } = useAction();
  const saved = db.evaluations.find((e) => e.id === savedId);

  const evaluate = () =>
    run(async () => {
      const result = await ai<"evaluate">({ task: "evaluate", client, workspace: db.workspace, channel, subject: channel === "email" ? subject : "", message });
      const id = newId();
      update((d) => ({
        ...d,
        evaluations: [{ id, clientId: client.id, clientName: clientLabel(client), isDemo: client.isDemo, channel, subject, message, result, createdAt: now() }, ...d.evaluations],
      }));
      setSavedId(id);
      setWhy("");
    });

  const example = () =>
    run(async () => {
      const out = await ai<"example">({ task: "example", client, workspace: db.workspace, channel, message: saved!.message });
      update((d) => ({ ...d, evaluations: d.evaluations.map((e) => (e.id === savedId ? { ...e, example: out.example } : e)) }));
      setWhy(out.whyItWorks);
    });

  return (
    <>
      <form
        className="card space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void evaluate();
        }}
      >
        {channel === "email" && (
          <Field label="Subject line">
            <input className="input" maxLength={300} value={subject} onChange={(e) => setSubject(e.target.value)} />
          </Field>
        )}
        <Field label="Your message — write it yourself first">
          <textarea className="input" rows={7} maxLength={6000} value={message} onChange={(e) => setMessage(e.target.value)} />
        </Field>
        <p className="text-xs text-neutral-500">
          {message.trim() ? message.trim().split(/\s+/).length : 0} words
          {channel === "linkedin" && ` · ${message.length} characters (LinkedIn limits connection notes to about 300)`}
        </p>
        <button className="btn" disabled={busy || !message.trim()}>
          Evaluate message
        </button>
      </form>
      {busy && <Loading label="Your coach is reading…" />}
      <ErrorBox message={error} />
      {saved && (
        <>
          <EvaluationView result={saved.result} />
          <div className="flex flex-wrap gap-2">
            <button className="btn-ghost" disabled={busy} onClick={example}>
              Show an improved example
            </button>
            <Link className="btn" href={`/practice?client=${client.id}&channel=${channel}`}>
              Next: practice the conversation
            </Link>
          </div>
          {saved.example && (
            <div className="card space-y-4">
              <p className="text-xs text-neutral-500">Learn from this; write your own version before sending.</p>
              <p className="text-sm whitespace-pre-wrap">{saved.example}</p>
              {why && <Bullets title="Why it works" items={why} />}
            </div>
          )}
        </>
      )}
    </>
  );
}

function RealClientReply({ client, channel }: { client: Client; channel: Channel }) {
  const db = useDb()!;
  const [clientMessage, setClientMessage] = useState("");
  const [draft, setDraft] = useState("");
  const [savedId, setSavedId] = useState("");
  const { busy, error, run } = useAction();
  const earlier = db.replies.filter((r) => r.clientId === client.id);
  const current = earlier.find((r) => r.id === savedId);
  const latest = current?.drafts.at(-1);
  const replies = current?.analysis.suggestedReplies;
  const options = replies
    ? [
        { label: "Short and simple", text: replies.short },
        { label: "Friendly", text: replies.friendly },
        { label: "Moves to the next step", text: replies.nextStep },
      ]
    : [{ label: "Recommended", text: current?.analysis.suggestedReply ?? "" }].filter((o) => o.text);

  const analyze = () =>
    run(async () => {
      const analysis = await ai<"replyAnalyze">({ task: "replyAnalyze", client, workspace: db.workspace, channel, clientMessage });
      const id = newId();
      update((d) => ({
        ...d,
        replies: [{ id, clientId: client.id, clientName: clientLabel(client), isDemo: client.isDemo, channel, clientMessage, analysis, drafts: [], createdAt: now() }, ...d.replies],
      }));
      setSavedId(id);
      setDraft("");
    });

  const check = () =>
    run(async () => {
      const result = await ai<"replyEvaluate">({ task: "replyEvaluate", client, workspace: db.workspace, channel: current!.channel, clientMessage: current!.clientMessage, message: draft });
      update((d) => ({
        ...d,
        replies: d.replies.map((r) => (r.id === savedId ? { ...r, drafts: [...r.drafts, { text: draft, result, createdAt: now() }] } : r)),
      }));
    });

  return (
    <>
      <p className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900">
        <b>ACTUAL client conversation.</b> Paste what {clientLabel(client)} really sent. Nothing is ever sent for you.
      </p>
      {earlier.length > 0 && (
        <Field label="Continue an earlier reply">
          <select
            className="input"
            value={savedId}
            onChange={(e) => {
              setSavedId(e.target.value);
              const found = earlier.find((r) => r.id === e.target.value);
              setClientMessage(found?.clientMessage ?? "");
              setDraft(found?.drafts.at(-1)?.text ?? "");
            }}
          >
            <option value="">New reply</option>
            {earlier.map((r) => (
              <option key={r.id} value={r.id}>
                {r.clientMessage.slice(0, 80)}
              </option>
            ))}
          </select>
        </Field>
      )}
      <div className="card space-y-4">
        <Field label="The client's message">
          <textarea className="input" rows={5} maxLength={8000} value={clientMessage} onChange={(e) => setClientMessage(e.target.value)} />
        </Field>
        <button className="btn" disabled={busy || !clientMessage.trim()} onClick={analyze}>
          Get recommendation
        </button>
      </div>
      {current && (
        <>
          <div className="card space-y-4">
            <Bullets title="Likely intent" items={current.analysis.intent} />
            <Bullets title="Tone" items={current.analysis.tone} />
            <Bullets title="What they are saying" items={current.analysis.meaning} />
            <Bullets title="Response strategies" items={current.analysis.strategies} />
            <Bullets title="Avoid" items={current.analysis.avoid} />
          </div>
          {options.length > 0 && <section className="card">
            <h3 className="heading">Recommended replies</h3>
            <p className="mt-1 text-sm text-neutral-600">Pick one, then change it to your own words. Fill in anything highlighted before you send it.</p>
            <ul className="mt-4 divide-y divide-neutral-200 border-t border-neutral-200">
              {options.map((o) => (
                <li key={o.label} className="grid gap-3 py-5 last:pb-0 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-8">
                  <div>
                    <h4 className="text-sm font-semibold">{o.label}</h4>
                    <p className="mt-1.5 max-w-[65ch] text-sm whitespace-pre-wrap">
                      {o.text.split(/(\[[^\]]+\])/).map((part, i) => (i % 2 ? <mark key={i} className="rounded bg-amber-100 px-1 text-amber-900">{part}</mark> : part))}
                    </p>
                  </div>
                  <button className="btn-ghost justify-self-start" aria-pressed={draft === o.text} aria-label={`Use this reply: ${o.label}`} onClick={() => setDraft(o.text)}>
                    {draft === o.text ? "In your draft" : "Use this"}
                  </button>
                </li>
              ))}
            </ul>
          </section>}
          <div className="card space-y-4">
            <Field label="Your reply (checked before you send it)">
              <textarea className="input" rows={5} maxLength={6000} value={draft} onChange={(e) => setDraft(e.target.value)} />
            </Field>
            <div className="flex flex-wrap gap-2">
              <button className="btn" disabled={busy || !draft.trim()} onClick={check}>
                Evaluate my reply
              </button>
              {/* The clipboard API only exists on localhost/https, not on a phone over plain http. */}
              {window.isSecureContext && (
                <button className="btn-ghost" disabled={!draft.trim()} onClick={() => void navigator.clipboard.writeText(draft)}>
                  Copy
                </button>
              )}
            </div>
          </div>
          {latest && <EvaluationView result={latest.result} />}
        </>
      )}
      {busy && <Loading label="Your coach is reading…" />}
      <ErrorBox message={error} />
    </>
  );
}

export default function Evaluator() {
  const db = useDb()!;
  const params = useSearchParams();
  const [id, setId] = useState(params.get("client") ?? "");
  const [channel, setChannel] = useState<Channel>(params.get("channel") === "email" ? "email" : "linkedin");
  const [tab, setTab] = useState<"outreach" | "reply">(params.get("tab") === "reply" ? "reply" : "outreach");
  const client = db.clients.find((c) => c.id === id);

  return (
    <>
      <PageTitle title="Message Evaluator" form="sheet" />
      <Segmented label="Message type" options={{ outreach: "First message", reply: "Client replied" }} value={tab} onChange={setTab} />
      <ProfileWarning />
      <div className="grid gap-3 sm:grid-cols-2">
        <ClientSelect value={id} onChange={setId} />
        {client && (
          <Field label="Channel">
            <select className="input" value={channel} onChange={(e) => setChannel(e.target.value as Channel)}>
              {Object.entries(CHANNELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>
      <DemoTag show={Boolean(client?.isDemo)} />
      {client && (tab === "outreach" ? <Outreach key={`${id}-${channel}`} client={client} channel={channel} /> : <RealClientReply key={`${id}-${channel}`} client={client} channel={channel} />)}
    </>
  );
}
