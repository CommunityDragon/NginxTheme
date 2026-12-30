// What a machine gets that cannot hold a whole map: its minimap, and the finished .glb of it for a program or a
// machine that can. Older patches have neither.
import type { Finished } from "./saved.ts";

export interface Instead {
  /** the address of a picture, "" for none */
  picture: string;
  /** the address of the .glb, "" for none */
  file: string;
}

interface InfoJson {
  maps?: { key: string; versions: { version: string; minimaps: { picture: string }[] }[] }[];
}

export async function whatElse(root: string, id: string): Promise<Instead> {
  const [folder, version] = id.split("/");
  const [info, finished] = await Promise.all([
    read<InfoJson>(`${root}cdragon/maps/en_us.json`),
    read<Finished>(`${root}cdragon/models/maps.json`),
  ]);
  const minimap = info?.maps
    ?.find(({ key }) => key === folder)
    ?.versions.find((candidate) => candidate.version === version)?.minimaps[0];
  const isMade = finished?.maps.some(({ key }) => key === id);
  return {
    picture: minimap ? root + minimap.picture : "",
    file: isMade ? `${root}cdragon/models/maps/${id}.glb` : "",
  };
}

/** undefined for a file that is not there */
async function read<Json>(url: string): Promise<Json | undefined> {
  const response = await fetch(url).catch(() => undefined);
  return response?.ok ? response.json().catch(() => undefined) : undefined;
}
