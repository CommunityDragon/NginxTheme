// The hook behind what the palette asks: the field's text, the scope and how many results.
import { useState } from "preact/hooks";
import { session } from "./session";

/** results asked for first, and again for each new text */
const FIRST_RESULTS = 50;
/** results "Show more" (or ArrowDown on the last row) adds */
const MORE_RESULTS = 100;
/** no more results are asked for past this many */
const MOST_RESULTS = 1000;

/** What the palette asks the worker: the field's text and the scope (as the last open left them),
 *  and how many results. */
export function useQuery() {
  const [query, setQuery] = useState(session.query);
  const [scope, setScope] = useState<"dir" | "all">(session.scope ?? "dir");
  const [limit, setLimit] = useState(FIRST_RESULTS);
  return {
    query,
    scope,
    setScope,
    limit,
    /** more results may still be asked for */
    canAskMore: limit < MOST_RESULTS,
    /** a new text in the field (typed, or a recent search put back): the first results again */
    askFor(text: string) {
      setQuery(text);
      setLimit(FIRST_RESULTS);
    },
    /** asks for more results */
    askMore() {
      setLimit((previous) => previous + MORE_RESULTS);
    },
  };
}
