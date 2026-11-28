// The messages between the search dialog (search/worker-client.ts) and its worker (worker/worker.ts). Type-only.

export type ToWorker =
  /** start loading the patch's index before the first query */
  | { t: 'load'; patch: string }
  /** a query; only the newest one runs. scope: a folder inside the patch ('/game'), '' for all of it */
  | { t: 'q'; id: number; patch: string; q: string; scope: string; regex: boolean; limit: number }

export type FromWorker =
  /** the index is downloading: bytes so far, and the size if the server tells it (else 0) */
  | { t: 'prog'; patch: string; got: number; total: number }
  | { t: 'state'; patch: string; state: 'build' | 'ready' | 'error'; msg?: string }
  /** the answer to query id: pathQuery()'s result, with its paths joined by '\n' and counted in n */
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
