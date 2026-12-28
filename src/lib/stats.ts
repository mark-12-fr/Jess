import type { Database, Session } from "./types";

export type Metric =
  | "relevance"
  | "positionAlignment"
  | "personalization"
  | "professionalism"
  | "naturalness"
  | "engagement"
  | "persuasiveness"
  | "objectionHandling";

export const METRICS: Record<Metric, { label: string; exercise: string }> = {
  relevance: { label: "Fits their needs", exercise: "Write 3 openings that each start from where you found the client or why you are contacting them." },
  positionAlignment: { label: "Fits their job", exercise: "List 3 things this job role is accountable for, then tie your message to just one." },
  personalization: { label: "Feels personal", exercise: "Rewrite a message so it could not be sent to anyone else, using only known facts." },
  professionalism: { label: "Professional", exercise: "Read your draft aloud; remove slang, filler and apologies." },
  naturalness: { label: "Sounds natural", exercise: "Cut your message in half and write it the way you would say it." },
  engagement: { label: "Keeps them talking", exercise: "End with one easy, open question the client can answer in a sentence." },
  persuasiveness: { label: "Convincing", exercise: "State one concrete benefit and how you know it is true. No pressure." },
  objectionHandling: { label: "Answers their doubts", exercise: "Practice with a client who has doubts: show you understand, ask a question, then answer with evidence." },
};

type Scores = Partial<Record<Metric, number | null>>;

export const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

/** Overall = plain average of the criteria that applied, so it is always explainable. */
export function overall(scores: Scores): number {
  const values = Object.values(scores).filter((v): v is number => typeof v === "number");
  return values.length ? clamp(values.reduce((a, b) => a + clamp(b), 0) / values.length) : 0;
}

export const average = (values: number[]) => (values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null);

export const completed = (db: Database) =>
  db.sessions.filter((s): s is Session & { report: NonNullable<Session["report"]> } => Boolean(s.report)).sort((a, b) => a.completedAt!.localeCompare(b.completedAt!));

export function metricAverages(db: Database) {
  const all: Scores[] = [...completed(db).map((s) => s.report.scores), ...db.evaluations.map((e) => e.result.scores)];
  return (Object.keys(METRICS) as Metric[]).map((key) => ({
    key,
    label: METRICS[key].label,
    value: average(all.map((s) => s[key]).filter((v): v is number => typeof v === "number").map(clamp)),
  }));
}

export const weakest = (db: Database, count = 3) =>
  metricAverages(db)
    .filter((m): m is typeof m & { value: number } => m.value !== null && m.value < 85)
    .sort((a, b) => a.value - b.value)
    .slice(0, count);

export const formatDate = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
