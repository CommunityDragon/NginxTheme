// The hook that talks to the search worker: queries go out, results and the load status come back.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { FromWorker, LoadStatus } from "../../../workers/search/protocol";
import { connect, listen, send, statusOf } from "./link";
import { stemsOf } from "./paths";
import { nextShownResults, type Sent } from "./results";
import { session } from "./session";
import type { ShownResults } from "./types";

/** What the field and scope ask, and what the worker answers: opens the worker link for the patch,
 *  sends the query on every change, keeps the results (and the worker's load status) as state.
 *  `onStop` runs when the link is dropped (patch change, close). */
export function useResults(
  opts: { patch: string; query?: string },
  ask: {
    query: string;
    scope: "dir" | "all";
    /** the folder searched ("" = the whole patch) */
    folder: string;
    prefix: string;
    limit: number;
  },
  onStop: () => void,
) {
  const { query, scope, folder: searchedFolder, prefix, limit } = ask;
  const [loadStatus, setLoadStatus] = useState<LoadStatus | null>(() => statusOf(opts.patch));
  const [results, setResults] = useState<ShownResults | null>(() =>
    session.results &&
    session.results.query === session.query &&
    session.results.folder === searchedFolder
      ? session.results
      : null,
  );
  const queryId = useRef(0);
  const sent = useRef<Sent>({ query: "", folder: "", limit: 0 });
  /** path of the row the user chose (not the first row, which is just the default) */
  const chosenPath = useRef("");

  useEffect(() => {
    const onMessage = (message: FromWorker) => {
      if (message.type === "status") {
        if (message.status.patch === opts.patch) setLoadStatus(message.status);
        return;
      }
      if (message.id !== queryId.current) return;
      const question = sent.current;
      setResults((shown) => {
        const next = nextShownResults(shown, message, question, chosenPath.current);
        session.results = next;
        return next;
      });
    };
    const stop = listen(onMessage);
    connect(opts.patch);
    return () => {
      stop();
      onStop();
    };
  }, [opts.patch]);

  // the 404 page's missing name, when it matches nothing: shorter forms of it are searched instead
  // (shorterForm), while the field keeps what was asked
  const stems = useMemo(() => (opts.query ? stemsOf(opts.query) : []), [opts.query]);
  const [shorterForm, setShorterForm] = useState("");
  const searchedText = opts.query && query === opts.query && shorterForm ? shorterForm : query;
  useEffect(() => {
    const id = ++queryId.current;
    sent.current = { query: searchedText, folder: searchedFolder, limit };
    session.query = query;
    if (prefix) session.scope = scope;
    send({ type: "query", id, text: searchedText, scope: searchedFolder, limit });
    if (!searchedText.trim()) setResults(null);
  }, [query, searchedText, searchedFolder, limit, opts.patch]);

  return {
    loadStatus,
    results,
    searchedText,
    stems,
    shorterForm,
    setShorterForm,
    chosenPath,
  };
}
