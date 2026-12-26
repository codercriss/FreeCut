import { FILTERS } from "../model/filters";
import { TransitionRow } from "./TransitionRow";
import { Fragment } from "react";
import { AddEffect, EffectStrength } from "./EffectControls";
import { MaskKey } from "./MaskKey";
import { AnimationRow } from "./AnimationRow";
import { SpeedRow } from "./SpeedRow";
import { ColourSection } from "./ColourSection";
import type { BlendMode } from "../model/types";
import { FlipCrop } from "./FlipCrop";
import { CurveRow } from "./CurveRow";
import { keyAt, valuesAt } from "../model/keyframes";
import type { KeyValues } from "../model/types";
import { useControls, useFrame } from "../engine/playback";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { clipById } from "../model/selectors";
import type { Clip, ClipSection } from "../model/types";
import { editorStore } from "../store/editorStore";
import {
  removeClipEffect,
  resetClipSection,
  setClipBlend,
  setClipOpacity,
  setKeyValue,
  toggleKeyframe,
  setClipPlace,
  setClipSectionEnabled,
  setClipZoom,
  setFilterName,
  setFilterStrength,
} from "../store/commands";
import { useStore } from "../store/createStore";
import { useProject, useProjectStore } from "../store/ProjectContext";
import { KeyframeButton, NumberBox, Row, SectionHead, Slider } from "../ui/controls";

/* ───────────── properties ───────────── */
export const PROP_TABS = ["Video", "Audio", "Speed", "Animate", "Adjust", "AI stylize"] as const;
export type PropTab = (typeof PROP_TABS)[number];
const SUB_TABS = ["Basic", "Cutout", "Mask", "Canvas"] as const;

const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The first selected clip, or undefined. */
function useSelectedClip(): Clip | undefined {
  const id = useStore(editorStore, (s) => s.selectedClipIds[0]);
  return useProject((p) => (id ? clipById(p, id) : undefined));
}

export function PropertiesPanel({ tab: chosen }: { tab?: PropTab } = {}) {
  const store = useProjectStore();
  const clip = useSelectedClip();
  const [own, setTab] = useState<PropTab>("Video");
  const tab = chosen ?? own;
  const [sub, setSub] = useState<(typeof SUB_TABS)[number]>("Basic");
  const [shut, setShut] = useState(false);

  const showBasic = tab === "Video" && sub === "Basic";
  /** The controls of the tabs other than Video → Basic. */
  const extra = (c: Clip) => {
    const run = (cmd: ReturnType<typeof setClipOpacity>) => store.execute(cmd);
    if (tab === "Speed") return <SpeedRow clip={c} />;
    if (tab === "Animate")
      return (
        <>
          <TransitionRow clip={c} run={run} />
          <AnimationRow clip={c} run={run} />
        </>
      );
    if (tab === "Adjust") return <ColourSection clip={c} run={run} />;
    if (tab === "Video" && sub === "Mask") return <MaskKey part="mask" clip={c} run={run} />;
    if (tab === "Video" && sub === "Cutout") return <MaskKey part="chroma" clip={c} run={run} />;
    return null;
  };
  const other = clip ? extra(clip) : null;

  return (
    <section className="ve-panel ve-props" aria-label="Properties">
      <nav className="ve-rtabs ve-hide-sb">
        {PROP_TABS.map((t) => (
          <button key={t} className={`ve-rtab${tab === t ? " on" : ""}`} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </nav>

      {tab === "Video" && (
        <div className="ve-subtabs">
          {SUB_TABS.map((t) => (
            <button
              key={t}
              className={`ve-subtab${sub === t ? " on" : ""}`}
              onClick={() => setSub(t)}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      {other ? (
        // the same padded, scrolling body as Video → Basic
        <div className="ve-rbody ve-hide-sb">{other}</div>
      ) : !showBasic ? (
        <div className="ve-empty">Nothing to adjust in {tab === "Video" ? sub : tab} yet</div>
      ) : !clip ? (
        <div className="ve-empty">Select a clip to edit its properties</div>
      ) : (
        <ClipBasic
          clip={clip}
          shut={shut}
          onShut={() => setShut((s) => !s)}
          run={(c) => store.execute(c)}
        />
      )}
    </section>
  );
}

interface BasicProps {
  clip: Clip;
  shut: boolean;
  onShut: () => void;
  run: (cmd: ReturnType<typeof setClipOpacity>) => void;
}

const BLENDS: BlendMode[] = ["normal", "multiply", "screen", "overlay", "darken", "lighten"];

const PLACE = [
  { key: "x", label: "Move X", limit: 100, unit: "%" },
  { key: "y", label: "Move Y", limit: 100, unit: "%" },
  { key: "rotation", label: "Rotate", limit: 180, unit: "°" },
] as const;

function ClipBasic({ clip, shut, onShut, run }: BasicProps) {
  const id = clip.id;
  const on = clip.sections;
  const flip = (s: ClipSection) => run(setClipSectionEnabled(id, s, !on[s]));
  const reset = (s: ClipSection) => run(resetClipSection(id, s));
  const strength = clip.filter?.strength ?? 0;
  const controls = useControls();
  const frame = useFrame(); // the sliders show what is on screen at the playhead
  const now = valuesAt(clip, frame);
  const zoom = Math.round(now.zoom);
  const opacity = Math.round(now.opacity);
  const animated = !!clip.keyframes?.length;
  const here = () => Math.floor(controls.liveFrame());
  const change = (key: keyof KeyValues, value: number) => {
    if (animated) run(setKeyValue(id, here(), key, value));
    else if (key === "zoom") run(setClipZoom(id, value));
    else if (key === "opacity") run(setClipOpacity(id, value));
    else run(setClipPlace(id, key, value));
  };
  const diamond = (
    <KeyframeButton on={!!keyAt(clip, frame)} onClick={() => run(toggleKeyframe(id, here()))} />
  );

  return (
    <div className="ve-rbody ve-hide-sb">
      {/* Filters */}
      <div className={`ve-sec${on.filters ? "" : " off"}`}>
        <SectionHead
          label="Filters"
          checked={on.filters}
          onToggle={() => flip("filters")}
          onReset={() => reset("filters")}
        />
        <div className="ve-sec-body">
          <Row label="Name">
            <select
              className="ve-select-field"
              aria-label="Filter"
              value={clip.filter?.name ?? ""}
              onChange={(e) => run(setFilterName(id, e.target.value || undefined))}
            >
              <option value="">None</option>
              {Object.keys(FILTERS).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
              {clip.filter && !(clip.filter.name in FILTERS) && <option>{clip.filter.name}</option>}
            </select>
          </Row>
          {clip.filter && (
            <div className="ve-curves">
              <button onClick={() => run(setFilterName(id, clip.filter?.name, true))}>
                Apply to all clips
              </button>
            </div>
          )}
          <Row label="Strength">
            <Slider
              label="Filter strength"
              value={strength}
              onChange={(v) => run(setFilterStrength(id, v))}
            />
            <NumberBox
              label="filter strength"
              text={`${strength}%`}
              onUp={() => run(setFilterStrength(id, strength + 1))}
              onDown={() => run(setFilterStrength(id, strength - 1))}
            />
            <KeyframeButton />
          </Row>
        </div>
      </div>

      {/* Effects */}
      <div className={`ve-sec${on.effects ? "" : " off"}`}>
        <SectionHead
          label="Effects"
          checked={on.effects}
          onToggle={() => flip("effects")}
          onReset={() => reset("effects")}
        />
        <div className="ve-sec-body">
          {clip.effects.map((fx, i) => (
            <Fragment key={fx.id}>
              <Row label={`NO ${i + 1}`}>
                <span className="ve-val strong">{fx.name}</span>
                <button
                  className="ve-mini"
                  aria-label={`Remove ${fx.name}`}
                  onClick={() => run(removeClipEffect(id, fx.id))}
                >
                  <Trash2 size={10} strokeWidth={1.9} />
                </button>
              </Row>
              <EffectStrength clip={clip} fx={fx} run={run} />
            </Fragment>
          ))}
          <AddEffect clip={clip} run={run} />
        </div>
      </div>

      {/* Position & Size */}
      <div className={`ve-sec${on.transform ? "" : " off"}`}>
        <SectionHead
          label="Position & Size"
          checked={on.transform}
          onToggle={() => flip("transform")}
          onReset={() => reset("transform")}
          caret
          open={!shut}
          onCaret={onShut}
        />
        {!shut && (
          <div className="ve-sec-body">
            <Row label="Zoom">
              <Slider label="Zoom" value={zoom} onChange={(v) => change("zoom", v)} />
              <NumberBox
                label="zoom"
                text={`${zoom}%`}
                onUp={() => change("zoom", zoom + 1)}
                onDown={() => change("zoom", zoom - 1)}
              />
              {diamond}
            </Row>
            {PLACE.map(({ key, label, limit, unit }) => (
              <Row key={key} label={label}>
                <Slider
                  label={label}
                  min={-limit}
                  max={limit}
                  value={Math.round(now[key])}
                  onChange={(v) => change(key, v)}
                />
                <NumberBox
                  label={label}
                  text={`${Math.round(now[key])}${unit}`}
                  onUp={() => change(key, Math.round(now[key]) + 1)}
                  onDown={() => change(key, Math.round(now[key]) - 1)}
                />
                {diamond}
              </Row>
            ))}
          </div>
        )}
      </div>

      <CurveRow clip={clip} run={run} />
      <FlipCrop clip={clip} run={run} />

      {/* Blend */}
      <div className={`ve-sec${on.blend ? "" : " off"}`}>
        <SectionHead
          label="Blend"
          checked={on.blend}
          onToggle={() => flip("blend")}
          onReset={() => reset("blend")}
        />
        <div className="ve-sec-body">
          <Row label="Mode">
            <select
              className="ve-select-field"
              aria-label="Blend mode"
              value={clip.blend}
              onChange={(e) => run(setClipBlend(id, e.target.value as BlendMode))}
            >
              {BLENDS.map((b) => (
                <option key={b} value={b}>
                  {titleCase(b)}
                </option>
              ))}
            </select>
          </Row>
          <Row label="Opacity">
            <Slider label="Opacity" value={opacity} onChange={(v) => change("opacity", v)} />
            <NumberBox
              label="opacity"
              text={`${opacity}%`}
              onUp={() => change("opacity", opacity + 1)}
              onDown={() => change("opacity", opacity - 1)}
            />
            {diamond}
          </Row>
        </div>
      </div>
    </div>
  );
}
