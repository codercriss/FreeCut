import { whenQuiet } from "../engine/busy";
import { diagEvent, setDiagProbe } from "../engine/diag";
import type { Asset } from "../model/types";
import { makeFilmstrip, type StripMeta, type StripResult } from "./filmstrip";
import { getMedia, getMediaRecord, putMedia, stripIdOf } from "./mediaStore";
import { refreshMedia } from "./useMediaUrl";

export interface QueueDeps {
  hasStrip(id: string): Promise<boolean>;
  getFile(mediaId: string): Promise<Blob | undefined>;
  make(file: Blob, durationSec: number): Promise<StripResult>;
  save(id: string, blob: Blob, meta: StripMeta): Promise<void>;
  refresh(id: string): void;
  warn(message: string): void;
  /** Optional: resolves when it is a good moment to start (the person is not playing, scrubbing or zooming). */
  pause?(): Promise<void>;
}

const realDeps: QueueDeps = {
  hasStrip: async (id) => !!(await getMediaRecord(id)),
  getFile: (id) => getMedia(id),
  make: (file, dur) => makeFilmstrip(file, dur, { pause: whenQuiet }),
  save: (id, blob, meta) => putMedia(id, blob, Date.now(), meta),
  refresh: refreshMedia,
  warn: (m) => console.warn(m),
  pause: () => whenQuiet(),
};

const jobs = new Map<string, Promise<void>>(); // one job per video per page load (also remembers failures)
let making = 0; // filmstrips being made right now (a hidden second video decoding: it competes with playback)
let waiting = 0; // jobs started but still waiting for a quiet moment or their turn
setDiagProbe("film", () => `filmstrips making ${making} · waiting ${waiting}`);
let chain: Promise<unknown> = Promise.resolve();

/** Forget everything (tests; also lets a retry happen after fixing the cause). */
export function resetFilmstripQueue(): void {
  jobs.clear();
  chain = Promise.resolve();
  making = 0;
  waiting = 0;
}

/**
 * Make sure an imported video has a filmstrip sprite. Cheap to call repeatedly: it checks storage first, builds
 * at most once per video per page load, builds one video at a time (a phone decodes one video comfortably), and
 * never throws — if it can't, the timeline keeps showing the poster.
 */
export function requestFilmstrip(
  asset: Asset,
  durationSec: number,
  deps: QueueDeps = realDeps,
): Promise<void> {
  if (asset.source.type !== "stored" || asset.kind !== "video" || durationSec <= 0)
    return Promise.resolve();
  const mediaId = asset.source.mediaId;
  const existing = jobs.get(mediaId);
  if (existing) return existing;
  const stripId = stripIdOf(mediaId);
  waiting += 1;
  const run = async () => {
    try {
      if (await deps.hasStrip(stripId)) return;
      await deps.pause?.(); // never start while the person is playing, scrubbing or zooming
      const file = await deps.getFile(mediaId);
      if (!file) return deps.warn(`[FreeCut] filmstrip: stored file for "${asset.name}" not found`);
      making += 1;
      diagEvent(`filmstrip start: ${asset.name}`);
      let r: StripResult;
      try {
        r = await deps.make(file, durationSec);
      } finally {
        making -= 1;
        diagEvent(`filmstrip end: ${asset.name}`);
      }
      if (r.blob && r.meta) {
        await deps.save(stripId, r.blob, r.meta);
        deps.refresh(stripId);
      } else {
        deps.warn(`[FreeCut] filmstrip for "${asset.name}" not made: ${r.notes.join(" · ")}`);
      }
    } catch (e) {
      deps.warn(
        `[FreeCut] filmstrip for "${asset.name}" failed: ${e instanceof Error ? e.message : String(e)}`,
      );
    } finally {
      waiting -= 1;
    }
  };
  const job = chain.then(run, run);
  chain = job.catch(() => undefined);
  jobs.set(mediaId, job);
  return job;
}
