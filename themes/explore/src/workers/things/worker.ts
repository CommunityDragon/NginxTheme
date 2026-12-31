// Finds what is on a map of League and makes it ready, so that the page never waits for it: the list is several
// megabytes of JSON, and a figure takes a while to read. There is one of these at a time, and only while it has
// something to do.

import { entriesOf } from "../../lib/character/entries.ts";
import { shorten } from "../../lib/character/shorter.ts";
import type { Mesh } from "../../lib/character/skn.ts";
import { fetchWatched } from "../../lib/fetch-watched.ts";
import { HttpError } from "../../lib/http-error.ts";
import { startDownloads } from "../../lib/scene/downloads.ts";
import type { Still, ThingsReply, ThingsRequest } from "./protocol.ts";
import { makeStill } from "./still.ts";

/** the page gets so many objects of the list at once: it has to read them, and draws in between */
const AT_ONCE = 12;
/** what the map's own meshes wear, which nobody asks for here */
const MATERIAL = "StaticMaterialDef";
/** what an effect is, and a place where one plays: the most of a list by far */
const EFFECT = "VfxSystemDefinitionData";
const PLACED_EFFECT = "MapParticle";

type Numbered<Message> = Message & { id: number };

const downloads = startDownloads(new AbortController().signal, () => undefined);

addEventListener("message", ({ data }: MessageEvent<Numbered<ThingsRequest>>) => {
  const { id } = data;
  const send = (reply: ThingsReply, transfer: Transferable[] = []) =>
    postMessage({ ...reply, id }, { transfer });
  answer(data, send).catch((error: unknown) => send({ type: "failed", message: String(error) }));
});

async function answer(
  request: ThingsRequest,
  send: (reply: ThingsReply, transfer?: Transferable[]) => void,
) {
  if (request.type === "list") {
    const { url, hasEffects } = request;
    let objects: Record<string, unknown> = {};
    const isWanted = (type: string) => type !== MATERIAL && (hasEffects || type !== EFFECT);
    for await (const [name, object] of entriesOf(chunksOf(url), isWanted)) {
      objects[name] = hasEffects ? object : withoutEffects(object);
      if (Object.keys(objects).length === AT_ONCE) {
        send({ type: "objects", objects });
        objects = {};
      }
    }
    send({ type: "objects", objects });
    send({ type: "listed" });
  } else if (request.type === "still") {
    const still = await makeStill(request, downloads);
    send({ type: "still", still }, still && piecesOf(still));
  } else {
    const mesh = shorten(request.mesh, request.triangles);
    send({ type: "shortened", mesh }, buffersOf(mesh));
  }
}

/** the file's bytes as they arrive */
async function* chunksOf(url: string) {
  const response = await fetchWatched(url);
  if (!response.ok || !response.body) {
    throw new HttpError(url, response.status);
  }
  const reader = response.body.getReader();
  for (let step = await reader.read(); !step.done; step = await reader.read()) {
    yield step.value;
  }
}

/** a part of the map without the places where effects play */
function withoutEffects(object: unknown) {
  const { items, ...part } = object as { items?: Record<string, { __type?: string } | null> };
  const kept = Object.entries(items ?? {}).filter(([, item]) => item?.__type !== PLACED_EFFECT);
  return { ...part, items: Object.fromEntries(kept) };
}

/** what moves to the page instead of being copied */
const piecesOf = ({ meshes, wears }: Still) => [
  ...new Set([...meshes.flatMap(buffersOf), ...wears.flatMap(({ image }) => image ?? [])]),
];

const buffersOf = ({ indices, positions, normals, uvs, influences, weights }: Mesh) =>
  [indices, positions, normals, uvs, influences, weights].map(({ buffer }) => buffer);
