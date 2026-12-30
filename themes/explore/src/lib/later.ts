// A promise that somebody else keeps.
export interface Later<Value> {
  promise: Promise<Value>;
  resolve(value: Value): void;
}

export function later<Value>(): Later<Value> {
  let resolve: Later<Value>["resolve"] = () => {};
  const promise = new Promise<Value>((keep) => {
    resolve = keep;
  });
  return { promise, resolve };
}
