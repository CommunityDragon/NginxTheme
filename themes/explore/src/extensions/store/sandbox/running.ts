// The added extensions that run on this page: follows what the visitor added and switched on
// (state/added.ts) and developer mode, starting and stopping sessions to match. Their frames are
// drawn by components/Frames.tsx.
import { effect, signal } from "@preact/signals";
import type { PageExt } from "../../../api";
import { added, switchOffFor } from "../state/added";
import { devEntry } from "../state/dev";
import { type Entry, textIn } from "../state/entry";
import { EXTENSIONS_HOST } from "../state/hosts";
import type { StopReason } from "./check-message";
import { listenForKeys } from "./keys";
import type { PageFacts } from "./page-facts";
import { createSession, type Session } from "./session";

/** the sessions, in the order the extensions were added */
export const sessions = signal<Session[]>([]);

/** the extension whose own page is open, "" for none: it starts once more, with a place for it */
export const ownPage = signal("");

/** whether it is known yet which ones run here */
export const isFollowing = signal(false);

export const sessionOf = (id: string) => sessions.value.find((each) => each.entry.id === id);

/** what must run now */
interface Wanted {
  entry: Entry;
  isDev: boolean;
  host: string;
  isOwnPage: boolean;
}

/** keeps the sessions as they must be, until the store itself turns off */
export function keepRunning(ext: PageExt, facts: PageFacts) {
  const stopFollowing = effect(() => {
    const next = wanted();
    const before = sessions.peek();
    const kept = before.filter((session) => next.some((each) => isSame(session, each)));
    for (const session of before) {
      if (!kept.includes(session)) {
        session.stop();
      }
    }
    sessions.value = next.map(
      (each) => kept.find((session) => isSame(session, each)) ?? begin(ext, facts, each),
    );
  });
  listenForKeys(ext.signal, () => sessions.peek());
  isFollowing.value = true;

  ext.signal.addEventListener("abort", () => {
    stopFollowing();
    for (const session of sessions.peek()) {
      session.stop();
    }
    sessions.value = [];
    isFollowing.value = false;
  });
}

function wanted(): Wanted[] {
  const own = devEntry.value;
  const all = Object.values(added.value)
    .filter(({ entry, isOn }) => isOn && entry.id !== own?.entry.id)
    .map(({ entry }) => ({ entry, isDev: false, host: EXTENSIONS_HOST }));
  return (own ? [...all, { ...own, isDev: true }] : all).map((each) => ({
    ...each,
    isOwnPage: each.entry.id === ownPage.value,
  }));
}

const isSame = (session: Session, { entry, host, isOwnPage }: Wanted) =>
  session.entry.id === entry.id &&
  session.entry.version === entry.version &&
  session.host === host &&
  session.isOwnPage === isOwnPage;

function begin(ext: PageExt, facts: PageFacts, { entry, isDev, host, isOwnPage }: Wanted) {
  const onBroken = (reason: StopReason) => {
    // it may only have been the connection: it gets another chance on the next page
    if (reason === "start") {
      return;
    }
    ext.toast(ext.t("stopped.toast", { name: textIn(entry.name) }), 5000);
    if (!isDev) {
      switchOffFor(entry.id, reason);
    }
  };
  return createSession({ ext, entry, isDev, host, isOwnPage, facts, onBroken });
}
