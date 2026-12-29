// What a view shows, for the tab's title and for search engines: the voice lines of Ahri are a page of
// their own, with her in its title, its description and its canonical address (core/seo.ts).
import { SUBJECT_EVENT, sendEvent } from "./events";

export interface ViewSubject {
  /** its name in the page's language: "Ahri"; "" for a page about no one of them */
  name: string;
  /** what the address says it with, besides ?view=: champion=ahri */
  params: Record<string, string>;
  /** a page about it besides its main one, with a title of its own (core/seo-tables.ts): "history" */
  page?: string;
  /** the game it is of when its folder is another one's: "tft" below a patch of League */
  game?: string;
}

/** says what the view shows from now on; undefined for its overview */
export function showSubject(subject: ViewSubject | undefined) {
  window.CD.subject = subject; // seo.ts may start later than the view
  sendEvent(SUBJECT_EVENT);
}
