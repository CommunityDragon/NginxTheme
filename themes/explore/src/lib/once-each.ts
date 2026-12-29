// Lists that several parts of a page want: each is loaded once.

/** loads one of the things by its name, the first time it is wanted; one that failed is asked for again
 *  the next time */
export function onceEach<Name extends string>(loaders: Record<Name, () => Promise<void>>) {
  const asked: Partial<Record<Name, Promise<void>>> = {};
  return (name: Name): Promise<void> => {
    asked[name] ??= loaders[name]().catch((error) => {
      asked[name] = undefined;
      throw error;
    });
    return asked[name];
  };
}
