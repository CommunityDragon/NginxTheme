// The same list supplies the numbers page and the palette, including the English search terms.
import { riotLocale } from "./localized.ts";
import { askService, ServiceError } from "./service.ts";
import { byVersion } from "./versions.ts";

export interface Unit {
  id: string;
  key: string;
  name: string;
  englishName?: string;
  search?: string[];
  kind: string;
  mode?: string;
  maps: number[];
  camps?: { map: number; id: string; version: string; position: [number, number] }[];
  square?: string;
  circle?: string;
  minimapIcon?: string;
  model?: string;
  stats: Record<string, number>;
  variants?: Record<string, Record<string, number>>;
}

export interface UnitList {
  units: Unit[];
  maps: Record<string, string>;
}

export function hasUnits(patch: string) {
  const [game, version] = patch.split("/");
  return (
    game === "lol" &&
    !window.CD.disabledExtensions.numbers &&
    (version === "latest" ||
      version === "pbe" ||
      (/^\d+\.\d+$/.test(version) && byVersion(version, "8.2") >= 0))
  );
}

export async function loadUnits(patch: string, signal: AbortSignal) {
  const read = (locale: string) =>
    askService<UnitList>(`/${patch}/cdragon/units/${locale}.json`, signal);
  const own = riotLocale() || "en_us";
  try {
    return await read(own);
  } catch (error) {
    if (own !== "en_us" && error instanceof ServiceError && error.status === 404) {
      return read("en_us");
    }
    throw error;
  }
}

export const unitIcon = (unit: Unit) => unit.square || unit.circle || unit.minimapIcon;
