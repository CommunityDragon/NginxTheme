// The registry: every extension there is, and the ones that were pulled (registry.json on the
// extensions host; the browser keeps it for five minutes, as its server says).

import { readEntry } from "./entry";
import { EXTENSIONS_HOST } from "./hosts";
import type { Blocked, Registry } from "./updates";

const TIMEOUT_MS = 8000;

let asked: Promise<Registry> | undefined;

/** the registry, asked for once per page; `again` asks once more after a failure */
export function loadRegistry(again = false): Promise<Registry> {
  if (!asked || again) {
    asked = fetchRegistry(EXTENSIONS_HOST);
  }
  return asked;
}

/** the registry of the host: ours, or the one a developer's own computer serves */
export async function fetchRegistry(host: string, cache: RequestCache = "default") {
  const response = await fetch(`${host}/registry.json`, {
    credentials: "omit",
    cache,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`registry.json: ${response.status}`);
  }
  const raw = (await response.json()) as { extensions?: unknown[]; blocked?: Blocked[] };
  const extensions = (raw.extensions ?? []).map(readEntry).filter((entry) => entry !== null);
  return { extensions, blocked: raw.blocked ?? [] };
}
