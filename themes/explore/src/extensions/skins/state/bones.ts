// Whether a patch has the bones of a skin's model: without them it cannot be moved, and has no animations. Our files
// of most older patches have none, so the skin's own folder is asked, which knows it for each patch.
import { askService } from "../../../lib/service.ts";
import { serviceUrl } from "../../../lib/service-url.ts";

/** undefined when the folder does not say: the model of a form can be in another one */
export function bonesAmong(names: string[]): boolean | undefined {
  const has = (ending: string) => names.some((name) => name.toLowerCase().endsWith(ending));
  if (has(".skl")) {
    return true;
  }
  return has(".skn") ? false : undefined;
}

/** `folder` is below the patch's own, as the lists have it: "game/assets/characters/ahri/skins/skin27/" */
export async function hasBones(version: string, folder: string, stopped: AbortSignal) {
  const files = await askService<{ name: string }[]>(
    serviceUrl("json", `/${version}/${folder}`),
    stopped,
  );
  return bonesAmong(files.map(({ name }) => name));
}
