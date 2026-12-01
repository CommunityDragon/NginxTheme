// The extension host: part of core, so on every page. It knows the extensions through their
// manifests (src/extensions/index.ts lists them): when to activate or prefetch each one, their
// commands and the keys that run them. Activating one fetches its code, the runtime (./runtime.ts:
// the API behind ctx) and, on a non-English page, the lazy dictionary (./lazy-dict.ts), then hands
// the code to the runtime.
//
// start() sets up, in order:
//   1. activate() and run(), and the host the runtime gets
//   2. the page-state conditions (now, idle): each activates or prefetches its extension, after its
//      delay
//   3. extensions from outside the bundle (window.CDE), when there are any
//   4. one delegated listener per interaction for the conditions still waiting for their element:
//        press  pointerdown, Enter or Space starts activating; the click is held and replayed on
//               the element once the extension is active (or failed: then the element's native
//               behaviour, a link or a popover, still happens). With a command every click runs it.
//        hover  the pointer over it;  focus  focus inside it
//   5. the key bindings
//   6. the command a reload was for (failToLoad)
// An extension the user turned off (CD.disabledExtensions, decided by the boot script) is never
// loaded.
import { extensions } from "../../extensions";
import type { Route } from "../route";
import type { Condition } from "./api";
import { match } from "./conditions";
import { loadLazyDictionary } from "./lazy-dict";

type Command = (e?: Event, from?: Element | null) => void;
type Interaction = "press" | "hover" | "focus";

/** one activate or prefetch condition of a manifest (hooks are the runtime's, hooks.ts) */
interface Trigger {
  id: string;
  condition: Condition;
  /** a prefetch condition: it only fetches the extension's code */
  prefetchOnly: boolean;
}

/** the interaction a condition waits for, if any */
const interactionOf = (condition: Condition): Interaction | undefined =>
  condition.press ? "press" : condition.hover ? "hover" : condition.focus ? "focus" : undefined;

/** every extension's activate and prefetch conditions, in id order */
function allTriggers(): Trigger[] {
  const triggers: Trigger[] = [];
  for (const [id, { manifest }] of Object.entries(extensions)) {
    for (const condition of manifest.activate)
      if (!condition.hook) triggers.push({ id, condition, prefetchOnly: false });
    for (const condition of manifest.prefetch || [])
      if (!condition.hook) triggers.push({ id, condition, prefetchOnly: true });
  }
  return triggers;
}

/** command -> the extension that registers it, and whether it opens a text field */
const commands: Record<string, { id: string; opensTextField: boolean }> = {};
/** key combo ("mod+k", "/") -> command, in manifest order */
const keyBindings: [combo: string, command: string][] = [];
for (const [id, { manifest }] of Object.entries(extensions))
  for (const command of manifest.contributes?.commands || []) {
    commands[command.id] = { id, opensTextField: !!command.input };
    for (const key of command.keys || []) keyBindings.push([key.toLowerCase(), command.id]);
  }

/** what the runtime gets from core */
export interface Host {
  CD: CDGlobal;
  route: Route;
  toast(message: string, ms?: number): void;
  /** registered commands */
  registeredCommands: Record<string, Command>;
  activate(id: string, element?: Element): Promise<boolean>;
  run(command: string, e?: Event): void;
}

const whenIdle = (task: () => void) =>
  "requestIdleCallback" in window
    ? requestIdleCallback(task, { timeout: 3000 })
    : setTimeout(task, 300);

/** sessionStorage: the command a reload was for (failToLoad), "1" for none; "2" once it ran */
const RELOADED_FOR = "cd.rl";
/** how long the "could not load" toast stays */
const LOAD_FAIL_TOAST_MS = 4000;

/** whether the server answers at all, with any status (a network error or offline: no) */
const serverIsReachable = () =>
  fetch(import.meta.url, { method: "HEAD", cache: "no-store" }).then(
    () => true,
    () => false,
  );

/** reloads the page to run `command` on it (0: none), unless this tab already reloaded for one;
 *  false when it does not reload */
function reloadOnce(command: string | 0): boolean {
  try {
    if (sessionStorage[RELOADED_FOR]) return false;
    sessionStorage[RELOADED_FOR] = command || 1;
  } catch {
    return false; // no sessionStorage: a reload could not remember it already happened
  }
  location.reload();
  return true;
}

/** sets up the extensions of this page (see the list at the top) */
export function start(CD: CDGlobal, route: Route, toast: Host["toast"]): void {
  const activations: Record<string, Promise<boolean>> = {};
  const registeredCommands: Record<string, Command> = {};
  const commandsWaiting: Record<string, 1> = {};
  const triggers = allTriggers();
  // interaction conditions still waiting for their element
  let waiting = triggers.filter(
    (trigger) => interactionOf(trigger.condition) && !CD.disabledExtensions[trigger.id],
  );
  // a prefetched extension keeps only its activating conditions, an active one only those running
  // a command
  const stopWaiting = (id: string, prefetched: boolean) => {
    waiting = waiting.filter(
      (trigger) =>
        trigger.id !== id || (prefetched ? !trigger.prefetchOnly : !!trigger.condition.run),
    );
  };
  const prefetch = (id: string) => {
    stopWaiting(id, true);
    extensions[id]?.load().catch(() => {});
  };
  const activate = (id: string, element?: Element) => {
    if (CD.disabledExtensions[id] || !extensions[id]) return Promise.resolve(false);
    activations[id] ||= Promise.all([
      extensions[id].load(),
      import("./runtime"),
      loadLazyDictionary(CD),
    ])
      .then(([module, runtime]) => runtime.run(host, id, module, element))
      .then(
        () => {
          stopWaiting(id, false);
          return true;
        },
        (error) => {
          delete activations[id];
          console.error(`[cd] extension ${id}`, error);
          return false;
        },
      );
    return activations[id];
  };
  // a press or command whose extension did not load, not even under a fresh URL (vite.config.ts).
  // Server unreachable: say so (the next press tries again; the string is in the blocking
  // dictionary, so it is there offline). Reachable: most likely a deploy replaced this build's
  // files, so reload (once per tab), and run the command again on the fresh page.
  const failToLoad = async (id: string, command: string | 0, element?: Element | null) => {
    if ((await serverIsReachable()) && reloadOnce(command)) return;
    (element as HTMLElement | null)?.focus?.();
    toast(
      CD.t(
        `${id}.loadFail`,
        extensions[id]?.manifest.loadFail ||
          "This could not load. Check your connection and try again.",
      ),
      LOAD_FAIL_TOAST_MS,
    );
  };
  const run = (command: string, e?: Event, element?: Element | null) => {
    const owner = commands[command];
    if (!owner) return;
    e?.preventDefault();
    const from = element || document.activeElement;
    if (registeredCommands[command]) return registeredCommands[command](e, from);
    const { id, opensTextField } = owner;
    if (commandsWaiting[command] || CD.disabledExtensions[id]) return;
    commandsWaiting[command] = 1;
    // a command that opens a text field: iOS raises the keyboard only for a focus() inside the tap
    // itself, so a stand-in field takes it now and hands it (and anything typed) over once the
    // extension is here (main.css makes it 16px on touch screens, so iOS does not zoom). Focused
    // (unseen) meanwhile: named, and busy, for a screen reader.
    const standIn = opensTextField ? document.createElement("input") : null;
    if (standIn) {
      standIn.setAttribute("aria-label", CD.t(`${id}.label`, id));
      standIn.setAttribute("aria-busy", "true");
      standIn.style.cssText = "position:fixed;top:0;width:1px;opacity:0";
      document.body.append(standIn);
      standIn.focus({ preventScroll: true });
    }
    activate(id).then(() => {
      delete commandsWaiting[command];
      if (registeredCommands[command]) registeredCommands[command](e, from);
      standIn?.remove();
      if (!registeredCommands[command]) failToLoad(id, command, from);
    });
  };
  const host: Host = { CD, route, toast, registeredCommands, activate, run };

  for (const { id, condition, prefetchOnly } of triggers) {
    if (interactionOf(condition) || CD.disabledExtensions[id] || !match(condition, CD, route))
      continue;
    const go = () => (prefetchOnly ? prefetch(id) : activate(id));
    const later = () => (condition.after ? setTimeout(go, condition.after) : go());
    if (condition.at === "idle") whenIdle(later);
    else later();
  }
  loadLazyDictionary(CD);

  if (window.CDE?.length) import("./runtime").then((runtime) => runtime.queue(host));

  // the waiting conditions of one interaction whose element the event is in
  const hitBy = (e: Event, interaction: Interaction) => {
    const target = e.target as Element | null;
    const hits: [Trigger, Element][] = [];
    for (const trigger of waiting)
      if (interactionOf(trigger.condition) === interaction) {
        const element = target?.closest?.(trigger.condition[interaction] as string);
        if (element && match(trigger.condition, CD, route)) hits.push([trigger, element]);
      }
    return hits;
  };
  let replaying = false; // dispatching a held click again
  const onPress = (e: Event) => {
    for (const [{ id, prefetchOnly }, element] of hitBy(e, "press"))
      prefetchOnly ? prefetch(id) : activate(id, element);
  };
  document.addEventListener("pointerdown", onPress, { passive: true });
  document.addEventListener("click", (e) => {
    // a click that opens a new tab or window is the browser's
    if (replaying || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    for (const [{ id, condition, prefetchOnly }, element] of hitBy(e, "press")) {
      if (prefetchOnly) prefetch(id);
      else if (condition.run) run(condition.run, e, element);
      else {
        e.preventDefault();
        activate(id, element).then((ok) => {
          replaying = true;
          element.dispatchEvent(new MouseEvent("click", e));
          replaying = false;
          if (!ok) failToLoad(id, 0, element);
        });
      }
    }
  });
  for (const [type, interaction] of [
    ["pointerover", "hover"],
    ["focusin", "focus"],
  ] as const)
    document.addEventListener(
      type,
      (e) => {
        for (const [{ id, prefetchOnly }, element] of hitBy(e, interaction))
          prefetchOnly ? prefetch(id) : activate(id, element);
      },
      { passive: true },
    );

  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") onPress(e);
    // core's own keys come first (filter.ts: "/" filters a folder)
    if (e.defaultPrevented || e.altKey) return;
    const hasModifier = e.ctrlKey || e.metaKey;
    // plain keys never fire while typing, in a dialog or in the search palette; mod+ ones always do
    if (
      !hasModifier &&
      (e.target as Element).closest?.(
        "input,textarea,select,[contenteditable],dialog,[role=dialog],#searchRoot",
      )
    )
      return;
    const pressed = (hasModifier ? "mod+" : "") + e.key.toLowerCase();
    for (const [combo, command] of keyBindings) if (combo === pressed) return run(command, e);
  });

  // reloaded because a command's extension would not load (failToLoad): it runs now, once
  try {
    const command = sessionStorage[RELOADED_FOR];
    if (command && command !== "2") {
      sessionStorage[RELOADED_FOR] = 2;
      if (commands[command]) run(command);
    }
  } catch {}
}
