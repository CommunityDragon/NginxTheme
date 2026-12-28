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

/** how long the tabs of the others may take, once the tab the visitor used last is there */
const TOGETHER_MS = 400;

/** Whether the tabs of this place may show. Not one by one: the visitor would first see another
 *  extension than their own tab, and the tabs would push each other aside. */
export function useTogether(place: PlaceName, lastTab: string, isWaiting: boolean) {
  const [isTime, setTime] = useState(false);
  const mine = sessions.value.filter((session) => session.entry.id === lastTab);
  const hasMain = (mine.length > 0 ? mine : sessions.value).some(
    (session) => session.treeOf(place).value !== undefined,
  );
  useEffect(() => {
    if (!hasMain) {
      return;
    }
    const timer = setTimeout(() => setTime(true), TOGETHER_MS);
    return () => clearTimeout(timer);
  }, [hasMain]);
  return isTime || !isWaiting;
}
