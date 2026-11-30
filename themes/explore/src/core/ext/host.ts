// The extension host: part of core, so on every page, and kept small. It knows the extensions only
// through the tables the build compiled from their manifests (tooling/extensions/manifests.ts,
// virtual:cd-ext): when to activate or prefetch each one (triggers), their commands, the keys that
// run them (keyBindings), their load-failure messages and their chunks. Activating one fetches its
// chunk, the runtime (./runtime.ts: the API behind ctx) and, on a non-English page, the lazy
// dictionary (./lazy-dict.ts), then hands the chunk to the runtime.
//
// start() sets up, in order:
//   1. activate() and run(), and the host the runtime gets
//   2. the page-state rows (now, idle): each activates or prefetches its extension, after its delay
//   3. extensions from outside the bundle (window.CDE), when there are any
//   4. one delegated listener per interaction for the rows still waiting for their element:
//        press  pointerdown, Enter or Space starts activating; the click is held and replayed on
//               the element once the extension is active (or failed: then the element's native
//               behaviour, a link or a popover, still happens). With a command every click runs it.
//        hover  the pointer over it;  focus  focus inside it
//   5. the key bindings
//   6. the command a reload was for (failToLoad)
// An extension the user turned off (CD.disabledExtensions, decided by the boot script) is never
// loaded.
import { chunks, commands, keyBindings, loadFailMessages, triggers } from "virtual:cd-ext";
import type { Route } from "../route";
import { loadLazyDictionary } from "./lazy-dict";
import { isInteraction, PREFETCH_ONLY, TriggerKind, triggerOf } from "./trigger-kind";

type Command = (e?: Event, from?: Element | null) => void;
type Trigger = (typeof triggers)[number];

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

/** sets up the extensions of this page (see the list at the top) */
export function start(CD: CDGlobal, route: Route, toast: Host["toast"]): void {
  const activations: Record<string, Promise<boolean>> = {};
  const registeredCommands: Record<string, Command> = {};
  const commandsWaiting: Record<string, 1> = {};
  // interaction rows still waiting for their element
  let waitingRows = triggers.filter(
    ([id, kind]) => isInteraction(kind) && !CD.disabledExtensions[id],
  );
  // a prefetched extension keeps only its activating rows, an active one only those running a
  // command
  const dropRows = (id: string, prefetched: boolean) => {
    waitingRows = waitingRows.filter(
      ([rowId, kind, , , command]) =>
        rowId !== id || (prefetched ? !(kind & PREFETCH_ONLY) : !!command),
    );
  };
  const prefetch = (id: string) => {
    dropRows(id, true);
    chunks[id]?.().catch(() => {});
  };
  const activate = (id: string, element?: Element) => {
    if (CD.disabledExtensions[id] || !chunks[id]) return Promise.resolve(false);
    activations[id] ||= Promise.all([chunks[id](), import("./runtime"), loadLazyDictionary(CD)])
      .then(([module, runtime]) => runtime.run(host, id, module, element))
      .then(
        () => {
          dropRows(id, false);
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
  const failToLoad = (id: string, command: string | 0, element?: Element | null) =>
    fetch(import.meta.url, { method: "HEAD", cache: "no-store" })
      .then(() => {
        if (sessionStorage[RELOADED_FOR]) throw 0;
        sessionStorage[RELOADED_FOR] = command || 1;
        location.reload();
      })
      .catch(() => {
        (element as HTMLElement | null)?.focus?.();
        toast(
          CD.t(
            `${id}.loadFail`,
            loadFailMessages[id] || "This could not load. Check your connection and try again.",
          ),
          4e3,
        );
      });
  const run = (command: string, e?: Event, element?: Element | null) => {
    const owner = commands[command];
    if (!owner) return;
    e?.preventDefault();
    const from = element || document.activeElement;
    if (registeredCommands[command]) return registeredCommands[command](e, from);
    const [id, opensTextField] = owner;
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

  for (const [id, kind, test, delay] of triggers) {
    if (isInteraction(kind) || CD.disabledExtensions[id] || (test && !test(CD, route))) continue;
    const go = () => (kind & PREFETCH_ONLY ? prefetch(id) : activate(id));
    const later = () => (delay ? setTimeout(go, delay as number) : go());
    if (triggerOf(kind) === TriggerKind.idle) whenIdle(later);
    else later();
  }
  loadLazyDictionary(CD);

  if (window.CDE?.length) import("./runtime").then((runtime) => runtime.queue(host));

  // the waiting rows of one trigger (press, hover, focus) whose element the event is in
  const rowsHit = (e: Event, trigger: number) => {
    const target = e.target as Element | null;
    const hits: [Trigger, Element][] = [];
    for (const row of waitingRows)
      if (triggerOf(row[1]) === trigger) {
        const element = target?.closest?.(row[3] as string);
        if (element && (!row[2] || row[2](CD, route))) hits.push([row, element]);
      }
    return hits;
  };
  let replaying = false; // dispatching a held click again
  const onPress = (e: Event) => {
    for (const [[id, kind], element] of rowsHit(e, TriggerKind.press))
      kind & PREFETCH_ONLY ? prefetch(id) : activate(id, element);
  };
  document.addEventListener("pointerdown", onPress, { passive: true });
  document.addEventListener("click", (e) => {
    // a click that opens a new tab or window is the browser's
    if (replaying || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    for (const [[id, kind, , , command], element] of rowsHit(e, TriggerKind.press)) {
      if (kind & PREFETCH_ONLY) prefetch(id);
      else if (command) run(command, e, element);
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
  for (const [type, trigger] of [
    ["pointerover", TriggerKind.hover],
    ["focusin", TriggerKind.focus],
  ] as const)
    document.addEventListener(
      type,
      (e) => {
        for (const [[id, kind], element] of rowsHit(e, trigger))
          kind & PREFETCH_ONLY ? prefetch(id) : activate(id, element);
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
