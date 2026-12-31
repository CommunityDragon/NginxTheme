// A request that never gets an answer ends, so that a page can say so.
import assert from "node:assert/strict";
import { createServer, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";

const { fetchHeard, isSilence, readHeard } = await import("../../src/lib/heard.ts");

const ANSWERS: Record<string, (response: ServerResponse) => void> = {
  "/good": (response) => response.end('{"ok":true}'),
  "/none": (response) => response.writeHead(404).end(),
  "/silent": () => {},
  "/half": (response) => response.write('{"ok":'),
  // longer than the limit, and never quiet for so long
  "/slow": (response) => {
    const parts = ['{"o', 'k":', "tr", "ue}"];
    const timer = setInterval(() => {
      const part = parts.shift();
      if (part === undefined) {
        clearInterval(timer);
        response.end();
      } else {
        response.write(part);
      }
    }, 60);
  },
};
const server = createServer(({ url = "" }, response) => ANSWERS[url](response));
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
after(() => {
  server.closeAllConnections();
  server.close();
});

const BASE = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
const open = new AbortController().signal;
const read = async (path: string) => (await fetchHeard(BASE + path, open, 150)).json();

test("an answer is read, however long it takes in all", async () => {
  assert.deepEqual(await readHeard(`${BASE}/good`, open), { ok: true });
  assert.deepEqual(await read("/slow"), { ok: true });
});

test("silence is a failure, before the first byte and after it", async () => {
  await assert.rejects(read("/silent"), isSilence);
  await assert.rejects(read("/half"), isSilence);
});

test("a file that is not there says so, and a page that is left asks no longer", async () => {
  await assert.rejects(read("/none"), { status: 404 });
  await assert.rejects(read("/none"), (error) => !isSilence(error));
  const ended = new AbortController();
  const reading = fetchHeard(`${BASE}/silent`, ended.signal, 5000);
  ended.abort();
  await assert.rejects(reading, { name: "AbortError" });
});
