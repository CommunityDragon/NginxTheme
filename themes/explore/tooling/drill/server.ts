// The site with things in it that do not exist: hands every request on, and changes some of the answers.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { setTimeout } from "node:timers/promises";
import type { Game } from "./game.ts";

/** what a page needs to know of an answer */
const HEADERS = ["content-type", "content-range", "accept-ranges", "last-modified", "location"];

interface Answer {
  status: number;
  headers: Record<string, string>;
  body: Buffer;
}

/** the files say which version they are of */
const withVersion = (file: unknown, version: string) =>
  file && typeof file === "object" && "version" in file && !Array.isArray(file)
    ? { ...file, version }
    : file;

const BUILDING = 502;
const TRIES = 60;
const BETWEEN_TRIES_MS = 500;

/** a dev server says 502 as long as it builds the site again */
async function fetchPatiently(url: string, options: RequestInit) {
  for (let tries = 1; ; tries += 1) {
    const response = await fetch(url, options);
    if (response.status !== BUILDING || tries === TRIES) {
      return response;
    }
    await setTimeout(BETWEEN_TRIES_MS);
  }
}

export async function startServer(site: string, games: Game[], port = 0) {
  const changes = games.flatMap(({ version, changes: all }) =>
    all.map(({ path, change }) => ({
      path,
      change: (file: { version?: string }) => withVersion(change(file), version),
    })),
  );
  /** the changed files, which many pages ask for */
  const changed = new Map<string, Promise<Answer>>();

  /** the game of an address: "/changes/val/index.json". One without a game in it is League's: "/sounds/17.2/" */
  const gameOf = (path: string) =>
    games.find(({ id }) => path.split("/").includes(id)) ?? games.find(({ id }) => id === "lol");

  /** the address of the real file behind one with invented names in it */
  const realOf = (path: string) =>
    gameOf(path)?.moves.reduce((address, [from, to]) => address.replace(from, to), path) ?? path;

  async function ask(path: string, search: string, range?: string): Promise<Answer> {
    const response = await fetchPatiently(`${site}${realOf(path)}${search}`, {
      headers: range ? { range } : {},
      redirect: "manual",
    });
    const headers = HEADERS.flatMap((name) => {
      const value = response.headers.get(name);
      return value === null ? [] : [[name, value]];
    });
    return {
      status: response.status,
      headers: Object.fromEntries(headers),
      body: Buffer.from(await response.arrayBuffer()),
    };
  }

  async function change(path: string, search: string): Promise<Answer> {
    const answer = await ask(path, search);
    if (answer.status !== 200) {
      throw new Error(`the drill changes ${realOf(path)}, which answers ${answer.status}`);
    }
    const isPage = answer.headers["content-type"]?.startsWith("text/html");
    const text = answer.body.toString();
    const file = changes
      .filter((one) => one.path.test(path))
      .reduce((content, one) => one.change(content), isPage ? text : JSON.parse(text));
    return { ...answer, body: Buffer.from(isPage ? file : JSON.stringify(file)) };
  }

  function changeOnce(path: string, search: string) {
    const known = changed.get(path) ?? change(path, search);
    changed.set(path, known);
    return known;
  }

  async function serve(request: IncomingMessage, response: ServerResponse) {
    const { pathname, search } = new URL(request.url ?? "/", site);
    const path = decodeURI(pathname);
    const answer = changes.some((one) => one.path.test(path))
      ? await changeOnce(path, search)
      : await ask(path, search, request.headers.range);
    // the same page comes in two widths, and most files are on all pages
    const isKept =
      answer.status === 200 && !answer.headers["content-type"]?.startsWith("text/html");
    const headers = isKept ? { ...answer.headers, "cache-control": "max-age=600" } : answer.headers;
    response.writeHead(answer.status, headers).end(answer.body);
  }

  const server = createServer((request, response) => {
    serve(request, response).catch((error: Error) => {
      console.error(`drill: ${error.message}`);
      response.writeHead(502).end(error.message);
    });
  });
  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));
  return {
    address: `http://localhost:${(server.address() as AddressInfo).port}`,
    stop() {
      server.close();
      server.closeAllConnections();
    },
  };
}
