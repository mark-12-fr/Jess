"use client";

import { formatDate, overall } from "@/lib/stats";
import { clientLabel } from "@/lib/store";
import { CHANNELS, CLIENT_TYPES, MODES, type Session } from "@/lib/types";
import type { CoachFeedback, MessageEvaluation } from "@/lib/ai/schemas";
import { Bullets, DemoTag, Overall, ScoreList, Tag } from "./ui";

export function EvaluationView({ result }: { result: MessageEvaluation }) {
  return (
    <div className="card space-y-6">
      <Overall scores={result.scores} />
      <ScoreList scores={result.scores} />
      {result.subjectFeedback && <Bullets title="Subject line" items={result.subjectFeedback} />}
      <Bullets title="Strengths" items={result.strengths} />
      <Bullets title="Areas for improvement" items={result.improvements} />
      <Bullets title="Recommendations" items={result.recommendations} />
    </div>
  );
}

export function FeedbackView({ feedback }: { feedback: CoachFeedback }) {
  return (
    <details className="rounded-lg border border-neutral-200 bg-neutral-50 p-4 text-sm" open>
      <summary className="cursor-pointer font-medium text-ink">Tips · {overall(feedback.scores)}/100</summary>
      <div className="mt-2 space-y-2">
        <p>
          <b>Did well:</b> {feedback.didWell}
        </p>
        <p>
          <b>Make it better:</b> {feedback.needsImprovement}
        </p>
        <p>
          <b>Next time:</b> {feedback.recommendation}
        </p>
        <details>
          <summary className="cursor-pointer text-neutral-600">Scores</summary>
          <div className="mt-2">
            <ScoreList scores={feedback.scores} />
          </div>
        </details>
      </div>
    </details>
  );
}

export function Transcript({ session }: { session: Session }) {
  return (
    <div className="space-y-5">
      {session.turns.map((t) => (
        <div key={t.id} className={`turn flex flex-col gap-1 ${t.role === "employee" ? "items-end" : "items-start"}`}>
          <span className="text-xs text-neutral-500">{t.role === "employee" ? "You" : `${clientLabel(session.client)} (practice)`}</span>
          <p className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm break-words whitespace-pre-wrap ${t.role === "employee" ? "bg-neutral-900 text-white" : "bg-neutral-100"}`}>{t.text}</p>
          {session.mode === "training" && t.feedback && (
            <div className="w-full max-w-[85%]">
              <FeedbackView feedback={t.feedback} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export function ReportView({ session }: { session: Session }) {
  const report = session.report!;
  const c = session.client;
  return (
    <div className="card space-y-6">
      <div className="flex flex-wrap gap-2 text-sm">
        <DemoTag show={c.isDemo} />
        <Tag tone="dark">PRACTICE</Tag>
        <Tag>{CHANNELS[session.channel]}</Tag>
        <Tag>{MODES[session.mode]}</Tag>
        <Tag>
          Client: {CLIENT_TYPES[session.personality].label}
          {session.randomized ? " (surprise)" : ""}
        </Tag>
      </div>
      <p className="text-sm text-neutral-600">
        <b>Client:</b> {[c.name, c.jobTitle, c.industry, c.leadSource].filter(Boolean).join(" · ")}
        <br />
        <b>Finished:</b> {formatDate(session.completedAt!)}
      </p>
      <Overall scores={report.scores} />
      <ScoreList scores={report.scores} />
      <Bullets title="What you did well" items={report.strengths} />
      <Bullets title="What needs work" items={report.weaknesses} />
      <Bullets title="How you answered their doubts" items={report.objectionHandling} />
      <Bullets title="How the client felt" items={report.clientEngagement} />
      <Bullets title="What to do next time" items={report.recommendations} />
      <Bullets
        title="Practice this next"
        items={`Client type: ${CLIENT_TYPES[report.nextScenario.personality].label}. ${report.nextScenario.focus}. ${report.nextScenario.reason}`}
      />
    </div>
  );
}
