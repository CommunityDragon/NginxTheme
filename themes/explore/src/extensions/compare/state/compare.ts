// The page's state as signals: the file, the two patches, and what is different between them.
import { computed, signal } from "@preact/signals";
import { compareUrl } from "../../../lib/compare-url";
import { pageUrl } from "../../../lib/page-url";
import { versionBefore, versionShown, versionsOf } from "../../../lib/versions";
import { showSubject } from "../../../lib/view-subject";
import type { CompareReply, CompareRequest, Comparison } from "../../../workers/compare/protocol";
import { picksInAddress } from "./address";
import { type FileHistory, GAME, historyOf } from "./history";
import { kindOf, readableOf } from "./kinds";

export type Compare = ReturnType<typeof createCompare>;
export type Status = "waiting" | "done" | "failed";

/** a file of the folder `pathname` ("/lol/16.24/game/") in `patch` ("lol/16.24") and in another patch */
export function createCompare(patch: string, pathname: string, ended: AbortSignal) {
  const [game, channel] = patch.split("/");
  const folder = pathname.slice(`/${patch}/`.length);
  const picks = signal(picksInAddress());
  const versions = signal<string[]>([]);
  const comparison = signal<Comparison | undefined>(undefined);
  const status = signal<Status>("waiting");
  const history = signal<FileHistory | undefined>(undefined);
  const filter = signal("");
  let worker: Worker | undefined;

  const after = computed(() => versionShown(versions.value, channel));
  const before = computed(() => picks.value.before || versionBefore(versions.value, after.value));
  const file = computed(() => picks.value.file);

  const folderIn = (version: string) => `/${game}/${version}/${folder}`;
  /** where a version of the file is; the newer one stays in the folder of the page */
  const urlIn = (version: string, name = file.value) =>
    folderIn(version === after.value ? channel : version) +
    name.split("/").map(encodeURIComponent).join("/");

  function load() {
    worker?.terminate();
    comparison.value = undefined;
    if (!file.value || !before.value) {
      status.value = "done";
      return;
    }

    status.value = "waiting";
    const readable = readableOf(file.value);
    worker = new Worker(new URL("../../../workers/compare/worker.ts", import.meta.url), {
      type: "module",
    });
    worker.addEventListener("message", ({ data }: MessageEvent<CompareReply>) => {
      comparison.value = "comparison" in data ? data.comparison : undefined;
      status.value = "comparison" in data ? "done" : "failed";
      worker?.terminate();
    });
    worker.addEventListener("error", () => {
      status.value = "failed";
    });

    worker.postMessage({
      before: new URL(urlIn(before.value, readable), location.href).href,
      after: new URL(urlIn(after.value, readable), location.href).href,
      kind: kindOf(readable),
    } satisfies CompareRequest);
  }

  /** compares with another patch */
  function pickBefore(version: string) {
    picks.value = { ...picks.value, before: version };
    window.history.replaceState(
      window.history.state,
      "",
      pageUrl(compareUrl(pathname, picks.value)),
    );
    load();
  }

  /** the same comparison one version of the file later or earlier: another folder, so another page */
  function pickAfter(version: string) {
    const address = compareUrl(folderIn(version), { file: file.value, before: before.value });
    location.href = pageUrl(address);
  }

  async function start() {
    status.value = "waiting";
    try {
      versions.value = await versionsOf(game, ended);
      load();
    } catch {
      status.value = ended.aborted ? status.value : "failed";
    }
  }

  async function loadHistory() {
    history.value = await historyOf(game, folder + encodeURIComponent(file.value), ended).catch(
      () => undefined,
    );
  }

  ended.addEventListener("abort", () => worker?.terminate(), { once: true });
  if (file.value) {
    showSubject({ name: file.value, params: { file: file.value } });
    loadHistory();
  }
  start();
  return {
    versions,
    before,
    after,
    file,
    comparison,
    status,
    filter,
    history,
    /** League's files have one */
    hasHistory: game === GAME && file.value !== "",
    urlIn,
    pickBefore,
    pickAfter,
    again: start,
  };
}
