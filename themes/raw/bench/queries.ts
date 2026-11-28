// The searches bench.ts times and compare.ts checks: [query, scope, regex].
export const QUERIES: [q: string, scope?: string, regex?: boolean][] = [
  ['ahri'], ['ahri_base'], ['a'], ['png'], ['characters'], ['skin'], ['loadscreen'], ['zzqxj'],
  ['ahri/'], ['characters/ahri'], ['ahri png'], ['ahri*.png'], ['*.bin'], ['bin'],
  ['ahri', '/game/assets/characters/ahri'], ['a', '/game/assets/characters/ahri'],
  ['ahri.*splash', '', true], ['tex', '/game/assets/characters'],
]
