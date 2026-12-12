import { expect, type Locator, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { clickScrub, nowTimecode, openEditor, pause, saved, test, toFrame } from "./helpers";

const here = path.dirname(fileURLToPath(import.meta.url));
const fx = (name: string) => path.join(here, "fixtures", name);
const VIDEO = fx("clip.webm"); // 2 s, 320×240, VP9 + Opus
const AUDIO = fx("tone.wav"); // 1 s
const PHOTO = fx("photo.png"); // 200×120

/** Open the editor and make the media library visible (desktop: always; phone: tap the Media tab). */
async function openLibrary(page: Page, isMobile: boolean) {
  await openEditor(page, isMobile);
  if (isMobile) await page.locator(".ve-mob-tool", { hasText: "Media" }).click();
  await expect(page.locator(".ve-import").first()).toBeVisible();
}
const importFiles = (page: Page, files: string[]) =>
  page.getByTestId("media-file-input").setInputFiles(files);
const tile = (page: Page, name: string) => page.locator(".ve-item", { hasText: name });
const toast = (page: Page) => page.locator(".ve-toast");
const loaded = (img: ReturnType<Page["locator"]>) =>
  expect
    .poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0))
    .toBe(true);
const total = async (page: Page) =>
  toFrame((await page.locator(".ve-time.total, .ve-mob-time .total").first().innerText()).trim());

test("imports a video, audio and a photo: real thumbnails, durations and waveform", async ({
  page,
  isMobile,
}) => {
  await openLibrary(page, !!isMobile);
  await importFiles(page, [VIDEO, AUDIO, PHOTO]);
  await expect(toast(page)).toContainText("Added 3 files to the library.");

  for (const n of ["clip.webm", "tone.wav", "photo.png"]) await expect(tile(page, n)).toBeVisible();

  // real poster images, generated from the actual files
  await loaded(tile(page, "clip.webm").locator("img.ve-art"));
  await loaded(tile(page, "photo.png").locator("img.ve-art"));

  // real durations (2 s video, 1 s audio) — photos show none
  await expect(tile(page, "clip.webm").locator(".ve-dur")).toHaveText("00:02");
  await expect(tile(page, "tone.wav").locator(".ve-dur")).toHaveText("00:01");
  await expect(tile(page, "photo.png").locator(".ve-dur")).toHaveCount(0);

  // audio: waveform computed from the real samples
  expect(await tile(page, "tone.wav").locator(".ve-ph-wave i").count()).toBeGreaterThan(10);

  // type filter
  await page.getByRole("combobox", { name: "Filter media" }).selectOption("image");
  await expect(page.locator(".ve-label")).toHaveText(["photo.png"]);
});

test("a bad video and a non-media file are explained, and nothing is added", async ({
  page,
  isMobile,
}) => {
  await openLibrary(page, !!isMobile);
  const before = await page.locator(".ve-item").count();
  await importFiles(page, [fx("broken.mp4"), fx("notes.txt")]);
  await expect(toast(page)).toContainText("Nothing was imported.");
  await expect(toast(page)).toContainText("broken.mp4");
  await expect(toast(page)).toContainText("This browser can’t play this video format.");
  await expect(toast(page)).toContainText("notes.txt");
  await expect(toast(page)).toContainText("Not a video, audio or photo file.");
  expect(await page.locator(".ve-item").count()).toBe(before);
  await toast(page).getByRole("button", { name: "Dismiss" }).click();
  await expect(toast(page)).toHaveCount(0);
});

test("one bad file doesn't stop the good ones", async ({ page, isMobile }) => {
  await openLibrary(page, !!isMobile);
  await importFiles(page, [fx("broken.mp4"), PHOTO]);
  await expect(toast(page)).toContainText("Added 1 file to the library.");
  await expect(toast(page)).toContainText("broken.mp4");
  await expect(tile(page, "photo.png")).toBeVisible();
});

test("split and delete on a real clip: cut it, play across the cut, delete a piece, undo", async ({
  page,
  isMobile,
}) => {
  await openLibrary(page, !!isMobile);
  await importFiles(page, [VIDEO]);
  await expect(toast(page)).toContainText("Added 1 file");
  // two copies end to end (lands at 1678 and ~1798), so there is plenty of timeline left to play after a cut
  const add = page.getByRole("button", { name: "Add clip.webm to timeline" });
  await add.click();
  await add.click();
  if (isMobile) await page.getByRole("button", { name: "Done" }).click();
  await pause(page);
  const all = await total(page);
  const split = page.getByRole("button", { name: "Split" });
  const clips = page.locator(".ve-vclip");
  await expect(clips).toHaveCount(3);

  // the second copy is selected and the playhead is at the very start (outside it): nothing to split
  await expect(split).toBeDisabled();
  await clips.nth(1).click(); // select the first copy instead

  // put the playhead about half a second into that copy, then cut
  await seekToFrame(page, !!isMobile, 1678 + 30, all);
  await expect.poll(async () => toFrame(await nowTimecode(page))).toBeGreaterThanOrEqual(1678 + 20);
  await expect(split).toBeEnabled();
  await split.click();
  await expect(clips).toHaveCount(4);
  expect(await total(page)).toBe(all); // cutting never changes the length
  const cut = toFrame(await nowTimecode(page));

  // play across the cut: the clock passes it and the picture keeps following (no stall at the join)
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect
    .poll(async () => toFrame(await nowTimecode(page)), { timeout: 15_000 })
    .toBeGreaterThan(cut + 12);
  const video = page.locator("video.ve-stage-vid");
  await expect(video).toHaveCount(1);
  const t1 = await video.evaluate((v: HTMLVideoElement) => v.currentTime);
  await page.waitForTimeout(300);
  const t2 = await video.evaluate((v: HTMLVideoElement) => v.currentTime);
  expect(t2).toBeGreaterThan(t1 + 0.1);
  await pause(page);

  // select the piece after the cut and delete it, and undo brings it back
  await clips.nth(2).click();
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(clips).toHaveCount(3);
  // the Main track magnet is on by default: the later clip slides left to close the gap, so the project is shorter
  expect(await total(page)).toBeLessThan(all);
  await page.getByRole("button", { name: "Undo" }).first().click();
  await expect(clips).toHaveCount(4);
  expect(await total(page)).toBe(all);

  // with the magnet off, the same delete leaves a gap and the end does not move
  const magnet = isMobile
    ? page.getByRole("button", { name: "Main track magnet" })
    : page.getByTitle("Main track magnet");
  await expect(magnet).toHaveAttribute("aria-pressed", "true");
  await magnet.click();
  await expect(page.getByTestId("flash")).toContainText("Main track magnet off");
  await clips.nth(2).click();
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(clips).toHaveCount(3);
  expect(await total(page)).toBe(all);
});

/** Drag a trim grip with the mouse by `dx` pixels (positive = right). */
async function dragGrip(page: Page, edge: "start" | "end", dx: number) {
  const grip = page.locator(`[data-trim="${edge}"]`);
  await expect(grip).toBeVisible();
  await grip.scrollIntoViewIfNeeded(); // a person would scroll to it; the grip can sit outside the visible timeline
  const b = (await grip.boundingBox())!;
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y, { steps: 5 });
  await page.mouse.move(x + dx, y, { steps: 5 });
  await page.mouse.up();
}

test("trim: drag the grips of a real clip — the length changes, the footage shown is the trimmed part, undo restores", async ({
  page,
  isMobile,
}) => {
  await openLibrary(page, !!isMobile);
  await importFiles(page, [fx("clip8.webm")]); // 8 s = 480 frames
  await expect(toast(page)).toContainText("Added 1 file");
  await page.getByRole("button", { name: "Add clip8.webm to timeline" }).click(); // lands at 1678, selected
  if (isMobile) await page.getByRole("button", { name: "Done" }).click();
  await pause(page);
  const all = 1678 + 480;
  expect(await total(page)).toBe(all);

  // bring the clip to the middle of the view so both grips are on screen, then measure its size
  await seekToFrame(page, !!isMobile, 1678 + 240, all);
  const clipBox = page.locator('.ve-vclip[aria-selected="true"]');
  await expect(clipBox).toHaveCount(1);
  const wide = (await clipBox.boundingBox())!.width;

  // cut about a quarter off the FRONT (the magnet is on by default: the clip keeps its place, what follows closes up)
  await dragGrip(page, "start", wide / 4);
  await expect.poll(() => total(page)).toBeLessThan(all - 100); // ≈ 120 frames shorter (wait: the screen follows a frame later)
  const afterFront = await total(page);
  expect(all - afterFront).toBeLessThan(140);

  // the picture at the clip's first frames now comes from ~2 s into the file, not from 0
  await seekToFrame(page, !!isMobile, 1678 + 10, afterFront);
  const video = page.locator("video.ve-stage-vid");
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 20_000 })
    .toBeGreaterThan(1.7);

  // then about a quarter off the END
  await seekToFrame(page, !!isMobile, 1678 + 150, afterFront);
  const narrow = (await clipBox.boundingBox())!.width;
  await dragGrip(page, "end", -narrow / 4);
  await expect.poll(() => total(page)).toBeLessThan(afterFront - 70);
  const afterEnd = await total(page);
  expect(afterFront - afterEnd).toBeLessThan(100);

  // two drags = two undo steps, and the length is back
  const undo = page.getByRole("button", { name: "Undo" }).first();
  await undo.click();
  await expect.poll(() => total(page)).toBe(afterFront);
  await undo.click();
  await expect.poll(() => total(page)).toBe(all);
});

/** Drag a whole clip with the mouse by `dx` pixels (positive = right), pressing it in the middle. */
async function dragClip(page: Page, clip: Locator, dx: number, dy = 0) {
  await clip.scrollIntoViewIfNeeded();
  const b = (await clip.boundingBox())!;
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 6 });
  await page.mouse.move(x + dx, y + dy, { steps: 6 });
  await page.mouse.up();
}

test("move: drag a real clip — re-order on the main track (magnet on), free move (magnet off), undo", async ({
  page,
  isMobile,
}) => {
  await openLibrary(page, !!isMobile);
  await importFiles(page, [VIDEO]);
  await expect(toast(page)).toContainText("Added 1 file");
  const add = page.getByRole("button", { name: "Add clip.webm to timeline" });
  await add.click();
  await add.click(); // two copies end to end after the sample clip: A (~1678–1798), B (~1798–1918)
  if (isMobile) await page.getByRole("button", { name: "Done" }).click();
  await pause(page);
  const all = await total(page);
  const clips = page.locator(".ve-vclip");
  await expect(clips).toHaveCount(3);
  // find the two copies by their ids, not their position on the page (a re-order can swap positions)
  const idA = (await clips.nth(1).getAttribute("data-clip-id"))!;
  const idB = (await clips.nth(2).getAttribute("data-clip-id"))!;
  const a = page.locator(`[data-clip-id="${idA}"]`);
  const b = page.locator(`[data-clip-id="${idB}"]`);
  const leftOf = (l: Locator) => l.evaluate((el) => parseFloat((el as HTMLElement).style.left));
  const aBeforeB = async () => (await leftOf(a)) < (await leftOf(b));
  await seekToFrame(page, !!isMobile, 1678 + 120, all); // bring them into view
  expect(await aBeforeB()).toBe(true);

  // magnet on (the default): dragging B left past A's middle re-orders them; the project is no longer or shorter
  const gap = (await leftOf(b)) - (await leftOf(a));
  await dragClip(page, b, -gap * 1.7);
  await expect.poll(async () => !(await aBeforeB())).toBe(true);
  expect(await total(page)).toBe(all);
  const undo = page.getByRole("button", { name: "Undo" }).first();
  await undo.click();
  await expect.poll(aBeforeB).toBe(true);

  // magnet off: a free move into the empty space after the last clip makes the project longer
  const magnet = isMobile
    ? page.getByRole("button", { name: "Main track magnet" })
    : page.getByTitle("Main track magnet");
  await magnet.click();
  await expect(page.getByTestId("flash")).toContainText("Main track magnet off");
  await dragClip(page, b, 150);
  await expect.poll(() => total(page)).toBeGreaterThan(all);
  await undo.click();
  await expect.poll(() => total(page)).toBe(all);
});

test("move: drag a picture clip UP onto the overlay track, then undo", async ({
  page,
  isMobile,
}) => {
  await openLibrary(page, !!isMobile);
  await importFiles(page, [VIDEO]);
  await expect(toast(page)).toContainText("Added 1 file");
  const add = page.getByRole("button", { name: "Add clip.webm to timeline" });
  await add.click();
  await add.click(); // A and B on the main track, end to end
  if (isMobile) await page.getByRole("button", { name: "Done" }).click();
  await pause(page);
  const all = await total(page);
  const clips = page.locator(".ve-vclip");
  await expect(clips).toHaveCount(3);
  const idA = (await clips.nth(1).getAttribute("data-clip-id"))!;
  const idB = (await clips.nth(2).getAttribute("data-clip-id"))!;
  const a = page.locator(`[data-clip-id="${idA}"]`);
  const b = page.locator(`[data-clip-id="${idB}"]`);
  const topOf = (l: Locator) => l.evaluate((el) => (el as HTMLElement).getBoundingClientRect().top);
  await seekToFrame(page, !!isMobile, 1678 + 120, all);
  const sameRow = async () => Math.abs((await topOf(a)) - (await topOf(b))) < 2;
  expect(await sameRow()).toBe(true); // both on the main track

  // drag B straight up, one row: it goes to the overlay track (on the phone that row appears once it holds a clip)
  await dragClip(page, b, 0, -60);
  await expect.poll(async () => (await topOf(b)) < (await topOf(a)) - 20).toBe(true); // B is now ABOVE A
  await page.getByRole("button", { name: "Undo" }).first().click();
  await expect.poll(sameRow).toBe(true);
  expect(await total(page)).toBe(all);
});

test("snapping: a trimmed end catches exactly on the playhead (a few pixels short of it, it still lands on it)", async ({
  page,
  isMobile,
}) => {
  await openLibrary(page, !!isMobile);
  await importFiles(page, [fx("clip8.webm")]); // 480 frames
  await expect(toast(page)).toContainText("Added 1 file");
  await page.getByRole("button", { name: "Add clip8.webm to timeline" }).click(); // 1678–2158, selected
  if (isMobile) await page.getByRole("button", { name: "Done" }).click();
  await pause(page);
  await seekToFrame(page, !!isMobile, 1678 + 240, 1678 + 480);
  await expect.poll(async () => toFrame(await nowTimecode(page))).toBeGreaterThan(1678 + 200);
  const at = toFrame(await nowTimecode(page)); // where the playhead really is

  const grip = page.locator('[data-trim="end"]');
  await grip.scrollIntoViewIfNeeded(); // scroll FIRST, then measure everything in the same view
  const clipBox = (await page.locator('.ve-vclip[aria-selected="true"]').boundingBox())!;
  const gb = (await grip.boundingBox())!;
  const playheadX = clipBox.x + ((at - 1678) / 480) * clipBox.width;
  const edgeX = gb.x + gb.width; // the clip's end edge is the grip's outer side
  // drop the END 4 px beyond the playhead — without snapping that is ~10 frames too long
  await dragGrip(page, "end", playheadX + 4 - edgeX);
  await expect.poll(() => total(page)).toBe(at);
});

test("phone: the toast sits low over the open media sheet, and above the tool strip once the sheet is closed", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "phone layout only");
  await openLibrary(page, true);
  await importFiles(page, [fx("broken.mp4")]); // an error toast stays until dismissed
  await expect(toast(page)).toContainText("Nothing was imported");

  // sheet open: no tool strip at the bottom, so the toast hugs the bottom (12 px + the home-indicator inset,
  // which is 0 in the test browser; on an iPhone it is about 34 px)
  const vh = page.viewportSize()!.height;
  const low = await toast(page).boundingBox();
  expect(vh - (low!.y + low!.height)).toBeLessThanOrEqual(24);
  expect(vh - (low!.y + low!.height)).toBeGreaterThanOrEqual(8);

  // sheet closed: the tool strip is back at the bottom; the toast must not sit on top of it
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.locator(".ve-mob-sheet.open")).toHaveCount(0);
  await expect
    .poll(async () => {
      const t = await toast(page).boundingBox();
      const strip = await page.locator(".ve-mob-toolbar").boundingBox();
      return t!.y + t!.height <= strip!.y + 1;
    })
    .toBe(true);
});

test("add to timeline: the clip lands at the end, the project grows, the player shows the real picture", async ({
  page,
  isMobile,
}) => {
  await openLibrary(page, !!isMobile);
  await importFiles(page, [VIDEO]);
  await expect(toast(page)).toContainText("Added 1 file");
  const before = await total(page);
  expect(before).toBe(1678);

  await page.getByRole("button", { name: "Add clip.webm to timeline" }).click();
  expect(await total(page)).toBeGreaterThanOrEqual(1678 + 118); // + ~2 s at 60 fps
  expect(await total(page)).toBeLessThanOrEqual(1678 + 124);
  await expect(page.locator(".ve-vclip")).toHaveCount(2);

  // the new clip's filmstrip is made of its real poster
  const added = page.locator('.ve-vclip:not([data-clip-id="clip-main"])');
  await expect(added.locator(".ve-frame.poster").first()).toBeVisible();

  // seek into it: the stage shows the imported video's poster
  if (isMobile) {
    await page.getByRole("button", { name: "Done" }).click(); // close the media sheet
  }
  await pause(page);
  if (isMobile) {
    await page.locator(".ve-mob-scroll").evaluate((el) => {
      el.scrollLeft = (1700 / 60) * 28;
    });
  } else {
    await clickScrub(page, 0.99);
  }
  // The scroll event (phone) / click (desktop) reaches the player a frame later and the timecode follows the
  // throttled screen state, so wait for it instead of reading it at once (L-057: set-then-read is a race).
  await expect.poll(async () => toFrame(await nowTimecode(page))).toBeGreaterThanOrEqual(1678);
  await loaded(page.locator("img.ve-stage-img"));
});

test("everything survives closing and reopening: library, thumbnails and the timeline clip", async ({
  page,
  isMobile,
}) => {
  await openLibrary(page, !!isMobile);
  await importFiles(page, [VIDEO, PHOTO]);
  await expect(toast(page)).toContainText("Added 2 files");
  await page.getByRole("button", { name: "Add photo.png to timeline" }).click();
  await saved(page);

  await page.reload();
  await openLibrary(page, !!isMobile);
  await expect(tile(page, "clip.webm")).toBeVisible();
  await expect(tile(page, "photo.png")).toBeVisible();
  await loaded(tile(page, "clip.webm").locator("img.ve-art")); // the poster blob came back from storage
  await loaded(tile(page, "photo.png").locator("img.ve-art"));
  await expect(page.locator(".ve-vclip")).toHaveCount(2);
  expect(await total(page)).toBe(1678 + 300); // a photo defaults to 5 s
});

test("rename, delete (with its clips), then undo brings everything back", async ({
  page,
  isMobile,
}) => {
  await openLibrary(page, !!isMobile);
  await importFiles(page, [PHOTO]);
  await expect(tile(page, "photo.png")).toBeVisible();
  await page.getByRole("button", { name: "Add photo.png to timeline" }).click();

  // rename
  await page.getByRole("button", { name: "More options for photo.png" }).click();
  await page.getByRole("button", { name: "Rename…" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Holiday photo");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(tile(page, "Holiday photo")).toBeVisible();

  // delete: warns about the clip on the timeline
  await page.getByRole("button", { name: "More options for Holiday photo" }).click();
  await page.getByRole("button", { name: "Delete…" }).click();
  const confirm = page.getByRole("dialog", { name: "Delete media?" });
  await expect(confirm).toContainText("1 clip on the timeline");
  await confirm.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(tile(page, "Holiday photo")).toHaveCount(0);
  await expect(page.locator(".ve-vclip")).toHaveCount(1);

  // undo restores the asset, its clip and its thumbnail
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(tile(page, "Holiday photo")).toBeVisible();
  await expect(page.locator(".ve-vclip")).toHaveCount(2);
  await loaded(tile(page, "Holiday photo").locator("img.ve-art"));
});

test("phone: Home → Import media opens the media sheet ready to import", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "phone flow");
  await page.goto("/");
  await page.getByRole("button", { name: "Import media" }).first().click();
  await expect(page.getByRole("dialog", { name: "Media" })).toBeVisible();
  await expect(page.locator(".ve-import").first()).toBeVisible();
  await importFiles(page, [PHOTO]);
  await expect(tile(page, "photo.png")).toBeVisible();
});

test("an existing Phase 0 project (database v1, schema v1) upgrades without losing a thing", async ({
  page,
  isMobile,
}) => {
  // Recreate exactly what a Phase-0 phone has stored: IndexedDB version 1, a schema-1 project with the user's edit.
  const v1 = JSON.parse(
    fs.readFileSync(path.join(here, "..", "src", "model", "fixtures", "project.v1.json"), "utf8"),
  );
  v1.id = "sample-project";
  v1.name = "Edited on iPhone";
  v1.tracks.find((t: { kind: string }) => t.kind === "main").muted = true;

  await page.goto("/favicon.svg"); // same origin, no app running yet
  await page.evaluate(
    (project) =>
      new Promise<void>((resolve, reject) => {
        const del = indexedDB.deleteDatabase("freecut");
        del.onerror = () => reject(del.error);
        del.onsuccess = () => {
          const open = indexedDB.open("freecut", 1);
          open.onupgradeneeded = () => {
            open.result.createObjectStore("projects", { keyPath: "id" });
            open.result.createObjectStore("meta", { keyPath: "key" });
          };
          open.onsuccess = () => {
            const tx = open.result.transaction(["projects", "meta"], "readwrite");
            tx.objectStore("projects").put(project);
            tx.objectStore("meta").put({ key: "lastProjectId", value: project.id });
            tx.oncomplete = () => {
              open.result.close();
              resolve();
            };
          };
          open.onerror = () => reject(open.error);
        };
      }),
    v1,
  );

  await openEditor(page, !!isMobile);
  await expect(page.getByText("Edited on iPhone").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Mute clip" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // work in the new version on top of the old project, then check what is stored
  if (isMobile) await page.locator(".ve-mob-tool", { hasText: "Media" }).click();
  await importFiles(page, [PHOTO]);
  await expect(tile(page, "photo.png")).toBeVisible();
  await saved(page);

  const stored = await page.evaluate(
    () =>
      new Promise<{ version: number; schema: number; name: string; assets: number }>(
        (resolve, reject) => {
          const open = indexedDB.open("freecut");
          open.onerror = () => reject(open.error);
          open.onsuccess = () => {
            const db = open.result;
            const req = db.transaction("projects").objectStore("projects").get("sample-project");
            req.onsuccess = () =>
              resolve({
                version: db.version,
                schema: req.result.schemaVersion,
                name: req.result.name,
                assets: req.result.assets.length,
              });
          };
        },
      ),
  );
  expect(stored.version).toBe(2);
  expect(stored.schema).toBe(2);
  expect(stored.name).toBe("Edited on iPhone");
  expect(stored.assets).toBe(7); // 6 demo + 1 imported
});

test("no thumbnail? the browser's own first frame fills in, and Create thumbnail brings the picture back", async ({
  page,
  isMobile,
}) => {
  await openLibrary(page, !!isMobile);
  await importFiles(page, [VIDEO]);
  await expect(toast(page)).toContainText("Added 1 file");
  await loaded(tile(page, "clip.webm").locator("img.ve-art"));
  await saved(page);

  // Simulate "this phone couldn't make a poster": delete the poster behind the app's back, then reload.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("freecut");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction("media", "readwrite");
          const store = tx.objectStore("media");
          const keys = store.getAllKeys();
          keys.onsuccess = () => {
            for (const k of keys.result) if (String(k).endsWith(":poster")) store.delete(k);
          };
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
        };
      }),
  );
  await page.reload();
  await openLibrary(page, !!isMobile);

  const t = tile(page, "clip.webm");
  await expect(t.locator("img.ve-art")).toHaveCount(0);
  await expect(t.locator(".ve-ph.video")).toBeVisible(); // icon placeholder
  await expect(t.locator("video.ve-art-raw")).toHaveCount(1); // …with the browser's own first frame layered on it
  await expect
    .poll(() => t.locator("video.ve-art-raw").evaluate((v: HTMLVideoElement) => v.videoWidth))
    .toBeGreaterThan(0);

  // retry from the menu
  await page.getByRole("button", { name: "More options for clip.webm" }).click();
  await page.getByRole("button", { name: "Create thumbnail" }).click();
  await expect(page.getByRole("button", { name: "Create thumbnail" })).toHaveCount(0); // done: the button goes away
  await page.getByRole("button", { name: "Add to timeline" }).waitFor();
  await page.keyboard.press("Escape");
  await loaded(t.locator("img.ve-art"));
  await expect(t.locator("video.ve-art-raw")).toHaveCount(0);
});

test("the timeline filmstrip shows DIFFERENT frames of the real video (not one picture repeated)", async ({
  page,
  isMobile,
}) => {
  await openLibrary(page, !!isMobile);
  await importFiles(page, [fx("clip8.webm")]); // 8 s: testsrc2 has a running clock, so every second looks different
  await expect(toast(page)).toContainText("Added 1 file");
  await page.getByRole("button", { name: "Add clip8.webm to timeline" }).click();

  // the sprite is built in the background the first time the clip shows on the timeline
  const cells = page.locator('.ve-vclip:not([data-clip-id="clip-main"]) .ve-frame.strip');
  await expect.poll(() => cells.count(), { timeout: 40_000 }).toBeGreaterThan(2);

  // each cell points at a different frame of the source, in time order
  const frames = (await cells.evaluateAll((els) =>
    els.map((e) => Number((e as HTMLElement).dataset.frame)),
  )) as number[];
  expect(new Set(frames).size).toBe(frames.length);
  expect(frames).toEqual([...frames].sort((a, b) => a - b));

  // …and the stored sprite really contains different pictures: compare the first and last frame's pixels
  const different = await page.evaluate(
    () =>
      new Promise<{ count: number; changed: number }>((resolve, reject) => {
        const open = indexedDB.open("freecut");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const req = open.result.transaction("media").objectStore("media").getAll();
          req.onsuccess = async () => {
            const rec = (
              req.result as Array<{
                id: string;
                blob: Blob;
                meta?: { count: number; cols: number; cellW: number; cellH: number };
              }>
            ).find((r) => r.id.endsWith(":strip"));
            if (!rec?.meta) return reject(new Error("no strip record"));
            const bmp = await createImageBitmap(rec.blob);
            const { count, cols, cellW, cellH } = rec.meta;
            const read = (i: number) => {
              const c = document.createElement("canvas");
              c.width = cellW;
              c.height = cellH;
              const ctx = c.getContext("2d")!;
              ctx.drawImage(
                bmp,
                (i % cols) * cellW,
                Math.floor(i / cols) * cellH,
                cellW,
                cellH,
                0,
                0,
                cellW,
                cellH,
              );
              return ctx.getImageData(0, 0, cellW, cellH).data;
            };
            const a = read(0);
            const b = read(count - 1);
            let changed = 0;
            for (let i = 0; i < a.length; i += 4)
              if (
                Math.abs(a[i] - b[i]) +
                  Math.abs(a[i + 1] - b[i + 1]) +
                  Math.abs(a[i + 2] - b[i + 2]) >
                60
              )
                changed++;
            resolve({ count, changed });
          };
        };
      }),
  );
  expect(different.count).toBe(8);
  expect(different.changed).toBeGreaterThan(300); // a clearly different picture, not noise

  // it survives a reload (stored beside the video), and the clip draws from it again
  await saved(page);
  await page.reload();
  await openEditor(page, !!isMobile);
  await expect.poll(() => cells.count(), { timeout: 20_000 }).toBeGreaterThan(2);
});

/** Put the playhead on a timeline frame (desktop: click the scrub bar; phone: scroll the timeline). */
async function seekToFrame(page: Page, isMobile: boolean, frame: number, totalFrames: number) {
  if (isMobile) {
    await page
      .locator(".ve-mob-scroll")
      .evaluate((el, x) => void (el.scrollLeft = x), (frame / 60) * 28);
  } else {
    await clickScrub(page, frame / totalFrames);
  }
}

test("quality: the player shows the ORIGINAL photo, not the small preview", async ({
  page,
  isMobile,
}) => {
  await openLibrary(page, !!isMobile);
  await importFiles(page, [fx("big.png")]); // 1600×900
  await expect(toast(page)).toContainText("Added 1 file");
  await page.getByRole("button", { name: "Add big.png to timeline" }).click();
  if (isMobile) await page.getByRole("button", { name: "Done" }).click();
  await seekToFrame(page, !!isMobile, 1678 + 150, 1678 + 300); // inside the photo's 5 s

  const stage = page.locator(".ve-video img.ve-stage-img");
  await expect(stage).toHaveCount(2); // [0] the small poster underneath, [1] the original on top
  await expect
    .poll(() => stage.nth(1).evaluate((i: HTMLImageElement) => (i.complete ? i.naturalWidth : 0)))
    .toBe(1600);
  expect(await stage.nth(0).evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeLessThanOrEqual(
    512,
  ); // the placeholder
  await expect
    .poll(() => stage.nth(1).evaluate((i: HTMLImageElement) => getComputedStyle(i).opacity))
    .toBe("1");
});

test("quality: the player shows a real full-resolution video frame that follows the playhead", async ({
  page,
  isMobile,
}) => {
  await openLibrary(page, !!isMobile);
  await importFiles(page, [fx("clip8.webm")]);
  await expect(toast(page)).toContainText("Added 1 file");
  await page.getByRole("button", { name: "Add clip8.webm to timeline" }).click();
  if (isMobile) await page.getByRole("button", { name: "Done" }).click();
  const total = 1678 + 480;

  const video = page.locator("video.ve-stage-vid");
  const grab = () =>
    video.evaluate((v: HTMLVideoElement) => {
      const c = document.createElement("canvas");
      c.width = 32;
      c.height = 18;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(v, 0, 0, 32, 18);
      return {
        t: v.currentTime,
        vw: v.videoWidth,
        pixels: Array.from(ctx.getImageData(0, 0, 32, 18).data),
      };
    });

  await seekToFrame(page, !!isMobile, 1678 + 60, total); // 1 s into the clip
  await expect.poll(async () => (await grab()).t, { timeout: 20_000 }).toBeGreaterThan(0.7);
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => getComputedStyle(v).opacity))
    .toBe("1"); // verified, so shown
  const first = await grab();
  expect(first.t).toBeLessThan(1.4);
  expect(first.vw).toBe(320); // the real video, not a thumbnail

  await seekToFrame(page, !!isMobile, 1678 + 360, total); // 6 s into the clip
  await expect.poll(async () => (await grab()).t, { timeout: 20_000 }).toBeGreaterThan(5.6);
  const second = await grab();
  expect(second.t).toBeLessThan(6.4);
  let changed = 0;
  for (let i = 0; i < first.pixels.length; i += 4) {
    if (
      Math.abs(first.pixels[i] - second.pixels[i]) +
        Math.abs(first.pixels[i + 1] - second.pixels[i + 1]) +
        Math.abs(first.pixels[i + 2] - second.pixels[i + 2]) >
      60
    )
      changed++;
  }
  expect(changed).toBeGreaterThan(40); // clearly a different picture at 6 s than at 1 s
});
