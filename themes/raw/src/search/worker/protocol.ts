// The messages between the search dialog (search/dialog/worker-client.ts) and its web worker
// (search/worker/worker.ts). Type-only: nothing here is emitted. The field names are the protocol, so
// they must stay as they are; `t` is the message type in both directions.

/** Messages from the page to the worker. */
export type ToWorker =
  /** load: start loading `patch`'s index now, ahead of the first query */
  | { t: 'load'; patch: string }
  /**
   * q: a query. Only the newest one runs: one that arrives while another waits replaces it.
   * id: echoed in the answer; patch: the patch to search; q: the query text; scope: a folder
   * inside the patch ('/game'), or '' for all of it; regex: q is a regular expression;
   * limit: the most paths to send back.
   */
  | { t: 'q'; id: number; patch: string; q: string; scope: string; regex: boolean; limit: number }

/** Messages from the worker to the page. */
export type FromWorker =
  /**
   * prog: `patch`'s file list is downloading. got: bytes received so far; total: the file's size
   * when the server tells it, else 0.
   */
  | { t: 'prog'; patch: string; got: number; total: number }
  /**
   * state: `patch`'s index is being built from the downloaded list ('build'), is ready to query
   * ('ready') or could not be loaded ('error', with the reason in msg).
   */
  | { t: 'state'; patch: string; state: 'build' | 'ready' | 'error'; msg?: string }
  /**
   * r: the answer to query `id`: pathQuery()'s result, except that res is its paths joined by
   * '\n' (one string clones far faster than many), and n is how many paths that string holds.
   */
  | {
      t: 'r'
      id: number
      total: number
      res: string
      n: number
      ms: number
      capped?: boolean
      err?: string
    }
