// Whether the window is as narrow as a phone's, for what styles alone cannot do: how many things fit side by side.
import { useEffect, useState } from "preact/hooks";

/** the same as in the styles */
const query = matchMedia("(max-width: 640px)");

export function useNarrow() {
  const [isNarrow, setNarrow] = useState(query.matches);
  useEffect(() => {
    const ended = new AbortController();
    query.addEventListener("change", () => setNarrow(query.matches), { signal: ended.signal });
    return () => ended.abort();
  }, []);
  return isNarrow;
}
