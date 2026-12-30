// Leaves out what shows nothing. A model has layers that are hidden, or clear as glass all over, and where the processor
// draws they take as long as the others. So the card is asked of a draw call whether it changed any pixel, and one that
// did not is only tried again now and then.

/** what showed nothing is left out of so many pictures */
const WAIT = 4;

interface Watched {
  query: WebGLQuery;
  /** the card has not answered yet */
  isAsked: boolean;
  /** how many pictures it is still left out of */
  left: number;
}

/** draws what has that key with `call`, or leaves it out */
export type Show<Key> = (key: Key, call: () => void) => void;

export const showAll: Show<unknown> = (_, call) => call();

export function createUnseen<Key>(gl: WebGL2RenderingContext) {
  const watched = new Map<Key, Watched>();

  return {
    /** draws it with `call`, unless it showed nothing lately */
    draw(key: Key, call: () => void) {
      const one = watched.get(key) ?? { query: gl.createQuery(), isAsked: false, left: 0 };
      watched.set(key, one);
      if (one.isAsked && gl.getQueryParameter(one.query, gl.QUERY_RESULT_AVAILABLE)) {
        one.isAsked = false;
        one.left = gl.getQueryParameter(one.query, gl.QUERY_RESULT) ? 0 : WAIT;
      }
      if (one.left > 0) {
        one.left -= 1;
        return;
      }

      if (one.isAsked) {
        call();
        return;
      }
      gl.beginQuery(gl.ANY_SAMPLES_PASSED, one.query);
      call();
      gl.endQuery(gl.ANY_SAMPLES_PASSED);
      one.isAsked = true;
    },
    clear() {
      for (const { query } of watched.values()) {
        gl.deleteQuery(query);
      }
      watched.clear();
    },
  };
}
