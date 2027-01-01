// What a skin has of its own, and what it has from another one: its voice lines, sounds, effects and animations, each a
// link to where they can be heard or seen.

import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import { PageLink } from "../../../components/PageLink";
import { hasSkinModels } from "../../../lib/skins";
import { soundsUrl } from "../../../lib/sounds-url";
import { fileUrl } from "../../../lib/version-pictures";
import { thingOf } from "../state/library";
import { type AssetGroup, groupsOfAssets, type SkinAssets } from "../state/skin-assets";
import type { SkinPartProps } from "./SkinPage";
import { formOf } from "./SkinSplash";
import { modelUrl } from "./SkinTools";

/** nothing for what a champion looks like without a skin, and where the files do not say it */
export const SkinOwn: FunctionComponent<SkinPartProps> = ({ t, state, skin }) => {
  const { champion } = skin;
  const { id = skin.id } = formOf(state, skin);
  const assets = state.assetsOf(skin)?.get(id);
  if (!assets) {
    return null;
  }

  const groups = groupsOfAssets(assets, champion).filter(
    ({ from }) => from === "" || thingOf(state, "skins", from),
  );
  if (groups.length === 0) {
    return assets.animations ? <p class="hint">{t("nothingOwn")}</p> : null;
  }
  return groups.map((group) => (
    <Group key={group.from} t={t} state={state} skin={skin} assets={assets} group={group} />
  ));
};

if (import.meta.env.MODE === "development") {
  SkinOwn.displayName = "SkinOwn";
}

interface GroupProps extends SkinPartProps {
  /** of the form that is picked */
  assets: SkinAssets;
  group: AssetGroup;
}

function Group({ t, state, skin, assets, group }: GroupProps) {
  const { from, parts, count, clips } = group;
  const { version } = state;
  const { champion } = skin;
  // as with the sounds, the page of an older patch leads to latest
  const model = modelUrl(
    hasSkinModels(version) ? version : "lol/latest",
    champion,
    String(assets.id),
  );
  const sounds = soundsUrl(version, champion, assets.id);
  const [icon] = assets.icons;
  const pages: Record<string, string | undefined> = {
    voice: sounds,
    sounds: `${sounds}&kind=effects`,
    effects: model,
    icons: icon && fileUrl(version, icon),
  };

  return (
    <section class="numbers-group skin-own">
      <h3>{from ? <Source t={t} state={state} id={from} /> : t("own")}</h3>
      <div class="numbers-chips">
        {parts.map(
          (part) =>
            pages[part] && (
              <a key={part} class="chip" href={pages[part]}>
                {t(`part_${part}`)}
              </a>
            ),
        )}
        {count > 0 && (
          <a class="chip" href={model}>
            {t("nAnimations", { n: count })}
          </a>
        )}
      </div>
      {clips.length > 0 && (
        <div class="numbers-chips skin-own__clips">
          {clips.map(({ label, clip }) => (
            <a key={clip} class="chip" href={`${model}&clip=${encodeURIComponent(clip)}`}>
              {label}
            </a>
          ))}
        </div>
      )}
    </section>
  );
}

/** the heading leads to the other skin */
function Source({ t, state, id }: Omit<SkinPartProps, "skin"> & { id: string }) {
  const { name = "" } = thingOf(state, "skins", id) ?? {};
  return (
    <PageLink state={state} to={{ kind: "skins", key: id }} class="shelf-link">
      {t("ownFrom", { name })}
      <Icon name="right" class="sm" />
    </PageLink>
  );
}
