// Network requests the page makes to raw itself.

/**
 * Fetches `url` and parses it as JSON. Rejects with the HTTP status code when the response is not
 * OK.
 */
export const fetchJson = (url: string) =>
  fetch(url).then((response) => (response.ok ? response.json() : Promise.reject(response.status)));

/**
 * A folder listing as raw's /json/ endpoint returns it (nginx `autoindex_format json`).
 * Only the fields the page uses are typed.
 */
export type Listing = { name: string; type: string }[];
