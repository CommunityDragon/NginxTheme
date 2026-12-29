// What stands before a result's name: its icon, and over it the picture itself for an image.
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { smallPicture } from "../../../lib/small-picture";
import type { Row } from "../state/types";
import { PaletteIcon } from "./PaletteIcon";

/** results come and go with every letter typed: only a row that stays this long asks for its picture */
const STAYS_MS = 200;

/** RowPicture's props */
export interface RowPictureProps {
  /** the result, recent search or opened file it belongs to */
  row: Row;
}

/** a row's icon or picture; both take the same room, so nothing moves when the picture is there */
export const RowPicture: FunctionComponent<RowPictureProps> = ({ row }) => {
  const url = smallPicture(row.picture ?? row.url, 80);
  const [hasStayed, setHasStayed] = useState(false);
  const [state, setState] = useState<"waiting" | "shown" | "failed">("waiting");

  useEffect(() => {
    if (url === "") {
      return;
    }
    const timer = setTimeout(() => setHasStayed(true), STAYS_MS);
    return () => clearTimeout(timer);
  }, [url]);

  return (
    <span class="search-result__picture">
      <PaletteIcon name={row.icon} />
      {url && hasStayed && state !== "failed" ? (
        <img
          class={[row.look, state === "shown" && "is-shown"].filter(Boolean).join(" ")}
          src={url}
          alt=""
          loading="lazy"
          decoding="async"
          onLoad={() => setState("shown")}
          onError={() => setState("failed")}
        />
      ) : null}
    </span>
  );
};

if (import.meta.env.MODE === "development") {
  RowPicture.displayName = "RowPicture";
}
