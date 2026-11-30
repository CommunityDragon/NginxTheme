import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { FromWorker, LoadStatus } from "../../../workers/search/protocol";
import { connect, listen, send, stateOf } from "./link";
import { stemsOf } from "./paths";
import { nextRes, type Sent } from "./results";
import { session } from "./session";
import type { Res } from "./types";

/** What the field and scope ask, and what the worker answers: opens the worker link for the patch,
 *  sends the query on every change, keeps the results (and the worker's load status) as state.
 *  `onStop` runs when the link is dropped (patch change, close). */
export function useResults(
  o: { patch: string; q?: string },
  ask: {
    q: string;
    scope: "dir" | "all";
    /** the folder searched ("" = the whole patch) */
    sc: string;
    prefix: string;
    limit: number;
  },
  onStop: () => void,
) {
  const { q, scope, sc, prefix, limit } = ask;
  const [st, setSt] = useState<LoadStatus | null>(() => stateOf(o.patch));
  const [res, setRes] = useState<Res | null>(() =>
    session.res && session.res.q === session.q && session.res.sc === sc ? session.res : null,
  );
  const qid = useRef(0);
  const sent = useRef<Sent>({ q: "", sc: "", limit: 0 });
  /** path of the row the user chose (not the first row, which is just the default) */
  const pinP = useRef("");

  useEffect(() => {
    const f = (msg: FromWorker) => {
      if (msg.type === "status") {
        if (msg.status.patch === o.patch) setSt(msg.status);
        return;
      }
      if (msg.id !== qid.current) return;
      const s = sent.current;
      setRes((p) => {
        const n = nextRes(p, msg, s, pinP.current);
        session.res = n;
        return n;
      });
    };
    const stop = listen(f);
    connect(o.patch);
    return () => {
      stop();
      onStop();
    };
  }, [o.patch]);

  // the 404 page's missing name, when it matches nothing: shorter forms of it are searched instead
  // (alt), while the field keeps what was asked
  const stems = useMemo(() => (o.q ? stemsOf(o.q) : []), [o.q]);
  const [alt, setAlt] = useState("");
  const eq = o.q && q === o.q && alt ? alt : q;
  useEffect(() => {
    const id = ++qid.current;
    sent.current = { q: eq, sc, limit };
    session.q = q;
    if (prefix) session.scope = scope;
    send({ type: "query", id, text: eq, scope: sc, limit });
    if (!eq.trim()) setRes(null);
  }, [q, eq, sc, limit, o.patch]);

  return { st, res, eq, stems, alt, setAlt, pinP };
}
