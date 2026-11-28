// Requests the page makes to raw itself.

/** The JSON at u; rejects with the HTTP status when the response is not ok. */
export const getJSON = (u: string) => fetch(u).then(r => (r.ok ? r.json() : Promise.reject(r.status)))
