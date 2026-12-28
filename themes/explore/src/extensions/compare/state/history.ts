// The patches that touched a file, from the server's lists of every patch (League only): the address is
// /changes/lol/files/<path>. A file that was moved is followed to its old names.
import { compareUrl } from "../../../lib/compare-url";
import { askService } from "../../../lib/service";

/** the game whose patches the server compares */
export const GAME = "lol";

/** what a patch did to the file, as the server writes it */
interface FileChange {
  patch: string;
  fate: "added" | "changed" | "moved" | "removed";
  /** where a moved file was, or where it went */
  from?: string;
  to?: string;
}

export interface Touch extends FileChange {
  /** the comparison of the file in that patch with the one before */
  href: string;
}

export interface FileHistory {
  /** the oldest patch that was looked at */
  since: string;
  /** newest first */
  touches: Touch[];
}

/** the history of a file by its path in a patch ("game/data/characters/ahri/ahri.bin"); undefined for the
 *  games without one, and when the server has no answer: the page is fine without */
export async function historyOf(
  game: string,
  path: string,
  signal: AbortSignal,
): Promise<FileHistory | undefined> {
  if (game !== GAME) {
    return;
  }
  const { since, patches } = await askService<{ since: string; patches: FileChange[] }>(
    `/changes/${GAME}/files/${path}`,
    signal,
  );
  return { since, touches: touchesOf(path, patches) };
}

/** each change with its address, which has the name the file had in that patch */
function touchesOf(path: string, changes: FileChange[]): Touch[] {
  let name = path;
  return changes.map((change) => {
    const nameStart = name.lastIndexOf("/") + 1;
    const folder = `/${GAME}/${change.patch}/${name.slice(0, nameStart)}`;
    const href = compareUrl(folder, { file: decodeURIComponent(name.slice(nameStart)) });
    name = change.from ?? name;
    return { ...change, href };
  });
}
