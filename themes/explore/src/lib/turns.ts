// Long work on the page in short turns, so that it draws and answers a finger in between.

/** after so many ms the page gets its turn */
const TURN = 8;

/** to be awaited between the steps of some work: it waits a moment when the last pause was a while ago */
export function createTurns() {
  let begun = performance.now();
  return async () => {
    if (performance.now() - begun > TURN) {
      await new Promise((resolve) => setTimeout(resolve));
      begun = performance.now();
    }
  };
}
