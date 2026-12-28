// Reads the fields of the game's objects as they are in a .bin.json.

/** a field, whatever the case of its letters: names changed with the patches (material, Material) */
export function field(object: unknown, name: string): unknown {
  if (typeof object !== "object" || object === null) {
    return undefined;
  }
  const wanted = name.toLowerCase();
  const key = Object.keys(object).find((candidate) => candidate.toLowerCase() === wanted);
  return key === undefined ? undefined : (object as Record<string, unknown>)[key];
}

export const textField = (object: unknown, name: string) => {
  const value = field(object, name);
  return typeof value === "string" ? value : "";
};

export const listField = (object: unknown, name: string) => {
  const value = field(object, name);
  return Array.isArray(value) ? value : [];
};

export const numberField = (object: unknown, name: string, usual: number) =>
  Number(field(object, name) ?? usual);
