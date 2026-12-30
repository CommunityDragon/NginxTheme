// Things that several parts of a page want: each is loaded once.

/** loads something by its name, the first time it is wanted; what failed is asked for again the next time */
export function onceByName<Name extends string>(load: (name: Name) => Promise<void>) {
  const asked = new Map<Name, Promise<void>>();
  return (name: Name): Promise<void> => {
    const known = asked.get(name);
    if (known) {
      return known;
    }
    const loading = load(name).catch((error) => {
      asked.delete(name);
      throw error;
    });
    asked.set(name, loading);
    return loading;
  };
}

/** the same with a loader for each */
export const onceEach = <Name extends string>(loaders: Record<Name, () => Promise<void>>) =>
  onceByName((name: Name) => loaders[name]());
