import { useEffect, useState } from "preact/hooks";
import type { PlaceName } from "../sandbox/protocol";
import { sessions } from "../sandbox/running";

/** how long the room of last time is kept for extensions that have not drawn yet */
const WAIT_MS = 6000;

/** whether some of the extensions that draw in this place have yet to do so; for a while at most */
export function useWait(place: PlaceName) {
  const [isLate, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), WAIT_MS);
    return () => clearTimeout(timer);
  }, []);
  const isIncomplete = sessions.value.some(
    (session) => session.entry.places.includes(place) && session.treeOf(place).value === undefined,
  );
  return isIncomplete && !isLate;
}
