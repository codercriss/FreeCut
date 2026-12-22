import { captureFrame } from "../../media/captureFrame";
import { getMedia } from "../../media/mediaStore";
import { activeVisualClip } from "../../model/selectors";
import type { Project } from "../../model/types";
import { flash } from "../../ui/flash";

/** Save the picture at `frame` as an image file, for use as the video's cover. */
export async function saveCover(project: Project, frame: number): Promise<void> {
  const clip = activeVisualClip(project, frame);
  const asset = project.assets.find((a) => a.id === clip?.assetId);
  if (!clip || asset?.source.type !== "stored") return flash("No picture of yours at the playhead");
  try {
    const blob = await getMedia(asset.source.mediaId);
    if (!blob) throw new Error("The file is missing.");
    const seconds = (clip.sourceIn + (frame - clip.start) * clip.speed) / project.settings.fps;
    const file = asset.kind === "video" ? await captureFrame(blob, seconds) : blob;
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = asset.kind === "video" ? "cover.png" : asset.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    flash("Cover image saved");
  } catch (e) {
    flash((e as Error).message);
  }
}
