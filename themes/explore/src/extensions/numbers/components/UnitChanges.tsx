import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import type { Unit } from "../../../lib/league-units";
import { askService, ServiceError } from "../../../lib/service";
import { byVersion } from "../../../lib/versions";
import { spelledOut } from "../../../lib/words";
import { statName } from "../state/names";

/** Only changes through the selected patch are shown. */
export interface UnitChangesProps {
  unit: Unit;
  t: Translate;
  patch: string;
}

interface Change {
  what: string;
  from?: number[];
  to?: number[];
}

interface Moment {
  patch: string;
  parts?: { slot: string; changes?: Change[] }[];
}

function label(what: string, t: Translate) {
  const stat = what.replace(/^stat\./, "");
  if (stat.endsWith("PerLevel")) {
    return t("perLevel", { stat: statName(stat.slice(0, -8), t) });
  }
  return what.startsWith("stat.") ? statName(stat, t) : spelledOut(what);
}

export const UnitChanges: FunctionComponent<UnitChangesProps> = ({ unit, t, patch }) => {
  const [history, setHistory] = useState<Moment[]>();
  const [failed, setFailed] = useState(false);
  const [, version] = patch.split("/");

  useEffect(() => {
    const request = new AbortController();
    askService<Moment[]>(`/changes/lol/history/units/${unit.id}.json`, request.signal).then(
      (rows) =>
        setHistory(
          rows.filter((row) => !/^\d/.test(version) || byVersion(row.patch, version) <= 0),
        ),
      (error) => {
        if (error instanceof ServiceError && error.status === 404) {
          setHistory([]);
        } else if (!request.signal.aborted) {
          setFailed(true);
        }
      },
    );
    return () => request.abort();
  }, [unit.id, version]);

  return (
    <section>
      <h3>
        <a href={`/${patch}/?view=changes&of=units/${unit.id}`}>{t("changes")} ↗</a>
      </h3>
      <div class="unit-changes" aria-live="polite">
        {failed && <p>{t("failed")}</p>}
        {!history && !failed && <p>{t("loading")}</p>}
        {history?.length === 0 && <p>{t("noHistory")}</p>}
        {history?.map((row) => (
          <div key={row.patch}>
            <a class="chip" href={`/lol/${row.patch}/?view=changes&of=units/${unit.id}`}>
              {row.patch}
            </a>
            <div>
              {row.parts?.flatMap(
                (part) =>
                  part.changes?.map((change, index) => (
                    <div key={part.slot + change.what + index}>
                      {part.slot !== "base" && <b>{part.slot} · </b>}
                      {label(change.what, t)}{" "}
                      <span class="num">
                        {change.from?.join(" / ") || "∅"} → {change.to?.join(" / ") || "∅"}
                      </span>
                    </div>
                  )) ?? [],
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  UnitChanges.displayName = "UnitChanges";
}
