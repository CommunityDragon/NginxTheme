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
    /** the text in the field */
    query: string;
    /** what is searched for it: the same, but for a pasted link or path */
    asked: string;
    scope: "dir" | "all";
    /** the folder searched ("" = the whole patch) */
    folder: string;
    prefix: string;
    limit: number;
  },
  onStop: () => void,
) {
  const { query, asked, scope, folder: searchedFolder, prefix, limit } = ask;
  const [loadStatus, setLoadStatus] = useState<LoadStatus | null>(() => statusOf(opts.patch));
  const [results, setResults] = useState(() => keptResults(searchedFolder));
  const queryId = useRef(0);
  const sent = useRef<Sent>({ query: "", folder: "", limit: 0 });
  /** path of the row the user chose (not the first row, which is just the default) */
  const chosenPath = useRef("");

  useEffect(() => {
    const onMessage = (message: FromWorker) => {
      if (message.type === "status") {
        if (message.status.patch === opts.patch) {
          setLoadStatus(message.status);
        }
        return;
      }
      if (message.id !== queryId.current) {
        return;
      }
      const question = sent.current;
      setResults((shown) => {
        const placing = { sent: question, chosenPath: chosenPath.current };
        const next = nextShownResults(shown, message, placing);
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
  const isMissingName = query !== "" && query === opts.query;
  const searchedText = isMissingName && shorterForm !== "" ? shorterForm : asked;
  useEffect(() => {
    queryId.current += 1;
    const id = queryId.current;
    sent.current = { query: searchedText, folder: searchedFolder, limit };
    session.query = query;
    if (prefix !== "") {
      session.scope = scope;
    }
    send({ type: "query", id, text: searchedText, scope: searchedFolder, limit });
    if (searchedText.trim() === "") {
      setResults(null);
    }
  }, [query, searchedText, searchedFolder, limit, opts.patch]);

  return {
    loadStatus,
    results,
    searchedText,
    /** the shorter form of the missing name to try after the one searched ("" for none) */
    shorterFormAfter: isMissingName ? (stems[stems.indexOf(shorterForm) + 1] ?? "") : "",
    setShorterForm,
    chosenPath,
  };
}

/** the results the last open left, when they answer the same text in the same folder */
function keptResults(searchedFolder: string): ShownResults | null {
  const kept = session.results;
  const isSameSearch =
    kept !== null && kept.query === session.query && kept.folder === searchedFolder;
  return isSameSearch ? kept : null;
}
