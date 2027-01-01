// From the thing in a sheet to the one before and the one after it in the list under it (components/ThingSheet).

/** undefined at the ends of the list, and for a thing that is not in it */
export interface ThingSteps {
  toBefore?: () => void;
  toAfter?: () => void;
}

/** what such a sheet needs of a view's state (lib/list-state) */
interface SheetState<Kind extends string> {
  picks: { value: { kind: Kind; key: string } };
  shown: { value: { kind: string; thing: { id: string } } | undefined };
  /** what the filters leave of the list, in its order */
  found: { value: { kind: Kind; thing: { id: string } }[] };
  pick(picked: { kind: Kind; key: string }, options?: { isBack?: boolean }): void;
  close: () => void;
}

/** the steps in any list */
export function stepsIn<Thing>(
  things: readonly Thing[],
  isShown: (thing: Thing) => boolean,
  show: (thing: Thing, isBack: boolean) => void,
): ThingSteps {
  const index = things.findIndex(isShown);
  const before = index > 0 ? things[index - 1] : undefined;
  const after = index >= 0 ? things[index + 1] : undefined;
  return {
    toBefore: before && (() => show(before, true)),
    toAfter: after && (() => show(after, false)),
  };
}

/** what a view's state says of its sheet */
export function sheetOf<Kind extends string>(state: SheetState<Kind>) {
  const { kind, key } = state.picks.value;
  const shown = state.shown.value;
  return {
    page: key && `${kind}/${key}`,
    onClose: state.close,
    steps: stepsIn(
      state.found.value,
      (one) => one.kind === shown?.kind && one.thing.id === shown.thing.id,
      (one, isBack) => state.pick({ kind: one.kind, key: one.thing.id }, { isBack }),
    ),
  };
}
