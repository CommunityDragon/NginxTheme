// For tests in a language that a game does not have: the page would look for it in the server's folders some seconds
// later (src/lib/game-language.ts), and here that time never comes.
import { mock } from "node:test";

mock.timers.enable({ apis: ["setTimeout"] });

/** the part of window.CD that remembers it */
export const forgetful = { getStored: () => null, setStored: () => undefined };
