// The error of a request that failed, for the page and for its workers.

/** a failed request: its URL and status (0: no response, -1: not JSON) */
export class HttpError extends Error {
  declare url: string;
  declare status: number;
  constructor(url: string, status: number) {
    super(`${status} ${url}`);
    this.url = url;
    this.status = status;
  }
}
