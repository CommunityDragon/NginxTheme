// A page asks for all it still needs whenever something arrives, so most of it is asked for many times.

/** `read` for each name once, however often it is asked for; one that failed is read again the next time */
export function oncePerName(read: (name: string) => Promise<void>) {
  const asked = new Map<string, Promise<void>>();

  return (name: string): Promise<void> => {
    const reading = asked.get(name) ?? read(name);
    asked.set(name, reading);
    reading.catch(() => asked.delete(name));
    return reading;
  };
}
