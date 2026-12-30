// The hook that finds what a pasted id belongs to (./id-thing.ts).
import { useEffect, useState } from "preact/hooks";
import { idIn, thingOfId } from "./id-thing";
import type { Thing } from "./things";

interface Answer {
  /** the search that asked for it */
  asked: string;
  thing?: Thing;
  hasFailed?: boolean;
}

/** `text` is what is in the field; nothing is loaded for one that is no id */
export function useIdThing(patch: string, text: string) {
  const uuid = idIn(patch, text);
  const [tries, setTries] = useState(0);
  const [answer, setAnswer] = useState<Answer>();
  const asked = `${patch}/${uuid}/${tries}`;

  useEffect(() => {
    if (uuid === undefined) {
      return;
    }
    const closed = new AbortController();
    const answerWith = (rest: Omit<Answer, "asked">) => {
      if (!closed.signal.aborted) {
        setAnswer({ asked, ...rest });
      }
    };
    thingOfId(patch, uuid, closed.signal).then(
      (thing) => answerWith({ thing }),
      () => answerWith({ hasFailed: true }),
    );
    return () => closed.abort();
  }, [asked]);

  const answered = uuid !== undefined && answer?.asked === asked ? answer : undefined;
  return {
    isId: uuid !== undefined,
    isFinding: uuid !== undefined && answered === undefined,
    thing: answered?.thing,
    hasFailed: answered?.hasFailed === true,
    again: () => setTries(tries + 1),
  };
}
