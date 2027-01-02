// The extension runtime: the API behind every extension's ext (api/types.ts). A lazy chunk of its
// own, fetched with the first extension that starts, so core carries none of it. This file starts
// extensions, built-in ones (run, from host.ts) and run-time ones (queue: window.CDE), and puts
// their contributions in the page. ext itself is ext.ts; the hooks and services hooks.ts; the
// places places.ts; the on/off switches registry.ts. Every document event, hook and service is
// declared in lib/events.ts. `?ext=debug` in the URL logs starts and hooks to the console.
import entries from "virtual:cd-extensions";
import { type ComponentType, h, options, type VNode } from "preact";
import type {
  ExtensionModule,
  Manifest,
  PageExt,
  Place,
  PreviewOptions,
  PreviewSetup,
  RunTimeExtension,
  Setup,
  TriggerName,
} from "../../api/types";
import { loadStrings, type Translate } from "../../lib/dict";
import { pageUrl } from "../../lib/page-url";
import type { Route } from "../route";
import { compile } from "./compile";
import { makeExt } from "./ext";
import type { Host } from "./host";
import {
  activeExtensions,
  commandOwner,
  coreHost,
  entryOf,
  extensionRows,
  extensionsVersion,
  extraEntries,
  fail,
  log,
  openPages,
  openPreviews,
  savedSwitches,
  setHost,
} from "./registry";
import { TRIGGERS } from "./tables";

/** An extension's code: `export default defineExtension<typeof manifest>((ext) => ...)`. It only
 *  gives the setup back, typed by the manifest: ext (a PageExt for `page: true`) and the
 *  contributions it may return */
export const defineExtension = <M extends Manifest = Manifest>(setup: Setup<M>) => setup;

/** The code of its pages (contributes.routes): `export const page = definePage<typeof manifest>((ext) => ...)`. It runs
 *  each time one of them opens, with the places of the sheet they are in, and what it did is undone when that closes */
export const definePage = <M extends Manifest = Manifest>(setup: Setup<M>) => setup;

/** The code of its previews (the actions with `preview`): `export const preview = definePreview<typeof manifest>((ext,
 *  { address }) => ...)`. It runs while the details panel has one, with the preview place */
export const definePreview = <M extends Manifest = Manifest>(setup: PreviewSetup<M>) => setup;

/** what a setup returned, whatever its manifest: contribute() checks it against the manifest */
interface Returned {
  places?: Record<string, ComponentType | undefined>;
  triggers?: Record<string, ((element: Element, e: MouseEvent) => void) | undefined>;
  commands?: Record<string, ((e?: Event, from?: Element | null) => void) | undefined>;
}

// A link that an extension draws gets the address that it has in this edition, and one to a page of an extension the
// route of that.
{
  const before = options.vnode;
  options.vnode = (vnode: VNode) => {
    const props = vnode.props as { href?: unknown };
    if (vnode.type === "a" && typeof props.href === "string") {
      props.href = pageUrl(props.href);
    }
    before?.(vnode);
  };
}

/** ext.t of an extension without strings of its own: the key, placeholders filled */
const keyAsText: Translate = (key, values) => (values ? window.CD.format(key, values) : key);

/** host.ts: starts extension `id` with its loaded chunk; its setup's contributions go in the page */
export async function run(host: Host, id: string, module: ExtensionModule, element?: Element) {
  setHost(host);
  // turned off while its chunk loaded, or a hook it waits for came after that
  if (activeExtensions.has(id) || host.CD.disabledExtensions[id]) {
    return;
  }

  const abortController = new AbortController();
  log("activate", id, element || "");
  await start(activeExtensions, abortController, {
    id,
    setup: module.default,
    module,
    startedBy: { element },
  });
  extensionsVersion.value++;
}

/** core/tear.ts: one of its pages opens, until `ended` aborts */
export async function openPage(
  host: Host,
  id: string,
  module: ExtensionModule,
  route: Route,
  ended: AbortController,
) {
  setHost(host);
  log("page", id, route.view);
  await start(openPages, ended, { id, setup: module.page, module, startedBy: { page: route } });
}

/** previews.ts: one of its previews is there, until `ended` aborts. Gives back what its setup did */
export async function openPreview(
  host: Host,
  id: string,
  module: ExtensionModule,
  route: Route,
  { ended, ...options }: PreviewOptions & { ended: AbortController },
) {
  setHost(host);
  log("preview", id, route.view);
  let follow: unknown;
  const setup = async (ext: PageExt) => {
    follow = await module.preview?.(ext, options);
  };
  await start(openPreviews, ended, { id, setup, module, startedBy: { preview: route } });
  return follow as (() => void) | undefined;
}

/** what starts: the setup of an extension, of one of its pages or of a preview */
interface Starting {
  id: string;
  setup: ((ext: PageExt) => unknown) | undefined;
  module: ExtensionModule;
  startedBy: Parameters<typeof makeExt>[1];
}

/** runs a setup; `running` has it until its controller aborts, which undoes all that it did */
async function start(
  running: Map<string, AbortController>,
  abortController: AbortController,
  { id, setup, module, startedBy }: Starting,
) {
  running.set(id, abortController);
  abortController.signal.addEventListener("abort", () => {
    if (running.get(id) === abortController) {
      running.delete(id);
    }
  });
  try {
    // what it says before its first render: the view words, its own strings
    await module.__words?.();
    const t = module.__en ? await loadStrings(module.__en as never, module.__strings) : keyAsText;
    if (abortController.signal.aborted) {
      return;
    }
    const ext = makeExt(id, startedBy, abortController, t);
    const contributions = await setup?.(ext);
    if (contributions && !abortController.signal.aborted) {
      contribute(id, ext, contributions as Returned);
    }
  } catch (e) {
    abortController.abort();
    throw e;
  }
}

/** puts what the setup returned in the page: only what its manifest contributes */
function contribute(id: string, ext: PageExt, contributions: Returned) {
  const entry = entryOf(id);
  for (const kind in contributions) {
    if (kind !== "places" && kind !== "triggers" && kind !== "commands") {
      fail(id, `its setup returned ${kind}, which is not a contribution`);
    }
  }

  // a component for each place, in a box with the manifest's class, id and tag
  for (const [place, component] of Object.entries(contributions.places || {})) {
    const use = entry?.places?.[place as Place];
    if (component) {
      ext.page.render(place as Place, h(component, null), {
        class: use?.class,
        id: use?.id,
        tag: use?.tag,
      });
    }
  }

  // a handler for each trigger: every click on it from now on (the held one, replayed, too)
  for (const [name, handler] of Object.entries(contributions.triggers || {})) {
    const at = TRIGGERS[name as TriggerName]?.at;
    if (!at || !entry?.triggers?.[name as TriggerName]) {
      fail(id, `trigger ${name} is not in its manifest's contributes.triggers`);
      continue;
    }
    document.addEventListener(
      "click",
      (e) => {
        const element = (e.target as Element | null)?.closest?.(at);
        if (element) {
          handler?.(element, e);
        }
      },
      { signal: ext.signal },
    );
  }

  // each command's handler, into core's table (switchOffNow takes them out)
  for (const [command, handler] of Object.entries(contributions.commands || {})) {
    if (!handler || !entry?.commands?.[command]) {
      fail(id, `command ${command} is not in its manifest's contributes.commands`);
      continue;
    }
    commandOwner[command] = id;
    coreHost().registeredCommands[command] = handler;
  }
}

/** Extensions that arrive at run time: window.CDE lists them, pushed before or after core
 *  starts. Each is a module URL or the module itself: `id`, `manifest` (a Manifest) and its setup
 *  as `default`, like a built-in one; its manifest's places order among the built-in ones by
 *  after/before. */
export function queue(host: Host) {
  setHost(host);
  window.CDE ||= [];
  const pending = window.CDE;
  for (const item of pending.splice(0)) {
    take(item);
  }
  pending.push = (...items) => {
    for (const item of items) {
      take(item);
    }
    return 0;
  };
}

type RunTimeModule = ExtensionModule & { id?: string; manifest?: Manifest };

function take(item: string | RunTimeExtension) {
  if (typeof item !== "string") {
    addExtension(item as RunTimeModule);
    return;
  }
  import(/* @vite-ignore */ item)
    .then((loaded: RunTimeModule) => addExtension(loaded))
    .catch((e) => console.error("[cd] extension", item, e));
}

/** lists a run-time extension; core then starts it as it does a built-in one, unless it is off */
function addExtension(loaded: RunTimeModule) {
  const { id, manifest } = loaded;
  const hasCode = typeof loaded.default === "function" || typeof loaded.page === "function";
  if (!id || !manifest || !hasCode || extensionRows()[id]) {
    return;
  }
  // written for another version of the API: its ext would not be what it expects
  if (manifest.api !== undefined && manifest.api !== 1) {
    console.error(`[cd] extension ${id}: api ${manifest.api}, this page has 1`);
    return;
  }
  const entry = compile({ [id]: manifest }, { ...entries, ...extraEntries })[id];
  extraEntries[id] = entry;
  const { CD } = coreHost();
  if (isSwitchedOff(id, manifest) && !manifest.required) {
    CD.disabledExtensions[id] = 1;
  }
  coreHost().add(id, entry, () => Promise.resolve(loaded));
  extensionsVersion.value++;
}

/** off by the visitor's switch, or by the manifest's default when there is none */
function isSwitchedOff(id: string, manifest: Manifest) {
  const saved = savedSwitches()[id];
  return saved === 0 || (manifest.default === false && saved !== 1);
}
