// The light lists of the drill's patch (src/lib/file-library.ts): the whole list with the invented things in it, with
// only the fields that the site's own light list has.

/** the fields of things, and those of what is in them; nothing below a text or a number */
interface Fields {
  [field: string]: Fields;
}

const inOneList = (value: unknown): unknown[] =>
  Array.isArray(value) ? value.flatMap(inOneList) : [value];

const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

/** every field that one of the things has */
function fieldsIn(things: unknown): Fields {
  const values = new Map<string, unknown[]>();
  for (const thing of inOneList(things).filter(isObject)) {
    for (const [field, value] of Object.entries(thing)) {
      const all = values.get(field) ?? [];
      all.push(value);
      values.set(field, all);
    }
  }
  return Object.fromEntries([...values].map(([field, all]) => [field, fieldsIn(all)]));
}

/** where none of the site's things has anything inside, what an invented one has is not known to be too much */
function cut(value: unknown, fields: Fields): unknown {
  if (Array.isArray(value)) {
    return value.map((one) => cut(one, fields));
  }
  if (!isObject(value) || Object.keys(fields).length === 0) {
    return value;
  }
  const kept = Object.entries(value).filter(([field]) => field in fields);
  return Object.fromEntries(kept.map(([field, inside]) => [field, cut(inside, fields[field])]));
}

type ListFile = Record<string, unknown>;
type Thing = Record<string, unknown>;

/** several models can be of one thing, and have its id */
const nameOf = ({ key, id }: Thing) => key ?? id;

/** `whole` has the invented things, `light` is the site's own. It is the whole list too where there is no light one */
export function lightOf(whole: ListFile, light: ListFile, kind: string): ListFile {
  if (!light.light) {
    return whole;
  }
  const known = light[kind] as Thing[];
  const byName = new Map(known.map((thing) => [nameOf(thing), thing]));
  const things = cut(whole[kind], fieldsIn(known)) as Thing[];
  // what only the light list says: that a model looks like another one
  return {
    ...whole,
    light: true,
    [kind]: things.map((thing) => ({ ...byName.get(nameOf(thing)), ...thing })),
  };
}
