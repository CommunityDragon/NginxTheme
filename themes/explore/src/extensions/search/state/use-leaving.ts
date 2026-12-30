// The hook behind the palette's two waits: leaving for another page, and a slow start.
import { useEffect, useState } from "preact/hooks";

/** reading the saved index takes a moment; past this, the palette says so */
const SLOW_LOAD_MS = 350;

/** going: another explore page is on its way to replace this one (the palette stays up, with a
 *  busy bar, until it does); slow: loading has taken longer than a moment */
export function useLeaving(loading: boolean) {
  const [going, setGoing] = useState(false);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!loading) {
      return;
    }
    const timer = setTimeout(() => setSlow(true), SLOW_LOAD_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [loading]);
  return { going, setGoing, slow };
}
