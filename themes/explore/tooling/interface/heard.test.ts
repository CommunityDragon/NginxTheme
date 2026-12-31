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

test("an answer is read", async () => {
  assert.deepEqual(await readHeard(`${BASE}/good`, open), { ok: true });
});

test("it may take longer than the limit in all, as long as something comes", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let asked: AbortSignal | null | undefined;
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const server = writable.getWriter();
  t.mock.method(globalThis, "fetch", async (_url: string, options?: RequestInit) => {
    asked = options?.signal;
    return new Response(readable);
  });
  const response = await fetchHeard("/slow", open, 150);
  const reader = response.body?.getReader();
  for (const piece of [1, 2, 3, 4]) {
    t.mock.timers.tick(100);
    server.write(new Uint8Array([piece]));
    assert.deepEqual((await reader?.read())?.value, new Uint8Array([piece]));
  }
  assert.equal(asked?.aborted, false);
  t.mock.timers.tick(150);
  assert.equal(asked?.aborted, true);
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
