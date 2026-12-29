// What the page shows, and its address: ?view=changes for a patch, &champion=ahri for everything patches
// did to a champion, &build=2026-12-18 for one build of the test server, &files=game/assets for a folder
// of changed files.

/** what the visitor picked */
export interface Picks {
  /** a champion's name in the files, "" for the patch */
  champion: string;
  /** a build of the test server, "" for all of the patch */
  build: string;
  /** the folder of the changed files that is open, "" for the top */
  files: string;
}

/** the picks in the page's address */
export function picksInAddress(): Picks {
  const params = new URLSearchParams(location.search);
  return {
    champion: (params.get("champion") ?? "").toLowerCase(),
    build: params.get("build") ?? "",
    files: params.get("files") ?? "",
  };
}

/** the address of the picks on this page's folder, without the site */
export function addressOf({ champion, build, files }: Partial<Picks>) {
  const params = new URLSearchParams({ view: "changes" });
  if (champion) {
    params.set("champion", champion);
  } else {
    if (build) {
      params.set("build", build);
    }
    if (files) {
      params.set("files", files);
    }
  }
  // a folder reads better with its slashes
  return `?${params.toString().replaceAll("%2F", "/")}`;
}
