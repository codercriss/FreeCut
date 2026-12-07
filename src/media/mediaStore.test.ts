import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import { createSampleProject } from "../model/sample";
import type { Asset, Project } from "../model/types";
import { idbPut, resetDbCache } from "../storage/idb";
import { quarantineRaw, saveProject } from "../storage/projectRepo";
import {
  deleteMedia,
  getMedia,
  getMediaRecord,
  isQuotaError,
  listMediaIds,
  MediaWriteError,
  mediaKeysOfAsset,
  posterIdOf,
  putMedia,
  rawMediaKeys,
  referencedMediaKeys,
  SWEEP_GRACE_MS,
  sweepOrphanMedia,
  totalMediaBytes,
} from "./mediaStore";

beforeEach(() => {
  resetDbCache();
  (globalThis as { indexedDB: IDBFactory }).indexedDB = new IDBFactory();
});

const stored = (id: string, mediaId: string): Asset => ({
  id,
  kind: "video",
  name: id,
  durationFrames: 60,
  source: { type: "stored", mediaId },
});
const withAssets = (assets: Asset[], id = "sample-project"): Project => ({
  ...createSampleProject(1),
  id,
  assets: [...createSampleProject(1).assets, ...assets],
});
const blob = (s: string, type = "video/mp4") => new Blob([s], { type });
const OLD = Date.now() - 2 * SWEEP_GRACE_MS;

describe("media store", () => {
  it("stores, reads back, lists and deletes blobs", async () => {
    await putMedia("m1", blob("hello", "audio/wav"));
    await putMedia("m2", blob("world!"));
    expect(await (await getMedia("m1"))!.text()).toBe("hello");
    expect((await getMedia("m1"))!.type).toBe("audio/wav");
    expect((await listMediaIds()).sort()).toEqual(["m1", "m2"]);
    expect(await totalMediaBytes()).toBe(11);
    await deleteMedia("m1");
    expect(await getMedia("m1")).toBeUndefined();
    expect(await listMediaIds()).toEqual(["m2"]);
  });

  it("survives a reconnect (durable)", async () => {
    await putMedia("m1", blob("persist"));
    resetDbCache();
    expect(await (await getMedia("m1"))!.text()).toBe("persist");
  });
});

describe("database upgrade v1 → v2 (a real user's phone already has a v1 database)", () => {
  it("keeps existing projects and the last-project pointer, and adds the media store", async () => {
    // Build a genuine v1 database exactly as Phase 0 did.
    const v1 = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("freecut", 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore("projects", { keyPath: "id" });
        req.result.createObjectStore("meta", { keyPath: "key" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const old = { ...createSampleProject(5), schemaVersion: 1, name: "Edited on iPhone" };
    await new Promise<void>((resolve) => {
      const tx = v1.transaction(["projects", "meta"], "readwrite");
      tx.objectStore("projects").put(old);
      tx.objectStore("meta").put({ key: "lastProjectId", value: old.id });
      tx.oncomplete = () => resolve();
    });
    v1.close();

    // Now the new code opens it.
    const { loadProject, getLastProjectId } = await import("../storage/projectRepo");
    const p = await loadProject(old.id);
    expect(p!.name).toBe("Edited on iPhone");
    expect(p!.schemaVersion).toBe(2); // migrated in memory
    expect(await getLastProjectId()).toBe(old.id);
    await putMedia("m1", blob("x")); // the new store exists
    expect(await listMediaIds()).toEqual(["m1"]);
  });
});

describe("records with metadata (filmstrip layout)", () => {
  it("round-trips structured meta beside the blob; plain records have none", async () => {
    const meta = { count: 20, cols: 11, rows: 2, cellW: 171, cellH: 96, durationSec: 19.85 };
    await putMedia("m1:strip", blob("sprite", "image/jpeg"), Date.now(), meta);
    await putMedia("m1:poster", blob("poster", "image/jpeg"));
    const strip = await getMediaRecord("m1:strip");
    expect(strip!.meta).toEqual(meta);
    expect(await strip!.blob!.text()).toBe("sprite");
    expect((await getMediaRecord("m1:poster"))!.meta).toBeUndefined();
    expect(await getMediaRecord("nope")).toBeUndefined();
  });
});

describe("keys", () => {
  it("an imported asset needs its file, its poster and its filmstrip; demo assets need nothing", () => {
    expect(mediaKeysOfAsset(stored("a", "m1"))).toEqual(["m1", "m1:poster", "m1:strip"]);
    expect(mediaKeysOfAsset(createSampleProject(1).assets[0])).toEqual([]);
    expect(posterIdOf("m9")).toBe("m9:poster");
    expect([...referencedMediaKeys(withAssets([stored("a", "m1")]))].sort()).toEqual([
      "m1",
      "m1:poster",
      "m1:strip",
    ]);
  });
  it("rawMediaKeys is tolerant of junk", () => {
    expect(rawMediaKeys(null)).toEqual([]);
    expect(rawMediaKeys("x")).toEqual([]);
    expect(rawMediaKeys({ assets: "no" })).toEqual([]);
    expect(
      rawMediaKeys({ assets: [null, 1, {}, { source: null }, { source: { type: "stored" } }] }),
    ).toEqual([]);
    expect(
      rawMediaKeys({
        schemaVersion: 99,
        clips: "garbage",
        assets: [{ source: { type: "stored", mediaId: "z" } }],
      }),
    ).toEqual(["z", "z:poster", "z:strip"]);
  });
  it("recognises storage-full errors", () => {
    expect(isQuotaError(new DOMException("full", "QuotaExceededError"))).toBe(true);
    expect(isQuotaError({ code: 22 })).toBe(true);
    expect(isQuotaError(new Error("other"))).toBe(false);
    expect(isQuotaError(null)).toBe(false);
  });
});

describe("sweepOrphanMedia — must never delete anything still needed", () => {
  it("deletes old unreferenced media, keeps referenced media and its poster", async () => {
    await saveProject(withAssets([stored("a", "keep")]));
    await putMedia("keep", blob("1"), OLD);
    await putMedia("keep:poster", blob("2"), OLD);
    await putMedia("orphan", blob("3"), OLD);
    await putMedia("orphan:poster", blob("4"), OLD);
    await putMedia("keep:strip", blob("5"), OLD); // the filmstrip sprite is protected too
    await putMedia("orphan:strip", blob("6"), OLD);
    expect(await sweepOrphanMedia()).toBe(3);
    expect((await listMediaIds()).sort()).toEqual(["keep", "keep:poster", "keep:strip"]);
  });
  it("never deletes a fresh record (an import stores the blob before the project references it)", async () => {
    await putMedia("importing-now", blob("1"));
    expect(await sweepOrphanMedia()).toBe(0);
    expect(await listMediaIds()).toEqual(["importing-now"]);
  });
  it("keeps media referenced by a CORRUPT / unknown-schema project we can't open", async () => {
    await idbPut("projects", {
      id: "weird",
      schemaVersion: 99,
      clips: "garbage",
      assets: [{ source: { type: "stored", mediaId: "theirs" } }],
    });
    await putMedia("theirs", blob("1"), OLD);
    await putMedia("unrelated", blob("2"), OLD);
    await sweepOrphanMedia();
    expect(await listMediaIds()).toEqual(["theirs"]);
  });
  it("keeps media referenced by a QUARANTINED project (it must stay recoverable)", async () => {
    await quarantineRaw(
      "p",
      { assets: [{ source: { type: "stored", mediaId: "recover-me" } }] },
      "invalid",
    );
    await putMedia("recover-me", blob("1"), OLD);
    await sweepOrphanMedia();
    expect(await listMediaIds()).toEqual(["recover-me"]);
  });
  it("considers every project, not just the current one", async () => {
    await saveProject(withAssets([stored("a", "m-a")], "p1"));
    await saveProject(withAssets([stored("b", "m-b")], "p2"));
    await putMedia("m-a", blob("1"), OLD);
    await putMedia("m-b", blob("2"), OLD);
    expect(await sweepOrphanMedia()).toBe(0);
  });
  it("is a no-op on an empty store", async () => {
    expect(await sweepOrphanMedia()).toBe(0);
  });
});

describe("putMedia on a file the browser will not store as given (L-063, L-066)", () => {
  const unknown = () =>
    Object.assign(new Error("Error preparing Blob/File data"), { name: "UnknownError" });

  it("retries once from a memory copy and stores the same bytes", async () => {
    const seen: Blob[] = [];
    let calls = 0;
    const write = async (_s: "media", v: unknown) => {
      calls += 1;
      seen.push((v as { blob: Blob }).blob);
      if (calls === 1) throw unknown();
    };
    const original = blob("video-bytes");
    await putMedia("m1", original, 1, undefined, write);
    expect(calls).toBe(2);
    expect(seen[1]).not.toBe(original); // a fresh, memory-backed blob
    expect(seen[1].size).toBe(original.size);
    expect(seen[1].type).toBe("video/mp4");
  });

  it("does not retry when the disk is full — that is reported as it is", async () => {
    let calls = 0;
    const quota = Object.assign(new Error("full"), { name: "QuotaExceededError" });
    const write = async () => {
      calls += 1;
      throw quota;
    };
    await expect(putMedia("m2", blob("x"), 1, undefined, write)).rejects.toBe(quota);
    expect(calls).toBe(1);
  });

  it("when an engine refuses Blobs of any kind, stores the raw bytes instead (private / ephemeral sessions)", async () => {
    const records: Array<Record<string, unknown>> = [];
    const write = async (_s: "media", v: unknown) => {
      const rec = v as Record<string, unknown>;
      records.push(rec);
      if (rec.blob) throw unknown(); // refuses every Blob, however it was made
    };
    const original = blob("video-bytes");
    await putMedia("m5", original, 7, { cols: 3 }, write);
    expect(records).toHaveLength(3); // as given, memory copy, raw bytes
    const raw = records[2] as {
      buffer: ArrayBuffer;
      mime: string;
      bytes: number;
      at: number;
      meta: unknown;
    };
    expect(new TextDecoder().decode(raw.buffer)).toBe("video-bytes");
    expect(raw.mime).toBe("video/mp4");
    expect(raw.bytes).toBe(original.size);
    expect(raw.at).toBe(7);
    expect(raw.meta).toEqual({ cols: 3 });
    expect(records[2].blob).toBeUndefined();
  });

  it("hands back a Blob for a raw-bytes record, with the same bytes and type", async () => {
    await idbPut("media", {
      id: "m6",
      buffer: new TextEncoder().encode("hello raw").buffer,
      mime: "image/png",
      bytes: 9,
      at: 1,
    });
    const b = await getMedia("m6");
    expect(b).toBeInstanceOf(Blob);
    expect(b!.type).toBe("image/png");
    expect(await b!.text()).toBe("hello raw");
    expect(await getMediaRecord("m6")).toBeDefined(); // still counts as stored (poster / filmstrip checks)
  });

  it("does not store raw bytes when the disk is full at that last step either", async () => {
    const quota = Object.assign(new Error("full"), { name: "QuotaExceededError" });
    const write = async (_s: "media", v: unknown) => {
      if ((v as { blob?: Blob }).blob) throw unknown();
      throw quota;
    };
    await expect(putMedia("m7", blob("x"), 1, undefined, write)).rejects.toBe(quota);
  });

  it("when all three ways fail, the error carries every cause", async () => {
    const write = async () => {
      throw unknown();
    };
    const e = await putMedia("m3", blob("x"), 1, undefined, write).catch((x) => x);
    expect(e).toBeInstanceOf(MediaWriteError);
    expect(e.message).toContain("UnknownError: Error preparing Blob/File data");
    expect(e.message).toContain("retry from memory");
    expect(e.message).toContain("retry as raw bytes");
  });

  it("still stores normally in IndexedDB (no retry needed)", async () => {
    await putMedia("m4", blob("hello"));
    expect((await getMedia("m4"))?.size).toBe(5);
  });
});
