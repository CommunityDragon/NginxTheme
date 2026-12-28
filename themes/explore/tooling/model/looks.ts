// Which of the game's shaders the newest skin of every champion uses, how many parts wear each, and which
// of them the viewer has no look for (src/extensions/model/state/materials/looks.ts). Run it when the game
// has new skins, to see what is worth adding.
//
//   node tooling/model/looks.ts                 asks the live site, at most five files a second
//   node tooling/model/looks.ts --patch pbe
//   node tooling/model/looks.ts --page out.html writes a page that compiles every look, to open in a browser
import { writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { LOOKS } from "../../src/extensions/model/state/materials/looks.ts";
import { fragmentOf } from "../../src/extensions/model/state/materials/shader.ts";
import { type BinJson, readSkin } from "../../src/extensions/model/state/skin.ts";

const SITE = "https://raw.communitydragon.org";
const MILLISECONDS_A_REQUEST = 210;
/** a skin's id is its champion's number and its own, three digits */
const SKINS_A_CHAMPION = 1000;

const { values: options } = parseArgs({
  options: { patch: { type: "string", default: "latest" }, page: { type: "string" } },
});

if (options.page === undefined) {
  await listShaders();
} else {
  writeFileSync(options.page, compilePage());
}

async function listShaders() {
  const parts = new Map<string, string[]>();
  const skins = await newestSkins();
  const work = skins.map(async ({ character, number }, turn) => {
    await new Promise((resolve) => setTimeout(resolve, turn * MILLISECONDS_A_REQUEST));
    const bin = await fetchJson<BinJson>(
      `game/data/characters/${character}/skins/skin${number}.bin.json`,
    );
    const [model] = (bin && readSkin(bin)?.models) ?? [];
    for (const [part, { shader }] of model?.materials ?? []) {
      parts.set(shader, [...(parts.get(shader) ?? []), `${character}/${number} ${part}`]);
    }
  });
  await Promise.all(work);

  const byUse = [...parts].sort(([, one], [, other]) => other.length - one.length);
  for (const [shader, wearers] of byUse) {
    const mark = shader in LOOKS ? " " : "-";
    console.log(mark, String(wearers.length).padStart(4), shader.padEnd(44), wearers[0]);
  }
  console.log(`\n${skins.length} skins. A - has no look: it is drawn with its main texture.`);
}

async function newestSkins() {
  const data = "plugins/rcp-be-lol-game-data/global/default/v1";
  const [champions, skins] = await Promise.all([
    fetchJson<{ id: number; alias: string }[]>(`${data}/champion-summary.json`),
    fetchJson<Record<string, unknown>>(`${data}/skins.json`),
  ]);
  const ids = Object.keys(skins ?? {}).map(Number);
  return (champions ?? [])
    .filter(({ id }) => id > 0)
    .map(({ id, alias }) => {
      const own = ids.filter((skin) => Math.floor(skin / SKINS_A_CHAMPION) === id);
      return { character: alias.toLowerCase(), number: Math.max(0, ...own) % SKINS_A_CHAMPION };
    });
}

async function fetchJson<T>(path: string): Promise<T | undefined> {
  const response = await fetch(`${SITE}/${options.patch}/${path}`, {
    headers: { "user-agent": "cdragon-dev" },
  });
  return response.ok ? ((await response.json()) as T) : undefined;
}

/** every look with all of its switches on, and with all of them off */
function compilePage() {
  const shaders = Object.entries(LOOKS).flatMap(([shader, look]) =>
    [true, false].map((isOn) => {
      const names = [...(look.switches ?? []), ...Object.values(look.textures)];
      const code = fragmentOf(look, {
        shader,
        textures: new Map(Object.keys(look.textures).map((name) => [name, "picture.png"])),
        values: new Map(),
        switches: new Map(names.map((name) => [name, isOn])),
        isTwoSided: false,
      });
      return { name: `${shader}, ${isOn ? "on" : "off"}`, code };
    }),
  );
  return `<!doctype html><title>Looks</title><pre></pre><script>
const gl = document.createElement("canvas").getContext("webgl2");
const lines = ${JSON.stringify(shaders).replaceAll("<", "\\u003c")}.map(({ name, code }) => {
  const shader = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(shader, "#version 300 es\\n" + code);
  gl.compileShader(shader);
  return name + ": " + (gl.getShaderInfoLog(shader) || "fine");
});
document.querySelector("pre").textContent = lines.join("\\n");
</script>`;
}
