// The page in a frame on somebody else's page: ?view=model&embed=1. The boot script (src/boot/embed.ts) has emptied
// the usual page and loads this once the frame is on the screen. It is a bundle of its own (tooling/plugin/embed.ts)
// with nothing of the site's core: no search, no settings, no extensions but the view, which gives its stage.
import { signal } from "@preact/signals";
import { render } from "preact";
import { route } from "../core/route";
import { loadStrings, type Translate } from "../lib/dict";
import { embedAddress, readEmbedWords } from "../lib/embed-address";
import type { EmbedView, OpenEmbed } from "../lib/embed-view";
import { EmbedNotice } from "./components/EmbedNotice";
import { EmbedPage } from "./components/EmbedPage";
import english from "./i18n/en.json";
import { startWorkersInSandbox } from "./sandbox";
import { createKeptAddress } from "./state/address";
import { watchSight } from "./state/sight";
import "./embed.css";

interface ViewModule {
  open: OpenEmbed;
  /** its strings (tooling/plugin/strings.ts) */
  __en: Parameters<typeof loadStrings>[0];
  __strings: Parameters<typeof loadStrings>[1];
}

/** every extension that can be embedded has this file; the view is called like the extension */
const views = import.meta.glob<ViewModule>("../extensions/*/embed.tsx");
/** a short line over the stage stays for so long */
const LINE_STAYS = 2200;

const { CD } = window;
const words = readEmbedWords(new URLSearchParams(location.search));

const line = signal("");
let lineEnds = 0;

function say(text: string, stays = LINE_STAYS) {
  line.value = text;
  clearTimeout(lineEnds);
  lineEnds = window.setTimeout(() => {
    line.value = "";
  }, stays);
}

const { address, fullPage } = createKeptAddress(location);

async function openView(): Promise<EmbedView> {
  const { open, __en, __strings } = await views[`../extensions/${CD.view}/embed.tsx`]();
  return open({
    route: route(CD),
    // the view stays as long as the page
    signal: new AbortController().signal,
    t: await loadStrings(__en, __strings),
    toast: say,
    stage: { address, isClear: words.background !== "", isAlone: true },
    leaveFor: (url) => location.replace(embedAddress(new URL(url, location.href).href, words)),
  });
}

function show(t: Translate, view: EmbedView) {
  view.name.subscribe((name) => {
    document.title = name ? `${name} - CommunityDragon` : "CommunityDragon";
  });
  const isAwake = watchSight(document.documentElement);
  render(
    <EmbedPage
      t={t}
      view={view}
      words={words}
      fullPage={fullPage}
      isAwake={isAwake}
      line={line}
      say={say}
    />,
    document.body,
  );
}

async function start() {
  // the rest of the usual page, as one text (src/boot/embed.ts)
  document.querySelector("plaintext")?.remove();
  if (window.origin === "null") {
    startWorkersInSandbox();
  }
  const [t, view] = await Promise.all([
    loadStrings(
      english,
      import.meta.glob(["./i18n/*.json", "!./i18n/en.json"], { import: "default" }),
    ),
    openView().catch(console.error),
  ]);
  if (view) {
    show(t, view);
  } else {
    const status = { kind: "trouble", text: t("failed"), canRetry: true } as const;
    render(<EmbedNotice t={t} status={status} retry={() => location.reload()} />, document.body);
  }
}

// the page around the frame has picked something else: its address is the same page with another end
window.addEventListener("hashchange", () => location.reload());
start();
