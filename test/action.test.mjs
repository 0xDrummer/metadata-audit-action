import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { zlibSync } from "fflate";
import {
  crc32,
  escapeCommandData,
  escapeMarkdownCell,
  formatAnnotation,
  inspectImage,
  renderStepSummary,
} from "../dist/index.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const actionRoot = resolve(__dirname, "..");
const bundlePath = resolve(actionRoot, "dist", "index.js");
const actionYmlPath = resolve(actionRoot, "action.yml");

const enc = new TextEncoder();

// ---------------------------------------------------------------------------
// Synthetic binary fixture builders (zero external fixtures or network calls)
// ---------------------------------------------------------------------------

function concat(...parts) {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let cursor = 0;
  for (const part of parts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  return out;
}

function u16be(n) {
  const b = new Uint8Array(2);
  new DataView(b.buffer).setUint16(0, n);
  return b;
}

function u32be(n) {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, n);
  return b;
}

function u64be(n) {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setBigUint64(0, BigInt(n));
  return b;
}

function u32le(n) {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, n, true);
  return b;
}

function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function jpegSegment(marker, payload) {
  return concat(new Uint8Array([0xff, marker]), u16be(payload.length + 2), payload);
}

function buildJpeg(...segments) {
  return concat(
    new Uint8Array([0xff, 0xd8]),
    ...segments,
    new Uint8Array([0xff, 0xd9]),
  );
}

function buildExifSegment(tiffBytes) {
  return jpegSegment(0xe1, concat(enc.encode("Exif\0\0"), tiffBytes));
}

function buildXmpSegment(xmpXml) {
  return jpegSegment(
    0xe1,
    concat(enc.encode("http://ns.adobe.com/xap/1.0/\0"), enc.encode(xmpXml)),
  );
}

/**
 * Flexible little-endian TIFF/EXIF builder supporting:
 * - make / model (IFD0)
 * - gps: true (GPS sub-IFD with GPSLatitude/GPSLongitude)
 * - bodySerial / lensSerial (EXIF sub-IFD tags 42033 / 42037)
 * - utf16UserComment (EXIF sub-IFD tag 37510 UNICODE\0 + UTF-16BE)
 */
function buildTiff({
  make = "Leica Camera AG",
  model = "M11-P",
  gps = false,
  bodySerial = "",
  lensSerial = "",
  utf16UserComment = "",
} = {}) {
  const ifd0Entries = [];
  const exifEntries = [];
  const extraBlobs = [];

  const pushAscii = (list, tag, str) => {
    const bytes = enc.encode(`${str}\0`);
    list.push({ tag, type: 2, count: bytes.length, bytes });
  };

  if (make) pushAscii(ifd0Entries, 271, make);
  if (model) pushAscii(ifd0Entries, 272, model);
  if (bodySerial) pushAscii(exifEntries, 42033, bodySerial);
  if (lensSerial) pushAscii(exifEntries, 42037, lensSerial);

  if (utf16UserComment) {
    const utf16 = new Uint8Array(utf16UserComment.length * 2);
    for (let i = 0; i < utf16UserComment.length; i++) {
      const code = utf16UserComment.charCodeAt(i);
      utf16[i * 2] = (code >>> 8) & 0xff;
      utf16[i * 2 + 1] = code & 0xff;
    }
    const payload = concat(enc.encode("UNICODE\0"), utf16);
    exifEntries.push({ tag: 37510, type: 7, count: payload.length, bytes: payload });
  }

  const hasExifSub = exifEntries.length > 0;
  const ifd0Count = ifd0Entries.length + (hasExifSub ? 1 : 0) + (gps ? 1 : 0);
  const ifd0Size = 2 + ifd0Count * 12 + 4;
  const exifIfdOffset = 8 + ifd0Size;
  const exifIfdSize = hasExifSub ? 2 + exifEntries.length * 12 + 4 : 0;
  const gpsIfdOffset = exifIfdOffset + exifIfdSize;
  const gpsIfdSize = gps ? 2 + 2 * 12 + 4 : 0;
  let dataCursor = gpsIfdOffset + gpsIfdSize;

  const alloc = (bytes) => {
    const offset = dataCursor;
    extraBlobs.push(bytes);
    dataCursor += bytes.length;
    return offset;
  };

  const out = new Uint8Array(4096);
  const view = new DataView(out.buffer);
  out.set(enc.encode("II"), 0);
  view.setUint16(2, 42, true);
  view.setUint32(4, 8, true);

  const writeEntries = (ifdStart, entries) => {
    view.setUint16(ifdStart, entries.length, true);
    let pos = ifdStart + 2;
    for (const e of entries) {
      view.setUint16(pos, e.tag, true);
      view.setUint16(pos + 2, e.type, true);
      view.setUint32(pos + 4, e.count, true);
      if (e.inlineValue !== undefined) {
        view.setUint32(pos + 8, e.inlineValue, true);
      } else if (e.bytes.length <= 4) {
        out.set(e.bytes, pos + 8);
      } else {
        const ptr = alloc(e.bytes);
        view.setUint32(pos + 8, ptr, true);
      }
      pos += 12;
    }
    view.setUint32(pos, 0, true);
  };

  const fullIfd0 = [...ifd0Entries];
  if (hasExifSub) {
    fullIfd0.push({ tag: 34665, type: 4, count: 1, inlineValue: exifIfdOffset });
  }
  if (gps) {
    fullIfd0.push({ tag: 34853, type: 4, count: 1, inlineValue: gpsIfdOffset });
  }
  writeEntries(8, fullIfd0);

  if (hasExifSub) {
    writeEntries(exifIfdOffset, exifEntries);
  }

  if (gps) {
    const latBytes = new Uint8Array(24);
    const latView = new DataView(latBytes.buffer);
    latView.setUint32(0, 37, true);
    latView.setUint32(4, 1, true);
    latView.setUint32(8, 46, true);
    latView.setUint32(12, 1, true);
    latView.setUint32(16, 29, true);
    latView.setUint32(20, 1, true);

    const lonBytes = new Uint8Array(24);
    const lonView = new DataView(lonBytes.buffer);
    lonView.setUint32(0, 122, true);
    lonView.setUint32(4, 1, true);
    lonView.setUint32(8, 25, true);
    lonView.setUint32(12, 1, true);
    lonView.setUint32(16, 9, true);
    lonView.setUint32(20, 1, true);

    writeEntries(gpsIfdOffset, [
      { tag: 2, type: 5, count: 3, bytes: latBytes },
      { tag: 4, type: 5, count: 3, bytes: lonBytes },
    ]);
  }

  let writeAt = gpsIfdOffset + gpsIfdSize;
  for (const blob of extraBlobs) {
    out.set(blob, writeAt);
    writeAt += blob.length;
  }
  return out.subarray(0, writeAt);
}

const C2PA_MANIFEST_STORE_UUID = "6332706100110010800000aa00389b71";
const C2PA_STANDARD_MANIFEST_UUID = "63326d6100110010800000aa00389b71";
const C2PA_UPDATE_MANIFEST_UUID = "6332756d00110010800000aa00389b71";
const NON_C2PA_JUMBF_UUID = "6a736f6e00110010800000aa00389b71";
const ISOBMFF_C2PA_UUID = "d8fec3d61b0e483c92975828877ec481";

function bmffBox(type, payload) {
  return concat(u32be(payload.length + 8), enc.encode(type), payload);
}

function bmffFullBox(type, version, flags, payload) {
  return bmffBox(
    type,
    concat(
      new Uint8Array([
        version,
        (flags >>> 16) & 0xff,
        (flags >>> 8) & 0xff,
        flags & 0xff,
      ]),
      payload,
    ),
  );
}

function buildJumdBox(typeUuidHex, label = "") {
  const hasLabel = label.length > 0;
  const toggles = hasLabel ? 0x03 : 0x01;
  const labelBytes = hasLabel ? enc.encode(`${label}\0`) : new Uint8Array();
  return bmffBox(
    "jumd",
    concat(hexToBytes(typeUuidHex), new Uint8Array([toggles]), labelBytes),
  );
}

function buildApp11JumbfSegment({
  boxInstance = 1,
  packetSequence = 1,
  typeUuidHex = C2PA_MANIFEST_STORE_UUID,
  label = "c2pa",
  body = enc.encode("payload"),
} = {}) {
  const jumbPayload =
    packetSequence === 1 ? concat(buildJumdBox(typeUuidHex, label), body) : body;
  const lbox = 8 + jumbPayload.length;
  return jpegSegment(
    0xeb,
    concat(
      enc.encode("JP"),
      u16be(boxInstance),
      u32be(packetSequence),
      u32be(lbox),
      enc.encode("jumb"),
      jumbPayload,
    ),
  );
}

function buildApp13IptcSegment(headline = "Audit Press Photo") {
  const headlineBytes = enc.encode(headline);
  const iptcDataset = concat(
    new Uint8Array([0x1c, 0x02, 105]),
    u16be(headlineBytes.length),
    headlineBytes,
  );
  const paddedIptc =
    iptcDataset.length % 2 === 1
      ? concat(iptcDataset, new Uint8Array([0]))
      : iptcDataset;
  const resource = concat(
    enc.encode("8BIM"),
    u16be(0x0404),
    new Uint8Array([0, 0]), // empty Pascal string padded to even
    u32be(iptcDataset.length),
    paddedIptc,
  );
  return jpegSegment(0xed, concat(enc.encode("Photoshop 3.0\0"), resource));
}

function pngChunk(type, data) {
  const out = new Uint8Array(data.length + 12);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  out.set(enc.encode(type), 4);
  out.set(data, 8);
  view.setUint32(out.length - 4, crc32(out.subarray(4, out.length - 4)));
  return out;
}

function buildPng(...chunks) {
  return concat(
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    ...chunks,
    pngChunk("IEND", new Uint8Array()),
  );
}

function buildWebp(...chunks) {
  const body = concat(enc.encode("WEBP"), ...chunks);
  return concat(enc.encode("RIFF"), u32le(body.length), body);
}

function webpChunk(fourcc, data) {
  const pad = data.length % 2 === 1 ? new Uint8Array([0]) : new Uint8Array();
  return concat(enc.encode(fourcc), u32le(data.length), data, pad);
}

function buildIsoBmff({ brand = "avif", exifTiff = null, extraMetaBoxes = [], topLevelBoxes = [] } = {}) {
  const ftyp = bmffBox("ftyp", concat(enc.encode(brand), u32be(0), enc.encode("mif1")));
  const metaChildren = [...extraMetaBoxes];

  if (exifTiff) {
    const exifPayload = concat(u32be(0), exifTiff);
    // infe v2: item_ID=1, protection=0, type="Exif", name=""
    const infe = bmffFullBox(
      "infe",
      2,
      0,
      concat(u16be(1), u16be(0), enc.encode("Exif"), new Uint8Array([0])),
    );
    const iinf = bmffFullBox("iinf", 0, 0, concat(u16be(1), infe));
    // iloc v1 with construction_method=1 (idat-relative) so offsets never depend on file header length
    const ilocPayload = concat(
      new Uint8Array([0x44, 0x00]), // offsetSize=4, lengthSize=4, baseOffsetSize=0, indexSize=0
      u16be(1), // item_count
      u16be(1), // item_ID
      u16be(1), // construction_method = 1 (idat)
      u16be(0), // data_reference_index = 0
      u16be(1), // extent_count = 1
      u32be(0), // extent_offset = 0
      u32be(exifPayload.length), // extent_length
    );
    const iloc = bmffFullBox("iloc", 1, 0, ilocPayload);
    const idat = bmffBox("idat", exifPayload);
    metaChildren.push(iinf, iloc, idat);
  }

  const meta = bmffFullBox("meta", 0, 0, concat(...metaChildren));
  return concat(ftyp, meta, ...topLevelBoxes);
}

// ---------------------------------------------------------------------------
// Subprocess helper simulating exact GitHub Actions runner invocation
// ---------------------------------------------------------------------------

function parseGithubOutputFile(filePath) {
  const raw = readFileSync(filePath, "utf8");
  const lines = raw.split("\n");
  const outputs = {};
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line) {
      i++;
      continue;
    }
    const idx = line.indexOf("<<");
    assert.ok(idx > 0, `Malformed GITHUB_OUTPUT line: ${line}`);
    const key = line.slice(0, idx);
    const delim = line.slice(idx + 2);
    const valueLines = [];
    i++;
    while (i < lines.length && lines[i] !== delim) {
      valueLines.push(lines[i]);
      i++;
    }
    assert.equal(lines[i], delim, `Missing closing delimiter ${delim} for ${key}`);
    outputs[key] = valueLines.join("\n");
    i++;
  }
  return outputs;
}

function runActionSubprocess(workspaceDir, inputs = {}) {
  const runnerTemp = mkdtempSync(join(tmpdir(), "gha-runner-temp-"));
  const outputFile = join(runnerTemp, "github_output.txt");
  const summaryFile = join(runnerTemp, "github_step_summary.md");
  writeFileSync(outputFile, "", "utf8");
  writeFileSync(summaryFile, "", "utf8");

  const env = {
    PATH: process.env.PATH ?? "",
    GITHUB_WORKSPACE: workspaceDir,
    GITHUB_OUTPUT: outputFile,
    GITHUB_STEP_SUMMARY: summaryFile,
  };

  for (const [key, value] of Object.entries(inputs)) {
    env[`INPUT_${key.replace(/ /g, "_").toUpperCase()}`] = String(value);
  }

  let exitCode = 0;
  let stdout = "";
  let stderr = "";
  try {
    stdout = execFileSync(process.execPath, [bundlePath], {
      cwd: workspaceDir,
      env,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    exitCode = error.status ?? 1;
    stdout = error.stdout?.toString("utf8") ?? "";
    stderr = error.stderr?.toString("utf8") ?? "";
  }

  const outputs = parseGithubOutputFile(outputFile);
  const summary = readFileSync(summaryFile, "utf8");
  rmSync(runnerTemp, { recursive: true, force: true });

  return { exitCode, stdout, stderr, outputs, summary };
}

// ---------------------------------------------------------------------------
// 1. Five-format container parser parity & negative controls
// ---------------------------------------------------------------------------

describe("5-format container parser parity (JPEG, PNG, WebP, AVIF, HEIC)", () => {
  it("JPEG APP11 distinguishes c2pa store, unlabeled store, standalone c2ma/c2um, and empty-parent LBox=8 / XLBox=16 negative controls", () => {
    const labeledStore = buildJpeg(buildApp11JumbfSegment({ label: "c2pa" }));
    const rStore = inspectImage(labeledStore);
    assert.equal(rStore.format, "jpeg");
    assert.equal(rStore.status, "complete");
    assert.equal(rStore.summary.hasC2paCandidate, true);
    assert.equal(rStore.summary.hasAiGeneratorMetadata, false);

    const unlabeledStore = buildJpeg(buildApp11JumbfSegment({ label: "" }));
    const rUnlabeled = inspectImage(unlabeledStore);
    assert.equal(rUnlabeled.status, "partial");
    assert.equal(rUnlabeled.summary.hasC2paCandidate, true);
    assert.ok(
      rUnlabeled.summary.provenanceSignals.some((s) =>
        s.includes('without standard "c2pa" label'),
      ),
    );

    const standaloneC2ma = buildJpeg(
      buildApp11JumbfSegment({ typeUuidHex: C2PA_STANDARD_MANIFEST_UUID, label: "c2ma" }),
    );
    const rC2ma = inspectImage(standaloneC2ma);
    assert.equal(rC2ma.status, "partial");
    assert.equal(rC2ma.summary.hasC2paCandidate, true);
    assert.ok(
      rC2ma.summary.provenanceSignals.some((s) =>
        s.includes("Standalone C2PA JUMBF manifest marker"),
      ),
    );

    const standaloneC2um = buildJpeg(
      buildApp11JumbfSegment({ typeUuidHex: C2PA_UPDATE_MANIFEST_UUID, label: "c2um" }),
    );
    const rC2um = inspectImage(standaloneC2um);
    assert.equal(rC2um.status, "partial");
    assert.equal(rC2um.summary.hasC2paCandidate, true);
    assert.ok(
      rC2um.summary.provenanceSignals.some((s) =>
        s.includes("Standalone C2PA JUMBF update manifest marker"),
      ),
    );

    // Negative control: empty parent LBox=8 followed by a valid-looking jumd OUTSIDE declared box
    const trailingJumd = buildJumdBox(C2PA_MANIFEST_STORE_UUID, "c2pa");
    const lbox8Payload = concat(
      enc.encode("JP"),
      u16be(1),
      u32be(1),
      u32be(8), // header-only box (0-byte body)
      enc.encode("jumb"),
      trailingJumd,
    );
    const rLbox8 = inspectImage(buildJpeg(jpegSegment(0xeb, lbox8Payload)));
    assert.equal(rLbox8.status, "partial");
    assert.equal(rLbox8.summary.hasC2paCandidate, false);
    assert.equal(rLbox8.summary.provenanceSignals.length, 0);
    assert.equal(rLbox8.summary.hasAiGeneratorMetadata, false);

    // Negative control: empty parent XLBox=16 followed by a valid-looking jumd OUTSIDE declared box
    const xlbox16Payload = concat(
      enc.encode("JP"),
      u16be(1),
      u32be(1),
      u32be(1), // extended size indicator
      enc.encode("jumb"),
      u64be(16), // header-only extended box (0-byte body)
      trailingJumd,
    );
    const rXlbox16 = inspectImage(buildJpeg(jpegSegment(0xeb, xlbox16Payload)));
    assert.equal(rXlbox16.status, "partial");
    assert.equal(rXlbox16.summary.hasC2paCandidate, false);
    assert.equal(rXlbox16.summary.provenanceSignals.length, 0);
    assert.equal(rXlbox16.summary.hasAiGeneratorMetadata, false);

    // Non-C2PA JUMBF and generic APP11 stay partial + hasC2paCandidate=false
    const nonC2pa = inspectImage(
      buildJpeg(buildApp11JumbfSegment({ typeUuidHex: NON_C2PA_JUMBF_UUID, label: "meta" })),
    );
    assert.equal(nonC2pa.status, "partial");
    assert.equal(nonC2pa.summary.hasC2paCandidate, false);

    const genericApp11 = inspectImage(buildJpeg(jpegSegment(0xeb, enc.encode("RAW-VENDOR-DATA"))));
    assert.equal(genericApp11.status, "partial");
    assert.equal(genericApp11.summary.hasC2paCandidate, false);
  });

  it("JPEG APP13 parses structured 8BIM 0x0404 IPTC-IIM Record 2 and falls back on non-IPTC APP13", () => {
    const withIptc = inspectImage(buildJpeg(buildApp13IptcSegment("Editorial Headline")));
    assert.equal(withIptc.status, "complete");
    assert.equal(withIptc.summary.hasIptc, true);
    assert.ok(
      withIptc.fields.some(
        (f) => f.group === "IPTC" && f.tag === "Headline" && f.value === "Editorial Headline",
      ),
    );

    const fallbackApp13 = inspectImage(
      buildJpeg(jpegSegment(0xed, enc.encode("UnknownApp13Payload"))),
    );
    assert.equal(fallbackApp13.summary.hasIptc, true);
    assert.ok(
      fallbackApp13.fields.some(
        (f) => f.group === "IPTC/Photoshop" && f.tag === "APP13" && f.value.includes("19 bytes"),
      ),
    );
  });

  it("PNG inspects ComfyUI tEXt prompt/workflow, caBX C2PA chunk, and compressed zTXt/iTXt bounds", () => {
    const promptChunk = pngChunk("tEXt", enc.encode('prompt\0{"3":{"class_type":"KSampler"}}'));
    const workflowChunk = pngChunk("tEXt", enc.encode('workflow\0{"nodes":[{"id":1}]}'));
    const xmpXml = `<x:xmpmeta><rdf:RDF><rdf:Description iptcExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"/></rdf:RDF></x:xmpmeta>`;
    const compressedXmp = zlibSync(enc.encode(xmpXml));
    const itxtChunk = pngChunk(
      "iTXt",
      concat(
        enc.encode("XML:com.adobe.xmp\0"),
        new Uint8Array([1, 0, 0, 0]),
        compressedXmp,
      ),
    );
    const cabxChunk = pngChunk("caBX", enc.encode("c2pa-placeholder"));
    const png = buildPng(promptChunk, workflowChunk, itxtChunk, cabxChunk);

    const report = inspectImage(png);
    assert.equal(report.format, "png");
    assert.equal(report.status, "complete");
    assert.equal(report.summary.hasC2paCandidate, true);
    assert.equal(report.summary.hasAiGeneratorMetadata, true);
    assert.equal(
      report.summary.digitalSourceType,
      "http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia",
    );
    assert.ok(
      report.summary.aiGeneratorSignals.some((s) => s.includes("ComfyUI")),
    );

    // Bounded decompression bomb control (> 1 MiB expanded)
    const bigText = new Uint8Array(1_200_000).fill(0x41);
    const bombChunk = pngChunk(
      "zTXt",
      concat(enc.encode("Comment\0"), new Uint8Array([0]), zlibSync(bigText)),
    );
    const bombReport = inspectImage(buildPng(bombChunk));
    assert.equal(bombReport.status, "partial");
    assert.ok(
      bombReport.notes.some((n) => n.includes("Expanded text limit exceeded")),
    );
  });

  it("WebP detects native C2PA RIFF chunk alongside EXIF and XMP", () => {
    const webp = buildWebp(
      webpChunk("EXIF", buildTiff({ make: "Sony", model: "ILCE-1" })),
      webpChunk("XMP ", enc.encode('<rdf:Description xmp:CreatorTool="Lightroom"/>')),
      webpChunk("C2PA", enc.encode("c2pa-store")),
    );
    const report = inspectImage(webp);
    assert.equal(report.format, "webp");
    assert.equal(report.status, "complete");
    assert.equal(report.summary.hasExif, true);
    assert.equal(report.summary.hasXmp, true);
    assert.equal(report.summary.hasC2paCandidate, true);
    assert.equal(report.summary.hasAiGeneratorMetadata, false);
  });

  it("ISO-BMFF AVIF and HEIC parse EXIF items plus jumb/uuid/c2pa structural C2PA markers", () => {
    const jumbC2pa = bmffBox(
      "jumb",
      concat(buildJumdBox(C2PA_MANIFEST_STORE_UUID, "c2pa"), enc.encode("store")),
    );
    const avif = buildIsoBmff({
      brand: "avif",
      exifTiff: buildTiff({ gps: true, bodySerial: "SN-AVIF-9988" }),
      extraMetaBoxes: [jumbC2pa],
    });
    const rAvif = inspectImage(avif);
    assert.equal(rAvif.format, "avif");
    assert.equal(rAvif.status, "complete");
    assert.equal(rAvif.summary.hasGps, true);
    assert.equal(rAvif.summary.hasC2paCandidate, true);
    assert.ok(
      rAvif.fields.some(
        (f) => f.group === "EXIF" && f.tag === "BodySerialNumber" && f.value === "SN-AVIF-9988",
      ),
    );

    const uuidC2pa = bmffBox(
      "uuid",
      concat(hexToBytes(ISOBMFF_C2PA_UUID), enc.encode("jumbf")),
    );
    const heic = buildIsoBmff({
      brand: "heic",
      exifTiff: buildTiff({ make: "Apple", model: "iPhone 16 Pro" }),
      topLevelBoxes: [uuidC2pa],
    });
    const rHeic = inspectImage(heic);
    assert.equal(rHeic.format, "heic");
    assert.equal(rHeic.status, "complete");
    assert.equal(rHeic.summary.hasExif, true);
    assert.equal(rHeic.summary.hasC2paCandidate, true);
    assert.equal(rHeic.summary.hasAiGeneratorMetadata, false);
  });
});

// ---------------------------------------------------------------------------
// 2. End-to-end GitHub Action workflow gates & privacy controls (dist/index.js)
// ---------------------------------------------------------------------------

describe("GitHub Action end-to-end policy gates via built dist/index.js", () => {
  it("fails on GPS leak by default (fail-on-gps=true) without leaking raw GPS coordinates", () => {
    const ws = mkdtempSync(join(tmpdir(), "maa-gps-"));
    try {
      mkdirSync(join(ws, "assets"), { recursive: true });
      writeFileSync(
        join(ws, "assets", "vacation.jpg"),
        buildJpeg(buildExifSegment(buildTiff({ gps: true }))),
      );

      const res = runActionSubprocess(ws, {
        paths: "assets",
        "json-output": "reports/audit.json",
      });

      assert.equal(res.exitCode, 1);
      assert.equal(res.outputs["scanned-count"], "1");
      assert.equal(res.outputs["gps-count"], "1");
      assert.equal(res.outputs["failed"], "true");
      assert.equal(res.outputs["report-path"], "reports/audit.json");
      assert.ok(res.stdout.includes("::error file=assets/vacation.jpg"));
      // Raw coordinates must NOT be echoed into logs, summary, or JSON artifact
      assert.equal(res.summary.includes("37°"), false);
      assert.equal(res.stdout.includes("37°"), false);

      const jsonReport = JSON.parse(
        readFileSync(join(ws, "reports", "audit.json"), "utf8"),
      );
      assert.equal(jsonReport.failed, true);
      assert.equal(jsonReport.totals.gpsCount, 1);
      assert.deepEqual(jsonReport.files[0].findings.gpsTags, [
        "GPSLatitude",
        "GPSLongitude",
      ]);
      assert.equal(JSON.stringify(jsonReport).includes("37°"), false);

      // Re-run with fail-on-gps=false -> inventory pass
      const passRes = runActionSubprocess(ws, {
        paths: "assets",
        "fail-on-gps": "false",
      });
      assert.equal(passRes.exitCode, 0);
      assert.equal(passRes.outputs["gps-count"], "1");
      assert.equal(passRes.outputs["failed"], "false");
    } finally {
      rmSync(ws, { recursive: true, force: true });
    }
  });

  it("detects camera BodySerialNumber / LensSerialNumber leaks and respects fail-on-camera-serial", () => {
    const ws = mkdtempSync(join(tmpdir(), "maa-serial-"));
    try {
      writeFileSync(
        join(ws, "studio.jpg"),
        buildJpeg(
          buildExifSegment(
            buildTiff({
              bodySerial: "SECRET-BODY-441122",
              lensSerial: "SECRET-LENS-778899",
            }),
          ),
        ),
      );

      const inventoryRun = runActionSubprocess(ws, {
        "fail-on-camera-serial": "false",
      });
      assert.equal(inventoryRun.exitCode, 0);
      assert.equal(inventoryRun.outputs["camera-serial-count"], "1");
      assert.equal(inventoryRun.outputs["failed"], "false");

      const strictRun = runActionSubprocess(ws, {
        "fail-on-camera-serial": "true",
        "json-output": "serial-report.json",
      });
      assert.equal(strictRun.exitCode, 1);
      assert.equal(strictRun.outputs["camera-serial-count"], "1");
      assert.equal(strictRun.outputs["failed"], "true");
      // Raw serial numbers must never leak into summary, stdout, or JSON report
      assert.equal(strictRun.summary.includes("SECRET-BODY-441122"), false);
      assert.equal(strictRun.summary.includes("SECRET-LENS-778899"), false);
      const reportRaw = readFileSync(join(ws, "serial-report.json"), "utf8");
      assert.equal(reportRaw.includes("SECRET-BODY-441122"), false);
      assert.equal(reportRaw.includes("SECRET-LENS-778899"), false);
    } finally {
      rmSync(ws, { recursive: true, force: true });
    }
  });

  it("detects ComfyUI PNG prompt/workflow and AUTOMATIC1111 EXIF UserComment leaks and respects fail-on-ai-prompt", () => {
    const ws = mkdtempSync(join(tmpdir(), "maa-prompt-"));
    try {
      writeFileSync(
        join(ws, "comfy.png"),
        buildPng(
          pngChunk("tEXt", enc.encode('prompt\0{"1":{"inputs":{"text":"CONFIDENTIAL_PROMPT_KEY"}}}')),
          pngChunk("tEXt", enc.encode('workflow\0{"nodes":[]}')),
        ),
      );
      writeFileSync(
        join(ws, "a1111-png.png"),
        buildPng(
          pngChunk(
            "tEXt",
            enc.encode("parameters\0CONFIDENTIAL_PNG_PARAMS\nSteps: 25, Sampler: Euler a"),
          ),
        ),
      );
      writeFileSync(
        join(ws, "a1111.jpg"),
        buildJpeg(
          buildExifSegment(
            buildTiff({
              utf16UserComment:
                "CONFIDENTIAL_A1111_TEXT\nSteps: 28, Sampler: DPM++ 2M, CFG scale: 7",
            }),
          ),
        ),
      );

      const inventoryRun = runActionSubprocess(ws, {
        "fail-on-ai-prompt": "false",
      });
      assert.equal(inventoryRun.exitCode, 0);
      assert.equal(inventoryRun.outputs["scanned-count"], "3");
      assert.equal(inventoryRun.outputs["ai-prompt-count"], "3");
      assert.equal(inventoryRun.outputs["failed"], "false");

      const strictRun = runActionSubprocess(ws, {
        "fail-on-ai-prompt": "true",
        "json-output": "prompt-report.json",
      });
      assert.equal(strictRun.exitCode, 1);
      assert.equal(strictRun.outputs["ai-prompt-count"], "3");
      assert.equal(strictRun.outputs["failed"], "true");
      assert.equal(strictRun.summary.includes("CONFIDENTIAL_PROMPT_KEY"), false);
      assert.equal(strictRun.summary.includes("CONFIDENTIAL_PNG_PARAMS"), false);
      assert.equal(strictRun.summary.includes("CONFIDENTIAL_A1111_TEXT"), false);
      const reportRaw = readFileSync(join(ws, "prompt-report.json"), "utf8");
      assert.equal(reportRaw.includes("CONFIDENTIAL_PROMPT_KEY"), false);
      assert.equal(reportRaw.includes("CONFIDENTIAL_PNG_PARAMS"), false);
      assert.equal(reportRaw.includes("CONFIDENTIAL_A1111_TEXT"), false);
    } finally {
      rmSync(ws, { recursive: true, force: true });
    }
  });

  it("keeps hardware-camera C2PA control strictly separate from AI-generator metadata and passes clean controls", () => {
    const ws = mkdtempSync(join(tmpdir(), "maa-camera-c2pa-"));
    try {
      writeFileSync(
        join(ws, "leica-m11p.jpg"),
        buildJpeg(
          buildExifSegment(buildTiff({ make: "Leica Camera AG", model: "M11-P" })),
          buildApp11JumbfSegment({ label: "c2pa" }),
        ),
      );
      writeFileSync(join(ws, "clean.jpg"), buildJpeg());
      writeFileSync(join(ws, "clean.png"), buildPng());
      writeFileSync(join(ws, "clean.webp"), buildWebp(webpChunk("VP8 ", new Uint8Array(8))));
      writeFileSync(join(ws, "clean.avif"), buildIsoBmff({ brand: "avif" }));
      writeFileSync(join(ws, "clean.heic"), buildIsoBmff({ brand: "heic" }));

      const res = runActionSubprocess(ws, {
        "fail-on-gps": "true",
        "fail-on-ai-prompt": "true",
        "fail-on-camera-serial": "true",
        "fail-on-partial": "true",
        "json-output": "clean-audit.json",
      });

      assert.equal(res.exitCode, 0);
      assert.equal(res.outputs["scanned-count"], "6");
      assert.equal(res.outputs["gps-count"], "0");
      assert.equal(res.outputs["ai-prompt-count"], "0");
      assert.equal(res.outputs["camera-serial-count"], "0");
      assert.equal(res.outputs["c2pa-candidate-count"], "1");
      assert.equal(res.outputs["partial-count"], "0");
      assert.equal(res.outputs["failed"], "false");

      const report = JSON.parse(readFileSync(join(ws, "clean-audit.json"), "utf8"));
      const leica = report.files.find((f) => f.file === "leica-m11p.jpg");
      assert.ok(leica);
      assert.equal(leica.findings.hasC2paCandidate, true);
      assert.equal(leica.findings.hasAiGeneratorMetadata, false);
      assert.equal(leica.findings.hasAiPrompt, false);
      assert.deepEqual(leica.findings.aiGeneratorSignals, []);

      // Step Summary explicitly disclaims cryptographic verification and routes to c2patool
      assert.ok(res.summary.includes("no cryptographic C2PA signature"));
      assert.ok(res.summary.includes("c2patool"));
    } finally {
      rmSync(ws, { recursive: true, force: true });
    }
  });

  it("enforces fail-on-partial, max-file-bytes, and max-files cap", () => {
    const ws = mkdtempSync(join(tmpdir(), "maa-limits-"));
    try {
      // Partial JPEG (generic unparsed APP11)
      writeFileSync(
        join(ws, "a-partial.jpg"),
        buildJpeg(jpegSegment(0xeb, enc.encode("VENDOR-BLOB"))),
      );
      writeFileSync(join(ws, "b-clean.png"), buildPng());
      writeFileSync(join(ws, "c-clean.jpg"), buildJpeg());

      const partialPass = runActionSubprocess(ws, { "fail-on-partial": "false" });
      assert.equal(partialPass.exitCode, 0);
      assert.equal(partialPass.outputs["partial-count"], "1");
      assert.equal(partialPass.outputs["failed"], "false");

      const partialFail = runActionSubprocess(ws, { "fail-on-partial": "true" });
      assert.equal(partialFail.exitCode, 1);
      assert.equal(partialFail.outputs["partial-count"], "1");
      assert.equal(partialFail.outputs["failed"], "true");

      // max-files cap = 2
      const capped = runActionSubprocess(ws, { "max-files": "2" });
      assert.equal(capped.exitCode, 0);
      assert.equal(capped.outputs["scanned-count"], "2");
      assert.ok(capped.summary.includes("max-files"));

      // max-file-bytes = 10 -> all files exceed limit and trigger terminal error
      const tooBig = runActionSubprocess(ws, { "max-file-bytes": "10" });
      assert.equal(tooBig.exitCode, 1);
      assert.equal(tooBig.outputs["failed"], "true");
    } finally {
      rmSync(ws, { recursive: true, force: true });
    }
  });
});

// ---------------------------------------------------------------------------
// 3. Security hardening: path traversal, symlinks, Markdown & command escaping
// ---------------------------------------------------------------------------

describe("Security hardening (path traversal, symlinks, Markdown/HTML injection, zero-network bundle)", () => {
  it("rejects path traversal outside GITHUB_WORKSPACE (../outside, absolute paths, symlinked ancestor)", () => {
    const parent = mkdtempSync(join(tmpdir(), "maa-traversal-"));
    const ws = join(parent, "workspace");
    const outside = join(parent, "outside");
    try {
      mkdirSync(ws, { recursive: true });
      mkdirSync(outside, { recursive: true });
      writeFileSync(
        join(outside, "secret-gps.jpg"),
        buildJpeg(buildExifSegment(buildTiff({ gps: true }))),
      );
      symlinkSync(outside, join(ws, "escape-dir"));

      const relEscape = runActionSubprocess(ws, { paths: "../outside" });
      assert.equal(relEscape.exitCode, 1);
      assert.equal(relEscape.outputs["failed"], "true");
      assert.equal(relEscape.outputs["scanned-count"], "0");
      assert.ok(relEscape.stdout.includes("Path traversal rejected"));

      const absEscape = runActionSubprocess(ws, {
        paths: join(outside, "secret-gps.jpg"),
      });
      assert.equal(absEscape.exitCode, 1);
      assert.equal(absEscape.outputs["failed"], "true");

      const symlinkAncestorEscape = runActionSubprocess(ws, {
        paths: "escape-dir/secret-gps.jpg",
      });
      assert.equal(symlinkAncestorEscape.exitCode, 1);
      assert.equal(symlinkAncestorEscape.outputs["failed"], "true");
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it("safely skips file/dir symlinks, .git, and node_modules without reading targets", () => {
    const parent = mkdtempSync(join(tmpdir(), "maa-symlinks-"));
    const ws = join(parent, "workspace");
    const outside = join(parent, "outside");
    try {
      mkdirSync(join(ws, "images"), { recursive: true });
      mkdirSync(join(ws, ".git"), { recursive: true });
      mkdirSync(join(ws, "node_modules", "demo"), { recursive: true });
      mkdirSync(outside, { recursive: true });

      const gpsJpeg = buildJpeg(buildExifSegment(buildTiff({ gps: true })));
      writeFileSync(join(outside, "outside-gps.jpg"), gpsJpeg);
      writeFileSync(join(ws, ".git", "hidden-gps.jpg"), gpsJpeg);
      writeFileSync(join(ws, "node_modules", "demo", "dep-gps.jpg"), gpsJpeg);
      writeFileSync(join(ws, "images", "clean.jpg"), buildJpeg());

      // File symlink & directory symlink pointing to outside GPS file
      symlinkSync(
        join(outside, "outside-gps.jpg"),
        join(ws, "images", "linked-gps.jpg"),
      );
      symlinkSync(outside, join(ws, "images", "linked-dir"));

      const res = runActionSubprocess(ws, { paths: "." });
      assert.equal(res.exitCode, 0);
      assert.equal(res.outputs["scanned-count"], "1");
      assert.equal(res.outputs["gps-count"], "0");
      assert.equal(res.outputs["failed"], "false");
      assert.ok(res.summary.includes("Safely skipped 2 symbolic link"));

      // Direct symlink path in `paths` is also skipped safely without reading target
      const directSymlink = runActionSubprocess(ws, {
        paths: "images/linked-gps.jpg",
      });
      assert.equal(directSymlink.exitCode, 0);
      assert.equal(directSymlink.outputs["scanned-count"], "0");
      assert.equal(directSymlink.outputs["gps-count"], "0");
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it("rejects unsafe json-output paths including traversal, .git targets, and dangling symlinks", () => {
    const parent = mkdtempSync(join(tmpdir(), "maa-json-out-"));
    const ws = join(parent, "workspace");
    const outsideTarget = join(parent, "pwned-outside.json");
    try {
      mkdirSync(join(ws, "reports"), { recursive: true });
      writeFileSync(join(ws, "clean.jpg"), buildJpeg());
      // Dangling symlink pointing to non-existent file outside workspace
      symlinkSync(outsideTarget, join(ws, "reports", "dangling-link.json"));
      // Symlinked parent directory pointing outside workspace
      symlinkSync(parent, join(ws, "symlink-parent"));

      const traversalOut = runActionSubprocess(ws, {
        "json-output": "../pwned-outside.json",
      });
      assert.equal(traversalOut.exitCode, 1);
      assert.equal(existsSync(outsideTarget), false);

      const gitOut = runActionSubprocess(ws, {
        "json-output": ".git/hooks/audit.json",
      });
      assert.equal(gitOut.exitCode, 1);

      const danglingSymlinkOut = runActionSubprocess(ws, {
        "json-output": "reports/dangling-link.json",
      });
      assert.equal(danglingSymlinkOut.exitCode, 1);
      assert.equal(existsSync(outsideTarget), false);

      const symlinkParentOut = runActionSubprocess(ws, {
        "json-output": "symlink-parent/pwned-outside.json",
      });
      assert.equal(symlinkParentOut.exitCode, 1);
      assert.equal(existsSync(outsideTarget), false);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it("enforces atomic no-overwrite (flag wx) for json-output against images, non-.json, package.json, and prior reports", () => {
    const ws = mkdtempSync(join(tmpdir(), "maa-json-protect-"));
    try {
      mkdirSync(join(ws, "assets"), { recursive: true });
      const imageBytes = buildJpeg();
      const imagePath = join(ws, "assets", "clean.jpg");
      const textBytes = enc.encode("do not overwrite me\n");
      const textPath = join(ws, "notes.txt");
      const pkgBytes = enc.encode('{\n  "name": "user-repo",\n  "version": "1.0.0"\n}\n');
      const pkgPath = join(ws, "package.json");
      const explicitJsonBytes = enc.encode('{"tool":"metadata-audit-action","schemaVersion":"1.0.0"}\n');
      const explicitJsonPath = join(ws, "scanned-input.json");

      writeFileSync(imagePath, imageBytes);
      writeFileSync(textPath, textBytes);
      writeFileSync(pkgPath, pkgBytes);
      writeFileSync(explicitJsonPath, explicitJsonBytes);

      // 1. Existing scanned image file must be rejected with 0 bytes modified
      const overwriteImage = runActionSubprocess(ws, {
        paths: "assets",
        "json-output": "assets/clean.jpg",
      });
      assert.equal(overwriteImage.exitCode, 1);
      assert.equal(overwriteImage.outputs["failed"], "true");
      assert.equal(overwriteImage.outputs["report-path"], "");
      assert.deepEqual(new Uint8Array(readFileSync(imagePath)), imageBytes);

      // 2. Existing non-.json file must be rejected with 0 bytes modified
      const overwriteText = runActionSubprocess(ws, {
        paths: "assets",
        "json-output": "notes.txt",
      });
      assert.equal(overwriteText.exitCode, 1);
      assert.equal(overwriteText.outputs["failed"], "true");
      assert.deepEqual(new Uint8Array(readFileSync(textPath)), textBytes);

      // 3. Non-existent image extension output must be rejected without creating file
      const newImageOut = runActionSubprocess(ws, {
        paths: "assets",
        "json-output": "reports/not-json.png",
      });
      assert.equal(newImageOut.exitCode, 1);
      assert.equal(existsSync(join(ws, "reports", "not-json.png")), false);

      // 4. Pre-existing non-report .json workspace file (e.g. package.json) must be rejected with 0 bytes modified
      const overwritePkg = runActionSubprocess(ws, {
        paths: "assets",
        "json-output": "package.json",
      });
      assert.equal(overwritePkg.exitCode, 1);
      assert.equal(overwritePkg.outputs["failed"], "true");
      assert.deepEqual(new Uint8Array(readFileSync(pkgPath)), pkgBytes);

      // 5. Explicit scanned .json input file must never be overwritten
      const overwriteScannedJson = runActionSubprocess(ws, {
        paths: "scanned-input.json",
        "json-output": "scanned-input.json",
      });
      assert.equal(overwriteScannedJson.exitCode, 1);
      assert.equal(overwriteScannedJson.outputs["failed"], "true");
      assert.deepEqual(new Uint8Array(readFileSync(explicitJsonPath)), explicitJsonBytes);

      // 6. Fresh non-existent .json report path succeeds via atomic exclusive create
      const reportFile = join(ws, "reports", "audit.json");
      const firstRun = runActionSubprocess(ws, {
        paths: "assets",
        "json-output": "reports/audit.json",
      });
      assert.equal(firstRun.exitCode, 0);
      assert.equal(firstRun.outputs["report-path"], "reports/audit.json");
      const firstReportBytes = new Uint8Array(readFileSync(reportFile));

      // 7. Re-running against that pre-existing valid report MUST fail (atomic no-overwrite) with 0 bytes modified
      const secondRun = runActionSubprocess(ws, {
        paths: "assets",
        "json-output": "reports/audit.json",
      });
      assert.equal(secondRun.exitCode, 1);
      assert.equal(secondRun.outputs["failed"], "true");
      assert.equal(secondRun.outputs["report-path"], "");
      assert.deepEqual(new Uint8Array(readFileSync(reportFile)), firstReportBytes);
    } finally {
      rmSync(ws, { recursive: true, force: true });
    }
  });

  it("records unreadable image files (EACCES) per-file as status=error without aborting sibling files, Step Summary, or JSON output", () => {
    const ws = mkdtempSync(join(tmpdir(), "maa-unreadable-"));
    const unreadablePath = join(ws, "a-unreadable.jpg");
    const cleanPath = join(ws, "b-clean.jpg");
    try {
      writeFileSync(unreadablePath, buildJpeg());
      writeFileSync(cleanPath, buildJpeg());
      chmodSync(unreadablePath, 0o000);

      const res = runActionSubprocess(ws, {
        paths: ".",
        "json-output": "reports/unreadable-audit.json",
      });

      assert.equal(res.exitCode, 1);
      assert.equal(res.outputs["failed"], "true");
      assert.equal(res.outputs["scanned-count"], "2");
      assert.equal(res.outputs["report-path"], "reports/unreadable-audit.json");

      // Step Summary is still emitted and includes both the unreadable file and clean sibling
      assert.ok(res.summary.includes("a-unreadable.jpg"));
      assert.ok(res.summary.includes("b-clean.jpg"));
      assert.ok(res.summary.includes("read/parse/size error"));

      // JSON report records per-file status="error" with safe EACCES diagnostic (no host path leak) and clean sibling
      const report = JSON.parse(
        readFileSync(join(ws, "reports", "unreadable-audit.json"), "utf8"),
      );
      assert.equal(report.failed, true);
      assert.equal(report.totals.scannedCount, 2);
      assert.equal(report.totals.errorCount, 1);

      const badEntry = report.files.find((f) => f.file === "a-unreadable.jpg");
      const goodEntry = report.files.find((f) => f.file === "b-clean.jpg");
      assert.ok(badEntry);
      assert.equal(badEntry.status, "error");
      assert.ok(badEntry.notes.some((n) => n.includes("EACCES")));
      assert.equal(
        badEntry.notes.some((n) => n.includes(ws)),
        false,
        "Per-file read error note must not leak absolute host workspace path",
      );
      assert.ok(goodEntry);
      assert.equal(goodEntry.status, "complete");
      assert.equal(goodEntry.format, "jpeg");
    } finally {
      try {
        chmodSync(unreadablePath, 0o644);
      } catch {
        // Ignore cleanup permission restore failure
      }
      rmSync(ws, { recursive: true, force: true });
    }
  });

  it("escapes Markdown & HTML injection from untrusted filenames and XMP values in GITHUB_STEP_SUMMARY", () => {
    const ws = mkdtempSync(join(tmpdir(), "maa-md-inject-"));
    try {
      // Valid POSIX filename containing Markdown table break, link, HTML tag, inline code, and heading tokens
      const evilFile =
        "evil|[click](javascript:alert(1))<img src=x onerror=alert(1)>`code`#h1.jpg";
      const evilXmp = `<x:xmpmeta><rdf:RDF><rdf:Description iptcExt:DigitalSourceType="http://example.test/trainedAlgorithmicMedia|[phish](javascript:alert(2))"/></rdf:RDF></x:xmpmeta>`;
      writeFileSync(
        join(ws, evilFile),
        buildJpeg(buildXmpSegment(evilXmp)),
      );

      const res = runActionSubprocess(ws, { paths: "." });
      assert.equal(res.exitCode, 0);

      // Zero raw HTML tags or unescaped Markdown links in rendered summary
      assert.equal(res.summary.includes("<img "), false);
      assert.equal(res.summary.includes("[click](javascript:alert(1))"), false);
      assert.equal(res.summary.includes("[phish](javascript:alert(2))"), false);
      assert.ok(res.summary.includes("&lt;img"));
      assert.ok(res.summary.includes("\\[click\\]\\(javascript:alert\\(1\\)\\)"));
      assert.ok(res.summary.includes("\\[phish\\]\\(javascript:alert\\(2\\)\\)"));

      // Verify the File Inventory table row keeps exact column alignment (no unescaped pipe split)
      const inventoryRow = res.summary
        .split("\n")
        .find((line) => line.includes("&lt;img"));
      assert.ok(inventoryRow, "Expected escaped row in File Inventory table");
      const unescapedPipes = inventoryRow.replace(/\\\|/g, "").split("|").length - 1;
      assert.equal(unescapedPipes, 7, "Table row must have exactly 7 unescaped pipe delimiters (6 columns)");

      // Unit-check multiline, HTML script/svg, and workflow command injection escaping directly
      const escapedCell = escapeMarkdownCell(
        "row1\n# Injected Heading\r\n| fake | col | [link](https://bad.test) <script>alert(1)</script> <svg onload=x> `code`",
      );
      assert.equal(escapedCell.includes("\n"), false);
      assert.equal(escapedCell.includes("\r"), false);
      assert.equal(escapedCell.includes("<script>"), false);
      assert.equal(escapedCell.includes("<svg "), false);
      assert.equal(escapedCell.includes("](https://bad.test)"), false);
      assert.ok(escapedCell.includes("\\#"));
      assert.ok(escapedCell.includes("\\|"));

      const annotation = formatAnnotation("error", "leak\n::add-mask::secret", {
        file: "a,b:c\n.jpg",
        title: "Title:1,2",
      });
      assert.equal(annotation.includes("\n"), false);
      assert.ok(annotation.includes("%0A"));
      assert.ok(annotation.includes("file=a%2Cb%3Ac%0A.jpg"));
      assert.equal(escapeCommandData("100%\r\nok"), "100%25%0D%0Aok");

      // Verify renderStepSummary isolates newlines & HTML in failureReasons too
      const summary = renderStepSummary({
        audit: {
          totals: {
            scannedCount: 1,
            gpsCount: 1,
            aiPromptCount: 0,
            cameraSerialCount: 0,
            c2paCandidateCount: 0,
            aiGeneratorCount: 0,
            partialCount: 0,
            errorCount: 0,
          },
          failed: true,
          failureReasons: ["bad\n<script>x</script>"],
          files: [],
        },
        policy: {
          maxFileBytes: 31457280,
          failOnGps: true,
          failOnAiPrompt: false,
          failOnCameraSerial: false,
          failOnPartial: false,
        },
        maxFiles: 500,
        skippedSymlinks: 0,
        truncatedByMaxFiles: false,
        reportPath: "",
      });
      assert.equal(summary.includes("<script>"), false);
    } finally {
      rmSync(ws, { recursive: true, force: true });
    }
  });

  it("handles multi-path deduplication, write-summary=false, XMP-only C2PAReference, corrupt files, and invalid inputs", () => {
    const ws = mkdtempSync(join(tmpdir(), "maa-edge-"));
    try {
      mkdirSync(join(ws, "dirA"), { recursive: true });
      // XMP-only C2PAReference must NOT increment c2pa-candidate-count
      const xmpOnlyC2pa = buildJpeg(
        buildXmpSegment(
          '<rdf:Description xmlns:c2pa="http://c2pa.org/ns/" c2pa:claim="ref"/>',
        ),
      );
      writeFileSync(join(ws, "dirA", "ref.jpg"), xmpOnlyC2pa);

      // Overlapping comma/newline paths must deduplicate to 1 scanned file
      const dedupRes = runActionSubprocess(ws, {
        paths: "dirA,\ndirA/ref.jpg\n.",
        "write-summary": "false",
      });
      assert.equal(dedupRes.exitCode, 0);
      assert.equal(dedupRes.outputs["scanned-count"], "1");
      assert.equal(dedupRes.outputs["c2pa-candidate-count"], "0");
      assert.equal(dedupRes.summary, "", "Summary must remain empty when write-summary=false");

      // Corrupt truncated JPEG must fail the action (cannot bypass fail-on-gps via truncation)
      writeFileSync(join(ws, "dirA", "corrupt.jpg"), new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x10]));
      const corruptRes = runActionSubprocess(ws, { paths: "dirA/corrupt.jpg" });
      assert.equal(corruptRes.exitCode, 1);
      assert.equal(corruptRes.outputs["failed"], "true");

      // Invalid boolean & integer inputs must fail loudly
      const badBool = runActionSubprocess(ws, { "fail-on-gps": "maybe" });
      assert.equal(badBool.exitCode, 1);
      assert.equal(badBool.outputs["failed"], "true");

      const badInt = runActionSubprocess(ws, { "max-files": "12abc" });
      assert.equal(badInt.exitCode, 1);
      assert.equal(badInt.outputs["failed"], "true");
    } finally {
      rmSync(ws, { recursive: true, force: true });
    }
  });

  it("verifies built dist/index.js has ZERO network, subprocess, or eval primitives and matches action.yml contract", () => {
    const bundle = readFileSync(bundlePath, "utf8");
    const importLines = [...bundle.matchAll(/^\s*import\s+[\s\S]*?from\s+["']([^"']+)["'];/gm)].map(
      (m) => m[1],
    );
    assert.ok(importLines.length > 0, "Expected allowlisted node:* imports");
    const allowed = new Set(["node:fs", "node:path", "node:url"]);
    for (const specifier of importLines) {
      assert.ok(
        allowed.has(specifier),
        `Unexpected import specifier in dist/index.js: "${specifier}"`,
      );
    }

    const forbiddenPatterns = [
      /\bfetch\s*\(/,
      /["'](?:node:)?https?["']/,
      /["'](?:node:)?http2["']/,
      /["'](?:node:)?net["']/,
      /["'](?:node:)?tls["']/,
      /["'](?:node:)?dns["']/,
      /["'](?:node:)?dgram["']/,
      /["'](?:node:)?child_process["']/,
      /["'](?:node:)?worker_threads["']/,
      /\bcreateRequire\b/,
      /\beval\s*\(/,
      /\bnew\s+Function\s*\(/,
      /\bXMLHttpRequest\b/,
      /\bWebSocket\b/,
    ];
    for (const pattern of forbiddenPatterns) {
      assert.equal(
        pattern.test(bundle),
        false,
        `Forbidden network/eval primitive matched in dist/index.js: ${pattern}`,
      );
    }

    const actionYml = readFileSync(actionYmlPath, "utf8");
    assert.ok(actionYml.includes('using: "node24"'));
    assert.ok(actionYml.includes('main: "dist/index.js"'));
    assert.ok(actionYml.includes('icon: "shield"'));
    assert.ok(actionYml.includes('color: "blue"'));
    for (const inputName of [
      "paths:",
      "max-files:",
      "max-file-bytes:",
      "fail-on-gps:",
      "fail-on-ai-prompt:",
      "fail-on-camera-serial:",
      "fail-on-partial:",
      "write-summary:",
      "json-output:",
    ]) {
      assert.ok(actionYml.includes(inputName), `Missing input ${inputName}`);
    }
    for (const outputName of [
      "scanned-count:",
      "gps-count:",
      "ai-prompt-count:",
      "camera-serial-count:",
      "c2pa-candidate-count:",
      "partial-count:",
      "failed:",
      "report-path:",
    ]) {
      assert.ok(actionYml.includes(outputName), `Missing output ${outputName}`);
    }
  });
});
