// One added extension while it runs: what it drew, what it said, and what happens with each of its
// messages. Everything it asks for is decided here: whether its manifest has the permission, and
// for a page to open, a text to copy or a file to save, whether the visitor just clicked something
// of it.
import { type Signal, signal } from "@preact/signals";
import type { PageExt } from "../../../api";
import { type Entry, textIn } from "../state/entry";
import { ownKey, readSettings, readValues, writeSetting, writeValue } from "../state/saved-data";
import { linkAddress } from "./addresses";
import { checkTree } from "./check-kit";
import type { Received, StopReason } from "./check-message";
import { type Connection, connect } from "./connection";
import type { PageFacts } from "./page-facts";
import {
  API_VERSION,
  type CallRequest,
  DOWNLOAD_ENDINGS,
  type Handler,
  type KitNode,
  LIMITS,
  type Permission,
  type PlaceName,
  type SettingValue,
} from "./protocol";
import { fileReader } from "./read-file";

export interface LogLine {
  level: "info" | "error" | "page";
  text: string;
}

/** what the visitor did with something the extension drew */
export interface Act {
  value?: SettingValue;
  /** a file they picked */
  file?: File;
  /** the click itself: a page, a copy or a download may be the answer to it */
  click?: Event;
}

export interface Session {
  entry: Entry;
  /** a developer's own, from their computer */
  isDev: boolean;
  /** the address its frame.html is under */
  host: string;
  /** its own page is open, which it draws in the place "view" */
  isOwnPage: boolean;
  state: Signal<"starting" | "running" | "stopped">;
  /** why it was stopped */
  stopReason: Signal<StopReason | null>;
  log: Signal<LogLine[]>;
  /** what it drew in a place; undefined until it drew there */
  treeOf: (place: PlaceName) => Signal<KitNode[] | undefined>;
  /** the picture it drew for a canvas node */
  pictureOf: (name: string) => Signal<ImageBitmap | null>;
  /** its frame has loaded */
  connectFrame: (frame: HTMLIFrameElement) => void;
  act: (handler: Handler, act?: Act) => void;
  runCommand: (command: string) => void;
  stop: (reason?: StopReason, detail?: string) => void;
}

export interface SessionOptions {
  ext: PageExt;
  entry: Entry;
  isDev: boolean;
  host: string;
  isOwnPage: boolean;
  facts: PageFacts;
  /** it was stopped for breaking a rule */
  onBroken: (reason: StopReason) => void;
}

/** a page or a copied text comes right after the click; a file may take a while to make */
const CLICK_LASTS_MS = 10_000;
const CLICK_LASTS_FOR_DOWNLOAD_MS = 60_000;
const LOG_LINES = 200;
/** the places that are one row of buttons */
const ROWS: PlaceName[] = ["view.actions", "nav.actions", "footer.actions", "notice.actions"];
/** hooks an extension may listen to: another added extension's ("<id>:<name>"), and the page's own
 *  that are meant for everyone */
const HOOK_OF_EXTENSION = /^[a-z\d-]+\.[a-z\d-]+:[\w.-]+$/;
const PUBLIC_HOOKS = ["nav:open"];

export function createSession(options: SessionOptions): Session {
  const { ext, entry, isDev, host, isOwnPage, facts, onBroken } = options;
  const { id } = entry;
  const ended = new AbortController();
  const readFile = fileReader(ended.signal);
  const trees = new Map<PlaceName, Signal<KitNode[] | undefined>>();
  const pictures = new Map<string, Signal<ImageBitmap | null>>();
  const state = signal<"starting" | "running" | "stopped">("starting");
  const stopReason = signal<StopReason | null>(null);
  const log = signal<LogLine[]>([]);
  let connection: Connection | undefined;
  /** when the visitor last clicked something of it; 0 once that was answered */
  let clickedAt = 0;
  let lastToastAt = Number.NEGATIVE_INFINITY;

  const treeOf = (place: PlaceName) => signalIn(trees, place, undefined);
  const pictureOf = (name: string) => signalIn(pictures, name, null);
  const note = (level: LogLine["level"], text: string) => {
    log.value = [...log.value.slice(-LOG_LINES), { level, text }];
  };

  return {
    entry,
    isDev,
    host,
    isOwnPage,
    state,
    stopReason,
    log,
    treeOf,
    pictureOf,
    connectFrame,
    act,
    runCommand: (command) => {
      clickedAt = performance.now();
      connection?.send({ type: "command", command });
    },
    stop,
  };

  function connectFrame(frame: HTMLIFrameElement) {
    // a frame of ours loads once: a second load is another page in its place
    if (connection) {
      stop("shape", "its frame went to another page");
      return;
    }
    connection = connect(frame, { onMessage: receive, onBroken: stop });
    // it starts with the chosen file, so its first drawing is the right one
    facts.ready.then(start);
  }

  function start() {
    if (ended.signal.aborted) {
      return;
    }
    connection?.send({
      type: "start",
      api: API_VERSION,
      id,
      lang: ext.CD.lang,
      edition: ext.CD.edition,
      places: entry.places.filter((place) =>
        place === "view" ? isOwnPage : facts.places.includes(place),
      ),
      route: { ...facts.route, isOwnView: isOwnPage },
      selection: facts.selection.peek(),
      settings: { ...defaultsOf(entry), ...readSettings(id) },
      storage: readValues(id),
    });

    // subscribe() calls at once with the file that was just sent
    let known = facts.selection.peek();
    const stopFollowing = facts.selection.subscribe((file) => {
      if (file !== known) {
        known = file;
        connection?.send({ type: "selection", file });
      }
    });
    ended.signal.addEventListener("abort", stopFollowing);
    addEventListener("storage", followStorage, { signal: ended.signal });
  }

  /** another tab changed what it keeps */
  function followStorage({ key, newValue }: StorageEvent) {
    const its = ownKey(id, key);
    if (its !== undefined) {
      connection?.send({ type: "store", key: its, value: newValue });
    }
  }

  /** ends it: the frame goes with the session (Frames.tsx), and with it the worker */
  function stop(reason?: StopReason, detail = "") {
    if (state.peek() === "stopped") {
      return;
    }
    connection?.close();
    ended.abort();
    state.value = "stopped";
    for (const picture of pictures.values()) {
      picture.peek()?.close();
      picture.value = null;
    }
    if (reason) {
      stopReason.value = reason;
      note("page", `stopped: ${detail || reason}`);
      onBroken(reason);
    }
  }

  function act(handler: Handler, { value, file, click }: Act = {}) {
    if (click?.isTrusted) {
      clickedAt = performance.now();
    }
    if (!file) {
      connection?.send({ type: "event", handler, value });
      return;
    }
    if (file.size > LIMITS.fileBytes) {
      note("page", "the file is too large");
      return;
    }
    file.arrayBuffer().then((bytes) => {
      connection?.send({ type: "event", handler, file: { name: file.name } }, bytes);
    });
  }

  function receive({ message, attachment }: Received) {
    switch (message.type) {
      case "ready":
        state.value = "running";
        break;
      case "failed":
        note("error", message.text);
        stop("failed", message.text.split("\n")[0]);
        break;
      case "listing":
        facts.rows().then((rows) => connection?.send({ type: "listing", rows }));
        break;
      case "render":
        draw(message.place, message.tree);
        break;
      case "draw":
        takePicture(message.name, attachment);
        break;
      case "toast":
        say(message.text);
        break;
      case "setting":
        changeSetting(message.key, message.value);
        break;
      case "store":
        if (!writeValue(id, message.key, message.value)) {
          note("page", "it may not store more than 256 KB");
        }
        break;
      case "emit":
        emit(message.hook, message.detail);
        break;
      case "listen":
        listen(message.hook);
        break;
      case "log":
        note(message.level, message.text);
        break;
      case "call":
        answer(message, attachment);
        break;
    }
  }

  function draw(place: PlaceName, tree: unknown) {
    if (!entry.places.includes(place)) {
      note("page", `${place} is not in its manifest's places`);
      return;
    }
    const checked = checkTree(tree, location.href, ROWS.includes(place));
    for (const problem of checked.problems.slice(0, 5)) {
      note("page", `${place}: ${problem}`);
    }
    treeOf(place).value = checked.tree;
  }

  function takePicture(name: string, bitmap: unknown) {
    const isPicture =
      bitmap instanceof ImageBitmap && bitmap.width * bitmap.height <= LIMITS.canvasPixels;
    if (!isPicture) {
      note("page", "draw: not a picture, or a too large one");
      return;
    }
    pictureOf(name).peek()?.close();
    pictureOf(name).value = bitmap;
  }

  /** its name goes first, so its words are never taken for the site's; one a second */
  function say(text: string) {
    const now = performance.now();
    if (now - lastToastAt > 1000) {
      lastToastAt = now;
      ext.toast(`${textIn(entry.name)}: ${text}`, 2600);
    }
  }

  function changeSetting(key: string, value: SettingValue) {
    const setting = Object.hasOwn(entry.settings, key) ? entry.settings[key] : undefined;
    if (setting && typeof setting.default === typeof value) {
      writeSetting(id, key, value);
    } else {
      note("page", `setting ${key} is not in its manifest, or of another type`);
    }
  }

  function emit(hook: string, detail: unknown) {
    const isIts = hook.startsWith(`${id}:`) && HOOK_OF_EXTENSION.test(hook);
    const isSmall = (JSON.stringify(detail) ?? "").length <= LIMITS.hookDetail;
    if (isIts && isSmall) {
      ext.emit(hook, detail);
    } else {
      note("page", `hook ${hook}: its name must start with ${id}: and its detail be small`);
    }
  }

  function listen(hook: string) {
    if (!HOOK_OF_EXTENSION.test(hook) && !PUBLIC_HOOKS.includes(hook)) {
      note("page", `no hook ${hook}`);
      return;
    }
    const unsubscribe = ext.on(hook, (detail) => connection?.send({ type: "hook", hook, detail }));
    ended.signal.addEventListener("abort", unsubscribe);
  }

  /** does what it asked for, or says why not */
  async function answer(request: { call: number } & CallRequest, attachment: unknown) {
    const { call } = request;
    try {
      const file = await fulfil(request, attachment);
      connection?.send({ type: "answer", call, contentType: file?.type }, file?.bytes);
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      note("page", `${request.what}: ${text}`);
      connection?.send({ type: "answer", call, error: text });
    }
  }

  async function fulfil(request: CallRequest, attachment: unknown) {
    switch (request.what) {
      case "readFile":
        needs("files");
        return readFile(request.url);
      case "copy":
        needs("clipboard");
        useClick(CLICK_LASTS_MS);
        await navigator.clipboard.writeText(request.text);
        break;
      case "download":
        needs("download");
        useClick(CLICK_LASTS_FOR_DOWNLOAD_MS);
        saveFile(request.name, attachment);
        break;
      case "navigate": {
        const address = linkAddress(request.url, location.href);
        if (address === null) {
          throw new Error("only addresses of CommunityDragon");
        }
        useClick(CLICK_LASTS_MS);
        ext.navigate(address);
        break;
      }
    }
    return undefined;
  }

  function needs(permission: Permission) {
    if (!entry.permissions.includes(permission)) {
      throw new Error(`its manifest does not ask for ${permission}`);
    }
  }

  /** one answer to one click */
  function useClick(lasts: number) {
    const isAnswer = clickedAt > 0 && performance.now() - clickedAt < lasts;
    if (!isAnswer) {
      throw new Error("only as the answer to a click");
    }
    clickedAt = 0;
  }
}

/** gives the visitor a file the extension made; only kinds that cannot run */
function saveFile(name: string, content: unknown) {
  const ending = /\.([a-z\d]+)$/i.exec(name)?.[1]?.toLowerCase() ?? "";
  if (!(DOWNLOAD_ENDINGS as readonly string[]).includes(ending)) {
    throw new Error(`no .${ending} files, only ${DOWNLOAD_ENDINGS.join(", ")}`);
  }
  if (!(content instanceof ArrayBuffer) || content.byteLength > LIMITS.downloadBytes) {
    throw new Error("the file is missing or too large");
  }
  const url = URL.createObjectURL(new Blob([content]));
  const link = document.createElement("a");
  link.href = url;
  link.download = name.replace(/[\\/:*?"<>|\p{Cc}]/gu, "_");
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function defaultsOf(entry: Entry): Record<string, SettingValue> {
  return Object.fromEntries(
    Object.entries(entry.settings).map(([key, setting]) => [key, setting.default]),
  );
}

/** the signal of that name, made on first use */
function signalIn<Key, Value>(all: Map<Key, Signal<Value>>, key: Key, first: Value) {
  let found = all.get(key);
  if (!found) {
    found = signal(first);
    all.set(key, found);
  }
  return found;
}
