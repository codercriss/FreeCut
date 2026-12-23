/**
 * iOS can refuse `video.play()` unless a tap asked for it (Low Power Mode does). A video that has been started once
 * from a tap may be started by code afterwards, so the first tap after it appears starts and pauses it.
 */
export function unlockVideosOnTap(): () => void {
  const done = new WeakSet<HTMLVideoElement>();
  const unlock = () => {
    document.querySelectorAll("video").forEach((v) => {
      if (done.has(v) || !v.paused || v.seeking || !v.muted) return;
      done.add(v);
      v.play()?.catch((e: Error) => e.name === "NotAllowedError" && done.delete(v));
      v.pause();
    });
  };
  // `click` counts as a tap to iOS, and runs before React's handler when captured
  document.addEventListener("click", unlock, true);
  return () => document.removeEventListener("click", unlock, true);
}
