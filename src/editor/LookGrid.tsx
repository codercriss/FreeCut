import { useMemo } from "react";
import { useControls, useFrame } from "../engine/playback";
import { newId } from "../media/classify";
import { ADJUSTMENT_ID } from "../model/adjustment";
import { EFFECTS } from "../model/effects";
import { FILTERS } from "../model/filters";
import { activeVisualClip } from "../model/selectors";
import {
  addClipEffect,
  removeClipEffect,
  setFilterName,
  setTransition,
  touchingPairs,
} from "../store/commands";
import { useStore } from "../store/createStore";
import { editorStore } from "../store/editorStore";
import { useProject, useProjectStore } from "../store/ProjectContext";
import { flash } from "../ui/flash";
import { lookPreviews, sampleCanvas } from "./previews";

const TRANSITIONS = ["dissolve", "fade", "slide", "zoom", "spin", "wipe"] as const;
const title = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Effects, filters and transitions as a grid of previews. Tapping applies to the selected (or showing) clip. */
export function LookGrid({ kind }: { kind: "effects" | "filters" | "transition" }) {
  const store = useProjectStore();
  const controls = useControls();
  const frame = useFrame();
  const id = useStore(editorStore, (s) => s.selectedClipIds[0]);
  const clip = useProject(
    (p) =>
      p.clips.find(
        (c) => c.id === id && p.tracks.some((t) => t.id === c.trackId && t.kind !== "audio"),
      ) ?? activeVisualClip(p, frame),
  );
  const fps = useProject((p) => p.settings.fps);
  const pictures = useMemo(lookPreviews, []);
  const plain = useMemo(() => {
    try {
      return pictures.none ?? sampleCanvas().toDataURL();
    } catch {
      return undefined;
    }
  }, [pictures]);

  const need = () => {
    controls.pause();
    if (!clip) flash("Select a clip first");
    return clip;
  };
  const tile = (
    key: string,
    label: string,
    on: boolean,
    tap: () => void,
    picture?: string,
    motion = "",
  ) => (
    <button key={key} className="ve-look-tile" aria-pressed={on} onClick={tap}>
      <span>{picture && <img className={motion} src={picture} alt="" />}</span>
      {label}
    </button>
  );

  return (
    <div className="ve-look-grid ve-hide-sb">
      {kind === "effects" &&
        EFFECTS.map((e) => {
          const used = clip?.effects.find((x) => x.type === e.type);
          const tap = () => {
            const c = need();
            if (!c) return;
            store.execute(
              used
                ? removeClipEffect(c.id, used.id)
                : addClipEffect(c.id, newId("fx"), e.type, e.name),
            );
          };
          return tile(e.type, e.name, !!used, tap, pictures[e.type]);
        })}
      {kind === "filters" &&
        [undefined, ...Object.keys(FILTERS)].map((name) =>
          tile(
            name ?? "none",
            name ?? "None",
            clip?.filter?.name === name,
            () => {
              const c = need();
              if (c) store.execute(setFilterName(c.id, name));
            },
            name ? pictures[name] : plain,
          ),
        )}
      {kind === "transition" &&
        [undefined, ...TRANSITIONS].map((name) =>
          tile(
            name ?? "none",
            name ? title(name) : "None",
            clip?.transOut?.name === name,
            () => {
              const c = need();
              if (!c || c.assetId === ADJUSTMENT_ID) return;
              if (!touchingPairs(store.getProject()).some(([a]) => a.id === c.id))
                return flash("Pick a main-track clip with another touching its end");
              store.execute(setTransition(c.id, name, Math.round(fps / 2)));
            },
            plain,
            name ? `ve-try-${name === "dissolve" ? "fade" : name}` : "",
          ),
        )}
    </div>
  );
}
