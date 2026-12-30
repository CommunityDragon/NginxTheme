// Everything that a version changed about agents, weapons and rules (?patch=13.06.00.5590001).
import type { ComponentChildren, FunctionComponent } from "preact";
import { CardsNotice } from "../../../components/CardsNotice";
import { Icon } from "../../../components/Icon";
import { PageLink } from "../../../components/PageLink";
import { ThingHeader } from "../../../components/ThingHeader";
import type { Translate } from "../../../lib/dict";
import { changesIn, NEWEST } from "../../../lib/match-numbers";
import { pictureOf } from "../../../lib/version-pictures";
import type { AgentsState } from "../state/agents";
import { abilityGroups, type ChangeGroup, ruleGroups, weaponRows } from "../state/change-rows";
import { langOf, thingOf } from "../state/library";
import type { ChangedThing, PatchNumbers } from "../state/number-files";
import { patchAt, patchesBeside, patchLabel } from "../state/patches";
import { ChangeGroups } from "./ChangeGroups";
import { ruleOwner } from "./found-patches";
import { InNewest } from "./InNewest";
import { betweenText } from "./ThingHistory";

/** PatchPage's props */
export interface PatchPageProps {
  t: Translate;
  state: AgentsState;
}

export const PatchPage: FunctionComponent<PatchPageProps> = ({ t, state }) => {
  const { key } = state.picks.value;
  if (state.version !== NEWEST) {
    return <InNewest t={t} />;
  }
  const all = state.patches.value?.versions ?? [];
  const patch = patchAt(all, key);
  if (state.status.value === "done" && !patch) {
    return (
      <CardsNotice>
        <p>{t("noPatch", { patch: patchLabel(key) })}</p>
        <PageLink state={state} to={{ kind: "patches", key: "" }} class="btn">
          {t("all_patches")}
        </PageLink>
      </CardsNotice>
    );
  }

  return (
    <>
      <ThingHeader
        isPlain
        label={t("patches")}
        name={patchLabel(patch?.version ?? key)}
        picked={patch?.version ?? key}
        rows={all.map(({ version }) => ({ key: version, name: patchLabel(version) }))}
        onPick={(version) => state.pick({ kind: "patches", key: version })}
        subtitle={patch && <PatchLine t={t} patch={patch} />}
      >
        <a class="chip" href={`/val/${patch?.version ?? key}/?view=changes`}>
          {t("allNew")}
        </a>
      </ThingHeader>
      {patch && state.status.value === "done" && (
        <>
          <PatchChanges t={t} state={state} patch={patch} />
          <Beside t={t} state={state} patches={all} patch={patch} />
        </>
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  PatchPage.displayName = "PatchPage";
}

function PatchLine({ t, patch }: { t: Translate; patch: PatchNumbers }) {
  const count = t("changeCount", { n: changesIn(patch) });
  return <>{patch.between ? `${count} · ${betweenText(t, patch.between)}` : count}</>;
}

/** agents, weapons and rules, each under its name */
function PatchChanges({ t, state, patch }: PatchPageProps & { patch: PatchNumbers }) {
  const { agents, weapons, rules } = patch;
  return (
    <>
      <Part title={t("agents")} isThere={agents.length > 0}>
        {agents.map((thing) => (
          <ThingCard
            key={thing.id}
            t={t}
            state={state}
            kind="agents"
            thing={thing}
            groups={abilityGroups(t, thing.changes)}
          />
        ))}
      </Part>
      <Part title={t("weapons")} isThere={weapons.length > 0}>
        {weapons.map((thing) => (
          <ThingCard
            key={thing.id}
            t={t}
            state={state}
            kind="weapons"
            thing={thing}
            groups={[{ id: "", rows: weaponRows(t, thing.changes) }]}
          />
        ))}
      </Part>
      <Part title={t("rules")} isThere={rules.length > 0}>
        <article class="numbers-card">
          <ChangeGroups
            t={t}
            state={state}
            groups={ruleGroups(t, rules, (id) => ruleOwner(state, id))}
          />
        </article>
      </Part>
    </>
  );
}

/** Part's props */
interface PartProps {
  title: string;
  isThere: boolean;
  children: ComponentChildren;
}

const Part = ({ title, isThere, children }: PartProps) =>
  isThere ? (
    <section class="numbers-group">
      <h3>{title}</h3>
      <div class="patch-cards">{children}</div>
    </section>
  ) : null;

/** ThingCard's props */
interface ThingCardProps extends PatchPageProps {
  kind: "agents" | "weapons";
  thing: ChangedThing;
  groups: ChangeGroup[];
}

function ThingCard({ t, state, kind, thing, groups }: ThingCardProps) {
  const { id, name, what, changes } = thing;
  const path =
    kind === "agents"
      ? thingOf(state, kind, id)?.portraits.icon
      : thingOf(state, kind, id)?.picture;
  const source = pictureOf(state.version, path ?? null, kind === "agents" ? 80 : 320);
  return (
    <article class="numbers-card">
      <header class="button-card__header">
        {state.hasPictures && (
          <span class={kind === "weapons" ? "patch-face is-weapon" : "patch-face"}>
            {source && <img src={source} alt="" loading="lazy" />}
          </span>
        )}
        <h4 lang={langOf(state, name)}>
          <PageLink state={state} to={{ kind, key: id }} class="owner-link">
            {name}
          </PageLink>
        </h4>
        {what !== "changed" && <span class="fate-word">{t(what)}</span>}
      </header>
      {changes.length > 0 && <ChangeGroups t={t} state={state} groups={groups} />}
    </article>
  );
}

/** Beside's props */
interface BesideProps extends PatchPageProps {
  patches: PatchNumbers[];
  patch: PatchNumbers;
}

/** the way to the versions before and after it */
function Beside({ t, state, patches, patch }: BesideProps) {
  const { newer, older } = patchesBeside(patches, patch);
  return (
    <nav class="patches-beside">
      {newer && (
        <PageLink
          state={state}
          to={{ kind: "patches", key: newer.version }}
          class="btn num"
          title={t("newer")}
        >
          <Icon name="right" class="sm is-left" />
          {patchLabel(newer.version)}
        </PageLink>
      )}
      {older && (
        <PageLink
          state={state}
          to={{ kind: "patches", key: older.version }}
          class="btn num is-last"
          title={t("older")}
        >
          {patchLabel(older.version)}
          <Icon name="right" class="sm" />
        </PageLink>
      )}
    </nav>
  );
}
