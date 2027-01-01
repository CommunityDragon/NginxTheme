import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import type { Unit } from "../../../lib/league-units";
import { askService, ServiceError } from "../../../lib/service";
import { byVersion } from "../../../lib/versions";
import { linesOf, type Moment } from "../state/unit-changes";

/** Only changes through the selected patch are shown. */
export interface UnitChangesProps {
  unit: Unit;
  t: Translate;
  patch: string;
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

  const told = history
    ?.map((row) => ({ patch: row.patch, lines: linesOf(row, t) }))
    .filter(({ lines }) => lines.length > 0);

  return (
    <section class="numbers-card">
      <h3>
        <a href={`/${patch}/?view=changes&of=units/${unit.id}`}>{t("changes")} ↗</a>
      </h3>
      <div class="unit-changes" aria-live="polite">
        {failed && <p>{t("failed")}</p>}
        {!told && !failed && <p>{t("loading")}</p>}
        {told?.length === 0 && <p>{t("noHistory")}</p>}
        {told?.map((row) => (
          <div key={row.patch}>
            <a class="chip" href={`/lol/${row.patch}/?view=changes&of=units/${unit.id}`}>
              {row.patch}
            </a>
            <div>
              {row.lines.map(({ part, name, from, to }) => (
                <div key={part + name + from + to}>
                  {part && <b>{part} · </b>}
                  {name}{" "}
                  <span class="num">
                    {from || "∅"} → {to || "∅"}
                  </span>
                </div>
              ))}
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
