import { usePlayback } from "../engine/playback";

const clamp = (n: number) => Math.min(100, Math.max(0, Number.isFinite(n) ? n : 0));

/** Two bars, left and right sound level (0–100, bottom up). Purely presentational. */
export function LevelBars({
  left,
  right,
  className = "",
}: {
  left: number;
  right: number;
  className?: string;
}) {
  return (
    <span className={`ve-meter ${className}`.trim()} aria-hidden="true" data-testid="level-meter">
      {[left, right].map((l, i) => (
        <i key={i}>
          <b style={{ height: `${100 - clamp(l)}%` }} />
        </i>
      ))}
    </span>
  );
}

/**
 * The real sound-level meter, read from the sound engine's analysers while playing (flat when paused or when there
 * is no sound). One component for the desktop and the phone player.
 */
export function LevelMeter({ className }: { className?: string }) {
  const { playing, levels } = usePlayback();
  const [l1, l2] = playing ? levels() : [0, 0];
  return <LevelBars left={l1} right={l2} className={className} />;
}
