import { z } from "zod";

const list = z.array(z.string());
const score = z.number().describe("integer 0-100");

export const analysisSchema = z.object({
  position: z.string(),
  industry: z.string(),
  knownFacts: list.describe("facts taken directly from the profile"),
  assumptions: list.describe("reasonable guesses, each phrased as a possibility to verify"),
  interests: list,
  possibleConcerns: list,
  relevance: z.string().describe("how the company's real offerings might be relevant"),
  approaches: list,
  topics: list,
  missingInfo: list.describe("useful information not yet known"),
  cautions: list.describe("things to be careful about, e.g. earlier contact by a colleague"),
});

export const scoresSchema = z.object({
  relevance: score,
  positionAlignment: score,
  personalization: score,
  professionalism: score,
  naturalness: score,
  engagement: score,
  persuasiveness: score,
});

export const messageEvaluationSchema = z.object({
  scores: scoresSchema,
  strengths: list,
  improvements: list,
  recommendations: list,
  subjectFeedback: z.string().describe("feedback on the email subject line; empty string if not email"),
});

export const exampleSchema = z.object({ example: z.string(), whyItWorks: z.string() });

export const clientTurnSchema = z.object({
  reply: z.string().describe("what the client says next, in character"),
  conversationEnded: z.boolean(),
});

export const coachSchema = z.object({
  scores: scoresSchema.extend({
    objectionHandling: score.nullable().describe("null if the client had raised no objection"),
  }),
  didWell: z.string(),
  needsImprovement: z.string(),
  recommendation: z.string(),
});

export const reportSchema = z.object({
  scores: coachSchema.shape.scores,
  strengths: list,
  weaknesses: list,
  objectionHandling: z.string(),
  clientEngagement: z.string(),
  recommendations: list,
  nextScenario: z.object({
    personality: z.enum(["interested", "busy", "skeptical", "uninterested", "curious", "buyer", "uncertain"]),
    focus: z.string(),
    reason: z.string(),
  }),
});

export const ideasSchema = z.object({
  askQuestion: z.string().describe("the employee's message: answers the client, then asks one sharp question about their work or need"),
  showBenefit: z.string().describe("the employee's message: answers the client, then gives one concrete reason it matters for their role"),
  suggestStep: z.string().describe("the employee's message: answers the client, then proposes one small, easy next step, or politely leaves the door open if they said no"),
});

export const replyAnalysisSchema = z.object({
  intent: z.string(),
  tone: z.string(),
  meaning: z.string().describe("what the client is communicating, in plain language"),
  strategies: list,
  avoid: list,
  suggestedReplies: z
    .object({
      short: z.string().describe("one or two sentences, straight to the point"),
      friendly: z.string().describe("warm and personal, like talking to someone they know"),
      nextStep: z.string().describe("leads the client to one small, easy next step, or politely leaves the door open if they said no"),
    })
    .describe("three complete replies that take clearly different approaches"),
});

export const exercisePlanSchema = z.object({
  exercises: z.array(z.object({ title: z.string(), targets: z.string(), task: z.string(), successCriteria: z.string() })),
});

export type Analysis = z.infer<typeof analysisSchema>;
export type MessageEvaluation = z.infer<typeof messageEvaluationSchema>;
export type CoachFeedback = z.infer<typeof coachSchema>;
export type Report = z.infer<typeof reportSchema>;
export type ReplyAnalysis = z.infer<typeof replyAnalysisSchema>;
export type ExercisePlan = z.infer<typeof exercisePlanSchema>;

export const outputs = {
  analyze: analysisSchema,
  evaluate: messageEvaluationSchema,
  example: exampleSchema,
  clientTurn: clientTurnSchema,
  coach: coachSchema,
  ideas: ideasSchema,
  report: reportSchema,
  replyAnalyze: replyAnalysisSchema,
  replyEvaluate: messageEvaluationSchema,
  exercises: exercisePlanSchema,
};
export type Task = keyof typeof outputs;
export type Output<T extends Task> = z.infer<(typeof outputs)[T]>;

/* ---------- request validation ---------- */

const text = (max: number) => z.string().trim().max(max);
const required = (max: number) => text(max).min(1);
const channel = z.enum(["linkedin", "email"]);
const personality = reportSchema.shape.nextScenario.shape.personality;

const client = z.object({
  name: text(150).default(""),
  jobTitle: text(200),
  industry: text(200),
  background: text(4000),
  interests: text(2000),
  leadSource: text(500),
  previousEngagement: text(4000),
  reason: text(2000),
  offering: text(2000),
  sequenceStage: text(200),
  responseStatus: text(200),
});

const workspace = z.object({
  senderName: text(100),
  companyName: text(200),
  offerings: text(6000),
});

const turns = z.array(z.object({ role: z.enum(["client", "employee"]), text: required(6000) })).max(80);
const base = { client, workspace, channel };
const sim = { ...base, turns, personality, focus: text(500) };

const inputs = z.discriminatedUnion("task", [
  z.object({ task: z.literal("analyze"), ...base }),
  z.object({ task: z.literal("evaluate"), ...base, subject: text(300), message: required(6000) }),
  z.object({ task: z.literal("example"), ...base, message: required(6000) }),
  z.object({ task: z.literal("clientTurn"), ...sim }),
  z.object({ task: z.literal("coach"), ...sim }),
  z.object({ task: z.literal("ideas"), ...sim }),
  z.object({ task: z.literal("report"), ...sim }),
  z.object({ task: z.literal("replyAnalyze"), ...base, clientMessage: required(8000) }),
  z.object({ task: z.literal("replyEvaluate"), ...base, clientMessage: required(8000), message: required(6000) }),
  z.object({ task: z.literal("exercises"), weakAreas: z.array(text(300)).min(1).max(30) }),
]);

export const requestSchema = z.object({
  input: inputs,
  provider: z.enum(["", "auto", "ollama"]).default(""),
  model: z.string().max(100).regex(/^[\w.:/-]*$/, "Invalid model name").default(""),
});
export type TaskInput = z.infer<typeof inputs>;
