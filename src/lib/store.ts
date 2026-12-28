"use client";

import { useSyncExternalStore } from "react";
import type { Client, Database } from "./types";

const KEY = "outreach-coach.v1";

export const emptyDb = (): Database => ({
  version: 1,
  workspace: { senderName: "", companyName: "", offerings: "", proof: "" },
  clients: [],
  sessions: [],
  evaluations: [],
  replies: [],
});

let cache: Database | null = null;
const listeners = new Set<() => void>();

export function parseDb(raw: string): Database {
  const data = JSON.parse(raw);
  const lists = ["clients", "sessions", "evaluations", "replies"] as const;
  if (data?.version !== 1 || !lists.every((k) => Array.isArray(data[k]) && data[k].every((x: unknown) => x && typeof x === "object" && "id" in x))) {
    throw new Error("This is not an Jessss export file.");
  }
  return { ...data, workspace: { ...emptyDb().workspace, ...data.workspace } };
}

export function getDb(): Database {
  if (cache) return cache;
  const raw = localStorage.getItem(KEY);
  if (!raw) return (cache = emptyDb());
  try {
    cache = parseDb(raw);
  } catch {
    // Keep the unreadable copy so nothing is silently lost.
    localStorage.setItem(`${KEY}.corrupt`, raw);
    cache = emptyDb();
  }
  return cache;
}

export function update(change: (db: Database) => Database) {
  const next = change(getDb());
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    alert("Browser storage is full. Export your data, then delete old records.");
    return;
  }
  cache = next;
  listeners.forEach((l) => l());
}

export function wipe() {
  localStorage.removeItem(KEY);
  localStorage.removeItem(`${KEY}.corrupt`);
  cache = emptyDb();
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) {
      cache = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** null while rendering on the server (data lives only in this browser). */
export const useDb = () => useSyncExternalStore(subscribe, getDb, () => null);

// crypto.randomUUID is missing on plain http from another device; getRandomValues is not.
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
export const now = () => new Date().toISOString();
/** Falls back to role and industry for records saved without a name. */
export const clientLabel = (c: Client) => c.name?.trim() || [c.jobTitle, c.industry].filter(Boolean).join(" · ") || "Client";

export const blankClient = (): Client => ({
  id: "",
  name: "",
  jobTitle: "",
  industry: "",
  background: "",
  interests: "",
  leadSource: "",
  previousEngagement: "",
  reason: "",
  offering: "",
  sequenceStage: "",
  responseStatus: "Not yet",
  isDemo: false,
  createdAt: "",
  updatedAt: "",
});

export function demoClients(): Client[] {
  const stamp = now();
  const make = (c: Partial<Client>): Client => ({ ...blankClient(), id: newId(), isDemo: true, createdAt: stamp, updatedAt: stamp, ...c });
  return [
    make({
      name: "Jordan Sample",
      jobTitle: "Marketing Director",
      industry: "Technology",
      leadSource: "Downloaded company eBook: Digital Marketing Strategies",
      reason: "Follow up on the eBook download",
      sequenceStage: "Day 1 LinkedIn",
    }),
    make({
      name: "Riley Demo",
      jobTitle: "IT Infrastructure Manager",
      industry: "Education and research",
      leadSource: "HubSpot list: UK education",
      sequenceStage: "Day 3 Email VIDEO",
      previousEngagement: "1 touchpoint",
    }),
  ];
}
