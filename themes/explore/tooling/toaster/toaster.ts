// The toaster test: how a map runs on the weakest machine there is. A phone's screen of 390 x 844, no graphics card,
// two processors: it opens a map, circles over it, walks at some of its places and leaves again, and says how much
// had to arrive until the map stood, how many pictures a second there were, the longest task, and the memory.
//
//   npm run toaster                                    the map of a dev server on PORT (or 5173)
//   npm run toaster -- https://explore.communitydragon.org
//   npm run toaster -- http://localhost:5173 --page='/2xko/latest/?view=map&map=tav_tavern'
//   npm run toaster -- --page='/lol/latest/game/data/maps/mapgeometry/map11/?view=map#map=map11/base_srx'
//     --cores=0,1  the processors   --card  with the graphics card   --shots=<folder>  a picture at each place
//     --density=1  pixels of the screen for a CSS pixel   --places=6  so many places to walk at
//
// Needs Linux and Chrome (CHROME=/path/to/chrome). It takes about a minute. What else runs on those processors
// slows it down, so it also says how much of a processor's time a picture took.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Chrome, type Memory, startChrome, type Work } from "./chrome.ts";
import { type Notes, watchPage } from "./probe.ts";

const args = process.argv.slice(2);
const flag = (name: string) =>
  args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const SITE =
  args.find((arg) => !arg.startsWith("--")) ?? `http://localhost:${process.env.PORT || 5173}`;
const PAGE = flag("page") ?? "/val/latest/?view=map&map=ascent";
/** the same page with a map that is not there: one of League says which folder it is in as well */
const NO_MAP = PAGE.replace(/map=(\w+\/)?[\w-]+$/, "map=$1none");
const SHOTS = flag("shots");
const CORES = flag("cores") ?? "0,1";
const SCREEN = {
  width: 390,
  height: 844,
  deviceScaleFactor: Number(flag("density") ?? 1),
  mobile: true,
};
const PLACES = Number(flag("places") ?? 6);
/** ms of circling, of walking at each place, and of standing still after that */
const FLY = 5000;
const WALK = 3000;
const REST = 2200;
/** ms that the camera takes to a place */
const GLIDE = 1300;
/** ms in which two fingers go apart on a map without a list of places, and how often they do that */
const PINCH = 400;
const PINCHES = 4;
/** ms between two movements of a finger */
const TOUCH = 16;

/** else Chrome keeps all that was fetched for its tools, in the memory of the page */
const KEEP_NOTHING = { maxTotalBufferSize: 0, maxResourceBufferSize: 0 };

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface Finger {
  id: number;
  x: number;
  y: number;
}

/** the page of the map in Chrome */
async function openPage(chrome: Chrome) {
  const { targetInfos } = await chrome.ask("Target.getTargets");
  const [{ targetId }] = (targetInfos as { type: string; targetId: string }[]).filter(
    ({ type }) => type === "page",
  );
  const { sessionId } = await chrome.ask("Target.attachToTarget", { targetId, flatten: true });
  const page = String(sessionId);
  const ask = (method: string, params = {}) => chrome.ask(method, params, page);
  const bytes = countBytes(chrome);
  // the worker fetches the map: it is asked to wait until somebody listens
  const auto = { autoAttach: true, waitForDebuggerOnStart: true, flatten: true };
  await Promise.all([
    ask("Network.enable", KEEP_NOTHING),
    ask("Page.enable"),
    ask("Target.setAutoAttach", auto),
    ask("Emulation.setDeviceMetricsOverride", SCREEN),
    ask("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 }),
    ask("Page.addScriptToEvaluateOnNewDocument", { source: `(${watchPage})()` }),
  ]);

  async function run<Result>(expression: string) {
    const { result, exceptionDetails } = await ask("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (exceptionDetails) {
      throw new Error(`${expression}: ${JSON.stringify(exceptionDetails)}`);
    }
    return (result as { value: Result }).value;
  }

  const touch = (type: string, fingers: Finger[]) =>
    ask("Input.dispatchTouchEvent", { type, touchPoints: fingers });

  return {
    bytes,
    run,
    notes: () => run<Notes>("toasterNotes()"),
    async go(url: string) {
      // an address that differs only in what comes after its # would not open anew
      await ask("Page.navigate", { url: "about:blank" });
      await ask("Page.navigate", { url });
    },
    /** puts fingers down, moves them for a while and lifts them; `at` says where they are after so many ms */
    async drag(ms: number, at: (passed: number) => Finger[]) {
      const begun = performance.now();
      await touch("touchStart", at(0));
      for (let passed = 0; passed < ms; passed = performance.now() - begun) {
        await Promise.all([touch("touchMove", at(passed)), wait(TOUCH)]);
      }
      await touch("touchEnd", []);
    },
    async shot(name: string) {
      if (SHOTS) {
        const { data } = await ask("Page.captureScreenshot", { format: "png" });
        mkdirSync(SHOTS, { recursive: true });
        writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(String(data), "base64"));
      }
    },
  };
}

/** the bytes of the map's own files that have arrived */
function countBytes(chrome: Chrome) {
  const maps = new Set<string>();
  const arrived = { map: 0 };
  chrome.listen(({ method, params = {}, sessionId }) => {
    const id = `${sessionId} ${params.requestId}`;
    if (method === "Target.attachedToTarget") {
      const worker = String(params.sessionId);
      chrome
        .ask("Network.enable", KEEP_NOTHING, worker)
        .then(() => chrome.ask("Runtime.runIfWaitingForDebugger", {}, worker))
        .catch(() => undefined);
    } else if (method === "Network.requestWillBeSent") {
      const { url } = params.request as { url: string };
      if (/\/cdragon\/(tiles\/|models\/.*\.glb)/.test(url)) {
        maps.add(id);
      }
    } else if (method === "Network.responseReceived" && maps.has(id)) {
      // told at once, while a busy computer says only later how much has arrived
      const { headers } = params.response as { headers: Record<string, string> };
      arrived.map += Number(headers["content-length"] ?? headers["Content-Length"] ?? 0);
    }
  });
  return arrived;
}

type Page = Awaited<ReturnType<typeof openPage>>;

/** how a while went, in which something moved */
function describe({ pictures, calls, triangles, tasks }: Notes, work: Work, ms: number) {
  const gaps = pictures.slice(1).map((at, i) => at - pictures[i]);
  const whole = gaps.reduce((sum, gap) => sum + gap, 0);
  const sorted = gaps.toSorted((one, other) => one - other);
  const each = (used: number) => Math.round(used / Math.max(1, pictures.length));
  const others = (work.everything - work.page - work.drawing) / (ms * CORES.split(",").length);
  const mean = (numbers: number[]) =>
    Math.round(numbers.reduce((sum, value) => sum + value, 0) / Math.max(1, numbers.length));
  return {
    "pictures/s": whole > 0 ? Number(((gaps.length * 1000) / whole).toFixed(1)) : 0,
    "slowest 5%, ms": Math.round(sorted[Math.floor(sorted.length * 0.95)] ?? 0),
    "longest task, ms": Math.round(Math.max(0, ...tasks.map(({ ms }) => ms))),
    "processor ms/picture: page": each(work.page),
    "and drawing": each(work.drawing),
    "others on them, %": Math.round(others * 100),
    triangles: mean(triangles),
    calls: mean(calls),
  };
}

/** does something, and says how that went */
async function measure(chrome: Chrome, page: Page, what: () => Promise<void>) {
  await page.notes();
  const begun = performance.now();
  const before = await chrome.work();
  await what();
  const after = await chrome.work();
  const work = {
    page: after.page - before.page,
    drawing: after.drawing - before.drawing,
    everything: after.everything - before.everything,
  };
  return describe(await page.notes(), work, performance.now() - begun);
}

const STANDS = `new Promise((resolve) => {
  const look = () => {
    const stage = document.querySelector(".map-stage");
    const isThere = stage?.getAttribute("aria-busy") === "false";
    return isThere ? resolve(performance.now()) : setTimeout(look, 20);
  };
  look();
})`;

const BOX = `(() => {
  const view = document.querySelector(".map-stage__view") ?? document.querySelector(".map-stage");
  view.scrollIntoView({ block: "center" });
  const { left, top, width, height } = view.getBoundingClientRect();
  return { left, top, width, height };
})()`;

/** the names of some places all over the list; none on a map without them */
const NAMES = `(async () => {
  document.querySelectorAll(".map-side__tabs button")[1]?.click();
  await new Promise((resolve) => setTimeout(resolve, 200));
  const names = [...document.querySelectorAll(".map-side .is-text .map-list__name")];
  const count = Math.min(names.length, ${PLACES});
  return Array.from({ length: count }, (_, i) =>
    names[Math.floor((i * names.length) / count)].textContent);
})()`;

const walkTo = (name: string) => `(() => {
  const rows = [...document.querySelectorAll(".map-side .is-text")];
  rows.find((row) => row.textContent === ${JSON.stringify(name)}).click();
})()`;

/** the maps of some games are only flown over */
const CAN_WALK = `document.querySelector(".map-walk") !== null`;

async function tour(chrome: Chrome, page: Page) {
  const { left, top, width, height } = await page.run<Record<string, number>>(BOX);
  const spot = (id: number, x: number, y: number): Finger => ({
    id,
    x: Math.round(left + width * x),
    y: Math.round(top + height * y),
  });
  const fly = () =>
    page.drag(WALK, (passed) => [
      spot(1, 0.5 + 0.3 * Math.sin(passed / 500), 0.5 + 0.3 * Math.sin(passed / 900)),
    ]);
  // the left thumb walks ahead, the right one looks round
  const walk = () =>
    page.drag(WALK, (passed) => [
      spot(1, 0.2, passed === 0 ? 0.8 : 0.65),
      spot(2, 0.7 + 0.2 * Math.sin(passed / 600), 0.5),
    ]);

  const rows: Record<string, ReturnType<typeof describe>> = {};
  rows.circling = await measure(chrome, page, () =>
    page.drag(FLY, (passed) => [
      spot(1, 0.5 + 0.35 * Math.sin(passed / 700), 0.5 + 0.1 * Math.sin(passed / 900)),
    ]),
  );
  await wait(REST);
  await page.shot("above");

  const names = await page.run<string[]>(NAMES);
  if (names.length === 0) {
    for (let i = 0; i < PINCHES; i += 1) {
      await page.drag(PINCH, (passed) => {
        const apart = 0.08 + (0.35 * passed) / PINCH;
        return [spot(1, 0.5 - apart, 0.5), spot(2, 0.5 + apart, 0.5)];
      });
    }
    rows["close up"] = await measure(chrome, page, fly);
    await wait(REST);
    await page.shot("close up");
  }
  for (const name of names) {
    await page.run(walkTo(name));
    await wait(GLIDE);
    const canWalk = await page.run<boolean>(CAN_WALK);
    rows[name] = await measure(chrome, page, canWalk ? walk : fly);
    await wait(REST);
    await page.shot(name);
  }
  return rows;
}

const chrome = await startChrome({
  chrome: process.env.CHROME ?? "google-chrome",
  cores: CORES,
  isSoftware: !args.includes("--card"),
});
try {
  const page = await openPage(chrome);
  await wait(500);
  const empty = await chrome.memory();
  // the page has lists and words of its own: only what comes on top of them is the map's
  await page.go(SITE + NO_MAP);
  await page.run(STANDS);
  await wait(REST);
  const bare = await chrome.memory();
  await page.go(SITE + PAGE);
  const stands = await page.run<number>(STANDS);
  const untilThen = page.bytes.map;
  await page.shot("stands");
  const megabytes = (bytes: number) => Number((bytes / 1e6).toFixed(2));
  console.log({
    "MB of the map until it stands": megabytes(untilThen),
    "seconds until then": Number((stands / 1000).toFixed(1)),
  });
  await wait(REST);

  const start = await chrome.memory();
  const rows = await tour(chrome, page);
  console.table(rows);
  const end = await chrome.memory();
  const { map } = page.bytes;
  await page.go(SITE + NO_MAP);
  await wait(REST);
  const left = await chrome.memory();
  const more = (than: Memory) => {
    const each = (now: Memory) => {
      const [own, drawing] = [now.page - than.page, now.drawing - than.drawing].map(Math.round);
      return `${own + drawing} (page ${own}, drawing ${drawing})`;
    };
    return {
      "at the start": each(start),
      "after all places": each(end),
      "after leaving": each(left),
    };
  };
  console.log("MB of memory more than");
  console.table({ "an empty page": more(empty), "this page without a map": more(bare) });
  console.log({ "MB of the map in all": megabytes(map) });
} finally {
  await chrome.stop();
}
