/** The picture of a video file at `seconds`, as a PNG file at the video's own size. */
export async function captureFrame(blob: Blob, seconds: number): Promise<File> {
  const url = URL.createObjectURL(blob);
  const v = document.createElement("video");
  const wait = (event: string) =>
    new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("The video did not respond.")), 10_000);
      v.addEventListener(event, () => (clearTimeout(timer), resolve()), { once: true });
    });
  try {
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    const loaded = wait("loadeddata");
    v.src = url;
    // iOS only loads picture data once the video has been asked to play
    void v.play()?.catch(() => undefined);
    await loaded;
    v.pause();
    const sought = wait("seeked");
    v.currentTime = seconds;
    await sought;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext("2d")!.drawImage(v, 0, 0);
    const png = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
    if (!png) throw new Error("Could not read the frame.");
    return new File([png], "Freeze frame.png", { type: "image/png" });
  } finally {
    v.removeAttribute("src");
    URL.revokeObjectURL(url);
  }
}
