// The searches bench.ts times and compare.ts checks. Each entry is [query, scope, regex]: the
// query text, the folder to search in ('' or left out for the whole patch) and whether the query
// is a regular expression (false when left out). They cover single and multiple terms, prefixes,
// "/" and "*" patterns, a term that matches nothing, scoped searches and a regular expression.
export const QUERIES: [q: string, scope?: string, regex?: boolean][] = [
  ['ahri'],
  ['ahri_base'],
  ['a'],
  ['png'],
  ['characters'],
  ['skin'],
  ['loadscreen'],
  ['zzqxj'],
  ['ahri/'],
  ['characters/ahri'],
  ['ahri png'],
  ['ahri*.png'],
  ['*.bin'],
  ['bin'],
  ['ahri', '/game/assets/characters/ahri'],
  ['a', '/game/assets/characters/ahri'],
  ['ahri.*splash', '', true],
  ['tex', '/game/assets/characters'],
]
