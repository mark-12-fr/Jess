"use client";

import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { Shape } from "@/components/Form3D";
import { ClientSelect, DemoTag, ErrorBox, Field, Loading, PageTitle, ProfileWarning, Suggestion, Tag } from "@/components/ui";
import { ReportView, Transcript } from "@/components/views";
import { ai } from "@/lib/api";
import type { Output } from "@/lib/ai/schemas";
import { formatDate } from "@/lib/stats";
import { clientLabel, getDb, newId, now, update, useDb } from "@/lib/store";
import { CHANNELS, CLIENT_TYPES, MODES, PERSONALITIES, type Channel, type Mode, type Personality, type Session } from "@/lib/types";

const patch = (id: string, change: (s: Session) => Session) =>
  update((d) => ({ ...d, sessions: d.sessions.map((s) => (s.id === id ? change(s) : s)) }));
const find = (id: string) => getDb().sessions.find((s) => s.id === id);

const request = (s: Session, turns = s.turns) => ({
  client: s.client,
  workspace: getDb().workspace,
  channel: s.channel,
  personality: s.personality,
  focus: s.focus,
  turns: turns.map(({ role, text }) => ({ role, text })),
});

const IDEAS = [
  ["askQuestion", "Ask a question"],
  ["showBenefit", "Show the benefit"],
  ["suggestStep", "Suggest a next step"],
] as const;

/** Sessions with a request in flight, so leaving and returning does not send it twice. */
const inFlight = new Set<string>();

export default function Practice() {
  const db = useDb()!;
  const params = useSearchParams();
  const [sessionId, setSessionId] = useState(params.get("session") ?? "");
  const [clientId, setClientId] = useState(params.get("client") ?? "");
  const [channel, setChannel] = useState<Channel>(params.get("channel") === "email" ? "email" : "linkedin");
  const [mode, setMode] = useState<Mode>("training");
  const [personality, setPersonality] = useState<Personality | "random">("random");
  const [opening, setOpening] = useState("");
  const [focus, setFocus] = useState(params.get("focus") ?? "");
  const [draft, setDraft] = useState("");
  const [ideas, setIdeas] = useState<{ at: string; messages: Output<"ideas"> } | null>(null);
  const replyBox = useRef<HTMLTextAreaElement>(null);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");

  const session = db.sessions.find((s) => s.id === sessionId);
  const busy = Boolean(stage);

  async function guard(id: string, action: () => Promise<void>) {
    if (inFlight.has(id)) return setError("The AI is still working on this session. Please wait a moment.");
    inFlight.add(id);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      inFlight.delete(id);
      setStage("");
    }
  }

  /** Client reply first (so the chat feels live), then coach feedback in training mode. */
  const respond = (id: string) =>
    guard(id, async () => {
      let s = find(id);
      if (!s) return;
      const last = s.turns.at(-1);
      if (!last || last.role === "employee") {
        setStage("The client is typing…");
        const out = await ai<"clientTurn">({ task: "clientTurn", ...request(s) });
        patch(id, (x) => ({ ...x, turns: [...x.turns, { id: newId(), role: "client", text: out.reply }] }));
      }
      s = find(id);
      if (!s || s.mode !== "training") return;
      const index = s.turns.findLastIndex((t) => t.role === "employee");
      if (index < 0 || s.turns[index].feedback) return;
      setStage("Checking your reply…");
      const feedback = await ai<"coach">({ task: "coach", ...request(s, s.turns.slice(0, index + 1)) });
      const turnId = s.turns[index].id;
      patch(id, (x) => ({ ...x, turns: x.turns.map((t) => (t.id === turnId ? { ...t, feedback } : t)) }));
    });

  const suggest = () =>
    guard(sessionId, async () => {
      const s = find(sessionId)!;
      setStage("Thinking of messages…");
      const messages = await ai<"ideas">({ task: "ideas", ...request(s) });
      setIdeas({ at: `${s.id}:${s.turns.length}`, messages });
    });

  function fill(text: string) {
    setDraft(text);
    replyBox.current?.focus();
  }

  function start() {
    const client = db.clients.find((c) => c.id === clientId);
    if (!client) return;
    const keys = Object.keys(PERSONALITIES) as Personality[];
    const id = newId();
    const session: Session = {
      id,
      clientId,
      client: { ...client, analysis: undefined },
      channel,
      mode,
      personality: personality === "random" ? keys[Math.floor(Math.random() * keys.length)] : personality,
      randomized: personality === "random",
      focus,
      status: "active",
      turns: opening.trim() ? [{ id: newId(), role: "employee", text: opening.trim() }] : [],
      createdAt: now(),
    };
    update((d) => ({ ...d, sessions: [session, ...d.sessions] }));
    setSessionId(id);
    void respond(id);
  }

  function send() {
    const text = draft.trim();
    if (!text || !session || busy) return;
    patch(session.id, (s) => ({ ...s, turns: [...s.turns, { id: newId(), role: "employee", text }] }));
    setDraft("");
    void respond(session.id);
  }

  function retryAnswer() {
    const index = session!.turns.findLastIndex((t) => t.role === "employee");
    setDraft(session!.turns[index].text);
    patch(session!.id, (s) => ({ ...s, turns: s.turns.slice(0, index) }));
    setError("");
  }

  const finish = () =>
    guard(sessionId, async () => {
      const s = find(sessionId)!;
      setStage("Working out your score…");
      const report = await ai<"report">({ task: "report", ...request(s) });
      patch(s.id, (x) => ({ ...x, report, status: "completed", completedAt: now() }));
    });

  if (!session) {
    const open = db.sessions.filter((s) => s.status === "active");
    return (
      <>
        <PageTitle title="AI Practice Room" form="rings" />
        <ProfileWarning />
        <ClientSelect value={clientId} onChange={setClientId} />
        {clientId && (
          <div className="card grid items-center gap-x-10 gap-y-4 md:grid-cols-[1fr_14rem]">
            <figure className="md:order-last">
              <Shape name={personality === "random" ? "orb" : personality} ripple={personality === "random"} className="mx-auto w-40 md:w-56" />
              <figcaption className="text-center text-sm text-neutral-600">
                <b className="block font-medium text-ink">{personality === "random" ? "Surprise me" : CLIENT_TYPES[personality].label}</b>
                {personality === "random" ? "You will not know what kind of client you get." : CLIENT_TYPES[personality].about}
              </figcaption>
            </figure>
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Where are you talking?">
                  <select className="input" value={channel} onChange={(e) => setChannel(e.target.value as Channel)}>
                    {Object.entries(CHANNELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="When do you want feedback?">
                  <select className="input" value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
                    {Object.entries(MODES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="What kind of client?">
                  <select className="input" value={personality} onChange={(e) => setPersonality(e.target.value as Personality | "random")}>
                    <option value="random">Surprise me</option>
                    {Object.entries(CLIENT_TYPES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="What do you want to practice? (optional)">
                <input className="input" maxLength={500} value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="e.g. What to say when they think the price is too high" />
              </Field>
              <Field label="Your first message (optional)">
                <textarea className="input" rows={3} maxLength={6000} placeholder="Leave this empty if you want the client to talk first" value={opening} onChange={(e) => setOpening(e.target.value)} />
              </Field>
              <button className="btn" onClick={start}>
                Start practice
              </button>
            </div>
          </div>
        )}
        {open.length > 0 && (
          <section className="card">
            <h2 className="mb-4 heading">Continue where you stopped</h2>
            {open.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-2 py-1 text-sm">
                <span>
                  {clientLabel(s.client)} · {CHANNELS[s.channel]} · {formatDate(s.createdAt)}
                </span>
                <button className="btn-ghost" onClick={() => setSessionId(s.id)}>
                  Continue
                </button>
              </div>
            ))}
          </section>
        )}
      </>
    );
  }

  const last = session.turns.at(-1);
  const replies = session.turns.filter((t) => t.role === "employee").length;
  const needsReply = session.status === "active" && (!last || last.role === "employee");
  // An empty conversation (opening message being retried) must still accept a message.
  const awaitingClient = last?.role === "employee";
  const needsFeedback = session.status === "active" && session.mode === "training" && session.turns.some((t, i) => t.role === "employee" && !t.feedback && i >= session.turns.length - 2);

  // Ideas are only good for the conversation they were written for.
  const shownIdeas = ideas?.at === `${session.id}:${session.turns.length}` ? ideas.messages : null;

  return (
    <>
      <PageTitle title={`Practice with ${clientLabel(session.client)}`} form="rings">
        <button className="btn-ghost" onClick={() => setSessionId("")}>
          {session.status === "active" ? "Save and exit" : "New practice"}
        </button>
        {session.status === "active" && (
          <button className="btn" disabled={busy || replies === 0} onClick={finish}>
            Finish and see my score
          </button>
        )}
      </PageTitle>
      <div className="flex flex-wrap gap-2">
        <Tag tone="dark">PRACTICE ONLY, not the real client</Tag>
        <DemoTag show={session.client.isDemo} />
        <Tag>{CHANNELS[session.channel]}</Tag>
        <Tag>{MODES[session.mode]}</Tag>
        {session.mode === "training" && <Tag>Client: {CLIENT_TYPES[session.personality].label}</Tag>}
      </div>

      {session.report && <ReportView session={session} />}
      <div className="card">
        <Transcript session={session} />
        <div aria-live="polite" className="mt-3 space-y-2">
          {busy && <Loading key={stage} label={stage} />}
          <ErrorBox message={error} />
          {!busy && (needsReply || needsFeedback) && (
            <button className="btn-ghost" onClick={() => respond(session.id)}>
              {needsReply ? "Get the client's reply" : "Get tips on my reply"}
            </button>
          )}
        </div>
      </div>

      {session.status === "active" && (
        <form
          className="card space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          {shownIdeas && (
            <div className="pb-2 text-sm">
              <h2 className="font-semibold">Messages you can try</h2>
              <p className="text-neutral-600">Pick one, then change it to your own words. Fill in anything highlighted before you send it.</p>
              <ul className="mt-2 divide-y divide-neutral-200 rounded-lg border border-neutral-200">
                {IDEAS.map(([key, label]) => (
                  <li key={key} className="flex flex-col items-start gap-2 p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                    <div>
                      <h3 className="font-semibold">{label}</h3>
                      <Suggestion text={shownIdeas[key]} />
                    </div>
                    <button type="button" className="btn-ghost shrink-0" aria-label={`Use this message: ${label}`} onClick={() => fill(shownIdeas[key])}>
                      Use this
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <textarea
            ref={replyBox}
            className="input"
            rows={3}
            maxLength={6000}
            aria-label="Your reply"
            placeholder="Write your reply…"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.ctrlKey || e.metaKey) && !awaitingClient && send()}
          />
          <div className="flex flex-wrap justify-between gap-2">
            {/* Assessment is scored without help. */}
            {session.mode === "training" ? (
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-ghost" disabled={busy || awaitingClient} onClick={suggest}>
                  Give me message ideas
                </button>
                {replies > 0 && (
                  <button type="button" className="btn-ghost" disabled={busy} onClick={retryAnswer}>
                    Change my last reply
                  </button>
                )}
              </div>
            ) : (
              <span />
            )}
            <button className="btn" disabled={busy || awaitingClient || !draft.trim()}>
              Send
            </button>
          </div>
        </form>
      )}
    </>
  );
}
