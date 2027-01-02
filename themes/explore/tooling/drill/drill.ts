// The fire drill: what the site makes of a patch that nobody here knows. It puts a server in front of the site that
// adds a new patch to each game, with a champion, a rarity, a kind of round and more that no file of this repo has
// ever heard of, opens every page about them in Chrome, 1280 and 390 wide, and says whether they are there with a name
// and a picture, whether a raw key or an error is, and whether something is wider than the page, on a tablet (768) too.
// A wide page is opened by the address of its view ("?view=numbers&champion=ahri"), as old links have it, and the
// phone's by its route ("#/champions/ahri"): both have to lead to the same page.
//
//   npm run drill                                      the site of a dev server on PORT (or 5173)
//   npm run drill -- https://explore.communitydragon.org
//   npm run drill -- --game=val                        one game: lol, tft, val, 2xko or lor
//   npm run drill -- --page=show=passes                only pages with this in their address
//   npm run drill -- --lang=de                         in another language
//   npm run drill -- --shots=<folder>                  a picture of each page that fails
//   npm run drill -- --keep                            and the server stays, to look at the pages by hand
//
// Needs Linux and Chrome (CHROME=/path/to/chrome), and takes two to three minutes. What is new is in games/, one file
// for each game. A page that fails here will fail on the day a game gets such a thing: give it a rule, not a name.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { toRoute } from "../../src/lib/route-address.ts";
import { readManifests } from "../extensions/manifests.ts";
import { routeTable } from "../extensions/routes.ts";
import { type Chrome, startChrome } from "../toaster/chrome.ts";
import { findPages, isMeantToFail } from "./find.ts";
import type { DrillPage, Game } from "./game.ts";
import { LEAGUE } from "./games/league.ts";
import { RUNETERRA } from "./games/runeterra.ts";
import { TEAMFIGHT_TACTICS } from "./games/tft.ts";
import { TWO_XKO } from "./games/two-xko.ts";
import { VALORANT } from "./games/valorant.ts";
import { type Look, lookAtPage, type Wanted } from "./look.ts";
import { startServer } from "./server.ts";

const args = process.argv.slice(2);
const flag = (name: string) =>
  args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const SITE =
  args.find((arg) => !arg.startsWith("--")) ?? `http://localhost:${process.env.PORT || 5173}`;
const GAMES = [LEAGUE, TEAMFIGHT_TACTICS, VALORANT, TWO_XKO, RUNETERRA].filter(
  ({ id }) => id === (flag("game") ?? id),
);
const PART = flag("page") ?? "";
const LANGUAGE = flag("lang") ?? "en";
const SHOTS = flag("shots");
const CHROME = process.env.CHROME ?? "/usr/bin/google-chrome";
/** pages side by side, and the processors they share */
const AT_ONCE = Number(flag("at-once") ?? 3);
const CORES = flag("cores") ?? "0-5";
const ROUTES = routeTable(
  await readManifests(fileURLToPath(new URL("../../src", import.meta.url))),
);

const SCREENS = [
  { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false },
  { width: 390, height: 844, deviceScaleFactor: 1, mobile: true },
];
type Screen = (typeof SCREENS)[number];

/** the wide page is made this narrow at the end, to see whether everything still has its room */
const TABLET = { width: 768, height: 1024, deviceScaleFactor: 1, mobile: false };

interface Visit {
  game: Game;
  page: DrillPage;
  screen: Screen;
}

/** they know nothing of an invented patch: the pages have to do without their answers */
const SHORT_LINKS = "https://cdn.communitydragon.org/";

/** most things never changed, and the page of one asks for its history all the same */
const HISTORY = /\/changes\/\w+\/history\//;

/** the errors that a page and its workers write to the console, those of the visits side by side each on their own */
function listenForErrors(chrome: Chrome) {
  const errors = new Map<string, string[]>();
  /** a worker's errors are those of its page */
  const owners = new Map<string, string>();

  chrome.listen(({ method, params = {}, sessionId = "" }) => {
    if (method === "Target.attachedToTarget" && sessionId) {
      const worker = String(params.sessionId);
      owners.set(worker, sessionId);
      Promise.all([
        chrome.ask("Runtime.enable", {}, worker),
        chrome.ask("Runtime.runIfWaitingForDebugger", {}, worker),
      ]).catch(() => undefined);
      return;
    }
    const text = errorIn(method, params);
    if (text) {
      errors.get(owners.get(sessionId) ?? sessionId)?.push(text);
    }
  });
  return {
    start: (page: string) => errors.set(page, []),
    of: (page: string) => [...new Set(errors.get(page))],
  };
}

function errorIn(method = "", params: Record<string, unknown>) {
  if (method === "Runtime.exceptionThrown") {
    const { text, exception } = params.exceptionDetails as {
      text: string;
      exception?: { description?: string };
    };
    return exception?.description?.split("\n").slice(0, 3).join(" ") ?? text;
  }
  if (method === "Runtime.consoleAPICalled" && params.type === "error") {
    const parts = params.args as { value?: unknown; description?: string }[];
    return parts.map(({ value, description }) => String(value ?? description)).join(" ");
  }
  if (method === "Log.entryAdded") {
    const { level, text, url = "" } = params.entry as Record<string, string | undefined>;
    const isExpected = url.startsWith(SHORT_LINKS) || HISTORY.test(url) || isMeantToFail(url);
    return level === "error" && !isExpected ? `${text} ${url}` : undefined;
  }
  return undefined;
}

type Errors = ReturnType<typeof listenForErrors>;

/** "?view=numbers", and "search: vexora" for what is typed on a page */
const nameOf = ({ path, search, isGiven }: DrillPage) =>
  `${path}${search ? ` search: ${search}` : ""}${isGiven ? " with a picture" : ""}`;

/** the address to open, and whether what it shows comes up in the sheet */
function addressOf(site: string, { game, page: { path }, screen }: Visit) {
  const address = new URL(path, `${site}/${game.id}/${game.version}/`);
  const route = toRoute(ROUTES, address);
  const isByRoute = screen.mobile && route !== undefined;
  return {
    url: isByRoute ? address.origin + address.pathname + route : address.href,
    hasRoute: route !== undefined,
  };
}

/** opens one page in a tab of its own, and looks at it */
async function visit(chrome: Chrome, errors: Errors, address: string, one: Visit) {
  const { targetId } = await chrome.ask("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await chrome.ask("Target.attachToTarget", { targetId, flatten: true });
  const tab = String(sessionId);
  const ask = (method: string, params = {}) => chrome.ask(method, params, tab);
  errors.start(tab);
  await Promise.all([
    ask("Page.enable"),
    ask("Runtime.enable"),
    ask("Log.enable"),
    ask("Target.setAutoAttach", { autoAttach: true, waitForDebuggerOnStart: true, flatten: true }),
    ask("Emulation.setDeviceMetricsOverride", one.screen),
    ask("Emulation.setTouchEmulationEnabled", { enabled: one.screen.mobile }),
    // tabs that lie behind another one draw nothing and load no pictures
    ask("Emulation.setFocusEmulationEnabled", { enabled: true }),
    ask("Page.addScriptToEvaluateOnNewDocument", {
      source: `localStorage.setItem("cd.lang", ${JSON.stringify(LANGUAGE)})`,
    }),
  ]);
  const { pictures = [], words = [], choices = [], search = "", isGiven = false } = one.page;
  const { url, hasRoute } = addressOf(address, one);
  const wanted: Wanted = {
    ...{ pictures, words, choices, search, isGiven },
    raw: one.game.raw,
    // a picture that somebody gives the search opens the page for it
    isInSheet: hasRoute || isGiven,
  };
  await ask("Page.navigate", { url });
  await loaded(ask);
  const problems = problemsIn(await lookIn(ask, wanted), errors.of(tab));
  if (!one.screen.mobile) {
    await ask("Emulation.setDeviceMetricsOverride", TABLET);
    const { wide, squeezed } = await lookIn(ask, { ...NOTHING, raw: [] });
    problems.push(
      ...problemsIn({ ...FINE, wide, squeezed }, []).map((one) => `as a tablet, ${one}`),
    );
  }
  if (SHOTS && problems.length > 0) {
    const { data } = await ask("Page.captureScreenshot", { format: "png" });
    mkdirSync(SHOTS, { recursive: true });
    const name = `${one.game.id}-${one.screen.width}-${nameOf(one.page)}`.replaceAll(
      /[^\w-]+/g,
      "_",
    );
    writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(String(data), "base64"));
  }
  await chrome.ask("Target.closeTarget", { targetId });
  return problems;
}

type Ask = (method: string, params?: object) => Promise<Record<string, unknown>>;

/** to look only at what is there */
const NOTHING = {
  pictures: [],
  words: [],
  choices: [],
  search: "",
  isGiven: false,
  isInSheet: false,
};
const FINE: Look = {
  missing: [],
  withoutPicture: [],
  raw: [],
  broken: [],
  wide: [],
  squeezed: [],
  unfinished: [],
};

async function lookIn(ask: Ask, wanted: Wanted) {
  const { result, exceptionDetails } = await ask("Runtime.evaluate", {
    expression: `(${lookAtPage})(${JSON.stringify(wanted)})`,
    returnByValue: true,
    awaitPromise: true,
  });
  if (exceptionDetails) {
    throw new Error(JSON.stringify(exceptionDetails).slice(0, 600));
  }
  return (result as { value: Look }).value;
}

async function loaded(ask: Ask) {
  await ask("Runtime.evaluate", {
    expression: `new Promise((resolve) => {
      const look = () => location.href !== "about:blank" && document.readyState === "complete"
        ? resolve() : setTimeout(look, 30);
      look();
    })`,
    awaitPromise: true,
  }).catch(() => loaded(ask));
}

const problemsIn = (
  { missing, withoutPicture, raw, broken, wide, squeezed, unfinished }: Look,
  console: string[],
) =>
  Object.entries({
    "not there": missing,
    "without a picture": withoutPicture,
    "raw on the page": raw,
    "broken pictures": broken,
    "wider than the page": wide,
    "names without room": squeezed,
    "never says that it has loaded": unfinished,
    "errors in the console": console,
  }).flatMap(([what, all]) => (all.length > 0 ? [`${what}: ${all.join(" | ")}`] : []));

/** false while nobody has started the site, and while a dev server builds it */
const isUp = await fetch(`${SITE}/lol/`).then(
  ({ ok }) => ok,
  () => false,
);
if (!isUp) {
  console.error(`${SITE} does not answer: npm run dev`);
  process.exit(1);
}

const begun = performance.now();
const server = await startServer(SITE, GAMES, Number(flag("port") ?? 0));
const chrome = await startChrome({ chrome: CHROME, cores: CORES, isSoftware: false });
const errors = listenForErrors(chrome);
const visits: Visit[] = SCREENS.flatMap((screen) =>
  GAMES.flatMap((game) =>
    [...game.pages, ...findPages(game)]
      .filter((page) => nameOf(page).includes(PART))
      .map((page) => ({ game, page, screen })),
  ),
);
const waiting = [...visits];
let failed = 0;

/** one visit after the other, until none is left */
async function work() {
  for (let one = waiting.shift(); one; one = waiting.shift()) {
    const started = performance.now();
    const problems = await visit(chrome, errors, server.address, one).catch((error: Error) => [
      error.message,
    ]);
    const took = `${((performance.now() - started) / 1000).toFixed(1)} s`;
    const name = `${one.game.id} ${one.screen.width} ${nameOf(one.page)}`;
    console.log(problems.length > 0 ? `FAIL ${name}  ${took}` : `ok   ${name}  ${took}`);
    for (const problem of problems) {
      console.log(`     ${problem}`);
    }
    failed += problems.length > 0 ? 1 : 0;
  }
}

await Promise.all(Array.from({ length: AT_ONCE }, work));
await chrome.stop();
const seconds = Math.round((performance.now() - begun) / 1000);
console.log(
  failed === 0
    ? `ALL OK: ${visits.length} pages in ${seconds} s`
    : `${failed} of ${visits.length} pages failed, ${seconds} s`,
);
process.exitCode = failed === 0 ? 0 : 1;

if (args.includes("--keep")) {
  for (const { id, version } of GAMES) {
    console.log(`${server.address}/${id}/${version}/`);
  }
} else {
  server.stop();
}
