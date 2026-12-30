// A bundle of the shop: its picture, what the shop says about it, and the skins of its skin line. The files
// do not say what is in it or what it costs, and the page says that too.
import type { FunctionComponent } from "preact";
import { ArtPage } from "../../../components/ArtPage";
import { TileShelf } from "../../../components/TileShelf";
import type { Translate } from "../../../lib/dict";
import { clearPicture } from "../../../lib/version-pictures";
import type { AgentsState } from "../state/agents";
import type { Bundle, Listed } from "../state/files";
import { langOf } from "../state/library";
import { PageHeader } from "./PageHeader";
import { SkinLine } from "./SkinLine";
import { layoutOf } from "./things";

/** BundlePage's props */
export interface BundlePageProps {
  t: Translate;
  state: AgentsState;
  bundle: Bundle;
}

/** skins only when it is certain which skin line it is (state/bundle-themes.ts) */
export const BundlePage: FunctionComponent<BundlePageProps> = ({ t, state, bundle }) => {
  const { name, subtitle, picture } = bundle;
  const theme = state.owners.value.themeOf({ kind: "bundles", thing: bundle });
  // one that came back is there once for each time
  const sameNamed = state.lists.bundles.value
    .filter((one) => one.name === name && one !== bundle)
    .map((thing): Listed => ({ kind: "bundles", thing }));

  return (
    <>
      <PageHeader t={t} state={state}>
        {t("a_bundle")}
        {subtitle && (
          <>
            {" · "}
            <span lang={langOf(state, subtitle)}>{subtitle}</span>
          </>
        )}
      </PageHeader>
      {picture ? (
        <ArtPage picture={clearPicture(state.version, picture)} label={t("fullPicture")}>
          <About t={t} state={state} bundle={bundle} />
        </ArtPage>
      ) : (
        <section class="numbers-card">
          <About t={t} state={state} bundle={bundle} />
        </section>
      )}
      {theme && <SkinLine state={state} theme={theme} />}
      <TileShelf
        state={state}
        title={t("bundles")}
        things={sameNamed}
        layout={layoutOf(state, "bundles")}
      />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  BundlePage.displayName = "BundlePage";
}

/** the texts of the shop, and what is not in the files */
function About({ t, state, bundle: { details, promotion } }: BundlePageProps) {
  // some have the same text in both places
  const texts = [details, promotion].filter(
    (text, index, all) => text && all.indexOf(text) === index,
  );
  return (
    <div class="bundle-texts">
      {texts.map((text) => (
        <p key={text} class="about-text" lang={langOf(state, text)}>
          {text}
        </p>
      ))}
      <p class="about-text is-small">{t("bundleAbout")}</p>
    </div>
  );
}
