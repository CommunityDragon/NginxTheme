// Where a version has the pictures that a model wears. The makers' names of the folders are not the game's ("Wushu" is
// Jett), so nobody finds them by looking. A model says where its pictures are in the game: "/Game/Characters/Wushu/S0/
// Models/Wushu_Body_DF". The files lie at nearly the same place, in lower case.

/** the files that a game comes with have a folder of this name */
const OWN = "game";
/** and those that were added to it later are here, each part in a folder of its own */
const ADDED = "plugins/gamefeatures";

/** the folder that more than half of the pictures are in, as deep as possible; undefined when there is none */
export function folderOfMost(pictures: string[]) {
  const counts = new Map<string, number>();
  for (const picture of pictures) {
    const steps = picture.toLowerCase().split("/");
    // every folder on the way to it, but not the start before the first "/"
    for (let depth = 2; depth < steps.length; depth += 1) {
      const folder = steps.slice(0, depth).join("/");
      counts.set(folder, (counts.get(folder) ?? 0) + 1);
    }
  }
  return [...counts]
    .filter(([, count]) => count * 2 > pictures.length)
    .map(([folder]) => folder)
    .sort((one, other) => other.length - one.length)[0];
}

/** Where a folder of the game may be among a version's files, the likeliest place first. `project` is what the makers
 *  call the game there; without one the folder is where it says */
export function placesOf(folder: string, project: string | undefined): string[] {
  if (!project) {
    return [`${folder}/`];
  }
  const [part, ...rest] = folder.split("/").filter(Boolean);
  const inside = ["content", ...rest, ""].join("/");
  if (part === OWN) {
    return [`${project}/${inside}`];
  }
  const plain = `${project}/${ADDED}/${part}/${inside}`;
  // what belongs to a fighter lies in a folder with their name: "champ_ahri_arcade" in "champions/ahri"
  const [kind, owner] = part.split("_");
  const owned = `${project}/${ADDED}/${kind}ions/${owner}/${part}/${inside}`;
  return kind === "champ" ? [owned, plain] : [plain];
}

/** the address of the folder with most of a model's pictures, once a version is known to have it */
export async function findTextures(
  version: string,
  { pictures, project }: { pictures: string[]; project: string | undefined },
  stopped: AbortSignal,
) {
  const folder = folderOfMost(pictures);
  for (const place of folder ? placesOf(folder, project) : []) {
    const address = `/${version}/${place}`;
    const { ok } = await fetch(address, { method: "HEAD", signal: stopped });
    if (ok) {
      return address;
    }
  }
  return undefined;
}
