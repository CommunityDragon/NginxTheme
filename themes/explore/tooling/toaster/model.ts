// The toaster test for a page with a model (toaster.ts does the same with maps): a phone's screen, no graphics card,
// two processors. It opens the model, turns it with a finger and leaves again.
//
//   node tooling/toaster/model.ts                      a weapon, from the dev server on PORT (or 5173)
//   node tooling/toaster/model.ts https://explore.communitydragon.org '/tft/#/models/yuumicat'
//   node tooling/toaster/model.ts '/lol/#/models/jinx?skin=60'
//     --cores=0,1  the processors   --density=1  pixels of the screen for a CSS pixel
//
// Memory is counted for the page and for the process that draws, each over an empty page and over the same page with
// no model on it. Needs Linux and Chrome (CHROME=/path/to/chrome), and takes about half a minute.
import { readFileSync } from "node:fs";
import { startChrome } from "./chrome.ts";
import { type Notes, watchPage } from "./probe.ts";

const args = process.argv.slice(2);
const [SITE = `http://localhost:${process.env.PORT || 5173}`, PAGE] = [
  args.find((arg) => /^https?:/.test(arg)),
  args.find((arg) => arg.startsWith("/")) ?? "/val/#/models/pandemic",
];
const flag = (name: string) =>
  args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const CORES = flag("cores") ?? "0,1";
const SCREEN = {
  ...{ width: 390, height: 844, mobile: true },
  deviceScaleFactor: Number(flag("density") ?? 1),
};
/** ms in which the finger moves, in steps of so many, and in which the page comes to rest */
const TURN = 5000;
const TOUCH = 16;
const REST = 2200;
/** what a model is made of: the files made of it on the server, or League's own ones and the small copies of them */
const FILES =
  /\/cdragon\/(light-models\/|models\/.*\.glb)|\/lol\/[^/]+\/game\/.*\.(skn|skl|anm|scb|json|png)$/;
/** else Chrome keeps all that was fetched for its tools, in the memory of the page */
const KEEP_NOTHING = { maxTotalBufferSize: 0, maxResourceBufferSize: 0 };

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const STANDS = `new Promise((resolve) => {
  const look = () => {
    const isThere = document.querySelector(".model-stage")?.getAttribute("aria-busy") === "false";
    return isThere ? resolve(performance.now()) : setTimeout(look, 20);
  };
  look();
})`;

const MIDDLE = `(() => {
  const stage = document.querySelector(".model-stage");
  stage.scrollIntoView({ block: "center" });
  const { left, top, width, height } = stage.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2, reach: width * 0.35 };
})()`;

const chrome = await startChrome({
  ...{ chrome: process.env.CHROME ?? "google-chrome", cores: CORES },
  isSoftware: !args.includes("--card"),
});

/** a tab of its own for each page: what the one before leaves behind would count for the next */
async function openTab() {
  const { targetId } = await chrome.ask("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await chrome.ask("Target.attachToTarget", { targetId, flatten: true });
  const ask = (method: string, params = {}) => chrome.ask(method, params, String(sessionId));
  const auto = { autoAttach: true, waitForDebuggerOnStart: true, flatten: true };
  await Promise.all([
    ask("Network.enable", KEEP_NOTHING),
    ask("Page.enable"),
    // a tab behind another one draws nothing
    ask("Page.bringToFront"),
    // the worker fetches the model: it waits until somebody counts
    ask("Target.setAutoAttach", auto),
    ask("Emulation.setDeviceMetricsOverride", SCREEN),
    ask("Emulation.setTouchEmulationEnabled", { enabled: true }),
    ask("Page.addScriptToEvaluateOnNewDocument", { source: `(${watchPage})()` }),
  ]);

  async function run<Result>(expression: string) {
    const asked = { expression, returnByValue: true, awaitPromise: true };
    const { result } = await ask("Runtime.evaluate", asked);
    return (result as { value: Result }).value;
  }
  return {
    ask,
    run,
    async go(path: string) {
      // an address that differs only in what comes after its # would not open anew
      await ask("Page.navigate", { url: "about:blank" });
      await ask("Page.navigate", { url: SITE + path });
    },
    close: () => chrome.ask("Target.closeTarget", { targetId }),
  };
}

/** the bytes of the model's own files that were sent to the page or its worker */
function countBytes() {
  const wanted = new Set<string>();
  const arrived = { bytes: 0 };
  chrome.listen(({ method, params = {}, sessionId }) => {
    const id = `${sessionId} ${params.requestId}`;
    if (method === "Target.attachedToTarget") {
      const worker = String(params.sessionId);
      chrome
        .ask("Network.enable", KEEP_NOTHING, worker)
        .then(() => chrome.ask("Runtime.runIfWaitingForDebugger", {}, worker))
        .catch(() => undefined);
    } else if (method === "Network.requestWillBeSent") {
      if (FILES.test((params.request as { url: string }).url)) {
        wanted.add(id);
      }
    } else if (method === "Network.loadingFinished" && wanted.has(id)) {
      // as they were sent: a text comes packed
      arrived.bytes += Number(params.encodedDataLength);
    }
  });
  return arrived;
}

/** the MB that the page and what draws it have for themselves, each */
async function memory() {
  const { processInfo } = await chrome.ask("SystemInfo.getProcessInfo");
  const sizes = (processInfo as { type: string; id: number }[]).map(({ type, id }) => {
    let own = 0;
    try {
      const text = readFileSync(`/proc/${id}/smaps_rollup`, "utf8");
      own = Number(/^Anonymous:\s+(\d+)/m.exec(text)?.[1] ?? 0) / 1024;
    } catch {
      // it has just ended
    }
    return { type, own };
  });
  const largest = (wanted: string) =>
    Math.max(0, ...sizes.filter(({ type }) => type === wanted).map(({ own }) => own));
  return { page: largest("renderer"), drawing: largest("GPU") };
}

type Memory = Awaited<ReturnType<typeof memory>>;

try {
  const arrived = countBytes();
  // League's viewer is a page of its own, and without it there is what it comes up over
  const isLeague = PAGE.startsWith("/lol/");
  const bare = isLeague
    ? PAGE.replace(/[?#].*$/, "")
    : PAGE.replace(/(model=|#\/models\/)[\w-]+/, "$1none");
  await wait(500);
  const empty = await memory();
  const tab = await openTab();
  await tab.go(bare);
  await wait(REST * 2);
  const without = await memory();
  await tab.close();

  const { ask, run, go } = await openTab();
  await go(PAGE);
  const stands = await run<number>(STANDS);
  const first = arrived.bytes;
  await wait(REST);
  const start = await memory();
  const settling = await run<Notes>("toasterNotes()");
  const late = settling.tasks.filter(({ start: begun }) => begun > stands);

  const { x, y, reach } = await run<{ x: number; y: number; reach: number }>(MIDDLE);
  const touch = (type: string, touchPoints: { x: number; y: number }[]) =>
    ask("Input.dispatchTouchEvent", { type, touchPoints });
  const before = await chrome.work();
  const begun = performance.now();
  await touch("touchStart", [{ x, y }]);
  for (let passed = 0; passed < TURN; passed = performance.now() - begun) {
    await Promise.all([
      touch("touchMove", [{ x: x + reach * Math.sin(passed / 700), y }]),
      wait(TOUCH),
    ]);
  }
  await touch("touchEnd", []);
  const took = performance.now() - begun;
  const after = await chrome.work();
  const { pictures, triangles, tasks } = await run<Notes>("toasterNotes()");
  await wait(REST);
  const end = await memory();
  await go(bare);
  await wait(REST);
  const left = await memory();

  const longest = (list: Notes["tasks"]) => Math.max(0, ...list.map(({ ms }) => ms));
  const megabytes = (bytes: number) => Number((bytes / 1e6).toFixed(2));
  const each = (ms: number) => Math.round(ms / Math.max(1, pictures.length));
  const drawing = after.drawing - before.drawing;
  const own = after.page - before.page;
  const others = after.everything - before.everything - drawing - own;
  console.log({
    "MB of the model until it stands": megabytes(first),
    "seconds until then": Number((stands / 1000).toFixed(1)),
    "MB of the model in all": megabytes(arrived.bytes),
    "pictures/s": Number(((pictures.length * 1000) / took).toFixed(1)),
    "longest task once it stands, ms": Math.round(longest(late)),
    "and while it is turned": Math.round(longest(tasks)),
    "processor ms/picture: page": each(own),
    "and drawing": each(drawing),
    "others on them, %": Math.round((others * 100) / (took * CORES.split(",").length)),
    triangles: Math.round(triangles.reduce((sum, one) => sum + one, 0) / triangles.length),
  });
  const more = (now: Memory, than: Memory) =>
    `page ${Math.round(now.page - than.page)}, drawing ${Math.round(now.drawing - than.drawing)}`;
  const over = (than: Memory) => ({
    "at the start": more(start, than),
    "after turning": more(end, than),
    "after leaving": more(left, than),
  });
  console.log("MB of memory more than");
  console.table({ "an empty page": over(empty), "this page without a model": over(without) });
} finally {
  await chrome.stop();
}
