// What patches changed about a thing, the last part of its page. Its history is asked for when somebody comes near the
// end of the page, and only a thing that has one needs what draws it (ChangeHistory). One without says nothing, and as
// nothing comes after this part, nothing moves when it is there.
import type { FunctionComponent } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { Moment } from "../lib/changes/files";
import { historyUpTo } from "../lib/changes/moments";
import type { HistoryOf } from "../lib/changes/own-names";
import { watchSight } from "../lib/watch-sight";
import type { ChangeHistoryProps } from "./ChangeHistory";

/** ThingChanges' props */
export interface ThingChangesProps {
  /** "tft", for a patch of League too in which that game was a part of it */
  game: string;
  /** the folder of the version that the page is about: "lol/12.4" */
  folder: string;
  /** where the thing's history is: "cards/06bc042" (placeOf in lib/changes/files) */
  place: string;
  /** what stands over it, "What changed" without one */
  title?: string;
}

/** the history, and what draws it */
interface Found {
  moments: Moment[];
  Drawn: FunctionComponent<ChangeHistoryProps>;
}

/** so far below the window it is asked for already */
const AHEAD = 700;

/** a visitor who turned the page of changes off reads nothing of them here either */
export const ThingChanges: FunctionComponent<ThingChangesProps> = (props) =>
  window.CD.disabledExtensions.changes ? null : <WhenNear {...props} />;

if (import.meta.env.MODE === "development") {
  ThingChanges.displayName = "ThingChanges";
}

function WhenNear({ game, folder, place, title }: ThingChangesProps) {
  const box = useRef<HTMLDivElement>(null);
  const [isNear, setNear] = useState(false);
  const [found, setFound] = useState<Found>();
  const [, version] = folder.split("/");

  useEffect(() => {
    const target = box.current;
    if (!target || isNear) {
      return undefined;
    }
    const look = () => {
      const { top, width } = target.getBoundingClientRect();
      setNear(width > 0 && top < window.innerHeight + AHEAD);
    };
    look();
    // the page around it grows and shrinks with what loads above
    return watchSight(target.parentElement ?? target, look);
  }, [isNear]);

  useEffect(() => {
    const ended = new AbortController();
    setFound(undefined);
    if (isNear) {
      // a page that cannot ask for it has said all it knows
      findHistory({ game, version, place }, ended.signal).then(setFound, () => {});
    }
    return () => ended.abort();
  }, [isNear, game, version, place]);

  return (
    <div ref={box}>
      {found && (
        <found.Drawn
          game={game}
          version={version}
          place={place}
          title={title}
          moments={found.moments}
        />
      )}
    </div>
  );
}

async function findHistory(thing: HistoryOf, signal: AbortSignal): Promise<Found | undefined> {
  const moments = await historyUpTo(thing, signal);
  if (moments.length === 0) {
    return undefined;
  }
  const { ChangeHistory } = await import("./ChangeHistory");
  return signal.aborted ? undefined : { moments, Drawn: ChangeHistory };
}
