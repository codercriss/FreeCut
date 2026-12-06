/**
 * Pull the AAC sound out of an MP4 / MOV file by hand, and re-wrap it as something a browser's `decodeAudioData`
 * accepts (L-064).
 *
 * Why: on the owner's iPhone, `decodeAudioData` rejects the whole file for iPhone-recorded `.mov` videos
 * ("EncodingError: Decoding failed") although the audio inside is ordinary AAC. The same AAC re-wrapped as a bare
 * ADTS stream, or as a small audio-only M4A, is what Safari's decoder is built for. It also means a big video no
 * longer has to be read whole into memory just to hear it: only the audio bytes are read (a few hundred KB per
 * minute), so the old "over 60 MB = no sound" limit does not apply to MP4 / MOV.
 *
 * Deliberately small: AAC (MPEG-4 / MPEG-2 object types 1–4, i.e. what phones record), non-fragmented files, the
 * first audio track. Anything else returns null and the caller falls back to "no sound, and say why".
 * Pure functions over a `Blob`, unit-tested against real ffmpeg-made files.
 */

const MAX_MOOV_BYTES = 64 * 1024 * 1024;
const SAMPLE_RATES = [
  96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350,
];

export interface AacAudio {
  sampleRate: number;
  channels: number;
  /** MPEG-4 audio object type: 2 = AAC-LC (what an iPhone records). */
  objectType: number;
  /** The 2-byte-or-longer AudioSpecificConfig, needed to rebuild an M4A. */
  config: Uint8Array;
  /** Every AAC frame, back to back. */
  data: Uint8Array;
  /** Size in bytes of each frame in `data`. */
  sizes: Uint32Array;
  /** Seconds of decoder delay the container says to skip at the start (from the edit list). 0 if none. */
  leadSec: number;
}

/** One way to hand the extracted sound to `decodeAudioData`. */
export interface Rescue {
  data: ArrayBuffer;
  leadSec: number;
  how: "adts" | "m4a";
  /** Rough size of the decoded sound in memory (32-bit float samples), to refuse what could never be kept. */
  decodedBytes: number;
}

// ───────────── reading boxes ─────────────

const u32 = (v: DataView, o: number) => v.getUint32(o);
const u64 = (v: DataView, o: number) => v.getUint32(o) * 2 ** 32 + v.getUint32(o + 4);
const fourcc = (v: DataView, o: number) =>
  String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));

interface Box {
  type: string;
  /** Where the payload starts. */
  body: number;
  /** One past the box's last byte. */
  end: number;
}

function* boxes(v: DataView, start: number, end: number): Generator<Box> {
  let p = start;
  while (p + 8 <= end) {
    let size = u32(v, p);
    const type = fourcc(v, p + 4);
    let header = 8;
    if (size === 1) {
      if (p + 16 > end) return;
      size = u64(v, p + 8);
      header = 16;
    } else if (size === 0) {
      size = end - p;
    }
    if (size < header || p + size > end) return; // damaged: stop rather than guess
    yield { type, body: p + header, end: p + size };
    p += size;
  }
}

const child = (v: DataView, parent: Pick<Box, "body" | "end">, type: string): Box | null => {
  for (const b of boxes(v, parent.body, parent.end)) if (b.type === type) return b;
  return null;
};

/** Read just the `moov` box out of the file, walking top-level boxes with small reads (the video is never loaded). */
async function readMoov(blob: Blob): Promise<ArrayBuffer | null> {
  let pos = 0;
  for (let guard = 0; guard < 1000 && pos + 8 <= blob.size; guard += 1) {
    const head = new DataView(await blob.slice(pos, pos + 16).arrayBuffer());
    let size = u32(head, 0);
    const type = fourcc(head, 4);
    let header = 8;
    if (size === 1) {
      if (head.byteLength < 16) return null;
      size = u64(head, 8);
      header = 16;
    } else if (size === 0) {
      size = blob.size - pos;
    }
    if (size < header || pos + size > blob.size) return null; // not an MP4, or cut short
    if (type === "moov") {
      if (size - header > MAX_MOOV_BYTES) return null;
      return blob.slice(pos + header, pos + size).arrayBuffer();
    }
    pos += size;
  }
  return null;
}

// ───────────── reading the AAC description ─────────────

/** Length of an MPEG-4 descriptor: 1–4 bytes, 7 bits each, high bit = "more follows". */
function descriptorLength(v: DataView, o: number): { len: number; next: number } {
  let len = 0;
  let p = o;
  for (let i = 0; i < 4 && p < v.byteLength; i += 1) {
    const b = v.getUint8(p);
    p += 1;
    len = (len << 7) | (b & 0x7f);
    if (!(b & 0x80)) break;
  }
  return { len, next: p };
}

interface Asc {
  objectType: number;
  sampleRate: number;
  channels: number;
  config: Uint8Array;
}

/** Decode an AudioSpecificConfig (the AAC stream's own description). */
function parseAsc(bytes: Uint8Array): Asc | null {
  if (bytes.length < 2) return null;
  let bit = 0;
  const read = (n: number) => {
    let out = 0;
    for (let i = 0; i < n; i += 1) {
      const byte = bytes[bit >> 3] ?? 0;
      out = (out << 1) | ((byte >> (7 - (bit & 7))) & 1);
      bit += 1;
    }
    return out;
  };
  let objectType = read(5);
  if (objectType === 31) objectType = 32 + read(6);
  const index = read(4);
  const sampleRate = index === 15 ? read(24) : SAMPLE_RATES[index];
  const channels = read(4);
  if (!sampleRate || !channels) return null;
  return { objectType, sampleRate, channels, config: bytes.slice() };
}

/** Find the `esds` box anywhere inside an audio sample entry (QuickTime nests it inside a `wave` box). */
function findEsds(v: DataView, start: number, end: number): Box | null {
  for (const b of boxes(v, start, end)) {
    if (b.type === "esds") return b;
    if (b.type === "wave") {
      const inner = findEsds(v, b.body, b.end);
      if (inner) return inner;
    }
  }
  return null;
}

function parseEsds(v: DataView, esds: Box): Asc | null {
  let p = esds.body + 4; // version + flags
  while (p < esds.end) {
    const tag = v.getUint8(p);
    const { len, next } = descriptorLength(v, p + 1);
    if (tag === 0x03) {
      // ES_Descriptor: ES_ID(2) + flags(1) [+ optional fields], then nested descriptors
      const flags = v.getUint8(next + 2);
      let q = next + 3;
      if (flags & 0x80) q += 2;
      if (flags & 0x40) q += 1 + v.getUint8(q);
      if (flags & 0x20) q += 2;
      p = q;
    } else if (tag === 0x04) {
      // DecoderConfigDescriptor: objectType(1) streamType(1) buffer(3) max(4) avg(4), then DecoderSpecificInfo
      const objectTypeIndication = v.getUint8(next);
      if (![0x40, 0x66, 0x67, 0x68].includes(objectTypeIndication)) return null; // not AAC (e.g. MP3 in MP4)
      p = next + 13;
    } else if (tag === 0x05) {
      return parseAsc(
        new Uint8Array(v.buffer, v.byteOffset + next, Math.min(len, esds.end - next)),
      );
    } else {
      p = next + len;
    }
  }
  return null;
}

// ───────────── sample tables ─────────────

interface Track {
  asc: Asc;
  timescale: number;
  leadTicks: number;
  offsets: number[];
  sizes: number[];
}

function parseAudioTrack(v: DataView, moov: Box): Track | null {
  for (const trak of boxes(v, moov.body, moov.end)) {
    if (trak.type !== "trak") continue;
    const mdia = child(v, trak, "mdia");
    if (!mdia) continue;
    const hdlr = child(v, mdia, "hdlr");
    if (!hdlr || fourcc(v, hdlr.body + 8) !== "soun") continue;

    const mdhd = child(v, mdia, "mdhd");
    if (!mdhd) return null;
    const timescale = v.getUint8(mdhd.body) === 1 ? u32(v, mdhd.body + 20) : u32(v, mdhd.body + 12);

    const minf = child(v, mdia, "minf");
    const stbl = minf && child(v, minf, "stbl");
    if (!stbl) return null;
    const stsd = child(v, stbl, "stsd");
    if (!stsd) return null;
    const entry = child(v, { body: stsd.body + 8, end: stsd.end }, "mp4a");
    if (!entry) return null; // some other audio format (ALAC, AC-3, raw PCM …)

    // AudioSampleEntry: 6 reserved + 2 data-ref + version(2) revision(2) vendor(4) channels(2) size(2) compression(2)
    // packet(2) rate(4) = 28 bytes; QuickTime sound version 1 adds 16 bytes, version 2 adds 36.
    const soundVersion = v.getUint16(entry.body + 8);
    const childStart = entry.body + 28 + (soundVersion === 1 ? 16 : soundVersion === 2 ? 36 : 0);
    const esds = findEsds(v, childStart, entry.end);
    const asc = esds && parseEsds(v, esds);
    if (!asc || asc.objectType < 1 || asc.objectType > 4) return null; // HE-AAC etc. are not handled

    // sizes
    const stsz = child(v, stbl, "stsz");
    const stsc = child(v, stbl, "stsc");
    const stco = child(v, stbl, "stco");
    const co64 = child(v, stbl, "co64");
    if (!stsz || !stsc || !(stco || co64)) return null;
    const fixed = u32(v, stsz.body + 4);
    const count = u32(v, stsz.body + 8);
    if (count === 0) return null; // fragmented file: samples live in later `moof` boxes
    const sizes: number[] = new Array(count);
    for (let i = 0; i < count; i += 1) sizes[i] = fixed || u32(v, stsz.body + 12 + i * 4);

    // chunks
    const chunkBox = (stco ?? co64) as Box;
    const wide = !stco;
    const chunkCount = u32(v, chunkBox.body + 4);
    const chunkOffset = (i: number) =>
      wide ? u64(v, chunkBox.body + 8 + i * 8) : u32(v, chunkBox.body + 8 + i * 4);

    const runCount = u32(v, stsc.body + 4);
    const runs: Array<{ first: number; per: number }> = [];
    for (let i = 0; i < runCount; i += 1) {
      const o = stsc.body + 8 + i * 12;
      runs.push({ first: u32(v, o), per: u32(v, o + 4) });
    }
    if (!runs.length) return null;

    const offsets: number[] = [];
    let sample = 0;
    let run = 0;
    for (let chunk = 1; chunk <= chunkCount && sample < count; chunk += 1) {
      while (run + 1 < runs.length && runs[run + 1].first <= chunk) run += 1;
      let at = chunkOffset(chunk - 1);
      for (let k = 0; k < runs[run].per && sample < count; k += 1) {
        offsets.push(at);
        at += sizes[sample];
        sample += 1;
      }
    }
    if (offsets.length !== count) return null; // tables disagree: damaged

    // edit list: media_time of the first real edit = decoder delay to skip
    let leadTicks = 0;
    const edts = child(v, trak, "edts");
    const elst = edts && child(v, edts, "elst");
    if (elst) {
      const version = v.getUint8(elst.body);
      const entries = u32(v, elst.body + 4);
      for (let i = 0; i < entries; i += 1) {
        const o = elst.body + 8 + i * (version === 1 ? 20 : 12);
        const mediaTime = version === 1 ? Number(v.getBigInt64(o + 8)) : v.getInt32(o + 4);
        if (mediaTime >= 0) {
          leadTicks = mediaTime;
          break;
        }
      }
    }
    return { asc, timescale, leadTicks, offsets, sizes };
  }
  return null;
}

/** Read the AAC frames of the first audio track. Returns null for anything this does not handle. */
export async function extractAac(blob: Blob): Promise<AacAudio | null> {
  try {
    const raw = await readMoov(blob);
    if (!raw) return null;
    const v = new DataView(raw);
    const track = parseAudioTrack(v, { type: "moov", body: 0, end: raw.byteLength });
    if (!track) return null;

    const total = track.sizes.reduce((a, b) => a + b, 0);
    const data = new Uint8Array(total);
    // Read chunk by chunk: samples inside a chunk are contiguous in the file.
    let written = 0;
    let i = 0;
    while (i < track.offsets.length) {
      let j = i;
      let bytes = track.sizes[i];
      while (
        j + 1 < track.offsets.length &&
        track.offsets[j + 1] === track.offsets[j] + track.sizes[j]
      ) {
        j += 1;
        bytes += track.sizes[j];
      }
      const part = new Uint8Array(
        await blob.slice(track.offsets[i], track.offsets[i] + bytes).arrayBuffer(),
      );
      if (part.length !== bytes) return null; // file shorter than its own tables say
      data.set(part, written);
      written += bytes;
      i = j + 1;
    }
    return {
      sampleRate: track.asc.sampleRate,
      channels: track.asc.channels,
      objectType: track.asc.objectType,
      config: track.asc.config,
      data,
      sizes: Uint32Array.from(track.sizes),
      leadSec: track.timescale > 0 ? track.leadTicks / track.timescale : 0,
    };
  } catch {
    return null;
  }
}

// ───────────── re-wrapping ─────────────

/** A bare ADTS stream: each AAC frame behind a 7-byte header. Safari decodes this natively. */
export function toAdts(a: AacAudio): ArrayBuffer | null {
  const index = SAMPLE_RATES.indexOf(a.sampleRate);
  if (index < 0 || a.channels < 1 || a.channels > 7) return null;
  const out = new Uint8Array(a.data.length + a.sizes.length * 7);
  let src = 0;
  let dst = 0;
  for (const size of a.sizes) {
    const len = size + 7;
    out[dst] = 0xff;
    out[dst + 1] = 0xf1; // MPEG-4, layer 0, no CRC
    out[dst + 2] = ((a.objectType - 1) << 6) | (index << 2) | ((a.channels >> 2) & 1);
    out[dst + 3] = ((a.channels & 3) << 6) | ((len >> 11) & 3);
    out[dst + 4] = (len >> 3) & 0xff;
    out[dst + 5] = ((len & 7) << 5) | 0x1f;
    out[dst + 6] = 0xfc;
    out.set(a.data.subarray(src, src + size), dst + 7);
    src += size;
    dst += len;
  }
  return out.buffer;
}

const be32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const be16 = (n: number) => [(n >> 8) & 255, n & 255];
const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));
const box = (type: string, ...parts: Array<ArrayLike<number>>): Uint8Array => {
  const size = 8 + parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(size);
  out.set([...be32(size), ...ascii(type)], 0);
  let at = 8;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};
const fullBox = (type: string, flags: number, ...parts: Array<ArrayLike<number>>) =>
  box(type, be32(flags), ...parts);
const zeros = (n: number) => new Uint8Array(n);
const MATRIX = [
  ...be32(0x10000),
  ...zeros(12),
  ...be32(0x10000),
  ...zeros(12),
  ...be32(0x40000000),
];

/** A minimal audio-only M4A (one chunk, one track). A second thing to offer Safari if ADTS is refused. */
export function toM4a(a: AacAudio): ArrayBuffer {
  const frames = a.sizes.length;
  const duration = frames * 1024;
  const timescale = a.sampleRate;

  const esds = fullBox(
    "esds",
    0,
    [0x03, 23 + a.config.length, 0, 0, 0],
    [0x04, 15 + a.config.length, 0x40, 0x15, 0, 0, 0, ...be32(0), ...be32(0)],
    [0x05, a.config.length],
    a.config,
    [0x06, 1, 0x02],
  );
  const mp4a = box(
    "mp4a",
    zeros(6),
    be16(1),
    zeros(8),
    be16(a.channels),
    be16(16),
    zeros(4),
    be32(a.sampleRate < 65536 ? a.sampleRate * 65536 : 0),
    esds,
  );
  const sizesTable = new Uint8Array(frames * 4);
  const dv = new DataView(sizesTable.buffer);
  a.sizes.forEach((s, i) => dv.setUint32(i * 4, s));

  const moovWith = (chunkOffset: number) =>
    box(
      "moov",
      fullBox(
        "mvhd",
        0,
        be32(0),
        be32(0),
        be32(timescale),
        be32(duration),
        be32(0x10000),
        be16(0x100),
        zeros(10),
        MATRIX,
        zeros(24),
        be32(2),
      ),
      box(
        "trak",
        fullBox(
          "tkhd",
          7,
          be32(0),
          be32(0),
          be32(1),
          zeros(4),
          be32(duration),
          zeros(8),
          be16(0),
          be16(0),
          be16(0x100),
          zeros(2),
          MATRIX,
          be32(0),
          be32(0),
        ),
        box(
          "mdia",
          fullBox(
            "mdhd",
            0,
            be32(0),
            be32(0),
            be32(timescale),
            be32(duration),
            be16(0x55c4),
            be16(0),
          ),
          fullBox("hdlr", 0, be32(0), ascii("soun"), zeros(12), [0]),
          box(
            "minf",
            fullBox("smhd", 0, be16(0), be16(0)),
            box("dinf", fullBox("dref", 0, be32(1), fullBox("url ", 1))),
            box(
              "stbl",
              fullBox("stsd", 0, be32(1), mp4a),
              fullBox("stts", 0, be32(1), be32(frames), be32(1024)),
              fullBox("stsc", 0, be32(1), be32(1), be32(frames), be32(1)),
              fullBox("stsz", 0, be32(0), be32(frames), sizesTable),
              fullBox("stco", 0, be32(1), be32(chunkOffset)),
            ),
          ),
        ),
      ),
    );

  const ftyp = box("ftyp", ascii("M4A "), be32(0), ascii("M4A "), ascii("mp42"), ascii("isom"));
  const moovSize = moovWith(0).length; // the size does not depend on the offset
  const offset = ftyp.length + moovSize + 8;
  const moov = moovWith(offset);
  const mdat = box("mdat", a.data);
  const out = new Uint8Array(ftyp.length + moov.length + mdat.length);
  out.set(ftyp, 0);
  out.set(moov, ftyp.length);
  out.set(mdat, ftyp.length + moov.length);
  return out.buffer;
}

/**
 * Everything worth trying, best first, to get decodable sound out of an MP4 / MOV the browser's own decoder refused
 * (or that is too big to read whole). Empty when the file is not an MP4/MOV with plain AAC sound.
 */
export async function rescueAudio(blob: Blob): Promise<Rescue[]> {
  const aac = await extractAac(blob);
  if (!aac) return [];
  const decodedBytes = aac.sizes.length * 1024 * aac.channels * 4;
  const out: Rescue[] = [];
  const adts = toAdts(aac);
  if (adts) out.push({ data: adts, leadSec: aac.leadSec, how: "adts", decodedBytes });
  out.push({ data: toM4a(aac), leadSec: aac.leadSec, how: "m4a", decodedBytes });
  return out;
}
