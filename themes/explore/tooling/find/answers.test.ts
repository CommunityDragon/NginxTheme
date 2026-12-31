// The answers of ?view=find: a late one never takes the place of a newer one, and a busy service is asked again.
import assert from "node:assert/strict";
import { test } from "node:test";
import { type Ask, createAnswers } from "../../src/extensions/find/state/answers.ts";
import { FindError, type FoundPicture } from "../../src/extensions/find/state/service.ts";

const found = (path: string): FoundPicture[] => [
  { game: "lol", version: "latest", path, width: 1, height: 1, match: 1 },
];
const turn = () => new Promise((resolve) => setTimeout(resolve));
const noPause = async () => undefined;

/** a question that is answered by hand, and whether it was stopped */
function asked(path: string) {
  let answer = () => {};
  const state = { isStopped: false };
  const ask: Ask = (stopped) => {
    stopped.addEventListener("abort", () => {
      state.isStopped = true;
    });
    return new Promise((resolve) => {
      answer = () => resolve(found(path));
    });
  };
  return { ask, state, answer: () => answer() };
}

test("a late answer never takes the place of a newer one", async () => {
  const answers = createAnswers(new AbortController().signal, noPause);
  const [one, two] = [asked("one"), asked("two")];
  answers.ask(one.ask);
  await turn();
  answers.ask(two.ask);
  await turn();
  assert.equal(one.state.isStopped, true);
  two.answer();
  await turn();
  one.answer();
  await turn();
  assert.equal(answers.answer.value.status, "done");
  assert.equal(answers.answer.value.found[0].path, "two");
});

test("one that comes before the newer one does not show either", async () => {
  const answers = createAnswers(new AbortController().signal, noPause);
  const [one, two] = [asked("one"), asked("two")];
  answers.ask(one.ask);
  await turn();
  answers.ask(two.ask);
  one.answer();
  await turn();
  assert.equal(answers.answer.value.status, "waiting");
  assert.deepEqual(answers.answer.value.found, []);
});

test("nothing is asked for a question that another one follows within its rest", async () => {
  const rests: (() => void)[] = [];
  const pause = () => new Promise<void>((resolve) => rests.push(resolve));
  const answers = createAnswers(new AbortController().signal, pause);
  const questions: string[] = [];
  const question = (name: string): Ask => {
    return async () => {
      questions.push(name);
      return found(name);
    };
  };
  answers.ask(question("one"), { rest: 1 });
  answers.ask(question("two"), { rest: 1 });
  for (const end of rests) {
    end();
  }
  await turn();
  assert.deepEqual(questions, ["two"]);
});

test("what was found stays until the answer is there, when it is wanted", async () => {
  const answers = createAnswers(new AbortController().signal, noPause);
  await answers.ask(async () => found("one"));
  const next = asked("two");
  answers.ask(next.ask, { isKept: true });
  assert.equal(answers.answer.value.status, "waiting");
  assert.equal(answers.answer.value.found[0].path, "one");
  answers.ask(next.ask);
  assert.deepEqual(answers.answer.value.found, []);
});

test("a busy service is asked three times in all", async () => {
  const pauses: number[] = [];
  const pause = async (ms: number) => {
    pauses.push(ms);
  };
  const answers = createAnswers(new AbortController().signal, pause);
  let times = 0;
  await answers.ask(async () => {
    times += 1;
    throw new FindError("busy");
  });
  assert.equal(times, 3);
  assert.equal(answers.answer.value.status, "busy");
  assert.deepEqual(pauses, [1500, 4000]);

  await answers.ask(async () => {
    times += 1;
    if (times < 5) {
      throw new FindError("busy");
    }
    return found("late");
  });
  assert.equal(answers.answer.value.status, "done");
});

test("every other failure is said at once", async () => {
  const answers = createAnswers(new AbortController().signal, noPause);
  for (const trouble of ["unreadable", "gone", "away"] as const) {
    await answers.ask(async () => {
      throw new FindError(trouble);
    });
    assert.equal(answers.answer.value.status, trouble);
  }
  await answers.ask(async () => {
    throw new TypeError("no connection");
  });
  assert.equal(answers.answer.value.status, "away");
});

test("nothing shows once the page is over", async () => {
  const page = new AbortController();
  const answers = createAnswers(page.signal, noPause);
  const question = asked("one");
  answers.ask(question.ask);
  await turn();
  page.abort();
  question.answer();
  await turn();
  assert.equal(answers.answer.value.status, "waiting");
});
