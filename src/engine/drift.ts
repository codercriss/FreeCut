/**
 * Keeping the playing picture in step with the playhead. Pure and unit-tested: given how far the video is from where
 * it should be, decide whether to leave it alone, gently change its speed, or jump it.
 *
 * Why it is shaped like this (Handover L-054): the first version nudged `playbackRate` on every frame and, in a real
 * browser, changed it 177 times in 5 seconds, hunting between 1.00× and 1.09×. Each change can make a phone's video
 * pipeline stutter. So now:
 *  - a DEAD ZONE inside which nothing is touched — a steady small offset is invisible. It is ASYMMETRIC (L-062):
 *    when the picture is BEHIND the clock the sound is ahead of the lips, which people notice from about 45 ms, so the
 *    zone is ±45 ms on that side; when the picture is AHEAD it is much less visible (about 125 ms before it bothers
 *    anyone), so it stays ±80 ms;
 *  - beyond it, ONE correction held until the video is within 15 ms (hysteresis), not re-decided every frame, and not
 *    started more often than every 400 ms. Speeding a late picture up gets more authority (+10 %) than slowing an
 *    early one down (−6 %): a phone whose decoder runs a few percent slow needs a bigger push than 6 % to catch up
 *    (0.94× × 1.06 is still below real time; 0.94× × 1.10 is not);
 *  - beyond ±450 ms the video is jumped (a seek), at most once per 800 ms.
 *
 * Measured (L-062, headless Chromium, same loop as Stage.tsx, decoder emulated at 0.97× / 0.94× of the requested
 * speed): the picture was more than 45 ms behind the sound for 53–100 % of frames with the old numbers and 1–4 % with
 * these, at 30 AND at 60 fps; on a healthy decoder there are still 0 rate changes. Limit: a decoder slower than about
 * 0.91× cannot be caught up by any speed nudge — that is a job for preview proxies (Roadmap 1b.2 item 2).
 */
export const DRIFT = {
  /** Leave the video alone while it is behind the clock by less than this (seconds). Sound ahead of picture. */
  deadBehind: 0.045,
  /** Leave the video alone while it is ahead of the clock by less than this (seconds). */
  deadAhead: 0.08,
  /** Once correcting, stop when this close (seconds). */
  back: 0.015,
  /** Beyond this, jump with a seek (seconds). */
  hard: 0.45,
  /** How much to speed up a video that is BEHIND while correcting (a fraction of the normal speed). */
  trimBehind: 0.1,
  /** How much to slow down a video that is AHEAD while correcting (a fraction of the normal speed). */
  trimAhead: 0.06,
  /** The shortest gap between starting two corrections (milliseconds). */
  minGapMs: 400,
  /** The shortest gap between two jumps (milliseconds). Doubles for every jump made soon after the last (backoff). */
  seekGapMs: 800,
  /** The longest the gap between jumps may grow to (milliseconds). */
  seekGapMaxMs: 4000,
  /** A jump within this long of the previous one counts as "still struggling": the next gap doubles (milliseconds). */
  seekStreakWindowMs: 6000,
  /** Until a jump has been timed, assume it lands this late (seconds). */
  leadDefaultSec: 0.25,
  /** Never aim a jump further ahead than this (seconds). */
  leadMaxSec: 2,
} as const;

export interface DriftState {
  correcting: boolean;
  lastChangeAt: number;
  lastSeekAt: number;
  /** How many jumps in a row came soon after the one before (0 = the last one was a fresh start). */
  seekStreak: number;
}

export type DriftAction = { kind: "none" } | { kind: "rate"; rate: number } | { kind: "seek" };

export const newDriftState = (): DriftState => ({
  correcting: false,
  lastChangeAt: -Infinity,
  lastSeekAt: -Infinity,
  seekStreak: 0,
});

const NONE: DriftAction = { kind: "none" };

/**
 * `drift` = where the video is minus where it should be, in seconds (positive: the picture is ahead).
 * `base` = the clip's normal playback rate. Updates `state`. Call it as often as you like (e.g. every video frame):
 * a "rate" action repeats while correcting, so apply it only when the value differs from the video's current rate.
 */
export function decideDrift(
  state: DriftState,
  drift: number,
  base: number,
  now: number,
): DriftAction {
  const abs = Math.abs(drift);
  if (abs > DRIFT.hard) {
    // Each jump in a row doubles the wait before the next: on a heavy clip a jump costs a few hundred milliseconds
    // to land, so jumping again and again only keeps the picture stuck (L-065).
    const gap = Math.min(DRIFT.seekGapMaxMs, DRIFT.seekGapMs * 2 ** state.seekStreak);
    if (now - state.lastSeekAt < gap) return NONE;
    state.seekStreak = now - state.lastSeekAt < DRIFT.seekStreakWindowMs ? state.seekStreak + 1 : 0;
    state.lastSeekAt = now;
    state.lastChangeAt = now;
    state.correcting = false;
    return { kind: "seek" };
  }
  const behind = drift < 0; // the picture is behind the clock, i.e. the sound is ahead of it
  const correction = base * (behind ? 1 + DRIFT.trimBehind : 1 - DRIFT.trimAhead);
  if (state.correcting) {
    if (abs >= DRIFT.back) return { kind: "rate", rate: correction };
    state.correcting = false;
    state.lastChangeAt = now;
    return { kind: "rate", rate: base };
  }
  const dead = behind ? DRIFT.deadBehind : DRIFT.deadAhead;
  if (abs > dead && now - state.lastChangeAt >= DRIFT.minGapMs) {
    state.correcting = true;
    state.lastChangeAt = now;
    return { kind: "rate", rate: correction };
  }
  return NONE;
}

/**
 * How long a jump really takes to show a picture: from asking for it to the first frame presented after it lands.
 * A jump aimed at where the clock IS arrives that much late, so it is aimed that far AHEAD instead (L-065).
 * One per playing video. Smooths over the last few jumps; starts from a guess.
 */
export class SeekLead {
  private ema: number = DRIFT.leadDefaultSec;
  private issuedAt: number | null = null;

  /** A jump was just asked for (`now` in milliseconds). */
  issue(now: number): void {
    this.issuedAt = now;
  }

  /** A frame was just presented. Times the pending jump, if there is one. */
  presented(now: number): void {
    if (this.issuedAt === null) return;
    const seconds = Math.min(DRIFT.leadMaxSec, Math.max(0, (now - this.issuedAt) / 1000));
    this.issuedAt = null;
    this.ema = 0.3 * this.ema + 0.7 * seconds; // trust the latest jump most: a slow phone is slow every time
  }

  /** How far ahead of the clock to aim the next jump, in seconds of wall time. */
  sec(): number {
    return Math.min(DRIFT.leadMaxSec, this.ema);
  }
}
