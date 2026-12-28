import type { Analysis, CoachFeedback, ExercisePlan, MessageEvaluation, ReplyAnalysis, Report } from "./ai/schemas";

export type Channel = "linkedin" | "email";
export type Mode = "training" | "assessment";

export const PERSONALITIES = {
  interested: "Interested",
  busy: "Busy",
  skeptical: "Skeptical",
  uninterested: "Uninterested",
  curious: "Curious",
  buyer: "Potential Buyer",
  uncertain: "Uncertain",
} as const;
export type Personality = keyof typeof PERSONALITIES;

/** Plain wording for the screen. PERSONALITIES stays as is because the AI prompts use it. */
export const CLIENT_TYPES: Record<Personality, { label: string; about: string }> = {
  interested: { label: "Interested", about: "Likes your message and wants to know more." },
  busy: { label: "Busy", about: "Has little time. Keep it short." },
  skeptical: { label: "Has doubts", about: "Does not trust you yet and wants proof." },
  uninterested: { label: "Not interested", about: "Does not see why they need this." },
  curious: { label: "Asks a lot", about: "Has many questions for you." },
  buyer: { label: "Ready to buy", about: "Wants to know the price and what comes next." },
  uncertain: { label: "Not sure", about: "Cannot decide yet and needs help." },
};
export const MODES: Record<Mode, string> = { training: "Tips after each reply", assessment: "Score at the end only" };

export const CHANNELS: Record<Channel, string> = { linkedin: "LinkedIn", email: "Email" };

export interface Workspace {
  senderName: string;
  companyName: string;
  offerings: string;
  proof: string;
}

export interface Client {
  id: string;
  name: string;
  jobTitle: string;
  industry: string;
  background: string;
  interests: string;
  leadSource: string;
  previousEngagement: string;
  reason: string;
  offering: string;
  sequenceStage: string;
  responseStatus: string;
  isDemo: boolean;
  analysis?: Analysis & { createdAt: string };
  createdAt: string;
  updatedAt: string;
}

export interface Turn {
  id: string;
  role: "client" | "employee";
  text: string;
  feedback?: CoachFeedback;
}

export interface Session {
  id: string;
  clientId: string;
  client: Client; // snapshot of the profile used
  channel: Channel;
  mode: Mode;
  personality: Personality;
  randomized: boolean;
  focus: string;
  status: "active" | "completed";
  turns: Turn[];
  report?: Report;
  createdAt: string;
  completedAt?: string;
}

export interface Evaluation {
  id: string;
  clientId: string;
  clientName: string;
  isDemo: boolean;
  channel: Channel;
  subject: string;
  message: string;
  result: MessageEvaluation;
  example?: string;
  createdAt: string;
}

/** Coaching on a reply from the ACTUAL client (never simulated). */
export interface RealReply {
  id: string;
  clientId: string;
  clientName: string;
  isDemo: boolean;
  channel: Channel;
  clientMessage: string;
  /** Records saved before there were three options hold a single suggestedReply. */
  analysis: Omit<ReplyAnalysis, "suggestedReplies"> & { suggestedReplies?: ReplyAnalysis["suggestedReplies"]; suggestedReply?: string };
  drafts: { text: string; result: MessageEvaluation; createdAt: string }[];
  createdAt: string;
}

export interface Database {
  version: 1;
  workspace: Workspace;
  clients: Client[];
  sessions: Session[];
  evaluations: Evaluation[];
  replies: RealReply[];
  exercises?: ExercisePlan & { createdAt: string };
}
