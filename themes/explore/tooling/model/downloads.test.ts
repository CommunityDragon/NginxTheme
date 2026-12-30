// A 3D view's progress: what a file that travels packed, and so without its size, adds to it.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { brotliCompressSync } from "node:zlib";
import { type Downloads, startDownloads } from "../../src/lib/scene/downloads.ts";

const FILE = Uint8Array.from({ length: 900_000 }, (_, place) => (place * place) % 251);

const server = createServer((request, response) => {
  const isPacked = request.url === "/packed";
  const bytes = isPacked ? brotliCompressSync(FILE) : FILE;
  if (isPacked) {
    response.setHeader("Content-Encoding", "br");
  }
  response.setHeader("Content-Length", bytes.length);
  response.end(bytes);
});

let site = "";

before(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  site = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => server.close());

async function sharesOf(load: (downloads: Downloads) => Promise<Uint8Array>) {
  const shares: number[] = [];
  const downloads = startDownloads(new AbortController().signal, (share) => shares.push(share));
  assert.deepEqual(await load(downloads), FILE);
  return shares;
}

function assertMoves(shares: number[]) {
  assert.ok(shares.length > 2, `${shares.length} steps`);
  assert.ok(shares.slice(0, -2).every((share) => share > 0 && share < 1));
  assert.deepEqual(
    shares,
    shares.toSorted((one, other) => one - other),
  );
  assert.equal(shares.at(-1), 1);
}

test("a file moves the progress with every piece, packed or not", async () => {
  for (const file of ["/plain", "/packed"]) {
    assertMoves(
      await sharesOf(async (downloads) => new Uint8Array(await downloads.bytes(site + file))),
    );
  }
});

test("so does one that is read piece by piece", async () => {
  const shares = await sharesOf(async ({ pieces }) => {
    const whole = new Uint8Array(FILE.length);
    let size = 0;
    for await (const piece of pieces?.(`${site}/packed`) ?? []) {
      whole.set(piece, size);
      size += piece.length;
    }
    return whole;
  });
  assertMoves(shares);
});
