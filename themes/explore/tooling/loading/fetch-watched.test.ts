// A page does not wait for ever for a server that stays silent (src/lib/fetch-watched.ts).
import assert from "node:assert/strict";
import { createServer, type RequestListener } from "node:http";
import type { AddressInfo } from "node:net";
import { type TestContext, test } from "node:test";
import { setImmediate as nextTurn } from "node:timers/promises";
import { fetchWatched, isSilence } from "../../src/lib/fetch-watched.ts";
import { createBuffers } from "../../src/workers/tiles/buffers.ts";
import { fetchLoad } from "../../src/workers/tiles/loads.ts";

const TICK_MS = 5000;

/** a server with one answer to everything, and a clock that only the test moves */
async function start(t: TestContext, answer: RequestListener) {
  const server = createServer(answer).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  t.mock.timers.enable({ apis: ["setInterval"] });
  return `http://localhost:${(server.address() as AddressInfo).port}/`;
}

async function wait(t: TestContext, ticks: number) {
  for (let i = 0; i < ticks; i++) {
    t.mock.timers.tick(TICK_MS);
    await nextTurn();
  }
}

test("an answer arrives as it is", async (t) => {
  const url = await start(t, (_, response) => {
    response.writeHead(206, { "last-modified": "today" });
    response.write("half ");
    response.end("and half");
  });
  const response = await fetchWatched(url);
  assert.equal(response.status, 206);
  assert.equal(response.headers.get("last-modified"), "today");
  assert.equal(await response.text(), "half and half");
});

test("an answer without a body", async (t) => {
  const url = await start(t, (_, response) => response.writeHead(304).end());
  assert.equal((await fetchWatched(url)).status, 304);
});

test("no answer for half a minute is a failure like a lost connection", async (t) => {
  let hasLeft = false;
  let onAsked = () => {};
  const asked = new Promise<void>((resolve) => {
    onAsked = resolve;
  });
  const url = await start(t, (request) => {
    request.on("close", () => {
      hasLeft = true;
    });
    onAsked();
  });
  const answer = fetchWatched(url).then(
    () => "answer",
    (error) => error,
  );
  await asked;

  await wait(t, 5);
  assert.equal(hasLeft, false);
  await wait(t, 1);
  assert.ok((await answer) instanceof TypeError);
  assert.ok(isSilence(await answer));
});

test("an answer that stops halfway fails too, and one that is read slowly does not", async (t) => {
  const url = await start(t, (_, response) => {
    response.write("half ");
  });
  const response = await fetchWatched(url);
  // nobody reads: that is not the server's silence
  await wait(t, 20);

  const reader = (response.body as ReadableStream<Uint8Array>).getReader();
  const { value } = await reader.read();
  assert.equal(new TextDecoder().decode(value), "half ");
  const rest = reader.read().then(
    () => "more",
    (error) => error,
  );
  await nextTurn();
  await wait(t, 6);
  assert.ok((await rest) instanceof TypeError);
});

test("a lost connection is no silence", async (t) => {
  const url = await start(t, (request) => request.destroy());
  await assert.rejects(
    fetchWatched(url),
    (error) => error instanceof TypeError && !isSilence(error),
  );
});

test("who leaves gets the reason back", async (t) => {
  const url = await start(t, () => {});
  const leaving = new AbortController();
  const answer = fetchWatched(url, { signal: leaving.signal });
  leaving.abort(new Error("another page"));
  await assert.rejects(answer, /another page/);
  await assert.rejects(fetchWatched(url, { signal: leaving.signal }), /another page/);
});

/** four bytes of a file, in two parts, and into which memory they were read */
function twoParts(url: string) {
  const buffers = createBuffers();
  const rooms: ArrayBuffer[] = [];
  const taken: number[][] = [];
  const parts = [
    { wish: 1, file: "", from: 0, to: 2 },
    { wish: 2, file: "", from: 2, to: 4 },
  ];
  const loading = fetchLoad(
    url,
    { file: "", from: 0, to: 4, parts },
    {
      buffers: {
        ...buffers,
        take(size) {
          const room = buffers.take(size);
          rooms.push(room);
          return room;
        },
      },
      onPart: (_, bytes) => taken.push([...bytes]),
    },
  );
  return { loading, rooms, taken };
}

test("the pieces of a map are read into memory that is there already", async (t) => {
  const url = await start(t, (_, response) => {
    response.writeHead(206).end(Buffer.of(1, 2, 3, 4));
  });
  const { loading, rooms, taken } = twoParts(url);
  await loading;
  assert.deepEqual(taken, [
    [1, 2],
    [3, 4],
  ]);
  // the browser took it over to fill it
  assert.equal(rooms.length, 1);
  assert.equal(rooms[0].byteLength, 0);
});

test("half a minute of silence between the pieces of a map is a failure", async (t) => {
  let onPart = () => {};
  const firstPart = new Promise<void>((resolve) => {
    onPart = resolve;
  });
  const url = await start(t, (_, response) => {
    response.writeHead(206).write(Buffer.of(1, 2), () => onPart());
  });
  const { loading, taken } = twoParts(url);
  const outcome = loading.then(
    () => "all of it",
    (error) => error,
  );
  await firstPart;
  while (taken.length === 0) {
    await nextTurn();
  }
  await wait(t, 6);
  assert.ok((await outcome) instanceof TypeError);
  assert.deepEqual(taken, [[1, 2]]);
});
