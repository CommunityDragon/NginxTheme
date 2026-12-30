// Looks for a skin's effects in the files that all skins of a character share. Those have up to 18 MB of text, which
// would fill the memory of the page and keep it busy for as long as it takes to go through them.
import { collectDefinitions } from "../../lib/character/definitions.ts";
import { startDownloads } from "../../lib/scene/downloads.ts";
import type { DefinitionsReply, DefinitionsRequest } from "./protocol.ts";

const downloads = startDownloads(new AbortController().signal, () => {});

addEventListener("message", ({ data }: MessageEvent<DefinitionsRequest>) => {
  // the page only hears of a promise that failed when it is reported
  answer(data).catch(reportError);
});

async function answer({ folder, wanted }: DefinitionsRequest) {
  const found = await collectDefinitions(folder, wanted, downloads);
  postMessage([...found] satisfies DefinitionsReply);
}
