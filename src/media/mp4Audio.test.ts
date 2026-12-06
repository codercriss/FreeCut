import { describe, expect, it } from "vitest";
import { extractAac, rescueAudio, toAdts, toM4a } from "./mp4Audio";
import { MONO_FASTSTART_MP4, SILENT_MOV, STEREO_MOV } from "./mp4Fixtures";

const blobOf = (bytes: Uint8Array) => new Blob([bytes as BlobPart]);

describe("extractAac", () => {
  it("reads a phone-style .mov (moov at the end): format, frames and decoder delay", async () => {
    const a = await extractAac(blobOf(STEREO_MOV));
    expect(a).not.toBeNull();
    expect(a!.sampleRate).toBe(44100);
    expect(a!.channels).toBe(2);
    expect(a!.objectType).toBe(2); // AAC-LC
    expect(a!.sizes.length).toBe(23); // what ffprobe reports for this file
    expect(a!.data.length).toBe(a!.sizes.reduce((x, y) => x + y, 0));
    expect(a!.leadSec).toBeCloseTo(1024 / 44100, 6); // from the edit list
  });

  it("reads a mono 48 kHz .mp4 with moov at the start", async () => {
    const a = await extractAac(blobOf(MONO_FASTSTART_MP4));
    expect(a!.sampleRate).toBe(48000);
    expect(a!.channels).toBe(1);
    expect(a!.sizes.length).toBe(25);
    expect(a!.leadSec).toBeCloseTo(1024 / 48000, 6);
  });

  it("returns null when there is no sound, or it is not an MP4 at all, or it is cut short", async () => {
    expect(await extractAac(blobOf(SILENT_MOV))).toBeNull();
    expect(await extractAac(new Blob([]))).toBeNull();
    expect(await extractAac(blobOf(new Uint8Array(500).fill(7)))).toBeNull();
    expect(
      await extractAac(blobOf(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81]))),
    ).toBeNull(); // WebM
    expect(await extractAac(blobOf(STEREO_MOV.slice(0, 1200)))).toBeNull(); // moov missing
    // moov first, but the file ends in the middle of the sound it describes
    expect(
      await extractAac(blobOf(MONO_FASTSTART_MP4.slice(0, MONO_FASTSTART_MP4.length - 600))),
    ).toBeNull();
  });
});

describe("toAdts", () => {
  it("puts a valid 7-byte header in front of every frame and keeps the frame bytes", async () => {
    const a = (await extractAac(blobOf(STEREO_MOV)))!;
    const out = new Uint8Array(toAdts(a)!);
    expect(out.length).toBe(a.data.length + a.sizes.length * 7);
    let at = 0;
    let src = 0;
    for (const size of a.sizes) {
      const len = ((out[at + 3] & 3) << 11) | (out[at + 4] << 3) | (out[at + 5] >> 5);
      expect(out[at]).toBe(0xff);
      expect(out[at + 1] & 0xf6).toBe(0xf0); // sync, layer 0
      expect(len).toBe(size + 7);
      expect(out[at + 2] >> 6).toBe(a.objectType - 1); // profile
      expect((out[at + 2] >> 2) & 15).toBe(4); // 44.1 kHz
      expect(((out[at + 2] & 1) << 2) | (out[at + 3] >> 6)).toBe(2); // stereo
      expect(Array.from(out.subarray(at + 7, at + len))).toEqual(
        Array.from(a.data.subarray(src, src + size)),
      );
      at += len;
      src += size;
    }
    expect(at).toBe(out.length);
  });

  it("gives up (null) on a sample rate ADTS cannot express", async () => {
    const a = (await extractAac(blobOf(STEREO_MOV)))!;
    expect(toAdts({ ...a, sampleRate: 12345 })).toBeNull();
  });
});

describe("toM4a", () => {
  it("is itself a file this reader understands, with identical frames (round trip)", async () => {
    for (const fixture of [STEREO_MOV, MONO_FASTSTART_MP4]) {
      const a = (await extractAac(blobOf(fixture)))!;
      const back = await extractAac(new Blob([toM4a(a)]));
      expect(back).not.toBeNull();
      expect(back!.sampleRate).toBe(a.sampleRate);
      expect(back!.channels).toBe(a.channels);
      expect(back!.objectType).toBe(a.objectType);
      expect(Array.from(back!.config)).toEqual(Array.from(a.config));
      expect(Array.from(back!.sizes)).toEqual(Array.from(a.sizes));
      expect(Array.from(back!.data)).toEqual(Array.from(a.data));
    }
  });
});

describe("rescueAudio", () => {
  it("offers ADTS first and M4A second, with the decoder delay and a memory estimate", async () => {
    const r = await rescueAudio(blobOf(STEREO_MOV));
    expect(r.map((x) => x.how)).toEqual(["adts", "m4a"]);
    expect(r[0].leadSec).toBeCloseTo(1024 / 44100, 6);
    expect(r[0].decodedBytes).toBe(23 * 1024 * 2 * 4);
  });

  it("offers nothing for a file with no AAC sound", async () => {
    expect(await rescueAudio(blobOf(SILENT_MOV))).toEqual([]);
    expect(await rescueAudio(new Blob(["not media"]))).toEqual([]);
  });
});
