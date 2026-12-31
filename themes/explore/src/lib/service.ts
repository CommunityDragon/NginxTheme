// CommunityDragon's own services: /inside/ (search inside files), /sounds/ and /zip/ (folders as zip
// files) on this site, and /links/ (the short links of a file) on the CDN.
import { fetchWatched } from "./fetch-watched.ts";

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
const NOT_FOUND = 404;

/** a service's JSON answer; a server error gets one more try */
export async function askService<T>(url: string, signal?: AbortSignal): Promise<T> {
  let response = await fetchWatched(url, { signal });
  if (response.status >= SERVER_ERROR) {
    await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS));
    response = await fetchWatched(url, { signal });
  }
  if (!response.ok) {
    throw new ServiceError(response.status);
  }
  return (await response.json()) as T;
}

export const isMissing = (error: unknown) =>
  error instanceof ServiceError && error.status === NOT_FOUND;

/** the same from the first of the addresses that has the file, and which one that is */
export async function askFirst<T>(
  [url, ...others]: string[],
  signal?: AbortSignal,
): Promise<{ file: T; url: string }> {
  try {
    return { file: await askService<T>(url, signal), url };
  } catch (error) {
    if (!isMissing(error) || others.length === 0) {
      throw error;
    }
    return askFirst<T>(others, signal);
  }
}
