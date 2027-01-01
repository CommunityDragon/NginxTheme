// What is in the "Download" menu of a 3D view (TakeMenu): pictures of the model without a background, which the browser
// draws (lib/snapshot, loaded for the first one), and the model itself.
import type { FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { closeOutside } from "../lib/close-outside";
import type { Translate } from "../lib/dict";
import { nameOfFile, offerFile } from "../lib/offer-file";
import { movingType } from "../lib/snapshot/moving-type";
import type { Made, Order } from "../lib/snapshot/snapshot";
import type { ModelPlayer } from "../lib/viewer/player";

/** a way to take the model: a file that is there already, or one that the browser makes */
export interface ModelFile {
  title: string;
  note: string;
  href?: string;
  make?: (order: Order) => Promise<Made>;
  /** the animation that is in it, for its name */
  clip?: string;
}

/** TakeRows' props */
export interface TakeRowsProps {
  t: Translate;
  player: ModelPlayer;
  /** what the files are called with: the skin, its form and its colour. A picture that is being made when they change
   *  is of no use any more */
  names: (string | undefined)[];
  models: ModelFile[];
  toast: (message: string) => void;
  onClose: () => void;
  /** a file is going to be made */
  onStart: () => Order;
  /** it is there, or it will not come */
  onEnd: () => void;
}

type Take = Required<Pick<ModelFile, "make">> & Pick<ModelFile, "clip">;

/** the pictures first, then the models */
export const TakeRows: FunctionComponent<TakeRowsProps> = (props) => {
  const { t, player, models, onClose } = props;
  const list = useRef<HTMLDivElement>(null);
  // the button beside it opens and closes it
  useEffect(() => closeOutside(list.current?.parentElement ?? null, onClose), []);

  const pick = (wanted: Take) => {
    onClose();
    take(props, wanted);
  };
  return (
    <div class="take-menu__list" ref={list}>
      {player.canDraw.value && <PictureRows t={t} player={player} onPick={pick} />}
      {models.length > 1 && <h3>{t("model3d")} (.glb)</h3>}
      {models.map((model) => (
        <ModelRow key={model.title} model={model} onPick={pick} onClose={onClose} />
      ))}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  TakeRows.displayName = "TakeRows";
}

interface PictureRowsProps extends Pick<TakeRowsProps, "t" | "player"> {
  onPick: (take: Take) => void;
}

const pictures = () => import("../lib/snapshot/snapshot");

/** what stands still has no moving picture */
function PictureRows({ t, player, onPick }: PictureRowsProps) {
  const clip = player.clip.value?.label;
  const isMoving = player.duration.value > 0;
  const rows = [
    {
      title: t("picture"),
      type: "PNG",
      make: async (order: Order) => (await pictures()).takePicture(order),
    },
    isMoving && {
      title: t("movingPicture"),
      type: movingType(),
      make: async (order: Order) => (await pictures()).takeMovingPicture(order),
    },
    isMoving && {
      title: t("videoPictures"),
      type: "PNG (.zip)",
      make: async (order: Order) => (await pictures()).takeFrames(order),
    },
  ];
  return rows.map(
    (row) =>
      row && (
        <button key={row.title} type="button" onClick={() => onPick({ clip, make: row.make })}>
          {row.title}
          <small>{t("transparent", { type: row.type })}</small>
        </button>
      ),
  );
}

interface ModelRowProps {
  model: ModelFile;
  onPick: (take: Take) => void;
  onClose: () => void;
}

function ModelRow({ model: { title, note, href, make, clip }, onPick, onClose }: ModelRowProps) {
  return make ? (
    <button type="button" onClick={() => onPick({ make, clip })}>
      {title}
      <small>{note}</small>
    </button>
  ) : (
    <a href={href} download="" onClick={onClose}>
      {title}
      <small>{note}</small>
    </a>
  );
}

/** makes a file and gives it to the visitor */
async function take({ t, names, toast, onStart, onEnd }: TakeRowsProps, { make, clip }: Take) {
  const order = onStart();
  try {
    const { file, ending } = await make(order);
    order.stopped.throwIfAborted();
    offerFile(file, nameOfFile([...names, clip]) + ending);
  } catch (error) {
    if (!order.stopped.aborted && (error as Error).name !== "AbortError") {
      console.error(error);
      toast(t("saveFailed"));
    }
  } finally {
    onEnd();
  }
}
