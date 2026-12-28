// Reads the real files of many champions with the model viewer's own code: every .skn, .skl and .anm
// that a champion's skins name, and a .glb of each skin with all its animations, which Khronos's
// validator then judges. Run it after a change to the readers, and when the game changes its files.
//
//   node tooling/model/check-champions.ts                       the base skins of CHAMPIONS
//   node tooling/model/check-champions.ts ahri/7 lux/7          these skins
//   node tooling/model/check-champions.ts --patch pbe --all-skins mel
//   node tooling/model/check-champions.ts --glb out ahri        also saves the .glb files in out/
//
// It asks the live site for at most five files a second, so a champion's skin takes about 15 seconds.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { validateBytes } from "gltf-validator";
import { type Animation, parseAnm } from "../../src/extensions/model/state/anm.ts";
import { type Clip, readClips } from "../../src/extensions/model/state/clips.ts";
import { type GlbSource, writeGlb } from "../../src/extensions/model/state/glb.ts";
import { fitMotion, skinMatrices, worldsAt } from "../../src/extensions/model/state/motion.ts";
import { type BinJson, readSkin, type SkinModel } from "../../src/extensions/model/state/skin.ts";
import { parseSkl, type Skeleton } from "../../src/extensions/model/state/skl.ts";
import { parseSkn } from "../../src/extensions/model/state/skn.ts";

const SITE = "https://raw.communitydragon.org";
const MILLISECONDS_A_REQUEST = 210;
const TRIES = 3;

/** old and new, small and large, with pets and with forms */
const CHAMPIONS = `aatrox ahri akali annie annietibbers aurelionsol azir bard belveth briar camille
  chogath drmundo elise fiddlesticks gnar heimerdinger hwei illaoi irelia jinx kaisa kayn kindred
  ksante leblanc lux mel milio mordekaiser nidalee nunu orianna qiyana reksai rell senna shyvana
  smolder sylas udyr viego yorick yunara yuumi zaahen zoe`.split(/\s+/);

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    patch: { type: "string", default: "latest" },
    "all-skins": { type: "boolean", default: false },
    glb: { type: "string" },
  },
});

/** how often each version of a file was read, and what went wrong */
const versions = new Map<string, number>();
const problems: string[] = [];
let received = 0;
let nextRequest = 0;

/** a file under the patch's game folder; undefined when it is not there */
async function fetchFile(path: string): Promise<ArrayBuffer | undefined> {
  for (let attempt = 1; ; attempt += 1) {
    const start = Math.max(Date.now(), nextRequest);
    nextRequest = start + MILLISECONDS_A_REQUEST;
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, start - Date.now())));
    try {
      const response = await fetch(`${SITE}/${options.patch}/game/${path}`, {
        headers: { "user-agent": "cdragon-dev" },
        signal: AbortSignal.timeout(30_000),
      });
      if (response.status === 404) {
        return undefined;
      }
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const file = await response.arrayBuffer();
      received += file.byteLength;
      return file;
    } catch (error) {
      if (attempt === TRIES) {
        throw error;
      }
    }
  }
}

async function fetchJson(path: string): Promise<BinJson | undefined> {
  const file = await fetchFile(path);
  return file && JSON.parse(new TextDecoder().decode(file));
}

/** reads a file, and notes its version or what is wrong with it */
async function check<T>(path: string, parse: (file: ArrayBuffer) => T): Promise<T | undefined> {
  try {
    const file = await fetchFile(path);
    if (file === undefined) {
      problems.push(`${path}: not there`);
      return undefined;
    }
    const parsed = parse(file);
    const version = versionOf(path, new DataView(file));
    versions.set(version, (versions.get(version) ?? 0) + 1);
    return parsed;
  } catch (error) {
    problems.push(`${path}: ${error}`);
    return undefined;
  }
}

function versionOf(path: string, view: DataView) {
  const magic = Array.from({ length: 8 }, (_, i) => String.fromCharCode(view.getUint8(i))).join("");
  if (path.endsWith(".skn")) {
    return `.skn ${view.getUint16(4, true)}.${view.getUint16(6, true)}`;
  }
  if (magic.startsWith("r3d2")) {
    return `${path.slice(-4)} ${magic} ${view.getUint32(8, true)}`;
  }
  return `.skl current ${view.getUint32(8, true)}`;
}

// ---- one skin ----

async function checkSkin(character: string, number: number) {
  const folder = `data/characters/${character}/`;
  const bin = await fetchJson(`${folder}skins/skin${number}.bin.json`);
  const skin = bin && readSkin(bin);
  if (skin === undefined) {
    problems.push(`${character}/${number}: no skin`);
    return;
  }
  // a patch without skeletons has no animations either: no need to ask for each of them
  const skeletons = await Promise.all(skin.models.map((model) => check(model.skeleton, parseSkl)));
  if (!skeletons.some(Boolean)) {
    return;
  }

  const graph = skin.animations ? await fetchJson(skin.animations) : undefined;
  const clips = graph ? readClips(graph, character).clips : [];

  const files = [...new Set(clips.map(({ file }) => file))];
  const read = await Promise.all(files.map((file) => check(file, parseAnm)));
  const animations = new Map(files.map((file, i) => [file, read[i]]));
  for (const [i, look] of skin.models.entries()) {
    const skeleton = skeletons[i];
    if (skeleton) {
      const name = `${character}_${number}${look.name && `_${look.name}`}`;
      await checkModel(name, { look, skeleton, clips, animations });
    }
  }
  const good = read.filter(Boolean).length;
  const forms = skin.models.length > 1 ? `, ${skin.models.length} forms` : "";
  console.log(`${character}/${number}: ${good} of ${files.length} animations${forms}`);
}

/** what is known of a model before its mesh is read */
interface Checked {
  look: SkinModel;
  skeleton: Skeleton;
  clips: Clip[];
  /** by file; none for a file that could not be read */
  animations: Map<string, Animation | undefined>;
}

/** the mesh on its skeleton, and a .glb of it with all its animations */
async function checkModel(name: string, { look, skeleton, clips, animations }: Checked) {
  const mesh = await check(look.mesh, parseSkn);
  if (mesh === undefined) {
    return;
  }
  if (mesh.influences.some((place, i) => mesh.weights[i] > 0 && !(place in skeleton.influences))) {
    problems.push(`${name}: a vertex follows a joint the skeleton lacks`);
  }
  const motions = clips.flatMap((clip) => {
    const animation = animations.get(clip.file);
    return animation ? [{ name: clip.name, motion: fitMotion(animation, clip, skeleton) }] : [];
  });
  checkMotions(name, motions, skeleton);

  const file = writeGlb({
    name,
    mesh,
    parts: mesh.parts.filter((part) => !look.hidden.has(part.name.toLowerCase())),
    textureOf: () => undefined,
    solid: new Set(),
    skeleton,
    animations: motions,
  });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { issues } = await validateBytes(bytes);
  if (issues.numErrors > 0) {
    // the report's first messages may be hints: 0 is an error
    const first = issues.messages.find(({ severity }) => severity === 0);
    problems.push(
      `${name}.glb: ${issues.numErrors} errors, such as ${first?.code} ${first?.pointer}`,
    );
  }
  if (options.glb) {
    mkdirSync(options.glb, { recursive: true });
    writeFileSync(join(options.glb, `${name}.glb`), bytes);
  }
}

/** every animation moves joints this skeleton has, to places that are numbers */
function checkMotions(name: string, motions: GlbSource["animations"], skeleton: Skeleton) {
  for (const { name: clipName, motion } of motions) {
    const matrices = skinMatrices(skeleton, worldsAt(skeleton, motion, motion.frameTime * 1.5));
    if (!matrices.every(Number.isFinite)) {
      problems.push(`${name} ${clipName}: a joint is nowhere`);
    }
    if (!motion.tracks.some(Boolean)) {
      problems.push(`${name} ${clipName}: moves no joint of the skeleton`);
    }
  }
}

// ---- all of them ----

/** "ahri/7" is one skin; "ahri" the base skin, or every skin */
async function skinsOf(argument: string): Promise<[string, number][]> {
  const [character, number] = argument.split("/");
  if (number !== undefined || !options["all-skins"]) {
    return [[character, Number(number ?? 0)]];
  }
  const listing = await fetch(
    `${SITE}/json/${options.patch}/game/data/characters/${character}/skins/`,
    { headers: { "user-agent": "cdragon-dev" } },
  );
  const files: { name: string }[] = await listing.json();
  return files
    .flatMap(({ name }) => /^skin(\d+)\.bin\.json$/.exec(name)?.[1] ?? [])
    .map((place): [string, number] => [character, Number(place)])
    .sort(([, one], [, other]) => one - other);
}

const started = Date.now();
for (const argument of positionals.length > 0 ? positionals : CHAMPIONS) {
  for (const [character, number] of await skinsOf(argument)) {
    await checkSkin(character, number);
  }
}

console.log(`\n${Math.round((Date.now() - started) / 1000)} s, ${(received / 1e6).toFixed(0)} MB`);
for (const [version, count] of [...versions].sort()) {
  console.log(`${String(count).padStart(6)}  ${version}`);
}
console.log(problems.length > 0 ? `\n${problems.length} problems:` : "\nno problems");
for (const problem of problems) {
  console.log(`  ${problem}`);
}
process.exitCode = problems.length > 0 ? 1 : 0;
