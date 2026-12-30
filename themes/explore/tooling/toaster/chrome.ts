// A Chrome of its own without a graphics card, on as few processors as asked for, and the wire to it: Chrome's
// DevTools protocol over the WebSocket that Node has. Nothing has to be installed for it but Chrome.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

type Fields = Record<string, unknown>;

/** an answer or an event, as the protocol has them */
interface Message {
  id?: number;
  method?: string;
  params?: Fields;
  result?: Fields;
  error?: { message: string };
  sessionId?: string;
}

interface Process {
  type: string;
  id: number;
  cpuTime: number;
}

export interface Options {
  chrome: string;
  /** the processors it may use, as taskset wants them */
  cores: string;
  /** false draws with the computer's graphics card, if there is one */
  isSoftware: boolean;
}

/** ms of one of the steps in which Linux counts a processor's time */
const TICK = 10;

const SOFTWARE = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
const ALWAYS = [
  "--headless=new",
  "--no-sandbox",
  "--no-first-run",
  "--disable-extensions",
  // it would wait half a minute for a keyring that is not there
  "--password-store=basic",
  "--disable-background-networking",
  "--disable-features=SpareRendererForSitePerProcess,PaintHolding",
  "--remote-debugging-port=0",
];

/** ms of a processor */
export interface Work {
  page: number;
  drawing: number;
  everything: number;
}

export type Chrome = Awaited<ReturnType<typeof startChrome>>;

export async function startChrome({ chrome, cores, isSoftware }: Options) {
  const profile = mkdtempSync(join(tmpdir(), "toaster-"));
  const flags = [...ALWAYS, ...(isSoftware ? SOFTWARE : []), `--user-data-dir=${profile}`];
  const child = spawn("taskset", ["-c", cores, chrome, ...flags, "about:blank"], {
    stdio: ["ignore", "ignore", "pipe"],
  });
  const socket = new WebSocket(await addressFrom(child.stderr));
  await new Promise((resolve) => socket.addEventListener("open", resolve, { once: true }));

  const waiting = new Map<number, (message: Message) => void>();
  const listeners: ((message: Message) => void)[] = [];
  let last = 0;
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(String(data)) as Message;
    if (message.id === undefined) {
      for (const listener of listeners) {
        listener(message);
      }
    } else {
      waiting.get(message.id)?.(message);
      waiting.delete(message.id);
    }
  });

  /** asks for something; `sessionId` is the page or the worker it is for */
  function ask(method: string, params: Fields = {}, sessionId?: string) {
    last += 1;
    const id = last;
    socket.send(JSON.stringify({ id, method, params, sessionId }));
    return new Promise<Fields>((resolve, reject) => {
      waiting.set(id, ({ result = {}, error }) =>
        error ? reject(new Error(`${method}: ${error.message}`)) : resolve(result),
      );
    });
  }

  /** the processes that show pages and draw them */
  async function processes() {
    const { processInfo } = await ask("SystemInfo.getProcessInfo");
    return (processInfo as Process[]).filter(({ type }) => /^(renderer|GPU)$/.test(type));
  }

  return {
    ask,
    listen: (listener: (message: Message) => void) => listeners.push(listener),
    /** The memory in MB that the page and what draws it have for themselves. What they only read from files, which is
     *  Chrome itself for the most part, does not count: all Chromes on a computer share it. Chrome keeps some
     *  processes ready for the next page; the page is in the largest one */
    async memory(): Promise<Memory> {
      const all = (await processes()).map(({ type, id }) => ({ type, size: megabytesOf(id) }));
      const largest = (wanted: string) =>
        Math.max(0, ...all.filter(({ type }) => type === wanted).map(({ size }) => size));
      return { page: largest("renderer"), drawing: largest("GPU") };
    },
    /** how many ms of a processor pages and drawing have used, and everything on this computer's processors `cores` */
    async work(): Promise<Work> {
      const all = await processes();
      const of = (wanted: string) =>
        all.reduce((sum, { type, cpuTime }) => sum + (type === wanted ? cpuTime * 1000 : 0), 0);
      return { page: of("renderer"), drawing: of("GPU"), everything: busyTime(cores) };
    },
    async stop() {
      const gone = new Promise((resolve) => child.once("exit", resolve));
      // it may be gone before it answers
      ask("Browser.close").catch(() => child.kill());
      await gone;
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    },
  };
}

/** MB of the process with the page, and of the one that draws it */
export interface Memory {
  page: number;
  drawing: number;
}

/** Chrome says on its way up where it listens */
function addressFrom(output: NodeJS.ReadableStream) {
  return new Promise<string>((resolve, reject) => {
    let text = "";
    output.on("data", (chunk) => {
      text += chunk;
      const [address] = /ws:\/\/\S+/.exec(text) ?? [];
      if (address) {
        resolve(address);
      }
    });
    output.on("end", () => reject(new Error(`Chrome did not start: ${text}`)));
  });
}

/** how many ms the processors of a list as taskset has it ("0,1") have worked */
function busyTime(cores: string) {
  const wanted = new Set(cores.split(",").map((core) => `cpu${core}`));
  return readFileSync("/proc/stat", "utf8")
    .split("\n")
    .map((line) => line.split(/\s+/))
    .filter(([name]) => wanted.has(name))
    .reduce((sum, [, user, nice, system, , , interrupts, soft]) => {
      const ticks = [user, nice, system, interrupts, soft].map(Number);
      return sum + ticks.reduce((all, one) => all + one * TICK, 0);
    }, 0);
}

function megabytesOf(process: number) {
  try {
    const [, share] =
      /^Anonymous:\s+(\d+)/m.exec(readFileSync(`/proc/${process}/smaps_rollup`, "utf8")) ?? [];
    return Number(share ?? 0) / 1024;
  } catch {
    // it has just ended
    return 0;
  }
}
