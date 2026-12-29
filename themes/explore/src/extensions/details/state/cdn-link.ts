// The short links of a folder's files on cdn.communitydragon.org. The CDN itself says which of its
// links lead to a file (/links/<game>/<version>/<path>), so no file name is taken apart here.
import type { Route } from "../../../api";
import { askService } from "../../../lib/service.ts";

const HOSTS = {
  global: "https://cdn.communitydragon.org",
  cn: "https://cdn.communitydragon.cn",
};

/** the kinds of files (lib/rows.ts) that can have a short link */
const KINDS = new Set(["image", "audio", "video"]);
/** the 3D models of Teamfight Tactics can have one too */
const TFT_MODELS = "cdragon/models/";

export type CdnLinks = ReturnType<typeof cdnLinks>;

/** where the files are, and when to stop asking */
interface CdnLinksOptions {
  route: Pick<Route, "patch" | "prefix">;
  edition: "cn" | "global";
  /** aborted when the extension turns off */
  signal: AbortSignal;
}

/** the short links of the files in the route's folder; each file is asked for once */
export function cdnLinks({ route: { patch, prefix }, edition, signal }: CdnLinksOptions) {
  const known = new Map<string, string>();

  return {
    /** whether a file of this kind can have a short link */
    canHave(name: string, kind: string) {
      const isModel = patch.startsWith("tft/") && prefix === TFT_MODELS && /\.glb$/i.test(name);
      return patch !== "" && (KINDS.has(kind) || isModel);
    },

    /** the file's short link; "" when it has none, or when the CDN has not said so yet */
    linkOf: (name: string) => known.get(name) ?? "",

    /** asks the CDN about a file it has not told about. It may not answer: then the file has no link
     *  for now, and is asked for again when it is selected again */
    async ask(name: string) {
      if (known.has(name)) {
        return;
      }
      const path = `${patch}/${prefix}${name}`.split("/").map(encodeURIComponent).join("/");
      try {
        const answer = await askService<{ links: string[] }>(
          `${HOSTS[edition]}/links/${path}`,
          signal,
        );
        known.set(name, answer.links[0] ?? "");
      } catch {}
    },
  };
}
