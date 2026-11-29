// The lists of games in raw's pages, made from shared/games/ (shared/tooling/games.ts). A line
//   <!-- games: button -->  the nav's games button: the main game's badge and names
//   <!-- games: menu -->    the games menu: every game, the main one with its versions line
//                           (scripts/page/nav/games-menu.ts fills it in)
//   <!-- games: footer -->  the footer's links to every game
// alone in a page or a part is replaced by its list, at its indentation. Raw is the main game's
// site, so that game links to raw's home and every other one to its live pages on explore.
import { dirname, join, relative, sep } from "node:path";
import type { Plugin } from "vite";
import { type GameFolder, readGames } from "../../../../shared/tooling/games.ts";

const EXPLORE = "https://explore.communitydragon.org";
const MARKER = /^([ \t]*)<!-- games: ([\w-]+) -->[ \t]*$/gm;

/** a game's badge as the page refers to it */
type BadgeUrl = (game: GameFolder) => string;

const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, (c) => `&${{ "&": "amp", "<": "lt", ">": "gt", '"': "quot" }[c]};`);

const link = (game: GameFolder) =>
  game.game.main ? "/" : `${EXPLORE}/${game.id}/${game.game.channels[0]}/`;

/** each list's lines, by the name in its marker */
const LISTS: Record<string, (games: GameFolder[], badge: BadgeUrl) => string[]> = {
  button(games, badge) {
    const main = games.find((game) => game.game.main) as GameFolder;
    return [
      `<img class="game-icon" src="${badge(main)}" width="26" height="26" alt="">`,
      `<span class="site-nav__game-name-full">${escapeHtml(main.name)}</span>`,
      `<span class="site-nav__game-name-short">${escapeHtml(main.short)}</span>`,
    ];
  },
  menu: (games, badge) =>
    games.flatMap((game) => {
      const below = game.game.main
        ? `<small id="game-menu-${game.id}-versions" class="game-versions"><span>Latest</span> · <span>PBE</span></small>`
        : "<small>Live</small>";
      return [
        game.game.main
          ? '<a href="/" class="is-selected" aria-current="page">'
          : `<a href="${link(game)}">`,
        `  <img class="game-icon" src="${badge(game)}" width="34" height="34" alt="">`,
        `  <span class="dropdown__item-text">${escapeHtml(game.name)}${below}</span>`,
        "</a>",
      ];
    }),
  footer: (games, badge) =>
    games.flatMap((game) => [
      `<a href="${link(game)}">`,
      `  <img class="game-icon" src="${badge(game)}" width="20" height="20" loading="lazy" alt="">`,
      `  <span>${escapeHtml(game.name)}</span>`,
      "</a>",
    ]),
};

/** Fills in every games marker. After pages(), so the parts are in the page by then. */
export function games(): Plugin {
  return {
    name: "raw:games",
    transformIndexHtml: {
      order: "pre",
      async handler(html, { filename, server }) {
        if (!html.includes("<!-- games:")) return html;
        const list = await readGames();
        // The build resolves a path relative to the page; the dev server serves any file of the
        // repository under /@fs/.
        const badge: BadgeUrl = (game) => {
          const file = join(game.dir, "badge.webp");
          if (server) return `/@fs/${file.split(sep).join("/").replace(/^\//, "")}`;
          return relative(dirname(filename), file).split(sep).join("/");
        };
        return html.replace(MARKER, (_line, indent: string, name: string) => {
          const lines = LISTS[name];
          if (!lines) throw new Error(`${filename}: no list of games called "${name}"`);
          return lines(list, badge)
            .map((line) => indent + line)
            .join("\n");
        });
      },
    },
  };
}
