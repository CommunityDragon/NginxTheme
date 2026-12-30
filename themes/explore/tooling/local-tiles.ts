// The tiles of maps from a folder of this computer, for the dev server and the checks that measure the map page:
// <folder>/<game>/<map>/<file> answers for /<game>/<version>/cdragon/tiles/<map>/<file>, with the part of the file
// that is asked for, as the web server does it. League's maps have two names: <folder>/lol/map11/base_srx/<file>.
import { createReadStream, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join } from "node:path";

const ADDRESS =
  /^\/([\w-]+)\/[\w.-]+\/cdragon\/tiles\/([\w-]+(?:\/[\w-]+)?)\/([\w-]+(?:\.[\w-]+)+)$/;
const RANGE = /^bytes=(\d+)-(\d*)$/;

/** whether the address is one of a map's tiles, which has been answered then */
export function serveTiles(folder: string, request: IncomingMessage, response: ServerResponse) {
  const [path] = (request.url ?? "").split("?");
  const [, game, map, name] = ADDRESS.exec(path) ?? [];
  if (!name) {
    return false;
  }
  const file = join(folder, game, map, name);
  const size = statSync(file, { throwIfNoEntry: false })?.size;
  if (size === undefined) {
    response.writeHead(404).end("no such tiles");
    return true;
  }

  const [, first, last] = RANGE.exec(request.headers.range ?? "") ?? [];
  const start = Number(first ?? 0);
  const end = Math.min(last ? Number(last) : size - 1, size - 1);
  if (start > end) {
    response.writeHead(416, { "content-range": `bytes */${size}` }).end();
    return true;
  }

  response.writeHead(first === undefined ? 200 : 206, {
    "content-type": "application/octet-stream",
    "content-length": end - start + 1,
    "accept-ranges": "bytes",
    "cache-control": "no-store",
    ...(first !== undefined && { "content-range": `bytes ${start}-${end}/${size}` }),
  });
  createReadStream(file, { start, end })
    .on("error", () => response.destroy())
    .pipe(response);
  return true;
}
