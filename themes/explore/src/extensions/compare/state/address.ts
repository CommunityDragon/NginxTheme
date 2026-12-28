// Which file the page compares and with which patch: ?view=compare&file=ahri.bin.json&with=16.23 on the
// folder of the newer version (lib/compare-url.ts writes it).

export interface Picks {
  /** the file's name in this folder */
  file: string;
  /** the patch it is compared with, "" for the one before */
  before: string;
}

/** the picks in the page's address */
export function picksInAddress(): Picks {
  const params = new URLSearchParams(location.search);
  return { file: params.get("file") ?? "", before: params.get("with") ?? "" };
}
