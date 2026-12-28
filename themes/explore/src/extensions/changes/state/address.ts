// What the page shows, and its address: ?view=changes for a patch, ?view=changes&champion=ahri for
// everything patches did to a champion, ?view=changes&files=game/assets for a folder of changed files.

/** what the visitor picked */
export interface Picks {
  /** a champion's name in the files, "" for the patch */
  champion: string;
  /** the folder of the changed files that is open, "" for the top */
  files: string;
}

/** the picks in the page's address */
export function picksInAddress(): Picks {
  const params = new URLSearchParams(location.search);
  return {
    champion: (params.get("champion") ?? "").toLowerCase(),
    files: params.get("files") ?? "",
  };
}

/** the address of the picks on this page's folder, without the site */
export function addressOf({ champion, files }: Partial<Picks>) {
  const params = new URLSearchParams({ view: "changes" });
  if (champion) {
    params.set("champion", champion);
  } else if (files) {
    params.set("files", files);
  }
  // a folder reads better with its slashes
  return `?${params.toString().replaceAll("%2F", "/")}`;
}
