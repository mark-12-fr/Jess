import { useSyncExternalStore } from "react";
import type { Output, Task, TaskInput } from "./ai/schemas";
import type { Client, Workspace } from "./types";

type Loose<T> = T extends { client: unknown; workspace: unknown }
  ? Omit<T, "client" | "workspace"> & { client: Client; workspace: Workspace }
  : T;

/** Which AI wrote the latest answer, so a switch to a backup is never hidden. */
let lastVia = "";
const listeners = new Set<() => void>();
export const useLastVia = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => lastVia,
    () => "",
  );

export async function ai<T extends Task>(input: Extract<Loose<TaskInput>, { task: T }>): Promise<Output<T>> {
  const res = await fetch("/api/ai", {
    method: "POST",
    headers: { "content-type": "application/json" },
    // The server's schema strips fields it does not need (email, LinkedIn URL, ids).
    body: JSON.stringify({ input }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  lastVia = body.via ?? "";
  listeners.forEach((l) => l());
  return body.result;
}
