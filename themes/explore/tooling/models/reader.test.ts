// What the page and the worker of a light model say to each other until the model stands (src/lib/light-model/reader.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import type {
  LightReply,
  LightRequest,
  OpenLightModel,
} from "../../src/lib/light-model/protocol.ts";
import { readLight } from "../../src/lib/light-model/reader.ts";
import { makeSmallModel } from "./light-file.ts";

const folder = "/val/latest/cdragon/light-models/wushu/";
const [clip] = makeSmallModel().model.clips;
const model = {
  ...makeSmallModel().model,
  clips: ["idle", "run"].map((name) => ({ ...clip, name })),
} as OpenLightModel;

/** a worker that writes down what it is asked for, and answers when the test does */
function fakeWorker() {
  const asked: LightRequest[] = [];
  const target = new EventTarget();
  const worker = Object.assign(target, {
    postMessage: (request: LightRequest) => asked.push(request),
    terminate() {},
  }) as unknown as Worker;
  const say = (data: LightReply) => target.dispatchEvent(new MessageEvent("message", { data }));
  return { worker, asked, say };
}

function open(startOf: (names: string[]) => string | undefined) {
  const { worker, asked, say } = fakeWorker();
  const { signal } = new AbortController();
  const card = Promise.resolve({ blocks: "bc", layers: 256 } as const);
  const source = { worker, folder, saved: undefined, startOf, card, onProgress() {} };
  return { asked, say, reader: readLight(source, signal) };
}

const settled = () => new Promise((done) => setTimeout(done));

test("the page picks the first animation by the names in the file, which comes along with the pictures", async () => {
  const names: string[][] = [];
  const { asked, say, reader } = open((all) => {
    names.push(all);
    return "run";
  });
  assert.deepEqual(asked, [{ type: "open", folder, saved: undefined }]);

  say({ type: "model", model });
  await settled();
  assert.deepEqual(names, [["idle", "run"]]);
  assert.deepEqual(asked.slice(1), [
    { type: "clip", clip: 1 },
    { type: "tails", blocks: "bc", layers: 256 },
  ]);

  say({ type: "tails", tails: [], largest: 512 });
  say({ type: "clip", clip: 1, tracks: [] });
  const opened = await reader;
  // it is there, and nobody has to ask for it again
  assert.deepEqual(await opened?.tracksOf(1), []);
  assert.equal(asked.length, 3);
});

test("a model without the animation stands without one", async () => {
  const { asked, say, reader } = open(() => undefined);
  say({ type: "model", model });
  say({ type: "tails", tails: [], largest: 512 });
  assert.equal((await reader)?.model, model);
  assert.deepEqual(
    asked.map(({ type }) => type),
    ["open", "tails"],
  );
});
