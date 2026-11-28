// "latest" / "pbe" are aliases: which version one points at, and when that last changed
// (the file's Last-Modified; the folder's own mtime goes stale).
import { writeCache, readCache, HOUR_MS } from '../lib/cache.ts'

/** an alias patch's version (content-metadata.json) and when it last changed (its Last-Modified) */
export type Meta = { v: string; t: number }
/** "16.23.8418428+branch.releases-16-23.content.release" -> "16.23" */
export const short = (v: string) => v.split('.').slice(0, 2).join('.')
const asked: Record<string, Promise<Meta | null>> = {}
/**
 * The version patch p points at, cached for an hour; null when content-metadata.json cannot be
 * read, which is cached too. Calls that come in while it is asked for share the one request.
 */
export const versionOf = (p: string): Promise<Meta | null> => {
  const v = readCache(`m:${p}`, HOUR_MS)
  if (v !== undefined) return Promise.resolve(v)
  return (asked[p] ??= fetch(`/${p}/content-metadata.json`)
    .then(r =>
      (r.ok ? r.json() : Promise.reject(r.status)).then(j => ({
        v: j.version,
        t: Date.parse(r.headers.get('last-modified')!) || 0,
      })),
    )
    .catch(() => null)
    .then(m => (writeCache(`m:${p}`, m), delete asked[p], m)))
}
