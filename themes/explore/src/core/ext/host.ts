// The extension host: part of core, so on every page. It knows the extensions through their
// compiled manifests (virtual:cd-extensions: the build reads every src/extensions/<id>/manifest.ts,
// tooling/plugin): when to start or prefetch each one, their commands and the keys that run them.
// Starting one fetches its code, the runtime (./runtime.ts: the API behind ext) and, on a
// non-English page, the lazy dictionary (./lazy-dict.ts), then hands the code to the runtime. An
// extension the user turned off (CD.disabledExtensions, decided by the boot script) is never loaded.
// Run-time extensions (window.CDE, runtime.ts) join through add, and start the same way.
import entries from "virtual:cd-extensions";
import type { ExtensionModule, PageApi } from "../../api/types";
import type { Route } from "../route";
import { addRoutes, startRouter } from "../router";
import type { Condition, Entry } from "./compile";
import { match } from "./conditions";
import { loadLazyDictionary } from "./lazy-dict";

type Command = (e?: Event, from?: Element | null) => void;
type Interaction = "press" | "hover" | "focus";

/** what the runtime gets from core */
export interface Host {
  CD: CDGlobal;
  route: Route;
  toast(message: string, ms?: number): void;
  /** registered commands */
  registeredCommands: Record<string, Command>;
  activate(id: string, element?: Element): Promise<boolean>;
  run(command: string, e?: Event): void;
  /** an extension's code, built-in or added at run time; undefined for one that is off or unknown */
  load(id: string): Promise<ExtensionModule> | undefined;
  /** to an address: a page of an extension opens over this one (core/router.ts), and then it says true */
  navigate(url: string): boolean;
  /** the page of an extension that is open goes */
  closePage(): void;
  /** the small one of a page in the details panel (previews.ts) */
  preview: PageApi["preview"];
  /** the code of the page that is open did not come: closes it and says so, or loads everything once more when a new
   *  version of the site is why */
  failPage(id: string): void;
  /** a run-time extension: started, prefetched and run like a built-in one from now on */
  add(id: string, entry: Entry, load: () => Promise<ExtensionModule>): void;
}

/** the host with what only this file keeps */
interface PageHost extends Host {
  /** id -> its activation, from the first fetch on (a failed one is dropped, so it can retry) */
  activations: Record<string, Promise<boolean>>;
  /** commands whose extension is on its way */
  commandsWaiting: Record<string, 1>;
  /** interaction conditions still waiting for their element */
  waiting: Trigger[];
}

/** one start or prefetch condition of an extension (hooks are the runtime's, hooks.ts) */
interface Trigger {
  id: string;
  condition: Condition;
  /** a prefetch condition: it only fetches the extension's code */
  prefetchOnly: boolean;
}

/** command -> the extension that registers it, and whether it opens a text field */
const commands: Record<string, { id: string; opensTextField: boolean }> = {};
/** key combo ("mod+k", "/") -> command, in manifest order */
const keyBindings: [combo: string, command: string][] = [];
/** the code of the run-time extensions (add) */
const addedLoaders: Record<string, () => Promise<ExtensionModule>> = {};

for (const [id, entry] of Object.entries(entries)) {
  addCommands(id, entry);
}

function addCommands(id: string, entry: Entry) {
  for (const [command, spec] of Object.entries(entry.commands || {})) {
    commands[command] = { id, opensTextField: spec.input === true };
    for (const key of spec.keys || []) {
      keyBindings.push([key.toLowerCase(), command]);
    }
  }
}

/** an extension's code, built-in or run-time */
const loaderOf = (id: string) => entries[id]?.load || addedLoaders[id];

/** sessionStorage: the command a reload was for (failToLoad), "1" for none; "2" once it ran */
const RELOADED_FOR = "cd.rl";
const RELOADED_FOR_NO_COMMAND = "1";
const RELOADED_FOR_DONE = "2";
/** how long the "could not load" toast stays */
const LOAD_FAIL_TOAST_MS = 4000;
/** where a plain key is typing, not a binding (mod+ ones always fire) */
const TYPING_OR_DIALOG = "input,textarea,select,[contenteditable],dialog,[role=dialog],#searchRoot";

/** sets up the extensions of this page */
export function start(CD: CDGlobal, route: Route, toast: Host["toast"]): void {
  const triggers = allTriggers();
  const host = createHost(CD, route, toast, triggers);
  const router = startRouter(host);
  host.navigate = router.navigate;
  host.closePage = router.close;

  activateOnPageState(host, triggers);
  loadLazyDictionary(CD);
  takeRunTimeExtensions(host);
  listenForPresses(host);
  listenForHoverAndFocus(host);
  listenForKeys(host);
  runCommandReloadedFor(host);
  // after the presses: one that runs a command or opens something is no way to a page
  router.start();
}

/** Extensions from outside the bundle (window.CDE): the runtime, a chunk of its own, is fetched
 *  for the first one, whether it was pushed before core started or later (a tag script) */
function takeRunTimeExtensions(host: Host) {
  window.CDE ||= [];
  const pending = window.CDE;
  const load = () => import("./runtime").then((runtime) => runtime.queue(host));
  if (pending.length) {
    load();
    return;
  }
  pending.push = (...items) => {
    pending.push = Array.prototype.push;
    pending.push(...items);
    load();
    return pending.length;
  };
}

/** every extension's start and prefetch conditions, in id order */
function allTriggers(): Trigger[] {
  return Object.entries(entries).flatMap(([id, entry]) => triggersOf(id, entry));
}

/** an extension's start and prefetch conditions; its hooks start it from hooks.ts */
function triggersOf(id: string, entry: Entry): Trigger[] {
  return [
    ...entry.activate.map((condition) => ({ id, condition, prefetchOnly: false })),
    ...(entry.prefetch || []).map((condition) => ({ id, condition, prefetchOnly: true })),
  ].filter((trigger) => !trigger.condition.hook);
}

/** a run-time extension joins: its commands and keys, and its conditions from now on */
function add(host: PageHost, id: string, entry: Entry, load: () => Promise<ExtensionModule>) {
  if (loaderOf(id)) {
    return;
  }
  addedLoaders[id] = load;
  addCommands(id, entry);
  addRoutes(id, entry.routes);
  const triggers = triggersOf(id, entry);
  if (!host.CD.disabledExtensions[id]) {
    host.waiting.push(...triggers.filter((trigger) => interactionOf(trigger.condition)));
  }
  activateOnPageState(host, triggers);
}

function createHost(
  CD: CDGlobal,
  route: Route,
  toast: Host["toast"],
  triggers: Trigger[],
): PageHost {
  const host: PageHost = {
    CD,
    route,
    toast,
    registeredCommands: {},
    activate: (id, element) => activate(host, id, element),
    run: (command, e) => run(host, command, e),
    load: (id) => (CD.disabledExtensions[id] ? undefined : loaderOf(id)?.()),
    // the router's (start)
    navigate: () => false,
    closePage: () => undefined,
    preview: (action, onLink) => {
      import("./previews").then(({ showPreview }) => showPreview(host, action, onLink));
    },
    failPage: async (id) => {
      if (!(await failToLoad(host, id, 0))) {
        host.closePage();
      }
    },
    add: (id, entry, load) => add(host, id, entry, load),
    activations: {},
    commandsWaiting: {},
    waiting: triggers.filter(
      (trigger) =>
        interactionOf(trigger.condition) !== undefined && !CD.disabledExtensions[trigger.id],
    ),
  };
  return host;
}

/** the conditions on the page's state (now, idle): each activates or prefetches its extension,
 *  after its delay */
function activateOnPageState(host: PageHost, triggers: Trigger[]) {
  const { CD, route } = host;
  for (const trigger of triggers) {
    const { id, condition } = trigger;
    const waitsForElement = interactionOf(condition) !== undefined;
    if (waitsForElement || CD.disabledExtensions[id] || !match(condition, CD, route)) {
      continue;
    }
    const fire = () => fireTrigger(host, trigger);
    const fireAfterDelay = () => (condition.after ? setTimeout(fire, condition.after) : fire());
    if (condition.at === "idle") {
      whenIdle(fireAfterDelay);
    } else {
      fireAfterDelay();
    }
  }
}

/** press conditions: pointerdown, Enter or Space start activating. The click is held and replayed
 *  on the element once the extension is active (or failed: then the element's native behaviour, a
 *  link or a popover, still happens). With a command every click runs it. */
function listenForPresses(host: PageHost) {
  let replaying = false; // dispatching a held click again

  document.addEventListener("pointerdown", (e) => activateOnPress(host, e), { passive: true });
  document.addEventListener("click", (e) => {
    // a click that opens a new tab or window is the browser's
    const opensElsewhere = e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey;
    if (replaying || opensElsewhere) {
      return;
    }
    for (const [trigger, element] of hitBy(host, e, "press")) {
      const { id, condition } = trigger;
      if (trigger.prefetchOnly) {
        prefetch(host, id);
      } else if (condition.run) {
        run(host, condition.run, e, element);
      } else {
        e.preventDefault();
        holdClick(id, element, e);
      }
    }
  });

  /** replays the click once the extension is active, or failed */
  function holdClick(id: string, element: Element, e: MouseEvent) {
    activate(host, id, element).then((ok) => {
      replaying = true;
      element.dispatchEvent(new MouseEvent("click", e));
      replaying = false;
      if (!ok) {
        failToLoad(host, id, 0, element);
      }
    });
  }
}

/** hover and focus conditions: the pointer over their element, or focus inside it */
function listenForHoverAndFocus(host: PageHost) {
  const interactions = [
    ["pointerover", "hover"],
    ["focusin", "focus"],
  ] as const;
  for (const [type, interaction] of interactions) {
    document.addEventListener(
      type,
      (e) => {
        for (const [trigger, element] of hitBy(host, e, interaction)) {
          fireTrigger(host, trigger, element);
        }
      },
      { passive: true },
    );
  }
}

/** Enter and Space press (listenForPresses); the key bindings run their command */
function listenForKeys(host: PageHost) {
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      activateOnPress(host, e);
    }
    // core's own keys come first (filter.ts: "/" filters a folder)
    if (e.defaultPrevented || e.altKey) {
      return;
    }
    const command = boundCommand(e);
    if (command) {
      run(host, command, e);
    }
  });
}

/** reloaded because a command's extension would not load (failToLoad): it runs now, once */
function runCommandReloadedFor(host: PageHost) {
  try {
    const command = sessionStorage[RELOADED_FOR];
    if (command && command !== RELOADED_FOR_DONE) {
      sessionStorage[RELOADED_FOR] = RELOADED_FOR_DONE;
      if (commands[command]) {
        run(host, command);
      }
    }
  } catch {}
}

/** activates extension `id` (fetching its code, the runtime and the lazy dictionary); false when it
 *  is off, unknown or failed */
function activate(host: PageHost, id: string, element?: Element): Promise<boolean> {
  const { CD, activations } = host;
  const load = loaderOf(id);
  if (CD.disabledExtensions[id] || !load) {
    return Promise.resolve(false);
  }
  activations[id] ||= Promise.all([load(), import("./runtime"), loadLazyDictionary(CD)])
    .then(([module, runtime]) => runtime.run(host, id, module, element))
    .then(
      () => {
        stopWaiting(host, id, false);
        return true;
      },
      (error) => {
        delete activations[id];
        console.error(`[cd] extension ${id}`, error);
        return false;
      },
    );
  return activations[id];
}

/** fetches the extension's code only */
function prefetch(host: PageHost, id: string) {
  stopWaiting(host, id, true);
  loaderOf(id)?.().catch(() => {});
}

/** activates the trigger's extension, or for a prefetch condition only fetches its code */
function fireTrigger(host: PageHost, trigger: Trigger, element?: Element) {
  if (trigger.prefetchOnly) {
    prefetch(host, trigger.id);
  } else {
    activate(host, trigger.id, element);
  }
}

/** a prefetched extension keeps only its activating conditions, an active one only those running
 *  a command */
function stopWaiting(host: PageHost, id: string, prefetched: boolean) {
  host.waiting = host.waiting.filter((trigger) => {
    if (trigger.id !== id) {
      return true;
    }
    return prefetched ? !trigger.prefetchOnly : trigger.condition.run !== undefined;
  });
}

/** runs a command, activating its extension first when it is not active yet */
function run(host: PageHost, command: string, e?: Event, element?: Element | null) {
  const { CD, registeredCommands, commandsWaiting } = host;
  const owner = commands[command];
  if (!owner) {
    return;
  }
  e?.preventDefault();
  const from = element || document.activeElement;
  if (registeredCommands[command]) {
    registeredCommands[command](e, from);
    return;
  }
  const { id, opensTextField } = owner;
  if (commandsWaiting[command] || CD.disabledExtensions[id]) {
    return;
  }

  commandsWaiting[command] = 1;
  const standIn = opensTextField ? focusStandIn(CD, id) : null;
  activate(host, id).then(() => {
    delete commandsWaiting[command];
    if (registeredCommands[command]) {
      registeredCommands[command](e, from);
    }
    standIn?.remove();
    if (!registeredCommands[command]) {
      failToLoad(host, id, command, from);
    }
  });
}

/** For a command that opens a text field: iOS raises the keyboard only for a focus() inside the
 *  tap itself, so a stand-in field takes it now and hands it (and anything typed) over once the
 *  extension is here (main.css makes it 16px on touch screens, so iOS does not zoom). Focused
 *  (unseen) meanwhile: named, and busy, for a screen reader. */
function focusStandIn(CD: CDGlobal, id: string): HTMLInputElement {
  const standIn = document.createElement("input");
  standIn.setAttribute("aria-label", CD.t(`${id}.label`, id));
  standIn.setAttribute("aria-busy", "true");
  standIn.style.cssText = "position:fixed;top:0;width:1px;opacity:0";
  document.body.append(standIn);
  standIn.focus({ preventScroll: true });
  return standIn;
}

/** pointerdown, Enter or Space: the press conditions whose element it is in start activating */
function activateOnPress(host: PageHost, e: Event) {
  for (const [trigger, element] of hitBy(host, e, "press")) {
    fireTrigger(host, trigger, element);
  }
}

/** the waiting conditions of one interaction whose element the event is in, with that element */
function hitBy(host: PageHost, e: Event, interaction: Interaction): [Trigger, Element][] {
  const target = e.target as Element | null;
  const hits: [Trigger, Element][] = [];
  for (const trigger of host.waiting) {
    if (interactionOf(trigger.condition) !== interaction) {
      continue;
    }
    const element = target?.closest?.(trigger.condition[interaction] as string);
    if (element && match(trigger.condition, host.CD, host.route)) {
      hits.push([trigger, element]);
    }
  }
  return hits;
}

/** the command the pressed keys are bound to, if any */
function boundCommand(e: KeyboardEvent): string | undefined {
  const hasModifier = e.ctrlKey || e.metaKey;
  if (!hasModifier && (e.target as Element).closest?.(TYPING_OR_DIALOG)) {
    return undefined;
  }
  const pressed = (hasModifier ? "mod+" : "") + e.key.toLowerCase();
  return keyBindings.find(([combo]) => combo === pressed)?.[1];
}

/** A press or command whose extension did not load, not even under a fresh URL (vite.config.ts).
 *  Server unreachable: say so (the next press tries again; the string is in the blocking
 *  dictionary, so it is there offline). Reachable: most likely a deploy replaced this build's
 *  files, so reload (once per tab), and run the command again on the fresh page. Says whether it
 *  reloads. */
async function failToLoad(
  host: PageHost,
  id: string,
  command: string | 0,
  element?: Element | null,
): Promise<boolean> {
  if ((await serverIsReachable()) && reloadOnce(command)) {
    return true;
  }
  (element as HTMLElement | null)?.focus?.();
  const english =
    entries[id]?.loadFail || "This could not load. Check your connection and try again.";
  host.toast(host.CD.t(`${id}.loadFail`, english), LOAD_FAIL_TOAST_MS);
  return false;
}

/** whether the server answers at all, with any status (a network error or offline: no) */
function serverIsReachable(): Promise<boolean> {
  return fetch(import.meta.url, { method: "HEAD", cache: "no-store" }).then(
    () => true,
    () => false,
  );
}

/** reloads the page to run `command` on it (0: none), unless this tab already reloaded for one;
 *  false when it does not reload */
function reloadOnce(command: string | 0): boolean {
  try {
    if (sessionStorage[RELOADED_FOR]) {
      return false;
    }
    sessionStorage[RELOADED_FOR] = command === 0 ? RELOADED_FOR_NO_COMMAND : command;
  } catch {
    return false; // no sessionStorage: a reload could not remember it already happened
  }
  location.reload();
  return true;
}

/** the interaction a condition waits for, if any */
function interactionOf(condition: Condition): Interaction | undefined {
  if (condition.press) {
    return "press";
  }
  if (condition.hover) {
    return "hover";
  }
  if (condition.focus) {
    return "focus";
  }
  return undefined;
}

const IDLE_TIMEOUT_MS = 3000;
/** without requestIdleCallback (Safari) */
const IDLE_FALLBACK_MS = 300;

function whenIdle(task: () => void) {
  if ("requestIdleCallback" in window) {
    requestIdleCallback(task, { timeout: IDLE_TIMEOUT_MS });
  } else {
    setTimeout(task, IDLE_FALLBACK_MS);
  }
}
