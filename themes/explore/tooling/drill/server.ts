// The site with things in it that do not exist: hands every request on, and changes some of the answers.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { setTimeout } from "node:timers/promises";
import { answerFind, inventedPicture, isInvented } from "./find.ts";
import type { Game } from "./game.ts";
import { lightOf } from "./light-lists.ts";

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

/** The live site counts its visitors with a script of another address. The drill's visits are none, and its patch does
 * not exist. */
const OTHER_SCRIPTS = /<script src="https:[^>]*><\/script>/g;

/** "/val/99.1/cdragon/light-lists/skins/en_us.json", and "/val/99.1/cdragon/light-lists/models.json" */
const LIGHT_LIST = /\/light-lists\/(\w+)[/.]/;

/** where the whole list is that a light one was made of */
const wholeOf = (path: string) =>
  path.replace("/light-lists/models.", "/models/models.").replace("/light-lists/", "/");

const isPage = (headers: Record<string, string>) =>
  headers["content-type"]?.startsWith("text/html");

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

/** how many bytes come with it */
async function sizeOf(request: IncomingMessage) {
  let size = 0;
  for await (const part of request) {
    size += part.length;
  }
  return size;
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

  /** the invented version is the live one: its files are in latest/ too. "/sounds/latest/" */
  const numbered = (path: string) =>
    games.reduce(
      (address, { id, version }) =>
        address
          .replace(`/${id}/latest/`, `/${id}/${version}/`)
          .replace(id === "lol" ? /^\/sounds\/latest\// : /$^/, `/sounds/${version}/`),
      path,
    );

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
    const answer = {
      status: response.status,
      headers: Object.fromEntries(headers) as Record<string, string>,
      body: Buffer.from(await response.arrayBuffer()),
    };
    return isPage(answer.headers)
      ? { ...answer, body: Buffer.from(answer.body.toString().replaceAll(OTHER_SCRIPTS, "")) }
      : answer;
  }

  async function change(path: string, search: string): Promise<Answer> {
    const answer = await ask(path, search);
    if (answer.status !== 200) {
      throw new Error(`the drill changes ${realOf(path)}, which answers ${answer.status}`);
    }
    const page = isPage(answer.headers);
    const text = answer.body.toString();
    const file = changes
      .filter((one) => one.path.test(path))
      .reduce((content, one) => one.change(content), page ? text : JSON.parse(text));
    return { ...answer, body: Buffer.from(page ? file : JSON.stringify(file)) };
  }

  function changeOnce(path: string, search: string) {
    const known = changed.get(path) ?? change(path, search);
    changed.set(path, known);
    return known;
  }

  /** the list of an address with the invented things in it, as light as the site has it */
  async function changeLight(path: string, search: string): Promise<Answer> {
    const [, kind = ""] = LIGHT_LIST.exec(path) ?? [];
    const [answer, whole] = await Promise.all([
      ask(path, search),
      changeOnce(wholeOf(path), search),
    ]);
    if (answer.status !== 200) {
      return answer;
    }
    const [wholeFile, file] = [whole, answer].map(({ body }) => JSON.parse(body.toString()));
    return { ...answer, body: Buffer.from(JSON.stringify(lightOf(wholeFile, file, kind))) };
  }

  /** what the drill makes of an address, undefined for what it leaves alone */
  function changeFor(path: string) {
    const isChanged = (address: string) => changes.some((one) => one.path.test(address));
    if (LIGHT_LIST.test(path)) {
      return isChanged(wholeOf(path)) ? changeLight : undefined;
    }
    return isChanged(path) ? changeOnce : undefined;
  }

  async function answerFor(path: string, search: string, request: IncomingMessage) {
    const make = changeFor(path);
    return make ? make(path, search) : ask(path, search, request.headers.range);
  }

  async function serve(request: IncomingMessage, response: ServerResponse) {
    const { pathname, search } = new URL(request.url ?? "/", site);
    const path = numbered(decodeURI(pathname));
    if (path === "/find") {
      const sent = await sizeOf(request);
      const { status, headers, body } = answerFind(new URLSearchParams(search), sent, games);
      response.writeHead(status, headers).end(body);
      return;
    }

    const answer = isInvented(path) ? inventedPicture : await answerFor(path, search, request);
    // the same page comes in two widths, and most files are on all pages
    const isKept = answer.status === 200 && !isPage(answer.headers);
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
