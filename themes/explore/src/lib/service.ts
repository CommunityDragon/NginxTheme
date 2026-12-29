// CommunityDragon's own services: /inside/ (search inside files), /sounds/ and /zip/ (folders as zip
// files) on this site, and /links/ (the short links of a file) on the CDN.

/** a question the service did not answer */
export class ServiceError extends Error {
  declare status: number;
  constructor(status: number) {
    super(`service: ${status}`);
    this.status = status;
  }
}

/** how long to wait before the one more try after a server error (a service restarts in a second) */
const RETRY_AFTER_MS = 1500;
const SERVER_ERROR = 500;

/** a service's JSON answer; a server error gets one more try */
export async function askService<T>(url: string, signal: AbortSignal): Promise<T> {
  let response = await fetch(url, { signal });
  if (response.status >= SERVER_ERROR) {
    await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS));
    response = await fetch(url, { signal });
  }
  if (!response.ok) {
    throw new ServiceError(response.status);
  }
  return (await response.json()) as T;
}
