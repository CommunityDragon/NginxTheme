// The number of the patch that the test server has. On a first visit none is stored yet: the page asks for it
// together with the list, which is far larger, so that the heading has it from the start.
import { signal } from "@preact/signals";
import { currentVersion } from "../../../lib/stored-versions.ts";

const TEST_SERVER = "lol/pbe";

const numberIn = (version: string) => version.match(/^\d+\.\d+/)?.[0] ?? "";

/** "17.1", "" while it is not known; `version` is the one of the page */
export function createComingPatch(CD: CDGlobal, version: string, ended: AbortSignal) {
  const number = signal(numberIn(currentVersion(CD, TEST_SERVER)));
  if (version === TEST_SERVER && number.peek() === "") {
    fetch(`/${TEST_SERVER}/content-metadata.json`, { signal: ended })
      .then((response) => response.json() as Promise<{ version: string }>)
      .then((file) => {
        number.value = numberIn(file.version);
      })
      .catch(() => undefined); // without a number the heading says "soon"
  }
  return number;
}
