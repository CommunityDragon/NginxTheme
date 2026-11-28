// The messages between the search dialog (search/dialog/worker-client.ts) and its web worker
// (search/worker/worker.ts). Types only: nothing here is emitted. The page always starts the
// worker from its own build, so both sides always agree on these names. `type` names the message.

/** Messages from the page to the worker. */
export type ToWorker =
  /** Start loading `patch`'s index now, ahead of the first query. */
  | { type: 'load'; patch: string }
  /**
   * A query. Only the newest one runs: one that arrives while another waits replaces it.
   * - id: sent back with the answer, so the page can drop answers to older queries;
   * - patch: the patch to search;
   * - query: the query text;
   * - scope: a folder inside the patch ('/game'), or '' for all of it;
   * - regex: the query is a regular expression;
   * - limit: the most paths to send back.
   */
  | {
      type: 'query'
      id: number
      patch: string
      query: string
      scope: string
      regex: boolean
      limit: number
    }

/** Messages from the worker to the page. */
export type FromWorker =
  /**
   * `patch`'s file list is downloading: receivedBytes so far, out of totalBytes (the file's size
   * when the server tells it, else 0).
   */
  | { type: 'progress'; patch: string; receivedBytes: number; totalBytes: number }
  /**
   * `patch`'s index is being built from the downloaded list ('build'), is ready to query
   * ('ready'), or could not be loaded ('error', with the reason in `error`).
   */
  | { type: 'status'; patch: string; status: 'build' | 'ready' | 'error'; error?: string }
  /**
   * The answer to query `id`: pathQuery()'s result, except that `paths` is the paths joined by
   * '\n' (one string is sent far faster than many), and pathCount is how many paths it holds.
   */
  | {
      type: 'result'
      id: number
      total: number
      paths: string
      pathCount: number
      durationMs: number
      capped?: boolean
      error?: string
    }
