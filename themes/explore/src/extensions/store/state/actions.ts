// Adding, updating and removing, with the question that comes first when there is something to ask:
// adding asks when the extension wants something, removing when it saved something here.
import { signal } from "@preact/signals";
import type { Permission } from "../sandbox/protocol";
import { addExtension, added, removeExtension } from "./added";
import type { Entry } from "./entry";
import { forgetHeights } from "./reserved";
import { dropSavedData, readValues } from "./saved-data";
import { asksForMore } from "./updates";

/** what the visitor is being asked */
export type Question =
  | { kind: "add" | "update"; entry: Entry; permissions: Permission[]; hosts: string[] }
  | { kind: "remove"; entry: Entry };

/** the open question (page/Question.tsx) */
export const question = signal<Question | null>(null);

/** adds the extension, or the newer version of it */
export function wantToAdd(entry: Entry) {
  const before = added.value[entry.id]?.entry;
  const asked = before ? asksForMore(before, entry) : entry;
  if (asked.permissions.length === 0 && asked.hosts.length === 0) {
    addExtension(entry);
    return;
  }
  const { permissions, hosts } = asked;
  question.value = { kind: before ? "update" : "add", entry, permissions, hosts };
}

export function wantToRemove(entry: Entry) {
  if (Object.keys(readValues(entry.id)).length > 0) {
    question.value = { kind: "remove", entry };
  } else {
    remove(entry, true);
  }
}

export function remove(entry: Entry, withData: boolean) {
  removeExtension(entry.id);
  if (withData) {
    dropSavedData(entry.id);
  }
  if (Object.keys(added.value).length === 0) {
    forgetHeights(window.CD);
  }
}
