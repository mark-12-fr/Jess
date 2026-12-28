import Link from "next/link";
import { PageTitle } from "@/components/ui";

const STEPS: { title: string; href: string; action: string; about: string; how: string[] }[] = [
  {
    title: "Set up your company",
    href: "/settings",
    action: "Open Settings",
    about: "Do this once. The AI only talks about what you write here.",
    how: ["Type your name and company name.", "List your products and services.", "Add real results or certifications if you have them. Everything saves as you type."],
  },
  {
    title: "Add a client",
    href: "/clients",
    action: "Open My Clients",
    about: "You need a client before you can analyze, write or practice.",
    how: ["Press “Add client” and fill in what you know. Only the name is required.", "Press “Save client”.", "Just trying the app? Use “Load demo clients” in Settings instead."],
  },
  {
    title: "Analyze the client",
    href: "/analysis",
    action: "Open Client Analysis",
    about: "Find out what to talk about before you write.",
    how: ["Select the client, then LinkedIn or Email.", "Press “Analyze client”.", "Read the topics and approaches, and check the assumptions before you rely on them."],
  },
  {
    title: "Write and check your message",
    href: "/evaluator",
    action: "Open Message Evaluator",
    about: "Write it yourself first, then let the coach score it.",
    how: ["Stay on “First message” and select the client.", "Write your message and press “Evaluate message”.", "Read the score and tips, improve your message, then check it again."],
  },
  {
    title: "Practice the conversation",
    href: "/practice",
    action: "Open AI Practice Room",
    about: "The AI plays the client. The real client never sees this.",
    how: ["Select a client, the kind of client you want to face, and when you want feedback.", "Press “Start practice” and reply as you would in real life.", "Press “Finish and see my score” when you are done."],
  },
  {
    title: "Answer a real client",
    href: "/evaluator?tab=reply",
    action: "Open Client replied",
    about: "Use this when a real client writes back to you.",
    how: ["Select the client, paste their message and press “Get recommendation”.", "Pick a suggested reply and change it to your own words.", "Press “Evaluate my reply”, then send it yourself on LinkedIn or email."],
  },
  {
    title: "Follow your progress",
    href: "/reports",
    action: "Open Performance Reports",
    about: "See what is improving and what still needs work.",
    how: ["Check your scores and weakest areas.", "Press “Generate exercises” to get practice tasks made from your own results.", "To read past conversations and message checks, open Conversation History."],
  },
];

export default function Guide() {
  return (
    <>
      <PageTitle title="How to Use" subtitle="Follow these steps in order the first time. After that, go straight to the page you need." />

      <ol className="card divide-y divide-neutral-200">
        {STEPS.map((step, i) => (
          <li key={step.title} className="grid grid-cols-[2rem_1fr] gap-x-3 py-6 first:pt-0 last:pb-0 md:grid-cols-[3rem_1fr] md:gap-x-5">
            <span aria-hidden="true" className="font-display text-3xl leading-none text-neutral-500">
              {i + 1}
            </span>
            <div className="min-w-0">
              <h2 className="heading">{step.title}</h2>
              <p className="mt-1 text-sm text-neutral-600">{step.about}</p>
              <ul className="mt-3 max-w-[70ch] list-disc space-y-1.5 pl-5 text-sm text-neutral-700 marker:text-neutral-400">
                {step.how.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <Link className="btn-ghost mt-4" href={step.href}>
                {step.action}
              </Link>
            </div>
          </li>
        ))}
      </ol>

      <section className="card">
        <h2 className="heading">Good to know</h2>
        <ul className="mt-3 max-w-[70ch] list-disc space-y-1.5 pl-5 text-sm text-neutral-700 marker:text-neutral-400">
          <li>The app never sends anything to your clients. You always send the message yourself.</li>
          <li>Your data is saved only in this browser. Clearing browser data erases it, so use “Export data” in Settings to keep a backup.</li>
          <li>To move to another phone or computer, export your data here and use “Import backup” there.</li>
          <li>The AI can take a minute or two to answer. If it fails, wait a moment and try again.</li>
        </ul>
      </section>
    </>
  );
}
