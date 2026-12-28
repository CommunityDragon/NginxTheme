// Developer mode: the extension someone is writing, served by their own computer (npm run dev in
// the extensions repo), runs here in the same sandbox as any other. Only localhost and 127.0.0.1.
// The server says when a file changed (/changes, server-sent events) and the extension starts
// again with it.
import { effect, signal } from "@preact/signals";
import { devAddress } from "./added";
import type { Entry } from "./entry";
import { fetchRegistry } from "./registry";

const LOCAL = /^http:\/\/(?:localhost|127\.0\.0\.1):\d{1,5}$/;

/** the developer's extension, once their server gave it */
export const devEntry = signal<{ entry: Entry; host: string } | null>(null);
/** what is wrong with the server they named */
export const devProblem = signal<"none" | "address" | "server">("none");

/** the address as this page uses it, "" when it is not one on this computer: "4100" and
 *  "localhost:4100/" work too */
export function localAddress(typed: string) {
  const text = typed.trim().replace(/\/+$/, "");
  const withHost = /^\d+$/.test(text) ? `localhost:${text}` : text;
  const address = withHost.startsWith("http://") ? withHost : `http://${withHost}`;
  return LOCAL.test(address) ? address : "";
}

/** follows the address: loads what is served there, and again on each change */
export function followDevServer(signalOff: AbortSignal) {
  let changes: EventSource | undefined;
  const stopFollowing = effect(() => {
    const address = devAddress.value;
    changes?.close();
    changes = undefined;
    devEntry.value = null;
    devProblem.value = "none";
    if (localAddress(address) !== "") {
      changes = new EventSource(`${address}/changes`);
      changes.onmessage = () => load(address);
      load(address);
    }
  });
  signalOff.addEventListener("abort", () => {
    stopFollowing();
    changes?.close();
    devEntry.value = null;
  });
}

async function load(address: string) {
  const registry = await fetchRegistry(address, "no-store").catch(() => null);
  // another address was typed meanwhile
  if (address !== devAddress.peek()) {
    return;
  }
  const entry = registry?.extensions[0];
  devProblem.value = entry ? "none" : "server";
  devEntry.value = entry ? { entry, host: address } : null;
}
