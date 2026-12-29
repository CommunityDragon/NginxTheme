// What the patches of a year changed, a card for each.
import type { FunctionComponent } from "preact";
import { TextDiff } from "../../../components/TextDiff";
import type { Translate } from "../../../lib/dict";
import { abilityId } from "../../../lib/numbers-url";
import { TEST_SERVER } from "../../../lib/versions";
import { pictureOf } from "../state/lists";
import { monthOf, patchName } from "../state/names";
import { type Note, type PatchNotes, WHOLE } from "../state/notes";
import type { NumbersState } from "../state/numbers";
import { yearId } from "../state/scrolling";
import { forms } from "../state/since";
import { STATS_STEPS, THING_STEPS } from "../state/steps";
import type { Year } from "../state/story";
import { Differences } from "./Differences";

/** YearNotes' props */
export interface YearNotesProps {
  t: Translate;
  state: NumbersState;
  year: Year;
}

/** the year over its patches; the test server's are of none */
export const YearNotes: FunctionComponent<YearNotesProps> = ({ t, state, year }) => (
  <section class="year-notes" id={year.year ? yearId(year.year) : undefined}>
    {year.year && <h3 class="num">{year.year}</h3>}
    <div class="numbers-cards">
      {year.patches.map((patch) => (
        <Patch key={patch.patch} t={t} state={state} notes={patch} />
      ))}
    </div>
  </section>
);

if (import.meta.env.MODE === "development") {
  YearNotes.displayName = "YearNotes";
}

type OfState = Omit<YearNotesProps, "year">;

function Patch({ t, state, notes: { patch, notes } }: OfState & { notes: PatchNotes }) {
  const { part } = state.picks.value;
  const anchor = part === "" || part === STATS_STEPS ? "" : `#${abilityId(part)}`;
  const time = state.times.value.get(patch);
  const name = patchName(patch, t);

  return (
    <article class="numbers-card patch-notes">
      <header class="patch-notes__header">
        <h4>
          {patch === TEST_SERVER ? (
            name
          ) : (
            <a href={`${state.history.pageIn(patch)}${anchor}`}>{name}</a>
          )}
        </h4>
        {time !== undefined && <span>{monthOf(time)}</span>}
      </header>
      {notes.map((note) => (
        <Changed key={`${note.part}${note.ability?.spell}`} t={t} state={state} note={note} />
      ))}
    </article>
  );
}

/** one ability, the stats, or all there is of a thing */
function Changed({ t, state, note }: OfState & { note: Note }) {
  const { part, since, reworded } = note;
  const lang = state.history.loaded.value?.lang;
  return (
    <section class={part === THING_STEPS || part === WHOLE ? "patch-note is-whole" : "patch-note"}>
      <Whose t={t} state={state} note={note} />
      <div class="patch-note__changes">
        {since.isNew && <p class="patch-note__fate">{t("added")}</p>}
        {since.isGone && <p class="patch-note__fate">{t("removed")}</p>}
        <Differences t={t} since={since} lang={lang} isShort />
        {reworded.length > 0 && (
          <details class="fold">
            <summary>{t("reworded")}</summary>
            {reworded.map(({ from, to }) => (
              <TextDiff key={to} from={from} to={to} lang={lang} isShort />
            ))}
          </details>
        )}
      </div>
    </section>
  );
}

/** the picture, the key and the name of the ability; an older one that is gone has only its key */
function Whose({ t, state, note }: OfState & { note: Note }) {
  const { part, ability, today } = note;
  if (part === STATS_STEPS) {
    return <h5 class="patch-note__whose">{t("baseStats")}</h5>;
  }
  if (!ability) {
    return null;
  }

  const own = state.champion.value?.abilities.flatMap(forms).find(({ spell }) => spell === today);
  return (
    <h5 class="patch-note__whose">
      <span class="patch-note__picture">
        {own && (
          <img
            src={pictureOf(state.patch, own.icon)}
            alt=""
            width={32}
            height={32}
            loading="lazy"
          />
        )}
      </span>
      <kbd title={ability.slot === "P" ? t("passive") : undefined}>{ability.slot}</kbd>
      <span lang={state.history.loaded.value?.lang}>{ability.name}</span>
    </h5>
  );
}
