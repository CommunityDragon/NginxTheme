// The way from the page of a thing to its 3D model (extensions/models), for things of which not all have one.
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { hasModel, hasModels, modelPageUrl } from "../lib/models-url";

/** ModelLink's props */
export interface ModelLinkProps {
  /** "val/latest" */
  version: string;
  /** the thing's, none while its list is on its way */
  id: string | undefined;
  text: string;
}

/** has its place until it is known that there is no model, so nothing beside it moves for all that have one */
export const ModelLink: FunctionComponent<ModelLinkProps> = ({ version, id, text }) => {
  const [answer, setAnswer] = useState<{ id: string; isThere: boolean }>();
  const canHave = hasModels(version);

  useEffect(() => {
    if (!canHave || !id) {
      return;
    }
    let isCurrent = true;
    hasModel(version, id).then((isThere) => {
      if (isCurrent) {
        setAnswer({ id, isThere });
      }
    });
    return () => {
      isCurrent = false;
    };
  }, [canHave, version, id]);

  const isKnown = id !== undefined && answer?.id === id;
  if (!canHave || (isKnown && !answer.isThere)) {
    return null;
  }
  return (
    <a
      class="chip"
      href={id && modelPageUrl(version, id)}
      style={{ visibility: isKnown ? undefined : "hidden" }}
    >
      {text}
    </a>
  );
};

if (import.meta.env.MODE === "development") {
  ModelLink.displayName = "ModelLink";
}
