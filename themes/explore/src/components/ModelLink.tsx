// The way from the page of a thing to its 3D model (extensions/models), for things of which not all have one.
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { hasModels, listedModel, modelPageUrl, ownModel } from "../lib/models-url";

/** ModelLink's props */
export interface ModelLinkProps {
  /** "val/latest" */
  version: string;
  /** the thing's, none while its list is on its way */
  id: string | undefined;
  /** its model has a key of its own, which the list of all models says */
  isListed?: boolean;
  text: string;
}

/** has its place until it is known that there is no model, so nothing beside it moves for all that have one */
export const ModelLink: FunctionComponent<ModelLinkProps> = ({ version, id, isListed, text }) => {
  const [answer, setAnswer] = useState<{ id: string; key: string | undefined }>();
  const canHave = hasModels(version);

  useEffect(() => {
    if (!canHave || !id) {
      return;
    }
    let isCurrent = true;
    const find = isListed ? listedModel : ownModel;
    find(version, id).then((key) => {
      if (isCurrent) {
        setAnswer({ id, key });
      }
    });
    return () => {
      isCurrent = false;
    };
  }, [canHave, version, id, isListed]);

  const isKnown = id !== undefined && answer?.id === id;
  const key = isKnown ? answer.key : undefined;
  if (!canHave || (isKnown && !key)) {
    return null;
  }
  return (
    <a
      class="chip"
      href={key && modelPageUrl(version, key)}
      style={{ visibility: isKnown ? undefined : "hidden" }}
    >
      {text}
    </a>
  );
};

if (import.meta.env.MODE === "development") {
  ModelLink.displayName = "ModelLink";
}
